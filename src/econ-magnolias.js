// Spring magnolias and the raised window bay on the east side of the humanities complex.
window.CampusEconMagnolias={create(point,plaza){
  const T=window.THREE,{lerp,smoothstep}=T.MathUtils;
  const {makeCorridor,strip,patch}=window.CampusSouthApproach;
  const {batch}=window.CampusYifuBuilding;
  const [ox,oz]=point([1050.35,529.5]);
  const at=(u,v)=>[ox+u,oz+v];
  const left=-20.375,right=3.075,north=-5.925,south=5.925;
  const room=1.92,sill=north+.10,railZ=north+.55,entryHalf=.70,lowerEnd=.96;
  const stepFront=-2.28,run=.272,rise=.086,stepCount=3;
  const stepBack=stepFront-stepCount*run,level=plaza(...at(0,0))-.10;
  const pathGrade=(x,z)=>lerp(plaza(x,z)+.013,level,smoothstep(x,ox-20,ox+3));
  const path=makeCorridor([[1001.35,522.4],[1005.0,521.5],[1014.6,518.75],[1030.3,518.34],
    [1044.4,517.25],[1053.45,517.64],[1056.65,519.75]].map(point),pathGrade,.34);
  const pathHalf=(p)=>lerp(1.22,1.46,smoothstep(p.s,2,8));
  const apron={left:4.32,right:9.25,near:-10.55,far:1.80};
  const road={left:9.38,right:13.1,near:-17.1,far:8.7};
  const entryStart=4.58;
  const gardenTrees=[
    [-5.72,north-1.72,4.75,2.48,29],[-1.15,north-2.00,4.95,2.72,426],
    [3.32,north-1.42,4.38,2.22,278],[-3.43,north-3.33,3.23,1.49,792],
    [.32,north-3.23,3.28,1.77,908],[1.44,north-2.46,2.64,1.37,95],
  ];
  const inside=(x,z,a,b,c,d,margin=0)=>x>a+margin && x<b-margin && z>c+margin && z<d-margin;
  const hasApron=(u,v,m=0)=>inside(u,v,apron.left,apron.right,apron.near,apron.far,m);
  const stepTop=v=>rise*Math.min(stepCount,Math.max(0,Math.ceil((stepFront-v)/run)));
  function surface(x,z,margin=0){
    const u=x-ox,v=z-oz;
    if(inside(u,v,-room,room,railZ+.08,lowerEnd,margin))return level+stepTop(v);
    if(inside(u,v,-room+.25,entryStart,-entryHalf,entryHalf,margin))return level;
    if(hasApron(u,v,margin))return level;
    const p=path.nearest(x,z);
    return p && Math.abs(p.d)<pathHalf(p)-margin ? p.y : null;
  }
  const canWalk=(x,z)=>surface(x,z,.069)!==null;
  function region(x,z){
    if(!canWalk(x,z))return null;
    if(x<path.samples[0].x+4.2)return null;
    if(x<ox+1.97 && z>oz+railZ && z<oz+lowerEnd && x>ox-room)return "econ-window";
    return x>ox+3.30?"econ-magnolias":"econ-approach";
  }
  const outsideBox=(u,v,a,b,c,d)=>Math.max(a-u,u-b,c-v,v-d,0);
  function cut(x,z,raw,pad=0){
    const u=x-ox,v=z-oz;
    if(pad>0){
      // The campus elevation mesh has 18.75-unit cells. Drop their outer vertices below the local paving too.
      const distance=outsideBox(u,v,path.samples[0].x-ox,road.right,road.near,road.far);
      return Math.min(raw,lerp(level-.85,raw,smoothstep(distance,24,41)));
    }
    if(u<left-39 || u>19 || v<-24 || v>15)return raw;
    const p=path.nearest(x,z);
    if(p)raw=lerp(p.y-.20,raw,smoothstep(Math.sqrt(p.error),pathHalf(p)+.24,5.20));
    const court=outsideBox(u,v,apron.left,apron.right,apron.near,apron.far);
    const wing=outsideBox(u,v,left,right,north,south);
    const bed=outsideBox(u,v,-9.6,apron.left,north-4.23,north+.18);
    const street=outsideBox(u,v,road.left,road.right,road.near,road.far);
    return lerp(level-.22,raw,smoothstep(Math.min(court,wing,bed,street),.66,4.9));
  }
  const stop=(where,target,eye,place,hint)=>{
    const [x,z]=at(...where),[tx,tz]=at(...target);
    return {x,z,look:[tx,level+eye,tz],place,hint,section:"humanities"};
  };
  const stops={
    "econ-approach":stop([-36.1,-10.75],[-17.0,-11.5],.92,"文科楼群 · 东侧院路",
      "沿石板院路向东，绕到经管楼浅色外墙与玉兰树下"),
    "econ-magnolias":stop([8.61,-9.72],[-2.86,north+.84],2.92,"经管楼 · 楼前玉兰",
      "沿花树外侧的铺装走到敞开的侧门，进楼右转可到窗边台阶"),
    "econ-window":stop([-.04,.75],[-.02,railZ],1.56,"经管楼 · 玉兰窗台",
      "走上三级石阶到窗边，从白框窗近看玉兰。转身向左出侧门"),
  };
  const mat=(name,color,rest={})=>new T.MeshStandardMaterial({name,color,roughness:.78,side:T.DoubleSide,...rest});
  const rect=(u0,u1,v0,v1)=>[at(u0,v0),at(u1,v0),at(u1,v1),at(u0,v1)];
  function framedBox(inst,material,u0,u1,y0,y1,v0,v1){
    const [x,z]=at((u0+u1)/2,(v0+v1)/2);
    inst.box(material,x,level+(y0+y1)/2,z,u1-u0,y1-y0,v1-v0);
  }
  function materialsFor(m){
    const tile=mat("经管楼浅灰抛光地砖",0xa5a6a3,{roughness:.32,metalness:.12});
    const plaster=mat("经管楼室内白墙",0xe2e0d7);
    const stone=mat("经管楼楼前石板",0xadaba0,{map:m.stone.map});
    const facade=mat("经管楼暖色石面",0xd4c4a3);
    for(const [material,body] of [[tile,`
      vec2 tileCell=fract(finishPosition.xz/vec2(.48,.51));
      vec2 tileEdge=min(tileCell,1.-tileCell);
      float grout=smoothstep(.002,.011,min(tileEdge.x,tileEdge.y));
      vec2 tileId=floor(finishPosition.xz/vec2(.48,.51));
      float tone=fract(sin(dot(tileId,vec2(32.47,79.97)))*14981.21);
      diffuseColor.rgb*=mix(.73,.955+.075*tone,grout);
      float distanceToWindow=finishPosition.z-(${(oz+sill).toFixed(4)});
      float projectedX=finishPosition.x-${ox.toFixed(4)}+.28*distanceToWindow;
      float projectedY=finishPosition.y-${level.toFixed(4)}+.50*distanceToWindow;
      float sash=fract((projectedX+1.82)/.91);
      float shadow=smoothstep(.018,.051,min(sash,1.-sash))*smoothstep(.014,.057,abs(projectedY-1.55));
      float windowBeam=shadow*(1.-smoothstep(1.76,1.84,abs(projectedX)))*
        smoothstep(.44,.53,projectedY)*(1.-smoothstep(2.28,2.36,projectedY));
      diffuseColor.rgb*=mix(vec3(.86,.91,.96),vec3(1.18,1.16,1.09),windowBeam);
    `],[facade,`
      float grain=fract(sin(dot(floor(finishPosition*115.),vec3(32.47,79.97,44.21)))*14981.21);
      float rain=sin(finishPosition.x*35.7+sin(finishPosition.x*5.4)*6.)*
        sin(finishPosition.y*.61+finishPosition.x*1.91);
      diffuseColor.rgb*=.97+.055*grain+.038*rain;
    `]]){
      material.onBeforeCompile=s=>{
        s.vertexShader="varying vec3 finishPosition;\n"+s.vertexShader.replace("#include <worldpos_vertex>",`
          #include <worldpos_vertex>
          vec4 finishAt=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            finishAt=instanceMatrix*finishAt;
          #endif
          finishPosition=(modelMatrix*finishAt).xyz;
        `);
        s.fragmentShader="varying vec3 finishPosition;\n"+s.fragmentShader.replace("#include <color_fragment>",
          "#include <color_fragment>\n"+body);
      };
      material.customProgramCacheKey=()=>material.name;
    }
    return {tile,plaster,stone,facade};
  }
  function grounds(group,m,stone){
    const curb=mat("经管楼石压边",0xb6b2a2,{map:m.stone.map});
    const pathMat=mat("文科楼群东侧灰色院路",0x9d9c8c,{map:m.stone.map});
    const turf=mat("玉兰花池土与浅草",0x69724b,{map:m.grass.map});
    const verge=mat("经管楼外侧校园路",0x777d78,{map:m.asphalt.map});
    strip(group,"通往经管楼的连续人行道",path.samples,p=>-pathHalf(p),pathHalf,p=>p.y+.004,pathMat);
    for(const side of [-1,1])strip(group,"院路石缘",path.samples,p=>side*pathHalf(p),p=>side*(pathHalf(p)+.135),
      p=>p.y+.004+.052*smoothstep(p.s,1,4)*smoothstep(path.length-p.s,1.4,4.6),curb);
    patch(group,"经管楼花径",rect(apron.left,apron.right,apron.near,apron.far),()=>level,stone);
    patch(group,"经管楼东侧校园路",rect(road.left,road.right,road.near,road.far),()=>level-.083,verge);
    patch(group,"玉兰树下种植带",[at(-9.6,north),at(-9.6,north-3.5),at(-4.7,north-4.65),
      at(.50,north-4.41),at(4.30,north-2.88),at(4.30,north+.05)],()=>level-.052,turf);
    const b=batch(group);
    framedBox(b,curb,apron.right,apron.right+.13,-.116,.05,apron.near,apron.far);
    framedBox(b,stone,right-.05,entryStart+.03,-.15,0,-entryHalf-.06,entryHalf+.06);
    for(let u=4.95;u<9.2;u+=.69)framedBox(b,curb,u,u+.008,-.008,.003,apron.near,apron.far);
    for(let v=apron.near+.69;v<apron.far;v+=.69)framedBox(b,curb,apron.left,apron.right,-.008,.003,v,v+.008);
    b.flush();
  }
  function sign(group,words,u,y,v,width,height){
    const canvas=document.createElement("canvas");canvas.width=384;canvas.height=72;
    const c=canvas.getContext("2d");
    c.fillStyle="#7a3733";c.fillRect(0,0,384,72);
    c.fillStyle="#f6eee8";c.font="600 42px Microsoft YaHei, sans-serif";c.textAlign="center";c.textBaseline="middle";
    c.fillText(words,192,38);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const placard=new T.Mesh(new T.PlaneGeometry(width,height),mat(words,0xffffff,{map}));
    const [x,z]=at(u,v);placard.position.set(x,level+y,z);group.add(placard);
  }
  function building(group,{tile,plaster,stone,facade}){
    const b=batch(group),{rod}=b;
    const box=(m,u0,u1,y0,y1,v0,v1)=>framedBox(b,m,u0,u1,y0,y1,v0,v1);
    const line=(m,a,c,r)=>rod(m,[ox+a[0],level+a[1],oz+a[2]],[ox+c[0],level+c[1],oz+c[2]],r);
    const cream=mat("经管楼浅米白结构边框",0xe1d9c4);
    const recess=mat("经管楼窗口凹面",0x736b5b);
    const facadeGlass=[0x667d85,0x839499,0x9da6a4].map(c=>mat("经管楼窗带玻璃",c,{roughness:.23,metalness:.19}));
    const louvers=mat("经管楼窗下浅褐百叶",0xbba47d),ac=mat("经管楼外机白壳",0xc1c1b6);
    const dark=mat("经管楼深灰石踢脚",0x383b37,{roughness:.5}),roof=mat("经管楼灰色屋面",0x666964);
    const white=mat("玉兰窗白色窗框",0xe6e7e0,{roughness:.40});
    const glass=mat("玉兰窗通透玻璃",0xa5c5d2,{transparent:true,opacity:.16,depthWrite:false,roughness:.16,metalness:.05});
    const steel=mat("玉兰窗台不锈钢栏杆",0xb7c0bd,{roughness:.27,metalness:.69,envMapIntensity:.9});
    const wood=mat("玉兰窗侧门木饰面",0x936744,{roughness:.56});
    const slat=mat("玉兰窗顶深木格栅",0x583d32),ceiling=mat("玉兰窗顶凹槽",0xaabcc3);
    const lamp=new T.MeshBasicMaterial({name:"玉兰窗侧边小筒灯",color:0xfff4db});
    const frame=mat("侧入口深灰金属框",0x4e5350,{metalness:.31,roughness:.35});
    const floor=.0,ceilingY=2.48,sillY=.48,headY=2.33;
    const pitch=1.55,roofY=ceilingY+6*pitch;

    box(facade,left,right,ceilingY,roofY,north+.35,south-.35);
    box(roof,left+.12,right-.12,roofY,roofY+.11,north+.12,south-.12);
    box(facade,left,right,roofY+.06,roofY+.31,north-.06,north+.26);
    box(facade,left,right,roofY+.06,roofY+.31,south-.26,south+.06);
    box(facade,left,left+.26,roofY+.06,roofY+.31,north,south);
    box(facade,right-.26,right,roofY+.06,roofY+.31,north,south);
    box(facade,left,-room-.08,-.36,ceilingY,north+.35,south-.35);
    box(facade,left,right,-.36,ceilingY,lowerEnd+.09,south-.33);
    box(facade,room+.09,right,-.36,ceilingY,north+.19,-entryHalf-.02);
    box(facade,room+.09,right,-.36,ceilingY,entryHalf+.02,lowerEnd+.14);
    box(facade,left,left+.21,-.32,roofY,north,south);
    box(facade,right-.20,right,-.32,roofY,entryHalf+.11,south);
    box(facade,right-.19,right,1.46,roofY,north,entryHalf+.11);

    function glazingRow(y,body,front,begin,end,count,row){
      const face=front?north:south,flip=front?1:-1,cell=(end-begin)/count;
      const panel=(m,l,r,lo,hi,depth,thick)=>{
        const v=face+flip*depth;box(m,l,r,lo,hi,v-thick/2,v+thick/2);
      };
      panel(facade,begin,end,y,y+.23,0,.23);
      panel(cream,begin,end,y+body-.15,y+body,.012,.24);
      for(let i=0;i<count;i++){
        const l=begin+i*cell,r=l+cell;
        const bottom=y+body*.37,top=y+body-.17;
        panel(cream,l,l+.23,y+.13,y+body,.042,.29);
        panel(recess,l+.23,r,y+.20,top,.281,.094);
        panel(facadeGlass[(i+row)%3],l+.27,r-.04,bottom+.024,top-.017,.224,.057);
        for(const edge of [l+.28,l+cell*.52,r-.05])panel(white,edge,edge+.032,bottom,top,.18,.071);
        panel(white,l+.26,r-.03,top-.17,top-.144,.179,.047);
        panel(cream,l+.24,r-.02,bottom-.05,bottom+.016,.099,.28);
        for(let k=0;k<6;k++){
          const a=lerp(y+.235,bottom-.082,k/5);
          panel(louvers,l+.26,r-.05,a,a+.023,.129,.060);
        }
        if((row+i*3)%7===2){
          panel(ac,r-.55,r-.16,bottom-.088,bottom+.15,-.116,.23);
          for(let k=0;k<5;k++)panel(recess,r-.505,r-.216,bottom-.054+k*.03,bottom-.043+k*.03,-.235,.022);
        }
      }
    }
    glazingRow(0,ceilingY,true,left,-2.10,8,0);
    glazingRow(0,ceilingY,false,left,right,10,0);
    for(let row=0;row<6;row++){
      const y=ceilingY+row*pitch;
      glazingRow(y,pitch,true,left,-2.10,8,row+1);
      glazingRow(y,pitch,false,left,right,10,row+1);
      box(cream,-2.10,right,y,y+.28,north-.03,north+.21);
      box(cream,-2.10,-1.88,y+.28,y+pitch,north-.03,north+.23);
      box(cream,right-.62,right,y+.28,y+pitch,north-.03,north+.23);
      box(recess,-1.88,right-.62,y+.28,y+pitch,north+.198,north+.27);
      box(facadeGlass[row%3],-1.84,right-.66,y+.31,y+pitch-.11,north+.151,north+.20);
      for(const u of [-1.84,-.75,.34,1.43,right-.72])box(white,u,u+.038,y+.31,y+pitch-.11,north+.128,north+.167);
      box(cream,right-.20,right+.07,y,y+.24,north,south);
      for(let i=0;i<5;i++){
        const v=north+.35+i*2.31;
        box(facadeGlass[(row+i)%3],right-.011,right+.018,y+.49,y+pitch-.13,v,v+1.90);
        box(white,right+.014,right+.057,y+.49,y+pitch-.13,v+1.02,v+1.058);
        box(cream,right-.19,right+.10,y+.42,y+.49,v-.06,v+1.98);
      }
    }

    box(plaster,-room-.11,-room,-.05,ceilingY,north,lowerEnd);
    box(plaster,room,room+.105,-.05,ceilingY,north,-entryHalf);
    box(plaster,room,right,-.05,ceilingY,entryHalf,entryHalf+.11);
    box(plaster,-room-.10,room+.03,-.05,ceilingY,lowerEnd,lowerEnd+.09);
    box(tile,-room,room,-.16,floor,stepFront,lowerEnd);
    box(tile,room-.08,right+.01,-.16,floor,-entryHalf,entryHalf);
    for(let i=0;i<stepCount;i++){
      const front=stepFront-i*run,back=front-run,top=(i+1)*rise;
      box(tile,-room,room,-.16,top,back,front);
      box(dark,-room,room,top-.016,top-.005,front-.028,front-.007);
    }
    box(tile,-room,room,-.16,rise*stepCount,north,stepBack);
    for(const side of [-1,1]){
      const u=side*room;
      box(dark,u-.014,u+.014,.01,.12,stepFront,lowerEnd);
      box(dark,u-.014,u+.014,rise*stepCount,rise*stepCount+.12,north,stepBack);
      for(let i=0;i<stepCount;i++){
        const v=stepFront-i*run;
        box(dark,u-.013,u+.013,(i+1)*rise,(i+1)*rise+.115,v-run,v);
      }
    }
    box(dark,-room,room,rise*stepCount,rise*stepCount+.082,north+.039,north+.072);

    box(cream,-2.10,right,-.33,sillY,north-.06,north+.12);
    box(cream,-2.10,-room+.08,sillY,headY,north-.055,north+.16);
    box(cream,room-.08,right,sillY,headY,north-.055,north+.16);
    box(cream,-2.10,right,headY,ceilingY+.02,north-.075,north+.19);
    const f0=-room+.10,f1=room-.10,span=(f1-f0)/4,transom=1.55;
    for(let i=0;i<5;i++){
      const u=lerp(f0,f1,i/4);
      box(white,u-.022,u+.022,sillY,headY,sill-.065,sill+.019);
    }
    for(const y of [sillY,transom,headY])box(white,f0,f1,y-.029,y+.029,sill-.065,sill+.036);
    for(let i=0;i<4;i++){
      const a=f0+i*span,c=a+span;
      box(glass,a+.017,c-.017,transom+.022,headY-.02,sill-.044,sill-.035);
      if(i===0 || i===3)box(glass,a+.018,c-.018,sillY+.024,transom-.02,sill-.044,sill-.035);
      else {
        const yaw=(i===1?-.093:.093),[x,z]=at((a+c)/2,sill-.18);
        b.box(glass,x,level+(sillY+transom)/2,z,span-.085,transom-sillY-.075,.009,yaw);
        b.box(white,x,level+transom-.053,z,span-.035,.025,.043,yaw);
        b.box(white,x,level+sillY+.051,z,span-.035,.025,.043,yaw);
      }
    }
    const top=rise*stepCount;
    for(const y of [.276,.46,.656]){
      const r=y>.6?.020:.013;
      line(steel,[-room+.02,top+y,railZ],[room-.012,top+y,railZ],r);
      line(steel,[-room+.14,top+y,railZ],[-room+.14,top+y,stepBack-.058],r);
      line(steel,[-room+.14,top+y,stepBack-.058],[-room+.14,y,stepFront+.03],r);
    }
    for(const [u,v,base] of [[-room+.14,railZ,top],[-.84,railZ,top],[.79,railZ,top],
      [room-.11,railZ,top],[-room+.14,stepBack-.06,top],[-room+.14,stepFront+.03,0]]){
      line(steel,[u,base,v],[u,base+.656,v],.018);
      box(steel,u-.037,u+.037,base+.002,base+.018,v-.037,v+.037);
    }

    box(wood,room-.09,room+.013,top,2.02,-5.10,-4.15);
    box(recess,room-.096,room-.081,top+.053,1.95,-4.99,-4.25);
    box(wood,room-.135,room-.093,top+.08,1.90,-4.95,-4.31);
    box(facadeGlass[0],room-.144,room-.131,top+.36,1.83,-4.88,-4.63);
    line(steel,[room-.144,top+.56,-4.41],[room-.144,top+.70,-4.41],.009);
    box(white,room-.071,room+.004,top+.22,top+.96,-4.06,-3.39);
    box(facadeGlass[1],room-.08,room-.071,top+.27,top+.92,-4.01,-3.44);
    box(louvers,room-.084,room-.077,top+.31,top+.36,-3.98,-3.46);

    box(ceiling,-room,room,ceilingY-.10,ceilingY,north,lowerEnd);
    for(const side of [-1,1]){
      const u=side*(room-.26);
      box(plaster,u-.27,u+.27,2.21,ceilingY,north,lowerEnd);
      for(const v of [-5.0,-3.38,-1.75,-.06]){
        const [x,z]=at(u,v);
        b.rod(white,[x,level+2.202,z],[x,level+2.219,z],.048);
        b.rod(lamp,[x,level+2.200,z],[x,level+2.204,z],.036);
      }
    }
    for(const v of [-4.41,-1.54]){
      for(let i=0;i<5;i++){
        const row=v+i*.092;
        box(slat,-room+.36,room-.36,2.226,2.272,row,row+.052);
      }
      for(const u of [-1.38,1.38])for(const row of [v+.03,v+.396])
        line(frame,[u,2.272,row],[u,ceilingY-.075,row],.009);
    }
    box(plaster,room-.09,right,1.47,ceilingY,-entryHalf,entryHalf);
    box(frame,right-.065,right+.061,0,1.46,-entryHalf-.057,-entryHalf+.013);
    box(frame,right-.065,right+.061,0,1.46,entryHalf-.013,entryHalf+.057);
    box(frame,right-.065,right+.061,1.43,1.50,-entryHalf,entryHalf);
    for(const v of [-entryHalf+.045,entryHalf-.045]){
      box(glass,right-.65,right-.06,.12,1.40,v-.009,v+.009);
      for(const y of [.075,1.40])box(frame,right-.68,right-.043,y,y+.033,v-.021,v+.021);
      box(frame,right-.69,right-.658,.075,1.43,v-.021,v+.021);
      line(steel,[right-.49,.67,v],[right-.33,.67,v],.01);
    }
    box(cream,right-.08,right+1.04,1.56,1.74,-entryHalf-.38,entryHalf+.38);
    box(stone,right-.04,right+.105,-.051,.004,-entryHalf,entryHalf);
    b.flush();
    sign(group,"小心台阶",.09,rise*.53,stepFront+.002,.39,.062);
  }

  function flowerShape(open,base,tip){
    const positions=[],colors=[],indices=[],low=new T.Color(base),high=new T.Color(tip);
    const profiles=[[0,.026,.016],[.25,.117,.147],[.54,.31,.195],[.84,.49,.168],[1,.55,.033]];
    for(let petal=0;petal<6;petal++){
      const turn=petal*Math.PI/3+.13*(petal%2),cx=Math.cos(turn),sz=Math.sin(turn),start=positions.length/3;
      const spread=open*(petal%2?.89:1.08);
      for(const [y,r,w] of profiles){
        for(const lip of [-1,0,1]){
          const radial=r*spread+(1-Math.abs(lip))*w*.18,across=lip*w;
          positions.push(radial*cx-across*sz,y*(petal%2?1:.86)-Math.abs(lip)*w*.095,radial*sz+across*cx);
          colors.push(...low.clone().lerp(high,smoothstep(y,.1,1)*(.80+Math.abs(lip)*.18)).toArray());
        }
      }
      for(let row=0;row<4;row++)for(let j=0;j<2;j++){
        const a=start+row*3+j;indices.push(a,a+1,a+4,a,a+4,a+3);
      }
    }
    const shape=new T.BufferGeometry();
    shape.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    shape.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    shape.setIndex(indices);shape.computeVertexNormals();return shape;
  }
  function plantMagnolias(group){
    const b=batch(group);
    const bark=[0x4c4036,0x5a4a3f,0x726055].map(c=>mat("玉兰树干与分枝",c,{roughness:.97}));
    const taper=new T.CylinderGeometry(.72,1,1,10);
    const twigShape=new T.CylinderGeometry(.72,1,1,5,1,true);
    const petals=mat("玉兰杯形花瓣",0xffffff,{vertexColors:true,roughness:.72,emissive:0x421e2c,emissiveIntensity:.13});
    const leaf=mat("玉兰初生叶",0x5d753c,{roughness:.81});
    const leafShape=new T.SphereGeometry(1,5,3);
    const blossoms=[flowerShape(1.15,0x992b69,0xffe9ea),flowerShape(.88,0xa52f65,0xf8becf),
      flowerShape(.48,0x882552,0xec82ac),flowerShape(1.03,0xaf577b,0xfff6ec)];
    const up=new T.Vector3(0,1,0),position=(a,d,t)=>a.clone().lerp(d,t);
    for(const [u,v,height,spread,seed] of gardenTrees){
      let state=seed;
      const next=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
      const range=(a,d)=>lerp(a,d,next());
      const [x,z]=at(u,v),root=new T.Vector3(x,level-.06,z);
      const stem=[root,root.clone().add(new T.Vector3(.06,height*.24,-.10)),
        root.clone().add(new T.Vector3(-.12,height*.49,.03)),
        root.clone().add(new T.Vector3(.12,height*.70,-.14)),
        root.clone().add(new T.Vector3(-.10,height*.91,.15))];
      function branch(a,d,r,tone){
        const delta=d.clone().sub(a),length=delta.length();
        const angle=new T.Quaternion().setFromUnitVectors(up,delta.normalize());
        b.put(r<.023?twigShape:taper,bark[tone],position(a,d,.5).toArray(),[r,length+.008,r],angle);
      }
      function bloom(p,d,bud){
        const aim=d.clone().add(new T.Vector3(range(-.65,.65),range(.87,1.57),range(-.65,.65))).normalize();
        const rotation=new T.Quaternion().setFromUnitVectors(up,aim);
        rotation.multiply(new T.Quaternion().setFromAxisAngle(up,range(0,Math.PI*2)));
        const shape=bud?blossoms[2]:blossoms[[0,0,1,3][Math.floor(next()*4)]];
        const size=bud?range(.074,.135):range(.124,.216);
        b.put(shape,petals,p.toArray(),[size,size*range(.87,1.29),size],rotation);
        if(next()<.43)b.put(leafShape,leaf,p.clone().addScaledVector(aim,-.037).toArray(),[.032,.009,.084],
          [range(-.8,.8),range(0,6.28),range(-1,1)]);
      }
      for(let k=1;k<stem.length;k++)branch(stem[k-1],stem[k],(.144-.027*k)*height/5,k%2);
      const limbs=height>3.4?9:7;
      for(let i=0;i<limbs;i++){
        const a=i*2.399+range(-.29,.29),tier=range(.38,.92),g=Math.min(3,Math.floor(tier*4));
        const joint=position(stem[g-1],stem[g],range(.14,.92));
        const bearing=new T.Vector3(Math.cos(a),0,Math.sin(a));
        const sideways=new T.Vector3(-Math.sin(a),0,Math.cos(a));
        const reach=spread*range(.64,1.15)*(1-.29*tier);
        const knee=joint.clone().addScaledVector(bearing,reach*.52).addScaledVector(up,height*range(.08,.18));
        const tip=knee.clone().addScaledVector(bearing,reach*.48).addScaledVector(up,height*range(.12,.29));
        branch(joint,knee,range(.041,.071)*height/5,0);branch(knee,tip,range(.019,.041)*height/5,i%3);
        for(let twig=0;twig<7;twig++){
          const t=twig/6,join=t<.41?position(joint,knee,.42+t):position(knee,tip,(t-.41)*1.56);
          const d=bearing.clone().multiplyScalar(range(.15,.47)).addScaledVector(sideways,(twig%2?1:-1)*range(.21,.62))
            .addScaledVector(up,range(.36,.73));
          d.multiplyScalar(height/4.9);
          const fork=join.clone().addScaledVector(d,.63),end=join.clone().add(d);
          branch(join,fork,.011*(height/5),1);branch(fork,end,.0065,2);
          bloom(end,d,false);
          for(const side of [-1,1]){
            const bud=fork.clone().addScaledVector(sideways,range(.115,.29)*side)
              .addScaledVector(bearing,range(.07,.32)).addScaledVector(up,range(.11,.29));
            branch(fork,bud,.0045,1);bloom(bud,d,next()<.40);
          }
          if(next()<.43)bloom(position(join,fork,.83),sideways,next()<.60);
        }
        bloom(tip,bearing,false);
      }
    }
    b.flush();
  }

  function build(parent,m){
    const group=new T.Group();group.name="经管楼玉兰花径与窗台";parent.add(group);
    const materials=materialsFor(m);
    grounds(group,m,materials.stone);
    building(group,materials);
    plantMagnolias(group);
  }
  return {surface,region,cut,stops,build};
}};
