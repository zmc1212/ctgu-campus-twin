"""Exercise the avatar and the north-gate cycle route in Chrome over HTTP and offline."""

import argparse
import functools
import json
import math
from contextlib import contextmanager
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

from check_ningju import finish_trace
from check_walk import OBSERVE, SITE, StaticFiles


HOOK = OBSERVE.replace('camera.name === "步行视角"', '["步行视角","跟随视角","驾驶视角"].includes(camera.name)').replace(
    'const render = renderer.render;', 'window.mobilityGL=renderer.getContext(); const render=renderer.render;')
MONITOR = """
const mobilityQA = {ready:0, input:0, firstMove:0, switchAt:0, modelReady:0, route:'', frames:[], longTasks:[]};
window.mobilityQA = mobilityQA;
window.currentWalker = () => {
  const f = window.walkFrame;
  return f?.camera.name==='跟随视角' ? f.scene.getObjectByName('校园漫游角色') : f?.camera;
};
new PerformanceObserver(entries => {
  for (const task of entries.getEntries()) if (task.duration >= 100) {
    const p = currentWalker()?.position;
    mobilityQA.longTasks.push({start:task.startTime, duration:task.duration, route:mobilityQA.route,
      at:p && [p.x,p.z]});
  }
}).observe({entryTypes:['longtask']});
let oldFrame;
requestAnimationFrame(function watch(t) {
  const f = window.walkFrame, p = currentWalker()?.position, q = mobilityQA;
  if (p && document.querySelector('#viewport').dataset.ready === 'true' && !CampusLoading.active) {
    if (!q.ready) q.ready = t;
    if (q.input && !q.firstMove && Math.hypot(p.x-q.x,p.z-q.z)>.005) q.firstMove=t-q.input;
    if (q.switchAt && !q.modelReady && f.camera.name==='跟随视角') q.modelReady=t-q.switchAt;
    if (q.route && f.frame !== oldFrame) q.frames.push([q.route,t,p.x,p.z]);
    oldFrame = f.frame;
  }
  requestAnimationFrame(watch);
});
"""
ACTOR = "walkFrame.scene.getObjectByName('校园漫游角色')"
BOUNDARY = "walkFrame.scene.getObjectByName('空气墙碰撞波纹')"
LANDING = "walkFrame.scene.getObjectByName('车辆空投落点')"
TRAVEL = "document.querySelector('#viewport').dataset.travel"
READY = "window.mobilityQA.ready && document.querySelector('#viewport').dataset.ready === 'true'"


@contextmanager
def control(page, touch_session, direction):
    key = {"forward": "w", "back": "s", "left": "a", "right": "d"}[direction]
    if touch_session:
        box = page.locator("#walk-joystick").bounding_box()
        assert box, direction
        dx, dy = {"forward": (0, -1), "back": (0, 1), "left": (-1, 0), "right": (1, 0)}[direction]
        touch_session.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [
            {'x': box['x'] + box['width']*(.5 + dx*.35), 'y': box['y'] + box['height']*(.5 + dy*.35)}]})
    else:
        page.keyboard.down(key)
    try:
        yield
    finally:
        if touch_session:
            touch_session.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        else:
            page.keyboard.up(key)


def arriving(page, address):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
    page.add_init_script(HOOK)
    page.add_init_script(MONITOR)
    page.goto(address, wait_until='commit')
    page.wait_for_function(READY, timeout=90000)
    return errors


def position(page):
    return page.evaluate('currentWalker().position.toArray()')


def steer_toward(page, touch_session, x, z):
    start = position(page)
    aim = math.atan2(x-start[0],start[2]-z)
    error = f'goal => Math.atan2(Math.sin(goal+{ACTOR}.rotation.y),Math.cos(goal+{ACTOR}.rotation.y))'
    for _ in range(8):
        delta = page.evaluate(error,aim)
        if abs(delta) < .043:
            return
        direction = 'left' if delta < 0 else 'right'
        with control(page,touch_session,direction):
            page.wait_for_function(f"""([aim,sign]) => {{ const d=({error})(aim);
                return Math.abs(d)<.034 || Math.sign(d)!==sign; }}""",
                arg=[aim,math.copysign(1,delta)],timeout=6000)
    raise AssertionError(f'Could not turn towards {(x,z)} from {position(page)}')


