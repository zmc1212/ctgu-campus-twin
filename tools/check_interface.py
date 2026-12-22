"""Exercise the immersive interface on the HTTP and offline file entry points."""

from argparse import ArgumentParser
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

from check_walk import OBSERVE, OBSERVE_CAMERA, SITE, StaticFiles


def center(page, selector):
    return page.evaluate("""selector => {
        const node = document.querySelector(selector);
        if (!node?.getClientRects().length) throw Error(`Control not visible: ${selector}`);
        const box = node.getBoundingClientRect();
        return [box.left + box.width / 2, box.top + box.height / 2];
    }""", selector)


def activate(page, selector, mobile=False):
    (page.touchscreen.tap if mobile else page.mouse.click)(*center(page, selector))


def swipe(touch, start, end):
    touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [start]})
    touch.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [end]})
    touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})


def ready(page):
    page.wait_for_function("window.CampusLoading?.failed || (document.querySelector('#viewport')?.dataset.ready === 'true' && !CampusLoading.active)",
                           timeout=60000)
    assert not page.evaluate("CampusLoading.failed"), page.evaluate("document.getElementById('scene-loader-message').textContent")


def tray_state(page, state):
    page.wait_for_function("state => document.querySelector('.app-shell').dataset.landmarks === state",
                           arg=state)


def tools_state(page, opened):
    assert page.evaluate("""opened => {
        const header = document.querySelector('#scene-tools');
        const trigger = document.querySelector('#open-tools');
        return header.hidden === !opened && trigger.hidden === opened &&
            trigger.getAttribute('aria-expanded') === String(opened) &&
            document.querySelector('.app-shell').dataset.tools === (opened ? 'open' : 'closed');
    }""", opened)


def frame(page):
    return page.evaluate("""() => {
        const canvas = document.querySelector('.campus-canvas');
        const {width, height, top, left} = canvas.getBoundingClientRect();
        return [width, height, top, left];
    }""")


def screenshot(page, directory, name):
    if directory:
        page.screenshot(path=directory / f"{name}.png", animations="disabled")


def capture_errors(page):
    failures = []
    page.on("pageerror", lambda error: failures.append(str(error)))
    page.on("console", lambda message: failures.append(message.text) if message.type == "error" else None)
    page.on("requestfailed", lambda request: failures.append(request.url))
    return failures


