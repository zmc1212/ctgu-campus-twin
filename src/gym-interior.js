// U points south. V points west, towards the main doors and the creek.
window.CampusGymInterior=(()=>{
  const T=window.THREE;
  const deck=.34,doorHalf=.84;
  function layout(b){
    const hw=b.d*.5,end=b.w*.5,front=end*.91;
    return {hw,end,front,passage:front-3.35,courtWest:front-2.96,courtEast:-end*.838,courtHalf:9.72};
  }
  function floor({front,passage,courtWest,courtEast,courtHalf},u,v,margin=0){
    const side=Math.abs(u);
    if(v>=front-.92 && v<front+.29 && side<doorHalf-margin)return deck;
    if(v>passage-margin && v<front-.85 && side<1.31-margin)return deck;
    if(v>courtEast+margin && v<courtWest-margin && side<courtHalf-margin)return deck;
    return null;
  }
  const material=(name,color,rest={})=>new T.MeshStandardMaterial({name,color,roughness:.77,...rest});
  function texture(width,height,draw){
    const img=document.createElement("canvas");img.width=width;img.height=height;
    draw(img.getContext("2d"),width,height);
    const map=new T.CanvasTexture(img);
    map.encoding=T.sRGBEncoding;map.anisotropy=4;
    return map;
  }
  function timber(){
    const map=texture(512,512,(ctx,w,h)=>{
      for(let row=0;row<32;row++){
        const y=row*16,offset=(row*67)%147;
        for(let j=-1;j<5;j++){
          const stain=(row*67+j*39+63)%18,x=offset+147*j;
          ctx.fillStyle=`hsl(${201+stain*.24},${74+stain*.33}%,${39+stain*.33}%)`;
          ctx.fillRect(x,y,147,16);
          ctx.fillStyle="#1f5f8e32";ctx.fillRect(x,y,1,16);ctx.fillRect(x,y,147,.8);
          for(let k=0;k<8;k++){
            ctx.fillStyle=k%2?"#65b7eb20":"#1d579227";
            ctx.fillRect(x+(k*47+row*3)%93,y+(k*5+row)%15,24+(k*14)%57,.55);
          }
        }
      }
    });
    map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(6.2,7.6);return map;
  }
  function flag(){
    return texture(360,240,ctx=>{
      ctx.fillStyle="#d82825";ctx.fillRect(0,0,360,240);
      ctx.fillStyle="#ffdd46";
      for(const [x,y,r] of [[60,60,36],[120,24,12],[144,48,12],[144,84,12],[120,108,12]]){
        const rotation=r>12?-Math.PI/2:Math.atan2(60-y,60-x);
        ctx.beginPath();
        for(let i=0;i<10;i++){
          const a=rotation+Math.PI*i/5,length=i%2?r*.382:r;
          ctx.lineTo(x+length*Math.cos(a),y+length*Math.sin(a));
        }
        ctx.closePath();ctx.fill();
      }
    });
  }
  function markings(f){
    const white=[],yellow=[];
    function line(all,[u,v],[x,z],w=.031){
      const dx=x-u,dz=z-v,d=Math.hypot(dx,dz),a=-dz/d*w*.5,b=dx/d*w*.5;
      for(const [p,q] of [[u+a,v+b],[x+a,z+b],[x-a,z-b],[u+a,v+b],[x-a,z-b],[u-a,v-b]])
        all.push(p,deck+.014,q);
    }
    function rect(all,l,r,a,b,w){
      const p=[[l,a],[r,a],[r,b],[l,b],[l,a]];
      for(let k=0;k<4;k++)line(all,p[k],p[k+1],w);
    }
    function arc(all,u,v,r,start,end){
      const count=Math.ceil((end-start)*15);
      for(let i=0;i<count;i++){
        const point=t=>[u+r*Math.cos(t),v+r*Math.sin(t)];
        line(all,point(T.MathUtils.lerp(start,end,i/count)),point(T.MathUtils.lerp(start,end,(i+1)/count)));
      }
    }
    rect(white,-5.50,5.50,-10.74,10.74);
    line(white,[-5.50,0],[5.50,0]);
    arc(white,0,0,1.58,0,Math.PI*2);
    rect(yellow,-4.02,4.02,-7.53,7.53,.024);
    for(const side of [-1,1]){
      const arcSide=side>0?Math.PI:0;
      arc(white,0,side*10.74,3.23,arcSide,arcSide+Math.PI);
      rect(yellow,-1.31,1.31,side*7.53,side*4.41,.024);
      for(const u of [-4.44,-3.7,3.7,4.44])line(yellow,[u,side*10.34],[u,side*9.77],.027);
      for(const v of [-6.3,-3.2,3.2,6.3])line(yellow,[side*5.75,v],[side*6.33,v],.029);
    }
    for(const [name,positions,color] of [["主馆白色场线",white,0xf4f4e5],["主馆黄色辅助线",yellow,0xf6d24f]]){
      const shape=new T.BufferGeometry();
      shape.setAttribute("position",new T.Float32BufferAttribute(positions,3));shape.computeVertexNormals();
      f.part(name,shape,material(name,color,{side:T.DoubleSide}));
    }
  }
  function build(f,site){
    const {front,hw,end,passage,courtHalf}=site;
    const wall=material("主馆银白压型墙板",0xc3cbd0),beam=material("主馆白色梁柱",0xe0e1dc);
    const oak=material("看台下蜂蜜色木墙板",0xaa7446),seam=material("木墙板竖缝",0x8f613b);
    const concrete=material("看台灰色踏步",0x969893),edge=material("看台台阶防滑边",0xd2cfc0);
    const rails=material("看台不锈钢扶栏",0xc5c9c4,{metalness:.46,roughness:.34});
    const metal=material("主馆钢屋架",0x687780,{metalness:.36,roughness:.46});
    const metalLight=material("主馆采光带白桁架",0xc1c9c7,{metalness:.23});
    const ceiling=material("入场通道顶板",0xcdcfc9),venueTile=material("入场通道灰色石砖",0xa39d8f);
    const dark=material("主馆深灰窗帘",0x454744),crease=material("窗帘褶线",0x535652);
    const lining=material("屋面内侧灰白吸声板",0xc1c3be,{roughness:.90});
    const sky=material("主馆条形采光天窗",0xc5dce4,{emissive:0xc3dbe1,emissiveIntensity:.43,roughness:.44});
    const skylightEdge=material("天窗分格",0x99a9ae,{roughness:.48});
    const light=new T.MeshBasicMaterial({name:"主馆吊挂灯具",color:0xf5f9ee});
    const sign=material("安全出口灯牌",0x2c9368,{emissive:0x1e7450,emissiveIntensity:.35});
    const glass=material("主馆高窗",0x7895a2,{roughness:.33,metalness:.24});
    const track=material("主馆蓝色木纹运动地坪",0xffffff,{map:timber(),roughness:.46,metalness:.055});
    const surround=material("主馆暗红场边地坪",0x8f3434,{roughness:.55});
    const tones={
      blue:[0x1c75a9,0x2488b7],red:[0x8f3d38,0xa14c42],yellow:[0xe4bb36,0xedc44d],green:[0x409477,0x4fa488],
    };
    const seats=Object.fromEntries(Object.entries(tones).map(([name,colors])=>
      [name,colors.map((color,i)=>material(`主馆${name}座椅 ${i+1}`,color,{roughness:.47}))]));
    function block(m,a,b,y0,y1,c,d){
      f.block(m,(a+b)/2,(y0+y1)/2,(c+d)/2,b-a,y1-y0,d-c);
    }
    function slab(m,a,b,c,d,height){
      block(m,a,b,height-.086,height,c,d);
    }
    function guard(a,b,top=.52){
      const count=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[2]-b[2])/.94));
      for(const y of [.19,top]){
        f.rod(rails,[a[0],a[1]+y,a[2]],[b[0],b[1]+y,b[2]],y===top?.023:.014);
      }
      for(let i=0;i<=count;i++){
        const q=a.map((x,j)=>T.MathUtils.lerp(x,b[j],i/count));f.rod(rails,q,[q[0],q[1]+top,q[2]],.017);
      }
    }
    function seat(level,u,v,heading,color,i){
      const m=seats[color][Math.floor(i/5)%2],across=heading===0;
      f.block(m,u,level+.067,v,.222,.065,.224);
      f.block(m,u+(across?Math.sign(u)*.087:0),level+.171,v+(across?0:Math.sign(v)*.086),
        across?.049:.220,.184,across?.216:.049);
      f.block(metal,u,level+.023,v,.043,.051,.069);
    }

    const wallV=-end*.893,stageWidth=7.7;
    slab(surround,-courtHalf-.29,courtHalf+.29,wallV,passage+.31,deck);
    slab(track,-8.49,8.49,-11.98,passage-1.05,deck+.003);
    slab(venueTile,-1.36,1.36,passage-.36,front-.342,deck+.004);
    markings(f);

    // The lower passage opens between wood-panelled bays below the green end seats.
    for(const side of [-1,1]){
      const [a,b]=side<0?[-1.52,-1.34]:[1.34,1.52];
      block(wall,a,b,deck,2.04,passage+.06,front-.276);
      block(concrete,a-.02,b+.02,deck,deck+.105,passage+.053,front-.276);
      block(beam,a-.14,b+.14,deck,2.31,passage-.055,passage+.24);
    }
    block(ceiling,-1.53,1.53,1.82,1.99,passage-.045,front-.226);
    f.block(light,0,1.817,front-1.77,.59,.016,.116);
    const exitMap=texture(192,58,ctx=>{
      ctx.fillStyle="#357854";ctx.fillRect(0,0,192,58);
      ctx.strokeStyle="#e5f4e6";ctx.lineWidth=2;ctx.strokeRect(4,4,184,50);
      ctx.fillStyle="#e5f4e6";ctx.font="600 34px Microsoft YaHei, sans-serif";ctx.textBaseline="middle";
      ctx.textAlign="center";ctx.fillText("安全出口",96,30);
    });
    const plaque=new T.PlaneGeometry(.35,.106);
    plaque.translate(.91,1.75,passage+.029);
    f.part("入场通道安全出口灯牌",plaque,new T.MeshBasicMaterial({map:exitMap,side:T.DoubleSide}));
    const notice=material("入场门洞旁蓝底指示牌",0x385779);
    f.block(notice,1.338,1.20,passage+.60,.013,.33,.171);
    for(let i=0;i<4;i++)f.block(beam,1.329,1.29-i*.046,passage+.60,.007,.008,.117-i*.009);
    block(beam,-1.59,1.59,1.97,2.27,passage-.065,passage+.23);
    for(const [a,b] of [[-9.91,-1.46],[1.46,9.91]]){
      block(oak,a,b,deck,1.73,passage,passage+.14);
      block(beam,a,b,1.74,2.11,passage-.075,passage+.25);
      for(let u=a+.10;u<b-.04;u+=.115)f.block(seam,u,1.08,passage-.005,.005,1.15,.011);
      for(let r=0;r<4;r++){
        const v=passage+.31+r*.53,h=2.10+r*.23;
        block(concrete,a+.12,b-.12,h-.24,h,v,v+.57);
        for(let u=a+.32,i=0;u<b-.22;u+=.282,i++)seat(h,u,v+.27,1,"green",i+r+3);
      }
      guard([a+.10,2.08,passage+.02],[b-.04,2.08,passage+.02]);
    }
    block(beam,-10.1,10.1,1.77,2.10,wallV-.02,wallV+.33);
    for(let r=0;r<4;r++){
      const v=wallV+2.37-r*.53,h=2.10+r*.22;
      block(concrete,-8.76,8.76,h-.23,h,v-.53,v);
      for(let u=-8.52,i=0;u<8.58;u+=.283,i++)seat(h,u,v-.30,1,"red",i+r);
    }
    block(oak,-9.72,9.72,deck,1.77,wallV+2.16,wallV+2.34);
    guard([-8.86,2.10,wallV+2.39],[8.86,2.10,wallV+2.39]);
    for(let y=2.22;y<8.48;y+=.128)f.block(wall,0,y,wallV+.192,2*hw-3.19,.120,.137);
    for(const u of [-12.75,-7.41,7.41,12.75])f.block(beam,u,5.67,wallV+.27,.26,5.04,.28);
    const scoreboard=material("主馆端墙计分屏",0x263337,{roughness:.44});
    f.block(scoreboard,0,5.47,wallV+.322,4.15,1.57,.132);
    f.block(beam,0,4.62,wallV+.321,4.31,.064,.143);
    f.block(beam,0,6.28,wallV+.321,4.31,.064,.143);
    f.block(oak,0,1.03,wallV+2.365,stageWidth,1.35,.024);

    const bays=[-12.97,-7.21,-2.83,2.83,7.21,12.97];
    for(const side of [-1,1]){
      const wallU=side*9.84;
      for(let k=0;k<bays.length-1;k++){
        const a=bays[k]+.45,b=bays[k+1]-.45;
        f.block(oak,wallU,1.11,(a+b)/2,.18,1.46,b-a);
        f.block(dark,wallU-side*.097,1.57,(a+b)/2,.024,.072,b-a-.19);
        for(let v=a+.09;v<b-.055;v+=.12)f.block(seam,wallU-side*.10,.935,v,.010,1.12,.007);
        for(let i=0;i<8;i++){
          const u=side*(9.89+i*.52),y=2.00+i*.217;
          f.block(concrete,u,y-.123,(a+b)/2,.539,.246,b-a);
          f.block(edge,u-side*.265,y-.004,(a+b)/2,.030,.026,b-a);
          for(let v=a+.13,j=0;v<b-.09;v+=.291,j++)
            seat(y,u+side*.031,v,0,i>=5?"red":k===2?"yellow":"blue",j+i+(side>0?1:0));
        }
        guard([side*9.63,1.98,a],[side*9.63,1.98,b]);
      }
      f.block(beam,wallU,1.85,0,.38,.27,26.04);
      for(const v of bays.slice(1,-1)){
        for(let i=0;i<16;i++){
          const u=side*(9.77+i*.259),y=1.98+i*.1085;
          f.block(concrete,u,y-.079,v,.278,.171,.90);
          f.block(edge,u-side*.137,y+.002,v,.026,.023,.87);
        }
        guard([side*9.61,1.98,v-.47],[side*13.70,3.62,v-.47]);
        guard([side*9.61,1.98,v+.47],[side*13.70,3.62,v+.47]);
        f.block(sign,side*9.709,1.56,v,.028,.076,.28);
        f.block(dark,side*10.0,1.001,v,.04,1.29,.79);
      }
      const sidewall=side*(hw-1.57);
      for(let j=0;j<37;j++){
        const y=4.04+j*.112;
        f.block(wall,sidewall,y,0,.19+(j%3)*.03,.106,2*end-3.15);
      }
      for(let i=0;i<6;i++){
        const v=-12.5+i*4.94;
        f.block(beam,sidewall-side*.15,5.99,v,.42,5.22,.36);
        if(i===5)continue;
        f.block(glass,sidewall-side*.13,4.99,v+2.47,.053,1.69,4.39);
        for(let k=0;k<22;k++){
          const h=.013+.004*Math.sin(k*2.21),z=v+.36+k*.20;
          f.block(k%3===0?crease:dark,sidewall-side*.20,4.96,z,.066+h,1.49,.195);
        }
      }
    }
    const flagPlane=new T.PlaneGeometry(1.81,1.207);
    flagPlane.rotateY(Math.PI/2);flagPlane.translate(-7.96,6.55,.30);
    f.part("主馆悬挂国旗",flagPlane,material("主馆国旗",0xffffff,{map:flag(),side:T.DoubleSide}));

    // Open trusses flank the brighter roof strip. The rows of light fittings follow the chords.
    const panel=[[1.82,8.933],[3.1,8.905],[15.50,8.765],[15.50,8.698],[3.1,8.842],[1.82,8.868]];
    for(const side of [-1,1]){
      f.profile(lining,panel.map(([u,y])=>[side*u,y]),wallV+.18,2*end-4.01);
      for(let a=2.32;a<15.47;a+=.53){
        const y=T.MathUtils.lerp(8.864,8.698,(a-1.82)/13.68);
        f.block(metalLight,side*a,y,-.15,.022,.032,2*end-4.10);
      }
    }
    const lower=u=>7.49+.69*(1-Math.abs(u)/15);
    const upper=u=>8.34+.64*(1-Math.abs(u)/15);
    for(let i=0;i<=9;i++){
      const v=-13.7+i*3.06;
      for(let j=0;j<16;j++){
        const a=-15+j*1.875,b=a+1.875,metalMat=Math.abs((a+b)*.5)<2.95?metalLight:metal;
        f.rod(metalMat,[a,lower(a),v],[b,lower(b),v],.041);
        f.rod(metalMat,[a,upper(a),v],[b,upper(b),v],.036);
        f.rod(metalMat,[a,lower(a),v],[b,upper(b),v],.022);
        f.rod(metalMat,[a,lower(a),v],[a,upper(a),v],.019);
      }
      for(const u of [-10.8,-7.29,-3.88,3.88,7.29,10.8]){
        f.block(beam,u,lower(u)-.09,v,.23,.105,.18);f.block(light,u,lower(u)-.149,v,.18,.015,.134);
      }
    }
    for(let i=0;i<=25;i++){
      const u=-14.75+i*1.18;
      f.rod(metal,[u,upper(u)-.073,-14.62],[u,upper(u)-.073,14.51],.025);
    }
    for(let i=0;i<22;i++){
      const v=-14.50+i*1.33;
      f.block(sky,0,8.91,v,3.72,.050,1.278);
      f.block(skylightEdge,0,8.867,v+.64,3.74,.055,.046);
    }
    for(const u of [-1.87,-.63,.63,1.87])f.block(skylightEdge,u,8.872,-.48,.047,.052,29.2);
  }
  return {layout,floor,build,deck,doorHalf};
})();
