"""Measure a normal-speed round trip beside the north gate or along its inside avenue."""
from argparse import ArgumentParser
from contextlib import contextmanager
from functools import partial
from http.server import ThreadingHTTPServer
import json
import math
from pathlib import Path
from threading import Thread

from playwright.sync_api import TimeoutError as PlaywrightTimeout, sync_playwright

from check_walk import CHECK_GATE_EXTERIOR, CHECK_INNER_ENTRY, CHECK_NORTH_APPROACH, CHECK_YUNLIN_ROADS, OBSERVE, SITE, StaticFiles


FORECOURT = (-13.82, 26.45)
OUTBOUND = [(-12.60, 21.55), (-10.45, 17.90), (-9.40, 10.20), (-9.08, 3.70), (-8.86, -.90)]
MONITOR = """
window.frontageRun={ready:0,detail:0,segment:0,label:'',samples:[],onsets:{}};
function markInput(){
  const r=frontageRun,p=window.walkFrame?.camera.position;
  if(r.label && p){r.down=performance.now();r.x=p.x;r.z=p.z;}
}
addEventListener('keydown', e=>{if(e.code==='KeyW')markInput();},true);
addEventListener('pointerdown', e=>{if(e.target.closest('[data-walk-move="forward"]'))markInput();},true);
requestAnimationFrame(function tick(t){
  const r=frontageRun,f=window.walkFrame;
  if(f && document.querySelector('#viewport').dataset.ready==='true' && !CampusLoading.active){
    if(!r.ready)r.ready=t;
    const avenue=location.hash==='#north-gate-walk-in';
    if(avenue && !r.connection && !f.scene.getObjectByName('北门门洞内的大学路远景'))r.connection=t;
    if(!r.detail){
      if(avenue){
        if(f.scene.getObjectByName('门廊后灰色步道') && f.scene.getObjectByName('门内分隔绿岛草面'))r.detail=t;
      }else if(location.hash==='#huanghe-junction'){
        if(f.scene.getObjectByName('门内三角导流标线') && f.scene.getObjectByName('黄河路白色过街带'))r.detail=t;
      }else if(location.hash==='#yunlin-crossing'){
        if(f.scene.getObjectByName('云林路口四侧浅色过街带') && f.scene.getObjectByName('大学路中心栏竖片'))r.detail=t;
      }else{
        const near=f.scene.getObjectByName('凝聚新天地近处构件');
        const pane=f.scene.getObjectByName('凝聚新天地幕墙玻璃 0')?.material;
        if(near?.visible && pane?.userData.ningjuProbeReady)r.detail=t;
      }
    }
    if(r.label && r.down){
      const {x,z}=f.camera.position;
      if(!r.moving && Math.hypot(x-r.x,z-r.z)>.0003){
        r.moving=true;r.onsets[r.label]=Math.max(0,Math.round(t-r.down));
        performance.mark('motion:'+r.label);
      }
      r.samples.push([t,f.frame,r.segment,r.label,x,z,r.moving]);
    }
  }
  requestAnimationFrame(tick);
});
"""
GEOMETRY = """() => {
  const {scene}=walkFrame, mall=scene.getObjectByName('凝聚新天地'), gate=CampusNorthGate;
  const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  const steps=mall.getObjectByName('入口台基灰石');
  if(!steps || !mall.getObjectByName('凝聚新天地屋顶镂空中英文标识')?.material.alphaTest)
    throw Error('坡台或屋顶镂空字缺失');
  for(const [d,y] of [[.80,.100],[.63,.173],[.46,.246],[.26,.319],[.08,.319]]){
    const x=-14.25+d,z=14.10;
    ray.set(new THREE.Vector3(x,6,z),down);
    const hit=ray.intersectObject(steps)[0]?.point.y;
    if(!Number.isFinite(hit) || Math.abs(hit-y)>.001 || Math.abs(gate.walkHeight(x,z)-y)>.001)
      throw Error('玻璃门前台阶高程 '+JSON.stringify({d,y,hit,walk:gate.walkHeight(x,z)}));
  }
  for(const [x,z,blocked] of [[-12.08,17.45,true],[-12.10,.33,true],[-11.34,5.18,true],
    [-15,14.10,true],[-12.72,-5,true],[-11.70,5.18,true],[-12.05,-6.77,true],
    [-12.80,14.10,false],[-11.80,6.42,false]]){
    if(CampusNingju.blocks(x,z)!==blocked)throw Error('商场通行边界 '+[x,z,blocked]);
  }
}"""


