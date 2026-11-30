(() => {
  const T=window.THREE,{lerp,smoothstep}=T.MathUtils;
  const library=window.CAMPUS.buildings.find(b=>b.id==="library");
  const point=([x,z])=>[x-library.x,z-library.y];
  const [crossA,crossB]=[[995.3,637.8],[1005.6,653.0]].map(point);
  const crossLength=Math.hypot(crossB[0]-crossA[0],crossB[1]-crossA[1]);
  const tx=(crossB[0]-crossA[0])/crossLength,tz=(crossB[1]-crossA[1])/crossLength;
  const crossingPoint=(s,d=0)=>[crossA[0]+tx*s+tz*d,crossA[1]+tz*s-tx*d];
  const crossingDistance=(x,z)=>Math.abs((x-crossA[0])*tz-(z-crossA[1])*tx);
  const title="校园通勤车停靠站点";
  const lines=["#b8463d","#368354","#315fa5"];
  const material=(name,color,opt={})=>new T.MeshStandardMaterial({name,color,roughness:.89,...opt});

  function makeSign(group,station,ground){
    const {name,destinations,post,view}=station;
    const canvas=document.createElement("canvas");canvas.width=1024;canvas.height=696;
    const ctx=canvas.getContext("2d");
    const font=(size,weight=500)=>ctx.font=`${weight} ${size}px 'Microsoft YaHei','Noto Sans SC',sans-serif`;
    ctx.fillStyle="#f7f8f5";ctx.fillRect(0,0,1024,696);
    ctx.fillStyle="#376a55";ctx.beginPath();ctx.arc(95,78,39,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#f7f8f5";font(46,800);ctx.fillText("站",72,96);
    ctx.fillStyle="#26332e";font(50,750);ctx.fillText(title,154,94);
    ctx.fillStyle="#9c342f";font(68,750);ctx.fillText(name,57,201,909);
    ctx.strokeStyle="#c9d0ca";ctx.lineWidth=2;
    destinations.forEach((destination,index)=>{
      const y=236+index*108;
      ctx.beginPath();ctx.moveTo(59,y);ctx.lineTo(965,y);ctx.stroke();
      ctx.fillStyle=lines[index];ctx.fillRect(60,y+21,141,63);
      ctx.fillStyle="#fff";font(37,740);ctx.fillText(`${index+1}号线`,75,y+65);
      ctx.fillStyle="#333d37";font(34);ctx.fillText("下一站",237,y+65);
      ctx.fillStyle="#1c3029";font(46,700);ctx.fillText(destination,367,y+67,585);
    });
    ctx.fillStyle="#638e9e";ctx.beginPath();ctx.moveTo(0,621);
    ctx.bezierCurveTo(190,543,412,699,658,636);ctx.quadraticCurveTo(902,566,1024,599);
    ctx.lineTo(1024,696);ctx.lineTo(0,696);ctx.fill();
    ctx.fillStyle="#a5cbd0";ctx.beginPath();ctx.moveTo(0,652);
    ctx.bezierCurveTo(246,582,415,709,700,646);ctx.quadraticCurveTo(918,603,1024,623);
    ctx.lineTo(1024,696);ctx.lineTo(0,696);ctx.fill();
    ctx.fillStyle="#315663";font(27,650);ctx.fillText("三峡大学 · 校园通勤",59,672);

    const y=ground(...post),yaw=Math.atan2(view[0]-post[0],view[1]-post[1]);
    const sign=new T.Group();sign.name=`${name}通勤站牌`;sign.position.set(post[0],y,post[1]);sign.rotation.y=yaw;
    group.add(sign);
    const frame=material("通勤站牌深灰支柱",0x424a48,{metalness:.25});
    const {box,flush}=window.CampusYifuBuilding.batch(sign);
    box(frame,0,.77,-.062,.085,1.54,.075);
    box(frame,0,1.50,0,1.393,.951,.062);
    box(frame,0,.035,0,.19,.070,.16);
    flush();
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const face=new T.Mesh(new T.PlaneGeometry(1.365,.930),new T.MeshBasicMaterial({map,toneMapped:false}));
    face.position.set(0,1.50,.035);face.name=`${name}通勤站线路图`;sign.add(face);
  }

  function create({junction,bio,humanities}){
    const {makeCorridor,strip}=window.CampusSouthApproach;
    const onPlan=(...coords)=>coords.map(point);
    const foodLane=junction.lanePoint(152.4,1,.60);
    const foodPoints=[...onPlan([918.3,828.10],[915.15,826.7],[911.3,824.5],[907.8,822.35],[905.20,820.50]),foodLane];
    const plazaPoints=[point([999.10,621.6]),point([999.10,628.9]),point([998.4,636.1]),crossingPoint(3.8),crossingPoint(7.5)];
    const eastPoints=[crossingPoint(13.0),crossingPoint(17.1),...onPlan([1007.6,651.9],[1011.2,649.0],[1014.0,647.2],[1016.2,645.25],[1017.75,644.1])];
    const food=makeCorridor(foodPoints,(_x,_z,t)=>lerp(bio.height(...foodPoints[0]),junction.height(...foodLane),t)+.006,.24);
    const plazaEnd=junction.height(...plazaPoints.at(-1));
    const plazaStart=humanities.height(...plazaPoints[0]);
    const plaza=makeCorridor(plazaPoints,(x,z,t)=>junction.height(x,z)??lerp(plazaStart,plazaEnd,smoothstep(t,.055,.97)),.25);
    const eastFloor=junction.height(...eastPoints[0]);
    const east=makeCorridor(eastPoints,(x,z,t)=>junction.height(x,z)??eastFloor+.061*smoothstep(t,0,.34),.24);

    const foodStop="bio-shuttle-stop",plazaStop="humanities-shuttle-stop",roadStop="yunshen-walk";
    const paths=[
      {path:food,width:()=>1.16,id:foodStop,name:"生材楼通勤站步道"},
      {path:plaza,width:p=>lerp(4.85,1.62,smoothstep(p.s,6.5,15.0)),id:plazaStop,name:"文科楼群南口步道"},
      {path:east,width:p=>lerp(1.11,2.03,smoothstep(p.s,8.7,16.1)),id:plazaStop,name:"文科楼群通勤站候车步道"},
    ];
    const stations=[
      {id:foodStop,name:"生材楼（沁苑食堂）",destinations:["文科楼群广场","工程训练中心","文科楼群广场"],
        post:point([905.56,821.65]),view:point([908.04,822.61]),path:food,section:"river",
        hint:"沿云深路上坡去文科楼群，往南去沁苑食堂"},
      {id:plazaStop,name:"文科楼群广场",destinations:["科技学院C1楼","生材楼","科技学院C1楼"],
        post:point([1016.45,646.05]),view:point([1013.77,647.47]),path:east,section:"humanities",
        hint:"过斑马线，沿中轴步道上坡到圆形广场"},
    ];

    function pathAt(x,z,margin=0){
      if(x<31 || x>153 || z<61 || z>273)return null;
      for(const entry of paths){
        const p=entry.path.nearest(x,z);
        if(p && Math.abs(p.d)<entry.width(p)-margin)return {...entry,p};
      }
      return null;
    }
    function height(x,z){
      const hit=pathAt(x,z);
      if(hit && !junction.onBranch(x,z))return hit.p.y;
      if(junction.offset(x,z)>=179 && junction.onBranch(x,z))return junction.height(x,z);
      return null;
    }
    function canWalk(x,z){
      if(stations.some(s=>Math.hypot(s.post[0]-x,s.post[1]-z)<.16))return false;
      const hit=pathAt(x,z,.10);
      if(hit && !junction.onBranch(x,z))return true;
      return junction.offset(x,z)>=179 && junction.onBranch(x,z) && junction.canWalk(x,z);
    }
    function region(x,z){
      if(!canWalk(x,z))return null;
      const hit=pathAt(x,z,.10);
      if(hit)return hit.id;
      return crossingDistance(x,z)<1.23 && z<99?plazaStop:roadStop;
    }
    function cut(x,z,raw,coarse=false){
      if(x<26 || x>217 || z<39 || z>278)return raw;
      if(coarse){
        // Lower the coarse grid across the mapped road corridor. Its triangles span more than a sidewalk.
        const inset=smoothstep(x,49,69)*(1-smoothstep(x,178,214))*smoothstep(z,38,67)*(1-smoothstep(z,202,237));
        raw=lerp(raw,Math.min(raw,-2.1),inset);
      }
      const u=junction.offset(x,z);
      if(u>182 && u<junction.branchEnd+1){
        const mid=junction.centre(u),edge=junction.lip(u,z<mid?-1:1);
        const gap=Math.abs(z-mid)-Math.abs(edge-mid)-junction.sideWidth(u,z<mid?-1:1);
        if(gap<15){
          const road=junction.height(...junction.world(u,mid));
          const blend=smoothstep(u,182,191)*(1-smoothstep(gap,coarse?4.5:1.75,14));
          if(road!==null){
            const below=road-(coarse?1.5:.20);
            raw=lerp(raw,coarse?Math.min(raw,below):below,blend);
          }
        }
      }
      for(const {path,width} of paths){
        const p=path.nearest(x,z);
        if(!p)continue;
        const extent=width(p);
        const weight=1-smoothstep(Math.abs(p.d),extent+(coarse?2.8:.42),extent+(coarse?9.6:2.1));
        const below=p.y-(coarse?1.5:.19);
        raw=lerp(raw,coarse?Math.min(raw,below):below,weight);
      }
      return raw;
    }

    const stops={};
    for(const station of stations){
      const {id,name,view,post,section,hint,path}=station;
      stops[id]={x:view[0],z:view[1],look:[post[0],path.nearest(...post).y+1.43,post[1]],place:`校园通勤 · ${name}站`,section,hint};
    }
    const roadView=junction.lanePoint(204,1,.68),roadAim=junction.lanePoint(217,1,.60);
    stops[roadStop]={x:roadView[0],z:roadView[1],look:[roadAim[0],junction.height(...roadAim)+.88,roadAim[1]],
      place:"云深路 · 沿溪上坡",section:"river",hint:"沿楼侧人行道上坡去文科楼群站"};

    const verge=[...Array.from({length:10},(_,i)=>[192+i*3.65,1]),[201,-1],[214,-1],[222,-1],
      [248,-1],[256,-1],[268,-1],[279,1]].map(([u,side],i)=>junction.lanePoint(u,side,1.78+.18*Math.sin(i)));
    const trees=[...verge,...onPlan([1006.3,622.4],[988.2,626],[1008.2,660.3],[1022.8,649.6],
      [969.2,699.3],[979.1,688.9],[980.4,674.8],[990.8,662.9],[943.8,712.8],[935.8,744.2],
      [951.5,694.5],[957.8,678.3],[962.4,668.6],[984.2,643.5])].map(([x,z],i)=>
      [x,z,4.7+1.43*Math.sin(.65+i*2.07)**2,1.81+.43*Math.cos(i*1.17),i%7===0?"ginkgo":"broadleaf"]);

    function frontages(group,ground){
      const {box,flush}=window.CampusYifuBuilding.batch(group);
      const wall=material("云深路沿线米灰墙面",0xb9b6a9),sill=material("教学楼灰白窗檐",0xb4b8b4);
      const pier=material("窗间浅色立柱",0xc5c2b5),glass=material("教学楼窗面",0x546866,{roughness:.39});
      const flat=material("云深路沿线暗色屋面",0x554f4b),brick=material("云深路沿线褐红屋面",0x78554b);
      for(const [px,pz,w,d,levels,roof] of [[950.7,634.2,39.8,11.2,5,flat],[934.2,660.1,43.4,11.4,5,flat],
        [922.4,685.8,36.5,12.5,4,flat],[897.8,713.1,42.6,12.1,5,flat],[900.1,738.8,46.8,12.1,4,flat],
        [1064,630.9,37.6,11.2,5,flat],[1035.4,654.9,26.3,10.1,4,brick],[1016.5,706.8,35.2,9.1,4,brick]]){
        const [x,z]=point([px,pz]),top=ground(x,z)+levels*1.52,base=ground(x,z)-.86;
        box(wall,x,(base+top)/2,z,w,top-base,d);
        box(roof,x,top+.073,z,w+.28,.22,d+.22);
        for(const side of [-1,1])for(let floor=0;floor<levels;floor++){
          const y=top-(floor+.56)*1.52,edge=z+side*d*.5;
          box(sill,x,y-.56,edge,w+.08,.114,.25);
          for(let u=-w/2+1.10;u<w/2-.74;u+=1.55){
            box(pier,x+u,y,edge+side*.046,1.26,1.03,.13);
            box(glass,x+u,y+.013,edge+side*.125,1.04,.834,.035);
            box(sill,x+u-.143,y+.013,edge+side*.146,.044,.84,.030);
          }
        }
      }
      flush();
    }

    function build(scene,m,ground){
      const group=new T.Group();group.name="云深路校园通勤步道";scene.add(group);
      const pavers=material("云深路站台灰色铺砖",0xb5afa3,{map:m.stone.map,side:T.DoubleSide});
      const plazaPavers=material("文科楼群南口浅灰石板",0xbab3a7,{map:m.stone.map,side:T.DoubleSide});
      for(const {path,width,name} of paths){
        // The verge joins the existing sidewalk. Leave its asphalt and ramps visible.
        strip(group,name,path.samples,p=>-width(p),width,(p,_d,_i,x,z)=>{
          const road=junction.height(x,z);
          return junction.onBranch(x,z)?(road??p.y)-.008:p.y+.007;
        },path===plaza?plazaPavers:pavers);
      }
      const mark=material("文科楼群过街白线",0xe1ddcc,{side:T.DoubleSide});
      for(let i=-3;i<=3;i++){
        const d=i*.34;
        const rows=Array.from({length:77},(_,j)=>{
          const [x,z]=crossingPoint(j*crossLength/76,d);
          return {x,z,tx,tz};
        }).filter(p=>junction.onRoad(p.x,p.z));
        if(rows.length<2)continue;
        strip(group,"文科楼群南口斑马线",rows,()=>-.105,()=>.105,(_p,_d,_i,x,z)=>junction.height(x,z)+.009,mark);
      }
      for(const station of stations)makeSign(group,station,(x,z)=>height(x,z)??ground(x,z));
      frontages(group,ground);
    }
    return {height,canWalk,region,cut,stops,trees,build};
  }

  window.CampusShuttleWalk={crossingDistance,create};
})();
