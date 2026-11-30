(() => {
  const T=window.THREE;
  const bearing=-.327;
  const lodges=[
    {u:-11.37,s:-.62,width:4.56,depth:5.22,radius:1.08,height:1.83},
    {u:11.52,s:1.28,width:5.66,depth:6.60,radius:1.44,height:1.99},
  ];
  const eastPosts=[6.76,7.56,8.36,9.16];
  const westPosts=[-9.22,-8.39,-7.56,-6.74];
  const postLine=side=>side>0?3.2:1.42;
  const mat=(name,color,extra={})=>new T.MeshStandardMaterial({name,color,roughness:.79,...extra});

  function outline(width,depth,radius){
    const corners=[];
    for(let i=0;i<4;i++){
      const start=i*Math.PI/2;
      const x=(width/2-radius)*(i===0 || i===3?1:-1);
      const z=(depth/2-radius)*(i<2?1:-1);
      for(let j=0;j<=9;j++){
        const angle=start+j*Math.PI/18;
        corners.push([x+Math.cos(angle)*radius,z+Math.sin(angle)*radius]);
      }
    }
    return corners;
  }
  const points=loop=>loop.map(([x,z])=>new T.Vector2(x,-z));

  function tray(parent,name,outer,y,height,material,holes=[]){
    const profile=new T.Shape(points(outer));
    profile.holes=holes.map(path=>new T.Path(points(path)));
    const g=new T.ExtrudeGeometry(profile,{depth:height,bevelEnabled:false});
    g.rotateX(-Math.PI/2);
    const item=new T.Mesh(g,material);
    item.name=name;item.position.y=y;item.castShadow=item.receiveShadow=true;parent.add(item);
    return item;
  }

  function pavilion(group,batch,p,m){
    const {u,s,width,depth,radius,height}=p;
    const side=Math.sign(u),local=new T.Group();local.position.set(u,0,s);group.add(local);
    const upper=outline(width,depth,radius),inner=outline(width-.28,depth-.28,radius-.13);
    tray(local,"南门白色圆角挑檐",upper,height-.245,.225,m.shell);
    tray(local,"门房屋面翻边",upper,height-.022,.080,m.shell,[inner]);
    tray(local,"门房檐底",outline(width-.105,depth-.10,radius-.055),height-.274,.037,m.soffit);
    tray(local,"南门浅灰屋面",inner,height-.017,.024,m.roof);
    const foot=outline(width-.75,depth-1.12,radius-.28);
    tray(local,"门房石材基座",foot,-.10,.19,m.base);
    const wall=outline(width-.86,depth-1.24,radius-.32);
    const glassBuffers=[],wallBuffers=[];
    const face=(out,[x,z],[a,b],bottom,top)=>out.push(x,bottom,z,a,bottom,b,a,top,b,x,bottom,z,a,top,b,x,top,z);
    for(let i=0;i<wall.length;i++){
      const a=wall[i],b=wall[(i+1)%wall.length],cx=(a[0]+b[0])/2,cz=(a[1]+b[1])/2;
      if(cx*side<.22 || (cz>1.42 && cx*side<1.35))face(glassBuffers,a,b,.19,height-.28);
      else face(wallBuffers,a,b,.10,height-.26);
      face(wallBuffers,a,b,.09,.19);
      if(i%3===0 && (cx*side<.22 || (cz>1.42 && cx*side<1.35)))
        batch.box(m.frame,u+a[0],height/2-.05,s+a[1],.038,height-.49,.044);
    }
    for(const [name,vertices,material] of [["门房弧角玻璃",glassBuffers,m.glass],["门房浅色墙面",wallBuffers,m.wall]]){
      const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();
      const item=new T.Mesh(g,material);item.name=name;item.castShadow=item.receiveShadow=true;local.add(item);
    }
    for(const d of [-1,1]){
      batch.box(m.base,u-side*(width*.5-.39),.055,s+d*(depth/2-.5),.62,.128,.83);
      batch.box(m.shell,u-side*(width*.5-.34),height*.5-.10,s+d*(depth/2-.47),.14,height-.24,.22);
      batch.box(m.roof,u-side*(width*.5-.73),height-.285,s+d*(depth/2-.52),.23,.018,.075);
    }
  }

  function model({overview=false,level=()=>0}={}){
    const group=new T.Group();group.name="三峡大学 · 南校门";
    const m={
      shell:mat("南门白色喷涂檐板",0xe7e7e1,{roughness:.59}),
      roof:mat("南门浅灰屋顶",0xd1d2cc),soffit:mat("南门深灰檐底",0xa8a69e),
      base:mat("南门浅灰台座",0xc4c2b7),
      wall:mat("南门门房暖灰墙板",0xc6c8c3,{side:T.DoubleSide}),
      glass:mat("南门烟灰弧角玻璃",0x304444,{metalness:.31,roughness:.27,side:T.DoubleSide}),
      frame:mat("南门窗框",0x455052,{roughness:.51}),
      fence:mat("南门道路中央隔栏",0x4a4e4b,{metalness:.33}),
      metal:mat("南门人行通道银色门柱",0xb7c6cd,{metalness:.42,roughness:.36}),
      dark:mat("南门机箱深色饰面",0x292e31),yellow:mat("南门黄线与减速带",0xd9a645),
      white:mat("南门拦杆白色反光漆",0xe2e1d6),red:mat("南门车辆道闸反光条",0xbe4035),
    };
    const props=window.CampusYifuBuilding.batch(group);
    for(const p of lodges){
      const mount=new T.Group();mount.position.y=level(p.u,p.s);group.add(mount);
      const batch=window.CampusYifuBuilding.batch(mount);
      pavilion(mount,batch,p,m);
      batch.flush();
    }
    if(overview)return group;
    const {box,rod}=props;
    for(const [side,posts] of [[-1,westPosts],[1,eastPosts]]){
      const s=postLine(side);
      for(const u of posts){
        const y=level(u,s);
        box(m.base,u,y+.026,s,.39,.054,.88);
        box(m.metal,u,y+.35,s,.17,.68,.61);
        box(m.dark,u,y+.698,s-.085,.17,.045,.26);
        box(m.metal,u,y+.47,s+.32,.12,.45,.046,0,-.04*side);
        rod(m.metal,[u-side*.09,y+.50,s+.20],[u-side*.09,y+.41,s+.50],.024);
      }
    }
    for(const side of [-1,1]){
      const u=side*2.67,s=side*.55,y=level(u,s);
      const island=tray(group,"南门细长分车岛",outline(.57,5.9,.27),y-.21,.33,m.base);
      island.position.x=u;island.position.z=s;
      for(let i=0;i<6;i++)box(m.yellow,u,y+.126,s-1.96+i*.36,.46,.020,.17);
      box(m.dark,u,y+.43,s+.62,.26,.66,.29);
      box(m.metal,u,y+.83,s+.31,.185,.36,.179);
      box(m.dark,u,y+.92,s+.214,.118,.107,.022);
      box(m.white,u+side*1.11,y+.52,s+1.43,2.28,.058,.048);
      for(let i=0;i<4;i++)box(m.red,u+side*(.37+.48*i),y+.523,s+1.43,.19,.060,.049);
      const bump=side>0?11.8:-13.6;
      for(let i=0;i<30;i++){
        const a=side*(.33+i*.169);
        box(i%2?m.yellow:m.dark,a,level(a,bump)+.020,bump,.150,.045,.30);
      }
    }
    for(let z=-26;z<=25;z+=1.58){
      if(Math.abs(z)<4.4)continue;
      const y=level(0,z),endY=level(0,z+1.58);
      box(m.fence,0,y+.425,z,.081,.89,.082);
      box(m.yellow,0,y+.888,z,.084,.025,.084);
      for(const h of [.154,.78])rod(m.fence,[0,y+h,z],[0,endY+h,z+1.58],.020);
      for(const back of [false,true]){
        const sign=back?-1:1,a=back?z+1.58:z;
        const segment=[];
        for(let i=0;i<=6;i++){
          const t=i/6;
          segment.push([0,T.MathUtils.lerp(y,endY,back?1-t:t)+.16+.59*Math.sin(t*Math.PI/2),a+sign*t*.74]);
        }
        for(let i=1;i<segment.length;i++)rod(m.fence,segment[i-1],segment[i],.012);
      }
    }
    props.flush();return group;
  }

  window.CampusSouthGate={bearing,lodges,eastPosts,westPosts,postLine,model};
})();