def desktop(browser, url, directory):
    with browser.new_page(viewport={"width": 1536, "height": 864}, reduced_motion="reduce") as page:
        issues = capture_errors(page)
        image_requests = []
        page.on("request", lambda request: image_requests.append(request.url) if "/assets/interface/" in request.url else None)
        page.add_init_script(OBSERVE)
        page.goto(url, wait_until="domcontentloaded")
        ready(page)
        assert not any(url.partition("?")[0].endswith(".webp") for url in image_requests), image_requests
        tools_state(page, True)
        start = frame(page)
        tray_state(page, "closed")
        activate(page, "#open-controls")
        assert page.locator(".controls-desktop .keypad").is_visible()
        screenshot(page, directory, "desktop-controls-guide")
        page.keyboard.press("Escape")
        page.wait_for_function("!document.getElementById('controls-guide').open")
        tools_state(page, True)

        quality = page.locator('[aria-controls="walk-quality-options"]')
        quality.focus()
        page.keyboard.press("ArrowDown")
        assert page.evaluate("document.activeElement.dataset.value === 'smooth'")
        screenshot(page, directory, "desktop-quality-menu")
        page.keyboard.press("ArrowDown")
        page.keyboard.press("Enter")
        assert page.evaluate("walkFrame.camera.userData.smoothWalk === false && document.getElementById('quality-label').textContent === '精细'")
        activate(page, '[aria-controls="walk-quality-options"]')
        activate(page, '#walk-quality-options [data-value="smooth"]')
        assert page.evaluate("walkFrame.camera.userData.smoothWalk === true && document.getElementById('walk-quality-options').hidden")

        activate(page, "#close-tools")
        tools_state(page, False)
        assert frame(page) == start
        screenshot(page, directory, "desktop-immersive")

        anchor = center(page, "#landmark-trigger")
        page.mouse.move(*anchor)
        tray_state(page, "preview")
        assert center(page, "#landmark-trigger") == anchor
        assert frame(page) == start
        page.mouse.move(*center(page, "#pin-landmarks"), steps=8)
        tray_state(page, "preview")
        page.mouse.move(580, 315)
        tray_state(page, "closed")

        page.mouse.move(*anchor)
        tray_state(page, "preview")
        activate(page, "#pin-landmarks")
        tray_state(page, "pinned")
        page.mouse.move(580, 315)
        assert frame(page) == start
        activate(page, "#open-tools")
        tools_state(page, True)
        page.wait_for_function("[...document.querySelectorAll('.landmark img')].every(image => image.naturalWidth > 0)")
        screenshot(page, directory, "desktop-expanded")
        assert frame(page) == start

        page.keyboard.press("Escape")
        tray_state(page, "closed")
        assert page.evaluate("document.activeElement.id === 'landmark-trigger'")
        page.evaluate("document.querySelector('[data-walk-move=right]').focus()")
        page.keyboard.press("Tab")
        tray_state(page, "preview")
        page.keyboard.press("Escape")
        tray_state(page, "closed")

        page.keyboard.press("Escape")
        tools_state(page, False)
        page.keyboard.press("Escape")
        ready(page)
        assert page.evaluate("document.querySelector('#viewport').dataset.walk === 'false'")
        assert page.evaluate("document.getElementById('map-selection-name').textContent") == "北大门"
        tools_state(page, False)
        activate(page, "#open-tools")
        page.wait_for_function("performance.getEntriesByType('resource').some(entry => entry.name.endsWith('campus-water-map.webp'))")
        screenshot(page, directory, "desktop-overview")
        activate(page, "#zoom-in")
        activate(page, "#top-view")
        ready(page)
        assert page.evaluate("document.getElementById('map-title').textContent") == "校园俯视图"
        activate(page, "#map-selection")
        ready(page)
        assert page.evaluate("document.getElementById('walk-title').textContent") == "北大门"

        page.keyboard.press("/")
        assert page.evaluate("document.getElementById('places-panel').open && document.activeElement.id === 'poi-search'")
        page.keyboard.press("Escape")
        page.wait_for_function("!document.getElementById('places-panel').open")

        activate(page, "#open-tour")
        assert page.evaluate("document.getElementById('places-panel').open && document.activeElement.id === 'route-toggle'")
        activate(page, "#route-toggle")
        ready(page)
        assert page.evaluate("!document.getElementById('map-tour').hidden && !document.getElementById('places-panel').open")
        activate(page, "#pause-tour")
        assert page.evaluate("document.getElementById('map-tour').hidden")
        assert not issues, issues


