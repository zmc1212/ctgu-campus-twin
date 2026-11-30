(() => {
  const T=window.THREE;
  const gray=value=>`rgb(${value},${value},${value})`;

  function line(ctx,d,level,width) {
    ctx.strokeStyle=gray(level);
    ctx.lineWidth=width;
    ctx.stroke(new Path2D(d));
  }

  function shape(ctx,d,a,b,y0,y1) {
    const shade=ctx.createLinearGradient(-37,y0,39,y1);
    shade.addColorStop(0,gray(a));
    shade.addColorStop(.59,gray(b));
    shade.addColorStop(1,gray(a));
    ctx.fillStyle=shade;
    ctx.fill(new Path2D(d));
  }

  function riverLines(ctx) {
    for(let i=0;i<16;i++) {
      const y=i*25;
      line(ctx,`M ${25-i*8},${-37+y} C 101,${190+y*.66} 109,${385+y*.45} 310,${452+y*.41}
        C 522,${524+y*.34} 616,${263+y*.66} 790,${315+y*.57} C 877,${350+y*.55} 943,${469+y*.48} 1027,${444+y*.67}`,
      i%4===0?104:85,i%4===0?5.2:3.0);
    }
    for(let i=0;i<14;i++) {
      const y=i*11;
      line(ctx,`M -14,${692+y} C 142,${672+y} 277,${682+y} 404,${664+y}
        C 551,${633+y} 658,${526+y*1.2} 796,${541+y*.84} Q 924,${552+y} 1026,${511+y}`,88,3.4);
    }
    for(let i=0;i<13;i++) {
      const y=i*8;
      line(ctx,`M ${171-i*16},${749+y} C 465,${789+y*.35} 563,${696+y*.74} 725,${696+y*.45}
        C 831,${696+y*.55} 895,${719+y*.45} 1015,${658+y*.76}`,93,3);
    }
  }

  function clouds(ctx) {
    for(const [x,y,scale] of [[507,51,.72],[557,49,1.13],[618,61,1.2],[674,75,1.2],
      [729,69,.84],[752,92,1.39],[830,108,1.42],[892,110,1.38],[957,113,1.17]]) {
      ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
      shape(ctx,"M -37,14 Q -52,-2 -29,-14 Q -16,-37 4,-24 Q 24,-33 37,-13 Q 55,-9 55,10 Q 55,31 24,29 Q -13,38 -37,14 Z",
        60,107,-26,29);
      line(ctx,"M -31,12 C -44,-2 -16,-26 1,-11 C 17,4 1,18 -7,13 C -17,8 -9,-1 -2,3 M 19,19 C 35,18 43,8 31,2",141,3.8);
      ctx.restore();
    }
  }

  function dam(ctx,x,y,w,h,bays) {
    ctx.save();ctx.translate(x,y);ctx.scale(w/300,h/100);
    shape(ctx,"M 0,48 L 21,48 L 21,33 L 48,33 L 48,25 L 121,25 L 121,13 L 177,13 L 177,24 L 216,24 L 216,17 L 237,17 L 237,32 L 278,32 L 298,49 L 298,72 L 4,76 Z",
      67,126,4,84);
    line(ctx,"M 0,48 L 47,48 L 47,36 L 272,36 L 298,51 M 1,72 L 296,68 M 26,58 L 272,58",149,2.2);
    for(let i=0;i<bays;i++) {
      const u=49+i*224/bays;
      ctx.fillStyle=gray(51);ctx.fillRect(u,40,4,15);
      ctx.fillStyle=gray(142);ctx.fillRect(u+4,38,2,19);
      line(ctx,`M ${u+1},62 Q ${u-3},77 ${u-26},96`,105,1.9);
    }
    ctx.restore();
  }

  function pylon(ctx,x,y,w,h) {
    ctx.save();ctx.translate(x,y);ctx.scale(w/130,h/272);
    line(ctx,"M 11,271 L 40,95 L 45,3 L 84,3 L 89,97 L 119,271 M 14,47 L 45,3 L 84,3 L 117,47 Z M 40,95 L 15,136 L 116,136 L 89,97 Z",130,5);
    for(let i=0;i<6;i++) {
      const y=26+i*39,l=42-i*5,r=88+i*5;
      line(ctx,`M ${l},${y} L ${r+4},${y+39} M ${r},${y} L ${l-4},${y+39} M ${l-4},${y+39} L ${r+4},${y+39}`,115,4);
    }
    line(ctx,"M -39,46 H 160 M -36,134 L 13,136 M 114,136 H 163",92,2);
    ctx.restore();
  }

  function person(ctx,x,y,scale,stride,pose,depth,tilt) {
    ctx.save();ctx.translate(x,y);ctx.rotate(tilt);ctx.scale(scale,scale);
    const left=-22-stride,right=14+stride,low=depth-57;
    shape(ctx,`M -32,123 L 1,123 L 3,148 Q -1,180 ${left+13},204 L ${left+10},222 Q ${left+18},229 ${left+27},230
      Q ${left+32},240 ${left+18},243 L ${left-4},242 Q ${left-14},241 ${left-13},234 L ${left-10},213 Q -37,164 -32,123 Z`,low,depth,127,243);
    shape(ctx,`M 0,120 L 32,124 L 30,163 Q ${right-1},191 ${right+9},221 L ${right+21},228 Q ${right+33},229 ${right+34},235
      Q ${right+30},241 ${right+16},241 L ${right-2},240 Q ${right-8},234 ${right-9},218 Q 7,193 -2,158 Z`,low-8,depth-6,119,241);
    line(ctx,`M ${left+7},215 Q ${left+2},191 -11,165 M ${right+3},226 Q ${right-5},216 15,194 M -15,157 L -24,170`,depth-19,2.7);
    line(ctx,`M ${left-8},237 Q ${left+9},237 ${left+23},237 M ${right-6},235 Q ${right+13},236 ${right+30},233`,low-2,2.8);

    shape(ctx,"M -13,36 Q -30,41 -37,47 Q -46,63 -45,95 L -41,116 L -31,119 L -30,138 Q -16,147 5,147 Q 17,146 31,137 L 35,116 L 42,117 Q 49,104 43,81 Q 42,58 30,49 L 12,39 L 7,31 Z",
      low,depth,41,145);
    const arm=pose%3;
    if(arm===0) {
      shape(ctx,"M -34,52 Q -44,57 -48,80 L -50,111 Q -46,122 -28,127 L -21,121 L -26,114 L -35,107 L -33,85 Z M 29,53 Q 39,61 42,80 L 44,113 Q 42,126 30,129 L 24,124 L 30,115 L 31,92 Z",
        low+1,depth-4,49,129);
    } else if(arm===1) {
      shape(ctx,"M -32,54 Q -48,70 -45,102 Q -41,116 -18,118 L 11,110 L 14,102 L 6,97 L -26,99 L -26,82 Z M 28,55 L 41,65 L 45,93 Q 41,112 27,113 L 7,115 L 2,108 L 21,100 L 27,92 Z",
        low+1,depth,49,117);
    } else {
      shape(ctx,"M -29,53 Q -49,62 -47,81 L -45,102 Q -40,110 -25,101 L 3,81 L -2,74 L -26,86 L -28,70 Z M 29,53 Q 41,60 43,94 Q 44,116 37,124 L 26,125 L 25,118 L 31,104 L 30,82 Z",
        low+4,depth+2,57,124);
    }
    line(ctx,"M -13,41 L -4,58 L 2,50 L 11,56 L 17,44 M 1,55 Q 4,93 1,141 M -29,83 L -15,85 L -16,98 L -28,97 M 14,76 L 27,75 L 27,87 L 15,88",depth+8,2.1);
    line(ctx,"M -25,128 Q -16,133 -10,130 M 10,136 Q 24,134 28,128 M 35,75 L 38,86 M -39,77 Q -40,89 -39,95",low+2,2.2);

    shape(ctx,"M -12,34 L -10,23 L 13,19 L 14,40 L 6,49 L -5,45 Z",low+1,depth+2,21,47);
    shape(ctx,"M -19,5 Q -17,-12 -2,-15 Q 18,-17 24,4 L 24,12 Q 27,17 22,21 L 20,30 Q 17,40 7,42 Q -5,41 -12,31 L -16,23 Q -24,18 -20,10 Z",
      low+3,depth+32,-16,42);
    const cap=pose%4;
    if(cap<2)shape(ctx,"M -22,7 Q -23,-17 -3,-20 Q 17,-22 24,0 L 28,8 L 13,12 L -23,12 Q -29,10 -22,7 Z",depth-27,depth+23,-20,12);
    else if(cap===2)shape(ctx,"M -22,6 Q -25,-12 -8,-19 Q 10,-24 21,-8 L 24,7 Q 14,1 7,3 L -4,6 Q -18,2 -16,13 Z",low-3,depth-2,-20,11);
    else line(ctx,"M -17,1 Q -11,-15 3,-17 Q 15,-15 21,-5",depth-18,4);
    line(ctx,"M -9,15 Q -3,13 0,15 M 10,14 L 17,15 M 6,16 L 9,26 L 5,27 M 0,32 Q 7,34 14,30 M -14,19 L -12,24",low,1.9);
    line(ctx,"M 6,17 L 8,22 M -5,36 Q 1,39 7,39 M -14,5 Q -13,-8 0,-14",depth+29,1.8);
    ctx.restore();
  }

  function heightField(ctx,w,h) {
    ctx.fillStyle=gray(52);ctx.fillRect(0,0,w,h);
    ctx.lineCap="round";ctx.lineJoin="round";
    riverLines(ctx);clouds(ctx);
    dam(ctx,47,109,174,89,9);dam(ctx,275,69,203,66,12);
    dam(ctx,482,172,143,91,8);dam(ctx,655,246,284,105,14);
    dam(ctx,816,405,179,104,12);dam(ctx,615,520,214,110,10);
    pylon(ctx,30,341,137,302);
    dam(ctx,51,628,895,109,58);

    for(const [x,y,scale,stride,pose,depth,tilt] of [
      [166,158,.66,8,5,151,-.04],[198,172,.75,5,1,154,-.09],[239,179,.77,4,3,150,.04],
      [283,190,.79,8,2,150,-.02],[323,203,.83,13,8,155,.04],[366,222,.78,2,1,155,-.04],
      [169,204,.81,12,5,168,-.10],[213,218,.92,10,2,173,-.08],[261,244,1.07,17,3,178,-.13],
      [334,268,1.16,10,4,193,.02],[413,285,1.13,21,8,181,-.08],
      [493,289,1.09,11,10,183,-.06],[566,296,1.04,2,7,178,0],
    ]) person(ctx,x,y,scale,stride,pose,depth,tilt);

    ctx.textBaseline="middle";
    ctx.font='720 73px "Microsoft YaHei", "Noto Sans SC", sans-serif';
    ctx.strokeStyle=gray(64);ctx.lineWidth=6;ctx.strokeText("大国重器",673,86);
    ctx.fillStyle=gray(173);ctx.fillText("大国重器",673,86);
    ctx.font='620 21px "Microsoft YaHei", "Noto Sans SC", sans-serif';
    for(const [x,y,label] of [[532,168,"三峡工程"],[750,353,"乌东德水电站"],[398,612,"葛洲坝水利枢纽"]]) {
      const w=ctx.measureText(label).width+23;
      ctx.fillStyle=gray(109);ctx.fillRect(x,y-17,w,34);
      ctx.fillStyle=gray(155);ctx.fillRect(x,y-17,w,2);
      ctx.fillStyle=gray(80);ctx.fillText(label,x+9,y+1);
    }
  }

  function build({mesh},panel) {
    const height=document.createElement("canvas");height.width=1024;height.height=790;
    const heightCtx=height.getContext("2d"),w=height.width,h=height.height;
    heightField(heightCtx,w,h);
    const raw=heightCtx.getImageData(0,0,w,h).data;
    const surface=document.createElement("canvas");surface.width=w;surface.height=h;
    const ctx=surface.getContext("2d"),ink=ctx.createImageData(w,h);
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
      const p=(y*w+x)*4,n=raw[p];
      const a=(Math.max(0,y-2)*w+Math.max(0,x-1))*4;
      const b=(Math.min(h-1,y+2)*w+Math.min(w-1,x+1))*4;
      const bevel=Math.max(-32,Math.min(36,(raw[b]-raw[a])*.55));
      const hash=Math.imul(x+37,0x1e35a7bd)^Math.imul(y+9,0x7ff27eb5);
      const grain=(((hash^(hash>>>15))&255)-128)*.025;
      const patina=Math.sin(x*.025+y*.018)*2.2+Math.cos(x*.067-y*.035)*.9;
      const light=(n-52)*.23+bevel+grain+patina;
      ink.data[p]=148+light;ink.data[p+1]=100+light*.87;ink.data[p+2]=77+light*.79;ink.data[p+3]=255;
    }
    ctx.putImageData(ink,0,0);
    const color=new T.CanvasTexture(surface),bump=new T.CanvasTexture(height);
    color.encoding=T.sRGBEncoding;color.anisotropy=8;bump.anisotropy=8;
    const geometry=new T.PlaneGeometry(panel.w,panel.h,160,122),pos=geometry.attributes.position,uv=geometry.attributes.uv;
    for(let i=0;i<pos.count;i++) {
      const x=Math.round(uv.getX(i)*(w-1)),y=Math.round((1-uv.getY(i))*(h-1));
      pos.setZ(i,(raw[(y*w+x)*4]-52)/255*.063);
    }
    geometry.computeVertexNormals();
    const copper=new T.MeshStandardMaterial({name:"大国重器铸铜浮雕",map:color,bumpMap:bump,bumpScale:.016,
      metalness:.34,roughness:.53});
    const relief=mesh("大国重器 · 建设者群像与长江水电浮雕",geometry,copper);
    relief.position.set(panel.x,panel.y,panel.z+.042);
  }

  window.CampusCopperRelief={build};
})();