def brake(page, touch_session):
    with control(page,touch_session,'back'):
        page.wait_for_function("document.getElementById('walk-speed-value').textContent==='0'")


def frame_stats(rows):
    frames = [(b[1]-a[1], b[0], b[1], b[2:]) for a,b in zip(rows, rows[1:]) if a[0] == b[0]]
    ordered = sorted(frame[0] for frame in frames)
    assert ordered, 'No rendered frames were recorded'
    longest = max(frames)
    return {'p95_ms': round(ordered[math.ceil(len(ordered)*.95)-1], 1),
            'p99_ms': round(ordered[math.ceil(len(ordered)*.99)-1], 1),
            'longest_ms': round(longest[0], 1), 'longest_at': longest[3],
            'longest_time_ms': round(longest[2], 1), 'leg': longest[1],
            'over_100_ms': sum(frame[0] > 100.01 for frame in frames)}


def first_look_test(browser, address, touch, trace):
    width, height = (390,844) if touch else (1093,917)
    with browser.new_context(viewport={'width': width, 'height': height},
                             device_scale_factor=2 if touch else 1,
                             has_touch=touch, is_mobile=touch, offline=touch) as context:
        page = context.new_page()
        cdp = context.new_cdp_session(page) if touch or trace else None
        if trace:
            cdp.send('Tracing.start', {'categories':'devtools.timeline,blink.user_timing,v8', 'transferMode':'ReturnAsStream'})
        requests = set()
        page.on('request', lambda request: requests.add(request.url.split('?')[0].rsplit('/', 1)[-1]))
        errors = arriving(page, address)
        before = position(page)
        initial_yaw = page.evaluate("walkFrame.camera.getWorldDirection(new THREE.Vector3()).x")
        page.evaluate("mobilityQA.route='first look'")
        x, y = width // 2, height // 2
        if touch:
            def point(kind, dx=0):
                cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': (
                    [] if kind == 'touchEnd' else [{'x': x+dx, 'y': y}])})

            point('touchStart')
        else:
            page.mouse.move(x, y)
            page.mouse.down()
        try:
            for i in range(1, 27):
                dx = min(i, 27-i) * 5
                if touch:
                    point('touchMove', dx)
                else:
                    page.mouse.move(x+dx, y)
                if i == 13:
                    page.wait_for_function("""x=>
                        Math.abs(walkFrame.camera.getWorldDirection(new THREE.Vector3()).x-x)>.15
                    """, arg=initial_yaw)
                page.wait_for_timeout(35)
            assert not requests.intersection(
                {'remy.js', 'GLTFLoader.js', 'north-approach.js', 'walk-surfaces.js', 'north-gate-reference.js',
                 'ningju-reflection.js', 'reflection-probes.js', 'city-bike.js', 'electric-bike.js', 'sport-sedan.js',
                 'walk-sounds.js'}), requests
        finally:
            if touch:
                point('touchEnd')
            else:
                page.mouse.up()
        assert math.dist(position(page),before)<.001
        stats = frame_stats(page.evaluate('mobilityQA.frames'))
        page.wait_for_function("""window.CampusGateSamples && walkFrame.scene.getObjectByName('凝聚新天地幕墙玻璃 0')
            ?.material.userData.ningjuProbeReady""", timeout=20000)
        assert not errors, errors
        if trace:
            finish_trace(cdp,page,trace)
        return stats


def boundary_test(browser, address, touch):
    """Walk into the invisible edge next to the Wensi Lake bridge."""
    width, height = (390,844) if touch else (1280,720)
    with browser.new_context(viewport={'width': width, 'height': height},
                             device_scale_factor=2 if touch else 1,
                             has_touch=touch, is_mobile=touch, offline=touch) as context:
        page = context.new_page()
        touch_session = context.new_cdp_session(page) if touch else None
        errors = arriving(page,address+'#wensi-shore')
        if not touch:
            page.keyboard.press('v')
            page.wait_for_function("walkFrame.camera.name==='跟随视角'",timeout=30000)
        assert page.evaluate(f"!{BOUNDARY}?.visible")
        with control(page,touch_session,'forward'):
            page.wait_for_function(f"{BOUNDARY}?.visible",timeout=16000)
            page.wait_for_function(f"{BOUNDARY}.material.uniforms.progress.value>.15",timeout=3000)
            blocked = position(page)
            assert page.evaluate(f"""()=>{{
                const wall = {BOUNDARY}, p = currentWalker().position;
                return Math.hypot(wall.position.x-p.x,wall.position.z-p.z)<.42 &&
                    !CampusNorthApproachGround.canWalk(wall.position.x,wall.position.z) &&
                    Math.min(...wall.material.uniforms.sides.value.toArray())<1.60 &&
                    wall.layers.test(walkFrame.camera.layers);
            }}""")
            if touch:
                page.emulate_media(reduced_motion='reduce')
                page.wait_for_function(f"{BOUNDARY}.visible && {BOUNDARY}.material.uniforms.progress.value===1")
        with control(page,touch_session,'back'):
            page.wait_for_function("p=>Math.hypot(currentWalker().position.x-p[0],currentWalker().position.z-p[2])>.27",
                                   arg=blocked,timeout=6000)
        page.wait_for_function(f"!{BOUNDARY}?.visible",timeout=3000)
        assert not errors, errors


