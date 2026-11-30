(() => {
  const T=window.THREE,{lerp,smoothstep}=T.MathUtils;

  function create({path,city,beside,makeCorridor,strip,mesh,stop,levelAt,mainRoadAt,mainWalkAt}) {
    const end=path.length,gate=path.row(end-16.4),northEnd=end-7.8;
    const width=p=>lerp(3.11,3.93,smoothstep(p.s,end-31,end-22));
    const outer=p=>width(p)+1.62;
    const cityWidth=6.30,plantEdge=7.49,cityInner=7.61,cityOuter=9.66;
    const cityMiddle=(cityInner+cityOuter)*.5;
    const last=path.samples.at(-1),mouth=city.nearest(last.x,last.z).s;
    const southEdge=city.row(mouth+9.25),southEnd=path.row(end-12.55);
    const turnStart=path.row(southEnd.s-.62),turnEnd=city.row(mouth+10.35);
    const corner=makeCorridor([
      beside(turnStart,width(turnStart)+.87),beside(southEnd,width(southEnd)+.87),
      [-229.90,381.48],[-230.82,381.79],beside(city.row(mouth+7.30),cityMiddle+.06),
      beside(southEdge,cityMiddle),beside(turnEnd,cityMiddle),
    ],(x,z,t)=>{
      const street=city.nearest(x,z).y,campus=path.nearest(x,z)?.y??street;
      return lerp(campus+.091,street+.083,smoothstep(t,.10,.91));
    },.26);
    const cornerWidth=p=>lerp(.75,(cityOuter-cityInner)*.5,smoothstep(p.s,.8,corner.length-.75));
    const pavement=(p,x,z)=>levelAt(p,x,z)+.091;
    const roadbed=(p,x,z)=>levelAt(p,x,z)+.013;
    const cityPaving=p=>p.y+.083;
    const onCorner=(p,margin)=>p && Math.abs(p.d)<=cornerWidth(p)-margin;
    const onCityFoot=(p,margin)=>p && p.s>=southEdge.s && p.s<city.length-margin &&
      p.d>=cityInner+margin && p.d<=cityOuter-margin;
    const avenueMouth=(x,z)=>{
      const p=city.nearest(x,z);
      return p && Math.abs(p.d)<cityWidth ? p : null;
    };
    const point=(s,d)=>[gate.x+s*gate.tx+d*gate.tz,gate.z+s*gate.tz-d*gate.tx];
    const yaw=Math.atan2(gate.tx,gate.tz);
    function carriageway(p,x,z) {
      return Math.min(roadbed(p,x,z),(mainRoadAt(x,z)??Infinity)-.018,(avenueMouth(x,z)?.y??Infinity)-.024);
    }
    function height(p,x,z){
      const turn=corner.nearest(x,z),street=city.nearest(x,z);
      if(onCorner(turn,0))return turn.y+.011;
      if(onCityFoot(street,0))return cityPaving(street);
      if(p && Math.abs(p.d)<=outer(p)){
        if(Math.abs(p.d)<width(p))return carriageway(p,x,z);
        if(p.s<=(p.d>0?southEnd.s:northEnd)+.03)return pavement(p,x,z);
      }
      return street && Math.abs(street.d)<=cityWidth?street.y+.002:null;
    }
    function canWalk(p,x,z){
      return onCorner(corner.nearest(x,z),.105) || onCityFoot(city.nearest(x,z),.10) ||
        (!!p && p.s<=(p.d>0?southEnd.s:northEnd)+.015 &&
          Math.abs(p.d)>width(p)+.10 && Math.abs(p.d)<outer(p)-.10);
    }
    function region(p,x,z){
      if(onCityFoot(city.nearest(x,z),.10))return "west-second-gate-outside";
      if(onCorner(corner.nearest(x,z),.105))return "west-second-gate";
      if(!p || !canWalk(p,x,z))return null;
      return p.s>end-27?"west-second-gate":"qiuxue-road";
    }
    const exterior=stop(city,mouth+17.0,cityMiddle,-26.8,10.8,"新大学路 · 西二门外步道",
      "沿黑色人行道走，北面转角接回求学路");
    const stops={
      "qiuxue-road":stop(path,18,4.02,18,3.75,"求学路 · 南侧人行道","沿南侧人行道下坡，前方是西二门"),
      "west-second-gate":stop(path,end-10.5,4.76,-12.8,-1.60,"三峡大学 · 西二门","转身沿灰砖路过南侧转角，可到新大学路"),
      "west-second-gate-outside":exterior,
    };

    function drawMarkings(group,name,quads,material){
      const pos=[],uv=[];
      for(const vertices of quads)for(const i of [0,1,2,0,2,3]){
        const [x,y,z]=vertices[i];pos.push(x,y,z);uv.push(x/2.55,z/2.55);
      }
      mesh(group,name,pos,uv,material);
    }

    function build(parent,{road,pavers,curb,white,grass},groundAt){
      const group=new T.Group();group.name="求学路与西二门";parent.add(group);
      const branchRoad=road.clone();branchRoad.name="求学路灰沥青";branchRoad.color.setHex(0x9b9b97);
      const blackWalk=road.clone();blackWalk.name="西二门外低反光黑色铺面";blackWalk.color.setHex(0x656d69);
      cityStreet(group,{road,curb,white,grass,blackWalk},groundAt);
      strip(group,"求学路沥青面",path.samples,p=>-width(p),width,(p,d,i,x,z)=>carriageway(p,x,z),branchRoad);
      const edge=(p,d,i,x,z)=>Math.min(pavement(p,x,z),(mainWalkAt(x,z)??Infinity)-.024);
      for(const side of [-1,1]){
        const inner=p=>side*width(p),lip=p=>side*(width(p)+.12),outside=p=>side*outer(p);
        const branchRows=path.samples.filter(p=>p.s<=(side>0?southEnd.s:northEnd)+.03);
        strip(group,"求学路人行道",branchRows,lip,outside,edge,pavers);
        strip(group,"求学路路缘压顶",branchRows,inner,lip,edge,curb);
        strip(group,"求学路路缘立面",branchRows,inner,inner,(p,d,i,x,z)=>i?edge(p,d,i,x,z):carriageway(p,x,z)-.047,curb);
      }
      const change=corner.row(corner.length*.49).s;
      const cornerFloor=p=>p.y+.011;
      strip(group,"西二门南转角人行道",corner.samples.filter(p=>p.s<=change),p=>-cornerWidth(p),cornerWidth,cornerFloor,pavers);
      strip(group,"西二门南转角人行道",corner.samples.filter(p=>p.s>=change),p=>-cornerWidth(p),cornerWidth,cornerFloor,blackWalk);
      for(const side of [-1,1]){
        const edge=p=>side*cornerWidth(p);
        strip(group,"西二门转角浅色路缘",corner.samples,edge,p=>edge(p)+side*.073,p=>cornerFloor(p)+.005,curb);
        strip(group,"西二门转角路缘立面",corner.samples,edge,edge,(p,d,i)=>cornerFloor(p)-(i?0:.102),curb);
      }
      const positive=p=>width(p)-1.43;
      const gateRows=path.samples.filter(p=>p.s>=end-33 && p.s<=end-5.1);
      strip(group,"西二门自行车道实线",gateRows,p=>positive(p)-.038,p=>positive(p)+.038,
        (p,d,i,x,z)=>carriageway(p,x,z)+.022,white);

      const bike=[];
      function stroke(s,d,a,b,w){
        const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),u=-dz*w/length,v=dx*w/length;
        bike.push([
          point(s+a[0]+u,d+a[1]+v),point(s+b[0]+u,d+b[1]+v),
          point(s+b[0]-u,d+b[1]-v),point(s+a[0]-u,d+a[1]-v),
        ].map(([x,z])=>[x,carriageway(path.nearest(x,z),x,z)+.025,z]));
      }
      for(const s of [-7.0,3.9]){
        const d=3.19;
        for(const center of [-.34,.34])for(let i=0;i<16;i++){
          const ring=i=>[center+.184*Math.cos(i*Math.PI/8),-.13+.184*Math.sin(i*Math.PI/8)];
          stroke(s,d,ring(i),ring(i+1),.021);
        }
        for(const [a,b] of [[[-.34,-.13],[-.16,.14]],[[-.16,.14],[.035,-.13]],
          [[.035,-.13],[-.34,-.13]],[[.035,-.13],[.23,.18]],[[-.16,.14],[.23,.18]],
          [[.23,.18],[.34,-.13]],[[.23,.18],[.17,.25]],[[.17,.25],[.30,.27]],
          [[-.25,.23],[-.115,.23]],[[-.16,.14],[-.18,.23]]])stroke(s,d,a,b,.021);
      }
      drawMarkings(group,"西二门白色自行车图案",bike,white);
      fixtures(group);
      trainingFacade(group);
    }

    function cityStreet(parent,{road,curb,white,grass,blackWalk},groundAt){
      const group=new T.Group();group.name="新大学路 · 西二门外街景";parent.add(group);
      const asphalt=road.clone();asphalt.name="新大学路车行沥青";asphalt.color.setHex(0x808586);
      const verge=new T.MeshStandardMaterial({name:"新大学路窄绿带草面",color:0x828b52,
        map:grass.map,roughness:.96,side:T.DoubleSide});
      const rows=city.samples;
      const before=rows.filter(p=>p.s<mouth-7.0),after=rows.filter(p=>p.s>mouth+7.3);
      const northFoot=rows.filter(p=>p.s<mouth-6.8),southFoot=rows.filter(p=>p.s>=southEdge.s);
      strip(group,"新大学路双向六车道沥青面",rows,()=>-cityWidth,()=>cityWidth,p=>p.y+.002,asphalt);
      for(const band of [before,after]){
        strip(group,"新大学路中央绿带",band,()=>-.46,()=>.46,p=>p.y+.078,verge);
        for(const side of [-1,1]){
          strip(group,"新大学路中央浅色路缘",band,()=>side*.46,()=>side*.557,p=>p.y+.096,curb);
          strip(group,"新大学路中央侧石立面",band,()=>side*.557,()=>side*.557,(p,d,i)=>p.y+(i?.095:.002),curb);
        }
      }
      for(const side of [-1,1]){
        for(const band of [northFoot,southFoot]){
          strip(group,"新大学路路侧窄绿带",band,()=>side*(cityWidth+.11),()=>side*plantEdge,p=>p.y+.076,verge);
          strip(group,"新大学路黑色人行道",band,()=>side*cityInner,()=>side*cityOuter,cityPaving,blackWalk);
          for(const edge of [cityWidth,plantEdge,cityOuter]){
            const d=()=>side*edge;
            strip(group,"新大学路浅色侧石",band,d,()=>side*(edge+.10),p=>p.y+.089,curb);
            strip(group,"新大学路侧石立面",band,d,d,(p,d,i)=>p.y+(i?.089:.002),curb);
          }
          strip(group,"新大学路白色实线",band,()=>side*(cityWidth-.15),()=>side*(cityWidth-.205),p=>p.y+.019,white);
        }
      }
      const quad=(s0,s1,d0,d1)=>{
        const a=city.row(s0),b=city.row(s1);
        return [[a,d0],[a,d1],[b,d1],[b,d0]].map(([p,d])=>{
          const [x,z]=beside(p,d);return [x,p.y+.023,z];
        });
      };
      const dashes=[],crossings=[];
      for(let s=2.2;s<city.length-2.5;s+=3.5){
        if(Math.abs(s-mouth)<10)continue;
        for(const d of [-4.38,-2.46,2.46,4.38])dashes.push(quad(s,s+1.64,d-.030,d+.030));
      }
      for(const crossing of [mouth-5.05,mouth+5.20]){
        for(let d=-5.98;d<6.0;d+=.418)crossings.push(quad(crossing-.71,crossing+.72,d,d+.246));
        for(const side of [-1,1]){
          const start=crossing+side*(crossing>mouth?1.5:-1.6);
          crossings.push(quad(start,start+.13,side*.48,side*6.11));
        }
      }
      drawMarkings(group,"新大学路车道分线",dashes,white);
      drawMarkings(group,"新大学路交叉口斑马线",crossings,white);

      const batch=window.CampusYifuBuilding.batch(group),{box,rod,put}=batch;
      const mat=(name,color)=>new T.MeshStandardMaterial({name,color,roughness:.85});
      const pole=mat("新大学路弯臂灯杆",0xa3aeab),lens=mat("新大学路灰白灯壳",0xc2c6be);
      const trunk=mat("新大学路苗木细干",0x595343),stakes=mat("新大学路苗木支撑",0x817c62);
      const leaves=mat("新大学路苗木零星枝叶",0x697f45);
      const inlet=mat("新大学路侧沟篦子",0x545a53),earth=mat("新大学路树池土面",0x716e53);
      const clump=new T.IcosahedronGeometry(1,1);
      const at=(p,d,y)=>{
        const [x,z]=beside(p,d);return [x,p.y+y,z];
      };
      for(const side of [-1,1]){
        for(let s=mouth+10.8;s<city.length-6;s+=18.7){
          const p=city.row(s+(side<0?4.6:0)),d=side*6.97;
          const stem=at(p,d,4.41),bend=at(p,d-side*.38,5.04),tip=at(p,d-side*1.15,5.20);
          rod(pole,at(p,d,.04),stem,.055);
          rod(pole,stem,bend,.039);
          rod(pole,bend,tip,.027);
          box(lens,...tip,.47,.067,.14,Math.atan2(p.tx,p.tz));
          const grate=at(city.row(s+3.4),side*6.20,.025);
          box(inlet,...grate,.23,.036,.48,Math.atan2(p.tx,p.tz));
        }
        for(let s=mouth+13.8,i=0;s<city.length-5;s+=5.7,i++){
          const p=city.row(s+(side<0?2.1:0)),d=side*6.98;
          const h=1.64+.26*Math.sin(i*2.26),angle=Math.atan2(p.tx,p.tz);
          const [x,y,z]=at(p,d,.089);
          box(earth,x,y,z,.51,.025,.67,angle);
          rod(trunk,[x,y,z],[x+.046,y+h,z-.032],.025);
          for(const [station,offset] of [[-.25,0],[.13,-.25],[.13,.25]]){
            const q=city.row(p.s+station);
            rod(stakes,at(q,d+offset,.102),at(p,d+offset*.20,h*.55),.014);
          }
          for(let j=0;j<5;j++){
            const a=i*1.8+j*2.4,r=.32-j*.032,lo=y+h*(.53+j*.095);
            const tip=[x+r*Math.cos(a),lo+.30,z+r*Math.sin(a)];
            const fork=[lerp(x,tip[0],.57),lo+.18,lerp(z,tip[2],.57)];
            rod(trunk,[x,lo,z],tip,.009);
            rod(trunk,fork,[tip[0]-.08*Math.sin(a),tip[1]+.13,tip[2]+.08*Math.cos(a)],.005);
            if((i+j)%4===0)put(clump,leaves,tip,[.079,.045,.09],[0,a,.23]);
          }
        }
      }
      const opposite=city.row(mouth-8.1),[px,pz]=beside(opposite,-17.8);
      const buildingBase=groundAt(px,pz),wall=mat("新大学路西侧浅色楼体",0xc5c5bc);
      const trim=mat("新大学路西侧楼顶压檐",0xafb3aa),windows=mat("新大学路西侧楼体深色窗",0x616f71);
      const ownAngle=Math.atan2(opposite.tx,opposite.tz);
      const oppositeBlock=(m,u,v,h,w,d,depth)=>{
        const [a,b]=beside(opposite,-17.8+u);
        box(m,a+v*opposite.tx,buildingBase+h,b+v*opposite.tz,w,d,depth,ownAngle);
      };
      oppositeBlock(wall,0,0,1.94,14.3,4.54,20.6);
      oppositeBlock(trim,0,0,4.24,14.57,.24,20.84);
      oppositeBlock(wall,-3.05,-4.05,4.58,3.58,.70,5.26);
      for(const level of [1.19,2.34,3.45]){
        for(let v=-8.6;v<=8.9;v+=1.11)oppositeBlock(windows,7.166,v,level,.054,.38,.57);
        for(let u=-6.0;u<6.2;u+=1.37)oppositeBlock(windows,u,10.31,level,.52,.38,.034);
      }
      batch.flush();
    }

    function fixtures(group){
      const batch=window.CampusYifuBuilding.batch(group),{box,put,rod}=batch;
      const mat=(name,color,roughness=.82)=>new T.MeshStandardMaterial({name,color,roughness});
      const top=mat("西二门分隔岛黄顶",0xcda846),stripe=mat("西二门分隔岛黑边",0x353633);
      const gray=mat("西二门浅灰设备柱",0xa6a7a9),cap=mat("西二门机箱盖板",0x888d8b);
      const arm=mat("西二门道闸黄面",0xd3b44c),bars=mat("西二门道闸暗斜纹",0x41413e);
      const orange=mat("西二门锥筒橙面",0xcd513f),reflector=mat("西二门锥筒反光带",0xf0e6d7);
      const steel=mat("西二门深灰横杆",0x5d605e),rail=mat("西二门沿坡灰栏杆",0x767a74);
      const wall=mat("西二门浅色挡墙",0xaaa59b),coping=mat("西二门挡墙压顶",0xc1bdb1);
      const coneShape=new T.CylinderGeometry(.19,1,1,18);
      const neck=new T.CylinderGeometry(.051,.068,.071,18);
      const floor=(s,d)=>{
        const [x,z]=point(s,d);return roadbed(path.nearest(x,z),x,z);
      };
      const set=(m,s,d,h,w,height,depth)=>{
        const [x,z]=point(s,d);box(m,x,floor(s,d)+h,z,w,height,depth,yaw);
      };
      const islandFaces=[{pos:[],uv:[]},{pos:[],uv:[]}];
      const rim=(s,d,h)=>{
        const [x,z]=point(s,d);return [x,floor(s,d)+h,z];
      };
      function face(color,a,b,c,d){
        const {pos,uv}=islandFaces[color];
        for(const [x,y,z] of [a,b,c,a,c,d]){
          pos.push(x,y,z);uv.push(x/2.55,z/2.55);
        }
      }
      for(const [s,d,length] of [[-.31,-2.11,5.72],[.02,-.02,6.15],[.44,2.02,5.80]]){
        const pieces=Math.ceil(length/.24),step=length/pieces,left=d-.235,right=d+.235;
        const start=s-length/2,finish=s+length/2,raised=.103;
        for(let i=0;i<pieces;i++){
          const a=start+i*step,b=a+step;
          face(0,rim(a,left,raised),rim(b,left,raised),rim(b,right,raised),rim(a,right,raised));
          for(const edge of [left,right])
            face(i%2,rim(a,edge,-.018),rim(b,edge,-.018),rim(b,edge,raised),rim(a,edge,raised));
        }
        for(const end of [start,finish])for(let i=0;i<3;i++){
          const a=lerp(left,right,i/3),b=lerp(left,right,(i+1)/3);
          face(i%2,rim(end,a,-.018),rim(end,b,-.018),rim(end,b,raised),rim(end,a,raised));
        }
        set(gray,s-1.08,d,.526,.325,.844,.39);
        set(cap,s-1.08,d,.961,.330,.025,.40);
        set(gray,s+1.82,d,.47,.19,.68,.21);
        const [x,z]=point(s-1.01,d-.81),h=floor(s-1.01,d)+.81;
        box(arm,x,h,z,1.59,.056,.054,yaw);
        for(let i=0;i<14;i++){
          const [bx,bz]=point(s-1.01,d-.105-(i+.5)*.105);
          box(bars,bx,h,bz,.043,.059,.056,yaw,.28);
        }
        const [cx,cz]=point(s+2.38,d),y=floor(s+2.38,d)+raised;
        box(stripe,cx,y+.023,cz,.28,.045,.28,yaw);
        put(coneShape,orange,[cx,y+.244,cz],[.111,.406,.111]);
        put(neck,reflector,[cx,y+.31,cz],[1,1,1]);
      }
      for(const [i,material] of [top,stripe].entries()){
        const {pos,uv}=islandFaces[i];material.side=T.DoubleSide;
        mesh(group,material.name,pos,uv,material).castShadow=true;
      }
      set(gray,-1.43,2.31,.50,.26,.95,.39);
      set(cap,-1.43,2.31,.98,.268,.024,.40);
      const [x,z]=point(.94,-5.63),y=floor(.94,-3.90);
      rod(steel,[x,y-.15,z],[x,y+4.51,z],.082);
      const [tx,tz]=point(.94,-.82);
      rod(steel,[x,y+4.49,z],[tx,y+4.49,tz],.047);
      for(const d of [-4.38,-2.59,-1.02]){
        const [lx,lz]=point(.94,d);
        box(steel,lx,y+4.59,lz,.145,.122,.28,yaw);
      }
      for(let s=.20;s>=-10.6;s-=.66){
        set(wall,s,-5.46,-.34,.63,.92,.67);
        set(coping,s,-5.46,.145,.68,.095,.69);
        set(rail,s,-5.52,.52,.031,.035,.68);
        if(Math.round((.20-s)/.66)%2===0)set(rail,s,-5.52,.34,.043,.40,.049);
      }
      for(const s of [end-49,end-63,22.0]){
        const p=path.row(s),d=outer(p)+.27;
        const [x,z]=beside(p,d),[lx,lz]=beside(p,d-.96);
        rod(rail,[x,p.y-.27,z],[x,p.y+3.89,z],.044);
        rod(rail,[x,p.y+3.89,z],[lx,p.y+4.24,lz],.027);
        box(steel,lx,p.y+4.24,lz,.27,.07,.12);
      }
      batch.flush();
    }

    function trainingFacade(group){
      const building=new T.Group();building.name="工程训练中心 · 求学路立面";group.add(building);
      const {box,flush}=window.CampusYifuBuilding.batch(building);
      const mat=(name,color,roughness=.82)=>new T.MeshStandardMaterial({name,color,roughness});
      const buff=mat("工程训练中心米色墙",0xc2b8a5),shade=mat("工程训练中心窗楣",0xd0c6b3);
      const base=mat("工程训练中心浅色窗套",0xb5ac9c),glass=mat("工程训练中心深灰窗玻璃",0x637178,.35);
      const rail=mat("工程训练中心细横栏",0x868880),sill=mat("工程训练中心阴影窗台",0x97988e);
      const plinth=mat("工程训练中心护墙基座",0xa29888);
      const rotation=yaw+Math.PI/2,c=Math.cos(rotation),s=Math.sin(rotation);
      function block(station,offset,level){
        const [x,z]=point(station,offset);
        return (m,u,h,v,w,h2,d)=>box(m,x+u*c+v*s,level+h,z-u*s+v*c,w,h2,d,rotation);
      }
      const set=block(-23.1,-12.34,gate.y+.19),w=33.2,d=11.9,h=9.28,face=d/2;
      set(buff,0,h/2-.31,0,w,h+.62,d);
      set(shade,0,h+.08,0,w+.14,.19,d+.16);
      set(plinth,0,-.27,face-.018,w,.57,.16);
      for(let level=0;level<5;level++){
        const y=.84+level*1.73;
        set(shade,0,y+.673,face+.112,w,.23,.51);
        set(base,0,y-.616,face+.076,w,.13,.29);
        for(let i=0;i<17;i++){
          const u=-w/2+1.87+i*1.83,high=level===4 && i>1;
          const pane=high?.61:1.31;
          set(sill,u,y,face+.022,pane+.13,1.205,.039);
          set(glass,u,y+.016,face+.047,pane,1.136,.027);
          set(base,u-.16,y+.015,face+.068,.045,1.14,.027);
          set(base,u,y-.218,face+.068,pane,.040,.027);
          if(!high){
            set(shade,u-.78,y+.003,face+.17,.15,1.32,.36);
            set(sill,u,y-.42,face+.14,pane+.07,.076,.215);
            for(let r=0;r<4;r++)set(rail,u,y-.387+.067*r,face+.235,pane+.12,.024,.034);
          }
        }
        for(const v of [2.66,4.67]){
          set(base,-w/2-.013,y,v,.061,1.27,1.43);
          set(glass,-w/2-.062,y,v,.044,1.107,1.31);
          for(const t of [-.405,.045,.476])set(base,-w/2-.083,y,v+t,.025,1.12,.038);
          set(base,-w/2-.083,y-.25,v,.025,.031,1.32);
        }
        set(base,-w/2-.015,y-.79,0,.030,.018,d+.05);
      }
      const annex=block(.13,-12.63,gate.y-1.44);
      annex(buff,0,1.55,0,13.5,3.74,9.47);
      annex(shade,0,3.47,0,13.7,.21,9.60);
      for(let i=0;i<8;i++)for(const y of [.52,1.70,2.63]){
        const u=-5.87+i*1.68;
        annex(glass,u,y,4.756,1.42,.72,.052);
        annex(base,u+.18,y,4.790,.036,.73,.034);
      }
      flush();
    }

    return {path,city,corner,cornerWidth,cityOuter,width,outer,height,canWalk,region,stops,build};
  }

  window.CampusWestSecondGate={create};
})();
