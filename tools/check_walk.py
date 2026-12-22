"""Check walkable street surfaces and touch controls in local Chromium."""

from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


SITE = Path(__file__).resolve().parents[1]
STOPS = ["north-gate", "hydro", "square", "library", "qiusuo-blossom", "humanities"]
GATE_EXTERIOR_STOPS = [
    ("north-gate-west-plaza", "北大门 · 西侧树阵广场"),
    ("north-gate-shops", "北大门 · 凝聚新天地门前"),
    ("huanghe-junction", "北大门外 · 黄河路口"),
]
WENSI_STOPS = [
    ("wensi-shore", "文思湖畔"), ("wensi-bridge", "文思湖 · 折桥上"),
    ("wensi-west-bank", "文思湖 · 西岸小径"), ("wensi-south-bank", "文思湖 · 南岸湖弯"),
]
HYDRO_STOPS = [
    ("hydro-approach", "水电楼 · 楼前林荫路"), ("hydro", "水电楼 · 水电基石广场"),
    ("hydro-cores", "水电基石广场 · 岩芯近看"),
    ("hydro-entry", "水电楼 · 正门外"), ("hydro-porch", "水电楼 · 檐下柱廊"),
    ("hydro-lobby", "水电楼 · 一楼门厅"), ("hydro-corridor", "水电楼 · 一楼首段走廊"),
    ("hydro-stair", "水电楼 · 楼梯间"), ("hydro-stair-landing", "水电楼 · 半层平台"),
    ("hydro-upper", "水电楼 · 二楼首段走廊"),
]
POPULAR_SOUTH_STOPS = [
    ("qiusuo-blossom", "求索溪 · 春日桃花"), ("qiusuo-blossom-path", "求索溪 · 桃花岸道"),
    ("humanities-trail", "图书馆东侧 · 翠屏山步道"), ("humanities", "文科楼群 · 圆形广场"),
    ("humanities-hall", "文科楼群 · 北侧门厅外"),
]
ECON_STOPS = [
    ("econ-approach", "文科楼群 · 东侧院路"), ("econ-magnolias", "经管楼 · 楼前玉兰"),
    ("econ-window", "经管楼 · 玉兰窗台"),
]
AVENUE_STOPS = [
    ("yunlin-crossing", "大学路 · 云林路口"),
    ("engineering-avenue", "云林路口南"), ("electrical-court", "电气科学楼前"),
    ("information-court", "信息科学楼前"), ("creek-avenue", "求索溪北段"),
    ("avenue-crossing", "综合训练馆北路口"), ("training-bank", "综合训练馆溪侧"),
    ("stadium-avenue", "中心体育场东侧大学路"), ("gym-front", "大学生体育馆溪侧"), ("sports-quay", "两馆旁的溪岸步道"),
    ("stadium-stands", "中心体育场 · 望西看台"),
    ("stadium-north-path", "中心体育场 · 北侧步道"), ("stadium-north-apron", "中心体育场 · 北看台阶下"),
    ("stadium-north-seats", "中心体育场 · 北看台观众席"),
    ("gym-entry", "大学生体育馆 · 入场通道"), ("gym-court", "大学生体育馆 · 主馆场地"),
    ("square-bridge", "求索广场西桥头"),
]

SOUTH_STOPS = [
    ("library-south", "图书馆正门 · 南侧路线"), ("south-lane", "图书馆南侧园路"),
    ("it-side", "信息技术中心北侧"), ("south-quay", "求索溪东岸石阶"),
    ("creek-walk", "信息技术中心 · 下溪石阶"), ("willow-quay", "求索溪 · 柳荫步道"),
    ("it-south-bank", "信息技术中心南翼 · 溪畔"), ("quay-bend", "南翼以南 · 溪岸转弯"),
    ("admin-reach", "行政楼 · 东岸溪弯"), ("bridge-approach", "求索溪 · 九章桥北岸道"),
    ("jiuzhang-foot", "九章桥 · 东岸阶下"), ("jiuzhang-landing", "九章桥 · 东岸上岸路口"),
    ("jiuzhang-marker", "九章桥 · 西桥头"), ("science-crossing", "大学路 · 九章桥路口"),
    ("science-walk", "大学路 · 理科楼树荫道"), ("science-front", "理科楼 · 圆弧立面"),
    ("science-forecourt", "理科楼 · 花池之间"), ("science-underpass", "理科楼 · 连廊下"), ("science-courtyard", "理科楼 · 内院"),
    ("yifu-approach", "大学路 · 理科楼南侧路口"), ("yifu-plum", "逸夫教学楼 · 梅树前场"),
    ("yifu-gallery", "逸夫教学楼 · 架空连廊"), ("yifu-hall", "橘颂音乐厅 · 外阶"),
    ("music-descent", "橘颂音乐厅 · 阶顶向南出发"), ("music-south-walk", "大学路 · 音乐厅南侧树荫道"),
    ("music-junction", "大学路 · 音乐厅南侧路口"), ("music-creek-corner", "大学路 · 沿溪支路街角"),
    ("south-bank-walk", "求索溪南岸 · 沿溪树荫道"), ("south-bank-overlook", "求索溪南岸 · 隔溪望坡"),
    ("south-bank-bend", "求索溪南岸 · 云深路溪弯"),
    ("bio-forecourt", "生材楼 · 铺装前场"), ("bio-louvers", "生材楼 · 铜色格栅下"), ("bio-entry", "生材楼 · 玻璃入口"),
    ("bio-museum-lobby", "生材楼 · 校史馆序厅"), ("bio-museum-gallery", "生材楼 · 校史馆第一展廊"),
    ("bio-museum-hydro", "生材楼 · 水电工程展区"), ("bio-museum-photos", "生材楼 · 校史照片廊"),
    ("bio-museum-relief", "生材楼 · 大国重器浮雕展厅"),
    ("bio-museum-folk", "生材楼 · 三峡民俗展廊"),
]
SOUTH_GATE_STOPS = [
    ("bio-south-exit", "生材楼 · 南侧出口"), ("qinyuan-walk", "沁苑 · 树荫人行道"),
    ("south-field-corner", "沁苑运动场 · 南侧路口"), ("south-avenue-junction", "大学路 · 南段路口"),
    ("nanyuan-walk", "大学路 · 南苑人行道"), ("south-gate", "三峡大学 · 南门入口"),
    ("south-gate-outside", "三峡大学 · 南门外回望"),
]
QINYUAN_STOPS = [
    ("qinyuan-canteen", "沁苑 · 食堂北侧前场"), ("qinyuan-dorm", "沁苑 · 学生公寓门前"),
    ("qinyuan-track-gate", "沁苑运动场 · 东南入口"), ("qinyuan-running-track", "沁苑运动场 · 跑道"),
]
XINYUAN_STOPS = [
    ("xinyuan-link", "欣苑 · 林荫接道"), ("xinyuan", "欣苑 · 公寓院场"),
    ("xinyuan-eight", "欣苑 · 8 号楼外侧"),
]
SHUTTLE_STOPS = [
    ("bio-shuttle-stop", "校园通勤 · 生材楼（沁苑食堂）站"), ("yunshen-walk", "云深路 · 沿溪上坡"),
    ("humanities-shuttle-stop", "校园通勤 · 文科楼群广场站"),
]
WEST_GATE_STOPS = [
    ("qiuxue-road", "求学路 · 南侧人行道"), ("west-second-gate", "三峡大学 · 西二门"),
    ("west-second-gate-outside", "新大学路 · 西二门外步道"),
]
XILING_STOPS = [
    ("south-gate-outbound", "南门外 · 蓝顶楼人行道"),
    ("university-road-merge", "南门外 · 新旧大学路汇合处"),
    ("xiling-second-road", "西陵二路 · 北侧人行道"),
    ("xiling-underpass", "西陵二路 · 高架桥下"),
    ("xiling-south-walk", "西陵二路 · 南侧人行道"),
]

# Observe the camera used for a real frame without adding a test API to the page.
OBSERVE_CAMERA = """
window.waitForWalkMap = async () => {
  const panel=document.getElementById("walk-loading");
  if(panel.dataset.blocking!=="true")return false;
  const deadline=performance.now()+60000;
  while(panel.dataset.blocking==="true") {
    if(!document.getElementById("walk-loading-retry").hidden || performance.now()>deadline)
      throw Error(document.getElementById("walk-loading-message").textContent);
    await new Promise(resolve=>requestAnimationFrame(resolve));
  }
  return true;
};
Object.defineProperty(window, "CampusWalk", {configurable: true, set(api) {
  Object.defineProperty(window, "CampusWalk", {value: api});
  const create = api.create;
  api.create = function(renderer, ...args) {
    const render = renderer.render;
    renderer.render = function(scene, camera) {
      const result = render.call(this, scene, camera);
      if (camera.name === "步行视角") window.walkFrame = {scene, camera, frame:(window.walkFrame?.frame||0)+1};
      return result;
    };
    return create(renderer, ...args);
  };
}});
"""
OBSERVE = "localStorage.setItem('campus-walk-perspective', 'first');\n" + OBSERVE_CAMERA

CHECK_SURFACES = """
() => {
  const {scene} = walkFrame, land = CampusWalkLandscape;
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0,-1,0);
  const profiles = [
    ["跨溪桥面", 31, i => [-95.8+i*.59, 0]],
    ["贴水石步道", 76, i => [land.quayPath(i+3), i+3]],
    ["林荫上径", 75, i => [land.upperPath(i+2), i+2]],
  ];
  for (const [name,count,point] of profiles) {
    const mesh = scene.getObjectByName(name);
    for (let i=0; i<count; i++) {
      const [x,z] = point(i);
      ray.set(new THREE.Vector3(x,8,z),down);
      const hit = ray.intersectObject(mesh)[0];
      if (!hit || Math.abs(hit.point.y-land.walkHeight(x,z)) > .028)
        return {name, x, z};
    }
  }
  return null;
}
"""

CHECK_PLAZA = """
() => {
  const {scene}=walkFrame, panel=scene.getObjectByName("求索广场铺装");
  const approach=scene.getObjectByName("溪桥至广场过街口"),road=scene.getObjectByName("求索广场西侧沿溪路");
  const zebra=scene.getObjectByName("求索广场西口斑马线"),water=scene.getObjectByName("求索石方池与两侧弧形水池");
  const terrain=scene.getObjectByName("求索溪东岸地形"),land=CampusWalkLandscape,plaza=CampusPlazaPaving;
  const lib=scene.getObjectByName("三峡大学图书馆"), ray=new THREE.Raycaster(), down=new THREE.Vector3(0,-1,0);
  const tops=[];
  scene.updateMatrixWorld(true);
  lib.traverse(o=>{if(o.isMesh && ["正门主阶踏面","广场外阶踏面"].includes(o.name)) tops.push(o);});
  const hit=(x,z,meshes,recursive=false)=>{
    ray.set(new THREE.Vector3(x,7,z),down);
    return ray.intersectObjects(meshes,recursive)[0]?.point.y;
  };
  for(let i=0;i<125;i++) {
    const x=-77.89+i*.38, width=x<plaza.road.east?.58:x< -49?2.45:4.53;
    for(const z of [-width,width]) {
      const y=hit(x,z,[approach,road,panel]);
      if(!Number.isFinite(y) || Math.abs(y-land.walkHeight(x,z))>.013 || !land.canWalk(x,z))
        return {surface:"溪桥、过街口至方池两侧铺装",x,z,y};
    }
  }
  for(let i=0;i<6;i++) {
    const x=-68.475+i*.52,y=hit(x,1.53,[zebra]);
    if(!Number.isFinite(y) || Math.abs(y-plaza.road.y-.009)>.001 || !Number.isFinite(hit(x,-1.56,[zebra])) ||
        hit(x,2.0,[zebra])!==undefined || hit(x+.25,0,[zebra])!==undefined)
      return {surface:"沿溪路斑马线条带间距与走向",x};
  }
  for(const [x,z] of [[-42.75,1.55],[-39.8,-2.12],[-39.8,3.52],
    ...[-1,1].flatMap(side=>[[-49,side*8.25],[-45.6,side*11.10],[-39.7,side*12.58],[-35.9,side*13.05]])]) {
    const y=hit(x,z,[water]),grass=hit(x,z,[terrain],true);
    if(Math.abs(y-plaza.waterY)>.002 || !Number.isFinite(y) || grass>y-.018 || land.canWalk(x,z))
      return {surface:"水面、池底地形与步行边界",x,z,y,grass};
  }
  for(const z of [-2.85,2.85]) {
    const levels=new Set();
    for(let i=0;i<201;i++) {
      const x=-30.37+i*.077, y=hit(x,z,tops), expected=lib.walkHeight(z,-x);
      if(!Number.isFinite(y) || Math.abs(y-expected)>.026 || !lib.canWalk(z,-x))
        return {surface:"台阶净宽与踏面",x,z,y,expected};
      levels.add(expected.toFixed(3));
    }
    if(levels.size<31) return {surface:"外阶、平台和两段主阶",levels:levels.size};
  }
  if(lib.canWalk(0,18.7) || lib.canWalk(2.85,14.33) || !lib.canWalk(0,15.3) ||
      [...plaza.beds,...plaza.stairBeds].some(([x,z])=>land.canWalk(x,z)) ||
      hit(plaza.monument.x,plaza.monument.z,[panel])!==undefined)
    return {surface:"中央种植槽、门槛或广场花池"};
  return null;
}
"""

CHECK_LIBRARY_LOBBY = """
() => {
  const lib = walkFrame.scene.getObjectByName("三峡大学图书馆");
  const floors = [];
  lib.traverse(obj => {
    if (obj.isMesh && ["正门主阶踏面", "广场外阶踏面", "图书馆门厅石地坪", "图书馆大厅花岗岩地坪", "借阅服务区地坪"].includes(obj.name))
      floors.push(obj);
  });
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0,-1,0);
  const paths = [
    ...Array.from({length: 44}, (_,i) => [3.50, 15.70 - i * .19]),
    ...Array.from({length: 58}, (_,i) => [3.50 + i * .19, 7.72]),
  ];
  for (const [x,z] of paths) {
    const level = lib.walkHeight(x,z);
    const at = lib.localToWorld(new THREE.Vector3(x,0,z));
    ray.set(new THREE.Vector3(at.x,level+.06,at.z), down);
    const floor = ray.intersectObjects(floors,false)[0];
    if (!lib.canWalk(x,z) || !floor || Math.abs(floor.point.y-level)>.022)
      return {surface:"入口与大厅地坪", x, z, level, hit:floor?.point.y};
  }
  for (const [x,z] of [[0,14.4],[2.90,11.52],[0,5.53],[7.40,4.65],[9.74,4.40],[15.85,6.69]]) {
    if (lib.canWalk(x,z)) return {surface:"门扇、闸机、展柜、墙柱或服务台",x,z};
  }
  const screen=lib.getObjectByName("一楼大厅拼接屏");
  if(!screen || screen.position.y+screen.geometry.parameters.height/2<=3.36 ||
     !lib.getObjectByName("峡江学脉求索书香书展立牌") || lib.canWalk(-2.23,5.99))
    return {surface:"大厅跨梁拼接屏与书展立牌"};
  return null;
}
"""

WALK_LIBRARY_LOBBY = """
() => {
  const walk = (direction, count) => {
    const button = document.querySelector(`[data-walk-move="${direction}"]`);
    for (let i = 0; i < count; i++) button.click();
    return document.getElementById("walk-place").textContent;
  };
  return [walk("forward",16),walk("right",16),walk("left",16),walk("back",16)];
}
"""

CHECK_LIBRARY_UPPER = """
() => {
  const lib = walkFrame.scene.getObjectByName("三峡大学图书馆");
  const {flight,lanes,gallery,room} = CampusLibraryUpper.layout;
  const stairs = lib.getObjectByName("图书馆扶梯移动踏板");
  const floors = ["图书馆二楼回廊地坪","图书馆二楼扶梯平台","图书馆二楼阅览区地坪"]
    .map(name=>lib.getObjectByName(name));
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0,-1,0);
  function sample(x,z,floor,meshes,tolerance) {
    const y=lib.walkHeight(x,z,floor);
    const at=lib.localToWorld(new THREE.Vector3(x,0,z));
    ray.set(new THREE.Vector3(at.x,y+.17,at.z),down);
    const hit=ray.intersectObjects(meshes,false)[0]?.point.y;
    return !lib.canWalk(x,z,floor) || hit===undefined || Math.abs(y-hit)>tolerance ? {x,z,floor,y,hit} : null;
  }
  for (const [lane,z] of Object.entries(lanes)) for (let i=0;i<=48;i++) {
    const hit=sample(THREE.MathUtils.lerp(flight.bottom+.145,flight.top-.145,i/48),z,lane,[stairs],.067);
    if (hit) return hit;
  }
  for (const [x,z] of [[.52,lanes.up],[.52,lanes.down],[.52,1.57],[.52,1.63],[-5.7,2.35],
    ...Array.from({length:52},(_,i)=>[-.13+i*.39,2.35]),[12.2,3.95],[20.38,2.35]]) {
    const hit=sample(x,z,"upper",floors,.009);
    if (hit) return hit;
  }
  if (lib.canWalk(-3.6,lanes.up+.44,"up") || lib.canWalk(5.0,gallery.front+.13,"upper") ||
      lib.canWalk(5.0,gallery.back-.13,"upper") || lib.canWalk(room.left+.08,4,"upper") ||
      lib.canWalk(15.13,4.36,"upper") || lib.canWalk(21.54,1.08,"upper")) {
    return {surface:"扶梯护板、中庭护栏、阅览区隔墙或桌架"};
  }
  for (const [before,x0,x,z,wanted] of [["ground",flight.bottom-.2,flight.bottom+.2,lanes.up,"up"],
    ["up",flight.top-.1,flight.top+.1,lanes.up,"upper"],["upper",flight.top+.1,flight.top-.1,lanes.down,"down"],
    ["down",flight.bottom+.1,flight.bottom-.1,lanes.down,"ground"],["ground",.3,.5,2.35,"ground"]]) {
    const floor=lib.interiorFloorAfterMove(before,x0,x,z);
    if(floor!==wanted) return {surface:"楼层接缝",before,x0,x,z,floor,wanted};
  }
  return null;
}
"""

WALK_LIBRARY_UPPER = """
async () => {
  const walk=(direction,count)=>{
    const button=document.querySelector(`[data-walk-move="${direction}"]`);
    for(let i=0;i<count;i++) button.click();
  };
  const wait=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const place=()=>document.getElementById("walk-place").textContent;
  const start=walkFrame.camera.position.y;
  walk("forward",8); await wait();
  const mid=walkFrame.camera.position.y;
  walk("forward",8); await wait();
  const top=walkFrame.camera.position.y;
  const gallery=place();
  walk("right",3);
  walk("forward",23);
  const reading=place();
  walk("back",23);
  walk("left",5);
  walk("back",16); await wait();
  return {start,mid,top,gallery,reading,back:walkFrame.camera.position.y,foot:place()};
}
"""

CHECK_LIBRARY_THIRD = """
() => {
  const lib = walkFrame.scene.getObjectByName("三峡大学图书馆");
  const {flights,lanes} = CampusLibraryEscalators;
  const [,flight] = flights;
  const {gallery,stacks,study} = CampusLibraryThird.layout;
  const stairs = lib.getObjectByName(flight.mesh);
  const floors = ["图书馆三楼走廊地坪","图书馆三楼扶梯平台","图书馆三楼书架区地坪","图书馆三楼自习区地坪"]
    .map(name=>lib.getObjectByName(name));
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0,-1,0);
  function sample(x,z,floor,meshes,tolerance) {
    const y=lib.walkHeight(x,z,floor);
    const at=lib.localToWorld(new THREE.Vector3(x,0,z));
    ray.set(new THREE.Vector3(at.x,y+.17,at.z),down);
    const hit=ray.intersectObjects(meshes,false)[0]?.point.y;
    return !lib.canWalk(x,z,floor) || hit===undefined || Math.abs(y-hit)>tolerance ? {x,z,floor,y,hit} : null;
  }
  for (const [floor,z] of [[flight.up,lanes.up],[flight.down,lanes.down]]) for (let i=0;i<=48;i++) {
    const mismatch=sample(THREE.MathUtils.lerp(flight.bottom+.145,flight.top-.145,i/48),z,floor,[stairs],.067);
    if (mismatch) return mismatch;
  }
  for (const [x,z] of [[8.93,.55],[8.93,-.64],[8.93,1.58], [8.93,2.35],[-10.50,2.35],[-15.60,2.35],
    [-21.15,2.35],[.17,3.15],[.17,3.17],[.17,5.43],[.17,9.60],
    ...Array.from({length:40},(_,i)=>[-9.45+i*.46,2.35])]) {
    const mismatch=sample(x,z,"third",floors,.009);
    if (mismatch) return mismatch;
  }
  if (lib.canWalk(5.15,lanes.up+.40,flight.up) || lib.canWalk(2,gallery.back-.13,"third") ||
      lib.canWalk(3,study.back-.04,"third") || lib.canWalk(stacks.left-.15,2.35,"third") ||
      lib.canWalk(-13.27,1.12,"third") || lib.canWalk(-3.15,5.10,"third") ||
      lib.hasInteriorFloor(8.9,.55,"upper") || lib.hasInteriorFloor(-12.75,2.35,"ground")) {
    return {surface:"三楼栏杆、隔断、书架、桌椅或楼层隔离"};
  }
  for (const [before,x0,x,z,wanted] of [["upper",2.1,2.4,lanes.up,flight.up],
    [flight.up,8.1,8.4,lanes.up,"third"],["third",8.4,8.1,lanes.down,flight.down],
    [flight.down,2.4,2.1,lanes.down,"upper"],["upper",2.1,2.4,2.35,"upper"],
    ["ground",2.1,2.4,lanes.up,"ground"]]) {
    const floor=lib.interiorFloorAfterMove(before,x0,x,z);
    if (floor!==wanted) return {surface:"三楼接缝",before,x0,x,z,floor,wanted};
  }
  return null;
}
"""

WALK_LIBRARY_THIRD = """
async () => {
  const walk=(direction,count)=>{
    const button=document.querySelector(`[data-walk-move="${direction}"]`);
    for(let i=0;i<count;i++) button.click();
  };
  const wait=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const place=()=>document.getElementById("walk-place").textContent;
  const height=()=>walkFrame.camera.position.y;
  const start=height();
  walk("forward",16); await wait();
  const second=[place(),height()];
  walk("forward",16); await wait();
  const third=[place(),height()];
  walk("right",3);
  walk("back",42);
  const stacks=place();
  walk("forward",25);
  walk("right",6);
  const study=place();
  walk("left",6);
  walk("forward",17);
  walk("left",5);
  walk("back",16); await wait();
  const secondReturn=height();
  walk("back",16); await wait();
  return {start,second,third,stacks,study,secondReturn,back:height(),foot:place()};
}
"""

CHECK_SOUTH = """
() => {
  const {scene}=walkFrame,land=CampusWalkLandscape,down=new THREE.Vector3(0,-1,0),ray=new THREE.Raycaster();
  const mesh=name=>scene.getObjectByName(name), terrain=mesh("求索溪东岸地形");
  scene.updateMatrixWorld(true);
  const surfaces=["图书馆南侧弧形人行道","两楼之间的院路","信息技术中心北侧人行道","求索溪东岸下行踏面"];
  for(const name of surfaces) {
    const obj=mesh(name),p=obj.geometry.attributes.position;
    // Triangle centres avoid ambiguous edges shared by a riser and a tread.
    for(let i=0;i<p.count;i+=3){
      const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3, z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;
      ray.set(new THREE.Vector3(x,8,z),down);
      const floor=ray.intersectObject(obj)[0]?.point.y, grass=ray.intersectObject(terrain)[0]?.point.y;
      const walking=land.walkHeight(x,z);
      if(!Number.isFinite(floor)||grass>floor+.011||Math.abs(floor-walking)>.025)
        return {surface:name,x,z,floor,grass,walking};
    }
  }
  const quay=land.quayPath(43.4),crest=land.upperPath(43.4),levels=new Set();
  for(let x=quay+.38;x<crest-.14;x+=.038){
    levels.add(land.walkHeight(x,43.4).toFixed(2));
    if(!land.canWalk(x,43.4))return {surface:"岸阶中心行走",x};
  }
  for(const z of [42.52,43.4,44.29]) {
    ray.set(new THREE.Vector3(quay+.82,5,z),down);
    const brick=ray.intersectObject(mesh("贴水石步道"))[0]?.point.y;
    if(!Number.isFinite(brick) || Math.abs(brick-land.walkHeight(quay+.82,z))>.022 ||
        ray.intersectObject(mesh("求索溪东岸下行踏面")).length)
      return {surface:"第一阶与低岸砖道接缝",z,brick};
  }
  const it=mesh("信息技术中心"),lib=mesh("三峡大学图书馆");
  const north=CAMPUS.buildings.find(b=>b.id==="it-north"),wall=north.y-lib.userData.plan.y-north.d/2;
  const decks=[];it.traverse(o=>{if(o.name==="北翼外廊弧形挑板") decks.push(o);});
  const gallery=new THREE.Box3().setFromObject(decks[0]),centreX=(gallery.min.x+gallery.max.x)/2;
  if(decks.length!==6 || !mesh("信息技术中心题名").material.map?.image ||
      !CampusWalkNeighbors.contains(centreX,wall-1.43) || !land.canWalk(centreX,wall-2.55) ||
      levels.size<15 || land.canWalk((quay+crest)/2,44.55) || !land.canWalk((quay+crest)/2,43.40))
    return {surface:"外廊、半层平台与石栏边界",decks:decks.length,levels:levels.size,centreX};
  return null;
}
"""

