(() => {
  const sequences = {electric:"BANDIT",sedan:"COMET"};

  function create(launch, keySound) {
    const dialog = document.getElementById("walk-cheats-dialog");
    const choice = [...dialog.querySelectorAll("[data-cheat-vehicle]")];
    const row = document.getElementById("walk-cheats-keys");
    const status = document.getElementById("walk-cheats-status");
    let kind = "electric", keys = [], progress = 0, pending = false, attempt = 0;

    function draw(message="") {
      keys.forEach((key,i)=>{
        key.classList.toggle("is-complete",i<progress);
        if (i===progress) key.setAttribute("aria-current","step");
        else key.removeAttribute("aria-current");
      });
      status.textContent = message || "下一键 "+sequences[kind][progress];
    }

    function select(next) {
      kind = next;
      progress = 0;
      for (const button of choice) button.setAttribute("aria-pressed",String(button.dataset.cheatVehicle===kind));
      keys = Array.from(sequences[kind],letter=>{
        const key = document.createElement("button");
        key.type = "button";
        key.textContent = letter;
        key.setAttribute("aria-label","输入 "+letter);
        key.addEventListener("click",()=>enter(letter));
        return key;
      });
      row.replaceChildren(...keys);
      draw();
    }

    async function enter(letter) {
      if (pending) return;
      const code = sequences[kind];
      if (letter!==code[progress]) {
        const other = Object.keys(sequences).find(value=>sequences[value][0]===letter);
        if (other && other!==kind) select(other);
        progress = other ? 1 : 0;
        keySound?.(progress);
        draw(other ? "" : "顺序有误。从 "+sequences[kind][0]+" 重新输入。");
        return;
      }
      progress++;
      keySound?.(progress);
      if (progress<code.length) {
        draw();
        return;
      }
      pending = true;
      const id = ++attempt;
      draw("正在准备车辆空投…");
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      if (!dialog.open || id!==attempt) return;
      const current = ()=>dialog.open && id===attempt;
      const error = await launch(kind,current);
      if (!current()) return;
      pending = false;
      if (!error) dialog.close();
      else {
        progress = 0;
        draw(error);
      }
    }

    for (const button of choice) {
      button.addEventListener("click",()=>{if (!pending) select(button.dataset.cheatVehicle);});
    }
    dialog.addEventListener("keydown",event=>{
      if (event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key==="Backspace") {
        event.preventDefault();
        if (!pending) { progress=Math.max(0,progress-1); draw(); }
        return;
      }
      if (!/^[a-z]$/i.test(event.key)) return;
      event.preventDefault();
      if (!event.repeat) enter(event.key.toUpperCase());
    });
    dialog.addEventListener("close",()=>{ pending=false; attempt++; });
    return {open() { attempt++; pending=false; select(kind); dialog.showModal(); }};
  }

  window.CampusWalkCheats = {create};
})();
