const fs = require("node:fs");
const path = require("node:path");
const out = path.join(__dirname, ".build/pages");
const site = ["index.html", "companion.js", "styles.css", "layouts.js", "editor.js", "release.js"];
for (const file of [...site, "appearance.js", "models.js", "history.js", "side.js", "icons/usb.svg"]) {
  const dir = site.includes(file) ? "pages" : "kick75-local-tool/public";
  fs.mkdirSync(path.dirname(path.join(out, file)), { recursive: true });
  fs.copyFileSync(path.join(__dirname, dir, file), path.join(out, file));
}
