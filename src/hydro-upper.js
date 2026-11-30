(() => {
  const T=window.THREE;

  function create({bx,front,floor,storey,entryX,local,yaw}) {
    const up=floor+storey,half=floor+storey/2,ceiling=up+1.90;
    const count=9,run=.174,rise=storey/(2*count);
    const stairTop=entryX-.78,turn=stairTop-count*run,west=turn-1.22;
    const low={lo:front+3.42,hi:front+4.96},high={lo:front+1.59,hi:front+2.61};
    const lowerMid=(low.lo+low.hi)/2,upperMid=(high.lo+high.hi)/2;
    const upper={lo:entryX,hi:bx-6.14,start:front+.17,end:high.hi,ceiling};
    const windows={lo:bx-12.99,hi:bx-6.17};
    const margin=.12;
    const across=(v,band)=>v>band.lo+margin && v<band.hi-margin;
    const steps=(travel)=>T.MathUtils.clamp(Math.floor(travel/run)+1,1,count);

    function surface(u,v) {
      if(u>upper.lo+.02 && u<upper.hi-margin && v>upper.start+margin && v<upper.end-margin)return up;
      if(u<west+margin)return null;
      if(u<turn && v>high.lo+margin && v<low.hi-margin) {
        return u<turn-.16 || across(v,high) || across(v,low)?half:null;
      }
      if(u>=turn && u<=entryX+.26 && across(v,low)) {
        return u>stairTop?floor:floor+steps(stairTop-u)*rise;
      }
      if(u>=turn && u<=upper.lo+.06 && across(v,high)) {
        return u>=stairTop?up:half+steps(u-turn)*rise;
      }
      return null;
    }
    function region(u,v) {
      if(surface(u,v)===null)return null;
      if(u>=stairTop && v<high.hi)return "hydro-upper";
      if(u<turn)return "hydro-stair-landing";
      return "hydro-stair";
    }
    function stop(u,v,a,b,lookY,place,hint) {
      const [x,z]=local(u,v),[lx,lz]=local(a,b);
      return {x,z,look:[lx,lookY,lz],place,hint,section:"hydro"};
    }
    const stops={
      "hydro-stair":stop(entryX-.18,lowerMid,turn-.42,lowerMid,half+.05,
        "水电楼 · 楼梯间","楼梯布置为估建。到半层平台折返可上二楼"),
      "hydro-stair-landing":stop(west+.44,lowerMid-.31,stairTop,upperMid,up+.31,
        "水电楼 · 半层平台","绕过栏杆转向另一跑楼梯，上到二楼走廊"),
      "hydro-upper":stop(upper.lo+.67,upperMid-.19,upper.hi-.24,upperMid-.92,up+1.01,
        "水电楼 · 二楼首段走廊","室内布局为估建。沿北侧窗带可步行到首段尽头"),
    };

    function voids(bottom,windowY) {
      return [
        {lo:west-.11,hi:entryX+.15,start:high.lo-.11,end:low.hi+.11,bottom,top:ceiling+.14},
        {...upper,lo:upper.lo-.07,hi:upper.hi+.11,bottom:up-.045,top:ceiling+.11},
        {lo:windows.lo,hi:windows.hi,start:front,end:front+.24,bottom:windowY-.338,top:windowY+.338},
      ];
    }

    function build(parent,{tile,plaster,ceilingMaterial,dado,skirt,casing,panel,frosted,lightBox,light,finish},windowY) {
      const group=new T.Group();group.name="水电楼楼梯间与二楼首段走廊";parent.add(group);
      const batch=window.CampusYifuBuilding.batch(group);
      const world=(u,y,v)=>{const [x,z]=local(u,v);return [x,y,z];};
      const box=(mat,u,y,v,w,h,d)=>batch.box(mat,...world(u,y,v),w,h,d,yaw);
      const rod=(mat,a,b,r)=>batch.rod(mat,world(...a),world(...b),r);
      const tread=finish(new T.MeshStandardMaterial({name:"水电楼水磨石踏步",color:0xa4a091,roughness:.68}));
      const edge=finish(new T.MeshStandardMaterial({name:"踏步深灰防滑条",color:0x575951,roughness:.83}));
      const steel=finish(new T.MeshStandardMaterial({name:"水电楼钢制楼梯栏杆",color:0x4b5350,roughness:.53,metalness:.30}));
      const rail=finish(new T.MeshStandardMaterial({name:"水电楼深色楼梯扶手",color:0x584736,roughness:.57}));

      function deck(name,lo,hi,north,south,y) {
        const geometry=new T.PlaneGeometry(hi-lo,south-north);geometry.rotateX(-Math.PI/2);
        const pos=geometry.attributes.position,uv=geometry.attributes.uv;
        for(let i=0;i<pos.count;i++) {
          const u=(lo+hi)/2+pos.getX(i),v=(north+south)/2+pos.getZ(i);
          pos.setXYZ(i,...world(u,0,v));uv.setXY(i,(u-bx)/1.26,(v-front)/1.26);
        }
        const mesh=new T.Mesh(geometry,tile);mesh.name=name;mesh.position.y=y;mesh.receiveShadow=true;
        group.add(mesh);
      }
      deck("水电楼楼梯底部平台",stairTop,entryX-.07,low.lo,low.hi,floor);
      deck("水电楼梯井地面",west,stairTop,high.lo,low.hi,floor);
      deck("水电楼梯井内侧地面",stairTop,entryX-.07,high.lo,low.lo,floor);
      deck("水电楼半层平台",west,turn,high.lo,low.hi,half);
      deck("水电楼二楼梯口",stairTop,upper.lo,high.lo,high.hi,up);
      deck("水电楼二楼首段走廊地坪",upper.lo,upper.hi,upper.start,upper.end,up);
      box(tread,(west+turn)/2,half-.090,(high.lo+low.hi)/2,turn-west,.176,low.hi-high.lo);
      box(tread,(stairTop+upper.lo)/2,up-.070,upperMid,upper.lo-stairTop,.136,high.hi-high.lo);
      box(tread,(upper.lo+upper.hi)/2,up-.083,(upper.start+upper.end)/2,upper.hi-upper.lo,.16,upper.end-upper.start);

      function flight(band,start,dir,bottom,name) {
        const v=(band.lo+band.hi)/2,d=band.hi-band.lo;
        for(let i=0;i<count;i++) {
          const u=start+dir*(i+.5)*run,y=bottom+(i+1)*rise;
          const mesh=new T.Mesh(new T.BoxGeometry(run,.174,d),tread);
          mesh.name=name;mesh.position.set(...world(u,y-.087,v));mesh.rotation.y=yaw;
          mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
          box(edge,u-dir*(run/2-.032),y+.0024,v,.022,.0048,d-.046);
        }
        for(const vEdge of [band.lo+.045,band.hi-.045]) {
          const a=.035,b=count*run-.045;
          const height=distance=>bottom+rise*(.85+distance/run);
          rod(rail,[start+dir*a,height(a)+.47,vEdge],[start+dir*b,height(b)+.47,vEdge],.025);
          rod(steel,[start+dir*a,height(a)+.255,vEdge],[start+dir*b,height(b)+.255,vEdge],.011);
          for(let i=0;i<count;i++) {
            const x=start+dir*(i+.44)*run;
            box(steel,x,bottom+(i+1)*rise+.24,vEdge,.027,.48,.026);
          }
        }
      }
      flight(low,stairTop,-1,floor,"水电楼下段踏面");
      flight(high,turn,1,half,"水电楼上段踏面");
      const bridgeGuard=turn-.042,guardLo=high.hi-.045,guardHi=low.lo+.045;
      rod(rail,[bridgeGuard,half+.466,guardLo],[bridgeGuard,half+.466,guardHi],.023);
      rod(steel,[bridgeGuard,half+.248,guardLo],[bridgeGuard,half+.248,guardHi],.012);
      for(const v of [guardLo+.03,(guardLo+guardHi)/2,guardHi-.03]) {
        box(steel,bridgeGuard,half+.229,v,.027,.458,.026);
      }

      function wall(u0,v0,u1,v1,bottom,top,cap=.59) {
        const u=(u0+u1)/2,v=(v0+v1)/2,w=Math.abs(u1-u0),d=Math.abs(v1-v0);
        box(plaster,u,(bottom+top)/2,v,w+.14,top-bottom,d+.14);
        box(dado,u,bottom+cap/2,v,w+.164,cap,d+.164);
        box(skirt,u,bottom+.038,v,w+.179,.076,d+.179);
      }
      wall(west-.07,high.lo,west-.07,low.hi,half-.09,ceiling);
      wall(west,low.hi+.07,entryX,low.hi+.07,floor,ceiling);
      wall(west,high.lo-.07,upper.lo-.08,high.lo-.07,floor,ceiling);
      wall(stairTop,high.hi+.07,upper.hi,high.hi+.07,up,ceiling);
      wall(upper.hi+.07,upper.start,upper.hi+.07,upper.end,up,ceiling);

      const width=windows.hi-windows.lo,center=(windows.lo+windows.hi)/2;
      const sill=windowY-.343;
      if(sill>up+.045)box(dado,center,(up+sill)/2,upper.start+.004,width,sill-up,.069);
      box(skirt,center,sill-.014,upper.start-.005,width+.10,.052,.26);
      const guard=upper.start+.055;
      const railY=Math.max(up+.54,sill+.16),support=railY-sill-.01;
      rod(steel,[windows.lo+.08,railY,guard],[windows.hi-.08,railY,guard],.021);
      for(const u of [windows.lo+.09,center,windows.hi-.09]) {
        box(steel,u,sill+.01+support/2,guard,.028,support,.028);
        box(steel,u,sill+.017,guard,.071,.013,.054);
      }
      box(ceilingMaterial,(upper.lo+upper.hi)/2,ceiling+.05,(upper.start+upper.end)/2,
        upper.hi-upper.lo+.14,.10,upper.end-upper.start+.15);
      box(ceilingMaterial,(west+upper.lo)/2,ceiling+.043,(high.lo+low.hi)/2,
        upper.lo-west+.13,.086,low.hi-high.lo+.15);
      function fixture(u,v,w,d,y) {
        box(lightBox,u,y-.034,v,w+.028,.068,d+.028);
        box(light,u,y-.071,v,w,.018,d);
      }
      fixture(west+.61,(lowerMid+upperMid)/2,.76,.17,ceiling);
      fixture(stairTop-.06,(lowerMid+upperMid)/2,.66,.18,ceiling);
      for(const u of [upper.lo+1.50,upper.hi-1.20])fixture(u,upper.end-.98,.86,.175,ceiling);

      const hingeWall=upper.end-.025;
      for(const u of [upper.lo+2.28,upper.hi-1.33]) {
        box(casing,u,up+.79,hingeWall,.94,1.59,.077);
        box(panel,u,up+.661,hingeWall-.044,.815,1.318,.048);
        box(frosted,u,up+1.441,hingeWall-.041,.82,.171,.048);
        box(lightBox,u-.308,up+.76,hingeWall-.080,.055,.022,.028);
      }
      batch.flush();
    }
    return {surface,region,stops,voids,build,low,windows,ceiling};
  }
  window.CampusHydroUpper={create};
})();