def phone(browser, directory):
    with browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                          offline=True, reduced_motion="reduce") as page:
        issues = capture_errors(page)
        page.add_init_script(OBSERVE)
        page.goto((SITE / "index.html").as_uri() + "?orientation=portrait", wait_until="domcontentloaded")
        ready(page)
        start = frame(page)
        tray_state(page, "closed")
        tools_state(page, True)
        assert page.locator("#walk-joystick").is_visible()
        assert not page.locator('[data-walk-move="forward"]').is_visible()
        assert page.locator("#close-tools span").is_visible()
        activate(page, "#open-controls-touch", mobile=True)
        assert page.locator(".controls-touch .touch-direction").is_visible()
        screenshot(page, directory, "mobile-controls-guide")
        activate(page, "#touch-move-mode", mobile=True)
        assert not page.locator("#walk-joystick").is_visible()
        assert page.evaluate("[...document.querySelectorAll('[data-walk-move]')].every(b => b.offsetWidth >= 44 && b.offsetHeight >= 44)")
        activate(page, "#touch-move-mode", mobile=True)
        activate(page, "#controls-guide .dialog-close", mobile=True)
        page.wait_for_function("!document.getElementById('controls-guide').open")

        activate(page, '[aria-controls="gate-station-options"]', mobile=True)
        assert page.evaluate("""() => {
            const menu = document.getElementById('gate-station-options');
            const box = menu.getBoundingClientRect();
            return menu.dataset.side === 'above' && menu.scrollHeight > menu.clientHeight &&
                box.top > 0 && box.left > 0 && box.right <= innerWidth &&
                menu.querySelector('[aria-label="文思湖"]') && menu.querySelector('[aria-selected="true"]').dataset.value === 'north-gate';
        }""")
        screenshot(page, directory, "mobile-stations-menu")
        touch = page.context.new_cdp_session(page)
        menu_box = page.locator("#gate-station-options").bounding_box()
        x = menu_box["x"] + menu_box["width"] / 2
        swipe(touch, {"x": x, "y": menu_box["y"] + 270}, {"x": x, "y": menu_box["y"] + 110})
        page.wait_for_function("document.getElementById('gate-station-options').scrollTop > 10")
        assert page.evaluate("document.getElementById('gate-station').value === 'north-gate'")
        activate(page, '[aria-controls="gate-station-options"]', mobile=True)
        activate(page, "#close-tools", mobile=True)
        tools_state(page, False)
        screenshot(page, directory, "mobile-immersive")
        heading = page.evaluate("walkFrame.camera.quaternion.toArray()")
        swipe(touch, {"x": 175, "y": 464}, {"x": 247, "y": 472})
        page.wait_for_function("q => 1 - Math.abs(walkFrame.camera.quaternion.dot(new THREE.Quaternion(...q))) > .001", arg=heading)
        activate(page, "#landmark-trigger", mobile=True)
        tray_state(page, "pinned")
        assert frame(page) == start
        page.wait_for_function("document.querySelector('.landmark img').naturalWidth > 0")
        screenshot(page, directory, "mobile-landmarks")

        x, y = center(page, "#walk-joystick")
        stick = {"x": x, "y": y, "id": 1}
        look = {"x": 255, "y": 465, "id": 2}
        position = page.evaluate("walkFrame.camera.position.toArray()")
        heading = page.evaluate("walkFrame.camera.quaternion.toArray()")
        touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [stick, look]})
        touch.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [
            {**stick, "x": x + 30, "y": y - 30}, {**look, "x": 297, "y": 451}]})
        page.wait_for_function("p => walkFrame.camera.position.distanceTo(new THREE.Vector3(...p)) > .25", arg=position)
        page.wait_for_function("q => 1 - Math.abs(walkFrame.camera.quaternion.dot(new THREE.Quaternion(...q))) > .001", arg=heading)
        touch.send("Input.dispatchTouchEvent", {"type": "touchCancel", "touchPoints": []})
        assert not page.locator("#walk-joystick.is-held").count()
        assert page.locator("#walk-joystick").evaluate("node => !node.style.getPropertyValue('--stick-x')")
        page.wait_for_timeout(500)
        stopped = page.evaluate("walkFrame.camera.position.toArray()")
        page.wait_for_timeout(150)
        assert page.evaluate("p => walkFrame.camera.position.distanceTo(new THREE.Vector3(...p)) < .01", stopped)
        activate(page, '[data-walk-stop="hydro"]', mobile=True)
        ready(page)
        tray_state(page, "closed")
        assert page.evaluate("document.getElementById('walk-title').textContent") == "水电楼"
        tools_state(page, False)

        activate(page, "#open-tools", mobile=True)
        tools_state(page, True)
        activate(page, '[aria-controls="gate-station-options"]', mobile=True)
        page.locator('#gate-station-options [data-value="hydro-entry"]').evaluate("row => row.scrollIntoView({block: 'nearest'})")
        activate(page, '#gate-station-options [data-value="hydro-entry"]', mobile=True)
        ready(page)
        assert page.evaluate("document.getElementById('gate-station').value === 'hydro-entry'")
        screenshot(page, directory, "mobile-tools")
        activate(page, "#overview", mobile=True)
        ready(page)
        assert page.evaluate("document.getElementById('map-selection-name').textContent") == "水电楼"
        assert not issues, issues


def check_retry(browser, url, directory):
    with browser.new_page(viewport={"width": 1280, "height": 720}) as page:
        script = "**/src/walk.js?*"
        page.route(script, lambda route: route.abort("failed"))
        page.goto(url + "#hydro", wait_until="domcontentloaded")
        page.wait_for_function("window.CampusLoading?.failed")
        assert page.evaluate("document.getElementById('scene-loader-progress').hidden && !document.getElementById('scene-retry').hidden")
        screenshot(page, directory, "resource-failure")
        page.unroute(script)
        with page.expect_navigation(wait_until="domcontentloaded"):
            page.locator("#scene-retry").click()
        ready(page)
        assert page.evaluate("document.getElementById('walk-title').textContent") == "水电楼"


