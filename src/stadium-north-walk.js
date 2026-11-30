// The north-side path arrives at the end of the terrace, above the track-side fence.
window.CampusStadiumNorthWalk={create({field,base,local,grade}){
  const T=window.THREE,{lerp,smoothstep}=T.MathUtils;
  const {makeCorridor,strip}=window.CampusSouthApproach;
  const stand=window.CampusStadiumStand,{north}=stand.layout;
  const point=(u,v)=>[field.x+u,field.y+v];
  const level=(x,z)=>grade(z)+.024;
  const [startX,startZ]=local(763.05,436.41);
  const join=point(north.right-.31,north.back-.76);
  const route=makeCorridor([[763.05,436.41],[759.8,437.03],[754.75,437.48],
    [750.45,437.56],[746.8,437.52],join].map(p=>local(...p)),
  (_x,_z,t)=>lerp(level(startX,startZ),base+north.top,t),.30);
  const half=1.02,central=north.aisles[1],view=stand.northRows[north.seatRow].steps.at(-1);
  function surface(px,py,margin=0){
    const height=stand.northFloor(px-field.x,py-field.y,margin);
    if(height!==null)return base+height;
    if(px<join[0]-1.5 || px>765 || py<435.05 || py>439.27)return null;
    const p=route.nearest(...local(px,py));
    return p && Math.abs(p.d)<half-margin ? p.y : null;
  }
  function region(px,py){
    if(surface(px,py,.057)===null)return null;
    const v=py-field.y;
    if(px>field.x+north.right || v<north.back+.061)return "stadium-north-path";
    return v>north.front-.024?"stadium-north-apron":"stadium-north-seats";
  }
  function occupies(px,py){
    const u=px-field.x,v=py-field.y;
    return u>north.left-.12 && u<north.right+.12 &&
      v>north.back-north.landingDepth-.62 && v<north.front+north.apronDepth+.11;
  }
  function terrain(px,py,raw){
    if(px<field.x+north.left-3 || px>769 || py<432.1 || py>field.y+north.front+north.apronDepth+3.0)return raw;
    const u=px-field.x,v=py-field.y;
    const outside=Math.max(north.left-u,u-north.right,0);
    if(outside<.17 && v>north.back+.09 && v<north.front+north.apronDepth+.2)
      return Math.min(raw,base-.14);
    const pad=Math.max(outside,north.back-north.landingDepth-v,v-north.back,0);
    if(v<=north.back+.09 && pad<2.15){
      raw=lerp(base+north.top-.17,raw,smoothstep(pad,.12,2.15));
    }
    const path=route.nearest(...local(px,py));
    if(path){
      const edge=Math.sqrt(path.error);
      raw=lerp(path.y-.14,raw,smoothstep(edge,half+.28,half+3.25));
    }
    return raw;
  }
  function stop(px,py,lookX,lookY,lookHeight,place,hint){
    const [x,z]=local(px,py),[a,b]=local(lookX,lookY);
    return {x,z,look:[a,lookHeight,b],place,hint};
  }
  const stops={
    "stadium-north-path":stop(756.47,437.35,741.7,437.49,base+north.top+.66,
      "中心体育场 · 北侧步道","沿树边石板走到看台后沿，沿中央石阶向下可进露天看台"),
    "stadium-north-apron":stop(...point(central.u+.21,north.front+1.32),...point(central.u,north.back+.86),base+1.43,
      "中心体育场 · 北看台阶下","从带扶栏的中央石阶向上，可转进石长凳旁的横向过道"),
    "stadium-north-seats":stop(...point(central.u+2.80,(view.front+view.back)/2),field.x-14.3,field.y+6,base+.40,
      "中心体育场 · 北看台观众席","沿石长凳前的过道回到中央石阶，可往上返回校园路口，也可往下走到阶脚"),
  };
  function build(parent,maps){
    const group=new T.Group();group.name="中心体育场北侧步道";parent.add(group);
    const paving=new T.MeshStandardMaterial({name:"北看台接道花岗岩",map:maps.slabs,color:0xbab8a9,
      roughness:.92,side:T.DoubleSide});
    const curb=new T.MeshStandardMaterial({name:"北看台接道石缘",map:maps.slabs,color:0xd0c9b8,
      roughness:.94,side:T.DoubleSide});
    const a=route.samples;
    strip(group,"中心体育场北侧石板接道",a,()=>-half,()=>half,p=>p.y+.004,paving);
    for(const side of [-1,1]){
      strip(group,"北看台接道路缘",a,()=>side*half,()=>side*(half+.11),
        p=>p.y+.009+.048*smoothstep(p.s,.4,2.8)*smoothstep(route.length-p.s,.20,1.82),curb);
      strip(group,"北看台接道路缘侧面",a,()=>side*(half+.111),()=>side*(half+.110),
        (p,_d,i)=>p.y+(i===0?-.165:.035),curb);
    }
  }
  return {stops,surface,region,occupies,terrain,build};
}};
