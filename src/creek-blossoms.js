(() => {
  const T=window.THREE;
  function stops(land){
    const z=36.0,quay=window.CampusEastQuay.stops["willow-quay"];
    return {
      "qiusuo-blossom":{x:land.westVerge(z),z,look:[-86.0,.88,0],place:"求索溪 · 春日桃花",
        hint:"顺溪看近岸桃枝、水中倒影和远处的溪桥",section:"qiusuo-blossom"},
      "qiusuo-blossom-path":{...quay,place:"求索溪 · 桃花岸道",section:"qiusuo-blossom",
        hint:"沿石岸走到桃树下，隔溪回望拱桥和求索广场"},
    };
  }
  function region(x,z){
    if(z< -7 || z>96 || x< -103 || x> -64)return null;
    return x< -87?"qiusuo-blossom":"qiusuo-blossom-path";
  }
  function spray(colors,random){
    const c=document.createElement("canvas");c.width=c.height=384;
    const pen=c.getContext("2d");pen.lineCap="round";
    function stroke(x,y,a,b,width){
      pen.strokeStyle="#695749";pen.lineWidth=width;pen.beginPath();pen.moveTo(x,y);pen.lineTo(a,b);pen.stroke();
    }
    function blossom(x,y,r){
      const angle=random()*6.28,paint=colors[Math.floor(random()*colors.length)];
      pen.fillStyle=paint;
      for(let i=0;i<5;i++){
        const a=angle+i*Math.PI*.4;
        pen.beginPath();pen.ellipse(x+Math.cos(a)*r*.59,y+Math.sin(a)*r*.59,r*.70,r*.49,a,0,Math.PI*2);pen.fill();
      }
      pen.fillStyle="#a24760";pen.beginPath();pen.arc(x,y,r*.32,0,Math.PI*2);pen.fill();
      pen.fillStyle="#e1b486";pen.fillRect(x-.48,y-.48,.96,.96);
    }
    for(let k=-3;k<=3;k++){
      const tipX=194+k*49,tipY=43+Math.abs(k)*20+random()*25,baseX=192+k*3;
      stroke(baseX,347,tipX,tipY,2.38-Math.abs(k)*.19);
      for(let j=2;j<18;j++){
        const t=j/18,x=T.MathUtils.lerp(baseX,tipX,t),y=T.MathUtils.lerp(347,tipY,t);
        const side=j%2?-1:1,reach=side*(8+25*random())*(.50+.5*Math.sin(t*Math.PI));
        stroke(x,y,x+reach,y-14-4*random(),.83);
        for(let f=0;f<4;f++)blossom(x+reach*(f+.4)/4+(random()-.5)*9,y-6-f*3.1+(random()-.5)*10,2.35+random()*3.35);
      }
    }
    const map=new T.CanvasTexture(c);map.encoding=T.sRGBEncoding;map.anisotropy=4;return map;
  }
  function build(scene,env,materials){
    const {channel,halfWater,quayOffset,groundAt,makeRandom}=env,random=makeRandom(19281);
    const group=new T.Group();group.name="求索溪春季桃花";group.visible=false;scene.add(group);
    const batch=window.CampusYifuBuilding.batch(group);
    const bark=materials.bark.clone();
    bark.color.setHex(0xf5ded0);
    const palettes=[['#ffd5d6','#f2afbc','#ffe9e0','#ef9bad'],['#f181a9','#d74380','#e768a0','#fb9fbe'],
      ['#e65b91','#c92563','#ed80a4','#f7a3b6']];
    const mats=palettes.map(colors=>new T.MeshStandardMaterial({color:0xf5eee9,map:spray(colors,random),
      alphaTest:.45,side:T.DoubleSide,roughness:.95}));
    const card=new T.PlaneGeometry(1,1);
    const eastBank=[[-15.5,0],[8.65,1],[12.75,0],[18.2,2],[22.8,1],[27.2,2],[31.4,0],[35.35,2],[40.0,1],
      [44.2,0],[48.6,2],[52.7,1],[57.6,0],[62.2,2],[66.8,1],[70.25,0],[75.4,2],[81.4,1],[86.6,0],[91.1,2]];
    const westBank=[[13.9,1],[19.5,2],[24.3,0],[28.6,2],[33.5,1],[40.4,0]];
    const planters=[...eastBank.map(entry=>[...entry,1]),...westBank.map(entry=>[...entry,-1])];
    for(const [i,[z,color,side]] of planters.entries()){
      const nearBank=side<0;
      const inset=(nearBank?3.90:quayOffset(z)+2.8)+.29*Math.sin(z*.73);
      const x=channel(z)+side*(halfWater(z)+inset),lean=-side*(nearBank?1.81:.59);
      const base=groundAt(x,z),h=(nearBank?1.55:2.05)+1.14*random(),r=1.31+.63*random(),offsetZ=(random()-.5)*.79;
      const crotch=[x+lean*.19,base+h*.41,z+offsetZ*.23];
      const knee=[x+lean*.07,base+h*.24,z-offsetZ*.06];
      const thickness=(nearBank?.059:.080)+.010*(i%3);
      batch.rod(bark,[x,base-.045,z],knee,thickness);
      batch.rod(bark,knee,crotch,thickness*.85);
      for(let j=0;j<5;j++){
        const a=j*2.39+random()*.77,dx=Math.cos(a),dz=Math.sin(a),reach=.64+.21*random();
        const mid=[x+lean*.68+dx*r*.39,base+h*(.50+.13*random()),z+offsetZ+dz*r*.35];
        const tip=[x+lean+dx*r*reach,base+h*(.72+.24*random()),z+offsetZ+dz*r*reach];
        batch.rod(bark,crotch,mid,thickness*.42);batch.rod(bark,mid,tip,thickness*.20);
        for(let k=0;k<6;k++){
          const f=(k+.66)/6,spread=(.21+.42*random())*r;
          const angle=a+(k%2===0?-.83:.78)+random()*.24;
          const start=mid.map((v,n)=>T.MathUtils.lerp(v,tip[n],f));
          const end=[start[0]+Math.cos(angle)*spread,start[1]+.14+.26*random(),start[2]+Math.sin(angle)*spread];
          batch.rod(bark,start,end,.008);
          for(let l=0;l<2;l++){
            const size=nearBank?.57+.43*random():.66+.59*random();
            batch.put(card,mats[color],[end[0],end[1]+size*.25,end[2]],[size,size*.94,size],
              [-.24+random()*.64,angle+l*Math.PI*.52,.37*Math.sin(k+j)+(nearBank?-.24:0)]);
          }
        }
      }
    }
    batch.flush();
    // The crossed twig cards remain visible in the real-time reflection. Thin cards have no opaque cast shadow.
    for(const child of group.children)if(mats.includes(child.material))child.castShadow=false;
    return group;
  }
  window.CampusCreekBlossoms={stops,region,build};
})();