CHECK_EAST_QUAY = """
() => {
  const {scene}=walkFrame, land=CampusWalkLandscape, quay=land.eastQuay, down=new THREE.Vector3(0,-1,0);
  const ray=new THREE.Raycaster(), mesh=name=>scene.getObjectByName(name);
  const paving=mesh("贴水石步道"), grass=mesh("求索溪东岸地形"), steps=mesh("南段岸坡宽石阶");
  function hit(object,x,z) {
    ray.set(new THREE.Vector3(x,9,z),down);
    return ray.intersectObject(object)[0]?.point.y;
  }
  scene.updateMatrixWorld(true);
  for(let z=43.5;z<=quay.end-.1;z+=.61) for(const offset of [-.56,0,.56]) {
    const x=land.quayPath(z)+offset, floor=hit(paving,x,z), ground=hit(grass,x,z);
    if(!land.canWalk(x,z) || !Number.isFinite(floor) || ground>floor+.006 || Math.abs(land.walkHeight(x,z)-floor)>.012)
      return {surface:"南段连续低岸",x,z,floor,ground};
  }
  const courses=paving.geometry.attributes.quayCourse;
  if(!courses || courses.count!==paving.geometry.attributes.position.count) return {surface:"沿水铺装坐标"};
  for(let i=2;i<courses.count;i+=2){
    if(courses.getY(i)<=courses.getY(i-2) || courses.getY(i)!==courses.getY(i+1)) return {surface:"弯道错缝",i};
  }
  const pos=steps.geometry.attributes.position,levels=new Set();
  for(let i=0;i<pos.count;i+=3) {
    const x=(pos.getX(i)+pos.getX(i+1)+pos.getX(i+2))/3,z=(pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2))/3;
    const tread=hit(steps,x,z),ground=hit(grass,x,z);
    if(!Number.isFinite(tread) || ground>tread+.012 || Math.abs(land.walkHeight(x,z)-tread)>.018)
      return {surface:"岸坡观水石阶",x,z,tread,ground};
    levels.add(tread.toFixed(2));
  }
  const z=quay.bridgeZ,x=land.quayPath(z);
  const deck=hit(mesh("两翼院前溪桥桥面"),x,z), underside=hit(mesh("溪桥拱内与板底"),x,z);
  if(levels.size!==4 || !land.canWalk(x,z,true) || !land.canWalk(x,z) ||
     !Number.isFinite(deck) || !Number.isFinite(underside) || Math.abs(land.walkHeight(x,z,true)-deck)>.01 ||
     underside-land.walkHeight(x,z)<1.35 || quay.bridgeLayer(false,x,z-.4,x,z)!==false ||
     quay.bridgeLayer(true,x,z,x,z+2.4)!==null)
    return {surface:"溪桥上下层",levels:levels.size,deck,underside};
  const deckBounds=new THREE.Box3().setFromObject(mesh("两翼院前溪桥桥面"));
  for(const direction of [-1,1]){
    let previous=direction<0?deckBounds.max.x+.48:deckBounds.min.x-.48, above=false;
    const count=Math.ceil((deckBounds.max.x-deckBounds.min.x+.96)/.24);
    for(let i=1;i<=count;i++){
      const current=previous+direction*.24;
      above=quay.bridgeLayer(above,previous,z,current,z);
      if(above===null || !land.canWalk(current,z,above) || above!==quay.onDeck(current,z))
        return {surface:"溪桥两端进出",current,previous,direction,above};
      previous=current;
    }
  }
  const paneMaterials=new Set();
  mesh("信息技术中心").traverse(o=>{if(o.material?.userData.southCreek) paneMaterials.add(o.material);});
  if(!mesh("南翼临溪长短遮阳叶片") || !mesh("东岸垂柳叶梢") || !paneMaterials.size ||
     [...paneMaterials].some(m=>!m.envMap || m.envMap===scene.environment)) return {surface:"南翼与树梢"};
  return null;
}
"""

CHECK_JIUZHANG = """
() => {
  const {scene}=walkFrame,land=CampusWalkLandscape,b=land.jiuzhang,down=new THREE.Vector3(0,-1,0);
  const ray=new THREE.Raycaster(),item=name=>scene.getObjectByName(name);
  scene.updateMatrixWorld(true);
  function hit(name,x,z) {
    ray.set(new THREE.Vector3(x,16,z),down);
    return ray.intersectObject(item(name))[0]?.point.y;
  }
  function onSurface(name,soil,x,z) {
    const face=hit(name,x,z),ground=hit(soil,x,z),eye=land.walkHeight(x,z);
    if(!land.canWalk(x,z) || !Number.isFinite(face) || ground>face+.010 || Math.abs(eye-face)>.012)
      return {name,x,z,face,ground,eye};
    return null;
  }
  for(let z=91.7;z<b.face-.30;z+=.55) for(const off of [-.65,0,.63]) {
    const x=land.quayPath(z)+off,err=onSurface("贴水石步道","求索溪东岸地形",x,z);
    if(err || land.canWalk(land.quayPath(z)-1.53,z)) return err || {water:z};
  }
  for(let z=123.3;z<b.stairsZ-1.11;z+=.37){
    const err=onSurface("林荫上径","求索溪东岸地形",land.upperPath(z),z);
    if(err) return err;
  }
  for(const [f,soil] of [[b.east,"求索溪东岸地形"],[b.west,"求索溪西岸地形"]]){
    const levels=new Set();
    for(let i=0;i<b.count;i++) for(const dz of [-.61,0,.6]) {
      const x=f.first+f.side*b.run*(i+.52),z=b.stairsZ+dz;
      const err=onSurface("九章桥石阶踏面",soil,x,z);
      if(err)return err;
      levels.add(land.walkHeight(x,z).toFixed(4));
    }
    const x=f.last+1.0*f.side,turn=onSurface("九章桥上岸平台",soil,x,b.stairsZ);
    if(turn || levels.size!==b.count || !land.canWalk(x,b.walkZ) ||
       !b.canCross(x,b.face-.27,x,b.face+.22) || b.canCross(f.first,b.face-.27,f.first,b.face+.22))
      return turn || {surface:"九章桥阶顶与栏杆",x,levels:levels.size};
  }
  const cx=(b.east.waterX+b.west.waterX)*.5;
  const south=b.back-.53;
  if(land.canWalk(cx,b.face-.40) || !land.canWalk(cx,b.walkZ) || land.canWalk(cx,b.face+2.3) ||
     !land.canWalk(cx,south) || land.canWalk(cx,b.back-.09) || b.canCross(cx,south,cx,b.back+.13) ||
     Math.abs(hit("九章桥北侧人行道",cx,b.walkZ)-land.walkHeight(cx,b.walkZ))>.006 ||
     Math.abs(hit("九章桥南侧人行道",cx,south)-land.walkHeight(cx,south))>.006)
    return {surface:"九章桥人行道与过水孔"};
  const admin=item("行政楼"),west=item("理科楼"),stone=item("九章桥桥名石");
  if(!admin?.getObjectByName("行政楼西面挑檐") || !admin.getObjectByName("行政楼题名")?.material.map.image ||
     !west || !stone?.material[0].map.image) return {surface:"临溪立面、桥碑实拍纹理"};
  return null;
}
"""

CHECK_SCIENCE_STREET = """
() => {
  const {scene}=walkFrame,land=CampusWalkLandscape,b=land.jiuzhang,s=b.street;
  const ray=new THREE.Raycaster(), down=new THREE.Vector3(0,-1,0), item=name=>scene.getObjectByName(name);
  scene.updateMatrixWorld(true);
  const decks=["九章桥北侧人行道","九章桥南侧人行道","九章桥车行道","大学路南段","大学路西侧人行道","理科楼前场铺装",
    "大学路东侧路边铺地","大学路东侧路口铺装"];
  const surfaces=[];scene.traverse(o=>{if(decks.includes(o.name))surfaces.push(o);});
  const soil=item("求索溪西岸地形");
  function floor(x,z) {
    ray.set(new THREE.Vector3(x,15,z),down);
    const hit=ray.intersectObjects(surfaces,false)[0]?.point.y,terrain=ray.intersectObject(soil)[0]?.point.y;
    if(!land.canWalk(x,z) || !Number.isFinite(hit) || Math.abs(land.walkHeight(x,z)-hit)>.014 || terrain>hit+.009)
      return {x,z,rendered:hit,soil:terrain,walking:land.walkHeight(x,z)};
  }
  for(let x=b.west.last-.8;x>s.crossX;x-=.23) {const e=floor(x,b.walkZ);if(e)return e;}
  for(let z=b.walkZ;z<b.back+.05;z+=.23) {const e=floor(s.crossX,z);if(e)return e;}
  for(const z of [112,118,126,130.7]) {const e=floor(s.pathX(z),z);if(e)return e;}
  for(const z of [b.back-.54,b.back-.07,b.back+.07,158,191,193.4,197]) {
    const e=floor(b.avenueX(z)+5.22,z);if(e)return e;
  }
  for(let z=b.back+.025;z<188.6;z+=.41) {
    for(const d of [-.6,.59]) {const e=floor(s.pathX(z)+d,z);if(e)return e;}
    if(land.canWalk(b.avenueX(z)+1.0,z+.14))return {carriageway:z};
  }
  for(let x=s.pathX(165);x> -127;x-=.49){const e=floor(x,165);if(e)return e;}
  for(const island of CampusScienceAvenue.beds)
    if(land.canWalk(island.x,island.z))return {planting:island.z};
  if(land.canWalk(s.axis,b.walkZ+1.82) || land.canWalk(s.crossX-2.1,(b.face+b.back)/2))
    return {junction:"车道边界"};
  const stone=item("九章桥桥名石"),building=item("理科楼");
  if(!stone.material[0].normalMap?.image || stone.geometry.attributes.position.count<3000)
    return {stone:"石材与字槽法线"};
  for(const ch of "理科楼"){
    const g=item("理科楼金属题字"+ch)?.geometry;
    if(!g || g.attributes.position.count<150)return {glyph:ch};
  }
  function facade(y) {
    ray.set(new THREE.Vector3(-121,y,162.9),new THREE.Vector3(-1,0,0));
    return ray.intersectObject(building,true)[0]?.point.x;
  }
  const low=facade(3.55),high=facade(9.17);
  if(!Number.isFinite(low) || !Number.isFinite(high) || low> -148 || high< -133 || high> -126)
    return {portal:low,link:high};
  return null;
}
"""

CHECK_MUSIC_JUNCTION = """
() => {
  const land=CampusWalkLandscape,j=land.jiuzhang.street.junction,{scene}=walkFrame;
  const find=name=>scene.getObjectByName(name),r=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  scene.updateMatrixWorld(true);
  const byName=names=>{const a=[];scene.traverse(o=>{if(names.includes(o.name))a.push(o);});return a;};
  const surfaces=byName(["大学路西侧人行道","大学路南段","沿溪街角人行道","沿溪支路沥青","沿溪支路石板人行道","音乐厅南转角扇形铺地"]);
  const terrain=byName(["求索溪西岸地形","求索溪东岸地形","校园外围高程"]);
  const hit=(x,z,meshes)=>{r.set(new THREE.Vector3(x,6,z),down);return r.intersectObjects(meshes)[0]?.point.y;};
  for(const s of Object.values(CampusMusicJunction.stops))if(!land.canWalk(s.x,s.z))return {stop:s.place};
  const probes=[[-139.4,273.51],[-146.25,277.38],[-151.87,279.47]];
  for(let z=263;z<286.5;z+=.53)probes.push(j.world(-7.26,z));
  for(const z of [288.5,300.8,312.5,336.2,348.4])for(const u of [-7.26,7.2])probes.push(j.world(u,z));
  for(let u=-7.7;u<7.7;u+=.16)probes.push(j.world(u,j.mainCross));
  for(let z=j.lip(j.sideCross,-1)-1.0;z<=j.lip(j.sideCross,1)+1.14;z+=.14)probes.push(j.world(j.sideCross,z));
  for(const s of [-1,1])for(let u=6.4;u<16.5;u+=.30)probes.push(j.world(u,j.lip(u,s)+s*.76));
  for(const [x,z] of probes){
    const floor=land.walkHeight(x,z),paving=hit(x,z,surfaces),earth=hit(x,z,terrain);
    if(!land.canWalk(x,z) || !Number.isFinite(paving) || Math.abs(paving-floor)>.015 || earth>floor+.004)
      return {junctionProbe:[x,z],floor,paving,earth,canWalk:land.canWalk(x,z)};
  }
  for(const [x,z] of [...j.pits,j.world(0,273.7),j.world(0,325),j.world(13.1,j.centre(13.1)),j.world(15,285)])
    if(land.canWalk(x,z))return {junctionObstacle:[x,z]};
  for(let u=5.1;u<62;u+=1.5){
    const [x,z]=j.world(u,j.centre(u));
    if(z<282.2 && x>=CampusJiuzhang.bankLine(z,1))return {branchInWater:[x,z]};
    if(Math.abs(hit(x,z,[find("沿溪支路沥青")])-.038)>.004 || hit(x,z,terrain)>.041)return {branchGrade:[x,z]};
  }
  const closer=land.walkHeight(...j.world(-4.83,j.mainCross)),back=land.walkHeight(...j.world(-6.04,j.mainCross));
  if(closer>.052 || back<.116 || !find("音乐厅南侧曲面檐墙") || !find("工程训练中心竖排楼名") ||
     !find("街口浅赭色提示石") || find("树池落叶").count<100 ||
     !find("音乐厅南侧分杈行道树") || !CampusNorthGate.surfaceMaps().musicSpray.image.width ||
     !find("音乐厅门厅玻璃").material.userData.yifuMirror.ready.value)return {junctionDetail:[closer,back]};
  return null;
}
"""

CHECK_SOUTH_BANK = """
() => {
  const {scene}=walkFrame,land=CampusWalkLandscape,j=land.jiuzhang.street.junction,access=CampusBioForecourt.crossing;
  const find=name=>scene.getObjectByName(name),ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  const paving=[],earth=[find("求索溪西岸地形"),find("求索溪东岸地形"),find("校园外围高程")];
  const water=[find("求索溪连接水面")];
  scene.updateMatrixWorld(true);
  scene.traverse(o=>{
    if(o.name==="临溪弯道铺砖")paving.push(o);
    if(o.name==="石岸压顶后的草坡")earth.push(o);
  });
  function cast(x,z,parts){
    ray.set(new THREE.Vector3(x,7,z),down);
    return ray.intersectObjects(parts)[0]?.point.y;
  }
  for(let u=19;u<=165;u+=2){
    const [x,z]=j.lanePoint(u),h=cast(x,z,paving),floor=land.walkHeight(x,z),soil=cast(x,z,earth);
    if(!land.canWalk(x,z) || !Number.isFinite(h) || Math.abs(h-floor)>.013 || soil>h+.006 || cast(x,z,water)!==undefined)
      return {paving:[u,x,z],h,floor,soil,walk:land.canWalk(x,z)};
    if((Math.abs(u-access.u)>=access.half && land.canWalk(...j.world(u,j.centre(u)))) || land.canWalk(...j.lanePoint(u,-1,1.19)))
      return {boundary:u};
  }
  for(const [x,z] of [[-96,251.8],[-96,252.2],[-78,270],[-47,275],[-24,274],[6,263],[27,247],[43,225]]){
    const h=cast(x,z,water),soil=cast(x,z,earth);
    if(!Number.isFinite(h) || Math.abs(h+1.01)>.002 || soil>h-.03 || land.canWalk(x,z))return {water:[x,z],h,soil};
  }
  if(!find("两岸小径与石桥面") || !find("沿溪侧石集水格栅") ||
      !find("对岸林中实验动物楼") || !find("生材楼 · 临云深路立面")?.getObjectByName("报告厅铜色水平格栅"))
    return {details:"溪弯铺装或沿线建筑"};
  return null;
}
"""

CHECK_BIO_FORECOURT = """
() => {
  const {scene}=walkFrame,land=CampusWalkLandscape,j=land.jiuzhang.street.junction,b=CampusBioForecourt;
  const u=b.crossing.u,ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  const find=name=>scene.getObjectByName(name),byNames=names=>{
    const a=[];scene.traverse(obj=>{if(names.includes(obj.name))a.push(obj);});return a;
  };
  scene.updateMatrixWorld(true);
  const pavements=byNames(["沿溪支路沥青","临溪弯道铺砖","云深路与生材楼前场接缝","生材楼前场灰石铺地","生材楼入口石阶踏面",
    "生材楼校史馆序厅地坪","生材楼校史馆第一展廊地坪","生材楼校史馆水电展区地坪","生材楼校史馆照片廊地坪",
    "生材楼校史馆浮雕展厅地坪","生材楼校史馆后续展线地坪","生材楼三峡民俗展廊地坪"]);
  const grounds=[find("求索溪东岸地形"),find("校园外围高程")];
  function cast(x,z,objects){
    ray.set(new THREE.Vector3(x,9,z),down);
    return ray.intersectObjects(objects)[0]?.point.y;
  }
  const probes=[[53.0,250.0],[57.9,247.8],[61.1,245.3],[69.55,243.33],[74.2,239.75],[81.7,b.door.z]];
  for(let z=j.lip(u,-1)-1.38;z<j.lip(u,1)+2.1;z+=.23)probes.push(j.world(u,z));
  const farEdge=j.lanePoint(u,1,.998);
  for(const dx of [.026,.34,1.17,2.21,2.63,3.25])probes.push([farEdge[0]+dx,farEdge[1]]);
  for(let i=0;i<b.stair.count;i++)for(const v of [-.68,0,.68])probes.push([b.stair.x+(i+.57)*b.stair.run,b.door.z+v]);
  for(const stop of Object.values(b.stops))probes.push([stop.x,stop.z]);
  for(const [x,z] of probes){
    const paved=cast(x,z,pavements),floor=land.walkHeight(x,z),soil=cast(x,z,grounds);
    if(!land.canWalk(x,z) || !Number.isFinite(paved) || Math.abs(paved-floor)>.019 || soil>paved+.006)
      return {forecourt:[x,z],paved,floor,soil,walk:land.canWalk(x,z)};
  }
  if(land.canWalk(69.6,255.4) || land.canWalk(70.3,247.95) || !land.canWalk(b.door.x+.10,b.door.z) ||
      land.canWalk(b.door.x+.10,b.door.z+.84) ||
      land.canWalk(...j.world(u+2.8,j.centre(u+2.8))))return {boundary:"种植池、雕塑、门扇或沥青"};
  if(cast(69.6,255.4,[find("生材楼前场灰石铺地")])!==undefined) return {planting:"铺石盖住种植池"};
  for(const [u,v] of [[26.84,4.48],[28.6,-4.2],[27.73,-14.71],[21.65,-16.7],[28.12,-18.18],
    [28.4,-20.8],[26.8,-22.23],[23.6,-23.95]]) {
    if(cast(b.door.x+u,b.door.z+v,[find("生材楼前场灰石铺地")])!==undefined) return {museumPaving:[u,v]};
  }
  const slats=find("报告厅铜色水平格栅"),bricks=find("入口米色透空砖"),doors=find("门扇拉丝不锈钢");
  if(!(slats?.geometry.attributes.position.count>=4900) || !bricks?.isInstancedMesh || !doors?.isInstancedMesh ||
      !find("生材楼石阶立板"))return {facade:"铜格栅、砖柱或门前踏步"};
  const levels=Array.from({length:b.stair.count},(_,i)=>land.walkHeight(b.stair.x+(i+.5)*b.stair.run,b.door.z));
  if(levels.some((y,i)=>i>0 && Math.abs(y-levels[i-1]-b.stair.rise)>.005))return {steps:levels};
  return null;
}
"""

CHECK_BIO_MUSEUM = """
() => {
  const {scene}=walkFrame, {door}=CampusBioForecourt, land=CampusWalkLandscape;
  const find=name=>scene.getObjectByName(name), ray=new THREE.Raycaster();
  const floors=["生材楼入口石阶踏面","生材楼校史馆序厅地坪","生材楼校史馆第一展廊地坪",
    "生材楼校史馆水电展区地坪","生材楼校史馆照片廊地坪","生材楼校史馆浮雕展厅地坪",
    "生材楼校史馆后续展线地坪","生材楼三峡民俗展廊地坪"];
  const surfaces=[]; scene.traverse(obj=>{if(floors.includes(obj.name))surfaces.push(obj);});
  const open=[];
  for(let u=-.25;u<=2;u+=.095)open.push([u,0]);
  for(let u=7.2;u<=27.34;u+=.21)open.push([u,5.05]);
  for(let v=5.05;v>=-14.37;v-=.22)open.push([27.21,v]);
  for(let v=-13.81;v>=-18.46;v-=.13)open.push([27.73,v]);
  for(let u=22.09;u<28.55;u+=.21)open.push([u,-16.57]);
  for(let v=-18.43;v>=-23.59;v-=.13)open.push([28.38,v]);
  for(let u=28.38;u>=21.5;u-=.17)open.push([u,-23.63]);
  open.push([21.39,-23.63]);
  for(const [u,v] of open) {
    const x=door.x+u,z=door.z+v,y=land.walkHeight(x,z);
    ray.set(new THREE.Vector3(x,y+.17,z),new THREE.Vector3(0,-1,0));
    const surface=ray.intersectObjects(surfaces,false)[0]?.point.y;
    if (!land.canWalk(x,z) || !Number.isFinite(surface) || Math.abs(y-surface)>.012) return {u,v,y,surface};
  }
  if(CampusWalkLandscape.bio.region(door.x+21.39,door.z-23.63)!=="bio-museum-folk")
    return {museumPlace:"展柜尽端的沿途定位"};
  for(const [u,v] of [[.12,.72],[5.62,.20],[7.05,-1.91],[11.43,3.24],[14.55,6.81],
    [21.37,3.21],[28.66,3.43],[25.60,-2.59],[26.54,-7.42],[28.92,-14.58],[24.91,-14.82],
    [21.20,-15.92],[21.01,-17.26],[25.30,-18.98],[26.49,-19.01],[29.86,-19.23],
    [26.43,-21.25],[27.04,-25.12],[23.32,-25.12],[21.16,-23.4]]) {
    if (land.canWalk(door.x+u,door.z+v)) return {collision:[u,v]};
  }
  const facade=find("生材楼门厅与报告厅"), y=land.walkHeight(door.x+.06,door.z)+.87;
  ray.set(new THREE.Vector3(door.x-.16,y,door.z),new THREE.Vector3(1,0,0));
  ray.far=.95;
  if (ray.intersectObject(facade,true).length) return {opening:"玻璃门中央通道被网格遮挡"};
  const museum=find("生材楼校史馆 · 序厅与第一展廊");
  for(const [u,v,dx,dz] of [[20.88,5.03,1,0],[27.57,-2.1,0,-1]]) {
    ray.set(new THREE.Vector3(door.x+u,y,door.z+v),new THREE.Vector3(dx,0,dz));
    if(ray.intersectObject(museum,true).length) return {museumPassage:[u,v]};
  }
  const arch=find("照片廊圆门贯通门洞"),direction=new THREE.Vector3(0,0,-1);
  if(!arch) return {missing:"圆门门洞"};
  ray.far=1.85;
  ray.set(new THREE.Vector3(door.x+27.73,y,door.z-13.82),direction);
  if(ray.intersectObject(museum,true).length || ray.intersectObject(facade,true).length)
    return {museumPassage:"圆门内部有遮挡"};
  for(const [u,dy] of [[28.94,0],[27.73,1.52]]) {
    ray.set(new THREE.Vector3(door.x+u,y+dy,door.z-13.82),direction);
    if(!ray.intersectObject(arch).length) return {roundFrame:[u,dy]};
  }
  ray.far=3.2;
  ray.set(new THREE.Vector3(door.x+28.46,y,door.z-18.30),direction);
  if(ray.intersectObject(museum,true).length || ray.intersectObject(facade,true).length)
    return {museumPassage:"浮雕厅到民俗馆的门洞或后续展线有遮挡"};
  ray.set(new THREE.Vector3(door.x+26.81,y,door.z-23.66),new THREE.Vector3(-1,0,0));
  if(ray.intersectObject(museum,true).length || ray.intersectObject(facade,true).length)
    return {museumPassage:"民俗展廊沿柜通道有遮挡"};
  for(const name of ["校史馆求索1923立柱镂空字","三峡大学校史馆竖排导向","校史馆弧形白色吊顶",
    "序厅蓝色折跑楼梯","第一展廊蓝色导入墙","校史展墙 · 办学发端","校史馆展柜暖白内衬",
    "水电工地混凝土闸墩","校史照片廊弧形档案灯箱","照片廊斜面校友档案展柜","照片廊圆形灯门",
    "大国重器 · 建设者群像与长江水电浮雕","浮雕展厅浅蓝弧形围墙","浮雕展厅斜面水电导览屏","浮雕展厅玻璃柜档案",
    "浮雕厅后段服务地方图文墙","民俗入口书法灯格","民俗展廊峡江山水挂画","中堡岛遗址石器与陶片","农具展柜三脚竹篾编器"]) {
    if (!find(name)) return {missing:name};
  }
  return null;
}
"""

WALK_BIO_MUSEUM = """
async () => {
  const {camera}=walkFrame,p=camera.position,{door}=CampusBioForecourt;
  const f=camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
  const route=[[-.90,0],[1.73,0],[3.92,2.24],[6.76,2.31],[8.06,4.97],[11.93,5.06],[16.20,5.06],
    [20.8,5.16],[23.1,5.17],[26.96,4.8],[27.3,-1.91],[27.64,-3.36],[27.70,-8.86],[27.83,-14.02],
    [27.73,-14.91],[27.72,-16.08],[25.52,-16.38],[25.3,-17.72],
    [28.40,-17.70],[28.48,-19.84],[28.44,-22.88],[27.63,-23.60],[24.95,-23.59],[22.42,-23.60]];
  const place=()=>document.getElementById("walk-place").textContent;
  const visited=new Set([place()]);
  const wait=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  async function go([u,v]) {
    for(let i=0;i<70;i++) {
      const dx=door.x+u-p.x,dz=door.z+v-p.z;
      const forward=f.x*dx+f.z*dz,side=-f.z*dx+f.x*dz;
      if (Math.max(Math.abs(forward),Math.abs(side))<.277) return;
      const oldX=p.x,oldZ=p.z;
      const moves=[[Math.abs(forward),forward>0?"forward":"back"],[Math.abs(side),side>0?"right":"left"]];
      for(const [length,key] of moves.sort((a,b)=>b[0]-a[0])) {
        if (length<.255) continue;
        document.querySelector(`[data-walk-move="${key}"]`).click();
        visited.add(place());
        if (p.x!==oldX || p.z!==oldZ) break;
      }
      if(p.x===oldX && p.z===oldZ && await waitForWalkMap())continue;
      if (p.x===oldX && p.z===oldZ) throw Error("校史馆步行中断 "+JSON.stringify({u,v,p}));
    }
    throw Error("校史馆未走到 "+JSON.stringify({u,v,p}));
  }
  for(const point of route)await go(point); await wait();
  const end=[place(),p.x-door.x,p.z-door.z];
  for(const point of route.slice(0,-1).reverse())await go(point); await wait();
  return {end,back:place(),x:p.x,visited:[...visited]};
}
"""

