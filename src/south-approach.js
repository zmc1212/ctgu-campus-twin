(() => {
  const T=window.THREE,{lerp,smoothstep}=T.MathUtils;
  const {makeCorridor,beside,mesh,strip,patch}=window.CampusGeometry;
  const campus=window.CAMPUS,gate=window.CampusSouthGate;
  const library=campus.buildings.find(b=>b.id==="library");
  const inPlan=([x,z])=>[x-library.x,z-library.y];
  const [gateX,gateZ]=inPlan(campus.southGate);
  const gateCos=Math.cos(gate.bearing),gateSin=Math.sin(gate.bearing);
  const gatePoint=(u,s)=>[gateX+u*gateCos+s*gateSin,gateZ-u*gateSin+s*gateCos];
  const gateLocal=(x,z)=>[(x-gateX)*gateCos-(z-gateZ)*gateSin,(x-gateX)*gateSin+(z-gateZ)*gateCos];
  const route=(id)=>campus.roads.find(road=>road.id===id).points;
  const avenueLevels=[[357,.038],[365,.51],[379,2.27],[400,4.61],[420,5.92],[451,7.76],
    [486,9.81],[524,12.01],[547,13.4],[571,14.82],[584,15.38],[599,15.81],[618,16.15],[634,16.46]];
  const qinyuanLevels=[[272.7,.59],[286,.58],[313,.98],[343,1.57],[367,2.5],
    [389,3.81],[403,4.72],[414,5.32]];
  const field={x:-51.8,z:350.7,y:4.12,rx:25.55,rz:47.55,straight:22};
  const elevation=window.CampusModel.elevationAt,datum=elevation(library.x-45,library.y);
  const survey=(x,z)=>(elevation(x+library.x,z+library.y)-datum)/1.86;

  function terrainBase(x,z){
    const raw=lerp(-.085,survey(x,z),smoothstep(z,276,318))-.13;
    const radius=Math.hypot((x-field.x)/field.rx,(z-field.z)/field.rz);
    return lerp(field.y-.085,raw,smoothstep(radius,1.01,1.22));
  }

  function along(levels,z){
    const i=levels.findIndex(([v])=>v>z);
    if(i<0)return levels.at(-1)[1];
    if(!i)return levels[0][1];
    const [a,b]=levels[i-1],[c,d]=levels[i];
    return lerp(b,d,(z-a)/(c-a));
  }
  const mainGrade=z=>along(avenueLevels,z);
  const atGate=z=>1-smoothstep(Math.abs(z-gateZ),14,38);
  const widthMain=p=>4.73+.57*atGate(p.z)-2.72*smoothstep(p.z,575,606);
  const widthLink=p=>lerp(.81,2.52,smoothstep(p.s,2,15));
  const footWidth=(p,main)=>main?2.14+(9.09-.24*Math.abs(p.tx))*atGate(p.z):lerp(1.48,1.92,smoothstep(p.s,8,24));
  const curbTop=(p,drop)=>p.y+.092*(1-drop)+.007;

  const main=makeCorridor([[722.5,910],...route("university-road").filter(p=>p[1]>910)].map(inPlan),(_x,z)=>mainGrade(z));
  const link=makeCorridor(route("qinyuan-link").map(inPlan),(x,z,t)=>{
    const end=1-smoothstep(t,.934,.997);
    return lerp(mainGrade(z)+.006,along(qinyuanLevels,z),end);
  });
  const life=window.CampusQinyuanLife.create({inPlan,link,beside,widthLink,makeCorridor,strip,patch,mesh,field});
  const westLevels=[[-241,2.92],[-232,3.02],[-219,3.47],[-198,3.60],[-175,4.05],[-161,4.59],[-159,4.61]];
  const west=makeCorridor(route("south-avenue-west-link").map(inPlan),(x,z,t)=>
    lerp(mainGrade(z),along(westLevels,x),smoothstep(t,.02,.12)));
  const newRoad=makeCorridor(route("new-university-road").filter(p=>p[1]>=868 && p[1]<=1038).map(inPlan),
    (x,z)=>lerp(2.97+.017*(z-376),survey(x,z)-.10,smoothstep(Math.abs(z-376),12,42)));
  const linkJunction=main.nearest(...inPlan(route("qinyuan-link").at(-1)));
  const qinyuanEntries=[43,84,121];
  const avenueEntries=[linkJunction.s,linkJunction.s+85,linkJunction.s+124];
  const campusCross=linkJunction.s+8.2;
  const junctionDrop=(s,openings,inner,outer)=>openings.reduce((v,n)=>Math.max(v,1-smoothstep(Math.abs(n-s),inner,outer)),0);
  const linkDrop=p=>Math.max(1-smoothstep(p.s,2,8),junctionDrop(p.s,qinyuanEntries,1.56,3.33),
    junctionDrop(p.s,life.crossingStations,1.31,3.26));
  function westOpening(p){
    if(Math.abs(p.s-linkJunction.s)>10.4)return 0;
    const q=west.nearest(...beside(p,-widthMain(p)));
    return q ? 1-smoothstep(Math.abs(q.d),westGate.width(q)-.08,westGate.width(q)+1.28) : 0;
  }
  const mainDrop=(p,side)=>side>0?Math.max(junctionDrop(p.s,avenueEntries,1.76,3.9),
    1-smoothstep(Math.abs(p.z-gateZ+12.1),1.35,4.5),1-smoothstep(Math.abs(p.s-campusCross),.86,2.55)):
    Math.max(westOpening(p),junctionDrop(p.s,[avenueEntries[1]],2.0,4.3),1-smoothstep(Math.abs(p.s-campusCross),.86,2.55));
  const junctionEnd=p=>p.s>link.length-22;
  const mainWidth=p=>widthMain(p)+footWidth(p,true);
  const linkWidth=p=>widthLink(p)+footWidth(p,false);
  const mainFoot=(p,d)=>p.z<(d<0?565.1:572.1);
  const westGate=window.CampusWestSecondGate.create({path:west,city:newRoad,beside,makeCorridor,strip,mesh,stop,
    levelAt:(p,x,z)=>{
      const a=p.s<24?main.nearest(x,z):null;
      return a?lerp(a.y,p.y,smoothstep(Math.abs(a.d),mainWidth(a)-.07,mainWidth(a)+7.6)):p.y;
    },
    mainRoadAt:(x,z)=>{
      const p=main.nearest(x,z);
      return p && Math.abs(p.d)<widthMain(p)+.02 ? p.y : null;
    },
    mainWalkAt:(x,z)=>{
      const p=main.nearest(x,z);
      return p && Math.abs(p.d)<=mainWidth(p) ? curbTop(p,mainDrop(p,Math.sign(p.d))) : null;
    },
  });

  function gateObstacle(x,z){
    if(Math.abs(z-gateZ)>20)return false;
    const [u,s]=gateLocal(x,z);
    for(const p of gate.lodges){
      const a=Math.abs(u-p.u),b=Math.abs(s-p.s),w=p.width/2-.34,d=p.depth/2-.40,r=p.radius-.27;
      if(a<w && b<d && Math.hypot(Math.max(0,a-w+r),Math.max(0,b-d+r))<r)return true;
    }
    const side=u>0?1:-1;
    if(Math.abs(s-gate.postLine(side))>.43)return false;
    return (side>0?gate.eastPosts:gate.westPosts).some(c=>Math.abs(u-c)<.158);
  }

  function create(bio){
    function footHeight(p,road){
      return road===main?curbTop(p,mainDrop(p,Math.sign(p.d))):curbTop(p,linkDrop(p));
    }
    function height(x,z){
      if(z<271.8 || z>634)return null;
      const a=main.nearest(x,z),b=link.nearest(x,z),w=west.nearest(x,z);
      if(a && Math.abs(a.d)<widthMain(a))return a.y;
      if(b && Math.abs(b.d)<widthLink(b))return b.y+.008;
      if(w && Math.abs(w.d)<westGate.width(w))return westGate.height(w,x,z);
      if(a && mainFoot(a,a.d) && Math.abs(a.d)<=mainWidth(a))return footHeight(a,main);
      if(b && Math.abs(b.d)<=linkWidth(b))return footHeight(b,link);
      return life.height(x,z)??westGate.height(w,x,z);
    }
    function canWalk(x,z){
      if(z<271.8 || z>gateZ+23.8 || gateObstacle(x,z))return false;
      const a=main.nearest(x,z),b=link.nearest(x,z);
      if(a && mainFoot(a,a.d)){
        const d=Math.abs(a.d),w=widthMain(a);
        if(d<w+.10)return d>w-.08 || Math.abs(a.s-campusCross)<.87;
        if(d<mainWidth(a)-.11)return true;
      }
      if(westGate.canWalk(west.nearest(x,z),x,z))return true;
      if(life.region(x,z))return true;
      if(!b)return false;
      const d=Math.abs(b.d),w=widthLink(b);
      if(d>linkWidth(b)-.075)return false;
      if(b.s<18)return true;
      if(Math.abs(b.s-95)<.86 || life.isCrossing(b))return true;
      return d>w+.10 && (!junctionEnd(b) || !a || a.d>w+.12);
    }
    function region(x,z){
      if(!canWalk(x,z))return null;
      const a=main.nearest(x,z);
      if(a && Math.abs(a.d)<=mainWidth(a)){
        const [,s]=gateLocal(x,z);
        if(z>gateZ-8)return s>=5.1?"south-gate-outside":"south-gate";
        return a.s<linkJunction.s+18?"south-avenue-junction":"nanyuan-walk";
      }
      const westPlace=westGate.region(west.nearest(x,z),x,z);
      if(westPlace)return westPlace;
      const studentPlace=life.region(x,z);
      if(studentPlace)return studentPlace;
      const b=link.nearest(x,z);
      if(!b)return null;
      if(b.s<21)return "bio-south-exit";
      if(b.s<134)return "qinyuan-walk";
      return b.s>link.length-27?"south-avenue-junction":"south-field-corner";
    }
    function verge(x,z,raw,outer=false){
      if(z<269 || z>653 || x< -278 || x>124)return raw;
      const p=main.nearest(x,z),q=link.nearest(x,z),w=west.nearest(x,z),city=newRoad.nearest(x,z);
      const corner=westGate.corner.nearest(x,z);
      let trimmed=raw;
      for(const [c,extent,clearance=.176] of [[p,p?mainWidth(p):0],[q,q?linkWidth(q):0],
        [w,w?westGate.outer(w):0],[city,westGate.cityOuter,outer?1.15:.176],
        [corner,corner?westGate.cornerWidth(corner):0]]){
        if(!c)continue;
        const gap=Math.sqrt(c.error)-extent,margin=outer?12.0:2.3;
        trimmed=Math.min(trimmed,lerp(c.y-clearance,raw,smoothstep(gap,margin,margin+(outer?11.0:9.5))));
      }
      const plaza=bio.height(x,z);
      const studentGround=life.cut(x,z,trimmed,outer);
      const level=plaza===null?studentGround:Math.min(studentGround,plaza-.085);
      return window.CampusXilingJunction?.cut(x,z,level,outer?7.5:0)??level;
    }
    function ground(x,z,local){
      if(z<269 || z>653 || x< -278 || x>124)return local??terrainBase(x,z);
      const raw=local==null?terrainBase(x,z):lerp(local,terrainBase(x,z),smoothstep(z,343,363));
      return verge(x,z,raw);
    }
    return {height,canWalk,region,verge,ground};
  }

  function stop(path,s,d,far,aim,place,hint){
    const p=path.row(s),q=path.row(s+far),[x,z]=beside(p,d),[a,b]=beside(q,aim);
    return {place,hint,section:"river",x,z,look:[a,q.y+1.06,b]};
  }
  const gateStation=(u,s,a,b,place,hint)=>{
    const [x,z]=gatePoint(u,s),[tx,tz]=gatePoint(a,b);
    return {place,hint,section:"river",x,z,look:[tx,mainGrade(tz)+1.30,tz]};
  };
  const fieldCorner=stop(link,154,3.54,19,3.18,"沁苑运动场 · 南侧路口","沿人行道向西，到东南角过路可走进运动场");
  fieldCorner.look=[-31,4.97,386.7];
  const avenueJunction=stop(link,link.length-13.0,3.61,12.8,4.0,"大学路 · 南段路口","沿东侧人行道向南可去南门，过斑马线向西可沿求学路去西二门");
  const turnView=main.row(campusCross+4.9),[turnX,turnZ]=beside(turnView,1.55);
  avenueJunction.look=[turnX,turnView.y+.98,turnZ];
  const stops={
    "bio-south-exit":stop(link,8,1.36,15,3.35,"生材楼 · 南侧出口","从石板前场转下坡，沿浅灰色路缘接到沁苑人行道"),
    "qinyuan-walk":stop(link,57,3.53,17,2.70,"沁苑 · 树荫人行道","回头至导向牌可去食堂和学生公寓，往南接沁苑运动场"),
    ...life.stops,
    "south-field-corner":fieldCorner,
    "south-avenue-junction":avenueJunction,
    ...westGate.stops,
    "nanyuan-walk":stop(main,linkJunction.s+76,6.03,16,5.74,"大学路 · 南苑人行道","沿南苑一侧往南，坡顶能看到两座白色圆角门房"),
    "south-gate":gateStation(7.96,-8.7,8.14,5.4,"三峡大学 · 南门入口","沿圆角门房旁的人行通道穿过，门外可以回望分车岛与两侧檐口"),
    "south-gate-outside":gateStation(7.21,19.4,.68,.24,"三峡大学 · 南门外回望","转身沿门外行道树旁的灰砖人行道，可走到西陵二路转角"),
  };

  function laneSurfaces(group,site,m){
    const road=m.asphalt.clone();road.name="南段细粒沥青";road.color.setHex(0xb2b0aa);road.side=T.DoubleSide;
    const gateAsphalt=road.clone();gateAsphalt.color.setHex(0x888984);
    const pavers=new T.MeshStandardMaterial({name:"南段灰色人行道砖",color:0xa5a29a,side:T.DoubleSide,
      map:m.stone.map,roughness:.93});
    pavers.onBeforeCompile=s=>{
      s.vertexShader="varying vec2 sitePavers;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nsitePavers=position.xz;");
      s.fragmentShader="varying vec2 sitePavers;\n"+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        vec2 tiles=sitePavers*vec2(2.59,2.96);
        tiles.x+=mod(floor(tiles.y),2.)*.5;
        vec2 cell=floor(tiles),uvs=fract(tiles),aa=max(fwidth(tiles),vec2(.0001));
        vec2 joint=min(uvs,1.-uvs)/aa;
        float fade=1.-smoothstep(.3,1.55,max(aa.x,aa.y));
        float split=1.-smoothstep(.07,.90,min(joint.x,joint.y));
        float shade=fract(sin(dot(cell,vec2(47.8,113.5)))*43758.5);
        diffuseColor.rgb*=1.+fade*(.14*shade-.055-.24*split);`);
    };
    const curb=new T.MeshStandardMaterial({name:"浅灰花岗岩侧石",color:0xb2b0a7,roughness:.92,side:T.DoubleSide});
    const tactile=new T.MeshStandardMaterial({name:"路缘口棕灰色止步砖",color:0xa3946c,roughness:.93,side:T.DoubleSide});
    const white=new T.MeshStandardMaterial({name:"南段白色道路标线",color:0xd9d8c8,roughness:.92,side:T.DoubleSide});
    const yellow=white.clone();yellow.name="大学路南段中心黄线";yellow.color.setHex(0xc79137);
    const roadway=(p,d)=>p.y+.006-.010*Math.abs(d)/7;
    const mainCurb=(p,d)=>curbTop(p,mainDrop(p,Math.sign(d)));
    const linkCurb=p=>curbTop(p,linkDrop(p));
    const atY=(x,z)=>site.height(x,z)??mainGrade(z);
    for(const [path,width,outer,floor,name] of [[main,widthMain,mainWidth,mainCurb,"大学路南段"],
      [link,widthLink,linkWidth,linkCurb,"沁苑与运动场支路"]]){
      const isMain=path===main,rows=path.samples;
      const asphalt=(p,d,i,x,z)=>{
        if(isMain)return roadway(p,d);
        const a=main.nearest(x,z);
        return a && Math.abs(a.d)<widthMain(a)+.04?Math.min(roadway(p,d),a.y-.020):roadway(p,d)+.008;
      };
      strip(group,name+"沥青面",rows,p=>-width(p),width,asphalt,road);
      for(const side of [-1,1]){
        // The west curb ends at the slip road. The east pavement hands off to the city sidewalk.
        const walkRows=isMain?rows.filter(p=>mainFoot(p,side)):rows;
        const edge=p=>side*width(p),outside=p=>side*outer(p);
        const surface=(p,d,i,x,z)=>{
          if(!isMain && p.s<4)return floor(p,d)-.028;
          if(isMain){
            const l=link.nearest(x,z),w=west.nearest(x,z);
            if((side>0 && l && Math.abs(l.d)<widthLink(l)) || (side<0 && w && Math.abs(w.d)<westGate.width(w)))
              return Math.min(floor(p,d),atY(x,z)-.021);
          }else if(junctionEnd(p)){
            const a=main.nearest(x,z);
            if(a && Math.abs(a.d)<widthMain(a))return a.y-.028;
          }
          return floor(p,d);
        };
        const walkStart=p=>edge(p)+side*.13;
        if(isMain){
          strip(group,name+"人行道",walkRows,walkStart,p=>side*Math.min(outer(p),width(p)+2.15),surface,pavers);
          const apron=walkRows.filter(p=>Math.abs(p.z-gateZ)<=38);
          strip(group,"南门行人等候区黑色铺面",apron,p=>side*(width(p)+2.12),outside,
            (p,d,i,x,z)=>surface(p,d,i,x,z)+.009,gateAsphalt);
        }else strip(group,name+"人行道",rows,walkStart,outside,surface,pavers);
        strip(group,name+"路缘立面",walkRows,edge,edge,(p,d,i,x,z)=>i?surface(p,d,i,x,z):asphalt(p,d,i,x,z)-.057,curb);
        strip(group,name+"路缘石压顶",walkRows,edge,walkStart,surface,curb);
      }
    }
    westGate.build(group,{road,pavers,curb,white,grass:m.grass},site.ground);
    const cap=(path,s0,s1,d0,d1,material,name,offset=.004,profile=null)=>{
      const a=path.row(s0),b=path.row(s1);
      patch(group,name,[beside(a,d0),beside(a,d1),beside(b,d1),beside(b,d0)],
        (x,z)=>(profile?profile(x,z):atY(x,z))+offset,material);
    };
    const painted=(path,intervals,offset,material,name)=>{
      const pos=[],uv=[];
      for(const [a,b,d,w] of intervals){
        const p=path.row(a),q=path.row(b),vertices=[beside(p,d),beside(p,d+w),beside(q,d+w),beside(q,d)];
        if(p===q)continue;
        for(const i of [0,1,2,0,2,3]){
          const [x,z]=vertices[i];pos.push(x,atY(x,z)+offset,z);uv.push(x/2.55,z/2.55);
        }
      }
      if(pos.length)mesh(group,name,pos,uv,material);
    };
    const lines=[],center=[],cross=[];
    for(let s=3;s<main.length-5;s+=3.6){
      if(Math.abs(s-linkJunction.s)<7.6)continue;
      if(Math.abs(main.row(s).z-gateZ)>14)center.push([s,s+1.54,-.045,.09]);
      if(widthMain(main.row(s+1.46))>2.68){
        for(const side of [-1,1])lines.push([s,s+1.46,side*2.57-.035,.07]);
      }
    }
    for(let s=2;s<main.length-4;s+=.82){
      if(Math.abs(s-linkJunction.s)<5.5)continue;
      for(const side of [-1,1]){
        const d=side*(widthMain(main.row(s))-.14);
        lines.push([s,s+.82,d-.029,.058]);
      }
    }
    for(let d=-4.37;d<4.55;d+=.44)cross.push([campusCross-.93,campusCross+.93,d,.245]);
    painted(main,lines,.018,white,"大学路南段边线与车道线");
    painted(main,center,.018,yellow,"大学路南段黄色中心线");
    painted(main,cross,.022,white,"大学路南段人行横道");
    for(const side of [-1,1]){
      const edge=side*widthMain(main.row(campusCross));
      cap(main,campusCross-.87,campusCross+.87,edge+side*.19,edge+side*.53,tactile,"过街坡口触感砖",.008);
    }
    const branchCross=[];
    for(let d=-2.27;d<2.35;d+=.38)branchCross.push([94.1,96.0,d,.216]);
    painted(link,branchCross,.022,white,"沁苑支路人行横道");
    for(const s of life.crossingStations){
      const p=link.row(s);
      for(const side of [-1,1]){
        const d=side*widthLink(p);
        cap(link,s-1.02,s+1.02,d+side*.18,d+side*.60,tactile,"沁苑平接路口止步砖",.010);
      }
    }
    for(const s of qinyuanEntries){
      const p=link.row(s),a=link.row(s-1.88),b=link.row(s+1.88),outer=linkWidth(p);
      patch(group,"沁苑宿舍支路开口",[beside(a,widthLink(p)),beside(a,outer+8.1),
        beside(b,outer+8.1),beside(b,widthLink(p))],(x,z)=>(site.height(x,z)??p.y+.047)+.009,road);
      cap(link,s-1.25,s+1.25,outer-.26,outer-.05,tactile,"宿舍支路止步砖",.016);
    }
    const driveway=main.samples.filter(p=>Math.abs(p.z-gateZ+12.1)<2.18);
    strip(group,"南门校内侧车行支口",driveway,p=>mainWidth(p)-.10,()=>20.1,
      (p,d,i)=>curbTop(p,mainDrop(p,1))+.012+(i?.064:0),gateAsphalt);
    for(const side of [-1,1]){
      const s=side>0?-8.9:10.2;
      for(const u of [side*1.3,side*3.97]){
        const dir=-side;
        const arr=[[-.083,-.82],[.083,-.82],[.083,.09],[.264,.09],[0,.72],[-.264,.09],[-.083,.09]];
        patch(group,"南门车行箭头",arr.map(([x,z])=>gatePoint(u+x,s+dir*z)),
          (x,z)=>atY(x,z)+.019,white);
      }
    }
  }

  function trees(){
    const items=[];
    for(const [path,width,stride,length] of [[main,mainWidth,7.2,main.length-7],[link,linkWidth,6.9,link.length-12]]){
      for(let s=17,i=0;s<length;s+=stride+(Math.sin(i*3.92)+1)*.55,i++){
        const p=path.row(s),mainLine=path===main;
        for(const side of [-1,1]){
          if(mainLine && (p.z>gateZ+23 || Math.abs(p.z-gateZ)<16 || Math.abs(s-linkJunction.s)<6 || mainDrop(p,side)>.08))continue;
          if(!mainLine && (linkDrop(p)>.1 || (side<0 && p.z>342 && p.z<399 && i%3===0)))continue;
          const [x,z]=beside(p,side*(width(p)+.54+.24*Math.sin(i*2.5+side)));
          if(mainLine===false && junctionEnd(p) && (main.nearest(x,z)?.error??484)<66)continue;
          const w=west.nearest(x,z);
          if(w && Math.abs(w.d)<westGate.outer(w)+.4)continue;
          if(life.region(x,z))continue;
          items.push([x,z,5.7+2.04*(.5+.5*Math.sin(i*5.4+side)),2.35+.63*Math.sin(i*1.6+2*side),i%9===3?"ginkgo":"broadleaf"]);
        }
      }
    }
    for(const s of [15,24,34,42,52,64]){
      const p=west.row(s),[x,z]=beside(p,westGate.outer(p)+.76);
      items.push([x,z,4.4+.61*Math.sin(s),1.70+.34*Math.sin(s*.4),"broadleaf"]);
    }
    for(const [u,s,h,r] of [[-14,7,8.8,4.5],[-15.8,-7.8,8.6,3.8],[-11.9,-13.9,8.1,3.35],
      [14.9,-4.2,6.7,2.42],[16.0,7.8,8.5,3.8],[13.2,18.7,7.2,3.3],[-13.8,18.4,7.6,3.61]])
      items.push([...gatePoint(u,s),h,r,"broadleaf"]);
    return items;
  }

  function siteTerrain(group,site,materials){
    const terrain=new T.PlaneGeometry(413,362,122,115);terrain.rotateX(-Math.PI/2);
    const pos=terrain.attributes.position,uv=terrain.attributes.uv;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i)-67,z=pos.getZ(i)+455;
      pos.setXYZ(i,x,site.verge(x,z,terrainBase(x,z)),z);uv.setXY(i,x/2.55,z/2.55);
    }
    terrain.computeVertexNormals();
    const ground=new T.Mesh(terrain,new T.MeshStandardMaterial({name:"南片地表",color:0x5f7450,
      map:materials.grass.map,roughness:.98}));
    ground.name="南片步行坡地";ground.receiveShadow=true;group.add(ground);
  }

  function frontages(group,groundAt){
    const batch=window.CampusYifuBuilding.batch(group),{box,rod}=batch;
    const m=(name,color)=>new T.MeshStandardMaterial({name,color,roughness:.86});
    const walls=[m("南苑浅米外墙",0xb4ada0),m("沁苑灰米外墙",0xb2aba2),m("沿街浅砖端墙",0xbab9ab)];
    const roof=m("南区暗灰屋顶",0x747671),blue=m("南苑灰蓝坡屋面",0x626f88);
    const glass=m("公寓深色窗面",0x515e63),frame=m("公寓窗框",0xb4b5aa),tread=m("沿路灰砌石",0x8c887a);
    const pavement=m("南苑架空层铺地",0x7e7d72),metal=m("大学路灰色灯杆",0xb9c0be),lamp=m("灯具深灰饰面",0x61686a);
    const white=m("树干下段刷白",0xbab8ad),bollard=m("沿路深灰短柱",0x5b605a);
    const grate=m("校园道路雨水篦",0x5e605a),soil=m("行道树穴土面",0x766b54);
    const leaves=new T.IcosahedronGeometry(1,1),green=[m("路边绿篱",0x4f6a39),m("路边低灌木",0x455e35)];
    const rows=campus.buildings.filter(b=>b.kind==="housing" && b.y>852 && ((b.x>900 && b.x<1020 && b.y<960) || (b.x>628 && b.x<744 && b.y>967)) &&
      !(b.x>669 && b.x<730 && b.y>=1092) && !(b.x===929 && b.y===870));
    const fronts=[...rows,{x:776,y:984,w:27,d:15,h:12},
      {x:792,y:1006,w:42,d:14,h:13},{x:706,y:1080,w:22,d:25,h:11,angle:11}];
    for(const [i,b] of fronts.entries()){
      const [x,z]=inPlan([b.x,b.y]),angle=-(b.angle??0)*Math.PI/180;
      const p=main.nearest(x,z),q=link.nearest(x,z);
      if((p && Math.abs(p.d)<widthMain(p)+b.w*.46-1.3) || (q && Math.abs(q.d)<widthLink(q)+b.w*.32-1.7))continue;
      const base=Math.min(groundAt(x,z),siteLevelNear(p,q,survey(x,z)-.1)+.85),h=Math.min(b.h*.82,11.3);
      const point=(u,v)=>[x+u*Math.cos(angle)+v*Math.sin(angle),z-u*Math.sin(angle)+v*Math.cos(angle)];
      const set=(mat,u,y,v,w,height,d,roll=0)=>{const [cx,cz]=point(u,v);box(mat,cx,base+y,cz,w,height,d,angle,roll);};
      set(walls[i%3],0,h/2-.26,0,b.w,h+.54,b.d);
      set(i%3===1?blue:roof,0,h+.086,0,b.w+.29,.24,b.d+.25);
      if(b.x<746 && i%3!==0){
        const pane=new T.BoxGeometry(1,1,1);
        for(const side of [-1,1]){
          const [cx,cz]=point(0,side*b.d*.255);
          batch.put(pane,blue,[cx,base+h+.32,cz],[b.w+.28,.14,b.d*.56],[side*.120,angle,0]);
        }
      }
      for(let y=1.33;y<h-.7;y+=1.66){
        for(const side of [-1,1]){
          for(let u=-b.w*.5+1.0;u<b.w*.5-.64;u+=1.36){
            set(frame,u,y,side*(b.d/2+.038),.96,.97,.068);
            set(glass,u,y+.034,side*(b.d/2+.082),.83,.819,.035);
            set(frame,u+.092,y+.034,side*(b.d/2+.112),.033,.82,.031);
            if(i%4===2)set(walls[i%3],u,y-.58,side*(b.d/2+.195),1.03,.08,.40);
          }
          set(walls[(i+1)%3],0,y-.66,side*(b.d/2+.043),b.w+.03,.10,.107);
          for(let v=-b.d/2+1.27;v<b.d/2-.82;v+=2.34){
            set(frame,side*(b.w/2+.020),y,v,.064,1.02,1.15);
            set(glass,side*(b.w/2+.061),y+.031,v,.034,.84,.97);
            set(frame,side*(b.w/2+.081),y+.031,v+.08,.027,.85,.039);
          }
        }
      }
      set(pavement,0,.002,b.d*.5+.06,b.w+.25,.08,.65);
    }
    for(const path of [main,link]){
      const isMain=path===main;
      for(let s=isMain?13:25,i=0;s<path.length-7;s+=isMain?14.2:16.4,i++){
        const p=path.row(s),side=i%2?-1:1,d=side*((isMain?mainWidth(p):linkWidth(p))+.10);
        if(isMain && (Math.abs(p.z-gateZ)<30 || Math.abs(s-linkJunction.s)<5))continue;
        const [x,z]=beside(p,d),y=groundAt(x,z),[nx,nz]=beside(p,d-side*1.07);
        rod(metal,[x,y-.09,z],[x,y+4.1,z],.043);
        rod(metal,[x,y+4.1,z],[nx,y+4.78,nz],.030);
        box(lamp,nx,y+4.75,nz,.31,.087,.148);
      }
    }
    for(const [x,z] of trees()){
      const y=groundAt(x,z);
      rod(white,[x,y-.034,z],[x,y+.56,z],.126);
      box(soil,x,y+.016,z,.50,.043,.61);
    }
    for(const [path,width,positions] of [[link,widthLink,qinyuanEntries],[main,widthMain,[campusCross+2.1,linkJunction.s+36,linkJunction.s+83,linkJunction.s+119]]]){
      for(const s of positions){
        const p=path.row(s),d=width(p)-.19,[x,z]=beside(p,d),angle=Math.atan2(p.tx,p.tz);
        box(grate,x,p.y+.013,z,.30,.019,.80,angle);
        for(let i=0;i<6;i++){
          const offset=(i-2.5)*.10;
          box(bollard,x+p.tx*offset,p.y+.025,z+p.tz*offset,.255,.008,.035,angle);
        }
      }
    }
    for(const [path,width,s0,s1,side] of [[link,linkWidth,35,59,-1],[link,linkWidth,144,169,-1],
      [link,linkWidth,194,214,-1],[main,widthMain,70,93,1],[main,widthMain,146,177,-1]]){
      for(let s=s0;s<s1;s+=.92){
        const p=path.row(s),extent=width(p)+footWidth(p,path===main);
        const [x,z]=beside(p,side*(extent+1.19+.15*Math.sin(s*.7))),h=.35+.10*Math.sin(s*2.3);
        batch.put(leaves,green[Math.floor(s)%3===0?1:0],[x,groundAt(x,z)+h*.50,z],[.66,h,.64],[0,s*.87,.05]);
      }
    }
    for(const [u,s] of [[-14.1,15.0],[14.2,12.2],[12.6,-12.1],[-15,-14]]){
      const [x,z]=gatePoint(u,s),q=gatePoint(u-Math.sign(u)*2.44,s-1.45),y=groundAt(x,z);
      rod(metal,[x,y-.15,z],[x,y+4.43,z],.050);
      rod(metal,[x,y+4.43,z],[lerp(x,q[0],.28),y+5.02,lerp(z,q[1],.28)],.040);
      rod(metal,[lerp(x,q[0],.28),y+5.02,lerp(z,q[1],.28)],[q[0],y+5.28,q[1]],.033);
      box(metal,q[0],y+5.28,q[1],.34,.09,.17,gate.bearing);
    }
    for(const [u,s] of [[7.06,16.5],[7.06,17.5],[7.06,18.5],[-7.13,13.0],[-7.13,14.0]]){
      const [x,z]=gatePoint(u,s),y=mainGrade(z)+.097;box(bollard,x,y+.22,z,.12,.46,.12);
    }
    const retainingX=30.8;
    for(let z=287.5;z<309;z+=1.65){
      const y=groundAt(retainingX,z);
      box(tread,retainingX,y+.21,z,.67,.58,1.63);
      box(walls[2],retainingX,y+.535,z,.78,.08,1.65);
    }
    batch.flush();
  }
  function siteLevelNear(a,b,original){
    const c=!a?b:!b || a.error<b.error?a:b;
    return c?c.y+.025*Math.sqrt(c.error):original;
  }

  function* build(scene,materials,site){
    const group=new T.Group();group.name="生材楼至南门沿线";scene.add(group);
    const groundAt=(x,z)=>site.ground(x,z);
    siteTerrain(group,site,materials);
    yield;
    laneSurfaces(group,site,materials);
    yield;
    frontages(group,groundAt);
    yield;
    life.build(group,materials);
    const grade=mainGrade(gateZ);
    const gateModel=gate.model({level:(u,s)=>mainGrade(gatePoint(u,s)[1])-grade+(Math.abs(u)>5.36?.098:0)});
    gateModel.position.set(gateX,grade,gateZ);gateModel.rotation.y=gate.bearing;group.add(gateModel);
  }
  function shadowTarget(x,z){
    return z>284 && (main.nearest(x,z)||link.nearest(x,z)||west.nearest(x,z)||newRoad.nearest(x,z)||life.region(x,z))?
      [Math.round(x/24)*24,Math.round(z/24)*24]:null;
  }
  window.CampusSouthApproach={create,build,stops,trees,shadowTarget,main,link,westGate,life,widthMain,widthLink,beside,gatePoint,gateLocal,
    makeCorridor,mainGrade,strip,patch};
})();
