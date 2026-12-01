// University Road at 九章桥 and the planted forecourt of the science building.
(() => {
  const T=window.THREE,{lerp,smoothstep}=T.MathUtils;
  const stops={
    "science-crossing":{place:"大学路 · 九章桥路口",section:"river",hint:"背后是九章桥，向前过支路，沿大学路西侧人行道往理科楼走"},
    "science-walk":{place:"大学路 · 理科楼树荫道",section:"teaching",hint:"沿树列向南，右手花池间的开口通往理科楼前场"},
    "science-front":{place:"理科楼 · 圆弧立面",section:"teaching",hint:"沿花池外侧向右走，从两座花池之间穿过前场，玻璃连廊下通往内院"},
  };
  const beds=[{x:-123.1,z:153.4,a:1.29,b:6.15},{x:-123.5,z:178.8,a:1.34,b:6.95}];
  const curb=4.70,margin=.082,walkOffset=7.27,outer=8.82;
  const treeRow=[[144.0,8.0,3.35],[150.8,7.1,2.98],[159.9,8.4,3.56],
    [170.6,7.35,2.87],[179.1,8.15,3.72],[188.8,7.60,3.36],[198.4,8.2,3.14]];
  function create({avenueX,roadLevel,face,back,walkZ,west}){
    const art=window.CampusYifuWalk.create(avenueX),junction=window.CampusMusicJunction.create(avenueX);
    const axis=avenueX((face+back)*.5),eastEdge=axis+curb,westEdge=axis-curb;
    const crossX=axis-walkOffset,pathX=z=>avenueX(z)-walkOffset;
    const grade=z=>lerp(roadLevel(axis)-margin,.038,smoothstep(Math.max(face-z,z-back),0,11.8));
    const walkY=z=>grade(z)+margin;
    const xRight=z=>avenueX(z)-curb;
    const walkStart=111,eastWidth=1.44;
    const walks=[[walkStart,face,face-6.1],[back,art.crossStart,art.crossStart],[art.crossEnd,junction.start,junction.start]];
    const westPaving=(x,z)=>x>=avenueX(z)-outer && x<=xRight(z) && walks.some(([from,to])=>z>=from && z<=to);
    // The Yifu forecourt builder also lays the east pavement across the side road.
    const eastPaving=(x,z)=>x>=avenueX(z)+curb && x<=avenueX(z)+curb+eastWidth &&
      ((z>=walkStart && z<=walks[0][2]) || (z>=back && z<=junction.start));
    function bedDistance(x,z,bed){
      // Capsule-shaped planting islands follow the two strips on the campus plan.
      return Math.hypot(x-bed.x,Math.max(0,Math.abs(z-bed.z)-(bed.b-bed.a)))-bed.a;
    }
    function apron(x,z){return z>=145 && z<=189.7 && x>=-127.35 && x<=xRight(z)-.1;}
    function branchY(x,z){
      const along=Math.min(z-face,back-z);
      if(along>1.02) return roadLevel(x)-margin;
      const nearCurb=1-smoothstep(Math.abs(x-axis)-curb,.0,1.05);
      const turning=(1-smoothstep(Math.abs(x-crossX),.80,1.15))*smoothstep(along,.08,1.02);
      return roadLevel(x)-margin*Math.max(z<=face+1.02?nearCurb:0,turning);
    }
    function height(x,z) {
      const onJunction=junction.height(x,z);
      if(onJunction!==null)return onJunction;
      const atArt=art.height(x,z);
      if(atArt!==null)return atArt;
      const court=window.CampusScienceCourt.height(x,z);
      if(court!==null)return court;
      if(z>=face && z<=back && x<eastEdge+1.09 && x>axis-12.4){
        return x>=westEdge && x<=eastEdge?grade(z):branchY(x,z);
      }
      if(westPaving(x,z) || eastPaving(x,z) || apron(x,z))return walkY(z);
      return null;
    }
    function canWalk(x,z){
      if(junction.covers(x,z))return junction.canWalk(x,z);
      if(art.canWalk(x,z) || window.CampusScienceCourt.canWalk(x,z))return true;
      if(x<=west.last-.42 && x>=crossX-1.18 && Math.abs(z-walkZ)<.388) return true;
      if(z>=walkZ-.29 && z<=back+.32 && Math.abs(x-crossX)<.88) return true;
      if(eastPaving(x,z))return true;
      if(z>189.1)return false;
      const d=avenueX(z)-x,sidewalk=westPaving(x,z) && d>=curb+(z<face?0:.26) && d<outer-.13;
      if(!(sidewalk || (apron(x,z) && x> -127.13))) return false;
      if(treeRow.some(([tz])=>Math.abs(z-tz)<.74 && Math.abs(d-5.46)<.64)) return false;
      return !beds.some(b=>bedDistance(x,z,b)<.19);
    }
    function region(x,z) {
      if(!canWalk(x,z))return null;
      const atJunction=junction.region(x,z);
      if(atJunction)return atJunction;
      const atArt=art.region(x,z);
      if(atArt)return atArt;
      const court=window.CampusScienceCourt.region(x,z);
      if(court)return court;
      if(z<back+.5 && x>axis+.10) return null;
      if(z<144.7)return "science-crossing";
      return z>=175.2 || x<avenueX(z)-10.0?"science-front":"science-walk";
    }
    Object.assign(stops["science-crossing"],{x:crossX,z:walkZ,look:[pathX(150),1.11,150]});
    Object.assign(stops["science-walk"],{x:pathX(153),z:153,look:[pathX(166.2)-2.4,1.78,166.2]});
    Object.assign(stops["science-front"],{x:pathX(187.05)+.32,z:187.05,look:[-132.22,8.98,176.81]});

    function build(group,m,crossSection,paving,samples){
      const shader=(name,hex,pattern)=>{
        const mat=new T.MeshStandardMaterial({color:hex,roughness:.91,side:T.DoubleSide});
        mat.onBeforeCompile=s=>{
          s.vertexShader="varying vec3 vSciFloor;\n"+s.vertexShader.replace("#include <begin_vertex>",
            "#include <begin_vertex>\nvSciFloor=position;");
          s.fragmentShader="varying vec3 vSciFloor;\n"+s.fragmentShader.replace("#include <color_fragment>",`
            #include <color_fragment>
            vec2 p=vSciFloor.xz;
            ${pattern}
            vec2 id=floor(cell);vec2 dist=abs(fract(cell+.5)-.5)/density;
            float aa=max(fwidth(p.x),fwidth(p.y));
            float joint=(1.-smoothstep(.001,.007+aa*.49,min(dist.x,dist.y)))*(1.-smoothstep(.025,.14,aa));
            float shift=fract(sin(dot(id,vec2(23.43,71.1)))*1836.21);
            float grain=fract(sin(dot(floor(p*128.),vec2(19.23,35.7)))*2714.17);
            diffuseColor.rgb*=(.89+.14*shift+.083*grain*(1.-smoothstep(.004,.023,aa)))*(1.-.45*joint);
          `);
        };
        mat.customProgramCacheKey=()=>name;return mat;
      };
      const foot=shader("science-walk-tiles",0xb6afa3,`vec2 density=vec2(3.3,5.3),cell=p*density;cell.x+=.5*mod(floor(cell.y),2.);`);
      const fore=shader("science-court-tiles",0xc1b7a7,`vec2 density=vec2(1.86,2.64),cell=p*density;cell.x+=.33*mod(floor(cell.y),3.);`);
      const border=shader("science-tile-border",0x99968d,`vec2 density=vec2(4.5,2.5),cell=p*density;`);
      const soil=new T.MeshStandardMaterial({color:0x5d5a3c,roughness:1});
      const lip=new T.MeshStandardMaterial({color:0xaaab9e,roughness:.88});
      const mulch=new T.MeshStandardMaterial({color:0x665c45,roughness:1});
      function strip(name,mat,from,to,left,right,h){
        const profile=z=>[[left(z),h(z)],[right(z),h(z)]];profile.width=2;
        crossSection(group,mat,from,to,.42,2.1,profile).name=name;
      }
      for(const [from,to,eastEnd] of walks){
        strip("大学路西侧人行道",foot,from,to,z=>avenueX(z)-outer,xRight,walkY);
        strip("临路花岗岩侧石",border,from,to,z=>xRight(z)-.14,xRight,z=>walkY(z)+.003);
        const profile=z=>[[xRight(z),walkY(z)],[xRight(z)+.035,grade(z)+.005]];profile.width=2;
        crossSection(group,lip,from,to,.5,1.25,profile).name="大学路西侧路缘立面";
        strip("大学路东侧路边铺地",paving,from,eastEnd,z=>avenueX(z)+curb,z=>avenueX(z)+curb+eastWidth,walkY);
      }
      strip("理科楼前场铺装",fore,145,189.7,()=>-128.96,z=>avenueX(z)-outer,walkY);
      strip("理科楼前场镶边",border,145,189.7,z=>avenueX(z)-outer-.18,z=>avenueX(z)-outer,z=>walkY(z)+.0015);

      const cube=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(1,1,1,16),groups=new Map(),obj=new T.Object3D();
      function instance(name,geo,material,position,scale,rotation=null){
        if(!groups.has(name))groups.set(name,{geo,material,items:[]});
        obj.position.set(...position);obj.quaternion.identity();if(rotation)obj.quaternion.copy(rotation);
        obj.scale.set(...scale);obj.updateMatrix();groups.get(name).items.push(obj.matrix.clone());
      }
      function rod(name,material,a,b,r) {
        const start=new T.Vector3(...a),dir=new T.Vector3(...b).sub(start),len=dir.length();
        const center=start.addScaledVector(dir,.5).toArray(),q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());
        instance(name,cyl,material,center,[r,len,r],q);
      }
      const paint=new T.MeshStandardMaterial({color:0xd7d5c6,roughness:.94});
      for(let x=westEdge+.57;x<eastEdge-.23;x+=.84)
        instance("大学路过街线",cube,paint,[x,grade(walkZ)+.002,walkZ],[.29,.004,1.19]);
      for(let z=face+1.37;z<back-1.17;z+=.81)
        instance("西侧支路过街线",cube,paint,[crossX,roadLevel(crossX)-margin+.002,z],[1.49,.004,.27]);

      // Long rounded islands, visibly raised at the front edge and open between the two lawns.
      for(const b of beds){
        const points=[],indices=[],soilPoints=[],soilFaces=[];
        const outline=[];
        for(let end=0;end<2;end++)for(let j=0;j<=32;j++)outline.push([Math.PI*(end+j/32),b.z+(1-2*end)*(b.b-b.a)]);
        outline.push(outline[0]);
        for(const [j,[a,cz]] of outline.entries()){
          for(const [dr,dy] of [[0,.003],[0,.136],[-.13,.136],[-.13,.091]]){
            const x=b.x+(b.a+dr)*Math.cos(a),z=cz+(b.a+dr)*Math.sin(a);
            points.push(x,walkY(z)+dy,z);
          }
          const px=b.x+(b.a-.125)*Math.cos(a),pz=cz+(b.a-.125)*Math.sin(a);
          soilPoints.push(px,walkY(pz)+.093,pz);
          if(j>0){const n=j*4;for(let k=0;k<3;k++)indices.push(n+k-4,n+k+1,n+k,n+k-4,n+k-3,n+k+1);}
        }
        soilPoints.push(b.x,walkY(b.z)+.092,b.z);
        for(let j=0;j<outline.length-1;j++)soilFaces.push(outline.length,j+1,j);
        for(const [name,p,ix,mat] of [["理科楼花池弧形压边",points,indices,lip],["理科楼花池种植土",soilPoints,soilFaces,mulch]]){
          const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();
          const mesh=new T.Mesh(g,mat);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
        }
      }
      const foliage=new T.MeshStandardMaterial({map:samples.scienceHedge,color:0xaaba7d,roughness:.95,side:T.DoubleSide});
      const azalea=new T.MeshStandardMaterial({map:samples.scienceFlowers,color:0xb9ada5,roughness:.91,side:T.DoubleSide});
      for(const b of beds)for(const shrubs of [false,true]){
        const p=[],uv=[],ix=[],cols=11,rows=92;
        for(let i=0;i<=rows;i++){
          const z=b.z+(2*i/rows-1)*(b.b-.15),tip=Math.max(0,Math.abs(z-b.z)-(b.b-b.a));
          const span=Math.sqrt(Math.max(.001,(b.a-.12)**2-tip*tip)),edge=.31+.19*Math.sin(z);
          for(let j=0;j<=cols;j++){
            const t=j/cols,s=shrubs?lerp(edge,.99,t):lerp(-.99,edge,t),x=b.x+s*span;
            const bound=Math.min(1,span*1.55),h=shrubs?.25:.38;
            const rim=.18*(1-Math.abs(s)**3),wave=.06*Math.sin(z*2.5+s)+.043*Math.sin(z*4.1-s*2.7);
            const y=walkY(z)+.091+(h+rim+wave+.025*Math.sin(16*z+19*s))*bound*
              (.32+.68*smoothstep(Math.min(t,1-t),0,.16));
            p.push(x,y,z);uv.push((x+.83*y)*2.9+Math.sin(z)*.12,(z-.68*y)*3.1);
            if(i && j){const n=i*(cols+1)+j;ix.push(n-cols-2,n-1,n,n-cols-2,n,n-cols-1);}
          }
        }
        const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));
        g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
        const mesh=new T.Mesh(g,shrubs?foliage:azalea);mesh.castShadow=mesh.receiveShadow=true;
        mesh.name=shrubs?"前场黄绿矮篱":"前场杜鹃花带";group.add(mesh);
      }
      for(const [z] of treeRow){
        const x=avenueX(z)-5.46,y=walkY(z);
        instance("行道树树池土",cube,soil,[x,y+.005,z],[1.12,.012,1.45]);
        for(const side of [-1,1]){
          instance("树池石框",cube,lip,[x+side*.594,y+.020,z],[.075,.041,1.60]);
          instance("树池石框",cube,lip,[x,y+.020,z+side*.76],[1.26,.041,.076]);
        }
      }
      const metal=new T.MeshStandardMaterial({color:0x96a0a0,metalness:.46,roughness:.48});
      const lamp=new T.MeshStandardMaterial({color:0x66777c,metalness:.47,roughness:.44});
      const lens=new T.MeshStandardMaterial({color:0xe1e4d5,roughness:.45});
      const divider=new T.MeshStandardMaterial({color:0xbec1b6,metalness:.36,roughness:.56});
      for(let z=144.8;z<junction.start+5;z+=1.66){
        const a=avenueX(z),b=avenueX(z+1.66),y=grade(z),endY=grade(z+1.66);
        instance("大学路中央隔栏底座",cube,lamp,[a,y+.044,z],[.32,.089,.29]);
        rod("中央隔栏立柱",divider,[a,y+.083,z],[a,y+.59,z],.035);
        for(const h of [.13,.50])rod("中央隔栏横杆",divider,[a,y+h,z],[b,endY+h,z+1.66],.020);
        for(let i=1;i<=7;i++){
          const t=i/8,x=lerp(a,b,t),v=z+t*1.66,at=lerp(y,endY,t);
          rod("中央隔栏细杆",divider,[x,at+.13,v],[x,at+.50,v],.010);
        }
      }
      for(const [z,side] of [[146.8,-1],[174.6,-1],[199.5,-1],[227.7,-1],[257.5,-1],[285.5,-1],[154.3,1],[183.1,1],[215.2,1],[245.8,1],[261.8,1],[294.9,1],[316.3,-1],[325.5,1]]){
        const x=avenueX(z)+side*5.02,y=walkY(z);
        rod("大学路灯脚",metal,[x,y,z],[x,y+.26,z],.13);
        rod("大学路灯杆",metal,[x,y+.23,z],[x,y+4.85,z],.070);
        let prev=[x,y+4.42,z];
        for(let i=1;i<=9;i++){
          const t=i/9,next=[x-side*.97*t,y+4.42+.64*t+.17*Math.sin(Math.PI*t),z];
          rod("大学路弯臂",metal,prev,next,.037);prev=next;
        }
        instance("大学路灯罩",cube,lamp,[prev[0]-side*.21,prev[1],z],[.57,.074,.25]);
        instance("大学路灯罩玻璃",cube,lens,[prev[0]-side*.22,prev[1]-.042,z],[.46,.024,.19]);
      }
      for(const [name,{geo,material,items}] of groups){
        const mesh=new T.InstancedMesh(geo,material,items.length);items.forEach((a,i)=>mesh.setMatrixAt(i,a));
        mesh.name=name;mesh.receiveShadow=true;mesh.castShadow=!name.includes("过街线");group.add(mesh);
      }
      art.build(group,m,crossSection,samples);
    }
    return {art,junction,axis,eastEdge,westEdge,crossX,pathX,grade,walkY,branchY,height,canWalk,region,build,walkStart};
  }
  window.CampusScienceAvenue={create,stops,beds,treeRow};
})();
