const releaseInfo = (() => {
  const version = "v0.1.0-beta";
  const get = id => document.getElementById(id);
  const repo = "https://github.com/Erimaru11/kick75-companion-public";
  // Only list published, tested community releases. Match exact predecessor
  // formats and product ID. Never compare a vendor build to a diagnostic ID.
  const released = [];
  let details;
  get("webVersion").textContent = version;
  get("guideButton").onclick = () => get("guide").showModal();
  get("supportFile").onclick = () => {
    const file = new Blob([JSON.stringify(details,null,2)],{type:"application/json"});
    const a=document.createElement("a");
    a.download="nuphy-device-details.json";
    a.href=URL.createObjectURL(file);
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  function show(model,via,layers,format) {
    details={companion:version,webHID:Boolean(navigator.hid),model:model?.name??null,
      productId:model?.productId??null,via:via??null,layers:layers??null,diagnosticFormat:format??null};
    const link=get("firmwareNotes");
    link.hidden=true;
    link.removeAttribute("href");
    const update=released.find(item=>format && item.pid===model?.productId && item.from.includes(format));
    get("firmwareHeading").textContent=model ? model.name+" firmware" : "Keyboard firmware";
    let text="Kick75 ANSI QMK only · D3 is an optional test build. No firmware change is needed for basic editing.";
    if(model) text="This keyboard does not report a comparable firmware version. Check with NuPhy for updates.";
    if(format) text=format==="D3" ? "D3 detected · Test build. We’re tracking sleep, battery drain and side lights." :
      format+" detected. D3 adds side lighting and is still in testing.";
    if(!model || model.productId===0x32d5) {
      link.href=repo+"/releases/tag/v0.1.0-beta";
      link.textContent="D3 test build and installation guide ↗";
      link.hidden=false;
    }
    if(update) {
      link.textContent="Review update ↗";
      text="Community update available · "+update.name+". Back up your keymap and check the hardware revision first.";
      link.href=repo+"/releases/tag/"+encodeURIComponent(update.tag);
      link.hidden=false;
    }
    get("firmwareNews").textContent=text;
  }
  show();
  return {show};
})();
