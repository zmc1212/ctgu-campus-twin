(() => {
  const T=window.THREE, tau=Math.PI*2;
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  function build(scene,m,env,trees) {
    const group=new T.Group();group.name="求索溪南段岸植";scene.add(group);
    const {channel,halfWater,groundAt,makeRandom,texture}=env,shore=z=>channel(z)+halfWater(z);
    const bark=[],barkUV=[],barkIndices=[],crowns=[],flowers=[[],[]];
    const transform=new T.Object3D();
    // Concentric rings follow each curved leader; branch collars start just inside their parent.
    function bough(points,radius,tip,n=7,sides=9) {
      const line=new T.CatmullRomCurve3(points,false,"centripetal"),frames=line.computeFrenetFrames(n,false);
      const start=bark.length/3,length=line.getLength();
      for(let i=0;i<=n;i++){
        const t=i/n,p=line.getPointAt(t),r=tip+(radius-tip)*Math.pow(1-t,.90);
        for(let j=0;j<=sides;j++){
          const a=tau*j/sides,rj=r*(1+.053*Math.cos(3*a+2*t));
          const v=p.clone().addScaledVector(frames.normals[i],Math.cos(a)*rj).addScaledVector(frames.binormals[i],Math.sin(a)*rj);
          bark.push(v.x,v.y,v.z);barkUV.push(j/sides*Math.max(.34,3.7*radius),t*length/1.7);
          if(i && j){const k=start+i*(sides+1)+j;barkIndices.push(k-sides-2,k,k-1,k-sides-2,k-sides-1,k);}
        }
      }
      return line;
    }
    function hang(sprays,pos,angle,length,width,roll,value,type) {
      transform.position.copy(pos);transform.rotation.set(.075*Math.sin(angle),angle,roll,"YXZ");
      transform.scale.set(width,length/1.62,width);transform.updateMatrix();
      sprays[type].push([transform.matrix.clone(),value]);
    }
    const willow=(z,offset,h,r,lean,phase,seed,side=1)=>{
      const rng=makeRandom(seed),f=(a,b)=>a+(b-a)*rng(),x=channel(z)+side*(halfWater(z)+offset),y=groundAt(x,z),base=V(x,y-.09,z);
      trees.push([x,z,.36,r,"willow"]);
      const sprays=[[],[],[]];crowns.push({center:V(x,y+h*.60,z),sprays});
      const crotch=V(x+lean*.24,y+h*.35,z+.17*Math.sin(phase));
      const ridge=V(x+lean*.82,y+h*.67,z+.32*Math.cos(phase));
      const leader=bough([base,V(x+lean*.06,y+h*.18,z-.07),crotch,ridge,V(x+lean,y+h*.94,z+.45)],h*.032,.036,16,13);
      for(let i=0;i<5;i++){
        const a=phase+i*tau/5,dx=.34*Math.cos(a),dz=.34*Math.sin(a);
        bough([V(x+.10*Math.cos(a),y+.13,z+.10*Math.sin(a)),V(x+dx*.6,y+.035,z+dz*.6),V(x+dx,groundAt(x+dx,z+dz)-.045,z+dz)],.083,.017,4,7);
      }
      // Two low, heavy forks sweep out over the water. The higher branches keep an irregular crown.
      for(let j=0;j<15;j++) {
        const t=j/15,a=j<2?(side===1?Math.PI:0)+(j?1:-1)*.38:phase+j*2.40+f(-.22,.22);
        const root=leader.getPointAt(j<2?.33:.36+t*.51);
        const radius=r*(j<2?1.23:1.03-.33*t)*f(.83,1.16);
        const dx=Math.cos(a)*radius,dz=Math.sin(a)*radius,bend=f(-.31,.31);
        const p1=V(root.x+dx*.30,root.y+h*(j<2?.21:.12),root.z+dz*.30);
        const p2=V(root.x+dx*.70-bend,root.y+h*.18,root.z+dz*.70+bend);
        const p3=V(root.x+dx,root.y+h*.12,root.z+dz);
        const limb=bough([root,p1,p2,p3],h*(j<2?.020:.013)*(1-.35*t),.017,8,j<2?10:7);
        for(let k=0;k<4;k++) {
          const pos=limb.getPointAt(.45+.15*k),b=a+(k%2?-1:1)*f(.42,1.14);
          const run=radius*f(.25,.52),tip=V(pos.x+Math.cos(b)*run,pos.y+f(-.22,.17),pos.z+Math.sin(b)*run);
          const twig=bough([pos,V((pos.x+tip.x)/2,pos.y+.14,(pos.z+tip.z)/2),tip],.022+.008*(1-t),.004,4,5);
          for(let c=0;c<4;c++) {
            const origin=twig.getPointAt(.17+c*.25);
            const clear=origin.x-shore(origin.z);
            const floor=clear>.30 && clear<3.0 ? groundAt(origin.x,origin.z)+1.13 : -.77;
            const length=Math.max(.49,Math.min(origin.y-floor,h*f(.21,.48)*(1-.22*t)));
            hang(sprays,origin,b+f(-.41,.41),length,f(.71,1.18),f(-.21,.21),f(.66,1.13),Math.floor(rng()*3));
          }
        }
      }
    };
    for(const args of [[49.3,3.83,5.7,2.62,-.85,.69,2131],[59.7,4.14,6.45,3.05,-1.32,2.43,2179],
      [71.7,4.54,6.78,2.99,-1.09,-.61,2207],[86.4,3.92,5.88,2.83,-1.33,1.48,2251],
      [94.7,4.45,6.21,2.68,-.95,.24,2281],
      [101.9,3.99,6.03,2.84,-1.29,1.38,2309],[118.6,4.16,6.18,3.12,-1.46,-.54,2333],
      [124.8,4.45,5.18,2.38,-.88,2.61,2381],[100.3,2.19,6.48,3.20,1.03,.34,2423,-1],
      [114.5,2.65,5.84,3.15,1.24,-1.09,2467,-1]]) willow(...args);
    // Each hanging spray has several slender, diverging withies. Leaves have a raised midrib,
    // a duller underside and their own orientation around the stem.
    function sprayGeometry(seed,distant) {
      const rng=makeRandom(seed),p=[],col=[],ix=[];
      const tones=[0x729441,0x849d4b,0x91ab58,0x789344,0x9fb568,0x628245].map(h=>new T.Color(h));
      function vertex(point,c){p.push(point.x,point.y,point.z);col.push(c.r,c.g,c.b);return p.length/3-1;}
      const stemColor=new T.Color(0x91864b);
      for(let k=-1;k<=1;k++) {
        const len=1.62*(.74+.26*rng()),spread=k*.21,twist=(rng()-.5)*.27;
        const at=t=>V(spread*(1-Math.exp(-4*t))+twist*t*t,-len*t,.13*Math.sin(t*2.3+k)*t);
        const count=distant?9:17;
        let left,right;
        for(let i=0;i<=count;i++){
          const t=i/count,p0=at(t),sw=.0060-.0038*t;
          const l=vertex(p0.clone().add(V(-sw,0,0)),stemColor),r=vertex(p0.clone().add(V(sw,0,0)),stemColor);
          if(i)ix.push(left,right,r,left,r,l);
          left=l;right=r;
          if(!i) continue;
          for(const sign of [-1,1]){
            const root=at((i-.28+.31*rng())/count),ang=i*1.91+(sign<0?Math.PI:0)+rng()*.68;
            const reach=.048+rng()*.042,taper=.6+.4*Math.sin(t*Math.PI);
            const dir=V(Math.cos(ang)*reach*taper,-(.064+.055*rng()),Math.sin(ang)*reach*taper);
            const cross=V(-Math.sin(ang),.14*Math.cos(ang),Math.cos(ang)).multiplyScalar((.008+.009*rng())*taper*(distant?1.48:1));
            const mid=root.clone().addScaledVector(dir,.45),end=root.clone().add(dir);end.y-=.014;
            const c=tones[Math.floor(rng()*tones.length)],edge=c.clone().multiplyScalar(.84),lit=c.clone().multiplyScalar(1.12);
            const a=vertex(root,c),b=vertex(mid.clone().add(cross),edge),e=vertex(mid.clone().sub(cross),c);
            const tip=vertex(end,c);
            if(distant) ix.push(a,b,e,b,tip,e);
            else {
              mid.y+=.009;const m=vertex(mid,lit);
              ix.push(a,b,m,a,m,e,b,tip,m,m,tip,e);
            }
          }
        }
      }
      const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));
      g.setAttribute("color",new T.Float32BufferAttribute(col,3));g.setIndex(ix);g.computeVertexNormals();return g;
    }
    const leaf=new T.MeshLambertMaterial({color:0xf0f0dc,vertexColors:true,side:T.DoubleSide});
    const tint=new T.Color();
    const twoLevels=[false,true].map(far=>[0,1,2].map(i=>sprayGeometry(1697+i,far)));
    const willows=[];
    for(const {center,sprays} of crowns) {
      const tree=new T.LOD(); tree.position.copy(center);group.add(tree);
      willows.push(tree);
      const local=new T.Matrix4().makeTranslation(-center.x,-center.y,-center.z);
      for(const [level,geometries] of twoLevels.entries()){
        const canopy=new T.Group();
        for(const [i,list] of sprays.entries()){
          const matrices=list.map(([world])=>new T.Matrix4().multiplyMatrices(local,world));
          const mesh=window.CampusGeometry.instances(geometries[i],leaf,matrices);
          list.forEach(([,v],j)=>mesh.setColorAt(j,tint.setRGB(v,v,v*.96)));
          mesh.name="东岸垂柳叶梢";mesh.receiveShadow=true;mesh.castShadow=true;canopy.add(mesh);
        }
        tree.addLevel(canopy,level===0?0:23);
      }
    }
    // The university's spring panorama shows lower, flowering fruit trees on the bank
    // in front of the tall trees. Expose the same trunks outside their flowering season.
    function floweringTwig(seed,white,blossom) {
      const rng=makeRandom(seed),c=document.createElement("canvas");c.width=c.height=192;
      const g=c.getContext("2d");
      for(let j=-3;j<=3;j++){
        const ex=94+j*21,ey=18+Math.abs(j)*15;
        g.lineWidth=2;g.strokeStyle="#6f6549";g.beginPath();g.moveTo(95,180);g.quadraticCurveTo(ex,99,ex,ey);g.stroke();
        for(let l=0;l<37;l++){
          const t=.17+.80*rng(),x=95+(ex-95)*t+(rng()-.5)*28,y=180+(ey-180)*t+(rng()-.5)*20;
          g.fillStyle=rng()<.5?"#718843":"#829749";g.beginPath();g.ellipse(x,y,2.4,4.6,(rng()-.5)*2.4,0,tau);g.fill();
          if(!blossom || rng()<.49)continue;
          const k=1.6+rng()*1.4;
          g.fillStyle=white?(rng()<.35?"#d4bab8":"#ebded8"):(rng()<.46?"#c57988":"#d8a1a4");
          for(let h=0;h<5;h++){const a=h*tau/5;g.beginPath();g.ellipse(x+Math.cos(a)*k,y+Math.sin(a)*k,k,k*.76,a,0,tau);g.fill();}
          g.fillStyle="#caa66b";g.fillRect(x-.7,y-.7,1.4,1.4);
        }
      }
      return texture(c,3);
    }
    const floweringTrees=[[47.0,6.5,2.85],[52.0,7.2,3.15],[61.9,6.5,2.60],[69.4,7,2.85],
      [73.2,6.6,2.59],[84.9,6.7,2.8],[89.2,6.15,2.74],[97.2,7.4,2.98],[103.4,6.90,2.32],[112.8,6.64,2.83],[121.6,6.84,2.42],[126.1,6.42,2.10]];
    for(const [i,[z,offset,h]] of floweringTrees.entries()) {
      const x=shore(z)+offset,y=groundAt(x,z),rng=makeRandom(7000+i);
      trees.push([x,z,.21,h*.59,"broadleaf"]);
      const lean=.28*Math.sin(z);
      const leader=bough([V(x,y-.06,z),V(x+.05,y+h*.28,z-.08),V(x+lean,y+h*.51,z+.10),
        V(x+lean-.19,y+h*.71,z+.19)],.098,.027,8,9);
      for(let j=0;j<11;j++){
        const f=j/11,a=j*2.4+i+.27*rng(),span=h*(.41+.27*rng())*(1-.35*f);
        const root=leader.getPointAt(.44+f*.52);
        const tip=V(root.x+Math.cos(a)*span,y+h*(.59+.34*rng()),root.z+Math.sin(a)*span);
        const elbow=V(root.x+Math.cos(a-.13)*span*.54,root.y+.20+.24*rng(),root.z+Math.sin(a-.13)*span*.54);
        const branch=bough([root,elbow,tip],.046-.018*f,.008,6,7);
        for(let k=0;k<3;k++){
          const fork=branch.getPointAt(.34+.24*k),angle=a+(k%2?-1:1)*(.51+.62*rng());
          const len=span*(.31+.21*rng()),end=V(fork.x+Math.cos(angle)*len,fork.y+.20+.30*rng(),fork.z+Math.sin(angle)*len);
          const twig=bough([fork,fork.clone().lerp(end,.55).add(V(0,.08,0)),end],.018,.004,4,5);
          for(const t of [.49,.96]){
            transform.position.copy(twig.getPointAt(t));transform.position.y+=.15;
            transform.rotation.set((rng()-.5)*1.36,angle+(rng()-.5)*1.95,(rng()-.5)*1.42,"YXZ");
            transform.scale.setScalar(.61+.39*rng());transform.updateMatrix();flowers[i%2].push(transform.matrix.clone());
          }
        }
      }
    }
    const geometry=new T.BufferGeometry();geometry.setAttribute("position",new T.Float32BufferAttribute(bark,3));
    geometry.setAttribute("uv",new T.Float32BufferAttribute(barkUV,2));geometry.setIndex(barkIndices);geometry.computeVertexNormals();
    const trunks=new T.Mesh(geometry,m.bark);trunks.name="东岸弯柳与岸坡枝干";trunks.castShadow=trunks.receiveShadow=true;group.add(trunks);
    const blossomMats=flowers.map((list,i)=>{
      const green=floweringTwig(348+i,i===1,false),bloom=floweringTwig(348+i,i===1,true);
      const mat=new T.MeshLambertMaterial({map:green,color:0xdcdccc,side:T.DoubleSide,alphaTest:.34});
      const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,list.length);
      list.forEach((mx,j)=>mesh.setMatrixAt(j,mx));mesh.castShadow=mesh.receiveShadow=true;mesh.name="岸坡矮桃枝";group.add(mesh);
      return {mat,green,bloom};
    });
    // In the spring photographs the loose petals settle against the back of the lower paving.
    const petalPoints=[],petalColors=[],petalFaces=[],petalRng=makeRandom(29041);
    const petalTones=[0xd3b5ac,0xdbbfc0,0xb18c8a,0xd9d5ca].map(c=>new T.Color(c));
    for(const [station] of floweringTrees) for(let i=0;i<142;i++){
      const z=station+(petalRng()+petalRng()-1)*3.55;
      const d=2.61-2.08*Math.pow(petalRng(),2.6),x=shore(z)+d,y=groundAt(x,z)+.027;
      const a=petalRng()*tau,cs=Math.cos(a),sn=Math.sin(a),length=.006+.008*petalRng();
      const color=petalTones[Math.floor(petalRng()*petalTones.length)],first=petalPoints.length/3;
      for(const [u,v,raised] of [[-.94,0,0],[-.12,.42,0],[.73,.37,0],[1,0,1],[.4,-.47,0],[-.3,-.33,0]]){
        petalPoints.push(x+length*(u*cs-v*sn),y+raised*.0015,z+length*(u*sn+v*cs));petalColors.push(color.r,color.g,color.b);
      }
      for(let j=1;j<5;j++)petalFaces.push(first,first+j,first+j+1);
    }
    const petalsGeometry=new T.BufferGeometry();petalsGeometry.setAttribute("position",new T.Float32BufferAttribute(petalPoints,3));
    petalsGeometry.setAttribute("color",new T.Float32BufferAttribute(petalColors,3));petalsGeometry.setIndex(petalFaces);petalsGeometry.computeVertexNormals();
    const petals=new T.Mesh(petalsGeometry,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}));
    petals.name="花树下零散的落瓣";petals.receiveShadow=true;group.add(petals);
    return {updateDetail(software){
      for(const tree of willows)tree.levels[1].distance=software?.01:23;
    },setSpring(active){
      for(const {mat,green,bloom} of blossomMats)mat.map=active?bloom:green;
      petals.visible=active;
    }};
  }
  window.CampusQuayWillows={build};
})();
