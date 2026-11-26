# 三峡大学校园数字孪生场景

- 入口为根目录 `index.html`，双击支持 `file://`。也可在站点目录执行 `python -m http.server 8128 --bind 127.0.0.1`，再打开 `http://127.0.0.1:8128/`。运行时全部资源来自本站目录，无需安装依赖或联网。
- `data/campus.js` 保存平面图坐标，X 向东、Y 向南。`src/model.js` 将地形、建筑、水系、道路和运动场转为 3D 几何。`src/app.js` 负责定位、视角、图层、微缩地图和路线导览。Three.js 与 OrbitControls 的 MIT 许可见 `vendor/LICENSE-threejs.txt`。
- 场景依据[三峡大学 2021 版校园规划总平面图](https://xjc.ctgu.edu.cn/info/1151/2902.htm)重画，结合[校园风光](https://eng.ctgu.edu.cn/info/1011/1072.htm)与[三峡大学校园通勤车线路](https://xyh.univs.cn/a/xyh_xyh_sxdx/260418/2038705.shtml?source=xyh)核对已知地标。图层为展示级，建筑高度、地形配准和路线形状为近似值。导览只用于浏览场景。
- 高程来自 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)（2026-11-26 获取），[数据许可与归属](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)。通过 [OpenStreetMap 社区记录的大学生体育馆位置](https://www.openstreetmap.org/way/627453493)将高程与校内图近似对齐。具备 Pillow 时，在站点目录执行 `python tools/sample_elevation.py` 可重新采样并生成 `data/elevation.js`。
- 浏览器验收动作：在双击和 HTTP 入口分别等场景加载，拖动并缩放。切换俯视、点「图书馆」并查看选中详情；关闭水系时溪流与湖面同时隐藏，再打开恢复；按下一站、播放与暂停核对地标、镜头、路线状态同步。约 390px 宽时确认地图、视角开关与地标列表都可访问。
