// Local X increases away from the east water edge. Local Z follows the creek south.
(() => {
  const T=window.THREE, mix=T.MathUtils.lerp, smooth=T.MathUtils.smoothstep;
  const stepsAt=43.4, end=94.5;
  const stops={
    "creek-walk":{place:"信息技术中心 · 下溪石阶",section:"river",hint:"沿石阶下到水边，向左转，顺东岸往南走"},
    "willow-quay":{place:"求索溪 · 柳荫步道",section:"river",hint:"面向南，右手是溪水，沿灰石步道从桥下穿过"},
    "it-south-bank":{place:"信息技术中心南翼 · 溪畔",section:"teaching",hint:"从柳枝间看南翼横向遮阳板，向北可回到两翼之间的连廊"},
    "quay-bend":{place:"南翼以南 · 溪岸转弯",section:"river",hint:"顺东岸再往南，经过行政楼，沿收窄的水面走到九章桥侧石阶"},
  };
  function create({channel,halfWater,quayPath,upperPath,naturalGround}) {
    const shore=z=>channel(z)+halfWater(z);
    const north=CAMPUS.buildings.find(b=>b.id==="it-north"), south=CAMPUS.buildings.find(b=>b.id==="it-south");
    const library=CAMPUS.buildings.find(b=>b.id==="library");
    const bridgeZ=(north.y+south.y)/2-library.y, bx=channel(bridgeZ), water=halfWater(bridgeZ);
    const archL=bx-water-.13, archR=bx+water+.10, shoreX=shore(bridgeZ);
    const left=Math.max(bx-10.4,-99.25), right=upperPath(bridgeZ)-.61, halfDeck=1.64;
    const eastPier=shoreX+3.55, westPier=archL-1.2;
    const eastHeight=naturalGround(right,bridgeZ)+.042, westHeight=naturalGround(left,bridgeZ)+.042;
    const flights=[{z:55.7,half:2.53},{z:81.2,half:2.94}];
    const first=2.69, run=.46, rise=.105, n=4, last=first+run*n+.44;
    const toe=z=>naturalGround(quayPath(z),z)+.024;
    function terrace(x,z) {
      const d=x-shore(z)-first;
      return d>=0 && d<=last-first && flights.some(f=>Math.abs(z-f.z)<=f.half) ?
        toe(z)+Math.min(n,Math.floor(d/run)+1)*rise : null;
    }
    function bankHeight(x,z,natural) {
      if(x>=eastPier && x<right && Math.abs(z-bridgeZ)<halfDeck+.65) {
        const edge=Math.max(smooth(Math.abs(z-bridgeZ),halfDeck-.10,halfDeck+.65),smooth(x,right-.50,right));
        natural=mix(Math.min(natural,deckY(x)-.16),natural,edge);
      }
      const d=x-shore(z);
      if(d<first-.14 || d>last+.56) return natural;
      for(const f of flights) {
        const outside=Math.abs(z-f.z)-f.half;
        if(outside>.63) continue;
        const level=toe(z)+Math.min(n,Math.max(1,Math.floor((d-first)/run)+1))*rise;
        const blend=Math.max(smooth(outside,.12,.63),smooth(d,last,last+.56));
        return mix(Math.min(natural,level-.11),natural,blend);
      }
      return natural;
    }
    function deckY(x) {
      if(x<westPier) return mix(westHeight,1.23,smooth(x,left,westPier));
      if(x>eastPier) return mix(1.23,eastHeight,smooth(x,eastPier,right));
      return 1.23+.25*Math.sin(Math.PI*(x-westPier)/(eastPier-westPier));
    }
    function onDeck(x,z) {return x>=left && x<=right && Math.abs(z-bridgeZ)<=halfDeck-.12;}
    // A walker under the eastern side span and one on the deck can share the same X,Z.
    function bridgeLayer(above,ox,oz,x,z) {
      const side=Math.abs(z-bridgeZ),inSpan=x>=left && x<=right;
      if(above) {
        if(inSpan && side>halfDeck-.12) return null;
        return inSpan;
      }
      if(!inSpan || side>halfDeck+.035) return false;
      const atEnd=x>=right-.90 || x<=left+.90;
      if(atEnd && onDeck(x,z) && (Math.abs(oz-bridgeZ)>halfDeck-.16 || ox>=right-.92 || ox<=left+.92)) return true;
      return false;
    }
    function blocks(x,z) {
      if(Math.abs(z-bridgeZ)>halfDeck+.04 || x<=left || x>=right) return false;
      // This is the open side passage between the arch springing and the bank abutment.
      return x<archR+.20 || x>eastPier-.18;
    }
    Object.assign(stops["creek-walk"],{x:upperPath(stepsAt)-.08,z:stepsAt,look:[quayPath(stepsAt),toe(stepsAt),stepsAt]});
    Object.assign(stops["willow-quay"],{x:quayPath(52.2)-.22,z:52.2,look:[quayPath(65)+.15,.36,65]});
    Object.assign(stops["it-south-bank"],{x:quayPath(77.8)-.62,z:77.8,look:[south.x-library.x-south.w/2,5.14,south.y-library.y-2.5]});
    Object.assign(stops["quay-bend"],{x:quayPath(91.7)-.20,z:91.7,look:[quayPath(105)-.9,.81,105]});
    function region(x,z) {
      if(z<=48.3 || z>end || x<shore(z)-.02 || x>upperPath(z)+.95) return null;
      return z<bridgeZ+2?"willow-quay":z<86.8?"it-south-bank":"quay-bend";
    }
    // Follow the distance along the water edge so the bond does not shear at bends.
    function courseUV(mesh) {
      const p=mesh.geometry.attributes.position, a=[];
      let distance=0,lastZ=p.getZ(0),lastX=shore(lastZ);
      for(let i=0;i<p.count;i++) {
        const z=p.getZ(i),edge=shore(z);
        if(z!==lastZ) {distance+=Math.hypot(edge-lastX,z-lastZ);lastZ=z;lastX=edge;}
        a.push(p.getX(i)-edge,distance,z);
      }
      mesh.geometry.setAttribute("quayCourse",new T.Float32BufferAttribute(a,3));
    }
    function paving(material,stone,cap=false) {
      const mat=material.clone();
      mat.onBeforeCompile=s=>{
        s.uniforms.quayGranite={value:stone};
        s.vertexShader="attribute vec3 quayCourse; varying vec3 vQuay;\n"+s.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\nvQuay=quayCourse;");
        s.fragmentShader=`varying vec3 vQuay; uniform sampler2D quayGranite;
          float quayHash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
          `+s.fragmentShader.replace("#include <map_fragment>",`
          vec3 base=diffuseColor.rgb;
          #include <map_fragment>
          float zone=smoothstep(42.5,47.5,vQuay.z);
          vec2 uv=vQuay.xy;
          float row=floor((uv.x-.44)/.223);
          float along=uv.y+${cap?"0.":"mod(row,2.)*.257"};
          vec2 cell=vec2(row,floor(along/${cap?"1.03":".514"}));
          vec2 joint=abs(fract(vec2((uv.x-.44)/.223,along/${cap?"1.03":".514"})+.5)-.5)*vec2(.223,${cap?"1.03":".514"});
          float dist=${cap?"joint.y":"min(joint.x,joint.y)"};
          float aa=max(.0009,max(fwidth(uv.x),fwidth(uv.y))*.53);
          float line=(1.-smoothstep(.0025,.006+aa,dist))*(1.-smoothstep(.023,.08,aa));
          float id=quayHash(cell);
          float mineral=texture2D(quayGranite,uv.yx*.67+vec2(id,.17*id)).g;
          float grit=quayHash(floor(uv*149.));
          vec3 slab=${cap?"mix(vec3(.43,.44,.41),vec3(.62,.61,.54),id)":"mix(vec3(.183,.20,.195),vec3(.315,.314,.292),id)"};
          slab*=(.76+.55*mineral)*(1.+(grit-.5)*.29*(1.-smoothstep(.003,.017,aa)));
          float waterEdge=exp(-max(uv.x-.43,0.)*6.);
          float worn=texture2D(quayGranite,uv.yx*.17+vec2(.73,.21)).r;
          slab*=1.-.46*line;
          slab*=1.-waterEdge*(.09+.12*worn);
          diffuseColor.rgb=mix(diffuseColor.rgb,base*slab,zone);`);
      };
      mat.customProgramCacheKey=()=>cap?"east-quay-coping":"east-quay-slabs";
      return mat;
    }
    function build(scene,m,beam) {
      const group=new T.Group();group.name="信息技术中心南翼溪岸";scene.add(group);
      // Concrete along the span is cast in long sections. Only the paving and treads have dressed joints.
      function masonry(color,cut) {
        const mat=new T.MeshStandardMaterial({color,roughness:.94,envMapIntensity:.28,side:T.DoubleSide});
        mat.onBeforeCompile=s=>{
          s.uniforms.quayQuarry={value:m.stone.map};
          s.vertexShader="varying vec3 vStonePos; varying vec3 vStoneNormal;\n"+s.vertexShader.replace("#include <begin_vertex>",
            "#include <begin_vertex>\nvStonePos=position;vStoneNormal=normal;");
          s.fragmentShader=`varying vec3 vStonePos; varying vec3 vStoneNormal; uniform sampler2D quayQuarry;
            float quayNoise(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
            float patina(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(quayNoise(i),quayNoise(i+vec2(1,0)),f.x),
              mix(quayNoise(i+vec2(0,1)),quayNoise(i+vec2(1)),f.x),f.y);}
            `+s.fragmentShader.replace("#include <color_fragment>",`
            #include <color_fragment>
            vec2 uv=abs(vStoneNormal.y)>.65?vStonePos.xz:(abs(vStoneNormal.z)>.64?vStonePos.xy:vStonePos.zy);
            float streak=patina(uv*vec2(5.2,.81)),weather=patina(uv*1.73),aa=max(fwidth(uv.x),fwidth(uv.y));
            float speck=(quayNoise(floor(uv*137.))-.5)*(1.-smoothstep(.004,.017,aa));
            float mineral=texture2D(quayQuarry,uv*.34+vec2(.42,.32)).g;
            diffuseColor.rgb*=.66+.22*weather+.10*streak+.27*mineral+.24*speck;
            diffuseColor.rgb*=1.-.21*(1.-smoothstep(-.83,-.36,vStonePos.y))*(.35+.65*streak);
            ${cut?`float station=vStonePos.z;float d=abs(fract(station/.93+.5)-.5)*.93;
            diffuseColor.rgb*=1.-.32*(1.-smoothstep(.002,.008+aa*.44,d))*(1.-smoothstep(.014,.052,aa));`:""}
            `);
        };
        mat.customProgramCacheKey=()=>cut?"creek-cut-stone":"creek-cast-stone";return mat;
      }
      const stone=masonry(0x888b86,true),shadowStone=masonry(0x494c49,false),weathered=masonry(0x62645f,false);
      const riser=masonry(0x71746e,true);
      function faces(name,quads,material) {
        const xyz=[],uv=[];
        for(const [a,b,c,d] of quads){
          const n=new T.Vector3().crossVectors(new T.Vector3(...b).sub(new T.Vector3(...a)),new T.Vector3(...c).sub(new T.Vector3(...a)));
          for(const p of [a,b,c,c,d,a]) {
            xyz.push(...p);
            if(Math.abs(n.y)>Math.max(Math.abs(n.z),Math.abs(n.x))) uv.push(p[0]/1.85,p[2]/1.85);
            else uv.push((Math.abs(n.z)>Math.abs(n.x)?p[0]:p[2])/1.85,p[1]/1.85);
          }
        }
        const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
        g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
        const mesh=new T.Mesh(g,material);mesh.name=name;mesh.receiveShadow=true;mesh.castShadow=true;group.add(mesh);return mesh;
      }
      const tops=[],fronts=[],cheeks=[];
      for(const f of flights) {
        for(let j=0;j<n;j++){
          const l=first+j*run,r=j+1===n?last:l+run,y=toe(f.z)+(j+1)*rise;
          for(let k=0;k<12;k++){
            const z0=f.z-f.half+2*f.half*k/12,z1=f.z-f.half+2*f.half*(k+1)/12;
            const p=(d,h,z)=>[shore(z)+d,h,z];
            tops.push([p(l,y,z0),p(l,y,z1),p(r,y,z1),p(r,y,z0)]);
            fronts.push([p(l,y,z1),p(l,y,z0),p(l,y-rise,z0),p(l,y-rise,z1)]);
            if(j===n-1) fronts.push([p(r,y,z0),p(r,y,z1),p(r,y-.48,z1),p(r,y-.48,z0)]);
            if(k===0 || k===11){
              const z=k===0?z0:z1,edge=z+(k===0?-.12:.12);
              cheeks.push([p(l,y+.035,z),p(r,y+.035,z),p(r,y+.035,edge),p(l,y+.035,edge)],
                [p(l,y+.035,edge),p(r,y+.035,edge),p(r,y-.27,edge),p(l,y-.27,edge)],
                [p(l,y+.035,z),p(l,y+.035,edge),p(l,y-.27,edge),p(l,y-.27,z)]);
            }
          }
        }
      }
      faces("南段岸坡宽石阶",tops,stone);faces("南段岸阶立面",fronts,riser);faces("岸阶侧缘",cheeks,riser);

      const z0=bridgeZ-halfDeck,z1=bridgeZ+halfDeck;
      const deck=[],band=[],arch=[],soffits=[],piers=[];
      for(let i=0;i<84;i++) {
        const x=mix(left,right,i/84),X=mix(left,right,(i+1)/84),y=deckY(x),Y=deckY(X);
        deck.push([[x,y,z0],[x,y,z1],[X,Y,z1],[X,Y,z0]]);
        for(const z of [z0,z1]) band.push([[x,y,z],[X,Y,z],[X,Y-.14,z],[x,y-.14,z]]);
        soffits.push([[x,y-.14,z0],[X,Y-.14,z0],[X,Y-.14,z1],[x,y-.14,z1]]);
      }
      for(let i=0;i<56;i++){
        const a=Math.PI*i/56,b=Math.PI*(i+1)/56;
        const section=t=>[(archL+archR)/2-Math.cos(t)*(archR-archL)/2,-.97+1.98*Math.sin(t)];
        const [x,y]=section(a),[X,Y]=section(b);
        for(const z of [z0+.075,z1-.075]) arch.push([[x,y,z],[X,Y,z],[X,Y+.24,z],[x,y+.24,z]]);
        soffits.push([[x,y,z0+.075],[X,Y,z0+.075],[X,Y,z1-.075],[x,y,z1-.075]]);
      }
      const support=(x,X,foot)=>{for(const z of [z0+.12,z1-.12])piers.push([[x,foot,z],[X,foot,z],[X,deckY(X)-.14,z],[x,deckY(x)-.14,z]]);
        for(const u of [x,X])piers.push([[u,foot,z0+.12],[u,foot,z1-.12],[u,deckY(u)-.14,z1-.12],[u,deckY(u)-.14,z0+.12]]);};
      support(archL-.25,archL+.12,-1.42);support(archR-.13,archR+.16,-1.42);
      support(left,westPier,-1.10);support(eastPier-.12,eastPier+.35,-1.10);
      // The abutment disappears into the bank. Its return walls follow both the road grade
      // and the actual turf, with a recessed line under the outside deck fascia.
      for(const z of [z0+.17,z1-.17]) for(let i=0;i<18;i++) {
        const x=mix(eastPier+.35,right,i/18),X=mix(eastPier+.35,right,(i+1)/18);
        const low=u=>Math.min(naturalGround(u,z)-.14,deckY(u)-.18);
        piers.push([[x,low(x),z],[X,low(X),z],[X,deckY(X)-.14,z],[x,deckY(x)-.14,z]]);
      }
      // Narrow open spandrels frame the arch. The bankside passage stays clear all the way through.
      for(const u of [.23,.50,.77]){
        const x=mix(archL,archR,u),foot=-.97+1.98*Math.sqrt(1-(2*u-1)**2)+.18;
        support(x-.084,x+.084,foot);
      }
      faces("两翼院前溪桥桥面",deck,stone);faces("溪桥檐带",band,weathered);
      faces("院前溪桥拱肋",arch,weathered);faces("溪桥拱内与板底",soffits,shadowStone);faces("溪桥桥台与墩",piers,weathered);
      for(const z of [z0+.075,z1-.075]){
        for(let i=0;i<=24;i++){
          const x=mix(left,right,i/24),y=deckY(x);
          beam(scene,m.bridgeRail,[x,y,z],[x,y+.58,z],.026,.97);
          if(i<24) for(const h of [.19,.38,.59]){
            const X=mix(left,right,(i+1)/24);beam(scene,m.bridgeRail,[x,y+h,z],[X,deckY(X)+h,z],h>.5?.035:.016,1);
          }
        }
      }
    }
    return {paving,courseUV,build,terrace,bankHeight,blocks,bridgeLayer,onDeck,deckY,region,end,bridgeZ};
  }
  window.CampusEastQuay={create,stops};
})();