CHECK_SOUTH_APPROACH = """
() => {
  const route=CampusSouthApproach,land=CampusWalkLandscape,{scene}=walkFrame;
  const group=scene.getObjectByName("生材楼至南门沿线");
  const surfaces=[],lodges=[];
  group?.traverse(o=>{
    if(o.name==="南门白色圆角挑檐")lodges.push(o);
    if(o.isMesh && /沥青面|人行道|等候区|校内侧车行支口|食堂北侧前场铺地|食堂接入步道|学生公寓院路|公寓门前平台|运动场入口坡道|运动场红色环道/.test(o.name))surfaces.push(o);
  });
  if(lodges.length!==2 || !group.getObjectByName("南门人行通道银色门柱") ||
     !group.getObjectByName("南门道路中央隔栏") || !group.getObjectByName("大学路南段人行横道"))
    return {missing:"南门门房、门柱、隔栏或过街铺面"};
  for(const name of ["西二门白色自行车图案","西二门分隔岛黑边","工程训练中心 · 求学路立面",
    "新大学路中央绿带","新大学路路侧窄绿带","新大学路交叉口斑马线",
    "沁苑食堂北侧前场铺地","沁苑公寓门前平台","沁苑运动场跑道和球场白线"])
    if(!group.getObjectByName(name))return {missing:name};
  const soil=[group.getObjectByName("南片步行坡地"),scene.getObjectByName("校园外围高程")];
  const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  scene.updateMatrixWorld(true);
  const probes=Object.values(route.stops).map(p=>[p.x,p.z]);
  const west=route.westGate;
  const life=route.life;
  for(const [path,width,first,last] of [[route.link,route.widthLink,12,route.link.length-13],
    [route.main,route.widthMain,65,216],[west.path,west.width,9,west.path.length-9]]){
    for(let s=first;s<last;s+=8.3){
      const row=path.row(s);probes.push(route.beside(row,width(row)+.92));
    }
  }
  const westGate=west.path.row(west.path.length-16.4);
  if(land.canWalk(westGate.x,westGate.z))return {boundary:"西二门车道"};
  const outside=west.stops["west-second-gate-outside"],atOutside=west.city.nearest(outside.x,outside.z);
  const street=west.city.row(atOutside.s+12);
  if([0,6.49,7.20,10].some(d=>land.canWalk(...route.beside(street,d))))return {boundary:"新大学路步道边缘"};
  for(const p of west.corner.samples)probes.push([p.x,p.z]);
  for(let s=atOutside.s;s<west.city.length-1;s+=6.7)
    probes.push(route.beside(west.city.row(s),atOutside.d));
  for(const {path} of life.paths)for(let s=.35;s<path.length-.23;s+=1.25){
    const p=path.row(s);probes.push([p.x,p.z]);
  }
  for(let s=-9;s<18;s+=1.73)probes.push(route.gatePoint(7.96,s));
  for(const [x,z] of probes){
    ray.set(new THREE.Vector3(x,48,z),down);
    const drawn=ray.intersectObjects(surfaces,false)[0]?.point.y;
    const ground=ray.intersectObjects(soil,false)[0]?.point.y;
    const walk=land.walkHeight(x,z);
    if(!land.canWalk(x,z) || !Number.isFinite(drawn) || Math.abs(drawn-walk)>.065 || ground>drawn+.022)
      return {point:[x,z],drawn,ground,walk,open:land.canWalk(x,z)};
  }
  const obstructions=[...CampusSouthGate.lodges.map(p=>[p.u,p.s]),[7.56,3.2],[0,0]];
  for(const [u,s] of obstructions){
    if(land.canWalk(...route.gatePoint(u,s)))return {boundary:[u,s]};
  }
  return null;
}
"""

CHECK_XILING_JUNCTION = """
() => {
  const city=CampusXilingJunction,land=CampusWalkLandscape,{scene}=walkFrame;
  const group=scene.getObjectByName("南门外与西陵二路接线");
  const find=name=>group?.getObjectByName(name);
  const footway=find("南门外与西陵二路北侧连续铺砖");
  const newFootway=find("西陵二路南侧连续铺砖"),passage=find("高架桥下步行接带");
  const northRamp=find("北侧过街坡口"),southRamp=find("南侧过街坡口");
  const northRoad=find("西陵二路地面北辅道"),southRoad=find("西陵二路地面南辅道");
  const northZebra=find("西陵二路北辅道斑马线"),southZebra=find("西陵二路南辅道斑马线");
  const lower=find("新大学路六车道"),bridge=find("西陵二路高架沥青桥面");
  const island=find("新旧大学路三角导流岛"),merge=find("新旧大学路合流口沥青面");
  const soils=[find("西陵二路路肩与坡地"),scene.getObjectByName("校园外围高程"),scene.getObjectByName("南片步行坡地")];
  if(![footway,newFootway,passage,northRamp,southRamp,northRoad,southRoad,northZebra,southZebra,lower,
    bridge,island,merge,find("门外路缘石立板")].every(Boolean))
    return {missing:"人行道、导流岛或双层道路"};
  const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  const at=(x,z,objects)=>{
    ray.set(new THREE.Vector3(x,65,z),down);
    return ray.intersectObjects(objects,false)[0]?.point.y;
  };
  scene.updateMatrixWorld(true);
  const probes=[];
  for(let s=1;s<city.sidewalk.length-2;s+=3.1){
    const row=city.sidewalk.row(s);
    probes.push([row.x,row.z]);
  }
  for(const [x,z] of probes){
    const surface=at(x,z,[footway]),soil=at(x,z,soils),floor=land.walkHeight(x,z);
    if(!land.canWalk(x,z) || !Number.isFinite(surface) || Math.abs(surface-floor)>.041 || soil>surface+.021)
      return {pavement:[x,z],surface,soil,floor,walk:land.canWalk(x,z)};
  }
  const taper=[-225.5,599.0],islandCenter=[-225.0,581.2],oldPavers=[];
  scene.getObjectByName("生材楼至南门沿线").traverse(o=>{
    if(o.isMesh && /大学路南段(人行道|路缘石压顶)/.test(o.name))oldPavers.push(o);
  });
  const road=at(...taper,[merge]);
  if(!Number.isFinite(road) || at(...taper,oldPavers)>road || land.canWalk(...taper) ||
    !(at(...islandCenter,[island])-at(...islandCenter,[merge])>.075))return {merge:road};
  const junction=[-219.1,658.1];
  const below=at(...junction,[lower]),above=at(...junction,[bridge]);
  if(!(above-below>3.85 && above-below<4.30) || land.canWalk(...junction))return {below,above};
  const {point,half,northLip,northInner,southInner,southLip}=city.crossing;
  const crossingSurfaces=[footway,newFootway,passage,northRamp,southRamp,northRoad,southRoad];
  const walkSamples=Object.values(city.stops).map(({x,z})=>[x,z]);
  for(const u of [-.73,0,.73])for(let v=northLip-.75;v<southLip+1.55;v+=.19)walkSamples.push(point(u,v));
  for(let s=1;s<city.southWalk.length-1;s+=2.4){
    const p=city.southWalk.row(s);walkSamples.push([p.x,p.z]);
  }
  for(const [x,z] of walkSamples){
    const drawn=at(x,z,crossingSurfaces),soil=at(x,z,soils),floor=land.walkHeight(x,z);
    if(!land.canWalk(x,z) || !Number.isFinite(drawn) || Math.abs(drawn-floor)>.043 || soil>drawn+.022)
      return {crossingSurface:[x,z],drawn,floor,soil,walk:land.canWalk(x,z)};
  }
  for(const [v,zebra,road] of [[northLip+.27,northZebra,northRoad],[southInner+.27,southZebra,southRoad]]){
    const probe=point(.03,v),paint=at(...probe,[zebra]),asphalt=at(...probe,[road]);
    if(!(paint-asphalt>.005 && paint-asphalt<.021))return {marking:v,paint,asphalt};
  }
  const relativeHeight=v=>{const p=point(0,v);return land.walkHeight(...p)-city.grade(...p);};
  if(relativeHeight(northLip-1.42)-relativeHeight(northLip+.16)<.083 ||
    relativeHeight(southLip+1.50)-relativeHeight(southLip-.16)<.083)return {curbRamp:true};
  for(const v of [northLip+1.8,0,southLip-1.8]){
    if(land.canWalk(...point(half+.28,v)) || land.canWalk(...point(-half-.28,v)))return {crossingBoundary:v};
  }
  return null;
}
"""

CHECK_YIFU = """
() => {
  const land=CampusWalkLandscape,b=CampusYifuBuilding,street=land.jiuzhang.street,{scene}=walkFrame;
  const find=name=>scene.getObjectByName(name),ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  const apron=find("逸夫楼弧形前场铺装"),porch=find("逸夫楼柱廊下铺装"),pool=find("前场小池水面"),building=find("逸夫教学楼");
  const floors=[apron,porch,find("南侧路口抬升过街面")];
  scene.traverse(o=>{if(["大学路西侧人行道","音乐厅石阶踏面","音乐厅阶顶平台"].includes(o.name))floors.push(o);});
  scene.updateMatrixWorld(true);
  const hit=(x,z,y,dir,objects)=>{
    ray.set(new THREE.Vector3(x,y,z),dir);return ray.intersectObjects(objects)[0]?.point.y;
  };
  const probes=Object.values(CampusYifuWalk.stops).map(s=>[s.x,s.z]);
  for(let z=189;z<274;z+=1.23)probes.push([street.pathX(z),z]);
  for(const z of [237,241.1,244.6,248.4,253.8])probes.push([b.front(z)+(z>240 && z<249?-1.22:1.1),z]);
  for(const dz of [-1.71,0,1.71])for(let i=0;i<b.steps;i++)probes.push([b.stepFaceAt(b.stepZ+dz)+(i+.52)*b.run,b.stepZ+dz]);
  probes.push([b.stepFace-.14,b.stepZ]);
  for(const [x,z] of probes){
    const y=hit(x,z,14,down,floors),floor=land.walkHeight(x,z);
    if(!land.canWalk(x,z) || !Number.isFinite(y) || Math.abs(y-floor)>.013 ||
       hit(x,z,14,down,[find("求索溪西岸地形")])>floor+.003)return {paving:[x,z],model:y,eyeFloor:floor};
  }
  for(const [x,z] of [[-129.2,243.8],[-133.45,228.85],[b.front(243.22)+.02,243.22],[b.front(234)-.3,234]])
    if(land.canWalk(x,z))return {obstacle:[x,z]};
  if(land.jiuzhang.canCross(b.stepFace+1,b.stepZ+b.stepWidth/2+.22,b.stepFace+1,b.stepZ+b.stepWidth/2-.42))
    return {obstacle:"音乐厅外阶侧扶手"};
  const at=242.35,up=new THREE.Vector3(0,1,0),slabs=[];
  building.traverse(o=>{if(o.name==="逸夫楼架空连廊板")slabs.push(o);});
  const ceil=hit(b.front(at)-1,at,1.14,up,slabs);
  if(!(ceil>2.74 && ceil<2.86))return {gallerySoffit:ceil};
  const glass=building.getObjectByName("逸夫楼玻璃").material,flowers=find("实拍取样梅花");
  if(!pool.material.userData.yifuMirror.ready.value || !glass.userData.yifuMirror.ready.value ||
     !glass.userData.yifuMirror.mirror.value?.isTexture || !flowers.material.map.image.width ||
     building.getObjectByName("逸夫教学楼题字与落款").geometry.attributes.position.count<1000)
    return {details:"逸夫楼题字、实拍梅花或反射"};
  if(hit(-129.2,243.8,2,down,[apron])!==undefined || Math.abs(hit(-129.2,243.8,2,down,[pool])-.078)>.002)
    return {pool:"池水被地面覆盖"};
  return null;
}
"""

CHECK_SCIENCE_COURT = """
() => {
  const {scene}=walkFrame,c=CampusScienceCourt,land=CampusWalkLandscape,building=scene.getObjectByName("理科楼");
  const floor=building.getObjectByName("理科楼内院铺地"),apron=scene.getObjectByName("理科楼前场铺装");
  const garden=building.getObjectByName("内院树下种植地"),trees=scene.getObjectByName("理科楼内院树干与分枝");
  const ray=new THREE.Raycaster(),up=new THREE.Vector3(0,1,0),down=new THREE.Vector3(0,-1,0);
  function shoot(u,d,y,dir,objects) {
    const [x,z]=c.world(u,d);
    ray.set(new THREE.Vector3(x,y,z),dir);
    return ray.intersectObjects(objects,true)[0];
  }
  for(const u of [-3.79,4.06,6.5]){
    for(let d=-1.52;d<c.back-.45;d+=.28){
      if((u>4.3 && d<c.linkDepth+.53) || c.gardenDistance(u,d)<.30)continue;
      const [x,z]=c.world(u,d),h=shoot(u,d,1.3,down,[floor,apron])?.point.y;
      if(!land.canWalk(x,z) || !Number.isFinite(h) || Math.abs(h-land.walkHeight(x,z))>.009)
        return {surface:[x,z],rendered:h,eyeFloor:land.walkHeight(x,z)};
    }
  }
  for(const side of [0,1]){
    for(const d of [.62,3.6,9.4,23.8]){
      const u=(d<c.linkDepth?c.portal:c.walls)[side];
      if(land.canWalk(...c.world(u,d)))return {wall:[u,d]};
    }
  }
  for(const d of [1.9,4.68,6.4]){
    const ceiling=shoot(-2.1,d,1.1,up,[building])?.point.y;
    if(d<c.linkDepth ? !(ceiling>6 && ceiling<6.5) : ceiling!==undefined)return {overhead:[d,ceiling]};
  }
  for(const {u,d} of c.trees){
    const ground=shoot(u,d,.9,down,[garden])?.point.y;
    if(land.canWalk(...c.world(u,d)) || Math.abs(ground-c.soilY)>.004 || !Number.isFinite(ground) ||
      !shoot(u,d-.61,.47,new THREE.Vector3(-1,0,0),[trees]))return {plant:[u,d,ground]};
  }
  let inside,outside;
  building.traverse(o=>{if(o.material?.userData.scienceCourtGlazing)inside=o.material.envMap;
    if(o.material?.userData.scienceGlazing)outside=o.material.envMap;});
  if(!inside || !outside || inside===outside)return "内院与前场玻璃反射";
  return null;
}
"""

CHECK_GATE = """
() => {
  const {scene} = walkFrame;
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0,-1,0);
  for (const [name,x,z] of [
      ["门前广场铺装",0,5.8], ["校名石环岛弧形草地",0,12.1],
      ["北门弧形踏步1",0,3.55], ["北门弧形踏步2",0,3.1], ["北门弧形踏步3",0,2.1],
      ["北门弧形踏步1",3.25,4.12], ["北门弧形踏步2",-3.12,3.76],
      ["北门弧形踏步3",-3.04,3.14], ["北门弧形踏步3",3,3.48],
      ["北门弧形踏步2",-3,3.405], ["门前广场铺装",-3,4.155], ["校名石草台",2.8,.8]]) {
    ray.set(new THREE.Vector3(x,5,z),down);
    const hit = ray.intersectObject(scene.getObjectByName(name))[0];
    if (!hit || Math.abs(hit.point.y-CampusNorthGate.walkHeight(x,z))>.003)
      return {surface:name,x,z};
  }
  const inset = scene.getObjectByName("三峡大学 · 凹刻朱漆");
  const seal=scene.getObjectByName("西翼校徽搪瓷面"), blades=[];
  scene.traverse(part=>{if(part.name==="西翼 · 层叠坝体")blades.push(part);});
  if(!seal?.material.map.image || blades.length!==3)return "西翼门体与校徽";
  const sealCenter=seal.getWorldPosition(new THREE.Vector3());
  const forward=new THREE.Vector3(0,0,1);
  ray.set(sealCenter.clone().add(forward),forward.clone().negate());
  const wall=ray.intersectObjects(blades)[0];
  if(!ray.intersectObject(seal).length || !wall || sealCenter.x<=0 ||
      sealCenter.z-wall.point.z<.02 || sealCenter.z-wall.point.z>.09)return "校徽与西翼石面的连接";
  if(scene.getObjectByName("朝向题字的地灯镜面")?.count!==4)return "北门地灯";
  for(const name of ["西翼造型树","东翼造型树"]) {
    const tree=scene.getObjectByName(name),crown=tree?.getObjectByName("门翼分层修剪树冠");
    const shoots=tree?.children.filter(o=>o.name==="门翼修剪枝叶");
    if(crown?.count!==7 || crown.material.map?.image?.naturalWidth!==64 ||
        !tree.getObjectByName("门翼造型树枝干") || !shoots?.length)return name+"的树冠、枝干与实拍纹理";
    const matrix=new THREE.Matrix4(),center=new THREE.Vector3();
    for(const batch of [crown,...shoots]) {
      if(!batch.boundingSphere || !batch.frustumCulled)return name+"的实例包围球";
      for(let i=0;i<batch.count;i++) {
        batch.getMatrixAt(i,matrix);center.setFromMatrixPosition(matrix);
        if(!batch.boundingSphere.containsPoint(center))return name+"的枝冠范围";
      }
    }
    if(shoots.some(o=>o.material.alphaTest<=0 || !o.instanceColor || o.count<100))return name+"的立体叶梢";
  }
  const face = scene.getObjectByName("刻字石面");
  const image = face.material.map.image, relief = face.material.bumpMap.image;
  if (!image || image.naturalWidth < 1500 || relief?.naturalWidth !== image.naturalWidth)
    return {surface:"校名石实拍纹理", width:image?.naturalWidth};
  const position = inset.geometry.attributes.position;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const index = inset.geometry.index.array;
  let broadest = 0, center;
  for (let i=0;i<index.length;i+=3) {
    a.fromBufferAttribute(position,index[i]);
    b.fromBufferAttribute(position,index[i+1]);
    c.fromBufferAttribute(position,index[i+2]);
    const triangle = new THREE.Triangle(a,b,c);
    const area = triangle.getArea();
    if (area>broadest) {broadest=area;center=triangle.getMidpoint(new THREE.Vector3());}
  }
  const floor = inset.localToWorld(center);
  ray.set(floor.clone().add(new THREE.Vector3(0,0,1)),new THREE.Vector3(0,0,-1));
  if (!ray.intersectObject(inset).length || ray.intersectObject(face).length ||
      face.position.z - inset.position.z < .009) return {surface:"石刻凹槽"};
  // Follow the normally visible right shoulder from its side onto its face.
  // Interpolate what a viewer sees at the ray hit, independent of mesh density.
  const shoulder=scene.getObjectByName("校名石石肩与侧面");
  const attributes=shoulder.geometry.attributes, weights=new THREE.Vector3();
  const sideToFace=[.235,.264,.296,.323,.344,.358,.366,.369];
  for (const height of [.34,.59,.85]) {
    let previous;
    for (const z of sideToFace) {
      const start=shoulder.localToWorld(new THREE.Vector3(4,height,z));
      ray.set(start,new THREE.Vector3(-1,0,0));
      const hit=ray.intersectObject(shoulder)[0];
      if (!hit) return {surface:"石肩缺口",height,z};
      const ids=[hit.face.a,hit.face.b,hit.face.c];
      const triangle=[a,b,c];
      ids.forEach((id,i)=>triangle[i].fromBufferAttribute(attributes.position,id));
      THREE.Triangle.getBarycoord(shoulder.worldToLocal(hit.point.clone()),a,b,c,weights);
      const normal=new THREE.Vector3();
      ids.forEach((id,i)=>normal.addScaledVector(a.fromBufferAttribute(attributes.normal,id),weights.getComponent(i)));
      normal.normalize();
      if (previous && previous.dot(normal)<.83 ||
          z===sideToFace[0] && normal.x<.84 ||
          z===sideToFace[sideToFace.length-1] && normal.z<.85)
        return {surface:"石肩折角",height,z,normal:normal.toArray()};
      previous=normal;
    }
  }
  return null;
}
"""


CHECK_GATE_EXTERIOR = """
() => {
  const {scene}=walkFrame,street=CampusNorthGateStreet,gate=CampusNorthGate;
  const find=(name)=>scene.getObjectByName(name), down=new THREE.Vector3(0,-1,0),ray=new THREE.Raycaster();
  const ground=find("北门园地与临水草坡") ?? find("校门两侧连续地形");
  const cast=(m,x,z)=>{
    ray.set(new THREE.Vector3(x,12,z),down);
    return m&&ray.intersectObject(m,true)[0]?.point.y;
  };
  for(const [x,z] of [[33,18.2],[-38.8,13.1],[58.3,4.3]]){
    if(!Number.isFinite(cast(ground,x,z)))return {missingGround:[x,z]};
  }
  for(const [name,x,z] of [["北大门西侧树阵广场铺装",19.85,23.45],["凝聚新天地停车前场",-14.48,21.35],
    ["凝聚新天地灰石露台",-11.68,-6.9],["北门翼墙前的沿街步带",-9.35,-6.2],
    ["黄河路与大学路交叉口",.31,46.23],["黄河路西侧过街坡口",18.72,38.3],["黄河路北侧坡脚人行道",20.50,62.84],
    ["路口北向道路",.30,110.5]]){
    const h=cast(find(name),x,z),base=cast(ground,x,z);
    if(!Number.isFinite(h) || !Number.isFinite(base) || base>h+.013 || (z<77 && Math.abs(h-gate.walkHeight(x,z))>.028))
      return {surface:name,x,z,h,base,walk:gate.walkHeight(x,z)};
  }
  const islands=[];
  scene.traverse(part=>{if(part.name==="北门分流岛顶面")islands.push(part);});
  if(islands.length!==3) return {islands:islands.length};
  for(const [x,z] of [[-2.15,-24.46],[-.04,-24.53],[2.11,-24.30]]){
    const top=islands.map(part=>cast(part,x,z)).find(Number.isFinite);
    if(!Number.isFinite(top) || top<gate.walkHeight(x,z)+.075 || !street.blocksTraffic(x,z))return {island:x,top};
  }
  if(street.blocksTraffic(1.02,-24.50)) return "北门分流岛之间应留有通道";
  const passages=[],bumps=[];
  scene.traverse(part=>{
    if(part.name==="北门翼墙前的沿街步带")passages.push(part);
    if(part.material?.name==="北门道口深灰减速带")bumps.push(part);
  });
  for(const x of [-9.35,9.55])for(const z of [-13.46,-13.54,-15.4,-17.85]){
    const y=passages.map(part=>cast(part,x,z)).find(Number.isFinite);
    if(!Number.isFinite(y) || Math.abs(y-gate.walkHeight(x,z))>.003)return {passage:[x,z],y};
  }
  for(const [x,z] of [[-8.32,-14.3],[8.50,-14.6],[-7.42,-18.0],[7.60,-18.0]]){
    const top=cast(find("门内分隔绿岛草面"),x,z);
    if(!Number.isFinite(top) || Math.abs(top-gate.walkHeight(x,z))>.008)return {wingBed:[x,z],top};
  }
  if(!bumps.some(part=>Number.isFinite(cast(part,4.64,-13.2))) ||
     bumps.some(part=>Number.isFinite(cast(part,9.48,-13.2))))return "车道减速带与门廊步道边界";
  for(const stop of Object.values(street.stops))if(!street.canWalk(stop.x,stop.z))return {blocked:stop.place};
  if(!find("黄河路白色过街带") || !find("大学路黄色禁停标线") || !find("凝聚新天地多折面蓝灰金属屋面") ||
    !find("国际学术交流中心连续蓝色雨棚") || !find("国际学术交流中心楼顶题名") ||
    !find("北门分流岛蓝色提示牌") || !find("北门柜机欢迎屏") || !find("北门商铺前的电动自行车") ||
    !find("黄河路圆井盖面") || !find("西湖路沿线路边蓝灰屋顶") || !find("黄河路路名牌") ||
    find("街景远楼"))return "北门外街景构件";
  if(street.canWalk(15.4,32.58) || !CampusNorthGateFrontages.blocks(-26,24) ||
     !CampusNorthGateFrontages.blocks(-15.5,-14.7))return "围栏或楼体碰撞";
  // Independent readings from the registered photograph, in the stone's local frame.
  const hatch=find("大学路黄色禁停标线"),taper=find("门内三角导流标线");
  if(!Number.isFinite(cast(hatch,0,17.04)) || Number.isFinite(cast(hatch,0,16.5)) ||
     !Number.isFinite(cast(taper,-.04,-17.79)) || Number.isFinite(cast(taper,0,-9.7)))return "导流区弧边或三角尖端偏离航拍";
  const roadway=find("大学路街景"),yard=find("凝聚新天地停车前场");
  if(!Number.isFinite(cast(roadway,-10.95,23.1)) || Number.isFinite(cast(roadway,-11.74,23.1)) ||
     !Number.isFinite(cast(yard,-11.74,23.1)))return "停车场出入口路缘与车道脱节";
  const asphalt=[roadway,find("黄河路与大学路交叉口"),find("路口北向道路"),find("门内大学路车行面")];
  scene.traverse(part=>{if(part.name==="黄河路双向主路")asphalt.push(part);});
  for(const mark of [hatch,taper,find("黄河路白色过街带"),find("环岛弯道分道虚线")]){
    const p=mark.geometry.attributes.position;
    for(let i=0;i<p.count;i+=3){
      const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3,z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3;
      const y=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3;
      const below=Math.max(...asphalt.map(m=>cast(m,x,z)??-Infinity)),earth=cast(ground,x,z);
      if(!Number.isFinite(below) || y<below-.002 || y-below>.021 || earth>=y)
        return {paint:mark.name,x,z,paintHeight:y,asphalt:below,earth};
    }
  }
  return null;
}
"""


