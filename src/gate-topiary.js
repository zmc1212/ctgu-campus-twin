// The two cloud-pruned trees at the bases of the north-gate wings.
window.plantCampusGateTopiary = function(group,sites,turf,leafGrain) {
  const T=window.THREE, {lerp}=T.MathUtils, tau=Math.PI*2;
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  const {makeRandom,texture}=window.CampusWalkScenery;
  const {instances,patch}=window.CampusGeometry;
  const garden=new T.Group();garden.name="北门两翼绿植";group.add(garden);

  // Each shoot has three leaf-bearing forks. The folded surface carries the fine leaves;
  // five terminal blades extend out of its plane so the edges have depth from the side.
  function shoot(seed) {
    const rnd=makeRandom(seed),canvas=document.createElement("canvas");
    canvas.width=canvas.height=256;
    const ctx=canvas.getContext("2d"),bottom=218,span=212;
    const pixel=(x,z)=>[(x+.5)*252+2,bottom-z*span];
    const pigment=["#475b48","#536951","#60755b","#6c7e63","#778669","#879572"];
    const pos=[],uv=[],indices=[];
    const fold=(x,z)=>.095*Math.sin(Math.PI*z)-.24*Math.abs(x)+.16*x*Math.sin(4*z+seed);
    const add=(x,y,z,u,v)=>{pos.push(x,y,z);uv.push(u,v);return pos.length/3-1;};
    for(let i=0;i<=5;i++)for(let j=0;j<3;j++){
      const z=i/5,x=j*.5-.5,[u,v]=pixel(x,z);
      add(x,fold(x,z),z,u/256,1-v/256);
      if(i && j){const a=3*i+j;indices.push(a-4,a-1,a-3,a-3,a-1,a);}
    }
    // Separate swatches below the shoot supply both faces of the raised terminal leaves.
    pigment.forEach((tone,i)=>{ctx.fillStyle=tone;ctx.fillRect(i*256/pigment.length,228,256/pigment.length+1,28);});
    const p2=(x,z)=>new T.Vector2(x,z);
    function leaf(start,dir,length,width) {
      const cross=p2(-dir.y,dir.x),mid=start.clone().addScaledVector(dir,length*.52);
      const tip=start.clone().addScaledVector(dir,length),base=pixel(start.x,start.y),end=pixel(tip.x,tip.y);
      const edge=k=>pixel(mid.x+cross.x*k,mid.y+cross.y*k);
      const k=Math.floor(rnd()*pigment.length);
      ctx.beginPath();ctx.moveTo(...base);ctx.quadraticCurveTo(...edge(width*1.6),...end);
      ctx.quadraticCurveTo(...edge(-width*1.65),...base);ctx.fillStyle=pigment[k];ctx.fill();
      ctx.beginPath();ctx.moveTo(...base);ctx.quadraticCurveTo(...edge(width*1.6),...end);
      ctx.lineTo(...base);ctx.fillStyle="rgba(173,187,153,.12)";ctx.fill();
    }
    function terminal(root,dx,dz,rise) {
      const width=.032+rnd()*.013,sz=Math.hypot(dx,dz),nx=-dz*width/sz,nz=dx*width/sz;
      const y=fold(root.x,root.y),mx=root.x+dx*.48,mz=root.y+dz*.48;
      const k=Math.floor(rnd()*5),u=(k+.5)/pigment.length;
      const a=add(root.x,y,root.y,u,.055),b=add(mx+nx,y+rise*.53-.018,mz+nz,u,.055);
      const c=add(mx,y+rise*.67,mz,(k+1.45)/pigment.length,.055);
      const d=add(mx-nx,y+rise*.50,mz-nz,u,.055),e=add(root.x+dx,y+rise,root.y+dz,u,.055);
      indices.push(a,b,c,a,c,d,b,e,c,c,e,d);
    }
    const forks=[
      [p2(0,.025),p2(-.026,.45),p2(.035,.825),11],
      [p2(0,.22),p2(-.12,.32),p2(-.29,.60),8],
      [p2(.006,.40),p2(.17,.51),p2(.28,.73),9],
    ];
    for(const [a,b,c,pairs] of forks) {
      b.x+=(rnd()-.5)*.08;c.x+=(rnd()-.5)*.065;
      const curve=new T.QuadraticBezierCurve(a,b,c);
      ctx.beginPath();ctx.moveTo(...pixel(a.x,a.y));ctx.quadraticCurveTo(...pixel(b.x,b.y),...pixel(c.x,c.y));
      ctx.lineCap="round";ctx.lineWidth=1.8;ctx.strokeStyle="#69684e";ctx.stroke();
      for(let j=0;j<pairs;j++)for(const side of [-1,1]) {
        const t=(.35+j+rnd()*.23)/pairs,root=curve.getPoint(t),axis=curve.getTangent(t);
        const direction=axis.clone().multiplyScalar(.37+rnd()*.5).addScaledVector(p2(-axis.y,axis.x),side).normalize();
        leaf(root,direction,.10+rnd()*.090,.026+rnd()*.020);
      }
      const axis=curve.getTangent(1);
      terminal(c,axis.x*.14,axis.y*.14,.035+rnd()*.065);
      if(pairs>8)terminal(curve.getPoint(.91),axis.x*.09+.10,axis.y*.10,.021);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
    const map=texture(canvas,4);
    const material=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.30,alphaToCoverage:true});
    return {geometry,material};
  }
  const shoots=[shoot(23),shoot(94)];
  // The shaded interior fills gaps between the terminal shoots with the real foliage grain.
  // It sits inside the tips on all sides and never forms the outline of a pruned branch.
  function innerBunches() {
    const positions=[],colors=[],uv=[],indices=[],rnd=makeRandom(5137);
    const bud=new T.SphereGeometry(1,8,5),p=bud.attributes.position,tex=bud.attributes.uv;
    for(let k=0;k<19;k++) {
      const first=positions.length/3,a=k*2.399963+.16*rnd(),r=.79*Math.sqrt((k+.14)/19);
      const x=r*Math.cos(a),z=r*Math.sin(a),height=Math.sqrt(1-r*r);
      const width=.25+.095*rnd(),length=.26+.08*rnd(),value=.60+.22*rnd();
      for(let i=0;i<p.count;i++) {
        const y=p.getY(i),fold=1+.085*Math.sin(5*p.getZ(i)+a+2*y);
        positions.push(x+p.getX(i)*width*fold,height*(.16+y*(y<0?.49:.71)),z+p.getZ(i)*length*fold);
        uv.push(tex.getX(i)*2+k*.36,tex.getY(i)*1.4+k*.27);
        const light=(.36+.54*T.MathUtils.smoothstep(y,-.72,.88))*value;
        colors.push(light*.91,light,light*.87);
      }
      for(const i of bud.index.array)indices.push(first+i);
    }
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeVertexNormals();return g;
  }
  const core=innerBunches();
  const innerLeaf=new T.MeshLambertMaterial({map:leafGrain,vertexColors:true});
  const bark=new T.MeshStandardMaterial({vertexColors:true,roughness:.96,envMapIntensity:.15});
  const grass=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  bark.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec3 twigPos;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\ntwigPos=position;");
    shader.fragmentShader="varying vec3 twigPos;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      float longGrain=twigPos.x*348.+twigPos.z*217.+1.5*sin(twigPos.y*11.+twigPos.z*51.);
      float furrow=smoothstep(.27,.92,cos(longGrain))*(1.-smoothstep(.8,2.6,fwidth(longGrain)));
      float patches=.5+.5*sin(twigPos.x*133.-twigPos.z*93.+9.*twigPos.y)*sin(19.*twigPos.y+twigPos.z*72.);
      float fiber=twigPos.x*668.+twigPos.z*389.+2.*sin(twigPos.y*17.);
      float fine=sin(fiber)*(1.-smoothstep(.9,3.,fwidth(fiber)));
      float foot=mix(.61,1.,smoothstep(-.012,.13,twigPos.y));
      diffuseColor.rgb*=foot*(.86+.14*patches-.19*furrow+.07*fine);`);
  };
  const transform=new T.Object3D(),tint=new T.Color();
  for(const [x,z,height] of sites) {
    const side=Math.sign(x),west=side>0,rnd=makeRandom(west?27073:62141);
    const tree=new T.Group();tree.name=west?"西翼造型树":"东翼造型树";tree.userData.gatePlanting=true;
    const bedLevel=window.CampusNorthApproachGround.entryWalk.turfLift;
    tree.position.set(x,bedLevel+.005,z);tree.scale.setScalar(height);garden.add(tree);
    patch(garden,"门翼树下草带",[[x-.45,z+.48],[x-.58,z-.51],[x-.48,z-3.31],
      [x+.47,z-3.31],[x+.53,z-.57],[x+.37,z+.42]],()=>bedLevel+.004,turf);
    const grassPos=[],grassColor=[],up=[],grassRng=makeRandom(west?741:316);
    for(let i=0;i<360;i++){
      const gx=(grassRng()-.5)*.72/height,gz=(.35-grassRng()*3.52)/height;
      if(Math.hypot(gx,gz)<.15)continue;
      const tone=new T.Color(grassRng()<.24?0x75724c:0x4b623e);
      for(let j=0;j<4;j++){
        const angle=grassRng()*tau,c=Math.cos(angle),s=Math.sin(angle),w=.0025+.0015*grassRng();
        const h=.012+.025*grassRng();
        grassPos.push(gx-s*w,0,gz+c*w,gx+s*w,0,gz-c*w,gx+c*h*.69,h,gz+s*h*.69);
        for(const light of [.50,.62,1.13]){grassColor.push(tone.r*light,tone.g*light,tone.b*light);up.push(0,1,0);}
      }
    }
    const blades=new T.BufferGeometry();blades.setAttribute("position",new T.Float32BufferAttribute(grassPos,3));
    blades.setAttribute("color",new T.Float32BufferAttribute(grassColor,3));blades.setAttribute("normal",new T.Float32BufferAttribute(up,3));
    const cover=new T.Mesh(blades,grass);cover.name="树脚短草";cover.receiveShadow=true;tree.add(cover);
    const at=(u,y,v)=>V(side*u,y,v);
    const wood=[],woodColor=[],woodIndex=[],woodTone=new T.Color(0x655b50);
    function branch(points,base,tip,steps,sides=7) {
      const curve=new T.CatmullRomCurve3(points,false,"centripetal"),frame=curve.computeFrenetFrames(steps,false);
      const first=wood.length/3;
      for(let i=0;i<=steps;i++) {
        const t=i/steps,center=curve.getPointAt(t),r=lerp(base,tip,t)*(1+.24*(1-T.MathUtils.smoothstep(t,0,.20)));
        for(let j=0;j<sides;j++) {
          const angle=tau*j/sides,ridge=Math.cos(3*angle+t*.8),radius=r*(1+.075*ridge);
          const v=center.clone().addScaledVector(frame.normals[i],radius*Math.cos(angle))
            .addScaledVector(frame.binormals[i],radius*Math.sin(angle));
          wood.push(v.x,v.y,v.z);
          const light=.70+.19*ridge+.16*t+.055*Math.sin(7*angle-t*3);
          woodColor.push(woodTone.r*light,woodTone.g*light,woodTone.b*light);
          if(i){const a=first+(i-1)*sides+j,b=first+(i-1)*sides+(j+1)%sides;woodIndex.push(a,b,a+sides,b,b+sides,a+sides);}
        }
      }
      return curve;
    }
    const lead=branch([at(-.03,-.008,.008),at(-.041,.22,.009),at(-.062,.48,-.006),
      at(-.025,.66,-.014),at(.012,.79,.005),at(.006,.91,-.012)],.030,.010,14,12);
    const second=branch([at(.056,-.006,-.052),at(.062,.22,-.055),at(.09,.36,-.064),at(.083,.58,-.073)],.022,.009,10,10);
    const rear=branch([at(-.094,-.007,-.079),at(-.091,.17,-.068),at(-.127,.32,-.086),at(-.13,.49,-.075)],.014,.006,8);
    const batches=shoots.map(()=>({matrices:[],values:[]})),cores=[];
    // Horizontal offsets and crown profiles in units of tree height, measured in the front views.
    // The left plant has a taller cap and the lowest spray on its outer side sits higher.
    const tiers=[
      [-.200,west?.278:.315, .048,.172,.083,.031,rear,.44, .036],
      [ .204,west?.355:.373,-.063,.184,.078,.035,second,.42,-.028],
      [-.197,.484,-.047,.193,.065,.027,rear,.73,.028],
      [ .080,.424, .089,.165,.066,.032,lead,.35,-.019],
      [ .167,.555,-.069,.165,.084,.033,second,.79,-.026],
      [-.078,.657, .014,.198,.128,.040,lead,.56, .021],
      [ .006,west?.873:.853,-.009,.241,west?.124:.148,.028,lead,.87,-.009],
    ];
    for(const [u,y,v,radius,rise,under,parent,fork,tilt] of tiers) {
      const center=at(u,y,v),start=parent.getPointAt(fork);
      const elbow=start.clone().lerp(center,.47);elbow.y-=.024;
      const limb=branch([start,elbow,center],.016,.007,6);
      const phase=rnd()*tau,depth=radius*(.75+.15*rnd());
      transform.position.set(center.x,y+.003,center.z);
      transform.rotation.set(0,0,side*tilt/radius,"YXZ");transform.scale.set(radius*.77,rise*.65,depth*.77);
      transform.updateMatrix();cores.push(transform.matrix.clone());
      for(let k=0;k<6;k++) {
        const a=phase+tau*(k+.24*rnd())/6,dx=Math.cos(a)*radius,dz=Math.sin(a)*depth;
        const root=limb.getPointAt(.65+.34*rnd());
        branch([root,V(center.x+dx*.47,y+.008,center.z+dz*.44),
          V(center.x+dx*.83,y+rise*.35,center.z+dz*.80)],.0072,.0019,4,5);
      }
      const count=Math.round(150*radius/.21);
      for(let j=0;j<count;j++) {
        const h=2*(j+.15+.70*rnd())/count-1,a=phase+j*2.399963+.26*(rnd()-.5);
        const lobe=1+.065*Math.sin(3*a+phase)+.040*Math.sin(7*a-1.8*h)+.035*(rnd()-.5);
        const radial=Math.sqrt(1-h*h)*lobe,ux=Math.cos(a)*radial,uz=Math.sin(a)*radial;
        const edge=V(center.x+radius*ux,y+(h>0?rise:under)*h+tilt*ux+
          .009*Math.sin(4*a+phase)*radial,center.z+depth*uz);
        const yaw=Math.PI*.5-a+(rnd()-.5)*.95;
        const slope=.11+h*.50+(rnd()-.5)*.63,roll=(rnd()-.5)*1.45;
        const size=(.089+.040*rnd())*(.86+.14*radius/.21);
        transform.rotation.set(-slope,yaw,roll,"YXZ");
        transform.scale.set(size*(.87+.25*rnd()),size,size);
        transform.position.copy(edge).addScaledVector(V(0,0,1).applyQuaternion(transform.quaternion),-size*.54);
        transform.updateMatrix();
        const batch=batches[j%shoots.length];
        batch.matrices.push(transform.matrix.clone());
        // The sun-exposed cap is olive. Shaded lower sprays read a much deeper, cooler green.
        let open=1;
        for(const [ax,ay,az,r] of tiers)if(ay>edge.y+.045) {
          const dx=(edge.x-side*ax)/r,dz=(edge.z-az)/(r*.84);
          open=Math.min(open,.46+.54*T.MathUtils.smoothstep(dx*dx+dz*dz,0,1.3)+.14*(ay-edge.y));
        }
        const light=(.37+.46*(h+1)*.5+.28*y)*(.85+.25*rnd())*open*(west?1:.79);
        batch.values.push([light*(.94+.06*y),light,light*.97]);
      }
    }
    const woodGeometry=new T.BufferGeometry();
    woodGeometry.setAttribute("position",new T.Float32BufferAttribute(wood,3));
    woodGeometry.setAttribute("color",new T.Float32BufferAttribute(woodColor,3));woodGeometry.setIndex(woodIndex);
    woodGeometry.computeVertexNormals();
    const trunk=new T.Mesh(woodGeometry,bark);trunk.name="门翼造型树枝干";trunk.castShadow=trunk.receiveShadow=true;tree.add(trunk);
    const foliage=instances(core,innerLeaf,cores);
    foliage.name="门翼分层修剪树冠";foliage.castShadow=foliage.receiveShadow=true;tree.add(foliage);
    batches.forEach(({matrices,values},i)=>{
      const sprigs=instances(shoots[i].geometry,shoots[i].material,matrices);
      values.forEach((rgb,j)=>sprigs.setColorAt(j,tint.setRGB(...rgb)));
      sprigs.name="门翼修剪枝叶";sprigs.castShadow=sprigs.receiveShadow=true;tree.add(sprigs);
    });
  }
};