def vehicle_test(browser, address, touch):
    width, height = (390,844) if touch else (1280,720)
    kind, code, asset, stop = (('electric','BANDIT','electric-bike','yunlin-crossing') if touch else
                               ('sedan','COMET','sport-sedan','north-gate'))
    with browser.new_context(viewport={'width':width,'height':height},
                             device_scale_factor=2 if touch else 1,
                             has_touch=touch,is_mobile=touch,offline=touch) as context:
        page = context.new_page()
        touch_session = context.new_cdp_session(page) if touch else None
        errors = arriving(page,address+'#'+stop)
        dialog = page.get_by_role('dialog',name='车辆秘籍')
        entered = dialog.locator('.cheat-keys .is-complete')
        if touch:
            page.get_by_role('button',name='秘籍').tap()
            assert dialog.get_by_role('button',name='共享电动车').get_attribute('aria-pressed')=='true'
            dialog.get_by_role('button',name='输入 T').tap()
            assert entered.count()==0
            for letter in code:
                dialog.get_by_role('button',name='输入 '+letter).tap()
        else:
            page.keyboard.press('c')
            page.keyboard.type('co')
            assert entered.count()==2
            page.keyboard.press('Backspace')
            assert entered.count()==1
            page.keyboard.press('x')
            assert entered.count()==0
            page.keyboard.type(code)
        dialog.wait_for(state='hidden',timeout=16000)
        page.wait_for_function(f"""asset=>{{
            const marker={LANDING};
            if (!marker) return false;
            const car=walkFrame.scene.children.find(o=>o.userData.asset===asset &&
                Math.hypot(o.position.x-marker.position.x,o.position.z-marker.position.z)<.1);
            if (!car || car.position.y<marker.position.y+2) return false;
            window.testDrop=car;
            window.dropStart=car.position.y;
            return true;
        }}""",arg=asset,timeout=5000)
        assert page.locator('#viewport').get_attribute('data-vehicle')==''
        page.wait_for_function("testDrop.position.y<dropStart-.55",timeout=5000)
        page.wait_for_function(f"!{LANDING}",timeout=5000)
        assert page.evaluate('testDrop.position.y<dropStart-2')
        with control(page,touch_session,'forward'):
            page.wait_for_function("""Math.hypot(currentWalker().position.x-testDrop.position.x,
                currentWalker().position.z-testDrop.position.z)<2.05""",timeout=8500)
        button = page.get_by_role('button',name='骑共享电动车' if touch else '驾驶小轿车')
        (button.tap if touch else button.click)()
        page.wait_for_function("kind=>document.querySelector('#viewport').dataset.vehicle===kind",arg=kind,timeout=6000)
        if touch:
            page.wait_for_function("testDrop.getObjectByName('Kickstand').visible===false")
            assert page.evaluate("""['Front_Basket','Footboard','Rear_Hub_Motor'].every(name=>
                testDrop.getObjectByName(name)) && !testDrop.getObjectByName('Crank')""")
            page.get_by_role('button',name='加速',exact=True).tap()
        else:
            page.wait_for_function("walkFrame.camera.name==='驾驶视角'")
            page.keyboard.press('v')
            page.wait_for_function(f"walkFrame.camera.name==='跟随视角' && {ACTOR}?.userData.pose==='drive'",timeout=30000)
            page.keyboard.down('Shift')
        try:
            with control(page,touch_session,'forward'):
                page.wait_for_function("""min=>Number(document.querySelector('#walk-speed-value').textContent)>=min""",
                                       arg=33 if touch else 49,timeout=10000)
                top = int(page.locator('#walk-speed-value').text_content())
        finally:
            if not touch:
                page.keyboard.up('Shift')
        with control(page,touch_session,'back'):
            page.locator('#walk-reversing').wait_for(timeout=6000)
        button = page.get_by_role('button',name='下车')
        (button.tap if touch else button.click)()
        page.wait_for_function("document.querySelector('#viewport').dataset.vehicle===''",timeout=9000)
        if touch:
            page.wait_for_function("testDrop.getObjectByName('Kickstand').visible===true")
        assert not errors, errors
        return top


