(() => {
  const T=window.THREE,{lerp,smoothstep}=T.MathUtils;
  const {makeCorridor,strip,patch,mesh,batch}=window.CampusGeometry;
  const {beam,texture,makeRandom,plantFeatherPalms,finishBeams}=window.CampusWalkScenery;
  const campus=window.CAMPUS,library=campus.buildings.find(b=>b.id==="library");
  const position=(u,v)=>[u-library.x,v-library.y];
  const buildings=campus.buildings.filter(b=>b.id?.startsWith("xinyuan-"));
  const ids=new Set(buildings.map(b=>b.id));
  const pavement={left:634.5,right:673.1,north:690.53,south:707.73};
  // The two long beds edge the canteen terrace. The palms are at the west end of the court.
  const beds=[[643.2,693.0,6.25,1.23],[656.0,693.0,6.30,1.23],[636.8,698.25,1.64,5.0]];

  function create(jiuzhang) {
    const datum=window.CampusModel.elevationAt(library.x-45,library.y);
    const survey=(x,z)=>(window.CampusModel.elevationAt(x+library.x,z+library.y)-datum)/1.86;
    const join=position(757.2,688.82),joinY=jiuzhang.height(...join);
    const sharedFloor=(x,z)=>x>join[0]-5.5?jiuzhang.height(x,z):null;
    const courtAt=position(651,698.9),courtY=survey(...courtAt)-.20;
    const gateAt=position(628.75,698.3);
    const grade=(x,z)=>{
      const toCourt=smoothstep(x,gateAt[0]-6,gateAt[0]+8);
      const toSurvey=1-smoothstep(Math.abs(z-courtAt[1]),5.4,17.5);
      return lerp(survey(x,z)-.17,courtY,toCourt*toSurvey);
    };
    const link=makeCorridor([
      join,...[[744.2,688.92],[724.6,689.55],[707.8,690.24],[691.1,690.85],[677.3,692.12],
        [670.8,695.6],[666.0,698.6]].map(p=>position(...p)),
    ],(x,z)=>{
      const east=smoothstep(x,join[0]-35,join[0]-3);
      return lerp(grade(x,z),joinY,east);
    },.68);
    const lane=makeCorridor([[628.55,643.8],[628.4,650.8],[627.7,659.6],[627.1,671.0],[627.7,684.3],
      [628.75,698.3],[628.25,711.8],[628.5,724.7]].map(p=>position(...p)),grade,.55);
    const entry=makeCorridor([[628.75,698.3],[633.75,698.3],[638.0,698.65]].map(p=>position(...p)),
      (x,z,t)=>lerp(grade(x,z),courtY,smoothstep(t,.05,.70)),.47);
    const roads=[
      {name:"欣苑东侧林荫接道",path:link,half:1.31},
      {name:"欣苑公寓外侧院路",path:lane,half:1.68},
      {name:"欣苑院场西侧接道",path:entry,half:1.67},
    ];
    const inside=(u,v,margin=0)=>u>pavement.left+margin && u<pavement.right-margin &&
      v>pavement.north+margin && v<pavement.south-margin;
    const blocked=(u,v)=>beds.some(([x,z,w,d])=>Math.abs(u-x)<w/2+.15 && Math.abs(v-z)<d/2+.15) ||
      buildings.some(b=>b.kind==="housing" && Math.abs(u-b.x)<b.w/2+.11 && Math.abs(v-b.y)<b.d/2+.11);
    function height(x,z,margin=0) {
      if(x<-244 || x>join[0]+.18 || z<84 || z>169)return null;
      const u=x+library.x,v=z+library.y;
      let value=inside(u,v,margin)?courtY:null;
      for(const {path,half} of roads) {
        const p=path.nearest(x,z);
        if(p && Math.abs(p.d)<half-margin)value=Math.max(value??-Infinity,sharedFloor(x,z)??p.y);
      }
      return value;
    }
    const canWalk=(x,z)=>height(x,z,.093)!==null && !blocked(x+library.x,z+library.y);
    function region(x,z) {
      if(!canWalk(x,z) || (x>join[0]-.75 && jiuzhang.canWalk(x,z)))return null;
      if(z<129)return "xinyuan-eight";
      return x>courtAt[0]+22?"xinyuan-link":"xinyuan";
    }
    function lowerGround(x,z,land,outer=false) {
      if(x<-295 || x>join[0]+9 || z<67 || z>241)return land;
      const u=x+library.x,v=z+library.y,margin=outer?10:1,clearance=outer?.67:.15;
      const gap=Math.max(pavement.left-u,u-pavement.right,pavement.north-v,v-pavement.south);
      let result=lerp(Math.min(land,courtY-clearance),land,smoothstep(gap,margin,margin+(outer?13:3.8)));
      for(const {path,half} of roads) {
        const p=path.nearest(x,z);
        if(!p)continue;
        const edge=Math.abs(p.d)-half;
        result=Math.min(result,lerp(Math.min(land,p.y-clearance),land,smoothstep(edge,margin,margin+(outer?13:3.8))));
      }
      return result;
    }
    function station(u,v,targetU,targetV,place,hint,rise=1.35) {
      const [x,z]=position(u,v),[a,b]=position(targetU,targetV);
      return {x,z,look:[a,(height(x,z)??courtY)+rise,b],section:"river",place,hint};
    }
    const stops={
      "xinyuan-link":station(701.4,690.49,670.1,696.9,"欣苑 · 林荫接道","沿支路往西到欣苑院场，回头可走到九章桥路口"),
      xinyuan:station(664.8,698.1,643.8,709.7,"欣苑 · 公寓院场","绕过棕榈花池，沿西侧院路向北可看 8 号楼"),
      "xinyuan-eight":station(628.48,645.8,612.6,652.0,"欣苑 · 8 号楼外侧","沿院路向南回到铺砖院场",4.05),
    };

    function* build(parent,materials,groundAt) {
      const group=new T.Group();group.name="欣苑学生公寓与院路";parent.add(group);
      const matte=(name,color,map)=>new T.MeshStandardMaterial({name,color,map,roughness:.88,side:T.DoubleSide});
      const pavers=matte("欣苑院场灰色铺砖",0xaaa6a0,materials.stone.map);
      const brick=matte("欣苑院场浅红铺装分格",0x987770,materials.stone.map);
      const rect=(a,b,c,d)=>[position(a,b),position(c,b),position(c,d),position(a,d)];
      for(const {name,path,half} of roads)
        strip(group,name,path.samples,()=>-half,()=>half,(p,_d,_side,x,z)=>{
          // Keep the existing sidewalk as the top surface at the overlap.
          const floor=sharedFloor(x,z);
          if(floor!==null)return floor-.013;
          return p.y-(inside(x+library.x,z+library.y,-.025)?.008:0);
        },materials.asphalt);
      patch(group,"欣苑公寓铺装院场",rect(pavement.left,pavement.north,pavement.right,pavement.south),()=>courtY,pavers);
      const positions=[],uv=[];
      function band(a,b,c,d) {
        const [p,q,r,s]=rect(a,b,c,d);
        for(const [x,z] of [p,r,q,p,s,r]) {
          positions.push(x,courtY+.006,z);
          uv.push(x/2.20,z/2.20);
        }
      }
      for(let u=635.3;u<pavement.right-1;u+=4.02)band(u,pavement.north+.18,u+.19,pavement.south-.16);
      for(let v=692.3;v<pavement.south-1;v+=3.45)band(pavement.left+.20,v,pavement.right-.18,v+.19);
      mesh(group,"欣苑铺装分格",positions,uv,brick);

      const wall=matte("欣苑公寓浅色分格墙",0xc9cac6),roof=matte("欣苑公寓深灰平屋面",0x535955);
      const frame=matte("欣苑公寓窗框和屋顶格架",0x9b9f99),glass=matte("欣苑公寓蓝灰窗与屋顶板",0x476170);
      const shaded=matte("欣苑公寓内退楼梯窗",0x333c40),hedge=matte("欣苑院场绿篱",0x677744);
      const canopy=matte("欣苑食堂北侧蓝色屋面",0x426888);
      const drawing=batch(group);
      const windowFace=new T.PlaneGeometry(1,1);
      const box=(m,u,y,v,w,h,d)=>{
        const [x,z]=position(u,v);
        drawing.box(m,x,y,z,w,h,d);
      };
      const pane=(m,u,y,v,w,h,yaw=0)=>{
        const [x,z]=position(u,v);
        drawing.put(windowFace,m,[x,y,z],[w,h,1],[0,yaw,0]);
      };
      for(const b of buildings) {
        if(b.kind!=="housing")continue;
        const base=b.id==="xinyuan-court-dorm"?courtY:grade(...position(b.x,b.y))-.10;
        const upper=base+b.h;
        box(wall,b.x,(upper+base-.9)/2,b.y,b.w,b.h+.90,b.d);
        box(roof,b.x,upper+.08,b.y,b.w-.56,.15,b.d-.50);
        for(const side of [-1,1]) {
          const front=b.y+side*b.d/2,end=b.x+side*b.w/2;
          box(frame,b.x,upper+.21,front,b.w+.04,.43,.20);
          box(frame,end,upper+.21,b.y,.20,.43,b.d);
          for(const col of [1,8]) {
            const u=b.x+(col-4.5)*b.w/10.45;
            box(frame,u,base+b.h*.53,front+side*.036,1.72,b.h*.92,.055);
          }
          for(let row=0;row<7;row++) {
            const y=base+1.25+row*1.55;
            for(let col=0;col<10;col++) {
              const u=b.x+(col-4.5)*b.w/10.45;
              const stair=col===1 || col===8,w=stair?1.30:1.62;
              pane(stair?shaded:glass,u,y,front+side*.079,w,stair?.88:.78);
              pane(frame,u,y-.22,front+side*.103,w,.07);
              pane(frame,u+.13,y,front+side*.109,.063,stair?.88:.78);
            }
            // At the narrow ends the panorama shows small windows in the otherwise solid wall.
            for(const v of [b.y-.67,b.y+.67]){
              pane(glass,end+side*.051,y,v,.66,.43,Math.PI/2);
              pane(frame,end+side*.083,y,v,.66,.043,Math.PI/2);
            }
          }
        }
        const span=b.w*.68,depth=b.d*.73;
        for(let j=0;j<=8;j++)
          box(frame,b.x+(j-4)*span/8,upper+.59,b.y,.11,.12,depth);
        for(let j=0;j<4;j++)
          box(frame,b.x,upper+.59,b.y+(j-1.5)*depth/3,span,.12,.10);
        for(let j=0;j<7;j++)
          box(glass,b.x+(j-3)*span*.084,upper+.675,b.y-depth*.31,span*.079,.069,1.39);
      }

      for(const [left,north,right,south,h] of [[635.6,656.9,644.2,690.6,5.8],[644.2,666.4,652.2,690.6,5.3],
        [652.2,674.1,672.8,690.6,4.8]]) {
        const x=(left+right)/2,z=(north+south)/2,w=right-left,d=south-north;
        box(wall,x,courtY+(h-.65)/2,z,w,h+.65,d);
        box(roof,x,courtY+h+.075,z,w+.18,.17,d+.18);
        box(wall,x,courtY+3.74,south+.34,w+.08,.23,.77);
        box(glass,x,courtY+2.97,south+.058,w-.56,1.18,.09);
        for(let u=left+.32;u<right-.31;u+=1.09)
          box(frame,u,courtY+2.97,south+.119,.083,1.23,.106);
        box(frame,x,courtY+2.39,south+.087,w-.4,.095,.15);
        box(wall,x,courtY+h+.30,south+.02,w+.18,.46,.17);
        for(let v=south-3;v>north+2;v-=2.2)
          box(glass,x,courtY+h+.17,v,w*.66,.072,1.42);
      }
      for(const [u,v,w,d] of beds) {
        box(frame,u,courtY+.096,v,w,.192,d);
        box(hedge,u,courtY+.31,v,w-.16,.31,d-.16);
      }
      // The blue roofs behind the canteen are visible from the No. 8 panorama and satellite.
      for(const [u,v,w,d] of [[639.1,648.7,6.55,9.2],[653.2,662.6,7.4,6.5]]) {
        const [x,z]=position(u,v),base=grade(x,z);
        box(wall,u,base-.25,v,w-.39,3.20,d-.42);
        box(canopy,u,base+1.42,v,w,.16,d);
      }
      drawing.flush();
      for(const child of group.children)if(child.geometry===windowFace)child.castShadow=false;
      const palms=[697.15,699.41].map((v,i)=>{
        const [x,z]=position(636.8,v);
        return [x,courtY+.26,z,1.48+i*.19,1.55+i*.20];
      });
      plantFeatherPalms(group,palms,materials.palmTrunk,materials.palmLeaf);
      yield;

      // Use the visible woodland edges and leave the courtyard and its approach clear.
      const trees=[
        [619.3,643.2,5.3,3.0],[613.0,644.0,6.2,3.6],[605.9,644.0,5.4,3.2],[599.7,645.2,5.3,2.9],
        [595.6,655.1,5.7,3.0],[596.5,664.6,5.0,2.65],[606.0,666.0,4.7,2.6],[615.2,667.4,4.5,2.55],
        [607.8,687.0,5.5,3.2],[615.3,686.8,5.4,3.1],[623.1,686.9,3.9,2.2],
        [602.7,708.5,4.8,2.9],[611.1,707.1,5.8,3.2],[618.5,708.1,5.5,3.2],[632.7,706.2,3.7,1.8],
        [677.7,686.8,5.4,3.15],[683.5,685.4,4.9,2.70],[676.6,696.2,5.8,3.35],[682.4,698.2,6.0,3.40],
        [687.1,696.6,5.7,3.2],[675.9,706.9,5.6,3.25],[682.1,705.6,6.15,3.45],[689.0,706.5,6.6,3.75],
        [680.3,713.6,5.55,3.25],[687.2,715.5,6.4,3.35],[696.5,694.0,4.62,2.55],[704.6,694.4,4.04,2.4],
        [735.9,686.0,4.02,2.2],
      ].map(([u,v,h,r])=>[...position(u,v),h,r]);
      yield* window.CampusWalkPlanting.buildInFrames(group,materials,{
        trees,beam,texture,makeRandom,
        groundAt:(x,z)=>Math.max(groundAt(x,z),lowerGround(x,z,survey(x,z),true))-.48,
      });
      finishBeams(group);
    }
    return {height,canWalk,region,lowerGround,stops,build};
  }
  window.CampusXinyuanWalk={create,ids};
})();
