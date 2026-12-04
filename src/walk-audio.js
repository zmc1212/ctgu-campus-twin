(() => {
  const Audio = window.AudioContext || window.webkitAudioContext;
  const setting = "ctgu-walk-sound";
  const steps = ["step1","step3","step2","step4"];
  const harmonics = {
    electric: [0,.73,.15,.23,.06,.07],
    sedan: [0,.34,.75,.49,.30,.18,.12,.06],
  };

  function create(button) {
    let context, master, bank, noise, motor, falling;
    let enabled = true, active = false, focused = true;
    let stride = 0, lastWalk = -Infinity, nextStep = 0, lastImpact = -Infinity;
    const clips = new Map();
    try { enabled = localStorage.getItem(setting)!=="off"; } catch {}
    const allowed = () => active && enabled && focused && !document.hidden;
    const audible = () => allowed() && context?.state==="running";
    const gliss = (param,value,decay=.035) => param.setTargetAtTime(value,context.currentTime,decay);

    function showButton() {
      button.hidden = !Audio;
      button.setAttribute("aria-pressed",String(enabled));
      button.title = enabled ? "关闭漫游音效" : "开启漫游音效";
      button.querySelector("use").setAttribute("href",enabled?"#ui-volume":"#ui-volume-off");
    }

    function unlock() {
      if (!Audio || !allowed()) return;
      if (!context) {
        try { context = new Audio({latencyHint:"interactive"}); }
        catch { return; }
        master = context.createGain();
        master.gain.value = .66;
        master.connect(context.destination);
      }
      if (context.state!=="running") context.resume().catch(()=>{});
      bank ??= window.loadCampusAsset("assets/mobility/walk-sounds.js?v=44007251").then(()=>{
        return Promise.allSettled(Object.entries(window.CampusWalkSoundClips).map(async ([name,encoded])=>{
          const bytes = Uint8Array.from(atob(encoded),byte=>byte.charCodeAt(0));
          clips.set(name,await context.decodeAudioData(bytes.buffer));
        }));
      }).catch(()=>{ bank=null; });
    }

    function voice(source,filter) {
      const level = context.createGain();
      level.gain.value = 0;
      if (filter) source.connect(filter).connect(level);
      else source.connect(level);
      level.connect(master);
      source.onended = () => {
        source.disconnect();
        filter?.disconnect();
        level.disconnect();
      };
      return {source,level:level.gain,filter};
    }

    function clip(name,volume,rate=1,delay=0) {
      if (!audible() || !clips.has(name)) return false;
      const source = context.createBufferSource();
      source.buffer = clips.get(name);
      source.playbackRate.value = rate;
      const {level} = voice(source);
      level.value = volume;
      source.start(context.currentTime+delay);
      return true;
    }

    function noiseVoice(frequency,type="lowpass") {
      if (!noise) {
        const length = 16800;
        noise = context.createBuffer(1,length,16000);
        const data = noise.getChannelData(0);
        // Taper the ends to avoid a discontinuity when the road noise loops.
        for (let i=0;i<length;i++) data[i] = (Math.random()*2-1)*Math.min(1,i/80,(length-1-i)/80);
      }
      const source = context.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      filter.Q.value = .55;
      return voice(source,filter);
    }

    function accent(track,volume,length,at=context.currentTime) {
      const {source,level} = track;
      level.setValueAtTime(.0001,at);
      level.exponentialRampToValueAtTime(volume,at+Math.min(.021,length*.16));
      level.exponentialRampToValueAtTime(.0001,at+length);
      source.start(at);
      source.stop(at+length+.012);
    }

    function tone(from,to,volume,length,type="sine",delay=0) {
      const at = context.currentTime+delay;
      const source = context.createOscillator();
      source.type = type;
      source.frequency.setValueAtTime(from,at);
      source.frequency.exponentialRampToValueAtTime(to,at+length);
      accent(voice(source),volume,length,at);
    }

    function step(distance,running) {
      if (!audible() || distance<=0) return;
      const now = context.currentTime;
      const spacing = running?.59:.396;
      const starting = now-lastWalk>.26;
      lastWalk = now;
      stride += distance;
      if (starting) stride = Math.max(stride,spacing-.043);
      if (stride<spacing) return;
      stride %= spacing;
      const foot = nextStep++ % steps.length;
      if (!clip(steps[foot],running?.31:.22,1+(foot-1.5)*.035+(running?.07:0))) {
        accent(noiseVoice(running?580:680),running?.16:.12,.124);
      }
    }

    function stopMotor() {
      if (!motor) return;
      for (const part of motor.parts) {
        gliss(part.level,0,.023);
        part.source.stop(context.currentTime+.14);
      }
      motor = null;
    }

    function makeMotor(kind) {
      const road = noiseVoice(580);
      const parts = [road];
      let engine;
      if (harmonics[kind]) {
        const source = context.createOscillator(), filter = context.createBiquadFilter();
        const partials = Float32Array.from(harmonics[kind]);
        source.setPeriodicWave(context.createPeriodicWave(new Float32Array(partials.length),partials));
        source.frequency.value = kind==="sedan" ? 30 : 142;
        filter.frequency.value = 440;
        engine = voice(source,filter);
        parts.push(engine);
      }
      for (const part of parts) part.source.start();
      return {kind,road,engine,parts,mixAt:0,ratchetAt:0};
    }

    function drive(vehicle,forward,boosting) {
      if (!vehicle || !audible()) { stopMotor(); return; }
      if (motor?.kind!==vehicle.kind) {
        stopMotor();
        motor = makeMotor(vehicle.kind);
      }
      const now = context.currentTime;
      if (now<motor.mixAt) return;
      motor.mixAt = now+.04;
      const {kind,road,engine} = motor;
      const speed = Math.abs(vehicle.speed);
      const throttle = forward>0 && speed>.02;
      const pace = Math.min(1.5,speed/vehicle.profile.max);
      gliss(road.level,Math.min(1,speed*.36)*(.035+.020*pace));
      gliss(road.filter.frequency,510+720*pace,.065);
      if (kind==="sedan") {
        gliss(engine.source.frequency,30+63*pace+(throttle?9:0)+(boosting?13:0),.063);
        gliss(engine.level,.043+pace*.031+(throttle?.029:0));
        gliss(engine.filter.frequency,240+pace*420+(boosting?240:0));
      } else if (kind==="electric") {
        gliss(engine.source.frequency,142+172*pace+(throttle?28:0)+(boosting?43:0),.055);
        gliss(engine.level,(throttle?.068:.031)*Math.min(1,speed*.76));
        gliss(engine.filter.frequency,620+385*pace);
      } else if (!throttle && speed>.28 && now>=motor.ratchetAt) {
        clip("latch",.085,1.75);
        motor.ratchetAt = now+Math.max(.072,.23-speed*.06);
      }
    }

    function board(kind,mounting) {
      if (!audible()) return;
      if (kind==="sedan") {
        if (!clip("bump",mounting?.47:.38,mounting?.90:.98)) tone(96,53,.17,.14);
        clip("latch",.29,1.18,.05);
      } else {
        if (!clip("latch",.42,mounting?1.14:1.02)) tone(290,125,.13,.09,"triangle");
        if (kind==="electric" && mounting) tone(393,584,.086,.105,"sine",.065);
      }
    }

    function brake(speed) {
      if (audible() && speed>.75) accent(noiseVoice(1150,"bandpass"),Math.min(.29,.11+.045*speed),.19);
    }

    function contact(wall,kind,speed=0) {
      if (!audible() || context.currentTime-lastImpact<.32) return;
      lastImpact = context.currentTime;
      const force = kind ? Math.min(.60,.32+speed*.05) : .26;
      const played = clip("bump",force,kind==="sedan"?.84:1.12);
      if (wall || !played) tone(wall?214:113,wall?113:63,force*.56,.17,"triangle");
      if (kind && !wall) clip("rattle",force*.36,1.12,.037);
    }

    function key(step) {
      unlock();
      if (!audible()) return;
      const pitch = step ? 430+step*52 : 204;
      tone(pitch,pitch*(step?1.10:.71),step?.089:.085,.102,"sine");
    }

    function recover() {
      if (audible()) tone(313,469,.097,.143);
    }

    function drop() {
      if (!audible()) return;
      const at = context.currentTime;
      tone(330,610,.10,.19,"triangle");
      const wind = noiseVoice(310,"bandpass");
      wind.filter.frequency.setValueAtTime(310,at);
      wind.filter.frequency.exponentialRampToValueAtTime(1480,at+1.08);
      wind.level.setValueAtTime(.0001,at);
      wind.level.exponentialRampToValueAtTime(.041,at+.22);
      wind.level.exponentialRampToValueAtTime(.36,at+1.06);
      wind.level.exponentialRampToValueAtTime(.0001,at+1.13);
      wind.source.start();
      wind.source.stop(at+1.15);
      wind.source.addEventListener("ended",()=>{ if (falling===wind) falling=null; });
      falling = wind;
    }

    function land(kind) {
      if (!audible()) return;
      const car = kind==="sedan";
      clip("landing",car?.74:.54,car?.84:1.13);
      clip("rattle",car?.34:.29,car?.88:1.18,.044);
      tone(car?87:124,car?42:69,car?.28:.16,.19);
    }

    function reset() {
      stopMotor();
      if (falling) {
        falling.level.cancelScheduledValues(context.currentTime);
        gliss(falling.level,0,.009);
        falling.source.stop(context.currentTime+.045);
        falling = null;
      }
      stride = 0;
      lastWalk = -Infinity;
      lastImpact = -Infinity;
    }

    function updateVolume() {
      if (master) gliss(master.gain,allowed()?.66:0,.016);
      if (allowed()) return;
      reset();
    }

    button.addEventListener("click",()=>{
      if (!active) return;
      enabled = !enabled;
      try { localStorage.setItem(setting,enabled?"on":"off"); } catch {}
      showButton();
      updateVolume();
      if (enabled) unlock();
    });
    document.addEventListener("visibilitychange",updateVolume);
    window.addEventListener("blur",()=>{ focused=false; updateVolume(); });
    window.addEventListener("focus",()=>{ focused=true; updateVolume(); });
    showButton();

    return {unlock,step,drive,board,brake,contact,key,recover,drop,land,reset,
      setActive(next) { active=next; updateVolume(); }};
  }

  window.CampusWalkAudio = {create};
})();