def ride_test(browser, address, touch, trace):
    width, height = (390,844) if touch else (1280,720)
    context = browser.new_context(viewport={'width': width, 'height': height},
                                  device_scale_factor=2 if touch else 1,
                                  has_touch=touch, is_mobile=touch, offline=touch)
    page = context.new_page()
    cdp = context.new_cdp_session(page) if touch or trace else None
    touch_session = cdp if touch else None
    if trace:
        cdp.send('Tracing.start', {'categories':'devtools.timeline,blink.user_timing,v8', 'transferMode':'ReturnAsStream'})
    errors = arriving(page, address + '#north-gate-walk-in')

    def activate(selector, key=None):
        if not touch and key:
            page.keyboard.press(key)
        else:
            button = page.locator(selector)
            (button.tap if touch else button.click)()

    page.evaluate("Object.assign(mobilityQA,{input:performance.now(), x:currentWalker().position.x,z:currentWalker().position.z})")
    with control(page,touch_session,'forward'):
        page.wait_for_function('mobilityQA.firstMove > 0', timeout=6000)
    assert page.evaluate('walkFrame.camera.name') == '步行视角'
    page.evaluate('mobilityQA.switchAt=performance.now()')
    activate('#walk-perspective', 'v')
    page.wait_for_function('mobilityQA.modelReady > 0', timeout=60000)
    assert page.evaluate(f"{ACTOR}.userData.character") == 'Remy'
    head_height = page.evaluate(f"""() => {{const a={ACTOR}, head=a.getObjectByName('mixamorigHead');
        return head.getWorldPosition(new THREE.Vector3()).y-a.position.y;}}""")
    assert .68 < head_height < .93, head_height

    start = position(page)
    with control(page,touch_session,'forward'):
        page.wait_for_function(f"{ACTOR}.userData.pose==='walk' && currentWalker().position.z < {start[2]-.36}")
        joint = page.evaluate(f"{ACTOR}.getObjectByName('mixamorigLeftLeg').quaternion.toArray()")
        page.wait_for_function(f"q=>{ACTOR}.getObjectByName('mixamorigLeftLeg').quaternion.toArray().some((n,i)=>Math.abs(n-q[i])>.045)", arg=joint)
    if touch:
        activate('#walk-sprint')
    else:
        page.keyboard.down('Shift')
    try:
        start = position(page)
        with control(page,touch_session,'back'):
            page.wait_for_function(f"{ACTOR}.userData.pose==='run' && currentWalker().position.z > {start[2]+.60}")
    finally:
        if touch:
            activate('#walk-sprint')
        else:
            page.keyboard.up('Shift')

    assert page.locator('#walk-bike-label').inner_text() == '骑共享电动车'
    activate('#walk-bike', 'e')
    page.wait_for_function(f"{TRAVEL}==='bike' && {ACTOR}.userData.pose==='ride'")
    assert page.evaluate(f"""() => {{
        const rider={ACTOR};
        const scooter=walkFrame.scene.children.find(o=>
            o.userData.asset==='electric-bike' && o.position.distanceTo(rider.position)<.06);
        const deck=scooter?.getObjectByName('Footboard');
        return !!deck && ['Left','Right'].every((side,i)=>{{
            const toe=rider.getObjectByName('mixamorig'+side+'ToeBase');
            const at=deck.worldToLocal(toe.getWorldPosition(new THREE.Vector3()));
            return at.x*(i===0?1:-1)>.035 && Math.abs(at.x)<.16 &&
                at.y>=-.015 && at.y<.045 && Math.abs(at.z)<.13;
        }});
    }}"""), 'Both feet should rest on the fixed footboard'
    page.evaluate("mobilityQA.route='向内穿过北门';performance.mark(mobilityQA.route)")
    with control(page,touch_session,'forward'):
        page.wait_for_function('currentWalker().position.z < -28.5', timeout=25000)
    brake(page,touch_session)
    page.evaluate("mobilityQA.route=''")
    assert page.evaluate("!!walkFrame.scene.getObjectByName('门廊后灰色步道')")
    assert page.evaluate("document.getElementById('walk-place').textContent") == '大学路北段'

    parked_before_turn = position(page)
    activate('#walk-perspective', 'v')
    page.wait_for_function("walkFrame.camera.name==='步行视角'")
    assert not page.evaluate(f'{ACTOR}.visible')
    assert math.dist(position(page)[::2], parked_before_turn[::2]) < .06
    activate('#walk-perspective', 'v')
    page.wait_for_function("walkFrame.camera.name==='跟随视角'")
    for x,z,label in [(10.45,-14,'回到门廊'), (10.35,1.25,'到达北门外')]:
        steer_toward(page,touch_session,x,z)
        page.evaluate('label=>{mobilityQA.route=label;performance.mark(label)}',label)
        with control(page,touch_session,'forward'):
            page.wait_for_function('z=>currentWalker().position.z > z',arg=z,timeout=15000)
        brake(page,touch_session)
        page.evaluate("mobilityQA.route=''")
    bike_position = position(page)
    activate('#walk-bike', 'e')
    page.wait_for_function(f"{TRAVEL}==='walk' && {ACTOR}.userData.pose==='idle'")
    assert .4 < math.dist(position(page)[::2],bike_position[::2]) < .63
    assert page.locator('#walk-speed').is_hidden()

    samples = page.evaluate('mobilityQA')
    samples['ride_frames'] = frame_stats(samples.pop('frames'))
    samples['near_ready'] = samples['modelReady'] + samples['switchAt']
    samples['renderer'] = page.evaluate("""()=>{const gl=mobilityGL, ext=gl.getExtension('WEBGL_debug_renderer_info');
        return ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);} """)
    assert not errors, errors
    if trace:
        finish_trace(cdp,page,trace)
    context.close()
    return samples


