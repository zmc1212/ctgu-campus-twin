// Bake diffuse sky visibility around the static gate. Each horizontal cell
// records the vertical span of each solid, so covered passages stay hollow.
// The same gate-local atlas shades the walk and the campus overview.
window.bakeCampusGateVisibility = function* (group) {
  const T=window.THREE, nx=128, ny=32, nz=112, plane=nx*nz;
  const dx=28/nx, dy=5.65/ny, dz=25/nz;
  const occupied=new Uint8Array(plane*ny), low=new Float32Array(plane), high=new Float32Array(plane);
  const p=new T.Vector3();
  group.updateMatrixWorld(true);
  const solids=[];
  group.traverse(object=>{
    // The planting and light-fixture instances cast sun shadows. Their unit
    // meshes are not solids at the origin of the gate's architectural atlas.
    if(!object.isMesh || object.isInstancedMesh || object.parent.userData.gatePlanting || object.name==="草台短叶" || object.parent.name==="北门校名石" &&
      object.name!=="校名石石肩与侧面") return;
    solids.push(object);
  });
  let until=performance.now()+4;
  for(const object of solids) {
    low.fill(Infinity);high.fill(-Infinity);
    const pos=object.geometry.attributes.position, ix=object.geometry.index;
    const xyz=new Float32Array(3*pos.count);
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(object.matrixWorld);
      xyz[i*3]=(p.x+14)/dx-.5;xyz[i*3+1]=(p.y+.18)/dy-.5;xyz[i*3+2]=(p.z+19)/dz-.5;
    }
    const count=ix?ix.count:pos.count;
    for(let i=0;i<count;i+=3) {
      if(i%768===0 && performance.now()>=until) {
        yield;
        until=performance.now()+4;
      }
      const a=(ix?ix.getX(i):i)*3, b=(ix?ix.getX(i+1):i+1)*3, c=(ix?ix.getX(i+2):i+2)*3;
      const ax=xyz[a],az=xyz[a+2],bx=xyz[b],bz=xyz[b+2],cx=xyz[c],cz=xyz[c+2];
      const det=(bx-ax)*(cz-az)-(bz-az)*(cx-ax);
      if(Math.abs(det)<.00001) continue;
      const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(nx-1,Math.floor(Math.max(ax,bx,cx)));
      const z0=Math.max(0,Math.ceil(Math.min(az,bz,cz))),z1=Math.min(nz-1,Math.floor(Math.max(az,bz,cz)));
      for(let z=z0;z<=z1;z++) for(let x=x0;x<=x1;x++) {
        const u=((x-ax)*(cz-az)-(z-az)*(cx-ax))/det;
        const v=((bx-ax)*(z-az)-(bz-az)*(x-ax))/det;
        if(Math.min(u,v,1-u-v)<-.0001) continue;
        const y=xyz[a+1]+u*(xyz[b+1]-xyz[a+1])+v*(xyz[c+1]-xyz[a+1]);
        const cell=z*nx+x;
        low[cell]=Math.min(low[cell],y);high[cell]=Math.max(high[cell],y);
      }
    }
    for(let cell=0;cell<plane;cell++)
      for(let y=Math.max(0,Math.ceil(low[cell]));y<=Math.min(ny-1,high[cell]);y++) occupied[y*plane+cell]=1;
  }
  const strides=[];
  for(let i=0;i<18;i++){
    const h=(i+.5)/18, lateral=Math.sqrt(1-h*h), a=i*2.399963;
    strides.push([.24,.49,.81,1.18,1.72,2.47,3.40,4.7,6.2].map(r=>[
      Math.round(Math.cos(a)*lateral*r/dx),Math.round(h*r/dy),Math.round(Math.sin(a)*lateral*r/dz),
      .41+.59*Math.exp(-r/4.3)
    ]));
  }
  const pixels=new Uint8Array(plane*ny*4);
  for(let y=0;y<ny;y++) {
    for(let z=0;z<nz;z++) for(let x=0;x<nx;x++) {
      if(x===0 && performance.now()>=until) {
        yield;
        until=performance.now()+4;
      }
      let shadow=0;
      if(occupied[y*plane+z*nx+x]) shadow=.85;
      else {
        for(const samples of strides) {
          for(let j=0;j<samples.length;j++){
            const s=samples[j],u=x+s[0],v=y+s[1],w=z+s[2];
            if(u<0 || u>=nx || v>=ny || w<0 || w>=nz) break;
            if(occupied[v*plane+w*nx+u]) {shadow+=s[3]/strides.length;break;}
          }
        }
      }
      const k=4*((Math.floor(y/8)*nz+z)*nx*8+(y%8)*nx+x);
      pixels[k]=pixels[k+1]=pixels[k+2]=Math.round(255*(1-shadow));pixels[k+3]=255;
    }
  }
  const atlas=new T.DataTexture(pixels,nx*8,nz*4,T.RGBAFormat);
  atlas.magFilter=atlas.minFilter=T.LinearFilter;atlas.needsUpdate=true;
  return atlas;
};
