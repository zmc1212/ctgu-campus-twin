(() => {
  const T=window.THREE,{patch}=window.CampusSouthApproach;
  const terraces=[
    {x:3.57,z:2.56,rise:.060},
    {x:3.32,z:2.34,rise:.120},
    {x:3.07,z:2.12,rise:.180},
  ];
  const pedestal={w:4.62,d:2.24};
  const cores=[
    {x:1.03,z:.27,h:1.26,rx:.48,rz:.43,color:0x6b5c4e,texture:1.00,seed:1.3,broken:.27,section:.58},
    {x:-.02,z:.28,h:1.34,rx:.40,rz:.38,color:0xa8987e,texture:.54,seed:3.1,broken:.14,section:.95},
    {x:-1.02,z:.30,h:1.23,rx:.39,rz:.37,color:0x9d8c72,texture:.52,seed:4.6,broken:.12,section:.77},
    {x:-.73,z:-.52,h:.58,rx:.48,rz:.42,color:0xab9d84,texture:.85,seed:6.2,broken:.38,section:.81},
  ];
  const segments=76;

  function makeCore(core) {
    const position=[],colors=[],indices=[];
    const ribs=68,rows=33,span=ribs+1,rawColor=new T.Color(core.color).convertSRGBToLinear();
    for(let i=0;i<=rows;i++) {
      const height=i/rows;
      for(let j=0;j<=ribs;j++) {
        const a=j%ribs/ribs*Math.PI*2,s=Math.sin(a),c=Math.cos(a);
        const waviness=Math.sin(a*3+core.seed)*.045+Math.cos(a*5+height*3.32)*.029;
        const chips=Math.sin(a*17+height*43.1+core.seed)*Math.cos(a*9-height*15.7)*.032;
        const ridge=Math.tanh(1.8*Math.cos(a*4+core.seed))*.040;
        const strata=Math.sin(height*34.3+a*1.17)*.013+Math.sin(height*69.0-a*3)*.009;
        const shape=core.h<.8?.63+Math.sin(Math.pow(height,.82)*Math.PI)*.41:1-.11*height;
        const taper=Math.max(0,(height-.80)/.20);
        const r=shape*(1+(waviness+chips+ridge+strata)*core.texture)-taper*core.broken*.32;
        const crown=taper*taper*(Math.sin(a+core.seed)*.055+Math.sin(a*4+.4)*.020+Math.cos(a*11)*.008);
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
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
    geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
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
    function lift(x,z) {
      for(let i=terraces.length-1;i>=0;i--) {
        const t=terraces[i];
        if(((x-u)/t.x)**2+((z-v)/t.z)**2<=1)return .038+t.rise;
      }
      return null;
    }
    function blocked(x,z) {
      return Math.abs(x-u)<pedestal.w/2+.14 && Math.abs(z-v-plinthOffset)<pedestal.d/2+.14;
    }

    function build(group,maps,box) {
      const gray=new T.MeshStandardMaterial({name:"水电基石三重浅灰台阶",color:0xb3aca0,map:maps.slabs,side:T.DoubleSide,roughness:.87});
      const face=new T.MeshStandardMaterial({name:"圆台磨边灰麻石立板",color:0x7f7d74,map:maps.slabs,side:T.DoubleSide,roughness:.84});
      const bronze=new T.MeshStandardMaterial({name:"岩芯前缘暗金地灯外圈",color:0xa48b66,roughness:.45,metalness:.37});
      const diffuser=new T.MeshBasicMaterial({name:"岩芯前缘地埋灯",color:0xe8cda4,toneMapped:false});
      const black=new T.MeshStandardMaterial({name:"水电基石深灰抛光石座",color:0x343636,roughness:.39,metalness:.18});
      const inner=new T.MeshStandardMaterial({name:"水电基石黑色二层石座",color:0x282d2e,roughness:.54,metalness:.10});
      const y0=level(...local(u,v))+.038+terraces.at(-1).rise;
      for(const [i,t] of terraces.entries()) {
        const outline=Array.from({length:segments},(_,j)=>local(u+Math.cos(j*2*Math.PI/segments)*t.x,v+Math.sin(j*2*Math.PI/segments)*t.z));
        patch(group,"水电基石广场圆台踏面",outline,(x,z)=>level(x,z)+.038+t.rise,gray);
        const positions=[],uv=[],indices=[],lower=terraces[i-1]?.rise??0;
        for(let j=0;j<=segments;j++) {
          const [x,z]=outline[j%segments],y=level(x,z)+.038;
          positions.push(x,y+lower,z,x,y+t.rise,z);uv.push(j*.24,0,j*.24,.07);
          if(j>0) { const k=j*2; indices.push(k-2,k-1,k,k,k-1,k+1); }
        }
        const geometry=new T.BufferGeometry();
        geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
        geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
        geometry.setIndex(indices);geometry.computeVertexNormals();
        const rise=new T.Mesh(geometry,face);rise.name="水电基石广场圆台立石";rise.receiveShadow=true;group.add(rise);
      }
      const mid=v+plinthOffset;
      box(black,u,y0+.061,mid,pedestal.w,.122,pedestal.d);
      box(inner,u,y0+.206,mid,4.28,.168,1.94);
      box(black,u,y0+.324,mid,3.86,.086,1.68);
      const rock=stoneFinish();
      for(const [i,core] of cores.entries()) {
        const [x,z]=local(u+core.x,v+core.z);
        const rockMesh=new T.Mesh(makeCore(core),rock);rockMesh.name="水电基石岩芯 "+(i+1);
        rockMesh.position.set(x,y0+.363,z);rockMesh.rotation.y=yaw+core.seed*.42;
        rockMesh.receiveShadow=true;rockMesh.castShadow=true;group.add(rockMesh);
      }
      for(let i=-2;i<=2;i++) {
        const x=u+i*.66,z=v-1.60+.035*i*i,y=level(...local(x,z))+.038+terraces.at(-1).rise;
        box(bronze,x,y+.002,z,.157,.014,.084);
        box(diffuser,x,y+.009,z,.125,.004,.052);
      }
      const title=document.createElement("canvas");title.width=672;title.height=108;
      const ctx=title.getContext("2d");ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.font='620 62px "KaiTi", "STKaiti", serif';ctx.fillStyle="#c1a774";
      ctx.fillText("水 电 基 石",title.width/2,title.height/2);
      const map=new T.CanvasTexture(title);map.encoding=T.sRGBEncoding;
      const plate=new T.Mesh(new T.PlaneGeometry(2.05,.30),new T.MeshStandardMaterial({map,transparent:true,alphaTest:.30,depthWrite:false,roughness:.55}));
      plate.name="水电基石座题名";plate.rotation.y=yaw+Math.PI;
      const [px,pz]=local(u,mid-.975);plate.position.set(px,y0+.20,pz);group.add(plate);
    }
    return {lift,blocked,build};
  }
  window.CampusHydroCourt={create};
})();
