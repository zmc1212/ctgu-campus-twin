"""Exercise the immersive interface on the HTTP and offline file entry points."""

from argparse import ArgumentParser
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

from check_walk import OBSERVE, SITE, StaticFiles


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
        page.goto((SITE / "index.html").as_uri(), wait_until="domcontentloaded")
        ready(page)
        start = frame(page)
        tray_state(page, "closed")
        tools_state(page, True)
        assert page.evaluate("[...document.querySelectorAll('[data-walk-move]')].every(b => b.offsetWidth >= 44 && b.offsetHeight >= 44)")
        assert page.locator("#close-tools span").is_visible()
        activate(page, "#open-controls-touch", mobile=True)
        assert page.locator(".controls-touch .touch-direction").is_visible()
        screenshot(page, directory, "mobile-controls-guide")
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

        position = page.evaluate("walkFrame.camera.position.toArray()")
        activate(page, '[data-walk-move="forward"]', mobile=True)
        page.wait_for_function("p => walkFrame.camera.position.distanceTo(new THREE.Vector3(...p)) > .25", arg=position)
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
                print("Offline touch drawer, movement, and scene changes passed", flush=True)
                check_retry(browser, url, folder)
                print("Resource failure and retry at a linked landmark passed", flush=True)
                browser.close()
        finally:
            server.shutdown()
