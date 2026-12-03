(() => {
  const T = window.THREE;
  const trunks = [];
  const tau = Math.PI * 2;

  function groundCover(rng, texture) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext("2d");
    const palette = ["#a87725","#b4892b","#c99937","#d6ad48","#bf9332","#d9b653","#9d7840"];
    for (let i = 0; i < 1050; i++) {
      const x = rng()*512, y = rng()*512, a = rng()*tau, size = 4.8 + rng()*4.6;
      const color = palette[Math.floor(rng()*palette.length)];
      const copiesX = x < 16 ? [x,x+512] : x > 496 ? [x,x-512] : [x];
      const copiesY = y < 16 ? [y,y+512] : y > 496 ? [y,y-512] : [y];
      for (const u of copiesX) for (const v of copiesY) {
        ctx.save(); ctx.translate(u,v); ctx.rotate(a); ctx.scale(size,size);
        ctx.fillStyle=color; ctx.strokeStyle="rgba(105,78,35,.60)"; ctx.lineWidth=.09;
        ctx.beginPath(); ctx.moveTo(0,.56); ctx.lineTo(0,.05); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0,.10); ctx.quadraticCurveTo(-.20,-.22,-.70,-.72);
        ctx.quadraticCurveTo(-.48,-1.09,-.12,-.94); ctx.lineTo(0,-.75);
        ctx.quadraticCurveTo(.38,-1.07,.66,-.70); ctx.quadraticCurveTo(.27,-.23,0,.10); ctx.fill();
        ctx.strokeStyle="rgba(252,225,146,.42)";ctx.lineWidth=.068;
        ctx.beginPath();ctx.moveTo(0,.05);ctx.lineTo(-.33,-.77);ctx.stroke();
        ctx.restore();
      }
    }
    const leaves=texture(canvas,4);
    leaves.wrapS=leaves.wrapT=T.RepeatWrapping;

    const makeField = base => {
      const c=document.createElement("canvas"); c.width=c.height=1024;
      const g=c.getContext("2d"); g.fillStyle=base; g.fillRect(0,0,1024,1024);
      g.scale(1024/336,1024/256); g.translate(194,120);
      return g;
    };
    const shade=makeField("white"), drift=makeField("black");
    function spot(g,x,z,r,stops) {
      const gradient=g.createRadialGradient(x,z,0,x,z,r);
      stops.forEach(([t,color])=>gradient.addColorStop(t,color));
      g.fillStyle=gradient;g.fillRect(x-r,z-r,2*r,2*r);
    }
    for (const [x,z,,r,kind] of trunks) {
      spot(shade,x,z,r*1.28,[[0,"#0006"],[.54,"#0003"],[1,"#0000"]]);
      spot(shade,x,z,.19+r*.30,[[0,"#000a"],[.45,"#0005"],[1,"#0000"]]);
      if (kind==="ginkgo") {
        spot(drift,x-1.2,z,r*1.75,[[0,"#ffff"],[.5,"#fffe"],[1,"#fff0"]]);
        spot(drift,x-3.6,z+1.1,r*1.38,[[0,"#fffc"],[.62,"#fff7"],[1,"#fff0"]]);
      }
    }
    const a=shade.getImageData(0,0,1024,1024), b=drift.getImageData(0,0,1024,1024);
    for (let i=0;i<a.data.length;i+=4) a.data[i+1]=b.data[i];
    shade.putImageData(a,0,0);
    const field=new T.CanvasTexture(shade.canvas);field.flipY=false;
    return { leaves, field };
  }

  function branchImage(kind, rng) {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const g = c.getContext("2d");
    const lakeWillow=kind==="lakeWillow",willow=kind==="willow" || lakeWillow;
    const fan=kind==="ginkgo" || kind==="greenGinkgo";
    const colors = kind==="greenGinkgo" ? ["#6e9445","#90ac50","#789a42","#729b53","#97b05c","#82a94a"] : fan ? ["#c27818","#df8e1b","#f0a526","#eeaf30","#f8cb4d","#c79323","#e2b948"] :
      lakeWillow ? ["#648249","#789351","#8ea259","#6e8d52","#97a667","#7f9559"] :
      willow ? ["#75834a","#879953","#a2a663","#899951","#778844","#b2b56a"] :
      kind==="olive" ? ["#839455","#a3a767","#7c8e55","#9b9e53","#a39a62","#89994b"] :
      kind==="spring" ? ["#477d37","#5d8d36","#77a33e","#50903e","#81a646","#658b3d","#91ad4e"] :
      ["#4f623b","#567442","#69834c","#688452","#788e4e","#566e43","#899a62"];
    const pick = a => a[Math.floor(rng() * a.length)];
    function line(x, y, x2, y2, w) {
      g.strokeStyle = fan ? "#826432" : "#605e3c";
      g.lineWidth = w;
      g.beginPath(); g.moveTo(x,y); g.lineTo(x2,y2); g.stroke();
    }
    function leaf(x, y, direction, length) {
      g.save(); g.translate(x,y); g.rotate(direction + Math.PI/2);
      const w = length * (fan ? .64 : lakeWillow ? .16 : willow ? .13 : .32) * (.75 + .38*rng());
      g.fillStyle = pick(colors);
      g.beginPath(); g.moveTo(0,0);
      if (fan) {
        g.quadraticCurveTo(-w*.09,-length*.27,-w,-length*.73);
        g.quadraticCurveTo(-w*.64,-length*1.13,-w*.15,-length);
        g.lineTo(0,-length*.84);
        g.quadraticCurveTo(w*.49,-length*1.15,w,-length*.76);
        g.quadraticCurveTo(w*.35,-length*.39,0,0);
      } else {
        g.quadraticCurveTo(-w*1.3,-length*.57,w*.13,-length);
        g.quadraticCurveTo(w*1.18,-length*.54,0,0);
      }
      g.fill();
      g.strokeStyle = fan ? "rgba(255,232,147,.49)" : "rgba(204,214,143,.43)";
      g.lineWidth = .8;
      g.beginPath(); g.moveTo(0,-1); g.lineTo(fan ? -w*.40 : w*.1,-length*.80); g.stroke();
      g.restore();
    }
    if(kind==="cedar"){
      // Flattened needle sprays sit in tiers around the leader, with open sky between tiers.
      const stem=(x,y,X,Y,color,width)=>{g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();};
      const shades=["#40593e","#516a4f","#617a54","#788956","#819165"];
      for(let k=-3;k<=3;k++){
        const rootX=251+k*6,tipX=255+k*72,tipY=49+Math.abs(k)*34;
        stem(rootX,470,tipX,tipY,"#716c4c",3.1);
        for(let j=1;j<=17;j++) for(const side of [-1,1]){
          const t=j/19,x=rootX+(tipX-rootX)*t,y=470+(tipY-470)*t;
          const run=(.18+.82*Math.sin(t*Math.PI))*rangeNeedle(26,58);
          const dx=side*run+(tipX-rootX)*.078,dy=-run*rangeNeedle(.61,1.05);
          stem(x,y,x+dx,y+dy,"#536449",1.6);
          for(let h=0;h<=8;h++){
            const v=h/9,px=x+v*dx,py=y+v*dy,l=rangeNeedle(5,13);
            for(const s of [-1,1]) stem(px,py,px+dx*.14+s*l*.61,py+dy*.13-l*.90,shades[Math.floor(rng()*shades.length)],1.6);
          }
        }
      }
      function rangeNeedle(a,b){return a+rng()*(b-a);}
    }else if(lakeWillow) {
      for(let i=0;i<10;i++) {
        const t=(i+.35)/10-.5,root=256+t*226,dx=t*242+(rng()-.5)*108;
        const start=16+rng()*96,drop=214+rng()*193+42*(1-Math.abs(t)*2);
        const count=Math.round(drop/9.4);
        let x=root,y=start;
        for(let j=1;j<=count;j++) {
          const f=j/count,nx=root+dx*Math.sin(f*1.31)+13*Math.sin(4*f+i)*f;
          const ny=start+drop*f;
          line(x,y,nx,ny,1.64-f*.84);
          const direction=Math.atan2(ny-y,nx-x);
          const side=(j+i)%2===0?1:-1;
          leaf(nx,ny,direction+side*(.48+rng()*.62),(11+rng()*16)*(1-.30*f));
          if(j%6===1 && f<.68) {
            const a=direction-side*.74,span=13+rng()*14;
            const tx=nx+Math.cos(a)*span,ty=ny+Math.sin(a)*span;
            line(nx,ny,tx,ty,.86);
            leaf(tx,ty,a+.58,12+rng()*9);
            leaf(tx,ty,a-.44,12+rng()*7);
          }
          x=nx;y=ny;
        }
      }
    }else if (willow) {
      for (let i=0; i<9; i++) {
        const a=(i/8-.5), startX=256 + a*176, dx=a*244 + (rng()-.5)*66;
        const drop=295 + (1-Math.abs(a))*115 + 48*rng(), top=12+36*rng();
        let x=startX, y=top;
        for (let j=1; j<=24; j++) {
          const f=j/24, nx=startX+dx*Math.sin(f*1.85)+18*Math.sin(f*3+i)*f;
          const ny=top+drop*f;
          line(x,y,nx,ny,2.0-f*1.2);
          for (const side of [-1,1]) leaf(nx,ny,Math.PI/2 + side*(.4+.70*rng()),13+15*rng());
          x=nx; y=ny;
        }
      }
    } else {
      // Each card depicts connected terminal twigs. Leaf bases follow the twig
      // tangent and ginkgo fans grow in bunches on short spurs.
      for (let stem=0; stem<3; stem++) {
        const rootX=253+(rng()-.5)*40, rootY=492-rng()*35;
        const dx=(stem-1)*97+(rng()-.5)*60, dy=-335-rng()*115;
        for (let s=1; s<=10; s++) {
          const f=s/10, ax=rootX+dx*f+16*Math.sin(f*2.8+stem), ay=rootY+dy*f;
          const prev=(s-1)/10;
          line(rootX+dx*prev+16*Math.sin(prev*2.8+stem),rootY+dy*prev,ax,ay,3.7-2.9*f);
          for (const side of [-1,1]) {
            const span=(.38+.62*Math.sin(Math.PI*f))*(69+rng()*61);
            const tx=ax+side*span, ty=ay-18-rng()*55;
            line(ax,ay,tx,ty,1.65);
            const a=Math.atan2(ty-ay,tx-ax);
            for (let j=1; j<=5; j++) {
              const t=(j+rng()*.24)/5, x=ax+(tx-ax)*t, y=ay+(ty-ay)*t;
              for (const flip of [-1,1]) leaf(x,y,a+flip*(.65+1.03*rng()), (fan?9:12)+rng()*10);
            }
          }
        }
      }
    }
    return c;
  }

  function distantTile(bounds,x,z,wasFar) {
    return Math.hypot(bounds.center.x-x,bounds.center.z-z)-bounds.radius>(wasFar?28:35);
  }

  function* buildInFrames(scene, materials, env) {
    const { groundAt, channel, halfWater, quayOffset, beam, texture, makeRandom } = env;
    let sliceEnd=performance.now()+8;
    function* checkpoint() {
      if(performance.now()<sliceEnd)return;
      yield;
      sliceEnd=performance.now()+8;
    }
    const rng=makeRandom(env.trees ? 22621 : 83219), range=(a,b)=>a+(b-a)*rng();
    const randomAngle=()=>rng()*tau;
    const transform=new T.Object3D(), tint=new T.Color();
    const atlas={}, batches=new Map(), canopyLod=[];
    const low=new T.Vector3(), high=new T.Vector3();
    let treeGroup=scene;
    const planted=env.trees ? [] : trunks;
    planted.length=0;
    const leafShape=new T.PlaneGeometry(1,1,2,2);
    const verts=leafShape.attributes.position;
    for (let i=0; i<verts.count; i++) {
      const x=verts.getX(i), y=verts.getY(i);
      verts.setZ(i,.15*(1-4*x*x)-.11*y*y+.07*y);
    }
    leafShape.computeVertexNormals();
    function sheetMaterial(name, canvas, sampledMap) {
      const map=sampledMap || texture(canvas, 2);
      // Mipmaps keep the leaf edges stable as they recede along the towpath.
      const m=new T.MeshLambertMaterial({ map, side:T.DoubleSide, alphaTest:.26 });
      m.name=name;
      // A spray contains hundreds of differently oriented leaves. Interpolate
      // light across the crown so a single sheet never reads as a lit rectangle.
      m.onBeforeCompile = s => {
        s.vertexShader = "attribute vec3 crownNormal;\n" + s.vertexShader.replace("#include <defaultnormal_vertex>", `
          #include <defaultnormal_vertex>
          vec3 across = normalize(instanceMatrix[0].xyz);
          transformedNormal = normalMatrix * normalize(crownNormal + across * position.x * .33 + vec3(0.,position.y*.3,0.));`);
        s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>",
          T.ShaderChunk.normal_fragment_begin.replace("normal = normal * faceDirection;", "")).
          replace("#include <lights_lambert_pars_fragment>", T.ShaderChunk.lights_lambert_pars_fragment
            .replace("saturate( dot( geometry.normal, directLight.direction ) )",
              "(.20 + .80 * saturate(dot(geometry.normal,directLight.direction)))"));
      };
      return m;
    }
    if(env.canopyMaps) {
      atlas.broadleaf=sheetMaterial("阔叶树梢",branchImage("spring",rng));
      atlas.willow=sheetMaterial("湖边柳梢",branchImage("willow",rng));
      atlas.lakeWillow=sheetMaterial("文思湖细柳梢",branchImage("lakeWillow",env.makeRandom(15408)));
      atlas.shadeleaf=sheetMaterial("背阴树梢",null,env.canopyMaps.sprig);
      atlas.sunleaf=sheetMaterial("向阳树梢",null,env.canopyMaps.sunleaf);
      atlas.spire=sheetMaterial("林缘尖冠",branchImage("spring",rng));
      atlas.ginkgo=sheetMaterial("溪岸银杏新叶",branchImage("greenGinkgo",env.makeRandom(1358)));
    } else for (const species of ["ginkgo","willow","broadleaf"]) {
      atlas[species]=sheetMaterial(species,branchImage(species,rng));
      yield* checkpoint();
    }
    if(env.landmarks) {
      atlas.cedar=sheetMaterial("楼间雪松针枝",branchImage("cedar",makeRandom(8640)));
      yield* checkpoint();
      atlas.streetleaf=sheetMaterial("大学路行道树叶枝",branchImage("spring",makeRandom(8721)));
      atlas.courtOlive=sheetMaterial("庭院浅色新梢",branchImage("olive",makeRandom(8328)));
      yield* checkpoint();
      const photos=window.CampusNorthGate.surfaceMaps();
      atlas.musicSpray=sheetMaterial("逸夫楼前实拍枝叶",null,photos.musicSpray);
      atlas.musicCrown=sheetMaterial("大学路树冠实拍取样",null,photos.musicCrown);
      atlas.fringe=sheetMaterial("桥头银杏的梢叶",null,window.CampusPlazaPaving.maps.goldTips);
      atlas.shadeleaf=sheetMaterial("桥畔阔叶细枝",null,window.CampusNorthGate.surfaceMaps().sprig);
    }
    function card(kind,x,y,z,w,h,angle,tilt,roll,shade,green=1,facing=angle) {
      const mat=atlas[kind];
      const tile=[treeGroup.id,kind,Math.floor(x/48),Math.floor(z/48)].join("/");
      if (!batches.has(tile)) batches.set(tile,{ parent:treeGroup, material:mat, items:[], bounds:new T.Box3() });
      const batch=batches.get(tile);
      transform.position.set(x,y,z);
      transform.rotation.set(tilt,angle,roll,"YXZ");
      transform.scale.set(w,h,Math.min(w,h));
      transform.updateMatrix();
      const n = new T.Vector3(Math.cos(facing)*.72, .86, Math.sin(facing)*.72).normalize();
      batch.items.push([transform.matrix.clone(), new T.Color(shade,shade*green,shade*.95),n]);
      const extent=.8*Math.max(w,h);
      batch.bounds.expandByPoint(low.set(x-extent,y-extent,z-extent));
      batch.bounds.expandByPoint(high.set(x+extent,y+extent,z+extent));
    }
    const wash=new T.MeshStandardMaterial({color:0xc9c7b7,roughness:.97});
    wash.onBeforeCompile=s=>{
      s.vertexShader="varying vec2 vWash;\n"+s.vertexShader.replace("#include <uv_vertex>","#include <uv_vertex>\nvWash=uv;");
      s.uniforms.barkGrain={value:materials.bark.map};
      s.fragmentShader="varying vec2 vWash; uniform sampler2D barkGrain;\n"+s.fragmentShader.replace("#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb*=.67+.57*texture2D(barkGrain,vWash*vec2(1.,.37)).r;");
    };
    function tree(x,z,h,r,kind,lean=null,roadside=false) {
      if(!env.trees && !lean && env.southWalk?.height(x,z)!=null) {
        // Keep background trunks off both flights and the surfaced cross street.
        for(const offset of [-2.2,2.4,-3.6,4.3]) if(env.southWalk.height(x,z+offset)==null && !window.CampusWalkNeighbors.contains(x,z+offset)){
          z+=offset;break;
        }
      }
      treeGroup=env.landmarks && x> -103 && x< -23 && z> -24 && z<46?env.landmarks:scene;
      const y=groundAt(x,z),golden=kind==="ginkgo",lakeWillow=kind==="lakeWillow";
      const willow=kind==="willow" || lakeWillow,spire=kind==="spire" || kind==="cedar";
      const leanX=lean?lean[0]:range(-.065,.065)*h, leanZ=lean?lean[1]:range(-.058,.058)*h;
      const streetTrunk=!!lean && kind==="broadleaf" && (roadside || (z>120 && z<295 && x< -98));
      const avenueTree=!!lean && kind==="broadleaf" && (z>32 && z<41 || streetTrunk);
      const diameter=h*(willow?.019:avenueTree?.019:.015)*range(.85,1.2);
      const color=range(.77,1.08), green=golden?range(.84,.99):range(.9,1.1);
      planted.push([x,z,diameter+.18,r,kind]);
      const axis=t=>[x+leanX*t*t,y+h*t,z+leanZ*t*t];
      // A separate bowed leader breaks the silhouette of the old willows leaning over the water.
      if(lean && willow) {
        const base=axis(.19), crotch=[x-leanX*.43,y+h*.52,z-leanZ*.61];
        beam(treeGroup,materials.bark,base,crotch,diameter*.72,.64);
        for(let k=0;k<4;k++) {
          const a=k*1.38+z, tip=[crotch[0]+Math.cos(a)*r*.63,y+h*(.68+.06*Math.sin(a)),crotch[2]+Math.sin(a)*r*.67];
          beam(treeGroup,materials.bark,crotch,tip,diameter*.39,.36);
          for(let j=0;j<5;j++) {
            const b=a+j*.46, length=h*(.20+.04*j);
            const end=[tip[0]+Math.cos(b)*.57,tip[1]-.43,tip[2]+Math.sin(b)*.65];
            beam(treeGroup,materials.bark,tip,end,diameter*.10,.26);
            card("willow",end[0],end[1]-length*.40,end[2],r*.27,length,b,.10*Math.sin(b),.15*Math.cos(b),.74+.045*j,.99,a);
          }
        }
      }
      const painted=!env.trees && (roadside || (z>96 && (z<153 || (x< -96 && z<295)))) && !willow && !spire;
      beam(treeGroup,painted?wash:materials.bark,[x,y-.07,z],[x,y+diameter*1.55,z],diameter*1.43,.68);
      for (let root=0;root<4;root++) {
        const a=root*Math.PI/2+range(-.5,.5), run=diameter*range(1.45,2.15);
        const rx=x+Math.cos(a)*run, rz=z+Math.sin(a)*run;
        beam(treeGroup,materials.bark,[x,y+diameter*.36,z],[rx,groundAt(rx,rz)-.034,rz],diameter*.35,.21);
      }
      const top=golden||spire?.99:willow?.70:.78;
      for (let i=0; i<4; i++) {
        const t=top*i/4;
        if(i===0 && painted){
          const cut=(.73+.105*Math.sin(z))/h,scale=1-.25*cut/(top/4);
          beam(treeGroup,wash,axis(0),axis(cut),diameter,scale);
          beam(treeGroup,materials.bark,axis(cut),axis(top/4),diameter*scale,.75/scale);
        } else beam(treeGroup,materials.bark,axis(t),axis(t+top/4),diameter*(1-.94*t),.75);
      }
      const count=golden?27:willow?14:22;
      const spin=randomAngle();
      for (let i=0; i<count; i++) {
        const t=(i+.35)/count;
        const angle=spin+i*2.39996+range(-.43,.43);
        const root=axis((spire?.13:golden?.22:willow?.28:avenueTree?.34:.26)+t*(spire?.82:golden?.67:willow?.34:avenueTree?.39:.45));
        const overRoad=streetTrunk ? 1+.16*Math.sin(angle+x)+.19*Math.cos(angle*2.0+z) : avenueTree ? 1+.18*Math.sin(angle)*(z<36?1:-1)+.12*Math.cos(2*angle+spin*.64) : 1;
        const reach=r*(golden||spire ? .16+.94*(1-t) : .43+.63*Math.sin((.15+.85*t)*Math.PI))*range(.85,1.15)*overRoad;
        const climb=h*(golden?.14:willow?.27:spire?.095:.23)*range(.72,1.25);
        const radial=(p,a,len,rise)=>[p[0]+Math.cos(a)*len,p[1]+rise,p[2]+Math.sin(a)*len];
        const fork=radial(root,angle,reach*.5,climb*.69);
        if(avenueTree && i<8 && i%2===0) {
          const bend=radial(root,angle+.23,reach*.22,climb*.54);
          beam(treeGroup,materials.bark,root,bend,diameter*.57,.78);
          beam(treeGroup,materials.bark,bend,fork,diameter*.41,.56);
        } else beam(treeGroup,materials.bark,root,fork,diameter*(1-.60*t)*(willow?.37:.31),.51);
        for (const side of [-1,1]) {
          const a=angle+side*range(.17,.94);
          const tip=radial(fork,a,reach*range(.40,.72),climb*(willow?.18:range(.27,.73)));
          beam(treeGroup,materials.bark,fork,tip,diameter*(1-.6*t)*.165,.22);
          const crownScale=spire ? 1.03-.70*t : golden ? 1-.37*t : env.canopyMaps ? .90 : 1;
          const scale=crownScale*r*range(.57,.86);
          for (let j=0; j<(willow?5:4); j++) {
            const q=.23+j*.24, jitter=scale*.42;
            const px=T.MathUtils.lerp(fork[0],tip[0],q)+range(-jitter,jitter);
            const pz=T.MathUtils.lerp(fork[2],tip[2],q)+range(-jitter,jitter);
            const py=T.MathUtils.lerp(fork[1],tip[1],q);
            const light=color*(.61+.30*q+.20*t)*range(.78,1.08);
            if (willow) {
              const length=h*range(.25,.49)*(lakeWillow?.65+.14*t:1);
              card(kind,px,py-length*.44,pz,scale*(lakeWillow?.78:.96),length,a+j*.94,
                range(-.32,.32),range(-.24,.24),light,green,a);
            } else {
              const streetTree=!env.trees && (roadside || (x< -98 && z>120 && z<204));
              const sampled=env.canopyMaps && kind==="broadleaf" && j===2;
              const leafKind=sampled ? (Math.sin(a)<.1 ? "sunleaf" : "shadeleaf") : streetTree && kind==="broadleaf" && j%2?"streetleaf":kind;
              if(lean && !spire && j===3 && i%2===0) {
                // The photograph contains the tip of a spray, a small fraction of a bough's width.
                // Keep the fine fans and the empty spaces between the boughs at walking distance.
                const tipScale=scale*(golden?.28:streetTree?.16:.33);
                card(golden?"fringe":"shadeleaf",px+Math.cos(a)*scale*.27,py+scale*.32,
                  pz+Math.sin(a)*scale*.27,tipScale,tipScale*1.22,a+j,range(-.56,.46),range(-.48,.46),light,green,a);
              }
              const spray=sampled ? scale*.74 : scale;
              card(leafKind,px,py+scale*range(.02,.40),pz,spray,spray*range(.89,1.22),a+j*1.47,
                range(-.94,.61),range(-.86,.86),light,green,a);
            }
          }
        }
      }
    }

    function* finishCanopies() {
      const coarseShape=new T.PlaneGeometry(1,1);
      for (const { parent, material:m, items:list, bounds } of batches.values()) {
        const geometry=leafShape.clone();
        const normals=new Float32Array(list.length*3);
        const mesh=new T.InstancedMesh(geometry,m,list.length);
        const thin=m!==atlas.grove && list.length>=12;
        const spaced=thin?list.filter((_,i)=>i%3!==1):list;
        const ordered=thin?spaced.concat(list.filter((_,i)=>i%3===1)):list;
        ordered.forEach(([matrix,color,n],i)=>{
          mesh.setMatrixAt(i,matrix); mesh.setColorAt(i,color); n.toArray(normals,i*3);
        });
        const crownNormal=new T.InstancedBufferAttribute(normals,3);
        geometry.setAttribute("crownNormal",crownNormal);
        geometry.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
        mesh.frustumCulled=true;
        mesh.castShadow=m!==atlas.grove;
        mesh.receiveShadow=true;
        const coarse=coarseShape.clone();
        coarse.setAttribute("crownNormal",crownNormal);
        coarse.boundingSphere=geometry.boundingSphere;
        canopyLod.push({mesh,fine:geometry,coarse,count:list.length,thinned:spaced.length,casts:mesh.castShadow});
        parent.add(mesh);
        yield* checkpoint();
      }
    }
    function updateDetail(x,z,smooth,software) {
      for(const {mesh,fine,coarse,count,thinned,casts} of canopyLod){
        const far=smooth && (software || distantTile(fine.boundingSphere,x,z,mesh.geometry===coarse));
        const next=far?coarse:fine;
        if(mesh.geometry===next)continue;
        mesh.geometry=next;mesh.count=far?thinned:count;mesh.castShadow=casts && !far;
      }
    }
    if (env.trees) {
      for (const [x,z,h,r,kind="broadleaf",lean] of env.trees) {
        tree(x,z,h,r,kind,lean,Boolean(lean));
        yield* checkpoint();
      }
      yield* finishCanopies();
      return {trunks:planted,updateDetail};
    }

    // At the west bridgehead the low willow and the taller, set-back crowns frame the arch.
    // Signed trunk offsets follow the slope and leave the centre of the approach open.
    for(const [x,z,h,r,kind,dx,dz] of [
      [-95.4,-6.4,7.1,3.64,"willow",1.42,-.54],[-96.8,7.8,8.25,3.92,"broadleaf",.76,1.05],
      [-93.9,13.4,6.15,2.91,"willow",1.23,-.38],[-98.7,-13.6,8.9,3.70,"broadleaf",-.63,.81],
      [-76.28,-6.6,5.72,2.40,"willow",-1.10,-.56],[-77.52,8.5,5.35,2.14,"willow",-1.24,.76],
      [-73.2,-6.58,9.65,3.09,"ginkgo",-.43,.71],[-72.45,6.15,10.48,3.36,"ginkgo",-.30,-.34],
      [-77.15,-12.9,10.72,3.38,"ginkgo",-.51,-.46],[-76.35,13.8,9.24,2.96,"ginkgo",.42,.36]
    ]) tree(x,z,h,r,kind,[dx,dz]);
    yield* checkpoint();
    // The high ginkgo canopy sits behind the low quay. Weeping branches occupy
    // the lower edge in intermittent groups, with gaps at the bridge and landings.
    for (let z=-89; z<96; z+=range(4.7,7.2)) {
      if (Math.abs(z)<16) continue;
      let x=channel(z)+halfWater(z)+Math.max(quayOffset(z)+3.1,range(5.5,7.7));
      let station=z;
      if(z>46 && z<95) {
        const bridge=env.eastQuay.bridgeZ;
        if(Math.abs(z-bridge)<3.5) station=bridge+Math.sign(z-bridge)*4.1;
        // Keep the taller row behind the weeping boughs, with sightlines into the glazed link.
        if(z>72 && z<83) {
          station=z<77?70.3:86.8;
          x=channel(station)+halfWater(station)+(z<77?11.7:9.8);
        }
      }
      tree(x,station,range(8.0,11.6),range(2.65,3.85),"ginkgo");
      yield* checkpoint();
    }
    for (const z of [-65,-44,-22,32,52,77]) {
      const offset=range(3.3,4.1),x=z>=48?channel(z)-halfWater(z)-offset:channel(z)+halfWater(z)+offset;
      tree(x,z,range(4.8,6.5),range(2.1,3.1),"willow");
    }
    for (let z=-84; z<95; z+=range(6.8,10.2)) {
      if (Math.abs(z)<16) continue;
      tree(channel(z)-halfWater(z)-range(2.0,3.8),z,range(6.5,9.4),range(2.8,4.1),rng()<.45?"willow":"broadleaf");
      yield* checkpoint();
    }
    for (const side of [-1,1]) {
      for (const [x,row,h,r] of [[-57,8.7,7.3,3.9],[-47.5,15.5,8.2,4.5],[-62,16.7,8.1,4.1],
        [-55,24,8.4,4.7],[-39,25,7.5,4.0],[-27,33,7.1,3.5],[-59,35,8.7,4.0],
        [-70,12,6.2,3.1],[-71,29,7.4,3.3]]) {
        tree(x+range(-1,1),side*(row+range(-1.0,1.0)),h*range(.92,1.1),r,"broadleaf");
        yield* checkpoint();
      }
    }
    const bridge=env.jiuzhang,street=bridge.street;
    for (let z=-90; z<112; z+=range(7.5,11)) {
      tree(bridge.avenueX(z)-bridge.avenueHalf(z)-3+range(-1,1),z,range(6.1,9.3),range(2.8,4.2),"broadleaf");
      yield* checkpoint();
    }
    for (const [x,z,h,r] of [[-72.1,38.9,5.2,2.6],
      [-70.0,85.8,5.7,2.6],[-61,88.5,7.2,3.6],[-50,91,6.4,3.0],[-71.7,52.4,6.1,3.35],
      [-35,63.6,4.4,2.2],[-25,69.6,5.3,2.7],[-19,63.5,5.1,2.6],
      [-55,-46.7,7.7,3.9],[-51,-51.5,6,3.1],[-54,-66.9,7.2,3.75],[-51,-75,6.6,3.4]]) tree(x,z,h,r,"broadleaf");

    for(const [x,z,h,r,kind,dx,dz] of window.CampusSouthWalk.trees) {
      const path=env.humanities?.trail.nearest(x,z);
      const clear=z<35?-.15-r:r+.15;
      tree(x,x>10 && path && Math.abs(z-path.z)<r+.15?path.z+clear:z,h,r,kind,[dx,dz]);
      yield* checkpoint();
    }
    // The taller trees are set back from the willows. Keep the east gable and the bridge stairs open.
    const bendTrees=[
      [98.2,true,9.95,8.4,3.05,"ginkgo"],[106.5,false,3.75,8.7,3.64,"broadleaf"],
      [113.9,true,10.75,8.1,2.71,"ginkgo"],[118.2,true,13.0,6.95,2.09,"cedar"],
      [119.6,false,4.28,9.32,3.83,"ginkgo"],[124.8,false,3.0,6.20,2.77,"broadleaf"],
      [125.5,true,10.5,7.23,3.11,"broadleaf"],[142.7,true,5.7,6.11,2.74,"broadleaf"],
      [145.2,false,4.7,7.74,2.96,"ginkgo"],[147.4,true,11.2,8.77,3.37,"cedar"],
      [150.5,true,4.2,6.65,3.4,"willow"],[155.8,false,3.2,6.90,3.41,"willow"],
      [159.0,true,5.73,7.84,3.17,"broadleaf"],[165.2,false,3.9,7.77,3.39,"broadleaf"],
      [171.1,true,7.2,8.34,3.22,"ginkgo"],[178,false,3.8,7.72,3.75,"broadleaf"],
      [184,true,5.4,7.36,3.37,"willow"],[193,false,4.0,8.50,3.31,"broadleaf"]
    ];
    const bendX=(z,east,offset)=>channel(z)+(east?1:-1)*(halfWater(z)+offset);
    for(const [z,east,offset,h,r,kind] of bendTrees) if(z<162) tree(bendX(z,east,offset),z,h,r,kind,[.45*Math.sin(z),.38*Math.cos(z*.61)]);
    for(const [x,z,h,r,kind] of [[-62.7,115.6,6.4,1.62,"cedar"],[-66.8,99.3,4.5,2.04,"broadleaf"],
      [-69.3,122.2,5.1,2.47,"broadleaf"],[-66.7,141.8,7.2,2.98,"ginkgo"],[-64.3,148.8,6.8,3.6,"broadleaf"],
      [-112.5,116.3,9.15,3.68,"ginkgo"],[-113.6,126.5,8.9,3.3,"broadleaf"],
      [-125.4,142.1,6.85,2.94,"broadleaf"],[-136.3,132.0,7.66,3.1,"broadleaf"],
      [-149.2,146.0,7.34,2.76,"ginkgo"],[-155.8,134.6,7.58,2.84,"broadleaf"],[-170.3,145.8,6.92,2.60,"broadleaf"],
      [-140.3,131.5,5.45,2.28,"broadleaf"],[-55.4,129.8,6.40,2.62,"broadleaf"],[-41.6,129.5,7.62,3.27,"ginkgo"]]) tree(x,z,h,r,kind,[.36*Math.sin(z),.24*Math.cos(z)]);
    yield* checkpoint();
    const measured=window.CampusMusicJunction.plantAvenue(scene,street.junction.pits,groundAt,materials.bark,card,planted,makeRandom(55238));
    for(const item of [...window.CampusYifuWalk.roadsideTrees(bridge.avenueX),...street.junction.trees]){
      if(measured.has(item))continue;
      const [x,z,h,r,kind]=item;
      tree(x,z,h,r,kind,[.47*Math.cos(z*.63),.32*Math.sin(z)]);
      yield* checkpoint();
    }
    for(const [x,z,h,r,kind] of window.CampusSouthApproach.trees()) {
      tree(x,z,h,r,kind,[.21*Math.cos(z*.63),.20*Math.sin(x*.51)],true);
      yield* checkpoint();
    }
    for(const [x,z,h,r,kind] of window.CampusXilingJunction.trees) {
      tree(x,z,h,r,kind,[.29*Math.cos(z*.98),.29*Math.sin(x*.61)],true);
      yield* checkpoint();
    }
    const markerX=bridge.west.last-.23,markerZ=bridge.stairsZ-1.55;
    tree(markerX-.79,markerZ-.80,7.9,2.85,"broadleaf",[-.47,-.51]);
    for(const [i,[z,h,r]] of window.CampusScienceAvenue.treeRow.entries())
      tree(bridge.avenueX(z)-5.46,z,h,r,i===2 || i===5?"ginkgo":"broadleaf",[.32*Math.cos(i*2.27),.51*Math.sin(z*.76)]);
    for(const [z,h,r] of [[144.9,6.65,2.74],[153.4,7.97,3.73],[162.7,8.40,3.52],[175.2,7.71,3.04],
      [185.7,8.35,3.89],[195.1,7.84,3.50],[204,8.57,3.10]])
      tree(bridge.avenueX(z)+6.54,z,h,r,"broadleaf",[.54*Math.cos(z),.61*Math.sin(z)]);
    for(const [x,z,h,r,kind] of [[-123.20,151.1,6.38,2.58,"broadleaf"],[-123.29,155.4,5.44,2.05,"ginkgo"],
      [-123.41,173.68,4.23,1.45,"ginkgo"],[-123.58,177.56,4.09,1.41,"broadleaf"],
      [-131.4,198.3,6.2,2.71,"broadleaf"],[-139.15,198.8,6.28,2.63,"ginkgo"],
      [-150.41,196.5,5.67,2.34,"broadleaf"],[-158.63,196.8,6.55,2.84,"ginkgo"],
      [-132.4,188.8,6.98,3.1,"broadleaf"],[-139.2,190.15,8.56,3.68,"ginkgo"],[-146.5,192.03,7.57,3.38,"broadleaf"],
      [-126.4,196.8,6.72,2.85,"broadleaf"],[-122.3,199.9,6.74,3.16,"broadleaf"]])
      tree(x,z,h,r,kind,[.32*Math.sin(z),.43*Math.cos(x)]);
    // The inner court has open-grown trees. Follow each limb continuously from
    // its fork to the terminal sprays, including low exposed roots on the planted strip.
    const court=window.CampusScienceCourt,randomCourt=makeRandom(36271);
    const between=(a,b)=>a+(b-a)*randomCourt();
    const wood=[],woodUV=[],woodFaces=[];
    function limb(points,radii,sides,steps) {
      const curve=new T.CatmullRomCurve3(points),frame=curve.computeFrenetFrames(steps,false);
      const origin=wood.length/3,run=curve.getLength();
      for(let i=0;i<=steps;i++){
        const t=i/steps,p=curve.getPointAt(t),v=t*(radii.length-1),a=Math.min(Math.floor(v),radii.length-2);
        const radius=T.MathUtils.lerp(radii[a],radii[a+1],v-a);
        for(let j=0;j<=sides;j++){
          const angle=tau*j/sides,width=radius*(1+.06*Math.sin(angle*3+.7));
          const pos=p.clone().addScaledVector(frame.normals[i],width*Math.cos(angle))
            .addScaledVector(frame.binormals[i],width*Math.sin(angle));
          wood.push(...pos.toArray());woodUV.push(j/sides,t*run*.48);
          if(i && j){
            const k=origin+i*(sides+1)+j;
            woodFaces.push(k-sides-2,k,k-1,k-sides-2,k-sides-1,k);
          }
        }
      }
      return curve;
    }
    const grow=(p,bearing,spread,rise)=>new T.Vector3(p.x+Math.cos(bearing)*spread,p.y+rise,p.z+Math.sin(bearing)*spread);
    treeGroup=scene;
    for(const [index,tree] of court.trees.entries()){
      yield* checkpoint();
      const {u,d,h,r,lean,airy}=tree,[x,z]=court.world(u,d);
      const base=new T.Vector3(x,court.soilY-.018,z),spin=between(0,tau),radius=h*(airy?.019:.027);
      const axis=(t,bend)=>new T.Vector3(x+lean[0]*t+Math.sin(t*3)*bend,base.y+h*t,z+lean[1]*t+.17*t*t);
      planted.push([x,z,radius+.22,r,"broadleaf"]);
      for(let j=0;j<6;j++){
        const a=spin+j*1.04+between(-.23,.23);
        limb([grow(base,a,radius*.47,.12),grow(base,a,radius*1.12,.044),grow(base,a,radius*between(1.8,2.9),-.034)],
          [radius*.53,radius*.31,.016],7,5);
      }
      const leader=limb([base,axis(.13,-.10),axis(.36,-.23),axis(.58,.13),axis(.81,.17),axis(.94,.11)],
        [radius*1.47,radius*.92,radius*.72,radius*.48,radius*.22,.027],13,19);
      const fork=leader.getPointAt(index%2?.40:.28),forkAngle=spin+.89;
      const second=limb([fork,grow(fork,forkAngle-.12,r*.21,h*.14),grow(fork,forkAngle+.12,r*.44,h*.31),
        grow(fork,forkAngle+.32,r*(airy?.49:.68),h*.45)],[radius*.71,radius*.48,radius*.25,.026],10,12);
      for(let main=0;main<(airy?8:11);main++){
        const t=(main+.27)/(airy?8:11),a=spin+main*2.400+between(-.37,.37);
        const foot=main%3===1?second.getPointAt(.24+t*.72):leader.getPointAt(.27+t*.64);
        const span=r*(.48+.62*Math.sin((.23+.75*t)*Math.PI))*between(.82,1.08);
        const rise=h*(airy?.22:.18)*between(.75,1.13);
        const end=grow(foot,a+.14,span*.83,rise);
        const bough=limb([foot,grow(foot,a-.21,span*.27,rise*.43),grow(foot,a+.07,span*.65,rise*.71),end],
          [radius*(.49-.18*t),radius*.31,radius*.15,.024],8,10);
        for(let k=0;k<(airy?5:7);k++){
          const q=(k+.24)/(airy?5:7),joint=bough.getPointAt(.33+.64*q);
          const b=a+(k%2?-1:1)*between(.46,1.27),width=r*between(.25,.45)*(1-.41*t);
          const mid=grow(joint,b,width*.53,rise*between(.24,.52));
          const tip=grow(mid,b+.17,width*.54,rise*between(.22,.47));
          limb([joint,mid,tip],[.040-.013*t,.022,.009],5,5);
          for(let j=0;j<(airy?3:5);j++){
            const f=(j+.5)/(airy?3:5),v=mid.clone().lerp(tip,f);
            const turn=b+(j%2?1:-1)*between(.58,1.3),reach=between(.13,.35);
            const twig=grow(v,turn,reach,between(.11,.31));
            if(j%2===0)limb([v,grow(v,turn,reach*.55,.075),twig],[.018,.010,.003],4,3);
            const size=r*between(airy?.23:.30,airy?.42:.56),shade=between(.76,1.01)+.09*t;
            const kind=airy && j%3!==1?"courtOlive":j%4===0?"shadeleaf":(index+j)%3===0?"streetleaf":"broadleaf";
            card(kind,twig.x+.09*Math.cos(turn),twig.y+size*.20,twig.z+.09*Math.sin(turn),size,size*between(.82,1.13),
              turn+between(-.48,.48),between(-.83,.43),between(-.72,.75),shade,airy?1.06:.98,a);
          }
        }
      }
    }
    yield* checkpoint();
    const barkGeometry=new T.BufferGeometry();
    barkGeometry.setAttribute("position",new T.Float32BufferAttribute(wood,3));
    barkGeometry.setAttribute("uv",new T.Float32BufferAttribute(woodUV,2));
    barkGeometry.setIndex(woodFaces);barkGeometry.computeVertexNormals();
    const courtyardWood=new T.Mesh(barkGeometry,materials.bark);
    courtyardWood.name="理科楼内院树干与分枝";courtyardWood.castShadow=courtyardWood.receiveShadow=true;scene.add(courtyardWood);
    // Irregular distant crowns use the same small branches baked at several
    // depths. Crossed silhouettes preserve parallax around the nearby buildings.
    const crown=document.createElement("canvas"); crown.width=crown.height=256;
    const ctx=crown.getContext("2d"), spray=atlas.broadleaf.map.image;
    for (let i=0; i<121; i++) {
      const a=randomAngle(), d=Math.sqrt(rng());
      const x=128+Math.cos(a)*d*(94+9*Math.sin(a*5)), y=123+Math.sin(a)*d*91;
      const size=range(37,71);
      ctx.save(); ctx.translate(x,y); ctx.rotate(range(-1.3,1.3));
      ctx.drawImage(spray,-size/2,-size/2,size,size); ctx.restore();
    }
    atlas.grove=sheetMaterial("远景常绿树冠",crown);
    for (let i=0;i<450;i++) {
      if(i%16===0)yield* checkpoint();
      const west=i%3===0, x=west?range(-179,-113):range(20,136);
      const z=west?range(-111,118):(i%2?1:-1)*range(24,113);
      if (window.CampusWalkNeighbors.contains(x,z) || env.humanities?.height(x,z)!=null ||
        (x< -115 && x> -161 && z>48 && z<130)) continue;
      const r=range(1.5,4.65), y=groundAt(x,z)+r*.95, spin=randomAngle();
      const shade=range(.48,.85);
      const trail=!west && env.humanities?.trail.nearest(x,z);
      const clear=(!trail || trail.error>(r+2.55)**2) && env.shuttle.height(x,z)==null &&
        (!west || env.plazaStadiumClearance(x,z)>r);
      for (let j=0;j<3;j++) {
        const height=r*range(2.0,2.6);
        if(clear)card("grove",x,y,z,r*2.12,height,spin+j*Math.PI/3,-.11,0,shade);
      }
    }
    for(let i=0;i<168;i++){
      const z=range(113,207),x=i%3?range(z<155?-41:-63,65):range(-185,-124);
      if(window.CampusWalkNeighbors.contains(x,z) || (z<141 && z>129) || (x< -115 && z<131) ||
         (z>=140 && x< -116)) continue;
      const r=range(1.7,3.55),y=groundAt(x,z)+r*1.11,spin=randomAngle(),shade=range(.62,.87);
      for(let j=0;j<3;j++) card("grove",x,y,z,r*2.04,r*2.15,spin+j*Math.PI/3,-.13,0,shade);
    }
    // Tree groups on the north bank of the curved avenue branch leave the garden and water open.
    const groveRng=makeRandom(92347),gr=(a,b)=>T.MathUtils.lerp(a,b,groveRng());
    function shelter(x,z,h,r){
      const base=groundAt(x,z),spin=gr(0,tau),y=base+h*.64;
      beam(scene,materials.bark,[x,base,z],[x+.14,y,z-.12],h*.017,.54);
      for(let k=0;k<3;k++){
        const a=spin+k*2.20,ox=r*gr(.16,.43)*Math.cos(a),oz=r*gr(.17,.43)*Math.sin(a),top=y+h*gr(.02,.14);
        beam(scene,materials.bark,[x,base+h*.33,z],[x+ox,top,z+oz],.066,.35);
        for(let v=0;v<2;v++)card("musicCrown",x+ox,top,z+oz,r*gr(1.17,1.79),h*gr(.50,.76),
          a+v*Math.PI/2,-.14,.065*Math.sin(a),gr(.53,.93),gr(.93,1.12),a);
      }
    }
    const shore=window.CampusSouthBank;
    const clusters=[[-69,229,20,19,26],[-43,245,18,13,19],[-22,227,13,25,14],[-14,249,12,8,10],
      [-84,219,7,14,9],[18,284,22,6,12],[66,274,19,14,12],[-209,302,7,26,14],[-214,267,12,21,17],
      [-119,355,15,8,16],[-76,312,5,12,7],[139,222,13,27,22],[142,264,14,16,13]];
    for(const [cx,cz,rx,rz,n] of clusters)for(let i=0;i<n;i++){
      if(i%8===0)yield* checkpoint();
      const a=gr(0,tau),d=Math.sqrt(groveRng()),x=cx+rx*d*Math.cos(a),z=cz+rz*d*Math.sin(a);
      if((z<shore.seam && x>CampusJiuzhang.bankLine(z,1)-1.0 && x<CampusJiuzhang.bankLine(z,2)+1.5) || shore.waterDistance(x,z)<.65)continue;
      if(env.bio?.surrounds(x,z))continue;
      const u=x-bridge.avenueX(z);
      if(Math.abs(u)<10 || (u>4.7 && Math.abs(z-street.junction.centre(u))<5.0) ||
         Math.hypot(x+72.5,z-249.4)<9.0 || (x>=-22 && x<=1 && z<218 && z>201))continue;
      shelter(x,z,gr(5.0,10.1),gr(2.04,4.02));
    }
    for(const [z,east,offset,h,r] of bendTrees) if(z>=162){
      const x=bendX(z,east,offset),y=groundAt(x,z);
      beam(scene,materials.bark,[x,y,z],[x+.14,y+h*.52,z],.12,.47);
      for(let j=0;j<3;j++)card("grove",x,y+h*.60,z,2*r,h*.90,z+j*Math.PI/3,-.14,0,.68+.09*j);
    }
    // Low, bent blades emerge from the actual slope among the fallen leaves.
    const blades=[], bladeColors=[], bladeIndices=[];
    const grasses=[0x777e4c,0xa09a61,0x868052,0x9c8f5b,0x777648];
    for(let i=0;i<800;i++) {
      if(i%16===0)yield* checkpoint();
      const z=range(-83,128), offset=range(3.15,8.2);
      const east=i%4!==0;
      if(Math.abs(z)<3.6 || (east && offset<quayOffset(z)+2.65)) continue;
      const x=channel(z)+(east?1:-1)*(halfWater(z)+offset);
      if(env.southWalk?.height(x,z)!=null) continue;
      const h=range(.055,.16), count=Math.floor(range(6,13));
      const shade=grasses[i%grasses.length];
      for (let j=0;j<count;j++) {
        const a=randomAngle(), co=Math.cos(a), si=Math.sin(a), radius=h*range(.06,.36);
        const bx=x+co*radius, bz=z+si*radius, by=groundAt(bx,bz)-.013;
        const height=h*range(.5,1.03), bend=h*range(.35,.88), w=h*range(.035,.074);
        const midX=bx+co*bend*.32, midZ=bz+si*bend*.32, midY=by+height*.76;
        const n=blades.length/3;
        blades.push(bx-si*w,by,bz+co*w, bx+si*w,by,bz-co*w,
          midX-si*w*.70,midY,midZ+co*w*.70, midX+si*w*.70,midY,midZ-co*w*.70,
          bx+co*bend,by+height,bz+si*bend);
        bladeIndices.push(n,n+1,n+2,n+1,n+3,n+2,n+2,n+3,n+4);
        tint.setHex(shade).multiplyScalar(range(.74,1.12));
        for (const factor of [.62,.62,.95,.89,1.13]) bladeColors.push(tint.r*factor,tint.g*factor,tint.b*factor);
      }
    }
    // Narrow grass blades ring the marker at its actual foot; the lettering stays clear above them.
    for(let i=0;i<630;i++){
      if(i%32===0)yield* checkpoint();
      const a=randomAngle(),d=Math.sqrt(rng()),x=markerX+Math.cos(a)*d*.97,z=markerZ+Math.sin(a)*d*.83;
      if(Math.hypot((x-markerX)/.43,(z-markerZ)/.29)<.88 || z>bridge.stairsZ-1.10)continue;
      const y=groundAt(x,z)-.011,spin=randomAngle(),h=range(.065,.226),width=range(.009,.022);
      const dx=Math.cos(spin),dz=Math.sin(spin),bend=h*range(.36,.95),j=blades.length/3;
      blades.push(x-dz*width,y,z+dx*width,x+dz*width,y,z-dx*width,
        x+dx*bend*.35-dz*width*.60,y+h*.76,z+dz*bend*.35+dx*width*.60,
        x+dx*bend*.35+dz*width*.60,y+h*.76,z+dz*bend*.35-dx*width*.60,
        x+dx*bend,y+h,z+dz*bend);
      bladeIndices.push(j,j+1,j+2,j+1,j+3,j+2,j+2,j+3,j+4);
      tint.setHex([0x819342,0x94a747,0x74863e,0xa5b75a][i%4]).multiplyScalar(range(.77,1.13));
      for(const k of [.65,.65,.94,.91,1.08])bladeColors.push(tint.r*k,tint.g*k,tint.b*k);
    }
    const bankside=makeRandom(51736);
    for(let i=0;i<2650;i++){
      if(i%32===0)yield* checkpoint();
      const u=17+bankside()*150,width=street.junction.sideWidth(u,-1);
      const [x,z]=street.junction.world(u,street.junction.lip(u,-1)-width-.13-bankside()*3.75);
      if(shore.waterDistance(x,z,1.5)<1.39 || (u>100 && u<107))continue;
      const patch=.5+.25*(Math.sin(u*.91)+Math.sin(u*.24+.2)),y=groundAt(x,z)-.014;
      tint.setHex(grasses[i%grasses.length]).multiplyScalar(.62+.25*bankside());
      for(let j=0;j<4;j++){
        const a=bankside()*tau,dx=Math.cos(a),dz=Math.sin(a);
        const h=.064+bankside()*(.07+.15*patch),w=.008+bankside()*.012;
        const bx=x+dx*.073,bz=z+dz*.073,k=blades.length/3;
        blades.push(bx-dz*w,y,bz+dx*w,bx+dz*w,y,bz-dx*w,
          bx+dx*h*.27-dz*w*.58,y+h*.66,bz+dz*h*.27+dx*w*.58,
          bx+dx*h*.27+dz*w*.58,y+h*.66,bz+dz*h*.27-dx*w*.58,bx+dx*h*.56,y+h,bz+dz*h*.56);
        bladeIndices.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4);
        for(const light of [.55,.60,.85,.88,1.13])bladeColors.push(tint.r*light,tint.g*light,tint.b*light);
      }
    }
    const turf=new T.BufferGeometry();
    turf.setAttribute("position",new T.Float32BufferAttribute(blades,3));
    turf.setAttribute("color",new T.Float32BufferAttribute(bladeColors,3));
    turf.setIndex(bladeIndices);turf.computeVertexNormals();
    const grass=new T.Mesh(turf,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    grass.name="岸坡稀草";grass.receiveShadow=true;scene.add(grass);
    // Low branches and grass break up the bank under the willows. Leave the risers,
    // wooden stems and the two sightlines through the upper tree row clear.
    treeGroup=scene;
    const undergrowth=makeRandom(65897);
    for(const [cz,offset,length,spread,height] of [
      [48.4,4.3,2.5,.86,.47],[50.0,6.7,2.0,.93,.40],[56.2,6.1,2.6,.84,.45],
      [59.4,3.9,2.3,.67,.40],[62.0,7.2,2.5,.64,.49],[70.8,4.7,2.2,.74,.52],
      [73.5,6.3,2.0,.71,.41],[76.0,3.9,1.4,.60,.24],[80.5,6.4,1.9,.79,.36],
      [86.2,4.4,2.3,.70,.51],[89.2,6.4,2.6,.92,.44],[92.8,4.7,2.1,.68,.41],
      [98.6,4.45,1.8,.67,.34],[102.4,6.6,1.83,.81,.41],[109.1,4.7,1.33,.64,.28],
      [115.4,5.2,2.3,.93,.52],[120.1,4.3,2.1,.66,.34],[125.1,5.3,1.92,.86,.42]
    ]) for(let i=0;i<22;i++){
      const a=undergrowth()*Math.PI*2,t=Math.sqrt(undergrowth());
      const z=cz+length*Math.sin(a)*t,x=channel(z)+halfWater(z)+offset+spread*Math.cos(a)*t;
      if(env.eastQuay.terrace(x,z)!==null) continue;
      const y=groundAt(x,z),h=height*(.26+.60*(1-t)+.25*undergrowth());
      for(let j=0;j<4;j++){
        const angle=a+j*1.62;
        card(j===0?"shadeleaf":"broadleaf",x+.12*Math.cos(angle),y+h*.28,z+.12*Math.sin(angle),
          h*1.42,h*1.24,angle,-.53-.44*undergrowth(),.38*Math.cos(angle),.80+.23*undergrowth(),1,angle);
      }
    }
    const leaves=window.CampusNorthGate.surfaceMaps();
    atlas.hedge=sheetMaterial("前场树池常绿细叶",branchImage("spring",makeRandom(723)));
    atlas.azalea=sheetMaterial("理科楼前杜鹃花簇",null,leaves.azaleaSpray);
    atlas.blossom=sheetMaterial("杜鹃向阳花梢",null,leaves.azaleaLight);
    atlas.azalea.color.setHex(0xb8a2a9);atlas.blossom.color.setHex(0xc7aaae);
    const flowers=new T.Group();flowers.name="理科楼前春花";scene.add(flowers);
    const shrubs=makeRandom(51867);
    for(const b of window.CampusScienceAvenue.beds){
      // Build a continuous low band and a taller, irregular flower drift just behind it.
      for(let i=0;i<1550;i++){
        if(i%32===0)yield* checkpoint();
        const z=b.z+(2*shrubs()-1)*(b.b-.18);
        const taper=Math.max(0,Math.abs(z-b.z)-(b.b-b.a)),extent=Math.sqrt(Math.max(0,(b.a-.12)**2-taper*taper));
        const side=2*shrubs()-1,x=b.x+extent*side;
        const angle=shrubs()*tau,flower=side<.31+.19*Math.sin(z),rim=(1-Math.abs(side)**3)*.18;
        const wave=.06*Math.sin(z*2.5+side)+.043*Math.sin(z*4.1-side*2.7);
        const h=(flower?.38:.25)+rim+wave+.075*shrubs(),w=.13+.115*shrubs();
        const y=street.walkY(z)+.098+h;
        treeGroup=scene;
        card("hedge",x,y-w*.28,z,w*1.27,w*1.06,angle,-.41-shrubs()*.65,.37*Math.sin(angle),.82+shrubs()*.38,flower?1:1.13);
        if(Math.abs(side)>.73){
          card("hedge",x,y-.10-.27*shrubs(),z,w*1.37,w*1.70,angle,.26-.49*shrubs(),.26*Math.sin(angle),.74+.19*shrubs());
        }
        if(flower && shrubs()>.13){
          treeGroup=flowers;
          card(i%4?"azalea":"blossom",x,y+.010,z,w*.71,w*.52,angle+.87,-.77*shrubs(),.26*Math.sin(angle),.91+.24*shrubs());
        }
      }
    }
    for(const t of shore.trees(street.junction))if(!env.bio?.surrounds(t[0],t[1]))tree(...t);
    for(const [x,z,h,r,kind] of env.humanities?.trees??[])tree(x,z,h,r,kind,[.18*Math.sin(x),.15*Math.sin(z)],true);
    for(const [x,z,h,r,kind] of env.shuttle.trees)tree(x,z,h,r,kind,[.14*Math.sin(x),.14*Math.sin(z)],true);
    treeGroup=scene;
    yield* finishCanopies();

    // Fan outlines and narrow stalks survive at eye level on the paving.
    const shape=new T.Shape();
    shape.moveTo(0,-.65); shape.lineTo(.045,-.58); shape.lineTo(.05,-.11);
    shape.quadraticCurveTo(.52,.16,.69,.50); shape.quadraticCurveTo(.43,.77,.11,.68);
    shape.lineTo(.015,.52); shape.quadraticCurveTo(-.38,.87,-.67,.52);
    shape.quadraticCurveTo(-.44,.16,-.04,-.1); shape.closePath();
    const fan=new T.ShapeGeometry(shape,4);
    const litter=new T.InstancedMesh(fan,new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide}),3900);
    const ochres=[0xb28a37,0xcb9c39,0xd6ac48,0xa28645,0xb5a04c,0x947444];
    for(let i=0;i<litter.count;i++) {
      if(i%32===0)yield* checkpoint();
      let z=range(-78,87);
      if (Math.abs(z)<3.2) z+=6.8;
      const d=i%5===0?range(.42,2.45):range(2.50,8.05);
      const x=channel(z)+halfWater(z)+d;
      const px=groundAt(x+.05,z)-groundAt(x-.05,z), pz=groundAt(x,z+.05)-groundAt(x,z-.05);
      const up=new T.Vector3(-px/.1,1,-pz/.1).normalize();
      transform.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),up);
      transform.rotateZ(randomAngle());
      transform.position.set(x,groundAt(x,z)+(d<=2.8?.032:.018),z);
      transform.scale.setScalar(range(.025,.063));
      transform.updateMatrix(); litter.setMatrixAt(i,transform.matrix);
      tint.setHex(ochres[i%ochres.length]);
      litter.setColorAt(i,tint);
    }
    litter.name="银杏落叶";litter.receiveShadow=true;scene.add(litter);
    yield* checkpoint();
    const creekTrees=window.CampusQuayWillows.build(scene,materials,env,planted);
    yield* checkpoint();
    const peaches=window.CampusCreekBlossoms.build(scene,env,materials);
    yield* checkpoint();
    const fall=atlas.ginkgo.map;
    let springLeaf;
    return {...groundCover(rng,texture),courtyardWood,updateDetail(x,z,smooth,software){
      updateDetail(x,z,smooth,software);
      creekTrees.updateDetail(software);
    },setBlossoms(active){peaches.visible=Boolean(active);},
      setSpring(active) {
      if(active && !springLeaf) springLeaf=texture(branchImage("greenGinkgo",makeRandom(1358)),2);
      atlas.ginkgo.map=active?springLeaf:fall;
      atlas.fringe.map=active?window.CampusPlazaPaving.maps.greenTips:window.CampusPlazaPaving.maps.goldTips;
      creekTrees.setSpring(active);flowers.visible=active;
      litter.visible=!active;
    }};
  }

  function build(scene,materials,env) {
    const job=buildInFrames(scene,materials,env);
    let step=job.next();
    while(!step.done)step=job.next();
    return step.value;
  }

  function blocks(x,z) {
    return trunks.some(([tx,tz,r])=>(x-tx)**2+(z-tz)**2 < r*r);
  }
  window.CampusWalkPlanting={build,buildInFrames,blocks,branchImage,distantTile};
})();
