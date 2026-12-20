const fs = require("node:fs");
const path = require("node:path");
const out = path.join(__dirname, ".build/pages");
for (const file of ["index.html", "companion.js", "styles.css", "appearance.js", "models.js", "history.js", "icons/usb.svg"]) {
  const dir = ["index.html", "companion.js", "styles.css"].includes(file) ? "pages" : "kick75-local-tool/public";
  fs.mkdirSync(path.dirname(path.join(out, file)), { recursive: true });
  fs.copyFileSync(path.join(__dirname, dir, file), path.join(out, file));
}
