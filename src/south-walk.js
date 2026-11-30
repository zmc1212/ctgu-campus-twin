// Local coordinates use the library as origin. The north wing of the IT Centre faces the south lane.
(() => {
  const T=window.THREE, mix=T.MathUtils.lerp, clamp=T.MathUtils.clamp;
  const pathZ=43.40;
  // Individual trunks stand in the two planted margins of the east-west road.
  const trees=[
    [-22.7,33.64,5.72,2.45,"broadleaf",-.41,.16],[-29.1,33.22,6.28,2.79,"broadleaf",.26,.49],
    [-36.0,33.55,6.92,3.05,"broadleaf",-.45,.21],[-42.6,33.18,5.45,2.57,"broadleaf",.23,.15],
    [-49.8,33.60,6.53,2.92,"broadleaf",.18,-.42],[-57.2,33.32,6.14,2.70,"broadleaf",-.37,.26],
    [-62.8,33.52,4.78,2.05,"cedar",-.16,.12],
    [-25.7,39.91,4.83,2.29,"broadleaf",.24,.32],[-32.25,40.17,5.61,2.49,"broadleaf",-.31,.18],
    [-39.7,39.76,6.45,2.91,"broadleaf",.28,-.26],[-46.35,40.06,5.62,2.55,"broadleaf",-.21,.29],
    [-53.6,39.76,6.00,2.66,"broadleaf",.30,.18],[-60.2,39.98,5.22,1.91,"cedar",-.07,.23],
    [-15.1,39.7,5.27,2.31,"broadleaf",.34,-.12],[-12.6,33.32,5.9,2.70,"broadleaf",-.35,.11],
    [-5.7,33.51,6.1,2.85,"broadleaf",-.09,.24],[1.1,33.38,6.37,3.04,"broadleaf",.28,.21],
    [7.8,33.29,6.21,2.9,"broadleaf",.14,-.23],[14.8,33.43,6.56,2.98,"broadleaf",.32,.15],
    [21.4,33.37,5.62,2.71,"broadleaf",-.12,.26],[-6.7,40.12,5.62,2.4,"broadleaf",-.23,-.13],
    [1.8,39.90,5.93,2.72,"broadleaf",.29,.12],[9.9,40.18,6.37,2.95,"broadleaf",-.25,.22],
    [18.2,40.08,5.78,2.67,"broadleaf",.21,-.18],[-70.9,48.3,5.57,2.35,"broadleaf",.32,.12],
  ];
  const stops={
    "library-south":{place:"图书馆正门 · 南侧路线",section:"library",hint:"下门前左侧石阶，在广场边向左转，沿弧形馆翼往南走",x:-15.22,z:3.1,look:[-32.4,1.28,6.9]},
    "south-lane":{place:"图书馆南侧园路",section:"library",hint:"园路向西至信息技术中心，向东可沿翠屏山步道走到文科楼群",x:-25.40,z:30.12,look:[-17.1,2.1,36.4]},
    "it-side":{place:"信息技术中心北侧",section:"teaching",hint:"沿窗下的人行道向西，经过半圆外廊后可下到求索溪",x:-44.25,z:43.20,look:[-58.2,3.62,47.8]},
    "south-quay":{place:"求索溪东岸石阶",section:"river",hint:"下石阶可沿溪散步，原路上行可返回教学楼",x:0,z:pathZ,look:[]},
  };
  function stone(color, spacing) {
    const mat=new T.MeshStandardMaterial({color,roughness:.91});
    mat.onBeforeCompile=s=>{
      s.vertexShader="varying vec2 vCourse;\n"+s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
          vec4 point=vec4(position,1.);
          #ifdef USE_INSTANCING
            point=instanceMatrix*point;
          #endif
          vCourse=abs(normal.y)>.65?point.xz:(abs(normal.x)>abs(normal.z)?point.zy:point.xy);`);
      s.fragmentShader=`varying vec2 vCourse;
        float grain(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
        `+s.fragmentShader.replace("#include <color_fragment>",`
          #include <color_fragment>
          vec2 cell=vec2(${spacing[0].toFixed(2)},${spacing[1].toFixed(2)});
          vec2 s=vCourse.yx; s.y+=mod(floor(s.x/cell.x),2.)*cell.y*.5;
          vec2 gap=abs(fract(s/cell+.5)-.5)*cell;
          float aa=max(.002,max(fwidth(s.x),fwidth(s.y))*.55);
          float seam=1.-smoothstep(.002,.006+aa,min(gap.x,gap.y));
          float speck=grain(floor(vCourse*112.));
          vec2 p=vCourse*2.8, f=smoothstep(vec2(0.),vec2(1.),fract(p));
          float m=mix(mix(grain(floor(p)),grain(floor(p)+vec2(1.,0.)),f.x),
            mix(grain(floor(p)+vec2(0.,1.)),grain(floor(p)+1.),f.x),f.y);
          diffuseColor.rgb*=.94+.12*m;
          diffuseColor.rgb*=(.91+.15*grain(floor(s/cell)))*(1.-.29*seam*(1.-smoothstep(.02,.10,aa)));
          diffuseColor.rgb*=1.+(speck-.5)*.25*(1.-smoothstep(.003,.017,aa));`);
    };
    mat.customProgramCacheKey=()=>"south-course"+spacing.join("-");
    return mat;
  }
  function create({groundAt,quayPath,upperPath}) {
    const strips=[];
    const lowX=quayPath(pathZ)+.35, highX=upperPath(pathZ)-.12;
    const low=groundAt(quayPath(pathZ),pathZ)+.024, high=groundAt(upperPath(pathZ),pathZ)+.032;
    // Seven rises per flight give roughly 17.5 cm risers at the site's scale.
    const lowerLanding=.81, upperLanding=.76, rest=1.02, perFlight=7, count=perFlight*2;
    const tread=(highX-lowX-lowerLanding-upperLanding-rest)/count, rise=(high-low)/count;
    const stairHalf=1.12, bottom=lowX+lowerLanding, mid=bottom+perFlight*tread;
    // The dark brick towpath extends just beneath the first stone riser.
    function quayEdge(z,edge) {
      const join=1-T.MathUtils.smoothstep(Math.abs(z-pathZ),stairHalf,stairHalf+.55);
      return mix(edge,Math.max(edge,bottom+.22),join);
    }
    function stairLevel(x,z) {
      if(x<lowX || x>highX || Math.abs(z-pathZ)>stairHalf+.27) return null;
      if(x<bottom) return mix(groundAt(lowX,z)+.024,low,clamp((x-lowX)/lowerLanding,0,1));
      if(x<mid) return low+(Math.floor((x-bottom)/tread)+1)*rise;
      if(x<mid+rest) return low+perFlight*rise;
      const upper=mid+rest;
      if(x<highX-upperLanding) return low+(perFlight+1+Math.min(perFlight-1,Math.floor((x-upper)/tread)))*rise;
      return mix(high,groundAt(highX,z)+.032,clamp((x-highX+upperLanding)/upperLanding,0,1));
    }
    // The approach gains height gradually from the road to the upper bank path.
    const slopeFoot=-69.80;
    function upperApproach(x,z) {
      return mix(groundAt(highX,z)+.032,.053,T.MathUtils.smoothstep(x,highX,slopeFoot));
    }
    // Cut the terrain beneath the actual treads. Blend into the unaltered bank behind the cheek walls.
    function bankHeight(x,z,natural) {
      const depth=Math.abs(z-pathZ)-stairHalf-.14;
      if(x<lowX || x>slopeFoot || depth>.73) return natural;
      const cut=x>highX?upperApproach(x,z):stairLevel(x,clamp(z,pathZ-stairHalf,pathZ+stairHalf));
      return mix(Math.min(natural,cut-.16),natural,T.MathUtils.smoothstep(depth,0,.73));
    }
    function sections(name,rows,type) {
      const triangles=[], bounds=new T.Box2();
      for(let i=1;i<rows.length;i++) {
        const [a,b]=rows[i-1],[c,d]=rows[i];
        triangles.push([a,c,b],[b,c,d]);
      }
      for(const row of rows) for(const p of row) bounds.expandByPoint(new T.Vector2(p[0],p[2]));
      strips.push({name,rows,triangles,bounds,type});
    }
    const coords=(x,z)=>new T.Vector3(x,0,z);
    function makePath(name,points,width,type,level) {
      const curve=new T.CatmullRomCurve3(points.map(([x,z])=>coords(x,z)),false,"centripetal");
      const n=Math.ceil(curve.getLength()/.38),rows=[];
      for(let i=0;i<=n;i++) {
        const p=curve.getPointAt(i/n),d=curve.getTangentAt(i/n);
        rows.push([-1,1].map(side=>{
          const x=p.x-side*d.z*width,z=p.z+side*d.x*width;
          return [x,level(x,z),z];
        }));
      }
      sections(name,rows,type);
    }
    const dry=(x,z)=>groundAt(x,z)+.053;
    makePath("图书馆南侧弧形人行道",[[-32.4,16.16],[-32.4,22.3],[-31.48,25.65],[-28.35,28.75],
      [-24.45,30.43],[-20.85,30.76],[-18.65,31.67],[-17.9,33.05],[-17.9,34.72]],.94,"walk",
      (x,z)=>mix(.040,.056,T.MathUtils.smoothstep(z,16.16,19))-.016*T.MathUtils.smoothstep(z,33.7,34.72));
    const lane=[];
    for(let x=-65.5;x<=30.5;x+=2) lane.push([34.72,38.08].map(z=>[x,groundAt(x,z)+.04,z]));
    sections("两楼之间的院路",lane,"drive");
    makePath("信息技术中心北侧人行道",[[-17.9,38.08],[-17.95,39.75],[-18.85,41.95],[-20.8,43.25],
      [-23.35,pathZ],[-39,pathZ],[-56,pathZ],[-62.9,pathZ],[-69.8,pathZ],[highX,pathZ]],1.12,"walk",
      (x,z)=>x<slopeFoot?upperApproach(x,z):mix(.04,dry(x,z),T.MathUtils.smoothstep(z,38.08,39)));
    function hit(x,z) {
      const step=stairLevel(x,z);
      if(step!==null) return step;
      for(const {bounds,triangles} of strips) {
        if(x<bounds.min.x-.001||x>bounds.max.x+.001||z<bounds.min.y-.001||z>bounds.max.y+.001) continue;
        for(const [a,b,c] of triangles) {
          const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],dx=x-a[0],dz=z-a[2];
          const det=ux*vz-uz*vx;
          if(Math.abs(det)<1e-9) continue;
          const u=(dx*vz-dz*vx)/det,v=(ux*dz-uz*dx)/det;
          if(u>=-.00001 && v>=-.00001 && u+v<=1.00001) return a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]);
        }
      }
      return null;
    }
    function blocked(x,z) {
      const edge=Math.abs(z-pathZ);
      return x>bottom-.18 && x<highX-.63 && edge>stairHalf-.07 && edge<stairHalf+.26;
    }
    function build(scene,materials) {
      const group=new T.Group();group.name="图书馆南侧至信息技术中心";scene.add(group);
      const path=stone(0x909088,[.40,.68]), granite=stone(0x81837a,[.34,1.13]);
      const maps=window.CampusNorthGate.surfaceMaps();
      const drive=new T.MeshStandardMaterial({map:maps.road,normalMap:maps.roadNormal,normalScale:new T.Vector2(.34,.34),
        color:0xc4c3bd,roughness:.86,envMapIntensity:.48});
      const kerb=stone(0x828076,[.38,.86]), cheekStone=stone(0x77786d,[.26,.62]);
      cheekStone.side=T.DoubleSide;
      const batches=new Map(), transform=new T.Object3D();
      function block(mat,x,y,z,w,h,d,yaw=0) {
        transform.position.set(x,y,z);transform.scale.set(w,h,d);transform.rotation.set(0,yaw,0);
        transform.updateMatrix();if(!batches.has(mat))batches.set(mat,[]);
        batches.get(mat).push(transform.matrix.clone());
      }
      function surface(name,quads,material) {
        const xyz=[],uv=[];
        for(const [a,b,c,d] of quads) {
          const normal=new T.Vector3().crossVectors(new T.Vector3(...b).sub(new T.Vector3(...a)),new T.Vector3(...c).sub(new T.Vector3(...a)));
          const upright=Math.abs(normal.y)<Math.max(Math.abs(normal.x),Math.abs(normal.z));
          const horizontalAxis=Math.abs(normal.x)>Math.abs(normal.z)?2:0;
          for(const p of [a,b,c,c,d,a]){
            xyz.push(...p);
            if(upright) uv.push(p[horizontalAxis]/1.8,p[1]/1.22);
            else uv.push(p[0]/2.25,p[2]/2.25);
          }
        }
        const geo=new T.BufferGeometry();
        geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
        geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
        geo.computeVertexNormals();
        const mesh=new T.Mesh(geo,material);mesh.name=name;mesh.receiveShadow=true;group.add(mesh);
        return mesh;
      }
      path.side=drive.side=granite.side=kerb.side=T.DoubleSide;
      for(const strip of strips) {
        const faces=[];
        for(let i=1;i<strip.rows.length;i++) {
          const [a,b]=strip.rows[i-1],[c,d]=strip.rows[i];
          // Ribbons face upwards irrespective of their direction of travel.
          const upwards=(c[0]-a[0])*(b[2]-a[2])-(c[2]-a[2])*(b[0]-a[0])<0;
          faces.push(upwards?[c,d,b,a]:[c,a,b,d]);
        }
        surface(strip.name,faces,strip.type==="drive"?drive:path);
        if(strip.type==="drive") continue;
        for(const side of [0,1]) {
          const quads=[];
          for(let i=1;i<strip.rows.length;i++) {
            const a=strip.rows[i-1][side],b=strip.rows[i][side];
            quads.push([a,b,[b[0],b[1]-.09,b[2]],[a[0],a[1]-.09,a[2]]]);
          }
          surface("人行道侧缘",quads,kerb);
        }
      }
      const z0=pathZ-stairHalf,z1=pathZ+stairHalf,tops=[],faces=[],walls=[],caps=[];
      function landing(l,r,y0,y1) {
        tops.push([[l,y0(z1),z1],[r,y1(z1),z1],[r,y1(z0),z0],[l,y0(z0),z0]]);
      }
      function cheek(l,r,y0,y1) {
        for(const side of [-1,1]){
          const a=pathZ+side*stairHalf,b=a+side*.19;
          const v=(x,y,z)=>[x,y,z];
          walls.push([v(l,y0,a),v(r,y1,a),v(r,y1-.45,a),v(l,y0-.45,a)],
            [v(l,y0,b),v(r,y1,b),v(r,y1,a),v(l,y0,a)],
            [v(l,y0,b),v(l,y0-.45,b),v(r,y1-.45,b),v(r,y1,b)]);
          const inner=a-side*.021,outer=b+side*.022;
          caps.push([v(l,y0+.006,inner),v(r,y1+.006,inner),v(r,y1+.032,a),v(l,y0+.032,a)],
            [v(l,y0+.032,a),v(r,y1+.032,a),v(r,y1+.032,b),v(l,y0+.032,b)],
            [v(l,y0+.032,b),v(r,y1+.032,b),v(r,y1+.006,outer),v(l,y0+.006,outer)]);
        }
      }
      for(let i=0;i<count;i++) {
        const l=bottom+i*tread+(i>=perFlight?rest:0),r=l+tread,y=low+(i+1)*rise;
        landing(l,r,()=>y,()=>y);
        faces.push([[l,y,z1],[l,y,z0],[l,y-rise,z0],[l,y-rise,z1]]);
        cheek(l,r,y+.10,y+.10+rise);
        if(i+1===perFlight){landing(r,r+rest,()=>y,()=>y);cheek(r,r+rest,y+.10+rise,y+.10+rise);}
      }
      landing(highX-upperLanding,highX,()=>high,z=>stairLevel(highX,z));
      surface("求索溪东岸下行踏面",tops,granite);
      surface("求索溪东岸踏步立板",faces,kerb);surface("求索溪下岸石阶侧墙",walls,cheekStone);
      surface("溪岸石阶压顶",caps,kerb);
      // Short kerbstones and flush gullies pick out the road crossing and the breaks between tree beds.
      for(const z of [34.70,38.10]) for(let x=-64.85;x<30.3;x+=1.13) {
        if(Math.abs(x+17.90)<1.82) continue;
        block(kerb,x,groundAt(x,z)+.069,z,1.119,.105,.127);
      }
      const iron=new T.MeshStandardMaterial({color:0x484c47,roughness:.79});
      for(const [x,z] of [[-31.6,34.85],[-50.1,37.94],[-62.2,37.94],[-20.5,34.85]]) {
        block(iron,x,.042,z,.55,.012,.24);
        for(let j=0;j<7;j++) block(materials.bridgeRail,x-.23+j*.077,.052,z,.023,.014,.19);
      }
      // Staggered beds leave breaks at the pedestrian crossings. Gaps between groups expose the trunks.
      const bushes=[], tint=new T.Color();
      const shrub=new T.SphereGeometry(1,19,13),attr=shrub.attributes.position;
      for(let i=0;i<attr.count;i++) {
        const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i),f=1+.049*Math.sin(x*17+y*8)*Math.cos(z*11-y*9);
        attr.setXYZ(i,x*f,y*f,z*f);
      }
      shrub.computeVertexNormals();
      for(const [cx,cz,w,d] of [[-29.8,40.24,5.4,1.03],[-43.8,40.24,6.1,1.15],[-56.4,40.22,4.6,1.04],
        [-39.55,32.98,4.76,1.10],[-53.6,32.97,4.25,.98],[-71.5,41.0,2.67,.84]]){
        block(materials.soil,cx,groundAt(cx,cz)+.018,cz,w,.027,d);
        for(let j=0;j<Math.ceil(w/.46);j++){
          const x=cx-w/2+.27+j*.45,z=cz+.15*Math.sin(j*1.87+cx),y=groundAt(x,z);
          const ht=.25+.09*(.5+.5*Math.cos(j*1.21));
          transform.position.set(x,y+ht*.71,z);transform.rotation.set(0,j*2.4,0);
          transform.scale.set(.43+.073*Math.sin(j*1.19),ht,.38+.055*Math.cos(j*1.34));transform.updateMatrix();
          bushes.push([transform.matrix.clone(),.78+.16*Math.sin(j*2.98+cx)]);
        }
      }
      const shrubs=new T.InstancedMesh(shrub,materials.hedge,bushes.length);
      bushes.forEach(([matrix,v],i)=>{shrubs.setMatrixAt(i,matrix);shrubs.setColorAt(i,tint.setRGB(v*.92,v,v*.87));});
      shrubs.castShadow=shrubs.receiveShadow=true;group.add(shrubs);
      for(const [mat,matrices] of batches) {
        const mesh=new T.InstancedMesh(new T.BoxGeometry(),mat,matrices.length);
        matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.receiveShadow=mesh.castShadow=true;group.add(mesh);
      }
    }
    // From the towpath the steps and the water should both read in the arrival view.
    const quayStop=stops["south-quay"];
    quayStop.z=pathZ-5.5;
    quayStop.x=quayPath(quayStop.z)-.64;
    quayStop.look=[quayPath(pathZ)+2.9,low+1.04,pathZ+1.4];
    return {build,height:hit,bankHeight,blocked,quayEdge};
  }
  function region(x,z){
    if(z>35.5 && z<51 && x< -72.5) return "south-quay";
    if(z>=38.10 && z<46.35 && x> -72.5 && x< -10) return "it-side";
    if(z>=16.2 && z<39.4 && x> -65.5 && (x< -11 || (z>33.4 && x<30.5))) return "south-lane";
    return null;
  }
  window.CampusSouthWalk={create,trees,stops,region};
})();