WALK_GATE_EXTERIOR = """
async () => {
  const {camera}=walkFrame,p=camera.position;
  const buttons=Object.fromEntries([...document.querySelectorAll("[data-walk-move]")].map(b=>[b.dataset.walkMove,b]));
  const place=()=>document.getElementById("walk-place").textContent;
  const visited=new Set(), origin=[p.x,p.z];
  function follow(points){
    for(const [x,z] of points){
      const start=[p.x,p.z], count=Math.max(1,Math.ceil(Math.hypot(x-start[0],z-start[1])/.64));
      for(let n=1;n<=count;n++){
        const u=THREE.MathUtils.lerp(start[0],x,n/count),v=THREE.MathUtils.lerp(start[1],z,n/count);
        for(let i=0;i<5;i++){
          visited.add(place());
          const a=p.x,b=p.z,dx=u-a,dz=v-b;
          if(Math.max(Math.abs(dx),Math.abs(dz))<.279)break;
          for(const [d,key] of [[Math.abs(dx),dx>0?"right":"left"],[Math.abs(dz),dz>0?"back":"forward"]].sort((a,b)=>b[0]-a[0])){
            if(d<.259)continue;
            buttons[key].click();
            if(a!==p.x || b!==p.z)break;
          }
          if(a===p.x && b===p.z)throw Error(JSON.stringify({from:[a,b],to:[u,v],place:place()}));
        }
        if(Math.max(Math.abs(u-p.x),Math.abs(v-p.z))>.285)throw Error(JSON.stringify({from:[p.x,p.z],to:[u,v],place:place()}));
      }
    }
  }
  const west=[[8.4,origin[1]],[10.55,13.12],[12.43,14.25],[14.28,18.92],[17.83,20.4],[19.85,23.45]];
  const shops=[[-8.5,origin[1]],[-10.22,13.94],[-10.62,17.85],[-12.57,20.1],[-14.48,21.35]];
  const junction=[[8.7,origin[1]],[9.34,16.7],[9.97,28.7],[10.64,31.86],[12.3,33.12],[14.1,34.35],
    [16.64,35.55],[17.03,36.59],[19.45,38.39],[20.85,39.02],[20.65,53.20],[20.28,56.35],[20.80,62.59]];
  for(const points of [west,shops,junction]){
    follow(points);
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const floor=CampusNorthGate.walkHeight(p.x,p.z),eye=p.y-1.66/1.86;
    if(Math.abs(floor-eye)>.024)throw Error(JSON.stringify({at:p.toArray(),floor,place:place()}));
    visited.add(place());
    follow([...points.slice(0,-1).reverse(),origin]);
  }
  return [...visited];
}
"""


CHECK_INNER_ENTRY = """
() => {
  const scene=walkFrame.scene,g=CampusNorthApproachGround,e=g.entryWalk;
  const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  const grey=scene.getObjectByName("门廊后灰色步道"),grass=scene.getObjectByName("门内分隔绿岛草面");
  const kerb=scene.getObjectByName("门内绿岛花岗岩侧石"),soil=scene.getObjectByName("北门园地与临水草坡");
  const red=scene.children.filter(o=>o.name==="大学路彩色人行道"),starts=scene.children.filter(o=>o.name==="临湖园路");
  const humps=[];scene.traverse(o=>{
    if(o.isMesh && ["北门道口深灰减速带","北门道口黄黑警示反光片"].includes(o.material?.name))humps.push(o);
  });
  const height=(mesh,x,z)=>{ray.set(new THREE.Vector3(x,8,z),down);return ray.intersectObject(mesh)[0]?.point.y;};
  const verify=(part,x,z)=>{
    const drawn=height(part,x,z),walk=CampusNorthGate.walkHeight(x,z);
    if(!Number.isFinite(drawn) || Math.abs(drawn-walk)>.015 || height(soil,x,z)>drawn+.003)
      throw Error(JSON.stringify({surface:part.name,x,z,drawn,walk,soil:height(soil,x,z)}));
  };
  for(const side of [-1,1]){
    const seam=g.yunlin.corner(side,1,1.26)[0];
    for(let z=e.start-.05;z>seam[1]+.09;z-=.48){
      const x=e.pathX(side,z);
      verify(grey,x,z);
      if(red.some(m=>Number.isFinite(height(m,x,z))) || !CampusNorthApproach.canWalk(x,z))
        throw Error("灰色步道穿插或受阻 "+[x,z]);
      if(z<e.start-.3 && z>e.tip(side)+.3){
        const mid=e.mid(side,z),half=e.half(side,z);
        verify(grass,mid,z);verify(kerb,mid+half-e.kerb/2,z);
      }
    }
    if(humps.some(m=>Number.isFinite(height(m,e.pathX(side,-30.7),-30.7))))
      throw Error("黄黑减速带横进校内步道");
    verify(grey,seam[0],seam[1]+.06);
    verify(scene.getObjectByName("绿岛外侧灰色转角"),seam[0],seam[1]-.06);
  }
  {
    const z=-55,path=starts[1];
    for(const offset of [-.80,-.4,0,.4,.80]){
      const v=z+offset,x=g.gardenEdge(v);
      verify(path,x+.05,v);verify(grey,x-.05,v);
      if(Number.isFinite(height(path,x-.08,v)))throw Error("园路铺砖伸入大学路灰色步道 "+[x,v]);
    }
  }
  if(starts.some(path=>Number.isFinite(height(path,14.2,-31.2))))throw Error("门翼外侧草坪上出现了穿墙的园路");
  const stem=new THREE.Matrix4();
  scene.traverse(part=>{
    if(!part.isInstancedMesh || part.material.name!=="树皮")return;
    for(let i=0;i<part.count;i++){
      part.getMatrixAt(i,stem);
      const x=stem.elements[12],y=stem.elements[13],z=stem.elements[14];
      if(x>12.2 && x<24 && z> -34 && z< -29 && y<g.grade(z)+.32 && g.pathDistance(x,z)<.98)
        throw Error("近处树干占用湖园步道 "+[x,z]);
    }
  });
  const origin=CampusNorthGateStreet.stops["north-gate-walk-in"];
  for(let z=e.start-.1;z>e.tip(1)-.5;z-=.35){
    const x=origin.x+(origin.look[0]-origin.x)*(z-origin.z)/(origin.look[2]-origin.z);
    verify(grey,x,z);
    if(Number.isFinite(height(grass,x,z)))throw Error("从门廊直走会踏进绿岛 "+[x,z]);
  }
  const view=walkFrame.camera.clone(),water=scene.getObjectByName("文思湖东端水面");
  view.userData.smoothWalk=true;view.userData.softwareWalk=false;
  view.position.set(g.gardenEdge(-55)-.4,1,-55);view.lookAt(view.position.x,1,0);
  if(water.userData.walkReflection(view))throw Error("回看北门时重绘了视野外的湖面");
  view.lookAt(45,1,-55);
  if(!water.userData.walkReflection(view))throw Error("朝向文思湖时未启用倒影");
  view.position.set(9.01,1,-52.59);view.lookAt(16,1,-43);
  if(water.userData.walkReflection(view))throw Error("沿云林路口树带行走时重绘了被遮住的湖面");
}
"""

CHECK_NORTH_APPROACH = """
() => {
  const {scene} = walkFrame, approach = CampusNorthApproach;
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0,-1,0);
  const ground = scene.getObjectByName("北门园地与临水草坡");
  const cast = (mesh,x,z) => {
    ray.set(new THREE.Vector3(x,8,z),down);
    return ray.intersectObject(mesh)[0]?.point.y;
  };
  const surfaces = [];
  scene.traverse(mesh => {
    if (["大学路北段路面","大学路彩色人行道","临湖园路","文思湖折桥桥面"].includes(mesh.name))
      surfaces.push(mesh);
  });
  if (surfaces.length !== 6) return {missing:surfaces.map(s=>s.name)};
  for (const mesh of surfaces) {
    const pos = mesh.geometry.attributes.position;
    const count = pos.count/2;
    for (const fraction of [.08,.25,.47,.71,.89]) {
      const i = 2*Math.floor((count-1)*fraction);
      const x = (pos.getX(i)+pos.getX(i+1))/2, z = (pos.getZ(i)+pos.getZ(i+1))/2;
      if (z < -172) continue;
      const y = cast(mesh,x,z), floor = cast(ground,x,z);
      const step = approach.walkHeight(x,z);
      if (!Number.isFinite(y) || Math.abs(y-step)>.035 || floor>y+.005)
        return {surface:mesh.name,x,z,y,step,floor};
    }
  }
  const terrace = scene.getObjectByName("临湖休息平台"), {x,z} = terrace.position;
  if (Math.abs(cast(terrace,x,z)-approach.walkHeight(x,z))>.005) return {surface:"平台"};
  const lake = scene.getObjectByName("文思湖东端水面"), water = cast(lake,53,-26);
  if (!Number.isFinite(water) || water>=cast(terrace,x,z)-.25 || approach.canWalk(53,-26))
    return {surface:"临水边界",water};
  const deck=scene.getObjectByName("文思湖折桥桥面");
  const bolts=scene.getObjectByName("折桥栏柱紧固件"),posts=scene.getObjectByName("折桥栏柱");
  if(!deck?.material.map?.image?.naturalWidth || !deck.material.normalMap?.image?.naturalWidth ||
    !bolts || bolts.count!==posts?.count*2 || !scene.getObjectByName("折桥横托梁"))
    return {missing:"折桥木纹、紧固件或横托梁"};
  const trail=scene.getObjectByName("文思湖西南岸小径");
  if(!trail || scene.getObjectByName("文思湖西岸低楼山墙")?.count!==4)
    return {missing:"西南岸小径或西岸低楼"};
  if(!scene.getObjectByName("文思湖岸径路肩碎石")?.count || !scene.getObjectByName("文思湖岸径落叶")?.count)
    return {missing:"西南岸小径的碎石和落叶"};
  const row=CAMPUS.buildings.find(b=>b.lakeRoof===1);
  const [rowX,rowZ]=approach.local(row.x,row.y);
  const gateAngle=CAMPUS.buildings.find(b=>b.id==="north-gate").angle;
  const yaw=-Math.PI+THREE.MathUtils.degToRad(gateAngle-row.angle);
  const nx=Math.cos(yaw),nz=-Math.sin(yaw);
  const wall=scene.getObjectByName("文思湖西岸低楼墙体 2");
  const glazing=scene.children.filter(o=>o.name.startsWith("文思湖低楼内退窗玻璃"));
  const windowFloor=approach.terrain(rowX,rowZ)+row.h*.76/4*.605;
  const shortBay=(row.d-.52-.40)/3;
  function faceAt(sideways) {
    const reach=row.w*.5+1.30;
    ray.set(new THREE.Vector3(rowX+reach*nx+sideways*Math.sin(yaw),windowFloor,
      rowZ+reach*nz+sideways*Math.cos(yaw)),new THREE.Vector3(-nx,0,-nz));
    return ray.intersectObjects([wall,...glazing])[0];
  }
  if(!wall || !glazing.length) return {missing:"文思湖西岸低楼窗洞"};
  const window=faceAt(.26),pier=faceAt(shortBay*.5),recess=window?.distance-pier?.distance;
  if(!window?.object.name.startsWith("文思湖低楼内退窗玻璃") || pier?.object!==wall || recess<.14 || recess>.23)
    return {surface:"西岸低楼窗洞",window:window?.object.name,pier:pier?.object.name,recess};
  const trailVertices=trail.geometry.attributes.position;
  for(let i=2;i<trailVertices.count-2;i+=4) {
    const x=(trailVertices.getX(i)+trailVertices.getX(i+1))*.5;
    const z=(trailVertices.getZ(i)+trailVertices.getZ(i+1))*.5;
    const floor=cast(trail,x,z),step=approach.walkHeight(x,z);
    if(!Number.isFinite(floor) || !approach.canWalk(x,z) || Math.abs(floor-step)>.05 || cast(ground,x,z)>floor+.008)
      return {surface:trail.name,x,z,floor,step,ground:cast(ground,x,z)};
  }
  const gate=CAMPUS.buildings.find(b=>b.id==="north-gate"), a=Math.PI-THREE.MathUtils.degToRad(gate.angle);
  const local=(u,v)=>[Math.cos(a)*(u-gate.x)-Math.sin(a)*(v-gate.y),
    Math.sin(a)*(u-gate.x)+Math.cos(a)*(v-gate.y)-approach.stoneOffset];
  for(const [id,label] of [["electric-science","电气科学楼"],["information-science","信息科学楼"],["reception","接待中心"]]) {
    const record=CAMPUS.buildings.find(b=>b.id===id),g=scene.getObjectByName(label);
    if(!g || !g.getObjectByName(label+"题名") || approach.canWalk(...local(record.x,record.y)))
      return {surface:label};
  }
  for(const s of Object.values(approach.stops)) if(!approach.canWalk(s.x,s.z)) return {blocked:s.place};
  const stream=scene.getObjectByName("求索溪北段水面"),roadBridge=scene.getObjectByName("综合训练馆北侧横路与过溪桥");
  const bank=local(812,393), over=local(796.5,432.6), wet=cast(stream,...over), dry=cast(roadBridge,...over);
  if(!Number.isFinite(cast(stream,...bank)) || approach.canWalk(...bank) || !approach.canWalk(...over) ||
     !Number.isFinite(wet) || !Number.isFinite(dry) || dry<wet+.2 || Math.abs(dry-approach.walkHeight(...over))>.04)
    return {surface:"求索溪北段过溪路桥",wet,dry};
  return null;
}
"""

CHECK_YUNLIN_ROADS = """
() => {
  const {scene}=walkFrame,north=CampusNorthApproach,junction=CampusNorthApproachGround.yunlin;
  const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
  const mesh=name=>scene.getObjectByName(name);
  const terrain=mesh("北门园地与临水草坡"),junctionRoad=mesh("大学路与云林路路口铺面");
  const greyTurn=mesh("绿岛外侧灰色转角"),turns=mesh("云林路口转角人行道"),bands=mesh("云林路口四侧浅色过街带");
  if(turns.material!==greyTurn.material || mesh("云林路东南街角石墩")?.count!==7)throw Error("云林路灰色转角或东南侧石墩缺失");
  const stops=mesh("大学路云林路口停止线");
  const sidewalks=scene.children.filter(object=>object.name==="大学路彩色人行道");
  scene.updateMatrixWorld(true);
  function height(geometry,point) {
    ray.set(new THREE.Vector3(point[0],50,point[1]),down);
    return ray.intersectObject(geometry)[0]?.point.y;
  }
  function check(geometry,point) {
    const drawn=height(geometry,point), base=height(terrain,point), walk=north.walkHeight(...point);
    if(!Number.isFinite(drawn) || base>drawn+.004 || Math.abs(drawn-walk)>.035 || !north.canWalk(...point))
      throw Error(JSON.stringify({surface:geometry.name,point:north.plan(...point),drawn,base,walk}));
  }
  for(const side of [-1,1]) {
    const branch=junction.point(side*(junction.mainHalf+1),0);
    check(junctionRoad,branch);
    if(sidewalks.some(walk=>height(walk,branch)!==undefined))throw Error("红色人行道跨进云林路车行面");
    for(const arm of [-1,1])for(const point of junction.corner(side,arm,1.26).slice(1,-1))
      check(arm<0?turns:greyTurn,point);
    for(const main of [true,false])for(const u of [-2.85,0,2.85])check(bands,junction.crossingPoint(main,side,u));
    check(stops,junction.crossingPoint(true,side,side*2,side*1.675));
  }
  for(const side of [-1,1]){
    check(bands,junction.crossingPoint(true,1,side*7.48));
    if(height(bands,junction.crossingPoint(true,-1,side*6.2))!==undefined)throw Error("南侧过街带压上了人行道");
  }
  // Independent centres digitised on the registered nadir, in the name-stone frame.
  for(const point of [[-.37,-53.93],[-.65,-66.91]])check(bands,point);
  const turf=mesh("门内分隔绿岛草面");
  for(const [x,z] of [[-6.27,-52.81],[7.39,-52.66]]){
    if(height(turf,[x,z+.38])===undefined || height(turf,[x,z-.36])!==undefined)throw Error("岛头超出航拍边线 "+[x,z]);
  }
  for(const walk of sidewalks){
    const pos=walk.geometry.attributes.position;
    for(let i=2;i<26;i++)if(pos.getZ(i)>=pos.getZ(i-2))throw Error("南侧红色步道在转角处折返");
  }
  const g=CampusNorthApproachGround,slats=mesh("大学路中心栏竖片"),uv=bands.geometry.getAttribute("stripeUV");
  if(!slats?.isInstancedMesh || slats.count<50 || uv?.itemSize!==3)throw Error("路口折线或中心栏缺失");
  const directions=[];
  for(let i=0;i<uv.count;i+=2)if(uv.getZ(i)===1)directions.push(Math.sign(uv.getY(i)));
  if(directions.join()!=="-1,1,1,-1")throw Error("云林路四臂的折线方向与俯拍不符");
  for(const [a,b] of g.medianRuns){
    const z=(a+b)/2,x=g.streetCenter(z);
    if(north.canWalk(x,z) || height(slats,[x,z])===undefined && height(mesh("大学路中心栏横杆"),[x,z])===undefined)
      throw Error("中心栏实体与通行边界不一致");
  }
  for(const k of [-1,1]){const [x,z]=junction.crossingPoint(true,k,0);if(!north.canWalk(x,z))throw Error("栏杆封住了过街带");}
  if(height(bands,junction.point(0,0))!==undefined)throw Error("过街铺装占据路口中央");
  for(let a=-junction.mainHalf;a<=junction.mainHalf;a+=.43)for(let b=-junction.crossEnd+.1;b<junction.crossEnd;b+=.52){
    const point=junction.point(a,b),road=height(junctionRoad,point),earth=height(terrain,point);
    if(!Number.isFinite(road) || earth>=road || Math.abs(road-north.walkHeight(...point))>.012)
      throw Error("云林路口地形与路面穿插 "+JSON.stringify({point,earth,road}));
  }
  const science=mesh("科学楼西侧院路"),hydro=mesh("水电楼前车道"),court=mesh("科学楼院内铺地");
  if(science.material!==hydro.material)throw Error("院路相接处的沥青材质不统一");
  const edging=mesh("电气科学楼前浅红铺装收边");
  if(!court.material.map || court.material.map===science.material.map || edging?.material.map!==court.material.map)
    throw Error("电气科学楼院场的铺砖或浅红收边缺失");
  for(const [u,v] of [[707.24,330.5],[707,341.6],[709.1,357],[710.65,364.15],[712.9,372.5]])
    check(science,north.local(u,v));
  if(height(mesh("云林路南侧东人行道"),north.local(707.2,332.85))!==undefined)
    throw Error("云林路人行道仍盖住科学楼西侧的车行口");
  const vertices=science.geometry.attributes.position;
  for(let i=12;i<vertices.count-2;i+=12)for(const fraction of [.09,.91]) {
    const x=THREE.MathUtils.lerp(vertices.getX(i),vertices.getX(i+1),fraction);
    const z=THREE.MathUtils.lerp(vertices.getZ(i),vertices.getZ(i+1),fraction);
    check(science,[x,z]);
  }
  const seam=north.local(709.35,363.2);
  check(hydro,seam);check(science,seam);
  check(court,north.local(712.5,356.6));
  const apron=court.geometry.attributes.position,width=court.geometry.parameters.widthSegments+1;
  for(let i=5;i<26;i+=5)for(const row of [0,court.geometry.parameters.heightSegments-1]) {
    const a=row*width+i,b=a+width,t=row===0?.16:.84;
    check(court,[THREE.MathUtils.lerp(apron.getX(a),apron.getX(b),t),
      THREE.MathUtils.lerp(apron.getZ(a),apron.getZ(b),t)]);
  }
}
"""

CHECK_SPORTS = """
() => {
  const {scene}=walkFrame, app=CampusNorthApproach, ray=new THREE.Raycaster();
  const floor=scene.getObjectByName("北门园地与临水草坡");
  function height(mesh,x,z) {
    ray.set(new THREE.Vector3(x,9,z),new THREE.Vector3(0,-1,0));
    return ray.intersectObject(mesh)[0]?.point.y;
  }
  const road=scene.getObjectByName("大学路北段路面"),branch=scene.getObjectByName("大学路广场西口");
  if(!road || !branch)return {missing:"求索广场西口路面"};
  const sidewalk=scene.children.filter(mesh=>mesh.name==="大学路彩色人行道");
  const {plazaWestRoad,plazaWestEdge}=CampusNorthApproachGround;
  for(const v of [-.96,-.56,0,.56,.96]) {
    const py=plazaWestRoad.z+v*plazaWestRoad.half,[edge]=app.plan(...plazaWestEdge(py));
    for(const d of [-6,-2,-.12,.12,2]) {
      const [x,z]=app.local(edge+d,py),want=d<0?branch:road,other=d<0?road:branch;
      const paved=height(want,x,z);
      if(!Number.isFinite(paved) || height(other,x,z)!==undefined || sidewalk.some(mesh=>height(mesh,x,z)!==undefined) ||
         Math.abs(app.walkHeight(x,z)-paved)>.009 || !app.canWalk(x,z))
        return {surface:"广场西口共边铺面",d,py,paved};
    }
  }
  for(const sign of [-1,1])for(const d of [.15,.53,.90])for(const offset of [.42,1.27,2.19]) {
    const py=plazaWestRoad.z+sign*(plazaWestRoad.half+d),[x,z]=plazaWestEdge(py,offset);
    const paved=sidewalk.map(mesh=>height(mesh,x,z)).find(Number.isFinite);
    if(!Number.isFinite(paved) || height(branch,x,z)!==undefined || Math.abs(app.walkHeight(x,z)-paved)>.009)
      return {surface:"广场西口红色步道降坡",py,offset,paved,floor:app.walkHeight(x,z)};
  }
  for(const name of ["体育段溪西树下步道","体育段溪东贴水步道","两馆前林荫步道",
    "两馆间溪岸坡道","体育馆南侧溪岸坡道","综合训练馆前庭步道","大学生体育馆前庭步道","大学路至广场西桥头"]) {
    const mesh=scene.getObjectByName(name);
    if(!mesh) return {missing:name};
    const a=mesh.geometry.attributes.position;
    for(const f of [.15,.43,.71,.87]) {
      const i=2*Math.floor((a.count/2-1)*f), x=(a.getX(i)+a.getX(i+1))/2,z=(a.getZ(i)+a.getZ(i+1))/2;
      const drawn=height(mesh,x,z),step=app.walkHeight(x,z),soil=height(floor,x,z);
      if(!Number.isFinite(drawn) || !app.canWalk(x,z) || Math.abs(step-drawn)>.10 || soil>drawn+.018)
        return {surface:name,f,drawn,step,soil,at:app.plan(x,z)};
    }
  }
  for(const [id,label] of [["training-hall","综合训练馆"],["gymnasium","大学生体育馆"]]) {
    const b=CAMPUS.buildings.find(v=>v.id===id);
    if(app.canWalk(...app.local(b.x,b.y))!==(id==="gymnasium") ||
       !scene.getObjectByName(label)?.getObjectByName(label+"题名")) return {facade:id};
  }
  const stand=scene.getObjectByName("中心体育场看台");
  if(stand?.children.filter(part=>part.name==="中心体育场白色膜棚").length!==4 ||
      !scene.getObjectByName("中心体育场绿色缓冲带")) return {missing:"看台、膜棚或跑道边带"};
  for(const [u,v] of [[-26.50,-18.30],[.4,-53.12]]) {
    const {x,z}=stand.localToWorld(new THREE.Vector3(u,0,v));
    ray.set(new THREE.Vector3(x,stand.position.y+8,z),new THREE.Vector3(0,-1,0));
    const seat=ray.intersectObject(stand,true)[0]?.point.y, soil=height(floor,x,z);
    if(!Number.isFinite(seat) || soil>stand.position.y-.03 || seat<=stand.position.y+.19)
      return {surface:"中心体育场看台",u,v,seat,soil,base:stand.position.y};
  }
  const stadiumView=app.stops["stadium-stands"];
  if(!app.canWalk(stadiumView.x,stadiumView.z) || app.canWalk(...app.local(747.5,501.7)))
    return {surface:"西看台机位或围网"};
  const bleachers=CampusStadiumStand.layout.north, main=bleachers.aisles[1];
  const treads=stand.children.filter(part=>part.material?.name==="北看台石阶踏面");
  for(const row of CampusStadiumStand.northRows)for(const step of row.steps){
    const p=stand.localToWorld(new THREE.Vector3(main.u,0,(step.front+step.back)/2));
    ray.set(new THREE.Vector3(p.x,stand.position.y+8,p.z),new THREE.Vector3(0,-1,0));
    const landing=ray.intersectObjects(treads)[0]?.point.y;
    if(!app.canWalk(p.x,p.z) || !(Math.abs(landing-p.y-step.y)<.008) ||
       Math.abs(app.walkHeight(p.x,p.z)-landing)>.009 || height(floor,p.x,p.z)>landing-.035)
      return {surface:"北看台中央石阶",p,landing,step};
  }
  const northGate=stand.localToWorld(new THREE.Vector3(main.u,0,bleachers.front+bleachers.apronDepth+.20));
  const stoneSeat=stand.localToWorld(new THREE.Vector3(main.u+2.8,0,CampusStadiumStand.northRows[bleachers.seatRow].front-.23));
  if(app.canWalk(northGate.x,northGate.z) || app.canWalk(stoneSeat.x,stoneSeat.z))
    return {surface:"北看台护栏或石座边界"};
  const water=scene.getObjectByName("求索溪北段水面"),deck=scene.getObjectByName("跨溪桥面");
  for(const [px,py] of [[792.4,449],[784.5,488],[781.7,523],[780,557]]) {
    const [x,z]=app.local(px,py),h=height(water,x,z),onDeck=py===557;
    if(!Number.isFinite(h) || height(floor,x,z)>h-.025 || app.canWalk(x,z)!==onDeck ||
      onDeck && (Math.abs(height(deck,x,z)-app.walkHeight(x,z))>.03 || app.walkHeight(x,z)<h+.7))
      return {water:[px,py],h,onDeck,terrain:height(floor,x,z)};
  }
  return null;
}
"""

