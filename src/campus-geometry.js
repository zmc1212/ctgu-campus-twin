(() => {
  const T = window.THREE, { lerp } = T.MathUtils;

  function makeCorridor(points,level,spacing=.79){
    const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),false,"centripetal");
    const length=curve.getLength(),steps=Math.ceil(length/spacing);
    const samples=[];
    const bins=new Map(),size=18,key=(x,z)=>`${x},${z}`;
    for(let i=0;i<=steps;i++){
      const v=i/steps,p=curve.getPointAt(v),t=curve.getTangentAt(v);
      samples.push({x:p.x,y:level(p.x,p.z,v),z:p.z,tx:t.x,tz:t.z,s:length*v});
    }
    for(let i=0;i<steps;i++){
      const a=samples[i],b=samples[i+1],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
      const part={a,b,tx:dx/len,tz:dz/len,len};
      for(let z=Math.floor((a.z-22)/size);z<=Math.floor((a.z+22)/size);z++)
        for(let x=Math.floor((a.x-22)/size);x<=Math.floor((a.x+22)/size);x++){
          const k=key(x,z);
          if(!bins.has(k))bins.set(k,[]);
          bins.get(k).push(part);
        }
    }
    const first=samples[0],last=samples.at(-1);
    function nearest(x,z){
      const candidates=bins.get(key(Math.floor(x/size),Math.floor(z/size)));
      if(!candidates)return null;
      if((x-first.x)*first.tx+(z-first.z)*first.tz<-.018 ||
        (x-last.x)*last.tx+(z-last.z)*last.tz>.018)return null;
      let result=null,error=484;
      for(const {a,b,tx,tz,len} of candidates){
        const ax=x-a.x,az=z-a.z,offset=ax*tx+az*tz;
        const f=T.MathUtils.clamp(offset/len,0,1),cx=lerp(a.x,b.x,f),cz=lerp(a.z,b.z,f);
        const d2=(x-cx)**2+(z-cz)**2;
        if(d2>=error)continue;
        error=d2;
        result={x:cx,y:lerp(a.y,b.y,f),z:cz,d:ax*tz-az*tx,tx,tz,s:lerp(a.s,b.s,f),error:d2};
      }
      return result;
    }
    const row=s=>samples[Math.round(T.MathUtils.clamp(s/length,0,1)*steps)];
    return {samples,row,length,nearest};
  }
  const beside=(p,d)=>[p.x+d*p.tz,p.z-d*p.tx];

  function mesh(group,name,pos,uv,material){
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
    const item=new T.Mesh(g,material);item.name=name;item.receiveShadow=true;group.add(item);return item;
  }
  // Keep distance along each run for aggregate, timber and joints in stone kerbs.
  function strips(group,name,material,paths,tile=1){
    const vertices=[],uv=[],indices=[];
    for(const rows of paths){
      let distance=0;
      const offset=vertices.length/3;
      rows.forEach(([a,b],i)=>{
        if(i)distance+=Math.hypot(a[0]-rows[i-1][0][0],a[2]-rows[i-1][0][2]);
        const width=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
        vertices.push(...a,...b);uv.push(0,distance/tile,width/tile,distance/tile);
        if(i){const k=offset+2*i;indices.push(k-2,k-1,k,k-1,k+1,k);}
      });
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    const part=new T.Mesh(geometry,material);part.name=name;part.receiveShadow=true;group.add(part);
    return part;
  }
  function strip(group,name,rows,start,end,height,material){
    const pos=[],uv=[];
    let last=null;
    for(const p of rows){
      const row=[start(p),end(p)].map((d,i)=>{
        const [x,z]=beside(p,d);return [x,height(p,d,i,x,z),z];
      });
      if(last)for(const [x,y,z] of [last[0],row[1],last[1],last[0],row[0],row[1]]){
        pos.push(x,y,z);uv.push(x/2.55,z/2.55);
      }
      last=row;
    }
    return mesh(group,name,pos,uv,material);
  }
  function patch(group,name,points,height,mat){
    const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)));
    const g=new T.ShapeGeometry(shape);g.rotateX(-Math.PI/2);
    const pos=g.attributes.position,uv=g.attributes.uv;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i);
      pos.setY(i,height(x,z));uv.setXY(i,x/2.55,z/2.55);
    }
    g.computeVertexNormals();const m=new T.Mesh(g,mat);m.name=name;m.receiveShadow=true;group.add(m);return m;
  }

  // Subdivide shared edges at identical midpoints before evaluating the road grade.
  // Large triangles drawn only between kerbs can sink below the terrain in the middle.
  function gradedPatch(group,name,outline,level,material,spacing=.9){
    const points=outline.map(([x,z])=>new T.Vector2(x,-z)),positions=[],uv=[];
    const limit=spacing*spacing;
    function triangle(a,b,c){
      const ab=a.distanceToSquared(b),bc=b.distanceToSquared(c),ca=c.distanceToSquared(a);
      if(Math.max(ab,bc,ca)<=limit){
        for(const p of [a,b,c]){
          positions.push(p.x,level(p.x,-p.y),-p.y);uv.push(p.x/2.55,-p.y/2.55);
        }
        return;
      }
      if(bc>ab && bc>=ca){[a,b,c]=[b,c,a];}
      else if(ca>ab){[a,b,c]=[c,a,b];}
      const mid=new T.Vector2().addVectors(a,b).multiplyScalar(.5);
      triangle(a,mid,c);triangle(mid,b,c);
    }
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(points,[]))triangle(points[a],points[b],points[c]);
    return mesh(group,name,positions,uv,material);
  }

  class BoundedInstances extends T.InstancedMesh {
    copy(source,recursive) {
      super.copy(source,recursive);
      // The local Three.js frustum uses this per-batch sphere. A landmark clone needs it too.
      if(source.boundingSphere)this.boundingSphere=source.boundingSphere.clone();
      return this;
    }
  }

  function instances(geometry,material,matrices){
    const mesh=new BoundedInstances(geometry,material,matrices.length);
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    const bounds=new T.Box3(),piece=new T.Box3();
    matrices.forEach((matrix,i)=>{
      mesh.setMatrixAt(i,matrix);
      bounds.union(piece.copy(geometry.boundingBox).applyMatrix4(matrix));
    });
    // The bounds belong to the batch. Raycasts still use the shared geometry's bounds per instance.
    mesh.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
    mesh.frustumCulled=true;
    return mesh;
  }

  function batch(group){
    const cube=new T.BoxGeometry(1,1,1),pins=new T.CylinderGeometry(1,1,1,14),byMaterial=new Map();
    const o=new T.Object3D(),up=new T.Vector3(0,1,0);
    function put(shape,mat,p,extent,rotation){
      if(!byMaterial.has(mat))byMaterial.set(mat,new Map());
      const shapes=byMaterial.get(mat);
      if(!shapes.has(shape))shapes.set(shape,[]);
      o.position.set(...p);o.scale.set(...extent);o.quaternion.identity();
      if(rotation?.isQuaternion)o.quaternion.copy(rotation);
      else if(rotation)o.rotation.set(rotation[0],rotation[1],rotation[2],"YXZ");
      o.updateMatrix();shapes.get(shape).push(o.matrix.clone());
    }
    function box(m,x,y,z,w,h,d,yaw=0,roll=0){put(cube,m,[x,y,z],[w,h,d],[0,yaw,roll]);}
    function rod(m,a,b,r){
      const v=new T.Vector3(...b).sub(new T.Vector3(...a)),length=v.length();
      const center=new T.Vector3(...a).addScaledVector(v,.5);
      put(pins,m,center.toArray(),[r,length,r],new T.Quaternion().setFromUnitVectors(up,v.normalize()));
    }
    function flush(){
      for(const [mat,groups] of byMaterial)for(const [shape,items] of groups){
        const mesh=instances(shape,mat,items);
        mesh.name=mat.name;mesh.castShadow=!mat.transparent;mesh.receiveShadow=true;group.add(mesh);
      }
    }
    return {put,box,rod,flush};
  }

  window.CampusGeometry = { makeCorridor, beside, mesh, strip, strips, patch, gradedPatch, batch, instances };
})();