class Walker:
    def __init__(self, page, cdp, touch):
        self.page, self.cdp, self.touch = page, cdp, touch
        self.w, self.h = page.viewport_size.values()

    def pointer(self, event, *points):
        self.cdp.send("Input.dispatchTouchEvent", {
            "type": event, "touchPoints": [{"x": x, "y": y} for x, y in points],
        })

    def pose(self):
        return self.page.evaluate("""() => [walkFrame.camera.position.toArray(),
            walkFrame.camera.getWorldDirection(new THREE.Vector3()).toArray()]""")

    def aim(self, x, y, z):
        (px, py, pz), facing = self.pose()
        yaw = (math.atan2(x-px, pz-z) - math.atan2(facing[0], -facing[2]) + math.pi) % (2*math.pi) - math.pi
        pitch = math.atan2(y-py, math.hypot(px-x, pz-z)) - math.asin(facing[1])
        gain = .0066 if self.touch else .0049
        count = max(1, math.ceil(abs(yaw/gain)/(.62*self.w)), math.ceil(abs(pitch/gain)/(.35*self.h)))
        dx, dy = yaw/gain/count, -pitch/gain/count
        a, b = self.w*.52-dx/2, self.h*.54-dy/2
        for _ in range(count):
            if self.touch:
                self.pointer("touchStart", (a, b))
                self.pointer("touchMove", (a+dx/2, b+dy/2))
                self.pointer("touchMove", (a+dx, b+dy))
                self.pointer("touchEnd")
            else:
                self.page.mouse.move(a, b)
                self.page.mouse.down()
                self.page.mouse.move(a+dx, b+dy, steps=4)
                self.page.mouse.up()

    @contextmanager
    def forward(self, label):
        self.page.evaluate("""s=>{const r=frontageRun;r.segment++;r.label=s;r.down=0;r.moving=false;
                                  performance.mark('walk:'+s);}""", label)
        if self.touch:
            box = self.page.locator('[data-walk-move="forward"]').bounding_box()
            self.pointer("touchStart", (box["x"]+box["width"]/2, box["y"]+box["height"]/2))
        else:
            self.page.keyboard.down("w")
        try:
            yield
        finally:
            if self.touch:
                self.pointer("touchEnd")
            else:
                self.page.keyboard.up("w")
            self.page.evaluate("frontageRun.label=''")

    def go(self, point, label):
        (x, y, z), _ = self.pose()
        self.aim(point[0], y, point[1])
        with self.forward(label):
            try:
                self.page.wait_for_function("""([x,z])=>
                    Math.hypot(walkFrame.camera.position.x-x,walkFrame.camera.position.z-z)<.37""",
                    arg=point, timeout=20000)
            except PlaywrightTimeout as exc:
                raise AssertionError(f"{label}: stopped at {self.pose()} on the way to {point}") from exc


def frame_stats(samples, rendered):
    previous = None
    intervals = []
    for sample in samples:
        time, frame, section, label, x, z, moving = sample
        # A short tap steps on release. The 160 ms hold gesture is measured as input latency.
        if rendered and not moving:
            continue
        if previous and section == previous[2]:
            if rendered and frame == previous[1]:
                continue
            intervals.append((round(time-previous[0], 1), label, round(x, 2), round(z, 2), round(time)))
        previous = sample
    intervals.sort()
    assert intervals, "Route produced no moving frames"
    return {
        "frames": len(intervals), "p95_ms": intervals[math.ceil(.95*len(intervals))-1][0],
        "p99_ms": intervals[math.ceil(.99*len(intervals))-1][0], "max_ms": intervals[-1][0],
        "over_100_ms": sum(item[0]>100 for item in intervals), "worst": intervals[-1],
    }