def check_landscape(browser, url, directory):
    with browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True) as page:
        issues = capture_errors(page)
        page.add_init_script(OBSERVE)
        page.goto(url + "?orientation=portrait", wait_until="domcontentloaded")
        ready(page)
        fullscreen = page.locator("#walk-fullscreen")
        page.evaluate("""() => {
            // Emulate fullscreen succeeding while the system remains in portrait.
            let entered = null;
            window.allowFullscreen = true;
            Object.defineProperties(document, {
                fullscreenEnabled: {get: () => window.allowFullscreen},
                fullscreenElement: {get: () => entered}
            });
            document.documentElement.requestFullscreen = async () => {
                entered = document.documentElement;
                document.dispatchEvent(new Event('fullscreenchange'));
            };
            document.exitFullscreen = async () => {
                entered = null;
                document.dispatchEvent(new Event('fullscreenchange'));
            };
            Object.defineProperty(screen.orientation, 'lock', {
                value: async (orientation) => {
                    window.requestedOrientation = orientation;
                    throw new DOMException('System rotation locked', 'NotSupportedError');
                }
            });
        }""")
        fullscreen.tap()
        page.wait_for_function("""window.requestedOrientation === 'landscape' && document.fullscreenElement &&
            innerWidth < innerHeight && walkFrame.camera.aspect > 1 &&
            document.documentElement.hasAttribute('data-roam-rotated')""")
        assert fullscreen.get_attribute("aria-pressed") == "true"
        screenshot(page, directory, "mobile-rotated-fallback")

        x, y = center(page, "#walk-joystick")
        assert x < 150 and y < 160
        origin = page.evaluate("""() => {
            const camera = walkFrame.camera;
            return {position: camera.position.toArray(), forward: camera.getWorldDirection(new THREE.Vector3()).toArray()};
        }""")
        touch = page.context.new_cdp_session(page)
        touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x + 42, "y": y}]})
        page.wait_for_function("""({position, forward}) => {
            const p = walkFrame.camera.position;
            return (p.x - position[0]) * forward[0] + (p.z - position[2]) * forward[2] > .23;
        }""", arg=origin)
        touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        heading = page.evaluate("walkFrame.camera.getWorldDirection(new THREE.Vector3()).toArray()")
        swipe(touch, {"x": 186, "y": 425}, {"x": 186, "y": 490})
        page.wait_for_function("""before => {
            const now = walkFrame.camera.getWorldDirection(new THREE.Vector3());
            return now.dot(new THREE.Vector3(...before)) < .98 && Math.abs(now.y - before[1]) < .01;
        }""", arg=heading)

        page.locator("#open-controls-touch").tap()
        box = page.locator("#controls-guide").bounding_box()
        assert box and box["x"] >= -1 and box["x"] + box["width"] <= 391
        page.locator("#controls-guide .dialog-close").tap()
        page.locator("#controls-guide").wait_for(state="hidden")
        page.locator('[aria-controls="gate-station-options"]').tap()
        options = page.locator("#gate-station-options").bounding_box()
        assert options and options["width"] > 85 and options["x"] >= 0 and options["x"] + options["width"] <= 390
        page.locator('[aria-controls="gate-station-options"]').tap()

        page.set_viewport_size({"width": 844, "height": 390})
        page.wait_for_function("!document.documentElement.hasAttribute('data-roam-rotated')")
        assert fullscreen.get_attribute("aria-pressed") == "true"
        screenshot(page, directory, "mobile-landscape")
        fullscreen.tap()
        page.wait_for_function("!document.fullscreenElement")
        assert fullscreen.get_attribute("aria-pressed") == "false"

        page.set_viewport_size({"width": 390, "height": 844})
        page.evaluate("window.allowFullscreen = false")
        fullscreen.tap()
        page.wait_for_function("!document.fullscreenElement && document.documentElement.hasAttribute('data-roam-rotated')")
        page.locator("#close-tools").tap()
        fullscreen.tap()
        page.wait_for_function("!document.documentElement.hasAttribute('data-roam-rotated') && walkFrame.camera.aspect < 1")
        assert not issues, issues