CHECK_STADIUM_FROM_PLAZA = """
() => {
  const {scene} = walkFrame;
  const runway = scene.getObjectByName("中心体育场跑道");
  const pitch = scene.getObjectByName("中心体育场草坪");
  const terrain = scene.getObjectByName("求索溪西岸地形");
  if (!runway || !pitch || !terrain || !scene.getObjectByName("中心体育场透空网围栏") ||
      scene.getObjectByName("中心体育场看台")?.children.filter(part => part.name === "中心体育场白色膜棚").length !== 4)
    return "求索广场场景缺少中心体育场构件";
  const field = CAMPUS.fields.find(item => item.name === "中心体育场");
  const library = CAMPUS.buildings.find(item => item.id === "library");
  scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  for (const [surface, planY] of [[pitch, field.y], [runway, field.y + field.d / 2 - 1.5]]) {
    ray.set(new THREE.Vector3(field.x - library.x, 8, planY - library.y), new THREE.Vector3(0, -1, 0));
    const floor = ray.intersectObject(surface)[0]?.point.y;
    const soil = ray.intersectObject(terrain, true)[0]?.point.y;
    if (!Number.isFinite(floor) || !Number.isFinite(soil) || floor - soil < .02 || floor - soil > .24)
      return {surface: surface.name, planY, floor, soil};
  }
  window.plazaStadiumTrack = runway;
  return null;
}
"""

# Use the real movement buttons for each step. The bridge centreline comes
# from the deck the viewer sees, including its bends and the far abutment.
WALK_THROUGH_GATE = """
async () => {
  const {scene,camera} = walkFrame, frames = new Set(), p = camera.position;
  const buttons = Object.fromEntries([...document.querySelectorAll("[data-walk-move]")]
    .map(b=>[b.dataset.walkMove,b]));
  const place = () => document.getElementById("walk-place").textContent;
  const north = () => !document.querySelector("#gate-stations").hidden;
  const coords = () => north()?[p.x,p.z]:CampusNorthApproach.connection.fromSquare(p.x,p.z);
  async function go(x,z) {
    for (let i=0;i<180;i++) {
      frames.add(place());
      const [ox,oz]=coords(), dx=x-ox, dz=z-oz;
      if (Math.max(Math.abs(dx),Math.abs(dz))<.282) return;
      const moves=[[Math.abs(dx),dx>0?"right":"left"],[Math.abs(dz),dz>0?"back":"forward"]];
      for (const [amount,dir] of moves.sort((a,b)=>b[0]-a[0])) {
        if (amount<.26) continue;
        buttons[dir].click();
        const [nx,nz]=coords();
        if (ox!==nx || oz!==nz) break;
      }
      const [nx,nz]=coords();
      if(ox===nx && oz===nz && await waitForWalkMap())continue;
      if (ox===nx && oz===nz)
        throw Error("步行中断 "+JSON.stringify({from:[ox,oz],to:[x,z]}));
    }
    throw Error("步行未到达 "+JSON.stringify({position:coords(),target:[x,z],walk:[p.x,p.z],place:place()}));
  }
  await go(3.64,p.z);await go(3.64,-55);await go(11.4,-55.2);
  // The gate-side walking surface is usable while the lake and bridge are still streaming.
  const endOfLoad=performance.now()+60000;
  while(!scene.children.some(o=>o.name==="文思湖折桥桥面")){
    if(performance.now()>endOfLoad || !document.querySelector("#walk-loading-retry").hidden)
      throw Error("已到园路口，文思湖步行路网未就绪");
    await new Promise(resolve=>requestAnimationFrame(resolve));
  }
  function centres(mesh) {
    const a=mesh.geometry.attributes.position,points=[];
    for(let i=0;i<a.count;i+=2) points.push([(a.getX(i)+a.getX(i+1))*.5,(a.getZ(i)+a.getZ(i+1))*.5]);
    return points;
  }
  const follow=async points=>{for(const point of points)await go(...point);};
  const foldBridge=centres(scene.getObjectByName("文思湖折桥桥面"));
  const shore=centres(scene.getObjectByName("文思湖西南岸小径"));
  const [joinX,joinZ]=shore.at(-1);
  const eastGarden=centres(scene.children.filter(o=>o.name==="临湖园路").at(-1));
  await go(...eastGarden.at(-1));await follow(eastGarden.slice().reverse());
  const join=eastGarden.reduce((best,[x,z],i)=>Math.hypot(x-joinX,z-joinZ)<
    Math.hypot(eastGarden[best][0]-joinX,eastGarden[best][1]-joinZ)?i:best,0);
  const gardenExit=eastGarden.slice(join);
  await follow(foldBridge);const far=p.toArray();
  await follow(shore);await follow(gardenExit);
  await follow(gardenExit.slice().reverse());
  await follow(shore.slice().reverse());await follow(foldBridge.slice().reverse());await follow(eastGarden);
  await go(2,-55);await go(2,-76);
  const sidewalk=centres(scene.children.filter(o=>o.name==="大学路彩色人行道").at(-1));
  const yard=centres(scene.getObjectByName("两栋科学楼之间的院路"));
  const pavement=sidewalk.filter((v,i)=>v[1]<-75 && v[1]>-172 && i%2===0);
  const beforeTurn=pavement.filter(v=>v[1]>yard[0][1]);
  await follow(beforeTurn);await follow(yard.filter((_,i)=>i%3===0));await go(...yard.at(-1));
  const court=[[750.6,351.2],[742,352.4],[731,353.5],[718.6,354.9]].map(point=>CampusNorthApproach.local(...point));
  await follow(court);const atCourt=p.toArray();
  await follow([...court.slice(0,-1).reverse(),yard.at(-1)]);
  await follow(yard.filter((_,i)=>i%3===0).reverse());
  await follow(pavement.filter(v=>v[1]<=yard[0][1]));
  const gate=CAMPUS.buildings.find(b=>b.id==="north-gate"),a=Math.PI-THREE.MathUtils.degToRad(gate.angle);
  const bridge=[];
  for(let u=777;u<=808;u++) bridge.push([Math.cos(a)*(u-gate.x)-Math.sin(a)*(432.6-gate.y),
    Math.sin(a)*(u-gate.x)+Math.cos(a)*(432.6-gate.y)-CampusNorthApproach.stoneOffset]);
  await follow(bridge);const across=p.toArray();
  const lower=centres(scene.getObjectByName("体育段溪东贴水步道")).filter((_,i)=>i%5===0);
  await go(...CampusNorthApproach.local(803.7,432.6));await follow(lower);
  const quayEntered=!north();await follow(lower.slice().reverse());
  await go(...CampusNorthApproach.local(803.7,432.6));await follow(bridge.reverse());
  const southern=sidewalk.filter((v,i)=>v[1]<=-171 && v[1]>-294 && i%2===0);
  await follow(southern);
  const westHead=Array.from({length:46},(_,i)=>CampusNorthApproach.local(756+i,557));
  await follow(westHead);const entered=!north() && p.x> -68 && place()==="求索广场";
  const plazaWalk=points=>follow(points.map(([x,z])=>CampusNorthApproach.connection.fromSquare(x,z)));
  const rise=[[-64.66,0],[-64.42,2.54],[-62,2.54],[-56,2.54],[-51,2.54],[-47,4.6],[-43,5.0],[-36,5.0],[-32,3.4],
    [-29,2.85],[-26,2.85],[-24,2.85],[-22,2.85],[-20,2.85],[-18,2.85],[-16,2.85],[-15.2,2.85]];
  await plazaWalk(rise);
  const doorway=!north() && p.x> -15.6 && place()==="图书馆正门";
  const quayX=CampusWalkLandscape.quayPath(43.4), upperX=CampusWalkLandscape.upperPath(43.4);
  const [bedX,bedZ,bedWidth,bedDepth]=CampusPlazaPaving.stairBeds.find(([,z])=>z>0);
  const eastOfBed=bedX+bedWidth*.5+.62,southOfBed=bedZ+bedDepth*.5+.55;
  const south=[[-18.1,3.15],[-21.6,3.15],[-24.9,3.2],[-26.7,5.6],[eastOfBed,bedZ],[eastOfBed,southOfBed],[-31.65,11.1],
    [-32.38,16.45],[-32.4,22.15],[-31.48,25.65],[-28.35,28.75],[-24.45,30.43],[-20.85,30.76],
    [-18.65,31.67],[-17.9,33.05],[-17.9,36.4],[-17.95,39.75],[-18.85,41.95],[-20.8,43.25],[-26,43.4],
    [-41.5,43.4],[-56,43.4],[-64.9,43.4],[-70,43.4],[upperX,43.4],[(upperX+quayX)/2,43.4],
    [quayX+.24,43.4],[CampusWalkLandscape.quayPath(47.7),47.7]];
  await plazaWalk(south);
  const southQuay=!north() && Math.abs(p.x-CampusWalkLandscape.quayPath(p.z))<.48 && place()==="求索溪东岸石阶";
  const bankRun=[51,54.4,58.7,62.5,66,69.3,73,76.8,80.2,84.5,87.3,91.7].map(z=>[CampusWalkLandscape.quayPath(z),z]);
  await plazaWalk(bankRun);
  const southWingPassed=!north() && place()==="南翼以南 · 溪岸转弯" && p.z>91;
  const b=CampusWalkLandscape.jiuzhang,reach=[95.4,99,103,106.7,110.8,115.2,119,123,126.7,b.stairsZ]
    .map(z=>[CampusWalkLandscape.quayPath(z),z]);
  const flight=[[b.east.first+.36,b.stairsZ],[b.east.last+1.08,b.stairsZ],[b.east.last+1.08,b.walkZ]];
  await plazaWalk(reach);await plazaWalk(flight);
  const climbed=place()==="九章桥 · 东岸上岸路口" && Math.abs(p.z-b.walkZ)<.37;
  const street=b.street;
  const sidewalkRun=(a,z)=>Array.from({length:Math.ceil((z-a)/1.2)+1},(_,i)=>{
    const station=Math.min(z,a+i*1.2);return [street.pathX(station),station];
  });
  const avenue=[[b.west.last-1.45,b.walkZ],[b.west.last-1.45,b.face-.32],[b.west.last-1.45,b.walkZ],
    [street.crossX,b.walkZ],[street.crossX,b.back+.36],...sidewalkRun(b.back+.8,164.5),
    [-121.7,165.2],[street.pathX(165.3),165.3],...sidewalkRun(165.3,187.05)];
  // The north-gate camera is oblique to this street. Follow each curb and each
  // leg of the crosswalk in short strides, including the turn on the return trip.
  function strides(start,points){
    const trace=[];let previous=start;
    for(const point of points){
      const steps=Math.ceil(Math.hypot(point[0]-previous[0],point[1]-previous[1])/.82);
      for(let i=1;i<=steps;i++)trace.push([THREE.MathUtils.lerp(previous[0],point[0],i/steps),
        THREE.MathUtils.lerp(previous[1],point[1],i/steps)]);
      previous=point;
    }
    return trace;
  }
  const trace=strides(flight.at(-1),avenue);
  await plazaWalk(trace);
  const science=place()==="理科楼 · 圆弧立面" && p.z>183;
  const c=CampusScienceCourt;
  const approach=strides(avenue.at(-1),[[-120,186.8],[-120,165.1],c.world(1.35,-2),c.world(-1,2.3),c.world(-2.5,8.3)]);
  await plazaWalk(approach);
  const ring=[[-4.10,12.40],[-4.10,30.65],[-2.9,33.8],[2.9,34.1],[6.14,31.40],[6.33,16.92],[4.63,10.04],[-2.5,8.3]];
  await plazaWalk(strides(approach.at(-1),ring.map(([u,d])=>c.world(u,d))));
  if(place()!=="理科楼 · 内院")throw Error("内院绿地绕行未完成");
  await plazaWalk(approach.slice().reverse());
  const yf=CampusYifuBuilding;
  const artPath=strides(avenue.at(-1),[...sidewalkRun(188.3,222.6),[-127,222.6],[-135.2,222.7],
    [-136.55,224.7],[-137.45,229.2],[-139.38,234.2],[-142.27,238.40],[-142.61,241.62],
    [yf.front(241.62)-1.35,241.62],[yf.front(248.38)-1.35,248.38],[-142.10,248.38],
    [-142.06,254.65],[-139.46,257.6],[-136.59,259.95],[-135.15,262.61],
    [-135.15,yf.stepZ],[yf.stepFace-.34,yf.stepZ]]);
  await plazaWalk(artPath);
  // The campus-grid strides meet the arcing treads obliquely. Finish on
  // the landing at the camera's actual z after the last discrete stride.
  if(yf.stairHeight(p.x,p.z)<.12+yf.steps*yf.rise-.01)
    await plazaWalk([[yf.stepFaceAt(p.z)-.39,p.z]]);
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  if(place()!=="橘颂音乐厅 · 外阶" || Math.abs(p.y-1.66/1.86-(.12+yf.steps*yf.rise))>.018)
    throw Error("逸夫楼音乐厅上阶未完成 "+JSON.stringify(p.toArray()));
  const j=street.junction,atLip=(u,s)=>j.world(u,j.lip(u,s)+s*.78);
  const newWalk=strides([p.x,p.z],[[yf.stepFace+4.3,yf.stepZ],[yf.stepFace+4.7,269.5],
    [-134.27,272.4],j.world(-7.43,272.5),j.world(-7.43,277.1),j.world(-7.43,j.mainCross),
    j.world(7.2,j.mainCross),atLip(7.2,1),atLip(8.6,1),atLip(j.sideCross,1),
    atLip(j.sideCross,-1),atLip(13.1,-1)]);
  await plazaWalk(newWalk);
  if(place()!=="大学路 · 沿溪支路街角")throw Error("音乐厅南侧过街未完成 "+JSON.stringify(p.toArray()));
  const bankPath=strides([p.x,p.z],Array.from({length:98},(_,i)=>j.lanePoint(13.8+i*1.48)));
  await plazaWalk(bankPath);
  if(place()!=="求索溪南岸 · 云深路溪弯" || Math.hypot(p.x-bankPath.at(-1)[0],p.z-bankPath.at(-1)[1])>.43)
    throw Error("沿溪南岸未走到云深路弯道 "+JSON.stringify(p.toArray()));
  const bio=CampusBioForecourt,u=bio.crossing.u,bioEdge=j.lanePoint(u,1,.995);
  const entryPath=strides([p.x,p.z],[j.lanePoint(u,-1,.53),j.world(u,j.lip(u,-1)+.36),
    j.world(u,j.lip(u,1)-.36),j.lanePoint(u,1,.63),bioEdge,[bioEdge[0]+2.83,bioEdge[1]-.16],
    [52.0,249.91],[58.15,247.55],[65.1,243.99],[72.72,240.1],[76.2,238.6],[80.3,239.71],
    [83.54,bio.door.z],[86.38,bio.door.z]]);
  await plazaWalk(entryPath);
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  if(place()!=="生材楼 · 玻璃入口" || p.x<bio.stair.x+bio.stair.run*2 ||
      Math.abs(p.y-1.66/1.86-CampusWalkLandscape.walkHeight(p.x,p.z))>.017)
    throw Error("生材楼入口踏步未完成 "+JSON.stringify(p.toArray()));
  await plazaWalk(entryPath.slice().reverse());
  await plazaWalk(bankPath.slice().reverse());
  await plazaWalk(newWalk.slice().reverse());
  await plazaWalk(artPath.slice().reverse());
  await plazaWalk(trace.slice().reverse());await plazaWalk(flight.slice().reverse());await plazaWalk(reach.slice().reverse());
  await plazaWalk(bankRun.slice().reverse());
  await plazaWalk(south.slice().reverse());await plazaWalk([[-15.2,2.85]]);
  const backAtDoors=place()==="图书馆正门" && p.x> -15.6;
  await plazaWalk([[-15.2,0],[-15.2,-2.85],...rise.slice(0,-1).reverse().map(([x,z])=>[x,-z]),[-66,0]]);
  await follow(westHead.slice().reverse());const returned=north();
  await follow(southern.slice().reverse());
  await follow(pavement.slice().reverse());await go(2,-76);await go(2,-55);
  // Space waypoints farther apart than a button tap when steering down the
  // diagonal path from the terrace, where its paved edge follows the water.
  const returnGarden=eastGarden.filter((_,i,rows)=>i%4===0 || i===rows.length-1);
  await go(...returnGarden.at(-1));await follow(returnGarden.slice().reverse());
  await follow(returnGarden);await go(4,-55);await go(4,-30);
  return {places:[...frames],end:place(),far,atCourt,across,entered,doorway,southQuay,southWingPassed,climbed,science,backAtDoors,returned,quayEntered};
}
"""


class StaticFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


WALK_SOUTH_APPROACH = """
async () => {
  const app=CampusSouthApproach,land=CampusWalkLandscape,{camera}=walkFrame,p=camera.position;
  const place=()=>document.getElementById("walk-place").textContent;
  const buttons=Object.fromEntries([...document.querySelectorAll("[data-walk-move]")].map(b=>[b.dataset.walkMove,b]));
  const direction=camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
  const visited=new Set();
  async function go(x,z){
    for(let i=0;i<140;i++){
      visited.add(place());
      const a=p.x,b=p.z,dx=x-a,dz=z-b;
      const forward=direction.x*dx+direction.z*dz,side=-direction.z*dx+direction.x*dz;
      if(Math.max(Math.abs(forward),Math.abs(side))<.285)return;
      const moves=[[Math.abs(forward),forward>0?"forward":"back"],[Math.abs(side),side>0?"right":"left"]];
      for(const [size,key] of moves.sort((a,b)=>b[0]-a[0])){
        if(size<.249)continue;
        buttons[key].click();
        if(a!==p.x || b!==p.z)break;
      }
      if(a===p.x && b===p.z && await waitForWalkMap())continue;
      if(a===p.x && b===p.z)
        throw Error("南门沿线步行中断 "+JSON.stringify({from:[a,b],to:[x,z],place:place()}));
    }
    throw Error("南门沿线未到达 "+JSON.stringify([p.x,p.z,x,z]));
  }
  async function follow(points){
    for(const [x,z] of points){
      const a=p.x,b=p.z,n=Math.max(1,Math.ceil(Math.hypot(x-a,z-b)/.86));
      for(let i=1;i<=n;i++)await go(THREE.MathUtils.lerp(a,x,i/n),THREE.MathUtils.lerp(b,z,i/n));
    }
  }
  const doorway=[86.34,239.85];
  await follow([doorway]);
  const front=[[84.15,239.92],[82.2,240.15],[82.18,247.5],[82.05,254.09],[81.38,258.64],
    [78.05,262.31],[68.9,263.05],[60.8,265.9],[53.4,270.8],[53.2,273.38],app.beside(app.link.row(3),.62)];
  const lane=(path,width,distance)=>{const row=path.row(distance);return app.beside(row,width(row)+.98);};
  const side=Array.from({length:Math.floor((app.link.length-18)/1.85)+1},
    (_,i)=>lane(app.link,app.widthLink,4+i*1.85));
  const turn=Array.from({length:8},(_,i)=>lane(app.link,app.widthLink,app.link.length-14+i*1.1));
  const atTurn=app.main.nearest(...turn.at(-1));
  const gateStart=app.gatePoint(7.96,-17),atGate=app.main.nearest(...gateStart);
  const avenue=Array.from({length:Math.floor((atGate.s-4-atTurn.s)/1.8)+1},
    (_,i)=>lane(app.main,app.widthMain,atTurn.s+2+i*1.8));
  const entry=[gateStart,...[-7.8,.9,5.1,12.2].map(s=>app.gatePoint(7.96,s))];
  const paths=[front,side,turn,avenue,entry];
  for(const path of paths)await follow(path);
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
  const reached=app.gateLocal(p.x,p.z);
  if(place()!=="三峡大学 · 南门外回望" || reached[1]<11.6 ||
    Math.abs(p.y-1.66/1.86-land.walkHeight(p.x,p.z))>.025)throw Error("未从人行通道走到南门外 "+JSON.stringify(reached));
  const {sidewalk,crossing,stops}=CampusXilingJunction;
  const outside=app.stops["south-gate-outside"];
  const exterior=[[outside.x,outside.z],[outside.x-.30,outside.z+1.11]];
  const north=stops["xiling-second-road"],south=stops["xiling-south-walk"];
  for(let s=.95;s<sidewalk.nearest(north.x,north.z).s;s+=1.4){
    const row=sidewalk.row(s);
    exterior.push([row.x,row.z]);
  }
  exterior.push([north.x,north.z]);
  await follow(exterior);
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
  if(place()!=="西陵二路 · 北侧人行道" || Math.abs(p.y-1.66/1.86-land.walkHeight(p.x,p.z))>.025)
    throw Error("未走到西陵二路北侧人行道 "+JSON.stringify(p.toArray()));
  const pathUnderBridge=[[north.x,north.z]];
  for(let v=crossing.northLip;v<crossing.southLip+1;v+=1.25)pathUnderBridge.push(crossing.point(0,v));
  pathUnderBridge.push(crossing.point(0,crossing.southLip+1.58),[south.x,south.z]);
  await follow(pathUnderBridge);
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
  if(place()!=="西陵二路 · 南侧人行道" || Math.abs(p.y-1.66/1.86-land.walkHeight(p.x,p.z))>.025)
    throw Error("未走过高架桥下到西陵二路南侧 "+JSON.stringify(p.toArray()));
  await follow(pathUnderBridge.slice().reverse());
  await follow(exterior.slice().reverse());
  for(const path of paths.slice().reverse())await follow(path.slice().reverse());
  await follow([doorway]);
  return {visited:[...visited],returned:place()==="生材楼 · 玻璃入口" && p.x>85.7};
}
"""


