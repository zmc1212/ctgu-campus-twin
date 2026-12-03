(() => {
  const T=window.THREE,{patch}=window.CampusSouthApproach;
  const terraces=[
    {x:2.96,z:2.72,rise:.072},
    {x:2.72,z:2.49,rise:.144},
    {x:2.48,z:2.26,rise:.216},
    {x:2.24,z:2.03,rise:.288},
  ];
  const pedestal={w:3.60,d:3.13};
  const cores=[
    {x:.96,z:-.64,h:.66,rx:.255,rz:.24,color:0x776955,texture:.92,seed:1.3,broken:.18,section:.70,stand:[.91,.76,.226]},
    {x:-.24,z:.65,h:.70,rx:.223,rz:.21,color:0xa99a83,texture:.54,seed:3.1,broken:.14,section:.95,stand:[.61,.60,.068]},
    {x:-1.02,z:.62,h:.71,rx:.208,rz:.20,color:0x9f907a,texture:.49,seed:4.6,broken:.12,section:.91,stand:[.60,.56,.052]},
    {x:-.67,z:-.68,h:.43,rx:.213,rz:.206,color:0xb1a18a,texture:.61,seed:6.2,broken:.11,section:.96,horizontal:true,stand:[.82,.82,.079]},
  ];

  function makeCore(core) {
    const position=[],colors=[],indices=[];
    const ribs=48,rows=22,span=ribs+1,rawColor=new T.Color(core.color).convertSRGBToLinear();
    for(let i=0;i<=rows;i++) {
      const height=i/rows;
      for(let j=0;j<=ribs;j++) {
        const a=j%ribs/ribs*Math.PI*2,s=Math.sin(a),c=Math.cos(a);
        const waviness=Math.sin(a*3+core.seed)*.045+Math.cos(a*5+height*3.32)*.029;
        const chips=Math.sin(a*17+height*43.1+core.seed)*Math.cos(a*9-height*15.7)*.032;
        const ridge=Math.tanh(1.8*Math.cos(a*4+core.seed))*.040;
        const strata=Math.sin(height*34.3+a*1.17)*.013+Math.sin(height*69.0-a*3)*.009;
        const shape=1-(core.horizontal ? .025 : .075)*height;
        const taper=Math.max(0,(height-.80)/.20);
        const r=shape*(1+(waviness+chips+ridge+strata)*core.texture)-taper*core.broken*.32;
        const crown=core.h*taper*taper*(Math.sin(a+core.seed)*.042+Math.sin(a*4+.4)*.016+Math.cos(a*11)*.006);
        const u=Math.sign(c)*Math.pow(Math.abs(c),core.section),v=Math.sign(s)*Math.pow(Math.abs(s),core.section);
        position.push(u*core.rx*r+core.rx*.11*height*s,crown+core.h*height,v*core.rz*r+core.rz*.086*height);
        const tint=1+(Math.sin(height*6.1+a*1.8)*.060+Math.cos(height*30.1+a*2.7)*.080+chips*1.15)*core.texture;
        colors.push(rawColor.r*tint,rawColor.g*tint,rawColor.b*tint);
        if(i<rows && j<ribs) {
          const at=i*span+j;
          indices.push(at,at+span,at+1,at+1,at+span,at+span+1);
        }
      }
    }
    const topStart=rows*span,cap=position.length/3;
    position.push(.025,core.h+.010,.013);colors.push(rawColor.r*1.16,rawColor.g*1.16,rawColor.b*1.16);
    for(let i=0;i<ribs;i++)indices.push(cap,topStart+i+1,topStart+i);
    if(core.horizontal) {
      // Duplicate the rim so that the visible cut face has a sharp edge.
      const rim=position.length/3;
      position.push(...position.slice(0,span*3));
      for(let i=0;i<span;i++)colors.push(rawColor.r*1.16,rawColor.g*1.14,rawColor.b*1.11);
      const end=rim+span;
      position.push(0,0,0);colors.push(rawColor.r*1.16,rawColor.g*1.14,rawColor.b*1.11);
      for(let i=0;i<ribs;i++)indices.push(end,rim+i,rim+i+1);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
    geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    if(core.horizontal) {
      geometry.translate(0,-core.h/2,0);
      geometry.rotateX(Math.PI/2);
      geometry.computeBoundingBox();
      geometry.translate(0,-geometry.boundingBox.min.y,0);
    }
    return geometry;
  }

  function stoneFinish() {
    const mat=new T.MeshStandardMaterial({name:"水电基石岩芯晶粒与层纹",vertexColors:true,roughness:.91});
    mat.onBeforeCompile=s=>{
      s.vertexShader="varying vec3 rockPoint;\n"+s.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nrockPoint=position;");
      s.fragmentShader=`varying vec3 rockPoint;
      float stoneHash(vec3 p) {
        p=fract(p*.1031);
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float stoneNoise(vec3 p) {
        vec3 i=floor(p),f=fract(p),w=f*f*(3.-2.*f);
        float a=mix(stoneHash(i),stoneHash(i+vec3(1.,0.,0.)),w.x);
        float b=mix(stoneHash(i+vec3(0.,1.,0.)),stoneHash(i+vec3(1.,1.,0.)),w.x);
        float c=mix(stoneHash(i+vec3(0.,0.,1.)),stoneHash(i+vec3(1.,0.,1.)),w.x);
        float d=mix(stoneHash(i+vec3(0.,1.,1.)),stoneHash(i+vec3(1.,1.,1.)),w.x);
        return mix(mix(a,b,w.y),mix(c,d,w.y),w.z);
      }
      `+s.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        float grain=stoneNoise(rockPoint*67.+17.);
        float crystal=smoothstep(.67,.91,grain);
        float laminate=sin(rockPoint.y*52.+sin(rockPoint.x*12.)+rockPoint.z*6.2);
        float patches=stoneNoise(rockPoint*vec3(10.,15.,11.));
        float weathering=smoothstep(.55,.81,stoneNoise(rockPoint*vec3(9.,11.,8.)+11.));
        float detail=1.-smoothstep(.25,1.8,max(max(fwidth(rockPoint.x),fwidth(rockPoint.y)),fwidth(rockPoint.z))*67.);
        diffuseColor.rgb *= .76+patches*.37+laminate*.035+detail*((grain-.48)*.29+crystal*.27);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.35,.31,.25),weathering*.15);
        diffuseColor.rgb += vec3(.027,.022,.018)*crystal*detail;
      `);
    };
    mat.customProgramCacheKey=()=>"ctgu-hydro-core-grain";
    return mat;
  }

  function create(center,local,level,yaw) {
    const [u,v]=center;
    const plinthOffset=.08;
    const pavement=level(...local(u,v))+.038;
    function height(x,z) {
      for(let i=terraces.length-1;i>=0;i--) {
        const t=terraces[i];
        if(Math.abs(x-u)<=t.x && Math.abs(z-v)<=t.z)return pavement+t.rise;
      }
      return null;
    }
    function blocked(x,z) {
      return Math.abs(x-u)<pedestal.w/2+.14 && Math.abs(z-v-plinthOffset)<pedestal.d/2+.14;
    }

    function build(group,maps,box) {
      const gray=new T.MeshStandardMaterial({name:"水电基石浅灰石阶",color:0xd4d7d7,map:maps.slabs,side:T.DoubleSide,roughness:.87});
      const face=new T.MeshStandardMaterial({name:"方台灰麻石立板",color:0xaaadac,map:maps.slabs,side:T.DoubleSide,roughness:.84});
      const bronze=new T.MeshStandardMaterial({name:"岩芯前缘暗金地灯外圈",color:0xa48b66,roughness:.45,metalness:.37});
      const diffuser=new T.MeshBasicMaterial({name:"岩芯前缘地埋灯",color:0xe8cda4,toneMapped:false});
      const black=new T.MeshStandardMaterial({name:"水电基石抛光石压顶",color:0x303235,roughness:.23,envMapIntensity:1.12});
      const tile=document.createElement("canvas");tile.width=tile.height=128;
      const ink=tile.getContext("2d");
      const stoneShade=ink.createLinearGradient(0,0,128,128);
      stoneShade.addColorStop(0,"#292b2d");stoneShade.addColorStop(.48,"#343639");stoneShade.addColorStop(1,"#27292b");
      ink.fillStyle=stoneShade;ink.fillRect(0,0,128,128);
      ink.fillStyle="#5f6060";ink.fillRect(0,0,1.2,128);ink.fillRect(0,74,128,1.15);
      const facing=new T.CanvasTexture(tile);facing.encoding=T.sRGBEncoding;
      facing.wrapS=T.RepeatWrapping;
      const inner=new T.MeshStandardMaterial({name:"水电基石深色抛光石板",map:facing,roughness:.26,envMapIntensity:1.10});
      const y0=pavement+terraces.at(-1).rise;
      const faces=[],faceUV=[];
      for(const [i,t] of terraces.entries()) {
        const outline=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>local(u+a*t.x,v+b*t.z));
        const top=pavement+t.rise;
        patch(group,"水电基石方台踏面",outline,()=>top,gray);
        for(let j=0;j<4;j++) {
          const a=outline[j],b=outline[(j+1)%4],width=Math.hypot(b[0]-a[0],b[1]-a[1]);
          for(const [point,upper] of [[a,false],[a,true],[b,false],[b,false],[a,true],[b,true]]) {
            const lower=i>0?pavement+terraces[i-1].rise:level(...point)+.036;
            const y=upper?top:lower;
            faces.push(point[0],y,point[1]);faceUV.push(point===a?0:width/2.55,(y-top)/2.55);
          }
        }
      }
      window.CampusGeometry.mesh(group,"水电基石方台立石",faces,faceUV,face);
      const mid=v+plinthOffset;
      const gravel=new T.MeshStandardMaterial({name:"岩芯座浅灰填面",color:0xa6a694,map:maps.slabs,roughness:.98});
      const green=new T.MeshStandardMaterial({name:"岩芯座绿色地被",color:0x82903f,map:maps.lawn,roughness:1});
      const seam=.10;
      const sections=[{left:-pedestal.w/2,right:seam,top:.546},{left:seam,right:pedestal.w/2,top:.415}];
      const backing=[],backingUV=[],capHeight=.061;
      function clad(west,east,north,south,bottom,top) {
        const corners=[[west,north],[east,north],[east,south],[west,south]].map(point=>local(...point));
        for(let i=0;i<corners.length;i++) {
          const a=corners[i],b=corners[(i+1)%corners.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
          for(const [point,upper] of [[a,false],[a,true],[b,false],[b,false],[a,true],[b,true]]) {
            backing.push(point[0],upper?top:bottom,point[1]);backingUV.push(point===a?0:length/.33,upper?1:0);
          }
        }
      }
      // The two clean views in the 2023 campus film show a step in the polished rim.
      for(const [index,{left,right,top}] of sections.entries()) {
        const center=u+(left+right)/2,width=right-left,bedY=y0+top;
        const west=u+left+(index===0?.022:0),east=u+right-(index===0?0:.022);
        clad(west,east,mid-pedestal.d/2+.022,mid+pedestal.d/2-.022,y0,bedY-capHeight);
        box(black,center,bedY-capHeight/2,mid,width-.002,capHeight,pedestal.d);
        if(index===0)box(gravel,center,bedY+.006,mid,width-.14,.012,pedestal.d-.14);
        else for(const side of [-1,1])
          box(side<0?green:gravel,center,bedY+.006,mid+side*pedestal.d/4,width-.14,.012,pedestal.d/2-.145);
      }
      const rock=stoneFinish();
      for(const [i,core] of cores.entries()) {
        const [width,depth,rise]=core.stand,base=y0+sections[core.x>seam?1:0].top+.012;
        const top=base+rise;
        if(i===0)clad(u+core.x-width/2,u+core.x+width/2,v+core.z-depth/2,v+core.z+depth/2,base,top-.018);
        else box(black,u+core.x,base+(rise-.018)/2,v+core.z,width,rise-.018,depth);
        box(black,u+core.x,top-.009,v+core.z,width,.018,depth);
        const [x,z]=local(u+core.x,v+core.z);
        const rockMesh=new T.Mesh(makeCore(core),rock);rockMesh.name="水电基石岩芯 "+(i+1);
        rockMesh.position.set(x,top+.002,z);rockMesh.rotation.y=yaw+(core.horizontal?-.65:core.seed*.42);
        rockMesh.receiveShadow=true;rockMesh.castShadow=true;group.add(rockMesh);
      }
      window.CampusGeometry.mesh(group,"水电基石分层贴石基座",backing,backingUV,inner);
      for(let i=-3;i<=3;i++) {
        const t=terraces[Math.abs(i)===3?0:1],x=u+i*.75,z=v-t.z,y=pavement+t.rise-.035;
        box(bronze,x,y,z-.005,.106,.046,.012);
        box(diffuser,x,y,z-.013,.077,.028,.005);
      }
    }
    return {height,blocked,build};
  }
  window.CampusHydroCourt={create};
})();
