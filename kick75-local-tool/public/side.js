const sideLightsUI = (() => {
  const panel = document.getElementById("sideLights");
  panel.innerHTML = `
    <style>
      #sideLights[hidden],#sideLights [hidden]{display:none!important}
      #sideLights{margin:0 0 16px}
      #sideLights .sideRow{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:16px}
      #sideLights label{display:grid;gap:6px;flex:1 1 155px;font-size:14px}
      #sideLights input{width:100%;margin:0;accent-color:var(--ink)}
      #sideLights #sidePalette{display:flex;gap:8px;flex-wrap:wrap}
      #sidePalette button{min-width:0;width:26px;height:26px;padding:0;border:1px solid #8886;border-radius:50%}
      #sidePalette [aria-pressed=true]{outline:2px solid var(--ink);outline-offset:2px}
      #sideLights output{font-size:13px}
    </style>
    <div class="status-head"><h2>Side lights</h2><output id="sideStatus" aria-live="polite"></output></div>
    <div class="sideRow">
      <label>Effect<select id="sideMode"><option>Wave</option><option>Spectrum</option><option>Static</option><option>Breathing</option><option>Off</option></select></label>
      <label>Brightness <span><input id="sideLight" type="range" min="0" max="4"></span></label>
      <label>Speed <span><input id="sideSpeed" type="range" min="0" max="4"></span></label>
      <div id="sidePalette" role="group" aria-label="Side light colour"></div>
    </div>
    <div class="sideRow">
      <button class="ghost" id="sideRead">Reload</button>
      <button class="ghost" id="sideRevert">Revert to saved</button>
      <button class="ghost" id="sidePreview">Preview</button>
      <button id="sideSave">Save to keyboard</button>
    </div>`;
  const $ = id=>panel.querySelector("#side"+id);
  const palette = ["#f00","#ff4000","#ff0","#0f0","#0ff","#00f","#8000ff","#c0c0ff","linear-gradient(120deg,red,gold,lime,cyan,blue,violet)"];
  let deviceRef, request, schedule, saved, colour, rainbow, ready=false;
  const status = text=>$("Status").textContent=text;
  function paint() {
    const m=$("Mode").selectedIndex;
    $("Light").disabled=m===4;
    $("Speed").disabled=m===2 || m===4;
    $("Palette").hidden=m===1 || m===4;
    [...$("Palette").children].forEach((btn,i)=>{
      btn.hidden=i===8 && m!==0;
      btn.setAttribute("aria-pressed",String(i===(m===0 && rainbow ? 8 : colour)));
    });
    status("Unsaved");
  }
  ["Red","Orange","Yellow","Green","Cyan","Blue","Purple","Cool white","Rainbow"].forEach((name,i)=>{
    const b=document.createElement("button");
    b.title=name;
    b.setAttribute("aria-label",name);
    b.style.background=palette[i];
    b.onclick=()=>{rainbow=Number(i===8);if(!rainbow) colour=i;paint();};
    $("Palette").append(b);
  });
  for (const id of ["Mode","Light","Speed"]) $(id).oninput=paint;
  function draft() {
    const m=$("Mode").selectedIndex;
    return [m,$("Light").valueAsNumber,4-$("Speed").valueAsNumber,m===2||m===3?0:rainbow,colour];
  }
  function reset() {
    deviceRef=null;
    ready=false;
    panel.hidden=true;
    panel.inert=false;
  }
  async function perform(id=0) {
    const owner=deviceRef;
    panel.inert=true;
    try {
      const expected=id===-1?saved:draft();
      if(id) await request(7,id===24?24:23,[0xd3,...expected]);
      if(owner!==deviceRef) return;
      const r=await request(8,22,[]);
      if(owner!==deviceRef) return;
      const data=new Uint8Array(r.buffer,r.byteOffset,r.byteLength);
      if(data.length!==32 || data[0]!==8 || data[1]!==0 || data[2]!==22 || data[3]!==211 ||
          data.slice(4,14).some((n,i)=>n>[4,4,4,1,7][i%5])) throw Error("Invalid side light report");
      const live=Array.from(data.slice(4,9));
      saved=Array.from(data.slice(9,14));
      const temporary=live.some((n,i)=>n!==saved[i]);
      if(id && (expected.some((n,i)=>live[i]!==n) || (id===24 && temporary))) throw Error("Not verified · Read again");
      $("Mode").selectedIndex=live[0];
      $("Light").value=live[1];
      $("Speed").value=4-live[2];
      rainbow=live[3];
      colour=live[4];
      ready=true;
      paint();
      status(temporary?"Preview · not saved":id===24?"Saved":"Saved settings");
    } catch(e) { if(owner===deviceRef) status(e.message); }
    finally {
      if(owner===deviceRef) {
        panel.hidden=false;
        panel.inert=false;
        for(const name of ["Revert","Preview","Save"]) $(name).disabled=!ready;
      }
    }
  }
  for(const [name,id] of Object.entries({Read:0,Revert:-1,Preview:23,Save:24})) {
    $(name).onclick=()=>schedule(()=>perform(id)).catch(e=>status(e.message));
  }
  async function connect(owner,send,run) {
    if(deviceRef===owner) return;
    reset();
    deviceRef=owner;
    request=send;
    schedule=run;
    await perform();
  }
  return {connect,reset};
})();
