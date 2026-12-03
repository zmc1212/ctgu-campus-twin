(() => {
  const T=window.THREE, size=64;

  function face(pixels=size) {
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=pixels;
    return canvas;
  }

  function sharedEnvironment() {
    const images=Array.from({length:6},(_,side)=>{
      const image=face(),ctx=image.getContext("2d"),sky=ctx.createLinearGradient(0,0,0,size);
      if(side===2){sky.addColorStop(0,"#89a9cb");sky.addColorStop(1,"#a5c2d8");}
      else if(side===3){sky.addColorStop(0,"#56564a");sky.addColorStop(1,"#464a40");}
      else{
        sky.addColorStop(0,"#81a8d0");sky.addColorStop(.47,"#c3d5de");
        sky.addColorStop(.58,"#777e66");sky.addColorStop(1,"#4d5345");
      }
      ctx.fillStyle=sky;ctx.fillRect(0,0,size,size);
      return image;
    });
    return cube(images,"校园通用环境贴图",T.sRGBEncoding);
  }

  function cube(images,name,encoding) {
    const texture=new T.CubeTexture(images);
    texture.name=name;
    texture.encoding=encoding;
    texture.generateMipmaps=true;
    texture.minFilter=T.LinearMipmapLinearFilter;
    texture.needsUpdate=true;
    return texture;
  }

  async function loadAtlas(name,mode) {
    const mall=name==="ningju";
    await window.loadCampusAsset(mall?"data/ningju-reflection.js?v=f451a979":"data/reflection-probes.js?v=28e015f2");
    return new Promise((resolve,reject)=>{
      const image=new Image();
      image.onload=()=>{
        const pixels=image.naturalWidth/3;
        function unpack(direct) {
          const images=Array.from({length:6},(_,i)=>{
            const source=direct && i<2?1-i:i,canvas=face(pixels),ctx=canvas.getContext("2d");
            // Custom GLSL samples a cube directly. Three.js flips X when filtering an uploaded cube.
            if(direct){ctx.translate(pixels,0);ctx.scale(-1,1);}
            ctx.drawImage(image,source%3*pixels,Math.floor(source/3)*pixels,pixels,pixels,0,0,pixels,pixels);
            return canvas;
          });
          return cube(images,name,T.LinearEncoding);
        }
        resolve({environment:mode!=="direct"?unpack(false):null,direct:mode!=="environment"?unpack(true):null});
      };
      image.onerror=reject;
      image.src=mall?window.CampusNingjuProbe:window.CampusReflectionProbes[name];
    });
  }

  function create(requestRender) {
    const shared=sharedEnvironment(),requested=new Map(),retryAt=new Map();
    let loading=0;
    const pbr=(material,map)=>{material.envMap=map;material.needsUpdate=true;};

    function queue(name,root,select,apply,mode="environment") {
      if(!root || requested.has(name) || performance.now()<(retryAt.get(name)||0))return false;
      const materials=new Set();
      root.traverse(({material})=>{
        if(Array.isArray(material)){
          for(const surface of material)if(surface && select(surface))materials.add(surface);
        }else if(material && select(material))materials.add(material);
      });
      if(!materials.size)return false;
      loading++;
      const request=loadAtlas(name,mode).then(maps=>{
        for(const material of materials)apply(material,maps);
        requestRender();
      }).catch(()=>{
        requested.delete(name);
        retryAt.set(name,performance.now()+4000);
      }).finally(()=>{loading--;});
      requested.set(name,request);
      return true;
    }

    function prepareNingju(scene) {
      if(!requested.has("ningju") && performance.now()>=(retryAt.get("ningju")||0)){
        queue("ningju",scene.getObjectByName("凝聚新天地"),m=>m.userData.ningjuGlazing,
          (material,{direct})=>material.setNingjuMirror(direct),"direct");
      }
      return requested.get("ningju");
    }

    function nearNorth(scene,x,z) {
      const apply=(material,maps)=>pbr(material,maps.environment);
      if(z> -33 && Math.abs(x)<26) {
        if(!requested.has("ningju") && x<22 && z> -29 && prepareNingju(scene))return;
        if(!requested.has("gate"))queue("gate",scene.getObjectByName("北大门 · 峡尽天开"),m=>m.isMeshStandardMaterial,apply);
        return;
      }
      const [,planY]=window.CampusNorthApproachGround.plan(x,z);
      if(planY>=310 && planY<414)queue("north-court",scene,m=>m.userData.courtWindow,apply);
      if(planY>=430)queue("sports",scene,m=>m.userData.sportsGlass,apply);
    }

    function nearby(scene,x,z,atGate) {
      if(loading)return;
      if(atGate){nearNorth(scene,x,z);return;}
      const apply=(material,maps)=>pbr(material,maps.environment);
      if(x> -71 && x<25 && Math.abs(z)<36)
        queue("plaza",scene.getObjectByName("三峡大学图书馆"),m=>m.isMeshStandardMaterial,apply);
      else if(x> -93 && x< -7 && z>=36 && z<106) {
        const south=z>63,building=scene.getObjectByName("信息技术中心");
        const tag=south?m=>m.userData.southCreek:m=>m.userData.creekGlazing && !m.userData.southCreek;
        queue(south?"it-south":"it-north",building,tag,apply);
      }else if(x< -103 && z>=131 && z<194) {
        const building=scene.getObjectByName("理科楼");
        if(queue("science-street",building,m=>m.userData.scienceGlazing,apply))return;
        queue("science-court",building,m=>m.userData.scienceCourtGlazing,(material,{environment,direct})=>{
          pbr(material,environment);
          material.userData.courtMirror.value=direct;material.userData.mirrorReady.value=1;
        },"both");
      }else if(x< -109 && z>=194 && z<287) {
        const foyer=z>=255;
        queue(foyer?"music":"yifu",scene,m=>m.userData.yifuMirror && Boolean(m.userData.yifuMirror.foyer)===foyer,
          (material,{direct})=>{
            const {mirror,ready}=material.userData.yifuMirror;mirror.value=direct;ready.value=1;
          },"direct");
      }else if(x>45 && window.CampusWalkLandscape.bio.surrounds(x,z)) {
        queue("bio",scene.getObjectByName("生材楼门厅与报告厅"),m=>m.userData.bioReflection,(material,{direct})=>{
          const {cube,ready}=material.userData.bioReflection;cube.value=direct;ready.value=1;
        },"direct");
      }
    }
    return {shared,nearby,prepareNingju};
  }

  window.CampusWalkReflections={create};
})();