def finish_trace(cdp, page, path):
    complete = []
    cdp.once("Tracing.tracingComplete", lambda event: complete.append(event["stream"]))
    cdp.send("Tracing.end")
    while not complete:
        page.wait_for_timeout(50)
    with path.open("w", encoding="utf8") as target:
        while True:
            block = cdp.send("IO.read", {"handle": complete[0]})
            target.write(block["data"])
            if block["eof"]:
                break
    cdp.send("IO.close", {"handle": complete[0]})


def check_recovery(browser, url):
    """Break the first optional atlas request and keep using the same scene through recovery."""
    with browser.new_context(viewport={"width": 1280, "height": 720}) as context:
        page = context.new_page()
        failures = []
        page.on("pageerror", lambda error: failures.append(str(error)))
        page.route("**/data/ningju-reflection.js*", lambda route: route.abort("failed"), times=1)
        page.add_init_script(OBSERVE)
        page.add_init_script(MONITOR)
        page.goto(url+"#north-gate-shops", wait_until="commit")
        page.wait_for_function("frontageRun.ready")
        walker = Walker(page, context.new_cdp_session(page), False)
        pos, _ = walker.pose()
        with walker.forward("补载期间行走"):
            page.wait_for_timeout(1150)
        now, _ = walker.pose()
        assert math.hypot(now[0]-pos[0], now[2]-pos[2])>.30 and not page.evaluate("frontageRun.detail")
        page.wait_for_function("frontageRun.detail", timeout=16000)
        for point in [*OUTBOUND[:2], (-10.30,14.10), (-13.93,14.10)]:
            walker.go(point, "向玻璃门厅")
        # Rest before sampling the final height. The default route tolerance is wider than a tread.
        walker.aim(-14.48, walker.pose()[0][1], 14.10)
        with walker.forward("登上最高一级"):
            page.wait_for_function("CampusNingju.stairHeight(walkFrame.camera.position.x,walkFrame.camera.position.z)>.30")
        page.evaluate("window.firstNingjuDetail=walkFrame.scene.getObjectByName('凝聚新天地近处构件')")
        page.evaluate("location.hash='wensi-shore'")
        page.wait_for_function("document.getElementById('gate-station').value==='wensi-shore' && !CampusLoading.active && !firstNingjuDetail.visible", timeout=70000)
        page.evaluate("location.hash='north-gate-shop-view'")
        page.wait_for_function("document.getElementById('gate-station').value==='north-gate-shop-view' && !CampusLoading.active && firstNingjuDetail.visible")
        assert page.evaluate("walkFrame.scene.getObjectByName('凝聚新天地近处构件')===firstNingjuDetail")
        assert not failures, failures


def check_entry_recovery(browser,url):
    with browser.new_context(viewport={"width":1280,"height":720}) as context:
        page=context.new_page()
        errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        page.route("**/src/quay-willows.js*",lambda request:request.abort("failed"),times=1)
        page.add_init_script(OBSERVE)
        page.goto(url+"#north-gate-walk-in",wait_until="commit")
        page.wait_for_function("window.walkFrame && !CampusLoading.active && !document.querySelector('#walk-loading-retry').hidden")
        page.evaluate("""()=>{window.entryFloor=walkFrame.scene.getObjectByName('门廊后灰色步道');
          for(let i=0;i<54;i++)document.querySelector('[data-walk-move=forward]').click();}""")
        before=page.evaluate("walkFrame.camera.position.toArray()")
        assert before[2]<-23 and page.locator("#walk-place").inner_text()=="大学路北段",before
        page.locator("#walk-loading-retry").click()
        page.wait_for_function("""window.entryFloor && !walkFrame.scene.getObjectByName('北门门洞内的大学路远景')
          && document.querySelector('#walk-loading').hidden""",timeout=60000)
        assert page.evaluate("walkFrame.scene.getObjectByName('门廊后灰色步道')===entryFloor")
        page.wait_for_function("""()=>{const p=walkFrame.camera.position;
          return Math.abs(p.y-CampusNorthGate.walkHeight(p.x,p.z)-1.66/1.86)<.01;}""")
        after=page.evaluate("walkFrame.camera.position.toArray()")
        assert math.hypot(before[0]-after[0],before[2]-after[2])<.001,(before,after)
        page.evaluate(CHECK_INNER_ENTRY)
        assert not errors,errors


