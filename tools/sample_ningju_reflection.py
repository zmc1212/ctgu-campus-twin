"""Bake the north-gate forecourt as seen from the shopping centre's entrance glazing."""
from argparse import ArgumentParser
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

from check_walk import OBSERVE, SITE


CAPTURE = """() => {
    const {scene} = walkFrame, renderer = captureRenderer, size = 128;
    const target = new THREE.WebGLCubeRenderTarget(size);
    const camera = new THREE.CubeCamera(.10, 260, target);
    camera.position.set(-13.45, 2.7, 13.1);
    camera.updateMatrixWorld();
    camera.update(renderer, scene);
    const atlas = document.createElement('canvas'), tile = document.createElement('canvas');
    atlas.width = size * 3; atlas.height = size * 2; tile.width = tile.height = size;
    const ctx = atlas.getContext('2d'), face = tile.getContext('2d');
    for (let i = 0; i < 6; i++) {
        const bytes = new Uint8Array(size * size * 4);
        renderer.readRenderTargetPixels(target, 0, 0, size, size, bytes, i);
        // CubeTexture uploads with flipY=false. Preserve framebuffer row order for direct GLSL sampling.
        face.putImageData(new ImageData(new Uint8ClampedArray(bytes.buffer), size, size), 0, 0);
        const slot = i < 2 ? 1-i : i;
        ctx.save(); ctx.translate((slot%3+1)*size, Math.floor(slot/3)*size);
        ctx.scale(-1, 1); ctx.drawImage(tile, 0, 0); ctx.restore();
    }
    target.dispose();
    return atlas.toDataURL('image/webp', .89);
}"""


if __name__ == "__main__":
    args = ArgumentParser(description=__doc__)
    args.add_argument("--url", default=(SITE / "index.html").as_uri())
    args.add_argument("--output", type=Path, default=SITE / "data" / "ningju-reflection.js")
    options = args.parse_args()
    with sync_playwright() as play:
        browser = play.chromium.launch(channel="chrome", args=["--enable-gpu", "--use-angle=d3d11"])
        page = browser.new_page(viewport={"width": 1280, "height": 720}, reduced_motion="reduce")
        # An existing bake must never become its own input when regenerating the reflection.
        page.route("**/data/ningju-reflection.js*", lambda request: request.abort())
        page.add_init_script(OBSERVE.replace("const render = renderer.render;",
                                             "window.captureRenderer=renderer; const render=renderer.render;"))
        page.goto(options.url + "#north-gate-shops", wait_until="commit")
        page.wait_for_function("window.walkFrame && document.querySelector('#viewport').dataset.ready==='true' && !CampusLoading.active")
        page.evaluate("() => CampusNorthGate.refineMaterials()")
        image = page.evaluate(CAPTURE)
        assert image.startswith("data:image/webp;base64,") and len(image) > 1500
        browser.close()
    options.output.write_text("// Baked at the Ningju entrance. See tools/sample_ningju_reflection.py.\n"
                              "window.CampusNingjuProbe=" + json.dumps(image) + ";\n", encoding="utf8")
