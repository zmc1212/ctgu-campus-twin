(() => {
  const T=window.THREE;
  // In both halls U runs south and the front, +V, faces University Road across the stream.
  function build(builder,materials,place,{walkableGym=false}={}) {
    const {plaster,sandstone,aluminum,frame,glass,coolGlass,reveal,spandrel}=materials;
    const maps=window.CampusNorthGate.surfaceMaps();
    const metal=(color,roughness=.55,metalness=.29)=>new T.MeshStandardMaterial({color,roughness,metalness});
    const blue=metal(0xc7d3d6,.49,.32),terracotta=metal(0xaa6042,.77,.13);
    blue.map=maps.hallRoof;
    const stone=metal(0xf6efdf,.77,.04);
    stone.onBeforeCompile=s=>{
      s.uniforms.graniteSample={value:maps.gymGranite};
      s.vertexShader="varying vec3 pierP;\n"+s.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\npierP=position;");
      s.fragmentShader="varying vec3 pierP;uniform sampler2D graniteSample;\n"+s.fragmentShader.replace("#include <color_fragment>",
        `#include <color_fragment>
          vec2 p=vec2(pierP.x+pierP.z,pierP.y);
          vec2 tile=p/vec2(.68,.56),line=abs(fract(tile+.5)-.5);
          vec2 groove=1.-smoothstep(vec2(.005),vec2(.016)+fwidth(tile)*.58,line);
          vec3 grain=texture2D(graniteSample,p*.47).rgb;
          diffuseColor.rgb*=mix(vec3(.75,.70,.65),grain, .53)*(1.-.21*max(groove.x,groove.y));`);
    };
    const soffit=metal(0x827e70,.86,.04),truss=metal(0xb1b1a7,.54,.35),redSteel=metal(0x805954,.66,.26);
    const steelLip=metal(0x668799,.41,.45);
    const entryStone=metal(0xa19f95,.89,.02);
    const cladding=metal(0xe3e2dc,.68,.17);
    cladding.onBeforeCompile=s=>{
      s.uniforms.enamelSample={value:maps.gymCladding};
      s.vertexShader="varying vec3 enamelP;\n"+s.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nvec4 panel=vec4(transformed,1.);\n#ifdef USE_INSTANCING\npanel=instanceMatrix*panel;\n#endif\nenamelP=panel.xyz;");
      s.fragmentShader="varying vec3 enamelP;uniform sampler2D enamelSample;\n"+s.fragmentShader.replace("#include <color_fragment>",
        "#include <color_fragment>\nvec2 m=vec2(enamelP.x+enamelP.z,enamelP.y);vec2 cell=m/vec2(1.24,1.53);"+
        "vec2 jitter=fwidth(cell);vec2 gap=abs(fract(cell+.5)-.5);vec2 joints=(1.-smoothstep(vec2(.004),.011+jitter*.6,gap))*(1.-smoothstep(vec2(.16),vec2(.6),jitter));"+
        "float trace=texture2D(enamelSample,fract(m*vec2(.163,.213))).g;float edge=max(joints.x,joints.y);"+
        "float stain=pow(.5+.5*sin(m.x*5.8+1.2*sin(m.x*3.4)),4.)*exp(-fract(-cell.y)*9.);"+
        "diffuseColor.rgb*=( .80+.29*trace)*(1.-.43*edge-.19*stain);");
    };
    const windows=[0x6d888f,0x5b747d,0x637d80].map(c=>{
      const m=metal(c,.23,.35);m.envMapIntensity=.91;m.userData.sportsGlass=true;
      m.onBeforeCompile=s=>{
        s.uniforms.hallPane={value:maps.hallGlass};
        s.vertexShader="varying vec2 glassP;\n"+s.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\nvec4 pane=instanceMatrix*vec4(transformed,1.);glassP=vec2(pane.x+.13*pane.z,pane.y);");
        s.fragmentShader="varying vec2 glassP;uniform sampler2D hallPane;\n"+s.fragmentShader.replace("#include <color_fragment>",
          "#include <color_fragment>\nvec3 glazing=texture2D(hallPane,fract(glassP*vec2(.061,.117))).rgb;diffuseColor.rgb*=.46+.48*glazing;");
      };
      return m;
    });
    function doors(f,u,v,width,bottom,opened=false) {
      const n=Math.max(3,Math.round(width/.82)),step=width/n;
      for(let j=0;j<n;j++) {
        const pos=u+step*(j+.5-n/2);
        if(opened && Math.abs(pos-u)<step)continue;
        f.block(windows[j%3],pos,bottom+.74,v,step-.054,1.46,.096);
        f.block(aluminum,pos-step*.5,bottom+.79,v+.066,.043,1.55,.046);
        f.block(aluminum,pos,bottom+.38,v+.07,step,.028,.035);
        f.block(aluminum,pos+step*.27,bottom+.73,v+.105,.025,.28,.036);
      }
      f.block(frame,u,bottom+1.61,v+.048,width+.12,.15,.18);
      if(opened){
        const openGlass=metal(0xc0dae1,.18,.09);
        openGlass.name="主馆打开的玻璃门扇";
        Object.assign(openGlass,{transparent:true,opacity:.23,depthWrite:false});
        for(const side of [-1,1]){
          const edge=u+side*(step+.008);
          f.block(openGlass,edge,bottom+.77,v-step*.47,.028,1.40,step-.085);
          for(const z of [v-.014,v-step+.049])f.block(aluminum,edge,bottom+.77,z,.047,1.47,.051);
          for(const y of [.052,1.48])f.block(aluminum,edge,bottom+y,v-step*.47,.047,.039,step-.014);
          f.block(aluminum,edge-side*.043,bottom+.75,v-step+.153,.028,.24,.033);
        }
      }
    }
    function steps(f,u,onFace,width,count) {
      for(let i=0;i<count;i++){
        const top=.085*(i+1),d=(count-i)*.34;
        f.block(entryStone,u,top*.5,onFace+d*.5,width+(count-i)*.052,top,d);
        f.block(plaster,u,top-.016,onFace+d-.032,width+(count-i)*.052,.035,.071);
      }
    }
    const site=id=>window.CAMPUS.buildings.find(b=>b.id===id);
    {
      const b=site("training-hall"), f=builder("综合训练馆",...place(b));
      const half=b.d*.50,end=b.w*.50,front=end-.66,back=-end+6.2,depth=front-back;
      f.block(entryStone,0,.66,-.80,2*half,1.32,2*end-1.26);
      for(const side of [-1,1]) {
        const width=half-3.68;
        f.block(cladding,side*(3.68+width*.5),.79,front+.10,width,1.52,.42);
        f.block(entryStone,side*(3.68+width*.5),1.55,front+.10,width,.075,.52);
      }
      f.block(cladding,0,6.94,(front+back)/2,2*half-.38,11.42,depth);
      f.block(plaster,0,4.35,-end+3.02,2*half-2.5,6.6,6.1);
      const glassW=2*half*.676, module=glassW/4;
      // Only the lower portion of this frame is glazed. White infill continues up behind the fins.
      for(let c=0;c<4;c++) {
        const u=module*(c-1.5);
        for(let lev=0;lev<3;lev++) for(let k=0;k<4;k++) {
          f.block(windows[(c+lev+k)%3],u+module*(k-1.5)/4,2.77+1.03*lev,front+.10,module/4-.045,.98,.11);
        }
        f.block(cladding,u,8.22,front+.064,module-.12,4.31,.12);
      }
      for(let i=0;i<=4;i++) {
        const u=(i-2)*module;
        f.block(redSteel,u,6.75,front+.24,.21,8.55,.40);
        f.block(aluminum,u-.064,6.75,front+.46,.041,8.50,.05);
      }
      for(let j=0;j<7;j++) {
        const y=3.33+j*1.07;
        f.block(frame,0,y,front+.47,glassW+.20,.098,.58);
        f.block(aluminum,0,y+.051,front+.63,glassW+.23,.042,.48);
      }
      for(let c=0;c<6;c++) {
        const w=(2*half-.78)/6,u=(c-2.5)*w;
        f.block(reveal,u,12.19,front+.06,w-.34,1.41,.12);
        for(let j=0;j<12;j++) f.block(truss,u,11.57+j*.113,front+.135,w-.38,.049,.136,-.20);
        for(let j=1;j<3;j++) f.block(aluminum,u+w*(j/3-.5),12.18,front+.18,.033,1.38,.052);
      }
      f.block(plaster,0,11.30,front+.20,2*half+.36,.13,.62);
      for(const side of [-1,1]) {
        const u=side*(half-2.73);
        f.block(cladding,u,6.49,front+.12,5.0,9.45,.27);
        for(let j=0;j<12;j++) {
          const v=back+1.5+j*(depth-3)/11;
          f.block(glass[j%4],side*(half-.14),5.27,v,.13,3.93,2.13);
          f.block(aluminum,side*(half-.052),5.41,v,.09,.065,2.22);
          f.block(aluminum,side*(half-.056),5.27,v,.09,3.99,.045);
        }
      }
      f.sign("综合训练馆",half*.826,7.04,front+.277,.95,5.23,maps.trainingTitle);
      const porch=6.10;
      steps(f,-.3,front+.85,porch+1.24,5);
      doors(f,-.3,front+.16,porch,.443);
      f.block(soffit,-.3,2.51,front+.90,porch+1.57,.19,1.78);
      for(const side of [-1,1]) f.block(aluminum,side*porch*.49-.3,1.42,front+1.31,.12,2.23,.12);

      // The front lip reads almost level. Its full-width cantilever is held by a deep open Warren truss.
      const tip=half*1.31,roofFront=front+2.58,roofBack=back-1.82;
      const roofY=u=>14.1+.25*(1-(u/tip)**2);
      const outline=[];
      for(let j=0;j<=32;j++) {const u=tip*(j/16-1);outline.push([u,roofY(u)]);}
      f.profile(blue,[...outline,...outline.slice().reverse().map(([u,y])=>[u,y-.20])],roofBack,roofFront-roofBack);
      for(const v of [roofFront-.24,front+.45,roofBack+.23]) {
        for(let k=0;k<24;k++) {
          const a=-tip+.3+(2*tip-.6)*k/24,c=a+(2*tip-.6)/24;
          const hanger=u=>Math.min(1.05,.17+(tip-Math.abs(u))*.24);
          const ya=roofY(a)-.235,yc=roofY(c)-.235;
          f.rod(truss,[a,ya,v],[c,yc,v],.054);
          f.rod(truss,[a,ya-hanger(a),v],[c,yc-hanger(c),v],.050);
          f.rod(truss,[a,ya-(k%2?0:hanger(a)),v],[c,yc-(k%2?hanger(c):0),v],.041);
          if(v===roofFront-.24 && k%2===0) f.rod(truss,[a,ya-hanger(a),v],[a,ya,front+.28],.041);
        }
      }
      for(const side of [-1,1]) for(let k=0;k<16;k++){
        const a=roofBack+k*(roofFront-roofBack)/16,c=a+(roofFront-roofBack)/16;
        const u=side*(half+.24),t=side*(tip-.28);
        f.rod(truss,[u,13.00,a],[u,13.00,c],.071);
        f.rod(truss,[u,13.00,a],[t,roofY(t)-.24,c],.057);
        f.rod(truss,[t,roofY(t)-.25,c],[u,13.00,c],.047);
      }
      f.block(steelLip,0,roofY(tip)-.08,roofFront+.022,2*tip,.125,.075);
      f.finish();
    }
    {
      const b=site("gymnasium"),f=builder("大学生体育馆",...place(b));
      const gym=window.CampusGymInterior.layout(b),{hw,end,front}=gym;
      if(walkableGym){
        f.block(sandstone,0,.11,-.82,2*hw-1.80,.22,end*1.83);
        f.block(spandrel,0,4.81,-end*.91,2*hw-1.54,8.22,.32);
        f.block(spandrel,0,5.02,front-.48,2*hw-4.07,7.42,.22);
        for(const side of [-1,1]){
          f.block(sandstone,side*(hw-1.17),1.11,-.36,.37,2.18,end*1.84);
          f.block(spandrel,side*(hw-1.25),5.41,-.36,.26,7.04,end*1.84);
        }
      }else f.block(sandstone,0,.76,-.82,2*hw-1.80,1.52,end*1.83);
      const openings=[[-hw+.87,-hw*.65-2.46],[-hw*.65+2.46,-1.98],[1.98,hw*.65-2.46],[hw*.65+2.46,hw-.87]];
      for(const [a,b] of openings) {
        f.block(cladding,(a+b)/2,.75,front-.046,b-a,1.45,.38);
        f.block(entryStone,(a+b)/2,1.49,front+.033,b-a,.065,.39);
      }
      for(const [u,v,width,h] of [[0,.23,5.95,.34],[-hw*.65,.75,5.08,.68],[hw*.65,.75,5.08,.68]])
        f.block(entryStone,u,h*.5,front+(v-.35)*.5,width,h,v+.37);
      if(!walkableGym)f.block(spandrel,0,4.97,-.38,2*hw-4.2,7.50,end*1.80);
      for(let c=0;c<21;c++) {
        const w=(2*hw-4.18)/21,u=(c-10)*w;
        for(let j=0;j<5;j++) f.block(windows[(c+2*j+Math.floor(c/3))%3],u,2.08+j*1.34,front-.29,w-.047,1.30,.092);
        f.block(aluminum,u-w*.5,4.80,front-.22,.047,6.84,.077);
      }
      for(const y of [1.42,2.76,4.10,5.44,6.78,8.12])
        f.block(frame,0,y,front-.18,2*hw-4.11,.065,.13);
      const crownRoof=[[-hw+1.25,8.97],[-3,9.20],[0,9.50],[3,9.20],[hw-1.25,8.97]];
      const underside=walkableGym?crownRoof.slice().reverse().map(([u,y])=>[u,y-.18]):
        [[hw-1.25,7.86],[-hw+1.25,7.86]];
      f.profile(terracotta,[...crownRoof,...underside],-end*.91,1.82*end);
      for(let u=-hw+1.65;u<hw-1.1;u+=.31) {
        const y=9.0+(1-Math.abs(u)/(hw-1.25))*.25;
        f.block(redSteel,u,y+.009,-.38,.026,.036,1.78*end);
      }
      for(const side of [-1,1]) {
        const wing=[[2.05,2.03],[6.96,2.03],[hw,7.45],[hw,9.10],[2.05,7.80]];
        f.profile(cladding,wing.map(([u,y])=>[side*u,y]),front-.21,1.30);
        const p=[[1.73,.37],[4.10,.37],[3.93,8.83],[3.01,9.40],[1.80,8.75]];
        f.profile(stone,p.map(([u,y])=>[side*u,y]),front+.82,.81);
        for(let j=0;j<6;j++) f.block(entryStone,side*2.87,1.18+j*1.22,front+1.65,1.92,.020,.023);
        // The wings wrap above the bands of side glazing and cast a shadow onto the outer stair.
        f.block(cladding,side*(hw-1.1),7.85,-.4,.34,2.05,end*1.86);
        for(let k=0;k<11;k++) {
          const v=end*(k/5.25-.94);
          f.block(windows[(k+1)%3],side*(hw-1.64),4.04,v,.14,3.82,2.68);
          f.block(aluminum,side*(hw-1.55),4.43,v,.11,.061,2.73);
          f.block(aluminum,side*(hw-1.55),3.94,v,.09,3.65,.052);
        }
        steps(f,side*(hw*.65),front+.75,5.08,8);
        doors(f,side*(hw*.65),front-.03,4.45,.69);
        f.rod(aluminum,[side*(hw*.65+2.60),1.19,front+.85],[side*(hw*.65+2.60),.53,front+3.40],.038);
      }
      const crown=[[-3.04,6.28],[0,7.73],[3.04,6.28],[3.04,9.98],[0,11.93],[-3.04,9.98]];
      f.profile(cladding,crown,front+.59,.53,[0,9.44,1.04]);
      f.block(redSteel,0,11.20,front+1.13,.105,1.44,.042);
      f.block(redSteel,0,8.07,front+1.13,.105,.64,.042);
      for(let k=0;k<56;k++) {
        const a=Math.PI*k/28,b=Math.PI*(k+1)/28;
        f.rod(redSteel,[1.057*Math.cos(a),9.44+1.057*Math.sin(a),front+1.135],
          [1.057*Math.cos(b),9.44+1.057*Math.sin(b),front+1.135],.029);
      }
      f.sign("大学生体育馆",0,5.10,front+.14,.72,3.74);
      steps(f,0,front+.23,5.95,4);
      doors(f,0,front-.01,3.40,.345,walkableGym);
      if(walkableGym)window.CampusGymInterior.build(f,gym);
      f.finish();
    }
  }
  window.CampusSportsBuildings={build};
})();
