const keyTools = (() => {
  const $ = id => document.getElementById(id);
  const note = text => $("keyNote").textContent = text;
  const names = new Map(), groups = [];
  function group(title, start, labels) {
    const options = document.createElement("optgroup");
    options.label = title;
    labels.forEach((label,i)=>{
      if (!label) return;
      names.set(start+i,label);
      options.append(new Option(label,start+i));
    });
    groups.push(options);
  }
  group("Layer",1,["Transparent"]);
  group("Letters",4,[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"]);
  group("Numbers",30,[..."1234567890"]);
  group("Typing",40,["Enter","Esc","Backspace","Tab","Space","Minus","Equal","[","]","Backslash",null,"Semicolon","Quote","Grave","Comma","Period","Slash","Caps Lock"]);
  group("Function",58,Array.from({length:12},(_,i)=>"F"+(i+1)));
  group("Navigation",70,["Print Screen","Scroll Lock","Pause","Insert","Home","Page Up","Delete","End","Page Down","Right","Left","Down","Up"]);
  group("Numpad",83,["Num Lock",...[... "/*-+"].map(x=>"Pad "+x),"Pad Enter",...[..."1234567890."].map(x=>"Pad "+x)]);
  group("Modifiers",224,["Left Ctrl","Left Shift","Left Alt","Left GUI","Right Ctrl","Right Shift","Right Alt","Right GUI"]);
  $("assignment").append(...groups);
  const label = n => names.get(n) ?? (n===0 ? "Disabled" : "QMK 0x"+n.toString(16).padStart(4,"0"));
  let target, meta, keys, caps=[], mode, selection, undo, plan, testing=false, epoch=0;
  const seen = new Set();
  const layer = () => Number($("layer").value);
  let base=null;
  const known=new Map();
  function showLabels() {
    caps.forEach((cap,i)=>{
      const code=known.get(layer()*keys.length+i);
      const text=mode==="edit" && names.has(code) ? label(code) : cap.dataset.legend;
      cap.textContent=text.length>5 ? text.slice(0,4)+"…" : text;
    });
  }
  const layerName = i => base===null ? "Layer "+i :
    ["Mac","Mac + Fn","Windows","Windows + Fn","Side lights · Fn + M"][i] ?? "Extra "+i;
  function hint() {
    const i=layer();
    $("layerHint").textContent=base===null ? "Check your firmware’s layer order before saving." :
      i===base ? layerName(base)+" · Normal key presses" :
      i===base+1 ? "Hold Fn while pressing the key." :
      i<4 ? "Switch to "+layerName(i-i%2)+(i%2?" and hold Fn":"")+" to use these keys." :
      "Special layer · Does not change normal key presses.";
  }
  function system(value) {
    const next=value===0xa1?2:value===0xa2?0:null;
    if(next===base) return;
    base=next;
    if(target) hint();
  }
  const address = index => [Math.floor(index/keys.length),...keys[index%keys.length].slice(5)];
  const editable = n => names.has(n) || n===0;
  const allowed = (index,n) => names.has(n) && (n!==1 || index>=keys.length);
  async function read(index) {
    const code = (await exchange(target,4,...address(index),255,255)).getUint16(4);
    if (code===65535) throw Error("Keymap read unsupported.");
    return code;
  }
  async function write(index,from,to) {
    if (await read(index)!==from) throw Error("Key changed. Read again.");
    await exchange(target,5,...address(index),to>>8,to&255);
    if (await read(index)!==to) throw Error("Write could not be verified.");
  }
  function task(action) {
    if (busy) return note("Keyboard busy. Try again.");
    const id=epoch;
    return run(async t=>{
      if (target!==t) return;
      $("work").inert=$("tools").inert=board.inert=true;
      try { await action(); }
      catch(e) { if(id===epoch) { clearSelection(); note(e.message); } }
      finally { $("work").inert=$("tools").inert=board.inert=false; }
    });
  }
  function clearSelection() {
    hint();
    selection=null;
    caps.forEach(c=>c.classList.remove("selected"));
    $("assignment").value="";
    $("assignment").disabled=$("writeKey").disabled=true;
    $("undoKey").disabled=!undo;
    groups[0].disabled=layer()===0;
    note("Select a key to read its assignment.");
  }
  function select(index,code) {
    clearSelection();
    known.set(index,code);
    showLabels();
    const cap=caps[index%keys.length];
    cap.classList.add("selected");
    selection={index,code};
    $("assignment").disabled=!editable(code);
    $("assignment").value=code;
    note(cap.title+" → "+label(code)+(editable(code)?"":" · Protected assignment"));
  }
  $("assignment").onchange=()=>{
    const n=Number($("assignment").value);
    $("writeKey").disabled=!selection || n===selection.code || !allowed(selection.index,n);
    if(selection) note(caps[selection.index%keys.length].title+" · "+label(selection.code)+" → "+label(n));
  };
  $("layer").onchange=()=>{clearSelection();showLabels();};
  $("writeKey").onclick=()=>task(async()=>{
    const {index,code}=selection, n=Number($("assignment").value);
    if (!editable(code) || !allowed(index,n) || n===code) return;
    await write(index,code,n);
    undo={index,code,n};
    select(index,n);
    note("Verified on "+layerName(layer())+" · "+caps[index%keys.length].title+" → "+label(n));
  });
  $("undoKey").onclick=()=>task(async()=>{
    const {index,code,n}=undo;
    await write(index,n,code);
    undo=null;
    $("layer").value=address(index)[0];
    select(index,code);
    note("Restored "+label(code));
  });

  async function snapshot() {
    const codes=[];
    for(let i=0;i<keys.length*meta.layers;i++) {
      if(i%20===0) note("Reading "+(i+1)+" / "+keys.length*meta.layers);
      codes.push(await read(i));
    }
    if (!codes.some(n=>n>1 && n<256)) throw Error("No usable keymap returned.");
    return codes;
  }
  function download(codes) {
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([JSON.stringify({...meta,codes})],{type:"application/json"}));
    a.download=identify(target).name+"-"+Date.now()+".json";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  function discard() { plan=null; $("restoreMap").hidden=true; }
  $("exportMap").onclick=()=>task(async()=>{
    discard();
    download(await snapshot());
    note(meta.layers+" layers exported.");
  });
  $("importMap").onclick=()=>{ discard(); $("mapFile").value=""; $("mapFile").click(); };
  $("mapFile").onchange=()=>task(async()=>{
    discard();
    const file=$("mapFile").files[0];
    if(!file || file.size>100000) throw Error("Select a Companion keymap JSON.");
    const data=JSON.parse(await file.text());
    if(!data || Object.keys(meta).some(k=>data[k]!==meta[k]) ||
       !Array.isArray(data.codes) || data.codes.length!==keys.length*meta.layers ||
       data.codes.some(n=>!Number.isInteger(n)||n<0||n>65535)) throw Error("Incompatible keymap or firmware.");
    const before=await snapshot(), changes=[];
    data.codes.forEach((n,i)=>{
      if(n===before[i]) return;
      if(!editable(before[i]) || !(allowed(i,n)||n===0)) throw Error("Protected keys differ. Restore cancelled.");
      changes.push(i);
    });
    if (!data.codes.slice(0,keys.length).some(n=>n>=4 && n<=56)) throw Error("No typing keys on base layer.");
    if(!changes.length) return note("Keymap already matches.");
    plan={before,changes,after:data.codes};
    $("restoreMap").hidden=false;
    note(changes.length+" changes · "+changes.slice(0,4).map(i=>"L"+address(i)[0]+" "+label(before[i])+" → "+label(data.codes[i])).join(", ")+(changes.length>4?" …":""));
  });
  $("restoreMap").onclick=()=>task(async()=>{
    if(!plan || !confirm("Save current keymap to Downloads and overwrite "+plan.changes.length+" assignments? Keep USB connected.")) return;
    const {before,changes,after}=plan;
    discard();
    download(before);
    known.clear();
    undo=null;
    let done=0;
    try {
      for(const i of changes) {
        note("Restoring "+(done+1)+" / "+changes.length);
        await write(i,before[i],after[i]);
        done++;
      }
      note(done+" assignments verified.");
    } catch(e) { throw Error(done+" verified. Partial restore possible. Check the backup. "+e.message); }
  });
  const aliases = {Esc:"Escape",Del:"Delete",Backsp:"Backspace",Caps:"CapsLock",PageDn:"PageDown",PgDn:"PageDown",PageUP:"PageUp",END:"End",HOME:"Home",INS:"Insert",Ins:"Insert",Print:"PrintScreen",PRT:"PrintScreen",Lock:"ScrollLock",Mute:"AudioVolumeMute",Num:"NumLock","↑":"ArrowUp","↓":"ArrowDown","←":"ArrowLeft","→":"ArrowRight","~`":"Backquote","_-":"Minus","+=":"Equal","{[":"BracketLeft","}]":"BracketRight","|\\":"Backslash",":":"Semicolon",'"':"Quote","<,":"Comma",">.":"Period","?/":"Slash","/":"NumpadDivide","*":"NumpadMultiply","-":"NumpadSubtract","+":"NumpadAdd",".":"NumpadDecimal"};
  function physical([x,y,w,h,k]) {
    if (/^[A-Z]$/.test(k)) return "Key"+k;
    if (/^\d$/.test(k)) return "Numpad"+k;
    if (/^.[0-9]$/.test(k)) return "Digit"+k[1];
    if(k==="Enter" && h>1) return "NumpadEnter";
    const modifier={Shift:"Shift",Ctrl:"Control",Opt:"Alt",Cmd:"Meta"}[k];
    return modifier ? modifier+(x<5?"Left":"Right") : aliases[k]||k;
  }
  function stop() {
    testing=false;
    $("startTest").textContent="Start test";
    caps.forEach(c=>c.classList.remove("down"));
  }
  function clearTest() {
    seen.clear();
    caps.forEach(c=>c.classList.remove("hit","down"));
    note(testing?"Press a key.":"");
  }
  function handle(e) {
    if(!testing) return;
    if((e.code==="Tab" && e.target!==board) || (e.target.tagName==="BUTTON" && ["Space","Enter"].includes(e.code))) return;
    e.preventDefault();
    const cap=caps.find(c=>c.dataset.code===e.code);
    if(cap) cap.classList.toggle("down",e.type==="keydown");
    if(e.type==="keyup" || e.repeat) return;
    seen.add(e.code);
    cap?.classList.add("hit");
    note(e.code+" · "+seen.size+" distinct codes");
    if(e.code==="Escape") stop();
  }
  window.addEventListener("keydown",handle);
  window.addEventListener("keyup",handle);
  window.addEventListener("blur",stop);
  $("startTest").onclick=()=>{
    if(testing) return stop();
    testing=true;
    $("startTest").textContent="Stop test";
    board.tabIndex=-1;
    board.focus();
    note("Press a key.");
  };
  $("resetTest").onclick=()=>{clearTest();if(testing) board.focus();};
  function switchMode(next) {
    stop(); clearTest(); discard(); clearSelection();
    mode=next;
    showLabels();
    for(const name of ["edit","test","backup"]) {
      $(name+"Pane").hidden=name!==mode;
      $(name+"Mode").setAttribute("aria-pressed",String(name===mode));
    }
    if(mode!=="edit") note("");
    caps.forEach((c,i)=>{
      if(mode==="edit") {
        c.tabIndex=0;
        c.setAttribute("role","button");
        c.setAttribute("aria-label",c.title+" · "+(i+1));
      } else {
        c.removeAttribute("role");
        c.removeAttribute("tabindex");
      }
    });
  }
  for(const name of ["edit","test","backup"]) $(name+"Mode").onclick=()=>switchMode(name);
  function reset() {
    known.clear();
    base=null;
    epoch++;
    stop(); discard();
    target=undo=selection=null;
    caps.forEach(c=>{
      c.textContent=c.dataset.legend;
      c.onclick=c.onkeydown=null;
      c.classList.remove("selected","hit","down");
      c.removeAttribute("role");
      c.removeAttribute("tabindex");
    });
    caps=[];
    $("tools").hidden=$("work").hidden=true;
  }
  function open(t,version,layers) {
    target=t;
    keys=layouts[t.productId];
    meta={format:"nuphy-ansi-1",pid:t.productId,version,layers,matrix:keys.map(k=>k.slice(5).join(".")).join(",")};
    caps=[...board.children];
    caps.forEach((c,i)=>{
      c.dataset.code=physical(keys[i]);
      if(!c.textContent && !c.classList.contains("knob")) c.textContent=c.title.length>4?c.title.slice(0,3):c.title;
      c.dataset.legend=c.textContent;
      c.onclick=()=>{
        if(mode!=="edit") return;
        task(async()=>{
          clearSelection();
          const index=layer()*keys.length+i;
          const n=await read(index);
          if(t===target) select(index,n);
        });
      };
      c.onkeydown=e=>{
        if(mode==="edit" && ["Enter"," "].includes(e.key)) { e.preventDefault(); if(!e.repeat)c.click(); }
      };
    });
    const supported=version>=9 && version<=13 && layers>0 && layers<=32;
    $("editMode").hidden=$("backupMode").hidden=!supported;
    $("layer").replaceChildren();
    if(supported) for(let i=0;i<layers;i++) $("layer").add(new Option(layerName(i),i));
    if(supported && base!==null && base<layers) $("layer").value=base;
    $("tools").hidden=$("work").hidden=false;
    switchMode(supported?"edit":"test");
  }
  return {open,reset,system};
})();