def check_mobile_controls(browser, url, directory):
    observe = OBSERVE_CAMERA.replace('camera.name === "步行视角"',
        '["步行视角", "跟随视角"].includes(camera.name)')
    with browser.new_context(viewport={"width": 360, "height": 800}, device_scale_factor=3,
                             is_mobile=True, has_touch=True) as context:
        page = context.new_page()
        issues = capture_errors(page)
        page.add_init_script(observe)
        page.goto(url, wait_until="domcontentloaded")
        ready(page)
        assert page.evaluate("""walkFrame.camera.name === '跟随视角' &&
            walkFrame.scene.getObjectByName('校园漫游角色')?.visible""")
        assert page.evaluate("""innerWidth < innerHeight && !document.fullscreenElement &&
            document.documentElement.hasAttribute('data-roam-rotated') && walkFrame.camera.aspect > 1""")
        screenshot(page, directory, "mobile-360-default-landscape")
        activate(page, "#walk-fullscreen", mobile=True)
        page.wait_for_function("!document.documentElement.hasAttribute('data-roam-rotated') && walkFrame.camera.aspect < 1")
        activate(page, "#walk-perspective", mobile=True)
        page.wait_for_function("walkFrame.camera.name === '步行视角'")
        activate(page, "#walk-perspective", mobile=True)
        page.wait_for_function("walkFrame.camera.name === '跟随视角'")
        assert not issues, issues
        page.close()

        page = context.new_page()
        issues = capture_errors(page)
        page.add_init_script(observe)
        page.goto(url + "index.html#north-gate-walk-in", wait_until="domcontentloaded")
        ready(page)
        page.locator("#walk-bike").wait_for()
        assert page.locator("#walk-bike-label").inner_text() == "骑共享电动车"
        assert page.evaluate("document.documentElement.hasAttribute('data-roam-rotated') && !document.fullscreenElement")

        def controls_separated():
            page.wait_for_function("""() => {
                const group = '.walk-mobility, .walking-actions, .walk-toolbar, #landmark-trigger, #walk-joystick';
                const nodes = [...document.querySelectorAll('.walk-mobility button, .walking-actions button, ' +
                    '.walk-toolbar button, #landmark-trigger, #walk-joystick')]
                    .filter(node => node.getClientRects().length && !node.closest('.tool-options'));
                return nodes.length >= 10 && nodes.every(node => {
                    const {left, right, top, bottom} = node.getBoundingClientRect();
                    const result = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
                    return node.contains(result) && nodes.every(other => {
                        if (other.closest(group) === node.closest(group)) return true;
                        const box = other.getBoundingClientRect();
                        return Math.min(right, box.right) - Math.max(left, box.left) < 1 ||
                            Math.min(bottom, box.bottom) - Math.max(top, box.top) < 1;
                    });
                });
            }""")

        controls_separated()
        screenshot(page, directory, "mobile-360-rotated-board")
        activate(page, "#open-tour", mobile=True)
        page.locator("#places-panel").wait_for()
        activate(page, "#close-places", mobile=True)
        activate(page, "#walk-bike", mobile=True)
        page.wait_for_function("document.querySelector('#viewport').dataset.vehicle === 'electric'")
        controls_separated()
        x, y = center(page, "#walk-joystick")
        touch = page.context.new_cdp_session(page)
        touch.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x - 42, "y": y}]})
        page.locator("#walk-reversing").wait_for(timeout=6000)
        controls_separated()
        screenshot(page, directory, "mobile-360-rotated-reverse")
        touch.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        page.set_viewport_size({"width": 800, "height": 360})
        page.wait_for_function("!document.documentElement.hasAttribute('data-roam-rotated')")
        controls_separated()
        screenshot(page, directory, "mobile-360-native-ride")
        assert not issues, issues


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--screenshots", type=Path)
    parser.add_argument("--channel", choices=("chrome", "msedge"), default="chrome")
    options = parser.parse_args()
    folder = options.screenshots
    if folder:
        folder.mkdir(parents=True, exist_ok=True)
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(StaticFiles, directory=SITE)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            url = f"http://127.0.0.1:{server.server_port}/"
            with sync_playwright() as play:
                browser = play.chromium.launch(channel=options.channel, args=["--enable-unsafe-swiftshader"])
                desktop(browser, url, folder)
                print("Desktop hover, pinning, keyboard, and sandbox passed", flush=True)
                phone(browser, folder)
                print("Offline touch modes, diagonal joystick and simultaneous look, cancellation, and scene changes passed", flush=True)
                check_landscape(browser, url, folder)
                print("Landscape fallback, rotated touch input, native layout and exit passed", flush=True)
                check_mobile_controls(browser, url, folder)
                print("Default landscape and third-person on entry, portrait exit, and 360px riding controls passed", flush=True)
                check_retry(browser, url, folder)
                print("Resource failure and retry at a linked landmark passed", flush=True)
                browser.close()
        finally:
            server.shutdown()