CHECK_HYDRO_DETAILS = """
() => {
  const {scene}=walkFrame, north=CampusNorthApproach;
  const group=scene.getObjectByName("水电楼与水电基石广场");
  const rooms=group.getObjectByName("水电楼一楼门厅与首段走廊");
  const stairs=group.getObjectByName("水电楼楼梯间与二楼首段走廊");
  const [u,v]=CAMPUS.hydroCourt;
  const ray=new THREE.Raycaster(), down=new THREE.Vector3(0,-1,0);
  scene.updateMatrixWorld(true);
  const cores=group.children.filter(mesh=>mesh.name.startsWith("水电基石岩芯 "));
  const size=mesh=>new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3()).y;
  if(cores.length!==4 || cores.slice(0,3).some(mesh=>size(mesh)<.60 || size(mesh)>.79) ||
    size(cores[3])<.34 || size(cores[3])>size(cores[1])*.69)
    throw Error("四块岩芯及三高一低的比例");
  const shortCore=cores[3].geometry;
  shortCore.computeBoundingBox();
  const {normal,position}=shortCore.attributes,index=shortCore.index;
  let endArea=0;
  for(let i=0;i<index.count;i+=3) {
    const ids=[index.getX(i),index.getX(i+1),index.getX(i+2)];
    if(!ids.every(j=>normal.getZ(j)<-.99 && Math.abs(position.getZ(j)-shortCore.boundingBox.min.z)<.001))continue;
    const [a,b,c]=ids.map(j=>new THREE.Vector2(position.getX(j),position.getY(j)));
    endArea+=Math.abs(b.sub(a).cross(c.sub(a)))/2;
  }
  if(endArea<.10 ||
    Math.abs(shortCore.boundingBox.min.y)>.002)throw Error("横放岩芯缺少朝外断面或未贴住展座");
  const piers=group.getObjectByName("水电楼正面中央窗间短柱");
  if(!piers?.isInstancedMesh || piers.count<3)throw Error("水电楼正面中央窗间柱缺失");
  const matrix=new THREE.Matrix4(),byFloor=new Map();
  for(let i=0;i<piers.count;i++) {
    piers.getMatrixAt(i,matrix);
    const y=matrix.elements[13].toFixed(3);
    byFloor.set(y,(byFloor.get(y)||0)+1);
  }
  if(byFloor.size!==10 || [...byFloor.values()].some(n=>n!==3))throw Error("门楣后的十排四联窗缺失");
  const sign=group.getObjectByName("水电楼门楣红字");
  if(sign.children.map(letter=>letter.name).join("")!=="水电楼")throw Error("水电楼门楣立体字");
  const middle=sign.getObjectByName("电").getWorldPosition(new THREE.Vector3());
  if(Math.abs(north.plan(middle.x,middle.z)[0]-u)>.15)throw Error("正门中轴与广场岩芯中心错位");
  const buildingPoint=([offset,row])=>[u+offset,row];
  const terrain=scene.getObjectByName("北门园地与临水草坡");
  const border=group.getObjectByName("水电楼外围院路与水科学楼");
  if(!border?.getObjectByName("水科学楼灰蓝玻璃"))throw Error("广场北面的水科学楼缺失");
  const outdoor=(plan,mesh)=>{
    const [x,z]=north.local(...plan);
    ray.set(new THREE.Vector3(x,50,z),down);
    return ray.intersectObject(mesh)[0]?.point.y;
  };
  const cap=group.getObjectByName("水电基石抛光石压顶");
  const lowerCap=outdoor([u+.72,v-1.41],cap),upperCap=outdoor([u-.72,v-1.41],cap);
  if(![lowerCap,upperCap].every(Number.isFinite) || Math.abs(upperCap-lowerCap-.131)>.004)
    throw Error("基座正面的两段压顶应有高低差");
  for(const core of cores) {
    const {x,y,z}=core.position,top=outdoor(north.plan(x,z),cap);
    if(!Number.isFinite(top) || Math.abs(y-top)>.007)throw Error(core.name+"未落在独立石座上");
  }
  // A standing view can see past both sides of the old local ground patch.
  for(const center of [[655,337.4],[657.62,352.5]])for(const distance of [24,67,130])
    for(let i=0;i<24;i++) {
      const turn=i*Math.PI/12,point=[center[0]+Math.cos(turn)*distance,center[1]+Math.sin(turn)*distance];
      if(!Number.isFinite(outdoor(point,terrain)))throw Error("广场周围地形断面 "+point);
    }
  for(const [point,name] of [
    [[656.2,338],"水电基石广场北侧车行口"],[[643.4,332.85],"云林路南侧西人行道"],
    [[669.9,332.85],"云林路南侧东人行道"],[[668.53,325.1],"云林路北侧东人行道"],
    [[647.2,329],"大学路第一处横向路口"],[[668.53,329],"大学路第一处横向路口"],
    [[675.5,318.8],"水科学楼前铺面"],[[669.5,312.4],"水科学楼前铺面"],
    [[647.0,321.8],"云林路西斑马线北侧接带"],
    [[655.4,346.4],"水电基石广场车道分流处"],[[648.5,355.2],"水电基石广场西侧车道及停车带"],
    [[666.4,355.2],"水电基石广场东侧车道及停车带"],[[652.9,349.2],"水电基石广场西侧车道及停车带"],
    [[662.9,349.2],"水电基石广场东侧车道及停车带"],[[657.6,349.3],"水电基石广场圆角石铺地"],
    [[651.7,352.1],"水电基石广场圆角石铺地"],[[666.5,361.1],"水电楼前横阶踏面"],
    [[668.7,361.71],"水电楼前横阶上平台"],[[669.4,361.71],"水电楼前连续人行道"],
    [[647.14,363.1],"水电楼前车道西段"],[[647.23,363.1],"水电楼前车道"],
    [[665.5,359.5],"水电基石广场东侧车道及停车带"],
  ]) {
    const top=outdoor(point,scene.getObjectByName(name)),land=outdoor(point,terrain);
    const local=north.local(...point),walk=north.walkHeight(...local);
    if(!Number.isFinite(top) || land>top+.006 || Math.abs(top-walk)>.025 || !north.canWalk(...local))
      throw Error(JSON.stringify({surface:name,point,top,walk,land}));
  }
  const bay=[667.8,358.82];
  const paintLift=outdoor(bay,border.getObjectByName("基石广场停车带可辨白线"))-
    outdoor(bay,border.getObjectByName("水电基石广场东侧车道及停车带"));
  if(!Number.isFinite(paintLift) || paintLift<.002 || paintLift>.019)throw Error("车位白线与铺面高差 "+paintLift);
  if(north.canWalk(...north.local(655,329)))throw Error("广场车行口中央出现行人过街通道");
  const road=scene.getObjectByName("大学路第一处横向路口");
  for(const [name,center] of [["云林路西斑马线",647.2],["云林路东斑马线",668.53]]) {
    const bars=border.getObjectByName(name), a=bars?.geometry.attributes.position;
    if(a?.count!==48)throw Error(name+"条带缺失");
    for(let offset=0;offset<a.count;offset+=6) {
      const points=Array.from({length:6},(_,i)=>north.plan(a.getX(offset+i),a.getZ(offset+i)));
      const x=points.map(p=>p[0]),y=points.map(p=>p[1]);
      const width=Math.max(...x)-Math.min(...x),depth=Math.max(...y)-Math.min(...y);
      if(width<2.5 || depth>.38 || Math.abs((Math.max(...x)+Math.min(...x))/2-center)>.03)
        throw Error(name+"条带方向或位置不符");
      const point=[center,(Math.max(...y)+Math.min(...y))/2];
      const lift=outdoor(point,bars)-outdoor(point,road);
      if(!Number.isFinite(lift) || lift<.003 || lift>.022)
        throw Error(name+"条带未贴合路面 "+lift);
    }
    for(let v=324.4;v<=333.52;v+=.12)
      if(!north.canWalk(...north.local(center,v)))throw Error(name+"人行接带断开 "+v);
  }
  function floorAt(plan, pattern, surfaces=group){
    const [x,z]=north.local(...plan);
    ray.set(new THREE.Vector3(x,50,z),down);
    const surface=ray.intersectObjects(surfaces.children.filter(mesh=>pattern.test(mesh.name)))[0]?.point.y;
    if(!Number.isFinite(surface) || Math.abs(surface-north.walkHeight(x,z))>.014)
      throw Error(JSON.stringify({plan,surface,walkHeight:north.walkHeight(x,z)}));
    return surface;
  }
  const treads=[-2.60,-2.38,-2.15,-1.93].map(d=>floorAt([u,v+d],/方台踏面/));
  if(treads.some((height,i)=>i>0 && height-treads[i-1]<.04))throw Error("水电基石方台四级踏面");
  for(const side of [-1,1]) {
    const corner=floorAt([u+side*2.85,v-2.60],/方台踏面/);
    if(Math.abs(corner-treads[0])>.003)throw Error("方台直角处应与正面同级");
  }
  for(const lane of [648.8,u,666.5]) {
    const lowerCourt=floorAt([lane,360.13],/圆角石铺地|侧车道及停车带/,border);
    const flight=Array.from({length:8},(_,i)=>floorAt([lane,360.18+(i+.5)*.15],/横阶踏面/,border));
    const landing=floorAt([lane,361.71],/横阶上平台/,border);
    if(flight.some((h,i)=>i>0 && Math.abs(h-flight[i-1]-.068)>.008) ||
      Math.abs(landing-flight.at(-1))>.012 || landing-lowerCourt<.49)
      throw Error("水电楼前横阶与上平台不连续 " + JSON.stringify({lane,flight,landing}));
  }
  for(const bed of [650.95,663.33]) {
    const point=[bed,360.75];
    if(north.canWalk(...north.local(...point)) || Number.isFinite(outdoor(point,border.getObjectByName("水电楼前横阶踏面"))))
      throw Error("横阶花池被踏面或步行区域穿过 " + point);
  }
  for(let px=668.7;px<=670.5;px+=.07)
    if(!north.canWalk(...north.local(px,361.71)))throw Error("横阶上平台至东侧人行道有断点 " + px);
  for(const point of [[0,363.38],[0,364.27],[0,365.4],[0,367.2],[7.28,366.11]])
    floorAt(buildingPoint(point),/踏步面|檐下平台/);
  const entry=floorAt(buildingPoint([-2.355,367.55]),/檐下平台/);
  for(const point of [[-2.355,368.75],[-5.17,371.74],[-12.9,371.76]]) {
    if(Math.abs(floorAt(buildingPoint(point),/一楼门厅地坪|首段走廊地坪/,rooms)-entry)>.008)
      throw Error("柱廊、门厅与走廊应连续同层 " + point);
  }
  for(const point of [[0,v],[-5.14,365.51],[0,367.56],[-9.2,370.49],[-13.62,371.08],
    [-15.2,370.77],[-16.01,370.74],[-17.12,371.9],[-12.4,367.97],[-6,373.0]])
    if(north.canWalk(...north.local(...buildingPoint(point))))throw Error("展座、石柱、闭合门或室内墙被穿过 " + point);
  for(const point of [[0,v-1.76],[-3.03,v],[0,366.08],[7.28,366.11],[-2.355,367.55],[2.355,367.55],
    [-2.3,371.74],[-10.9,371.74],[-13.62,371.91],[-16.59,370.75],[-15.32,369.83],[-7.29,369.18]])
    if(!north.canWalk(...north.local(...buildingPoint(point))))throw Error("广场、玻璃门洞或室内通道被阻挡 " + point);
  const bottom=floorAt(buildingPoint([-14,371.90]),/楼梯底部平台/,stairs);
  const half=floorAt(buildingPoint([-16.55,370.7]),/半层平台/,stairs);
  const upper=floorAt(buildingPoint([-9.9,369.01]),/二楼首段走廊地坪/,stairs);
  const first=[];
  const second=[];
  for(let i=0;i<9;i++) {
    first.push(floorAt(buildingPoint([-14.38-(i+.5)*.174,371.92]),/下段踏面/,stairs));
    second.push(floorAt(buildingPoint([-15.946+(i+.5)*.174,369.83]),/上段踏面/,stairs));
  }
  const ascent=[bottom,...first,...second];
  if(ascent.some((h,i)=>i && Math.abs(h-ascent[i-1]-1.565/18)>.005) ||
    Math.abs(first.at(-1)-half)>.005 || Math.abs(second.at(-1)-upper)>.005 || Math.abs(bottom-entry)>.005)
    throw Error("两段楼梯、半层平台与二楼地坪应连续 " + JSON.stringify({bottom,half,upper}));
  for(const off of [-2.355,2.355]) {
    const [x,z]=north.local(u+off,367.17),[a,b]=north.local(u+off,369.14);
    ray.set(new THREE.Vector3(x,entry+.88,z),new THREE.Vector3(a-x,0,b-z).normalize());
    ray.far=Math.hypot(a-x,b-z);
    const solid=ray.intersectObject(group,true).find(hit=>!hit.object.material.transparent);
    if(solid)throw Error("门洞视线被模型挡住 " + solid.object.name);
  }
  return {plaza:treads.map(height=>height.toFixed(3)),stairs:[bottom,half,upper].map(height=>height.toFixed(3))};
}
"""

WALK_POPULAR_ROUTE = """
async (route) => {
  const {camera,scene}=walkFrame, p=camera.position, north=CampusNorthApproach;
  const direction=camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
  const buttons=Object.fromEntries([...document.querySelectorAll("[data-walk-move]")].map(b=>[b.dataset.walkMove,b]));
  const visited=new Set();
  const place=()=>document.getElementById("walk-place").textContent;
  const inNorth=()=>!document.getElementById("gate-stations").hidden;
  const position=()=>route==="creek-west-road" && inNorth()?north.connection.squarePos(p.x,p.z):[p.x,p.z];
  async function go(x,z){
    for(let i=0;i<80;i++){
      visited.add(place());
      const [a,b]=position(),dx=x-a,dz=z-b;
      const forward=direction.x*dx+direction.z*dz,side=-direction.z*dx+direction.x*dz;
      if(Math.max(Math.abs(forward),Math.abs(side))<.28)return;
      const moves=[[Math.abs(forward),forward>0?"forward":"back"],[Math.abs(side),side>0?"right":"left"]];
      let resumed=false;
      for(const [size,key] of moves.sort((a,b)=>b[0]-a[0])){
        if(size<.249)continue;
        buttons[key].click();
        const [u,v]=position();
        if(Math.hypot(a-u,b-v)>.04)break;
        if(await waitForWalkMap()){resumed=true;break;}
      }
      if(resumed)continue;
      const [u,v]=position();
      if(a===u && b===v)throw Error(JSON.stringify({route,place:place(),from:[a,b],to:[x,z],plan:north.plan(a,b)}));
    }
    throw Error(JSON.stringify({route,place:place(),from:p.toArray(),to:[x,z]}));
  }
  async function follow(points){
    for(const [x,z] of points){
      const [a,b]=position(),n=Math.max(1,Math.ceil(Math.hypot(x-a,z-b)/.68));
      for(let i=1;i<=n;i++)await go(THREE.MathUtils.lerp(a,x,i/n),THREE.MathUtils.lerp(b,z,i/n));
    }
  }
  const waitForFrame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  function floorAt(group,pattern){
    const ray=new THREE.Raycaster(new THREE.Vector3(p.x,50,p.z),new THREE.Vector3(0,-1,0));
    return ray.intersectObjects(group.children.filter(m=>pattern.test(m.name)))[0]?.point.y;
  }
  if(route==="creek-west-road"){
    await follow([[-111,29],[-108,22],[-106,10],[-107,0],[-150,0]]);
    await waitForFrame();
    if(!inNorth() || !walkFrame.scene.getObjectByName("大学路广场西口"))throw Error("溪西大学路未接通广场西口");
    await follow([[-106.6,0],[-107,23]]);
    const b=CampusWalkLandscape.jiuzhang;
    const road=[42,60,77,91,93,104,114].map(z=>[b.avenueX(z),z]);
    await follow(road);
    await follow([[b.street.pathX(116),116],[b.street.pathX(124),124]]);
    if(inNorth() || place()!=="大学路 · 九章桥路口")throw Error("大学路南向未接通九章桥北侧人行道");
    await follow([...road.slice().reverse(),[-107,23]]);
    if(!inNorth())throw Error("从大学路南侧未走回溪西路段");
  }else if(route==="music-south-pavements"){
    const {junction:j}=CampusWalkLandscape.jiuzhang.street;
    const trace=(offset,from,to)=>Array.from({length:to-from+1},(_,i)=>j.world(offset,from+i));
    const west=[...trace(-7.26,282,354),...trace(-6.62,354,363)];
    const east=[...trace(7.56,282,355),...trace(6.44,356,363)];
    for(const points of [west,east]){
      await follow(points);
      if(place()!=="大学路 · 南段路口")throw Error("音乐厅南侧人行道未接到大学路南段 "+JSON.stringify(position()));
      await follow(points.slice(0,-1).reverse());
      if(points===west)await follow([j.world(-7.26,j.mainCross),j.world(7.56,j.mainCross)]);
    }
  }else if(route==="hydro"){
    const inBuilding=([dx,v])=>north.local(CAMPUS.hydroCourt[0]+dx,v);
    const points=CAMPUS.roads.find(r=>r.id==="hydro-approach").points.map(([u,v])=>north.local(u,v));
    const path=CampusSouthApproach.makeCorridor(points,()=>0,.48);
    await follow([[747,351],[731,353.5],[726,353.7]].map(point=>north.local(...point)));
    for(let s=0;s<path.length;s+=1.08){const q=path.row(s);await follow([[q.x,q.z]]);}
    await follow([north.local(666.3,361.71),inBuilding([0,361.71]),inBuilding([0,359.4])]);
    const belowFrontage=north.walkHeight(p.x,p.z);
    await follow([inBuilding([0,361.71])]);
    await waitForFrame();
    if(p.y-1.66/1.86-belowFrontage<.46)throw Error("未从广场走上楼前横阶 " + p.toArray());
    await follow([inBuilding([0,363.2]),inBuilding([0,366.95])]);
    await waitForFrame();
    const top=floorAt(scene.getObjectByName("水电楼与水电基石广场"),/踏步面|檐下平台/);
    if(!(Math.abs(top-p.y+1.66/1.86)<.025))throw Error("水电楼踏步实测高度 "+JSON.stringify({p,top}));
    if(place()!=="水电楼 · 檐下柱廊")throw Error(place());
    await follow([[-2.35,366.71],[-2.35,368.82],[-2.35,371.74],[-5.22,371.74],[-12.84,371.74]].map(inBuilding));
    await waitForFrame();
    const rooms=scene.getObjectByName("水电楼一楼门厅与首段走廊");
    const inside=floorAt(rooms,/首段走廊地坪/);
    if(place()!=="水电楼 · 一楼首段走廊" || !(Math.abs(inside-p.y+1.66/1.86)<.025))
      throw Error("从广场步行进楼后未抵达首段走廊 " + JSON.stringify({p,inside,place:place()}));
    const ascent=[[-14.09,371.9],[-15.17,371.92],[-16.63,371.89],[-16.63,370.80],
      [-16.63,369.82],[-15.12,369.83],[-13.14,369.79],[-7.27,369.08]].map(inBuilding);
    await follow(ascent);
    await waitForFrame();
    const stairs=scene.getObjectByName("水电楼楼梯间与二楼首段走廊");
    const upstairs=floorAt(stairs,/二楼首段走廊地坪/);
    if(place()!=="水电楼 · 二楼首段走廊" || !(Math.abs(upstairs-p.y+1.66/1.86)<.025) ||
      !(Math.abs(upstairs-inside-1.565)<.015))
      throw Error("步行上楼后未抵达二楼走廊 " + JSON.stringify({p,upstairs,inside,place:place()}));
    await follow(ascent.slice(0,-1).reverse());
    await follow([inBuilding([-12.84,371.74])]);
    await waitForFrame();
    if(place()!=="水电楼 · 一楼首段走廊" || Math.abs(p.y-1.66/1.86-inside)>.025)
      throw Error("下楼后未回到一楼地坪 " + JSON.stringify({p,inside,place:place()}));
    await follow([[-2.35,371.74],[-2.35,366.71],[0,363],[0,359.8]].map(inBuilding));
    await follow([[653.8,358.4],[653.8,354.9],[655.15,352.3],[657.16,351.05],[654,346.4],[654,335.7]]
      .map(point=>north.local(...point)));
    const approach=[[653.4,333.15],[654.5,332.86]];
    await follow(approach.map(point=>north.local(...point)));
    for(const u of [647.2,668.53]) {
      const crossing=[[u,332.85],[u,329],[u,325.0],[u,322.9]];
      await follow(crossing.map(point=>north.local(...point)));
      await waitForFrame();
      const frontage=scene.getObjectByName("水电楼外围院路与水科学楼");
      const paving=floorAt(frontage,/西斑马线北侧接带|水科学楼前铺面/);
      if(north.plan(p.x,p.z)[1]>323.25 || !(Math.abs(paving-p.y+1.66/1.86)<.025))
        throw Error("云林路斑马线未接到对侧铺面 "+u);
      await follow(crossing.slice(0,-1).reverse().map(point=>north.local(...point)));
    }
    await follow([[655,332.85],[655,335.7]].map(point=>north.local(...point)));
  }else if(route==="science-west-link"){
    const route=[[747,351],[731,353.5],[719,354],[714,356.8],[710.04,357.85],[710.45,363.15],
      [708.7,363.4],[704,363.4],[696.3,363.4]];
    await follow(route.map(point=>north.local(...point)));
    await waitForFrame();
    if(north.plan(p.x,p.z)[0]>697)throw Error("科学楼侧车道未接到水电楼前");
    await follow([...route.slice(0,-1).reverse(),[756.2,349.1]].map(point=>north.local(...point)));
  }else if(route==="yunlin-corners"){
    const j=CampusNorthApproachGround.yunlin;
    const a=j.mainEnd+.37,b=j.crossHalf+1.26;
    const path=[...j.corner(1,-1,1.26),j.point(a,-b),j.point(a,b),...j.corner(1,1,1.26).reverse()];
    await follow(path);
    await waitForFrame();
    if(p.z<path.at(-1)[1]-.44)throw Error("云林路口转角未接到路北人行道");
    await follow(path.slice(0,-1).reverse());
  }else if(route==="stadium-north"){
    const field=CAMPUS.fields.find(f=>f.name==="中心体育场"), stand=CampusStadiumStand;
    const {north:section}=stand.layout,{u}=section.aisles[1], at=(a,b)=>north.local(field.x+a,field.y+b);
    const upper=at(u,section.back-.70),
      apron=at(u,section.front+1.14),
      stone=stand.northRows[section.seatRow].steps.at(-1),mid=(stone.front+stone.back)/2;
    const campusApproach=[[773,432.6],[763.4,432.6],[762.97,436.44],[758.9,437.11],[753,437.51],
      [746.4,437.51],[742.85,437.53]].map(q=>north.local(...q));
    await follow([...campusApproach,upper,apron]);
    visited.add(place());
    await waitForFrame();
    const standGroup=scene.getObjectByName("中心体育场看台");
    const top=standGroup.position.y+section.top, eye=1.66/1.86;
    if(place()!=="中心体育场 · 北看台阶下" || Math.abs(p.y-eye-standGroup.position.y-.022)>.032)
      throw Error("中心体育场北看台未走到阶脚 "+JSON.stringify({p,top,place:place()}));
    await follow([at(u,mid),at(u+2.80,mid)]);
    await waitForFrame();
    const [px,py]=north.plan(p.x,p.z);
    if(place()!=="中心体育场 · 北看台观众席" || px<field.x+u+1.35 ||
       Math.abs(p.y-eye-standGroup.position.y-stone.y)>.033)
      throw Error("北看台座席过道未走通 "+JSON.stringify({px,py,p,place:place()}));
    await follow([at(u,mid),upper]);
    await waitForFrame();
    if(Math.abs(top-p.y+eye)>.034)throw Error("中央石阶未接到上沿 "+JSON.stringify({top,p}));
    await follow(campusApproach.slice().reverse());
    await follow([north.local(776.7,429.1)]);
    await waitForFrame();
    if(place()!=="综合训练馆北路口")throw Error("北看台返程未接回训练馆北路口 "+place());
  }else if(route==="gym"){
    const site=CAMPUS.buildings.find(b=>b.id==="gymnasium");
    const {front}=CampusGymInterior.layout(site), lip=site.x-front, center=site.y;
    const approach=north.connection.paths.find(q=>q.name==="大学生体育馆前庭步道").p;
    const start=[p.x,p.z];
    const entrance=[[lip-4.32,center],[lip-2.12,center],[lip+.95,center],[lip+4.35,center],[site.x-2.01,center]]
      .map(([x,z])=>north.local(x,z));
    await follow([approach[0],approach[Math.floor(approach.length/2)],approach.at(-1),...entrance]);
    await waitForFrame();
    const hall=scene.getObjectByName("大学生体育馆"),eye=1.66/1.86;
    const blue=hall.children.find(mesh=>mesh.material?.name==="主馆蓝色木纹运动地坪");
    const ray=new THREE.Raycaster(new THREE.Vector3(p.x,p.y+.13,p.z),new THREE.Vector3(0,-1,0));
    const drawn=ray.intersectObject(blue)[0]?.point.y;
    if(place()!=="大学生体育馆 · 主馆场地" || !(Math.abs(drawn-p.y+eye)<.022)
        || north.canWalk(...north.local(lip+.035,center+1.15)) || north.canWalk(...north.local(site.x,center+10.71)))
      throw Error("主馆门扇、看台边界或地坪异常 "+JSON.stringify({p,drawn,place:place()}));
    const top=north.walkHeight(...north.local(lip-.35,center)),foot=north.walkHeight(...north.local(lip-1.91,center));
    if(Math.abs(top-foot-.312)>.027 || Math.abs(top-drawn)>.018)
      throw Error("馆前四级台阶未接上馆内地坪 "+JSON.stringify({top,foot,drawn}));
    const from=north.local(lip-.18,center),to=north.local(lip+3.03,center);
    ray.set(new THREE.Vector3(from[0],top+eye,from[1]),new THREE.Vector3(to[0]-from[0],0,to[1]-from[1]).normalize());
    ray.far=Math.hypot(to[0]-from[0],to[1]-from[1]);
    const blockage=ray.intersectObject(hall,true).find(h=>!h.object.material?.transparent);
    if(blockage)throw Error("馆门和通道被模型挡住 "+(blockage.object.material?.name||blockage.object.name));
    await follow([...entrance.slice(0,-1).reverse(),approach.at(-1),approach[0],start]);
    await waitForFrame();
    if(place()!=="大学生体育馆溪侧")throw Error("主馆返程未回到溪侧 "+place());
  }else if(route==="qinyuan"){
    const {life,link,beside,widthLink}=CampusSouthApproach,site=scene.getObjectByName("沁苑学生生活区");
    const library=CAMPUS.buildings.find(b=>b.id==="library"),plan=([x,z])=>[x-library.x,z-library.y];
    const [meal,sport]=life.crossingStations;
    const along=(s,side=1)=>{const q=link.row(s);return beside(q,side*(widthLink(q)+1.12));};
    const lane=(s0,s1)=>Array.from({length:Math.ceil((s1-s0)/1.65)},(_,i)=>along(Math.min(s0+i*1.65,s1)));
    const rows=path=>path.samples.filter((q,i)=>i%4===0||i===path.samples.length-1).map(q=>[q.x,q.z]);
    const cross=(s,to)=>[4.0,2.1,0,-2.1,-4.0].map(d=>beside(link.row(s),-to*d));
    const [food,rooms,entrance]=life.paths.map(entry=>rows(entry.path));
    await follow([...lane(7.6,meal),along(meal),...cross(meal,-1),...food,...[[885,864.6],[876.6,868.5],[876.6,874.9]].map(plan)]);
    await waitForFrame();
    const canteen=floorAt(site,/沁苑食堂北侧前场铺地/);
    if(place()!==life.stops["qinyuan-canteen"].place || !(Math.abs(canteen-p.y+1.66/1.86)<.026))
      throw Error("沁苑路口到食堂前场未走通 "+JSON.stringify({p,canteen,place:place()}));
    await follow([...[[876.6,868.5],[885,864.6]].map(plan),...food.slice().reverse(),...cross(meal,1),...rooms,
      plan([928.9,876.8])]);
    await waitForFrame();
    const porch=floorAt(site,/沁苑公寓门前平台/);
    if(place()!==life.stops["qinyuan-dorm"].place || !(Math.abs(porch-p.y+1.66/1.86)<.027))
      throw Error("从食堂回到沁苑公寓的院路未走通 "+JSON.stringify({p,porch,place:place()}));
    await follow([...rooms.slice().reverse(),...lane(meal,sport),along(sport),...cross(sport,-1),...entrance]);
    const field=CAMPUS.fields.find(f=>f.name==="沁苑运动场"),[x,z]=plan([field.x,field.y]);
    const r=22.8,straight=22,lap=[];
    for(const side of [-1,1])for(let i=0;i<=20;i++){
      const theta=i/20*Math.PI+(side>0?Math.PI:0);
      lap.push([x+r*Math.cos(theta),z+side*straight-r*Math.sin(theta)]);
    }
    await follow([plan([837.15,936.3]),...lap,plan([837.15,936.3])]);
    await waitForFrame();
    const track=floorAt(site,/沁苑运动场红色环道/);
    if(place()!==life.stops["qinyuan-running-track"].place || !(Math.abs(track-p.y+1.66/1.86)<.028))
      throw Error("沁苑运动场未走完整圈 "+JSON.stringify({p,track,place:place()}));
    await follow([entrance.at(-1),...entrance.slice().reverse(),...cross(sport,1)]);
  }else if(route==="xinyuan"){
    const land=CampusWalkLandscape,site=scene.getObjectByName("欣苑学生公寓与院路");
    const library=CAMPUS.buildings.find(b=>b.id==="library"),plan=([u,v])=>[u-library.x,v-library.y];
    if(land.canWalk(...plan([636.8,698.4])) || land.canWalk(...plan([622.1,654.9])))
      throw Error("欣苑花池或楼体挡不住行走");
    const start=[p.x,p.z],west=[
      [640.7,698.55],[640.7,694.56],[634.99,694.56],[634.99,698.25],
      [628.86,698.34],[627.7,681.7],[627.8,658.14],[628.45,645.97]
    ].map(plan);
    await follow(west);
    await waitForFrame();
    if(place()!=="欣苑 · 8 号楼外侧" || !(Math.abs(floorAt(site,/公寓外侧院路/)-p.y+1.66/1.86)<.027))
      throw Error("欣苑院场到 8 号楼的步行高度或定位不符");
    await follow([...west.slice(0,-1).reverse(),start]);
    const east=[
      [666.4,698.45],[670.8,695.6],[677.3,692.12],[691.1,690.85],[707.8,690.24],
      [724.6,689.55],[744.2,688.92],[757.12,688.82],
    ].map(plan);
    await follow(east);
    await waitForFrame();
    if(place()!=="大学路 · 九章桥路口" || !land.jiuzhang.canWalk(p.x,p.z))
      throw Error("欣苑支路与大学路的人行道未接通 "+JSON.stringify(p.toArray()));
    await follow([...east.slice(0,-1).reverse(),start]);
    if(place()!=="欣苑 · 公寓院场")throw Error("从大学路未走回欣苑院场");
  }else if(route==="yunshen-seam"){
    const land=CampusWalkLandscape,j=land.jiuzhang.street.junction;
    const before=j.offset(p.x,p.z),lower="音乐厅南侧大学路与沿溪支路";
    if(scene.getObjectByName(lower))throw Error("云深路首帧已创建远处支路");
    const step=u=>j.lanePoint(u,1,.58);
    const stops=Array.from({length:Math.ceil(before-j.seam)+4},(_,i)=>step(before-i-1));
    await follow(stops);
    await waitForFrame();
    if(j.offset(p.x,p.z)>=j.seam-2 || !scene.getObjectByName(lower))
      throw Error("从云深路上段未走入下段 "+JSON.stringify(p.toArray()));
    const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
    const meshes=["云深路上段",lower].flatMap(name=>
      scene.getObjectByName(name).children.filter(mesh=>mesh.name==="临溪弯道铺砖"));
    const bank=scene.getObjectByName("求索溪东岸地形");
    for(const u of [j.seam-.26,j.seam-.025,j.seam,j.seam+.025,j.seam+.26]){
      const [x,z]=step(u);
      ray.ray.origin.set(x,15,z);
      const top=ray.intersectObjects(meshes)[0]?.point.y,soil=ray.intersectObject(bank)[0]?.point.y;
      if(!Number.isFinite(top) || !Number.isFinite(soil) || soil>top+.012 || Math.abs(top-land.walkHeight(x,z))>.018)
        throw Error("云深路区块接缝、地形与行走高度不符 "+JSON.stringify({u,top,soil}));
    }
    await follow(stops.slice(0,-1).reverse());
    if(Math.abs(j.offset(p.x,p.z)-before)>1.6)
      throw Error("从云深路下段未走回上段 "+JSON.stringify(p.toArray()));
  }else if(route==="shuttle"){
    const land=CampusWalkLandscape,{junction}=land.jiuzhang.street,{stops}=land.shuttle;
    const library=CAMPUS.buildings.find(b=>b.id==="library");
    const plan=([x,z])=>[x-library.x,z-library.y],position=stop=>[stops[stop].x,stops[stop].z];
    const lane=Array.from({length:130},(_,i)=>junction.lanePoint(152.4+i*.65,1,.57));
    const east=[[1002.58,648.55],[1004.88,651.96],[1007.6,651.9],[1011.2,649],[1014,647.2]].map(plan);
    const north=[[999.5,644.0],[997.43,640.95],[998.4,636.1],[999.1,628.9],[999.1,622.4],
      [1002.65,620],[1002.65,578],[999.1,575],[999.1,558.3]].map(plan);
    const routeToStop=[plan([905.2,820.5]),...lane,...east,position("humanities-shuttle-stop")];
    const group=scene.getObjectByName("云深路校园通勤步道");
    const groundNames=["校园外围高程","求索溪东岸地形","文科楼群与翠屏山地面"];
    const terrain=groundNames.map(name=>scene.getObjectByName(name));
    const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
    if(land.canWalk(...junction.world(214,junction.centre(214))))throw Error("云深路车道应从过街口通行");
    for(const [x,z] of [position("bio-shuttle-stop"),position("humanities-shuttle-stop"),...east,
      ...[185,192,204,214,225,232].map(u=>junction.lanePoint(u,1,.58)),...north.slice(0,6)]){
      ray.ray.origin.set(x,50,z);
      const top=ray.intersectObjects(terrain)[0]?.point.y;
      if(top!=null && top>=land.walkHeight(x,z)-.025)throw Error("通勤路线被地形遮挡 "+JSON.stringify({x,z,top,floor:land.walkHeight(x,z)}));
    }
    function checkFloor(pattern){
      const h=floorAt(group,pattern);
      if(!Number.isFinite(h) || Math.abs(h-(p.y-1.66/1.86))>.035)
        throw Error("通勤步道铺地与视点高度不符 "+JSON.stringify({p,h}));
    }
    checkFloor(/生材楼通勤站步道/);
    await follow(routeToStop);
    await waitForFrame();
    if(place()!==stops["humanities-shuttle-stop"].place)throw Error("从生材楼未走到文科楼群站 "+place());
    checkFloor(/文科楼群通勤站候车步道/);
    const [crossX,crossZ]=plan([1000.98,646.18]);
    ray.ray.origin.set(crossX,50,crossZ);
    const crossing=ray.intersectObjects(group.children.filter(mesh=>mesh.name==="文科楼群南口斑马线"))[0];
    if(!crossing || Math.abs(crossing.point.y-land.walkHeight(crossing.point.x,crossing.point.z))>.025)
      throw Error("文科楼群斑马线与路面高度不符");
    await follow([...east.slice().reverse(),...north]);
    if(place()!=="文科楼群 · 圆形广场")throw Error("从候车步道未接通圆形广场 "+place());
    await follow([...north.slice().reverse(),east[0],...lane.slice().reverse(),plan([905.2,820.5]),position("bio-shuttle-stop")]);
    if(place()!==stops["bio-shuttle-stop"].place)throw Error("文科楼群返程未回到生材楼站 "+place());
    const exit=CampusSouthApproach.stops["bio-south-exit"];
    await follow([...[[911.3,824.5],[915.15,826.7],[918.3,828.1],[921.2,828.75],[918.3,831.1]].map(plan),[exit.x,exit.z]]);
    if(place()!==exit.place)throw Error("生材楼站未接通沁苑人行道 "+place());
  }else if(route==="west-second-gate"){
    const {main,link,westGate,beside}=CampusSouthApproach,{path,width}=westGate;
    const turn=main.nearest(link.samples.at(-1).x,link.samples.at(-1).z).s+8.2;
    const start=[p.x,p.z],gate=westGate.stops[route];
    const east=[-11,-8.5,-6.4,-5.3].map(s=>beside(link.row(link.length+s),3.61));
    const crossing=[5.86,3.8,1.8,0,-1.8,-3.8,-5.92].map(d=>beside(main.row(turn),d));
    const junction=[1.7,3.6,6.4].map(s=>beside(main.row(turn-s),-5.81));
    const sidewalk=[];
    for(let s=8.6;s<path.length-10.6;s+=1.35){
      const row=path.row(s);sidewalk.push(beside(row,width(row)+.84));
    }
    const track=[...east,...crossing,...junction,...sidewalk];
    await follow([...track,[gate.x,gate.z]]);
    await waitForFrame();
    const site=scene.getObjectByName("求学路与西二门"),floor=floorAt(site,/求学路人行道|西二门南转角人行道/);
    if(place()!==gate.place || Math.hypot(p.x-gate.x,p.z-gate.z)>.55 || !(Math.abs(floor-p.y+1.66/1.86)<.025))
      throw Error("从南段路口未走到西二门 "+JSON.stringify({p,floor,place:place()}));
    const {corner,city}=westGate,out=westGate.stops["west-second-gate-outside"];
    const mark=city.nearest(out.x,out.z),gateAt=corner.nearest(gate.x,gate.z).s;
    const bend=corner.samples.filter((q,i)=>q.s>gateAt+.2 && i%3===0).map(q=>[q.x,q.z]);
    const extension=[];
    for(let s=mark.s-5;s<mark.s+19;s+=1.6)extension.push(beside(city.row(s),mark.d));
    await follow([...bend,...extension]);
    await waitForFrame();
    const street=site.getObjectByName("新大学路 · 西二门外街景"),paved=floorAt(street,/新大学路黑色人行道/);
    if(place()!==out.place || !(Math.abs(paved-p.y+1.66/1.86)<.025))
      throw Error("西二门南转角未接通新大学路人行道 "+JSON.stringify({p,paved,place:place()}));
    await follow([...extension.reverse(),...bend.reverse(),[gate.x,gate.z],...track.reverse(),start]);
    if(Math.hypot(p.x-start[0],p.z-start[1])>.56)throw Error("西二门返程未走到南段路口");
  }else if(route==="econ"){
    const library=CAMPUS.buildings.find(b=>b.id==="library");
    const onPlan=([x,z])=>[x-library.x,z-library.y];
    const track=[[1001.35,522.4],[1005,521.5],[1014.6,518.75],[1030.3,518.34],[1044.4,517.25],
      [1053.45,517.64],[1056.65,519.75],[1056.65,529.5],[1050.35,529.5]];
    const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
    const ground=["校园外围高程","文科楼群与翠屏山地面"].map(name=>scene.getObjectByName(name));
    for(const [x,z] of track.slice(0,-1).map(onPlan)){
      ray.ray.origin.set(x,70,z);
      const terrain=ray.intersectObjects(ground)[0]?.point.y;
      if(terrain>=CampusWalkLandscape.walkHeight(x,z)-.052)
        throw Error("地形遮住经管楼院路 "+JSON.stringify({x,z,terrain}));
    }
    await follow(track.map(onPlan));
    await waitForFrame();
    const group=scene.getObjectByName("经管楼玉兰花径与窗台");
    const bottom=floorAt(group,/经管楼浅灰抛光地砖/), eye=1.66/1.86;
    if(place()!=="经管楼 · 玉兰窗台" || !(Math.abs(bottom-p.y+eye)<.025))
      throw Error("文科楼群至经管楼侧门的路线不通 "+JSON.stringify({p,bottom,place:place()}));
    const tiles=group.children.filter(m=>m.name==="经管楼浅灰抛光地砖");
    const treadPoints=[527.084,526.812,526.54].map(z=>onPlan([1050.35,z]));
    treadPoints.forEach(([x,z],i)=>{
      ray.ray.origin.set(x,bottom+.92,z);
      const tread=ray.intersectObjects(tiles)[0]?.point.y;
      const height=CampusWalkLandscape.walkHeight(x,z);
      if(Math.abs(height-bottom-(i+1)*.086)>.008 || !(Math.abs(tread-height)<.012))
        throw Error("玉兰窗台踏步与通行高度不一致 "+JSON.stringify({i,tread,height,bottom}));
    });
    await follow([[1050.35,525.05]].map(onPlan));
    await waitForFrame();
    const top=floorAt(group,/经管楼浅灰抛光地砖/);
    if(!(Math.abs(top-bottom-.258)<.015 && Math.abs(top-p.y+eye)<.025)
        || CampusWalkLandscape.canWalk(...onPlan([1050.35,524.15]))
        || CampusWalkLandscape.canWalk(...onPlan([1052.38,525.05])))
      throw Error("玉兰窗台栏杆、侧墙或踏步异常 "+JSON.stringify({p,top,bottom}));
    await follow(track.slice().reverse().map(onPlan));
    await follow([onPlan([999.1,522.4])]);
    await waitForFrame();
    if(place()!=="文科楼群 · 北侧门厅外")throw Error("玉兰窗台返程未接回文科楼群 "+place());
  }else{
    const {trail}=CampusWalkLandscape.humanities, lib=CAMPUS.buildings.find(b=>b.id==="library");
    const [cx,cz]=CAMPUS.humanitiesCenter.map((v,i)=>v-[lib.x,lib.y][i]);
    await follow([[-23.7,32.0],[-21.3,35.14]]);
    for(let s=.38;s<trail.length;s+=1.04){const q=trail.row(s);await follow([[q.x,q.z]]);}
    const last=trail.samples.at(-1);
    await follow([[last.x,last.z]]);
    const ring=(a)=>[cx+13.4*Math.cos(a),cz+13.4*Math.sin(a)];
    const start=Math.atan2(last.z-cz,last.x-cx);
    for(let a=start;a<start+2*Math.PI;a+=.13)await follow([ring(a)]);
    for(let a=start;a>Math.PI/2;a-=.12)await follow([ring(a)]);
    await follow([ring(Math.PI/2),[cx,cz+1],[cx,cz-15],[cx+3.55,cz-18.6],
      [cx+3.55,cz-35.1],[cx,cz-37.5],[cx,514.26-lib.y]]);
    await waitForFrame();
    const top=floorAt(scene.getObjectByName("翠屏山步道与文科楼群"),/门厅踏步面/);
    if(!(Math.abs(top-p.y+1.66/1.86)<.027))throw Error("文科楼群踏步实测高度 "+JSON.stringify({p,top}));
  }
  visited.add(place());
  return [...visited];
}
"""