def check_crossing_recovery(browser,url):
    with browser.new_context(viewport={"width":1280,"height":720}) as context:
        page=context.new_page()
        page.add_init_script(OBSERVE)
        page.route("**/src/north-approach.js*",lambda request:request.abort("failed"),times=1)
        page.goto(url+"#yunlin-crossing",wait_until="commit")
        page.locator("#scene-retry").click(timeout=45000)
        page.wait_for_function("""window.walkFrame && !CampusLoading.active &&
          document.querySelector('#walk-place').textContent==='大学路 · 云林路口'""",timeout=60000)
        page.evaluate(CHECK_YUNLIN_ROADS)


def walk_inner_entry(walker):
    # Use the existing park mouth once, then follow the grey lane beyond the rounded tip.
    outward=[(9.60,-4.7),(9.64,-12.4),(9.67,-19.9),(10.13,-26.0),(10.20,-31.05),
             (9.80,-39.7),(9.75,-46.0),(9.12,-53.1),(8.80,-55.0),(7.57,-56.9)]
    for i,point in enumerate(outward):
        walker.go(point,f"入校{i+1}")
        if i==8:
            branch=[(11.40,-55.20),(13.90,-57.50),(16.70,-60.10)]
            for j,p in enumerate([*branch,*reversed(branch[:-1]),point]):
                walker.go(p,f"绿岛尽头的园路{j+1}")
    for i,point in enumerate([*reversed(outward[:-1]),(9.56,3.05)]):
        walker.go(point,f"回北门{i+1}")


def walk_yunlin(walker):
    # Follow the west corner, cross the side arm, then pick up the campus-side footway.
    route=walker.page.evaluate("""()=>{const g=CampusNorthApproachGround,j=g.yunlin,s=g.stops['yunlin-crossing'];
      const a=j.mainEnd+.35,mid=j.crossHalf+1.26;
      return [[s.x,s.z],[g.entryWalk.pathX(1,-55),-55],j.corner(1,1,1.26)[0],
        j.corner(1,1,1.26)[6],j.point(a,mid),j.point(a,0),j.point(a,-mid),
        j.corner(1,-1,1.26)[6],j.corner(1,-1,1.26)[0],[g.streetCenter(-81.5)+6.75,-81.5]];
    }""")
    for i,point in enumerate(route[1:],1):
        walker.go(point,f"去路口{i}")
    for i,point in enumerate(reversed(route[:-1]),1):
        walker.go(point,f"回绿岛{i}")

def walk_forecourt(walker):
    # Start on the lake-side ramp. Cross Huanghe, return and go around the outside of the name stone.
    crossing=[(20.85,39.02),(20.87,44.5),(20.71,51.2),(20.61,54.6),(20.72,59.8)]
    apron=[(19.45,38.39),(17.03,36.59),(15.30,34.89),(12.30,33.12),(10.64,31.86),
           (8.40,27.50),(6.72,17.1),(3.15,15.62),(0,15.68),(-4.42,15.44),(-6.10,10.85),(-6.65,7.76)]
    for i,p in enumerate([*crossing[1:],*reversed(crossing[:-1]),*apron,*reversed(apron[:-1]),crossing[0]]):
        walker.go(p,f"黄河路与环岛{i+1}")


