// The two teaching wings enclose a court. Their street fronts are joined above the opening.
(() => {
  const T=window.THREE;
  function build(science,site,m) {
    const street=-site.w,north=-site.d/2+.2,south=site.d/2+.3,pitch=2.27,roof=11.83;
    const u=south-2.48,v=street+2.32,r=2.85,height=14.35,bearing=2.77;
    function streetGlass(hex,upperBand=0){
      const pane=new T.MeshStandardMaterial({color:hex,metalness:.36,roughness:.22,envMapIntensity:.94});
      pane.userData.scienceGlazing=true;
      pane.onBeforeCompile=s=>{
        s.uniforms.scienceRoom={value:m.samples.galleryRoom};
        s.uniforms.scienceTint={value:upperBand};
        s.vertexShader="varying vec3 vSciencePane;varying vec2 vPaneUV;varying float vScienceAxis;\n"+s.vertexShader.replace("#include <begin_vertex>",`
          #include <begin_vertex>
          vec4 pos=vec4(position,1.);
          #ifdef USE_INSTANCING
            pos=instanceMatrix*pos;
          #endif
          vSciencePane=pos.xyz;vPaneUV=uv;vScienceAxis=abs(normal.x)>.72?pos.z:pos.x;`);
        s.fragmentShader="varying vec3 vSciencePane;varying vec2 vPaneUV;varying float vScienceAxis;uniform sampler2D scienceRoom;uniform float scienceTint;\n"+s.fragmentShader.replace("#include <output_fragment>",`
          float axis=vScienceAxis;
          vec2 cell=floor(vec2(axis/1.37,(vSciencePane.y+.20)/2.27));
          float r=fract(sin(dot(cell,vec2(21.23,43.97)))*1723.17);
          vec2 backUV=vec2(fract(vPaneUV.x*.54+r*.45),clamp(vPaneUV.y*.83+.08,.03,.98));
          vec3 room=texture2D(scienceRoom,backUV).rgb;
          float blind=step(.72,r)*smoothstep(.26+r*.18,.30+r*.18,vPaneUV.y);
          float slat=.55+.45*cos(vPaneUV.y*63.);
          outgoingLight=mix(outgoingLight,outgoingLight*.31+room*vec3(.15,.17,.18),.29+.16*r);
          outgoingLight+=vec3(.047,.047,.039)*blind*(.47+.53*slat);
          #ifdef USE_ENVMAP
            vec3 waviness=vec3(sin(axis*2.1+r*2.),cos(vSciencePane.y*2.+r),0.)*.012;
            vec3 reflected=getIBLRadiance(normalize(vViewPosition),normalize(normal+waviness),.055);
            outgoingLight=mix(outgoingLight,reflected*vec3(.56,.72,.82),.47-.15*blind);
          #endif
          outgoingLight*=mix(vec3(1.),vec3(.29,.40,.42),scienceTint);
          #include <output_fragment>`);
      };
      return pane;
    }
    const blue=[0x234963,0x3b799a,0x527d96,0x36647e].map(hex=>streetGlass(hex));
    const upper=[0x233f46,0x34585e,0x46636c,0x2c5054].map(hex=>streetGlass(hex,.86));
    const navy=new T.MeshStandardMaterial({color:0x264966,metalness:.36,roughness:.36});
    const tile=new T.MeshStandardMaterial({color:0xc6ccca,roughness:.86});
    const rim=new T.MeshStandardMaterial({color:0xb7bdba,roughness:.51,metalness:.32});
    const sill=new T.MeshStandardMaterial({color:0x959791,roughness:.85});
    const joint=new T.MeshStandardMaterial({color:0x515c60,roughness:.69});
    const arcPoint=(angle,y,depth)=>[u+Math.sin(angle)*depth,y,v+Math.cos(angle)*depth];
    function arc(name,material,radius,y1,y2,angle,span,closed=false){
      const segments=Math.max(6,Math.ceil(span*23));
      const shape=new T.CylinderGeometry(radius,radius,y2-y1,segments,1,!closed,angle,span);
      shape.translate(u,(y1+y2)*.5,v);science.part(name,shape,material);
    }
    // White cladding wraps continuously around the corner. Horizontal joints follow its
    // curvature, with a short wash below the projecting louver box as in the street photo.
    tile.onBeforeCompile=s=>{
      s.vertexShader="varying vec3 scienceP;\n"+s.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nscienceP=position;");
      s.fragmentShader="varying vec3 scienceP;\n"+s.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        float a=atan(scienceP.x-${u.toFixed(3)},scienceP.z-(${v.toFixed(3)}));
        vec2 p=vec2(a*${r.toFixed(3)},scienceP.y);
        float course=abs(fract((p.y-.24)/2.25+.5)-.5)*2.25;
        float line=(1.-smoothstep(.004,.018+fwidth(p.y),course))*(1.-smoothstep(.04,.16,fwidth(p.y)));
        float grain=fract(sin(dot(floor(p*113.),vec2(73.31,21.1)))*2637.51);
        float trace=pow(.5+.5*sin(p.x*28.7+1.1*sin(p.x*12.)),4.);
        float rain=exp(-abs(scienceP.y-10.12)*1.19)*step(scienceP.y,10.12)*
          (1.-smoothstep(.24,.33,abs(a-2.77)))*trace;
        diffuseColor.rgb*=.977+.023*grain-.15*line-.20*rain;
      `);
    };
    arc("理科楼圆弧端墙",tile,r,0,height,0,2*Math.PI,true);
    arc("理科楼顶缘金属泛水",rim,r+.012,height-.072,height+.012,0,2*Math.PI);
    arc("理科楼蓝色竖带",navy,r+.022,.05,height-.018,bearing-.122,.244);
    for(let j=0;j<11;j++){
      const base=.12+j*1.30;
      arc("蓝色竖带分格",j===7?blue[1]:blue[j%4===1?0:3],r+.035,base,Math.min(height-.038,base+1.28),bearing-.101,.202);
    }
    arc("理科楼顶部格栅",navy,r+.062,10.23,12.02,bearing-.268,.536);
    for(let j=0;j<7;j++){
      const y=10.43+j*.204;
      arc("理科楼格栅叶片下沿",joint,r+.122,y-.035,y+.027,bearing-.204,.408);
      arc("理科楼格栅叶片亮边",rim,r+.143,y+.020,y+.062,bearing-.204,.408);
    }
    science.tube(rim,arcPoint(bearing,10.33,r+.19),arcPoint(bearing,height+1.14,r+.19),.046);
    for(const y of [10.61,12.31,14.03])science.tube(rim,arcPoint(bearing,y,r+.03),arcPoint(bearing,y,r+.19),.032);

    // Convert each outline into raised red metal, including counterforms, with its own
    // stroke side and narrow bevel. Bend vertices onto the wall instead of mounting a flat plaque.
    const red=new T.MeshStandardMaterial({color:0x9d483c,roughness:.61,metalness:.22});
    for(const [index,loops] of window.CampusScienceLetters.entries()){
      const paths=new T.ShapePath();
      for(const outline of loops){
        const [first,...rest]=outline;paths.moveTo(...first);
        for(const p of rest)paths.lineTo(...p);
        paths.currentPath.closePath();
      }
      const shapes=paths.toShapes(false);
      const glyph=new T.ExtrudeGeometry(shapes,{depth:.061,bevelEnabled:true,bevelSegments:2,bevelSize:.012,bevelThickness:.012,curveSegments:6});
      const a=glyph.attributes.position,centerY=8.62-index*1.88;
      for(let i=0;i<a.count;i++){
        const angle=bearing+a.getX(i)*1.10/r,y=centerY+a.getY(i)*1.03;
        a.setXYZ(i,...arcPoint(angle,y,r+.062+a.getZ(i)));
      }
      glyph.computeVertexNormals();science.part("理科楼金属题字"+"理科楼"[index],glyph,red);
    }
    for(let i=0;i<6;i++){
      const y=4.73+i*1.07,start=1.10,span=.43;
      arc("圆弧墙侧高窗内框",joint,r+.018,y,y+.31,start,span);
      arc("圆弧墙侧高窗玻璃",blue[0],r+.035,y+.045,y+.265,start+.030,span-.060);
      for(const t of [.14,.28])arc("侧窗竖梃",rim,r+.045,y+.024,y+.284,start+t,.011);
    }

    // A full-height north wing and south wing, with a clear passage between. Separate
    // slabs above the opening cast a real shadow on the paving in the court behind it.
    const passage=window.CampusScienceCourt.portal,depth=site.w-2.35,rear=street+depth;
    function roomWing(a,b) {
      const center=(a+b)/2,width=b-a;
      science.block(m.plaster,center,roof*.5,street+depth*.5+.88,width-.41,roof,depth-2.05);
      science.block(m.roof,center,roof-.005,street+depth*.5+.45,width+.10,.18,depth-.79);
      science.block(m.cream,center,roof+.095,street+depth*.5+.45,width+.18,.12,depth-.72);
    }
    const court=window.CampusScienceCourt;
    roomWing(north,court.walls[0]-.42);roomWing(court.walls[1]+.42,south-.32);
    science.block(m.plaster,(north+south)*.5,roof*.5,rear-2.32,south-north-.36,roof,4.50);
    court.build(science,m,street);
    const porchBottom=6.41,glassFace=street+.42,first=north+.28,last=u-1.03,bays=23,bay=(last-first)/bays;
    for(let level=0;level<5;level++){
      const bottom=.24+level*pitch,top=bottom+pitch;
      for(let i=0;i<bays;i++){
        const at=first+(i+.5)*bay,portal=at>passage[0] && at<passage[1];
        if(portal && top<=porchBottom+.10)continue;
        const low=portal?Math.max(porchBottom+.22,bottom):bottom;
        if(top-low<.23)continue;
        const creamBand=at>passage[1]+.1,belt=creamBand?.54:.26;
        const barY=low+(top-low)*.61;
        science.block(creamBand?m.cream:navy,at,top-belt*.5,glassFace,bay+.006,belt,.32);
        science.block(creamBand?sill:joint,at,top-belt-.018,glassFace-.13,bay+.008,.041,.13);
        const y0=low+.064,y1=top-belt-.055;
        if(y1>y0){
          const tone=(i*7+level*3+Math.floor(i/5))%4;
          const highLink=level>=3 && !creamBand,faceGlass=highLink?upper[tone]:blue[tone];
          if(highLink && (i+3*level)%7===2){
            const hinge=y0+(y1-y0)*.40,angle=.238,vent=hinge-y0,glazingZ=glassFace+.078;
            science.block(faceGlass,at,(hinge+y1)/2,glazingZ,bay-.054,y1-hinge,.086);
            science.block(blue[1],at,hinge-vent*.5*Math.cos(angle),glazingZ-vent*.5*Math.sin(angle),bay-.105,vent,.057,angle);
            science.block(rim,at,hinge,glazingZ-.05,bay-.045,.042,.087);
            science.block(joint,at,hinge-vent*Math.cos(angle),glazingZ-vent*Math.sin(angle),bay-.092,.036,.074,angle);
          }else science.block(faceGlass,at,(y0+y1)/2,glassFace+.078,bay-.054,y1-y0,.086);
          science.block(rim,at-bay*.5+.010,(top+low)/2,glassFace-.060,.036,top-low,.102);
          if(barY<y1-.05)science.block(rim,at,barY,glassFace-.044,bay-.025,.029,.096);
          science.block(joint,at,low+.035,glassFace-.053,bay,.051,.095);
        }
        if(!portal && level===0 && i%4===1)science.block(rim,at-.19,.96,glassFace-.11,.029,.38,.038);
        if(level===4)science.block(m.cream,at,roof-.052,glassFace,bay+.02,.27,.56);
      }
    }
    science.block(m.roof,(last+first)*.5,roof-.038,street+2.6,last-first,.20,4.9);
    science.block(rim,(last+first)*.5,roof+.13,street+.48,last-first+.14,.053,.54);
    // Side classrooms have recessed, individually divided windows with a dark transom,
    // sill and a few tilted opening lights. They can be seen past the curved corner.
    for(const side of [-1,1]){
      const end=side>0?south:north;
      const begin=street+(side>0?4.55:.68),n=13,spacing=(rear-begin)/n;
      for(let level=0;level<5;level++){
        const y=1.51+level*pitch;
        for(let i=0;i<n;i++){
          const at=begin+(i+.5)*spacing,w=spacing-.38,y0=y-.64;
          science.block(m.cream,end-side*.16,y-.98,at,.36,.73,spacing+.009);
          science.block(m.cream,end-side*.16,y+.98,at,.36,.48,spacing+.009);
          science.block(m.cream,end-side*.14,y+.03,at-spacing*.5+.11,.42,1.58,.245);
          science.block(m.reveal,end-side*.47,y+.036,at,.070,1.50,w+.10);
          for(let j=0;j<3;j++){
            const atV=at+(j-1)*w/3,ajar=(level*5+i*3+j*7)%21===3;
            science.block(blue[(level+i+j)%4],end-side*.32,y-.15,atV,.045,.90,w/3-.042);
            science.block(blue[(level+i+1)%4],end-side*(ajar?.20:.32),y+.48,atV,.045,.34,w/3-.051,0,ajar?side*.31:0);
            science.block(rim,end-side*.23,y+.015,atV+w/6,.056,1.34,.030);
          }
          science.block(rim,end-side*.20,y+.281,at,.084,.034,w);
          science.block(sill,end+side*.047,y0-.045,at,.40,.088,w+.15);
        }
      }
    }
    science.finish();
  }
  window.CampusScienceFront={build};
})();