def recovery_test(browser, address):
    page = browser.new_page(viewport={'width':1280,'height':720})
    requests = 0

    def fail_first(route):
        nonlocal requests
        requests += 1
        if requests == 1:
            route.abort()
        else:
            route.continue_()

    page.route('**/assets/mobility/remy.js*', fail_first)
    arriving(page,address)
    assert requests == 0
    page.keyboard.press('v')
    page.get_by_role('button', name='人物加载失败，点击重试').wait_for(timeout=20000)
    assert page.evaluate('walkFrame.camera.name') == '步行视角'
    page.keyboard.press('v')
    page.wait_for_function("walkFrame.camera.name==='跟随视角'",timeout=60000)
    assert requests == 2, requests
    page.close()


def bollard_test(browser, address, wedged=False, touch=False):
    """Place a test bicycle beside the actual seven bollards on Yunlin Road."""
    width,height = (390,844) if touch else (1280,720)
    context = browser.new_context(viewport={'width':width,'height':height},has_touch=touch,is_mobile=touch)
    page = context.new_page()
    touch_session = context.new_cdp_session(page) if touch else None
    source = (SITE/'src/walk-mobility.js').read_text(encoding='utf-8')
    start = """(() => {
      const junction=CampusNorthApproachGround.yunlin;
      const posts=junction.corner(-1,-1,.53);
      const [px,pz]=posts[6], [qx,qz]=posts[8], [cx,cz]=junction.point(0,0);
      const wedged=TEST_WEDGED;
      const heading=wedged?Math.atan2(qx-px,pz-qz):Math.atan2(px-cx,cz-pz);
      const x=wedged?(px+qx)/2:px-Math.sin(heading)*1.38;
      const z=wedged?(pz+qz)/2:pz+Math.cos(heading)*1.38;
      return window.yunlinFixture={north:true,electric:true,x,z,heading,post:[px,pz]};
    })(),""".replace('TEST_WEDGED','true' if wedged else 'false')
    source = source.replace('const bikesAtStart = [','const bikesAtStart = ['+start,1)
    page.route('**/src/walk-mobility.js*',lambda route:route.fulfill(
        status=200,content_type='application/javascript; charset=utf-8',body=source))
    portrait = '?orientation=portrait' if touch else ''
    errors = arriving(page,address+portrait+'#yunlin-crossing')
    page.evaluate("""()=>{const {x,z}=yunlinFixture;walkFrame.camera.position.set(x,CampusNorthGate.walkHeight(x,z)+1.66/1.86,z);} """)
    page.keyboard.press('e')
    page.wait_for_function(f"{TRAVEL}==='bike'")
    with control(page,touch_session,'forward'):
        page.get_by_role('button',name='退回安全处').wait_for(timeout=10000)
    collision = position(page)
    if not wedged:
        assert page.evaluate(f"{BOUNDARY}?.visible")
        post = page.evaluate('yunlinFixture.post')
        assert .35 < math.dist(collision[::2],post) < .75, collision
        with control(page,touch_session,'back'):
            page.wait_for_function('p=>Math.hypot(currentWalker().position.x-p[0],currentWalker().position.z-p[2])>.27',arg=collision,timeout=6500)
            assert page.locator('#walk-reversing').is_visible()
        assert page.locator('#walk-bike-recover').is_hidden()
        page.wait_for_function(f"!{BOUNDARY}?.visible",timeout=3000)
    elif touch:
        with control(page,touch_session,'back'):
            page.locator('#walk-bike-notice').filter(has_text='已退回可通行处').wait_for(timeout=7000)
        assert math.dist(collision[::2],position(page)[::2])>.39
    else:
        page.get_by_role('button',name='退回安全处').click()
        page.locator('#walk-bike-notice').filter(has_text='已退回可通行处').wait_for(timeout=5000)
        assert math.dist(collision[::2],position(page)[::2])>.39
    if page.evaluate(TRAVEL) == 'bike':
        page.keyboard.press('e')
    page.wait_for_function(f"{TRAVEL}==='walk'")
    assert not errors,errors
    context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, help='Save render frame and cold-start measurements as JSON')
    parser.add_argument('--device', choices=('desktop','touch','both'), default='both')
    parser.add_argument('--trace-dir', type=Path, help='Save the Chrome timeline for each selected viewport')
    parser.add_argument('--bollards', action='store_true', help='Run only the collision and escape checks at Yunlin Road')
    parser.add_argument('--vehicles', action='store_true', help='Run only the guided airdrop and boosted driving checks')
    options = parser.parse_args()
    if options.trace_dir:
        options.trace_dir.mkdir(parents=True,exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1',0),functools.partial(StaticFiles,directory=SITE)) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        address = f'http://127.0.0.1:{server.server_port}/'
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(channel='chrome', args=['--enable-gpu',
                    '--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--use-angle=d3d11'])
                results = {}
                if options.bollards:
                    bollard_test(browser,address)
                    bollard_test(browser,address,wedged=True)
                    bollard_test(browser,address,wedged=True,touch=True)
                    print('Yunlin Road braking, reversing, and escape passed on desktop and touch.',flush=True)
                    browser.close()
                    return
                for device, entry in [('desktop',address),('touch',(SITE/'index.html').as_uri()+'?orientation=portrait')]:
                    if options.device not in (device,'both'):
                        continue
                    if options.vehicles:
                        results[device] = {'boost_kmh':vehicle_test(browser,entry,device=='touch')}
                        print(device,json.dumps(results[device],ensure_ascii=False),flush=True)
                        continue
                    trace = options.trace_dir / f'mobility-{device}.json' if options.trace_dir else None
                    look_trace = options.trace_dir / f'first-look-{device}.json' if options.trace_dir else None
                    first_look = first_look_test(browser,entry,device=='touch',look_trace)
                    boundary_test(browser,entry,device=='touch')
                    print(device,'boundary ripple and retreat passed.',flush=True)
                    results[device] = ride_test(browser,entry,device=='touch',trace)
                    results[device]['first_look'] = first_look
                    print(device,json.dumps(results[device],ensure_ascii=False),flush=True)
                if not options.vehicles:
                    recovery_test(browser,address)
                    print('Failed avatar request and retry passed.',flush=True)
                    if options.device == 'both':
                        bollard_test(browser,address)
                        bollard_test(browser,address,wedged=True)
                        bollard_test(browser,address,wedged=True,touch=True)
                        print('Yunlin Road braking, reversing, and escape passed on desktop and touch.',flush=True)
                browser.close()
        finally:
            server.shutdown()
    if options.output:
        options.output.write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')


if __name__ == '__main__':
    main()