def check(browser, url, mobile):
    viewport = {"width": 390, "height": 844} if mobile else {"width": 1440, "height": 900}
    with browser.new_context(viewport=viewport, is_mobile=mobile, has_touch=mobile,
                             reduced_motion="reduce", offline=mobile) as context:
        page = context.new_page()
        if mobile:
            # These route checks exercise the original one-step direction controls.
            page.add_init_script("localStorage.setItem('campus-touch-move', 'buttons')")
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda msg: errors.append(msg.text)
                if msg.type == "error" or "GL_INVALID_VALUE: Offset overflows texture dimensions" in msg.text else None)
        page.on("requestfailed", lambda req: errors.append(f"{req.failure} {req.url[:120]}"))
        page.add_init_script(OBSERVE)

        def wait_for_view():
            page.wait_for_function("window.CampusLoading?.failed || (document.querySelector('#viewport')?.dataset.ready === 'true' && !CampusLoading.active)",
                                   timeout=90000)
            assert not page.evaluate("CampusLoading.failed"), page.locator("#scene-loader-message").inner_text()

        def activate(control):
            control.tap() if mobile else control.click()

        def reveal_tools():
            if page.evaluate("document.getElementById('scene-tools').hidden"):
                activate(page.locator("#open-tools"))

        def reveal_landmarks():
            if page.evaluate("document.getElementById('landmark-tray').hidden"):
                activate(page.locator("#landmark-trigger"))

        def reveal_places():
            if not page.evaluate("document.getElementById('places-panel').open"):
                reveal_landmarks()
                activate(page.locator("#open-places"))

        def controls_are_separate(first, second):
            return (first["x"] + first["width"] <= second["x"] or second["x"] + second["width"] <= first["x"] or
                    first["y"] + first["height"] <= second["y"] or second["y"] + second["height"] <= first["y"])

        def tool_trigger(menu):
            return page.locator(f'button[aria-controls="{menu.get_attribute("id")}-options"]')

        def select_tool_option(menu, value):
            reveal_tools()
            activate(tool_trigger(menu))
            popup = page.locator(f'#{menu.get_attribute("id")}-options')
            activate(popup.locator(f'[data-value="{value}"]'))

        def select_stop(menu, stop):
            select_tool_option(menu, stop)
            wait_for_view()

        def click_scene(control):
            surface = control.evaluate("""button => button.closest('#places-panel') ? 'places' :
                button.matches('[data-walk-stop]') ? 'landmarks' : 'tools'""")
            if surface == "places":
                reveal_places()
            elif surface == "landmarks":
                reveal_landmarks()
            else:
                reveal_tools()
            activate(control)
            wait_for_view()

        def visit(stop):
            previous = page.evaluate("walkFrame.frame")
            page.goto(url + "#" + stop, wait_until="commit")
            page.wait_for_function("""([id,previous]) => window.walkFrame?.frame>previous
                && [...document.querySelectorAll('select')].some(select=>select.value===id)""",
                arg=[stop, previous], timeout=90000)
            wait_for_view()

        def step_forward():
            position = page.evaluate("walkFrame.camera.position.toArray()")
            forward = page.locator('[data-walk-move="forward"]')
            if mobile:
                forward.tap()
            else:
                forward.press("Enter")
            page.wait_for_function("p=>walkFrame.camera.position.distanceTo(new THREE.Vector3(...p))>.25", arg=position)

        def check_gate():
            page.wait_for_function("""() => {
                const stone = walkFrame.scene.getObjectByName('刻字石面')?.material;
                return stone?.map.image?.naturalWidth >= 1500 && stone.bumpMap.image?.naturalWidth >= 1500;
            }""", timeout=90000)
            return page.evaluate(CHECK_GATE)

        page.goto(url)
        page.wait_for_function("window.walkFrame?.scene.name==='北大门广场' && walkFrame.scene.environment", timeout=90000)
        wait_for_view()
        reveal_tools()
        assert page.locator("#walk-place").inner_text() == "北大门 · 峡尽天开"
        assert page.evaluate("!window.CampusWalkLandscape && !window.CampusStadiumStand")
        assert page.evaluate("!walkFrame.scene.getObjectByName('文思湖东端水面')")
        photo_eye, photo_fov = page.evaluate("[walkFrame.camera.position.y,walkFrame.camera.fov]")
        step_forward()
        assert page.evaluate("""([eye,fov]) => {
            const camera=walkFrame.camera;
            return Math.abs(camera.position.y-eye)<.13 && Math.abs(camera.fov-fov)<2.5
                && document.querySelector('#viewport').hasAttribute('data-on-foot')
                && document.querySelector('#walk-loading').hidden;
        }""", [photo_eye, photo_fov]), "离开校名石照片机位的第一步应平顺，前进时视野保持通畅"
        page.wait_for_function("window.CampusNorthApproach", timeout=90000)
        visit("yunshen-walk")
        assert page.locator("#walk-place").inner_text() == "云深路 · 沿溪上坡"
        assert page.evaluate("""() => {
            const {scene}=walkFrame, has=name=>Boolean(scene.getObjectByName(name));
            return has('云深路上段') && has('云深路校园通勤步道') && !has('三峡大学图书馆')
                && !has('生材楼 · 临云深路立面') && !has('音乐厅南侧大学路与沿溪支路');
        }""")
        step_forward()
        quality = page.locator("#walk-quality")
        assert quality.input_value() == "smooth"
        select_tool_option(quality, "detail")
        page.wait_for_function("walkFrame.camera.userData.smoothWalk===false")
        select_tool_option(quality, "smooth")
        page.wait_for_function("walkFrame.camera.userData.smoothWalk===true")
        page.evaluate(WALK_POPULAR_ROUTE, "yunshen-seam")
        if not mobile:
            visit("river")
            page.evaluate(WALK_POPULAR_ROUTE, "creek-west-road")
        visit("square")
        mismatch = page.evaluate(CHECK_STADIUM_FROM_PLAZA)
        assert mismatch is None, mismatch
        mismatch = page.evaluate(CHECK_SURFACES)
        assert mismatch is None, mismatch
        plaza = page.evaluate(CHECK_PLAZA)
        assert plaza is None, plaza
        lobby = page.evaluate(CHECK_LIBRARY_LOBBY)
        assert lobby is None, lobby
        upper = page.evaluate(CHECK_LIBRARY_UPPER)
        assert upper is None, upper
        third = page.evaluate(CHECK_LIBRARY_THIRD)
        assert third is None, third
        if not mobile:
            select_stop(page.locator("#south-station"), "library-doors")
            visited = page.evaluate(WALK_LIBRARY_LOBBY)
            assert visited == ["图书馆 · 一楼大厅", "图书馆 · 借阅服务区", "图书馆 · 一楼大厅", "图书馆正门"], visited
            select_stop(page.locator("#south-station"), "library-escalator")
            trail = page.evaluate(WALK_LIBRARY_UPPER)
            assert (
                trail["start"]+.35 < trail["mid"] < trail["top"]-.35
                and abs(trail["back"]-trail["start"]) < .025
                and [trail["gallery"],trail["reading"],trail["foot"]] == [
                    "图书馆 · 二楼走廊", "图书馆 · 二楼现刊阅览区", "图书馆 · 一楼扶梯口"
                ]
            ), trail
            select_stop(page.locator("#south-station"), "library-escalator")
            trail = page.evaluate(WALK_LIBRARY_THIRD)
            assert (
                trail["start"]+2.2 < trail["second"][1] < trail["third"][1]-2.2
                and abs(trail["secondReturn"]-trail["second"][1]) < .025
                and abs(trail["back"]-trail["start"]) < .025
                and [trail["second"][0],trail["third"][0],trail["stacks"],trail["study"],trail["foot"]] == [
                    "图书馆 · 二楼走廊", "图书馆 · 三楼走廊", "图书馆 · 三楼外文书架区",
                    "图书馆 · 三楼共享自习区", "图书馆 · 一楼扶梯口"
                ]
            ), trail
        south = page.evaluate(CHECK_SOUTH)
        assert south is None, south
        visit("it-south-bank")
        page.wait_for_function("""() => {
            let ready=false;
            const {scene}=walkFrame;
            scene.getObjectByName('信息技术中心').traverse(({material})=>{
                if(material?.userData.southCreek && material.envMap!==scene.environment && material.envMap?.isCubeTexture)
                    ready=true;
            });
            return ready;
        }""")
        east_quay = page.evaluate(CHECK_EAST_QUAY)
        assert east_quay is None, east_quay
        visit("yifu-gallery")
        page.wait_for_function("""walkFrame.scene.getObjectByName('逸夫楼玻璃')
            .material.userData.yifuMirror.ready.value===1""", timeout=90000)
        visit("music-south-walk")
        page.wait_for_function("""walkFrame.scene.getObjectByName('音乐厅门厅玻璃')
            .material.userData.yifuMirror.ready.value===1""", timeout=90000)
        yifu = page.evaluate(CHECK_YIFU)
        assert yifu is None, yifu
        junction = page.evaluate(CHECK_MUSIC_JUNCTION)
        assert junction is None, junction
        if not mobile:
            visit("music-junction")
            page.evaluate(WALK_POPULAR_ROUTE, "music-south-pavements")
        visit("bio-entry")
        bend = page.evaluate(CHECK_SOUTH_BANK)
        assert bend is None, bend
        forecourt = page.evaluate(CHECK_BIO_FORECOURT)
        assert forecourt is None, forecourt
        museum = page.evaluate(CHECK_BIO_MUSEUM)
        assert museum is None, museum
        if not mobile:
            select_stop(page.locator("#south-station"), "bio-entry")
            trail = page.evaluate(WALK_BIO_MUSEUM)
            assert (trail["end"][0] == "生材楼 · 三峡民俗展廊" and trail["end"][1] < 22.8 and trail["end"][2] < -23.2
                    and trail["back"] == "生材楼 · 玻璃入口" and {
                        "生材楼 · 校史馆序厅", "生材楼 · 校史馆第一展廊", "生材楼 · 水电工程展区", "生材楼 · 校史照片廊",
                        "生材楼 · 大国重器浮雕展厅",
                    } <= set(trail["visited"])), trail
        visit("qinyuan-walk")
        south_approach = page.evaluate(CHECK_SOUTH_APPROACH)
        assert south_approach is None, south_approach
        visit("xiling-second-road")
        xiling = page.evaluate(CHECK_XILING_JUNCTION)
        assert xiling is None, xiling
        landing = page.evaluate(CHECK_JIUZHANG)
        assert landing is None, landing
        science = page.evaluate(CHECK_SCIENCE_STREET)
        assert science is None, science
        visit("science-courtyard")
        page.wait_for_function("""() => {
            const maps=new Set();
            walkFrame.scene.getObjectByName('理科楼').traverse(({material})=>{
                if((material?.userData.scienceGlazing || material?.userData.scienceCourtGlazing)
                    && material.envMap?.isCubeTexture)maps.add(material.envMap);
            });
            return maps.size===2;
        }""")
        court = page.evaluate(CHECK_SCIENCE_COURT)
        assert court is None, court

        for name in STOPS:
            button = page.locator(f'[data-walk-stop="{name}"]')
            click_scene(button)
            assert button.get_attribute("aria-pressed") == "true", name
        south_station = page.locator("#south-station")
        select_stop(south_station, "qiusuo-blossom-path")
        page.wait_for_function("walkFrame.scene.getObjectByName('求索溪春季桃花')?.visible")
        if mobile:
            before = page.evaluate("walkFrame.camera.position.toArray()")
            advance = page.locator('[data-walk-move="forward"]')
            for _ in range(5):
                advance.tap()
            page.wait_for_function("p=>walkFrame.camera.position.distanceTo(new THREE.Vector3(...p))>1", arg=before)
            select_stop(south_station, "humanities-hall")
            before = page.evaluate("walkFrame.camera.position.y")
            for _ in range(20):
                advance.tap()
            page.wait_for_function("y=>walkFrame.camera.position.y>y+.25", arg=before)
        select_stop(south_station, "willow-quay")
        page.wait_for_function("walkFrame.scene.getObjectByName('求索溪春季桃花')?.visible===false")
        button = page.locator('[data-walk-stop="north-gate"]')
        click_scene(button)
        page.wait_for_function("walkFrame.scene.name==='北大门广场' && walkFrame.scene.environment", timeout=90000)
        mismatch = check_gate()
        assert mismatch is None, mismatch
        mismatch = page.evaluate(CHECK_GATE_EXTERIOR)
        assert mismatch is None, mismatch
        visit("square-bridge")
        assert page.evaluate("""() => {
            const track = walkFrame.scene.getObjectByName('中心体育场跑道');
            return track !== plazaStadiumTrack && track.geometry === plazaStadiumTrack.geometry &&
                track.material === plazaStadiumTrack.material;
        }"""), "中心体育场应在跨桥前后复用同一套跑道资源"
        mismatch = page.evaluate(CHECK_NORTH_APPROACH)
        assert mismatch is None, mismatch
        page.evaluate(CHECK_INNER_ENTRY)
        page.evaluate(CHECK_YUNLIN_ROADS)
        mismatch = page.evaluate(CHECK_SPORTS)
        assert mismatch is None, mismatch
        if mobile:
            for _ in range(10):
                page.locator('[data-walk-move="forward"]').tap()
            page.wait_for_function("walkFrame.scene.name!=='北大门广场'")
            for _ in range(10):
                page.locator('[data-walk-move="back"]').tap()
            page.wait_for_function("walkFrame.scene.name==='北大门广场'")
        station = page.locator("#gate-station")
        for stop, title in [*GATE_EXTERIOR_STOPS, ("north-gate-walk-in", "北大门 · 西侧步行入口"),
                            ("north-gate-portrait", "北大门 · 校名石合影位"),
                            ("north-gate-steps", "北大门 · 校名石阶前近景"),
                            ("north-gate-entry", "北大门 · 门翼通行口"),
                            ("north-gate-shop-view", "北大门 · 凝聚新天地全景"),
                            ("north-gate-shop-terrace", "北大门 · 临街露台"),
                            ("north-avenue", "大学路北段"), *AVENUE_STOPS, *HYDRO_STOPS, *WENSI_STOPS]:
            select_stop(station, stop)
            assert page.locator("#walk-place").inner_text() == title
            if stop=="north-gate-walk-in":
                assert page.evaluate("""()=>{const {scene,camera}=walkFrame,p=camera.position;
                    return scene.getObjectByName('门内大学路车行面') && scene.getObjectByName('门内分隔绿岛草面') && document.querySelector('#viewport').hasAttribute('data-on-foot')
                      && Math.abs(p.y-CampusNorthGate.walkHeight(p.x,p.z)-1.66/1.86)<.002;}""")
                page.evaluate("""()=>{const forward=document.querySelector('[data-walk-move=forward]');
                    for(let i=0;i<54;i++)forward.click();}""")
                assert page.locator("#walk-place").inner_text()=="大学路北段"
                assert page.evaluate("walkFrame.camera.position.z< -23 && document.querySelector('#walk-loading').hidden")
        software_walk = page.evaluate("walkFrame.camera.userData.softwareWalk")
        if software_walk:
            page.wait_for_function('walkFrame.scene.getObjectByName("文思湖东端水面").material.uniforms.reflectivity.value === 0')
            select_tool_option(quality, "detail")
        page.wait_for_function('walkFrame.scene.getObjectByName("文思湖东端水面").material.uniforms.reflectivity.value === 1')
        if software_walk:
            select_tool_option(quality, "smooth")
        if mobile:
            select_stop(station, "stadium-north-apron")
            low = page.evaluate("walkFrame.camera.position.y")
            for _ in range(12):
                page.locator('[data-walk-move="forward"]').tap()
            page.wait_for_function("y=>walkFrame.camera.position.y>y+.95", arg=low)
            for _ in range(12):
                page.locator('[data-walk-move="back"]').tap()
            assert page.locator("#walk-place").inner_text() == "中心体育场 · 北看台阶下"
            select_stop(station, "gym-entry")
            for _ in range(12):
                page.locator('[data-walk-move="forward"]').tap()
            assert page.locator("#walk-place").inner_text() == "大学生体育馆 · 主馆场地"
        else:
            select_stop(station, "avenue-crossing")
            north_stand = page.evaluate(WALK_POPULAR_ROUTE, "stadium-north")
            assert {"中心体育场 · 北侧步道", "中心体育场 · 北看台阶下", "中心体育场 · 北看台观众席"} <= set(north_stand), north_stand
            select_stop(station, "gym-front")
            gym_walk = page.evaluate(WALK_POPULAR_ROUTE, "gym")
            assert {"大学生体育馆溪侧", "大学生体育馆 · 入场通道", "大学生体育馆 · 主馆场地"} <= set(gym_walk), gym_walk
        if mobile:
            selector = tool_trigger(station).bounding_box()
            controls = page.locator(".walk-controls").bounding_box()
            assert selector["x"] >= 0 and controls_are_separate(selector, controls)
            select_stop(station, "wensi-west-bank")
            before = page.evaluate("walkFrame.camera.position.z")
            for _ in range(8):
                page.locator('[data-walk-move="forward"]').tap()
            page.wait_for_function("z=>walkFrame.camera.position.z<z-1.85", arg=before)
            assert page.locator("#walk-place").inner_text() == "文思湖 · 西岸小径"
        select_stop(station, "north-gate")
        if mobile:
            before = page.evaluate("walkFrame.camera.position.toArray()")
            page.locator('[data-walk-move="forward"]').tap()
            page.wait_for_function("p=>walkFrame.camera.position.distanceTo(new THREE.Vector3(...p))>.04", arg=before)
            stride = page.evaluate("p=>Math.hypot(walkFrame.camera.position.x-p[0],walkFrame.camera.position.z-p[2])", before)
            assert abs(stride-.46)<.005, ("north gate touch stride", stride)
            bounds = page.locator(".campus-canvas").bounding_box()
            x, y = bounds["x"] + bounds["width"] * .45, bounds["y"] + bounds["height"] * .55
            heading = page.evaluate("walkFrame.camera.quaternion.toArray()")
            touch = context.new_cdp_session(page)
            for kind, points in [("touchStart", [{"x": x, "y": y}]),
                                 ("touchMove", [{"x": x+72, "y": y+8}]), ("touchEnd", [])]:
                touch.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})
            page.wait_for_function("q=>1-Math.abs(walkFrame.camera.quaternion.dot(new THREE.Quaternion(...q)))>.001",
                                   arg=heading)
            click_scene(page.locator('[data-walk-stop="library"]'))
            select_stop(page.locator("#south-station"), "teaching")
            assert page.locator("#walk-place").inner_text() == "信息技术中心溪侧"
            page.wait_for_function("walkFrame.scene.name!=='北大门广场'")
            assert page.evaluate(CHECK_SURFACES) is None
            click_scene(page.locator('[data-walk-stop="library"]'))
            advance=page.locator('[data-walk-move="forward"]')
            for _ in range(39):
                advance.tap()
            page.wait_for_function("walkFrame.camera.position.x> -15.8 && walkFrame.camera.position.y>3.2")
            assert page.locator("#walk-place").inner_text()=="图书馆正门"
            for _ in range(16):
                advance.tap()
            assert page.locator("#walk-place").inner_text() == "图书馆 · 一楼大厅"
            for _ in range(16):
                page.locator('[data-walk-move="right"]').tap()
            assert page.locator("#walk-place").inner_text() == "图书馆 · 借阅服务区"
            south_station = page.locator("#south-station")
            select_stop(south_station, "library-escalator")
            for _ in range(18):
                advance.tap(force=True)
            assert page.locator("#walk-place").inner_text() == "图书馆 · 二楼走廊"
            for _ in range(4):
                page.locator('[data-walk-move="right"]').tap(force=True)
            for _ in range(24):
                advance.tap(force=True)
            assert page.locator("#walk-place").inner_text() == "图书馆 · 二楼现刊阅览区"
            for direction, count in [("back",24),("left",4),("forward",18)]:
                for _ in range(count):
                    page.locator(f'[data-walk-move="{direction}"]').tap(force=True)
            assert page.locator("#walk-place").inner_text() == "图书馆 · 三楼走廊"
            for direction, count in [("right",4),("back",47)]:
                for _ in range(count):
                    page.locator(f'[data-walk-move="{direction}"]').tap(force=True)
            assert page.locator("#walk-place").inner_text() == "图书馆 · 三楼外文书架区"
            for direction, count in [("forward",28),("right",6)]:
                for _ in range(count):
                    page.locator(f'[data-walk-move="{direction}"]').tap(force=True)
            assert page.locator("#walk-place").inner_text() == "图书馆 · 三楼共享自习区"
            for stop, title in [*POPULAR_SOUTH_STOPS, *ECON_STOPS, *SOUTH_STOPS]:
                select_stop(south_station, stop)
                assert page.locator("#walk-place").inner_text() == title
            select_stop(south_station, "econ-window")
            bottom = page.evaluate("walkFrame.camera.position.y")
            for _ in range(15):
                advance.tap()
            page.wait_for_function("bottom=>Math.abs(walkFrame.camera.position.y-bottom-.258)<.025", arg=bottom)
            for direction, steps in [("back", 11), ("right", 15)]:
                for _ in range(steps):
                    page.locator(f'[data-walk-move="{direction}"]').tap()
            assert page.locator("#walk-place").inner_text() == "经管楼 · 楼前玉兰"
            select_stop(south_station, "creek-walk")
            start_x = page.evaluate("walkFrame.camera.position.x")
            advance.tap()
            moved = start_x-page.evaluate("walkFrame.camera.position.x")
            assert .44 < moved < .53, ("touch stride", moved)
            for _ in range(14):
                advance.tap()
            page.wait_for_function("""() => {const p=walkFrame.camera.position;
                return Math.abs(p.x-CampusWalkLandscape.quayPath(p.z))<.85 && p.y<.4;}""")
            select_stop(south_station, "jiuzhang-foot")
            for _ in range(16):
                advance.tap()
            page.wait_for_function("()=>{const p=walkFrame.camera.position,b=CampusWalkLandscape.jiuzhang;return p.x>b.east.last+.12 && Math.abs(p.y-1.66/1.86-b.top)<.022}")
            select_stop(south_station, "jiuzhang-landing")
            start = page.evaluate("walkFrame.camera.position.toArray()")
            for _ in range(46):
                advance.tap()
            page.wait_for_function("p=>walkFrame.camera.position.x<p[0]-20 && Math.abs(walkFrame.camera.position.z-p[2])<.08", arg=start)
            select_stop(south_station, "science-crossing")
            for _ in range(20):
                advance.tap()
            page.wait_for_function("()=>walkFrame.camera.position.z>CampusWalkLandscape.jiuzhang.back+.5")
            select_stop(south_station, "science-forecourt")
            for _ in range(21):
                advance.tap()
            assert page.locator("#walk-place").inner_text() == "理科楼 · 连廊下"
            for _ in range(13):
                advance.tap()
            assert page.locator("#walk-place").inner_text() == "理科楼 · 内院"
            select_stop(south_station, "yifu-hall")
            for _ in range(8):
                advance.tap()
            page.wait_for_function("""()=>Math.abs(walkFrame.camera.position.y-1.66/1.86-
                (.12+CampusYifuBuilding.steps*CampusYifuBuilding.rise))<.018""")
            select_stop(south_station, "music-descent")
            for _ in range(9):
                advance.tap()
            page.wait_for_function("""()=>{const p=walkFrame.camera.position,b=CampusYifuBuilding;
                return p.x>b.stepFaceAt(p.z)+b.steps*b.run && Math.abs(p.y-1.66/1.86-.12)<.025;}""")
            select_stop(south_station, "music-junction")
            for _ in range(32):
                advance.tap()
            assert page.locator("#walk-place").inner_text() == "大学路 · 沿溪支路街角"
            select_stop(south_station, "south-bank-walk")
            start = page.evaluate("walkFrame.camera.position.toArray()")
            for _ in range(14):
                advance.tap()
            page.wait_for_function("p=>walkFrame.camera.position.x>p[0]+5", arg=start)
            assert page.locator("#walk-place").inner_text() == "求索溪南岸 · 沿溪树荫道"
            select_stop(south_station, "bio-entry")
            for _ in range(9):
                advance.tap()
            page.wait_for_function("""()=>{const p=walkFrame.camera.position,b=CampusBioForecourt;
                return p.x>b.stair.x+2*b.stair.run && p.x<b.door.x &&
                  Math.abs(p.y-1.66/1.86-CampusWalkLandscape.walkHeight(p.x,p.z))<.02 &&
                  walkFrame.scene.getObjectByName('生材楼门厅与报告厅').children.some(o=>
                    o.material?.userData.bioReflection?.ready.value===1);}""")
            assert page.locator("#walk-place").inner_text() == "生材楼 · 玻璃入口"
            for _ in range(5):
                advance.tap(force=True)
            assert page.locator("#walk-place").inner_text() == "生材楼 · 校史馆序厅"
            for direction, count in [("right",14),("forward",14),("right",3),("forward",10)]:
                for _ in range(count):
                    page.locator(f'[data-walk-move="{direction}"]').tap(force=True)
            assert page.locator("#walk-place").inner_text() == "生材楼 · 校史馆第一展廊"
            select_stop(south_station, "bio-museum-photos")
            for _ in range(27):
                advance.tap(force=True)
            assert page.locator("#walk-place").inner_text() == "生材楼 · 大国重器浮雕展厅"
            assert page.evaluate("walkFrame.camera.position.z-CampusBioForecourt.door.z") < -15.5
            for _ in range(9):
                advance.tap(force=True)
            assert page.locator("#walk-place").inner_text() == "生材楼 · 三峡民俗展廊"
            assert page.evaluate("walkFrame.camera.position.z-CampusBioForecourt.door.z") < -20.0
            for _ in range(15):
                page.locator('[data-walk-move="back"]').tap(force=True)
            assert page.locator("#walk-place").inner_text() == "生材楼 · 校史照片廊"
            select_stop(south_station, "quay-bend")
            box = tool_trigger(south_station).bounding_box()
            assert box["x"] >= 0 and controls_are_separate(box, page.locator(".walk-controls").bounding_box())
            before = page.evaluate("walkFrame.camera.position.toArray()")
            advance.tap()
            page.wait_for_function("p=>walkFrame.camera.position.distanceTo(new THREE.Vector3(...p))>.04", arg=before)
            click_scene(page.locator('[data-walk-stop="north-gate"]'))
            click_scene(page.locator("#overview"))
        else:
            select_stop(station, "north-gate-portrait")
            forward = page.locator('[data-walk-move="forward"]')
            portrait_fov = page.evaluate("walkFrame.camera.fov")
            heights = set()
            for _ in range(35):
                forward.press("Enter")
                height = page.evaluate("""() => new Promise(resolve=>requestAnimationFrame(
                  ()=>requestAnimationFrame(()=>resolve(walkFrame.camera.position.y))))""")
                heights.add(round(height - 1.66/1.86, 3))
            assert {.089, .193, .282, .379, .405}.issubset(heights), heights
            assert page.evaluate("walkFrame.camera.fov") > portrait_fov + 10
            front = page.evaluate("walkFrame.camera.position.z")
            forward.press("Enter")
            assert .5 < front < 1.06 and page.evaluate("walkFrame.camera.position.z") == front
            click_scene(page.locator('[data-walk-stop="north-gate"]'))
            visited = page.evaluate(WALK_GATE_EXTERIOR)
            assert {title for _, title in GATE_EXTERIOR_STOPS} <= set(visited), visited
            page.goto(url + "#north-gate", wait_until="commit")
            page.reload()
            page.wait_for_function("window.walkFrame?.scene.name==='北大门广场'", timeout=90000)
            assert page.evaluate("!walkFrame.scene.getObjectByName('文思湖东端水面')")
            trail = page.evaluate(WALK_THROUGH_GATE)
            assert {"北大门 · 峡尽天开", "大学路北段", *(title for _, title in WENSI_STOPS), "云林路口南", "电气科学楼前",
                    "信息科学楼前", "综合训练馆北路口", "综合训练馆溪侧", "大学生体育馆溪侧",
                    "中心体育场东侧大学路", "两馆旁的溪岸步道", "求索广场西桥头", "求索溪畔", "求索广场", "图书馆南侧园路", "信息技术中心北侧", "求索溪东岸石阶",
                    "求索溪 · 柳荫步道", "信息技术中心南翼 · 溪畔", "南翼以南 · 溪岸转弯", "行政楼 · 东岸溪弯", "求索溪 · 九章桥北岸道", "九章桥 · 东岸阶下",
                    "九章桥 · 东岸上岸路口", "九章桥 · 西桥头", "大学路 · 九章桥路口", "大学路 · 理科楼树荫道", "理科楼 · 圆弧立面", "理科楼 · 花池之间", "理科楼 · 连廊下", "理科楼 · 内院", "大学路 · 理科楼南侧路口", "逸夫教学楼 · 梅树前场",
                    "逸夫教学楼 · 架空连廊", "橘颂音乐厅 · 外阶", "大学路 · 音乐厅南侧树荫道",
                    "大学路 · 音乐厅南侧路口", "大学路 · 沿溪支路街角", "求索溪南岸 · 沿溪树荫道",
                    "求索溪南岸 · 隔溪望坡", "求索溪南岸 · 云深路溪弯", "生材楼 · 铺装前场",
                    "生材楼 · 铜色格栅下", "生材楼 · 玻璃入口"} <= set(trail["places"]), trail
            assert trail["entered"] and trail["doorway"] and trail["returned"] and trail["quayEntered"], trail
            assert trail["southQuay"] and trail["southWingPassed"] and trail["climbed"] and trail["science"] and trail["backAtDoors"], trail
            assert trail["across"][0] < -34 and trail["atCourt"][0] > 70, trail
            assert trail["end"] == "大学路北段" and trail["far"][0] > 74, trail
            click_scene(page.locator("#overview"))
        page.wait_for_function("""document.querySelector('#viewport').dataset.walk==='false'
            && document.querySelector('#poi-list [data-poi="north-gate"]').getAttribute('aria-pressed')==='true'""",
            timeout=90000)
        # Enter through the map detail, then repeat through the map's walk switch.
        click_scene(page.locator("#poi-detail .detail-walk"))
        assert page.locator("#viewport").get_attribute("data-walk") == "true"
        page.wait_for_function("walkFrame.scene.name==='北大门广场'")
        if not mobile:
            click_scene(page.locator("#overview"))
            click_scene(page.locator("#walk-view"))
            page.wait_for_function("walkFrame.scene.name==='北大门广场'")
        page.goto(url + "#north-gate")
        page.wait_for_function("window.walkFrame?.scene.name==='北大门广场' && walkFrame.scene.environment", timeout=90000)
        assert check_gate() is None
        assert page.locator('[data-walk-stop="north-gate"]').get_attribute("aria-pressed") == "true"
        for stop in ("north-avenue", *(key for key, _ in WENSI_STOPS), *(key for key, _ in AVENUE_STOPS)):
            page.goto(url + "#" + stop)
            page.wait_for_function("id=>document.querySelector('#gate-station').value===id && document.querySelector('#viewport').dataset.walk==='true'", arg=stop)
            click_scene(page.locator("#overview"))
            selected = "gymnasium" if stop in ("gym-front", "gym-entry", "gym-court") else "north-gate"
            assert page.locator(f'#poi-list [data-poi="{selected}"]').get_attribute("aria-pressed") == "true", stop
        for stop, title in HYDRO_STOPS:
            page.goto(url + "#" + stop)
            page.wait_for_function("id=>document.querySelector('#gate-station').value===id", arg=stop)
            assert page.locator("#walk-place").inner_text() == title
            click_scene(page.locator("#overview"))
            assert page.locator('#poi-list [data-poi="hydro"]').get_attribute("aria-pressed") == "true"
        visit("hydro-cores")
        page.wait_for_function("""() => {const p=walkFrame.camera.position, [,v]=CampusNorthApproach.plan(p.x,p.z);
            return Math.abs(v-(CAMPUS.hydroCourt[1]-4.17))<.05;}""")
        page.evaluate(CHECK_HYDRO_DETAILS)
        if mobile:
            starting_floor = page.evaluate("() => {const p=walkFrame.camera.position; return CampusNorthApproach.walkHeight(p.x,p.z)}")
            for _ in range(6):
                page.locator('[data-walk-move="forward"]').tap()
            page.wait_for_function("h => {const p=walkFrame.camera.position; return CampusNorthApproach.walkHeight(p.x,p.z)>h+.10}",
                                   arg=starting_floor)
            for _ in range(6):
                page.locator('[data-walk-move="back"]').tap()
            page.wait_for_function("h => {const p=walkFrame.camera.position; return Math.abs(CampusNorthApproach.walkHeight(p.x,p.z)-h)<.06}",
                                   arg=starting_floor)
            visit("hydro-entry")
            page.wait_for_function("""() => {const p=walkFrame.camera.position, [,v]=CampusNorthApproach.plan(p.x,p.z);
                return Math.abs(v-358.77)<.05;}""")
            frontage_floor = page.evaluate("() => {const p=walkFrame.camera.position; return CampusNorthApproach.walkHeight(p.x,p.z)}")
            for _ in range(12):
                page.locator('[data-walk-move="forward"]').tap()
            page.wait_for_function("h => walkFrame.camera.position.y-1.66/1.86>h+.45", arg=frontage_floor)
            for _ in range(12):
                page.locator('[data-walk-move="back"]').tap()
            page.wait_for_function("h => Math.abs(walkFrame.camera.position.y-1.66/1.86-h)<.045", arg=frontage_floor)
        for stop, title in [*POPULAR_SOUTH_STOPS, *ECON_STOPS, *SOUTH_STOPS, *SOUTH_GATE_STOPS, *QINYUAN_STOPS, *XINYUAN_STOPS, *SHUTTLE_STOPS, *WEST_GATE_STOPS, *XILING_STOPS]:
            page.goto(url + "#" + stop)
            page.wait_for_function("id=>document.querySelector('#south-station').value===id && !document.querySelector('#south-stations').hidden",
                                   arg=stop, polling=100, timeout=90000)
            assert page.locator("#walk-place").inner_text() == title, stop
        if mobile:
            select_stop(page.locator("#south-station"), "yunshen-walk")
            forward = page.locator('[data-walk-move="forward"]')
            start = page.evaluate("walkFrame.camera.position.toArray()")
            for _ in range(10):
                forward.tap()
            page.wait_for_function("p=>walkFrame.camera.position.z<p[2]-3 && walkFrame.camera.position.y>p[1]+.10", arg=start)
            select_stop(page.locator("#south-station"), "qiuxue-road")
            forward = page.locator('[data-walk-move="forward"]')
            start = page.evaluate("walkFrame.camera.position.x")
            for _ in range(12):
                forward.tap()
            assert page.evaluate("walkFrame.camera.position.x") < start - 4.5
            select_stop(page.locator("#south-station"), "west-second-gate-outside")
            start = page.evaluate("walkFrame.camera.position.z")
            for _ in range(9):
                forward.tap()
            assert page.evaluate("walkFrame.camera.position.z") < start - 3.7
            select_stop(page.locator("#south-station"), "south-gate")
            forward = page.locator('[data-walk-move="forward"]')
            for _ in range(40):
                forward.tap()
            page.wait_for_function("""()=>{const p=walkFrame.camera.position;
              return CampusSouthApproach.gateLocal(p.x,p.z)[1]>5.1 &&
                Math.abs(p.y-1.66/1.86-CampusWalkLandscape.walkHeight(p.x,p.z))<.03;}""")
            assert page.locator("#walk-place").inner_text() == "三峡大学 · 南门外回望"
            click_scene(page.locator("#overview"))
            assert page.locator('#poi-list [data-poi="south-gate"]').get_attribute("aria-pressed") == "true"
            reveal_places()
            click_scene(page.get_by_role("button", name="步行看南门", exact=True))
            assert page.locator("#south-station").input_value() == "south-gate"
            select_stop(page.locator("#south-station"), "south-gate-outbound")
            start = page.evaluate("walkFrame.camera.position.toArray()")
            for _ in range(12):
                forward.tap()
            page.wait_for_function("p=>walkFrame.camera.position.z>p[2]+3.1", arg=start)
            select_stop(page.locator("#south-station"), "xiling-second-road")
            click_scene(page.locator("#overview"))
            assert page.locator('#poi-list [data-poi="xiling-second-road"]').get_attribute("aria-pressed") == "true"
            reveal_places()
            click_scene(page.get_by_role("button", name="步行到西陵二路", exact=True))
            assert page.locator("#walk-place").inner_text() == "西陵二路 · 北侧人行道"
            for _ in range(7):
                forward.tap()
            page.wait_for_function("""()=>{const p=walkFrame.camera.position,c=CampusXilingJunction.crossing;
              return c.local(p.x,p.z)[1]>c.northLip+1.1;}""")
        else:
            page.goto(url + "#bio-entry")
            page.wait_for_function("document.getElementById('walk-place').textContent==='生材楼 · 玻璃入口'")
            wait_for_view()
            trail = page.evaluate(WALK_SOUTH_APPROACH)
            assert trail["returned"] and {title for _, title in [*SOUTH_GATE_STOPS, *XILING_STOPS]} <= set(trail["visited"]), trail
            for start, route, titles in [
                ("information-court", "hydro", {title for _, title in HYDRO_STOPS}),
                ("information-court", "science-west-link", {"信息科学楼前", "电气科学楼前", "水电楼 · 楼前林荫路"}),
                ("engineering-avenue", "yunlin-corners", {"云林路口南", "大学路 · 云林路口"}),
                ("south-lane", "humanities", {title for _, title in POPULAR_SOUTH_STOPS[2:]}),
                ("humanities-hall", "econ", {title for _, title in ECON_STOPS}),
                ("bio-south-exit", "qinyuan", {title for _, title in QINYUAN_STOPS}),
                ("xinyuan", "xinyuan", {title for _, title in XINYUAN_STOPS}),
                ("bio-shuttle-stop", "shuttle", {title for _, title in SHUTTLE_STOPS}),
                ("south-avenue-junction", "west-second-gate", {title for _, title in WEST_GATE_STOPS}),
            ]:
                if page.evaluate("location.hash") == f"#{start}":
                    # Re-enter the same start after the previous walk moved the camera away.
                    page.reload(wait_until="domcontentloaded")
                else:
                    page.goto(url + "#" + start)
                page.wait_for_function("id=>[...document.querySelectorAll('select')].some(s=>s.value===id)", arg=start,
                                       timeout=90000)
                wait_for_view()
                visited = page.evaluate(WALK_POPULAR_ROUTE, route)
                assert titles <= set(visited), visited
        assert not errors, errors


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("--channel", choices=("chrome", "msedge"), default="chrome")
    channel = parser.parse_args().channel
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(StaticFiles, directory=SITE)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as play:
                browser = play.chromium.launch(channel=channel, args=["--enable-unsafe-swiftshader"])
                check(browser, f"http://127.0.0.1:{server.server_port}/", mobile=False)
                print("Desktop HTTP walkthrough passed", flush=True)
                check(browser, (SITE / "index.html").as_uri() + "?orientation=portrait", mobile=True)
                browser.close()
        finally:
            server.shutdown()
    print("Desktop HTTP and 390 px offline touch checks passed, including library floors 1–3, Hydro, Humanities, the campus gates and their walking routes.")
