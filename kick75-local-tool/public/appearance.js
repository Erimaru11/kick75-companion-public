(() => {
  const system = matchMedia("(prefers-color-scheme: dark)");
  let choice = "auto";
  try { choice = localStorage.getItem("kick75.theme") || choice; } catch {}
  function apply() {
    document.documentElement.dataset.theme = choice === "auto" ? (system.matches ? "dark" : "light") : choice;
  }
  apply();
  system.addEventListener("change", apply);
  document.addEventListener("DOMContentLoaded", () => {
    const picker = document.querySelector("#theme");
    picker.value = choice;
    picker.onchange = () => {
      choice = picker.value;
      apply();
      try { localStorage.setItem("kick75.theme", choice); } catch { picker.title = "Theme for this tab only"; }
    };
  });
})();
