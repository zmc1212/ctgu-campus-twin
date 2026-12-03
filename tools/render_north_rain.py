"""Render the day and rain editions of the same campus flight from the actual browser canvas."""
import argparse
import base64
import io
import math
import os
import re
from contextlib import contextmanager, nullcontext
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import copy2
import subprocess
from tempfile import TemporaryDirectory
from threading import Thread
import wave

import numpy as np
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[1]
FILMS = ROOT / "assets" / "films"
FPS = 30
SAMPLE_RATE = 48_000

CAMERA_OBSERVER = """
Object.defineProperty(window, "CampusRainFlight", {configurable: true, set(api) {
    Object.defineProperty(window, "CampusRainFlight", {value: api});
    const create = api.create;
    api.create = function(renderer, gate, camera, ...args) {
        window.filmCameraTrace = [];
        window.recordFilmCamera = () => window.filmCameraTrace.push([
            ...camera.position.toArray(), ...camera.quaternion.toArray(),
            camera.fov, ...camera.projectionMatrix.elements,
        ]);
        return create(renderer, gate, camera, ...args);
    };
}});
"""


class SiteHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


@contextmanager
def serve():
    handler = partial(SiteHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}"
        finally:
            server.shutdown()
            thread.join()


def rain_audio(path, duration):
    rng = np.random.default_rng(29112)
    samples = round(duration * SAMPLE_RATE)
    seconds = np.arange(samples) / SAMPLE_RATE

    def band(noise, low, high):
        sos = butter(2, [low, high], btype="bandpass", fs=SAMPLE_RATE, output="sos")
        signal = sosfilt(sos, noise)
        return signal / max(np.std(signal), 1e-8)

    def diffuse():
        base = rng.normal(size=samples)
        return .54 * band(base, 155, 960) + .36 * band(base, 1050, 7400)

    center = diffuse()
    sound = np.column_stack([.65 * center + .64 * diffuse() for _ in range(2)])
    drift = np.interp(seconds, np.arange(0, duration + 1), rng.uniform(.90, 1.08, math.ceil(duration) + 1))
    sound *= (.086 * drift)[:, None]
    # Small independent impacts cross the stereo field as the camera reaches the water.
    for start in rng.uniform(0, duration, int(78 * duration)):
        length = int(rng.uniform(.009, .042) * SAMPLE_RATE)
        at = int(start * SAMPLE_RATE)
        length = min(length, samples - at)
        age = np.arange(length) / SAMPLE_RATE
        decay = np.exp(-age * rng.uniform(135, 290)) * (1 - np.exp(-age * 2200))
        tap = band(rng.normal(size=length), 900, rng.uniform(3500, 8000)) * decay
        pan = rng.uniform(0, math.pi / 2)
        wet = .6 + .4 * np.clip((start - 9) / 4, 0, 1)
        sound[at:at + length] += (rng.uniform(.023, .080) * wet * tap)[:, None] * [np.cos(pan), np.sin(pan)]
    fade = np.minimum(np.minimum(seconds / .16, (duration - seconds) / .36), 1)
    sound *= np.sin(fade * np.pi / 2)[:, None]
    pcm = np.round(np.clip(sound, -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as wav:
        wav.setparams((2, 2, SAMPLE_RATE, 0, "NONE", ""))
        wav.writeframes(pcm.tobytes())


def capture(page, seconds):
    uri = page.evaluate("""seconds => {
        window.CampusRainFlightPlayer.render(seconds);
        window.recordFilmCamera?.();
        return document.querySelector(".campus-canvas").toDataURL("image/jpeg", .96);
    }""", seconds)
    return base64.b64decode(uri.split(",", 1)[1])


def preview_frames(page, folder, duration):
    folder.mkdir(parents=True, exist_ok=True)
    times = [0, 1.35, 2.87, 4.92, 6.90, 9.42, 11.72, 13.38, duration - 1 / FPS]
    sheet = Image.new("RGB", (1200, 3 * 249), "#152025")
    pen = ImageDraw.Draw(sheet)
    for i, seconds in enumerate(times):
        frame = capture(page, seconds)
        (folder / f"frame-{seconds:05.2f}.jpg").write_bytes(frame)
        with Image.open(io.BytesIO(frame)) as img:
            x, y = (i % 3) * 400, (i // 3) * 249
            sheet.paste(img.resize((400, 225), Image.Resampling.LANCZOS), (x, y))
            pen.text((x + 8, y + 229), f"{seconds:05.2f} s", fill="#e9e8dc")
    sheet.save(folder / "flight-sheet.jpg", quality=93)


def versioned_film_page(folder, assets):
    page = (ROOT / "rain-flight.html").read_bytes()
    for name in assets:
        url = f"assets/films/{name}".encode()
        version = sha256((folder / name).read_bytes()).hexdigest()[:8].encode()
        page = re.sub(re.escape(url) + rb'(?:\?v=[0-9a-f]+)?(?=")', url + b"?v=" + version, page)
    return page


def check_camera_trace(page, frames):
    trace = np.asarray(page.evaluate("filmCameraTrace"), dtype=float)
    if trace.shape != (frames, 24) or not np.isfinite(trace).all():
        raise RuntimeError("The exported frames have an incomplete camera trace")
    step = np.linalg.norm(np.diff(trace[:, :3], axis=0), axis=1)
    dots = np.sum(trace[1:, 3:7] * trace[:-1, 3:7], axis=1)
    turn = np.degrees(2 * np.arccos(np.clip(np.abs(dots), 0, 1)))
    zoom = np.abs(np.diff(trace[:, 7]))
    projection = trace[:, 8:]
    # A projection offset can move the image even while the camera stays still.
    axis_steps = []
    for depth in (8, 80):
        w = projection[:, 15] - depth * projection[:, 11]
        axis = (projection[:, 12:14] - depth * projection[:, 8:10]) / w[:, None]
        axis_steps.append(np.linalg.norm(np.diff(axis, axis=0), axis=1))
    for name, changes, limit in (("position", step, 5), ("rotation", turn, 4.5),
                                 ("field of view", zoom, 4), ("optical axis", np.maximum.reduce(axis_steps), .14)):
        index = int(np.argmax(changes))
        if changes[index] > limit:
            raise RuntimeError(f"Camera {name} jumps at frame {index + 1} ({(index + 1) / FPS:.2f}s), "
                               f"delta {changes[index]:.3f}, limit {limit:g}")
    print(f"Checked {frames} camera poses, max step {step.max():.2f} units, "
          f"turn {turn.max():.2f} degrees per frame.", flush=True)
    return trace


def encode(page, stage, duration, errors, mode):
    basename = "north-" + mode
    audio = ["-map", "0:v:0", "-an"]
    if mode == "rain":
        rain_audio(stage / "rain.wav", duration)
        audio = ["-i", str(stage / "rain.wav"), "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "160k"]
    command = [
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
        "-f", "image2pipe", "-framerate", str(FPS), "-c:v", "mjpeg", "-i", "pipe:0",
        *audio,
        "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
        "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-maxrate", "15M", "-bufsize", "24M",
        "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
        "-movflags", "+faststart", "-t", str(duration), str(stage / (basename + ".mp4")),
    ]
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
        try:
            for frame in range(round(duration * FPS)):
                jpeg = capture(page, frame / FPS)
                if errors:
                    raise RuntimeError(errors[0])
                encoder.stdin.write(jpeg)
                if frame == FPS:
                    (stage / (basename + ".jpg")).write_bytes(jpeg)
                if frame % (FPS * 3) == 0:
                    print(f"{frame // FPS} / {duration:g} s", flush=True)
            encoder.stdin.close()
            if encoder.wait():
                raise RuntimeError("FFmpeg could not complete the film")
        except BaseException:
            encoder.kill()
            raise
    return check_camera_trace(page, round(duration * FPS))


@contextmanager
def staged_export(folder, modes):
    """Finish and validate every requested edition before replacing playable files."""
    folder.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=folder) as temporary:
        stage = Path(temporary)
        yield stage
        assets = [f"north-{mode}.{ext}" for mode in modes for ext in ("mp4", "jpg")]
        destinations = {name: folder / name for name in assets}
        if folder.resolve() == FILMS.resolve():
            (stage / "rain-flight.html").write_bytes(versioned_film_page(stage, assets))
            destinations["rain-flight.html"] = ROOT / "rain-flight.html"
        for name, target in destinations.items():
            if target.is_file():
                copy2(target, stage / (name + ".previous"))
        installed = []
        try:
            for name, target in destinations.items():
                os.replace(stage / name, target)
                installed.append(name)
        except OSError:
            for name in reversed(installed):
                previous = stage / (name + ".previous")
                if previous.exists():
                    os.replace(previous, destinations[name])
                else:
                    destinations[name].unlink()
            raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mode", choices=("day", "rain", "both"), default="both")
    parser.add_argument("--preview", type=Path, help="save nine review frames and a contact sheet")
    parser.add_argument("--output-dir", type=Path, default=FILMS)
    args = parser.parse_args()
    width, height = (960, 540) if args.preview else (1920, 1080)
    flags = ["--enable-gpu", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"]
    if os.name == "nt":
        flags.append("--use-angle=d3d11")
    modes = ("day", "rain") if args.mode == "both" else (args.mode,)
    output = nullcontext() if args.preview else staged_export(args.output_dir, modes)
    with output as stage, serve() as url, sync_playwright() as play:
        browser = play.chromium.launch(channel="chrome", args=flags)
        try:
            first_trace = None
            for mode in modes:
                print(f"Rendering {mode}", flush=True)
                page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
                if not args.preview:
                    page.add_init_script(CAMERA_OBSERVER)
                errors = []
                page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
                page.on("pageerror", lambda exc: errors.append(str(exc)))
                page.goto(f"{url}/index.html?flight={mode}&capture=1", wait_until="commit")
                page.wait_for_function("window.CampusRainFlightPlayer", timeout=120_000)
                duration = page.evaluate("CampusRainFlightPlayer.duration")
                if args.preview:
                    preview_frames(page, args.preview / mode if args.mode == "both" else args.preview, duration)
                else:
                    trace = encode(page, stage, duration, errors, mode)
                    if first_trace is not None and not np.allclose(first_trace, trace, rtol=0, atol=1e-8):
                        raise RuntimeError("The day and rain editions use different camera paths")
                    first_trace = trace
                page.close()
                if errors:
                    raise RuntimeError("\n".join(dict.fromkeys(errors)))
        finally:
            browser.close()


if __name__ == "__main__":
    main()