def check(browser, url, touch, trace_dir, route="ningju"):
    device = "touch" if touch else "desktop"
    width, height = (390, 844) if touch else (1280, 720)
    with browser.new_context(viewport={"width": width, "height": height}, has_touch=touch, is_mobile=touch,
                             device_scale_factor=2 if touch else 1, offline=touch) as context:
        page = context.new_page()
        if touch:
            page.add_init_script("localStorage.setItem('campus-touch-move', 'buttons')")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text[:260]) if m.type=="error" or "GL_INVALID" in m.text else None)
        page.on("requestfailed", lambda req: errors.append(req.url))
        cdp = context.new_cdp_session(page)
        cdp.send("Network.enable")
        cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
        if trace_dir:
            cdp.send("Tracing.start", {"categories": "devtools.timeline,blink.user_timing,v8",
                                       "transferMode": "ReturnAsStream"})
        page.add_init_script(OBSERVE.replace("const render = renderer.render;", "window.walkGPU=renderer.getContext(); const render=renderer.render;"))
        page.add_init_script(MONITOR)
        start_stop={"avenue":"north-gate-walk-in","yunlin":"yunlin-crossing","ningju":"north-gate-shops",
                    "forecourt":"huanghe-junction"}[route]
        page.goto(url+"#"+start_stop, wait_until="commit")
        page.wait_for_function("frontageRun.ready", timeout=70000)
        walker = Walker(page, cdp, touch)
        start, _ = walker.pose()
        with walker.forward("冷启动即起步"):
            page.wait_for_timeout(1100)
        pos, _ = walker.pose()
        assert math.hypot(pos[0]-start[0],pos[2]-start[2])>.25, "The first move did not advance"
        if route=="avenue":
            walk_inner_entry(walker)
        elif route=="yunlin":
            walk_yunlin(walker)
        elif route=="forecourt":
            walk_forecourt(walker)
        else:
            for i, point in enumerate(OUTBOUND, 1):
                walker.go(point, f"去露台{i}")
            walker.aim(-12.4, 3, -6)
            for i, point in enumerate([*reversed(OUTBOUND[:-1]), FORECOURT], 1):
                walker.go(point, f"回前场{i}")
        if trace_dir:
            finish_trace(cdp, page, trace_dir / f"{route}-{device}.json")
        assert page.evaluate(CHECK_GATE_EXTERIOR) is None
        if route in ("avenue","yunlin"):
            page.evaluate(CHECK_INNER_ENTRY)
            assert page.evaluate(CHECK_NORTH_APPROACH) is None
            if route=="yunlin":
                page.evaluate(CHECK_YUNLIN_ROADS)
        elif route=="ningju":
            page.evaluate(GEOMETRY)
        data = page.evaluate("frontageRun")
        samples = data.pop("samples")
        assert data["detail"] and not errors, (data["detail"], errors)
        gpu = page.evaluate("walkGPU.getParameter(walkGPU.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)")
        result={"device": device, "gpu": gpu, "viewport": [width,height], "ready_ms": round(data["ready"]),
                "first_move_ms": data["onsets"]["冷启动即起步"],
                "detail_ms": round(data["detail"]),
                "route_s": round((samples[-1][0]-samples[0][0])/1000,1),
                "animation": frame_stats(samples, False), "render": frame_stats(samples, True)}
        if route=="avenue":
            result["connection_ms"]=round(data["connection"])
        return result


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--device", choices=("desktop", "touch", "both"), default="both")
    parser.add_argument("--route", choices=("ningju","avenue","yunlin","forecourt"), default="ningju")
    parser.add_argument("--out", type=Path)
    parser.add_argument("--trace-dir", type=Path)
    parser.add_argument("--recovery", action="store_true", help="exercise interrupted loading and recovery on the selected route")
    args = parser.parse_args()
    if args.recovery and args.route=="forecourt":
        parser.error("Use a route with streamed assets for --recovery: ningju, avenue or yunlin.")
    if args.trace_dir:
        args.trace_dir.mkdir(parents=True, exist_ok=True)
    results = []
    with ThreadingHTTPServer(("127.0.0.1",0), partial(StaticFiles, directory=SITE)) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as play:
                browser = play.chromium.launch(channel="chrome", args=["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"])
                http_url = f"http://127.0.0.1:{server.server_port}/index.html"
                if args.recovery:
                    if args.route=="avenue":
                        check_entry_recovery(browser,http_url)
                        print("Walk through the gate during load failure and resume in place passed.",flush=True)
                    elif args.route=="yunlin":
                        check_crossing_recovery(browser,http_url)
                        print("Crossing deep link, load retry and restored walking surfaces passed.",flush=True)
                    else:
                        check_recovery(browser, http_url)
                        print("Atlas retry, entrance steps and courtyard return passed.", flush=True)
                else:
                    for device in ("desktop","touch") if args.device=="both" else [args.device]:
                        url = (SITE/"index.html").as_uri()+"?orientation=portrait" if device=="touch" else http_url
                        result = check(browser, url, device=="touch", args.trace_dir,args.route)
                        results.append(result)
                        print(json.dumps(result, ensure_ascii=False), flush=True)
                browser.close()
        finally:
            server.shutdown()
    if args.out:
        args.out.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf8")
