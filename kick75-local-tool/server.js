const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const PORT = Number(process.env.PORT || 41775);
const ROOT_DIR = __dirname;
const PROFILE_DIR = path.join(ROOT_DIR, "profiles");
const PROFILE_FILE = path.join(PROFILE_DIR, "default.json");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");

const MODE_OPTIONS = [
  { value: "RGB_MATRIX_SOLID_COLOR", label: "Solid Color" },
  { value: "RGB_MATRIX_BREATHING", label: "Breathing" },
  { value: "RGB_MATRIX_CYCLE_ALL", label: "Cycle All" },
  { value: "RGB_MATRIX_CYCLE_LEFT_RIGHT", label: "Cycle Left / Right" },
  { value: "RGB_MATRIX_CYCLE_UP_DOWN", label: "Cycle Up / Down" },
  { value: "RGB_MATRIX_RAINBOW_MOVING_CHEVRON", label: "Rainbow Moving Chevron" },
  { value: "RGB_MATRIX_CYCLE_OUT_IN", label: "Cycle Out / In" },
  { value: "RGB_MATRIX_CYCLE_OUT_IN_DUAL", label: "Cycle Out / In Dual" },
  { value: "RGB_MATRIX_CYCLE_PINWHEEL", label: "Cycle Pinwheel" },
  { value: "RGB_MATRIX_CYCLE_SPIRAL", label: "Cycle Spiral" },
  { value: "RGB_MATRIX_RAINBOW_BEACON", label: "Rainbow Beacon" },
  { value: "RGB_MATRIX_RAINBOW_PINWHEELS", label: "Rainbow Pinwheels" },
  { value: "RGB_MATRIX_RAINDROPS", label: "Raindrops" },
  { value: "RGB_MATRIX_JELLYBEAN_RAINDROPS", label: "Jellybean Raindrops" },
  { value: "RGB_MATRIX_HUE_BREATHING", label: "Hue Breathing" },
  { value: "RGB_MATRIX_HUE_PENDULUM", label: "Hue Pendulum" },
  { value: "RGB_MATRIX_HUE_WAVE", label: "Hue Wave" },
  { value: "RGB_MATRIX_TYPING_HEATMAP", label: "Typing Heatmap" },
  { value: "RGB_MATRIX_DIGITAL_RAIN", label: "Digital Rain" },
  { value: "RGB_MATRIX_SOLID_REACTIVE_SIMPLE", label: "Reactive Simple" },
  { value: "RGB_MATRIX_SOLID_REACTIVE", label: "Reactive" },
  { value: "RGB_MATRIX_SOLID_REACTIVE_WIDE", label: "Reactive Wide" },
  { value: "RGB_MATRIX_SOLID_REACTIVE_MULTIWIDE", label: "Reactive Multiwide" },
  { value: "RGB_MATRIX_SOLID_REACTIVE_CROSS", label: "Reactive Cross" },
  { value: "RGB_MATRIX_SOLID_REACTIVE_MULTICROSS", label: "Reactive MultiCross" },
  { value: "RGB_MATRIX_SOLID_REACTIVE_NEXUS", label: "Reactive Nexus" },
  { value: "RGB_MATRIX_SOLID_REACTIVE_MULTINEXUS", label: "Reactive MultiNexus" },
  { value: "RGB_MATRIX_SPLASH", label: "Splash" },
  { value: "RGB_MATRIX_MULTISPLASH", label: "MultiSplash" },
  { value: "RGB_MATRIX_SOLID_SPLASH", label: "Solid Splash" },
  { value: "RGB_MATRIX_SOLID_MULTISPLASH", label: "Solid MultiSplash" }
];

const SCHEMA = [
  {
    key: "KICK75_LINK_TIMEOUT_SECONDS",
    label: "Link timeout",
    min: 30,
    max: 600,
    defaultValue: 120,
    type: "number"
  },
  {
    key: "KICK75_IDLE_SLEEP_MINUTES",
    label: "Idle sleep",
    min: 1,
    max: 240,
    defaultValue: 6,
    type: "number"
  },
  {
    key: "KICK75_DISCONNECT_SLEEP_SECONDS",
    label: "Disconnect sleep",
    min: 5,
    max: 600,
    defaultValue: 60,
    type: "number"
  },
  {
    key: "KICK75_DEFAULT_RGB_MATRIX_MODE",
    label: "Default RGB mode",
    defaultValue: "RGB_MATRIX_CYCLE_LEFT_RIGHT",
    options: MODE_OPTIONS.map((option) => option.value),
    type: "enum"
  },
  {
    key: "KICK75_DEFAULT_RGB_SPEED",
    label: "Default RGB speed",
    min: 0,
    max: 255,
    defaultValue: 180,
    type: "number"
  },
  {
    key: "KICK75_DEFAULT_RGB_HUE",
    label: "Default RGB hue",
    min: 0,
    max: 255,
    defaultValue: 255,
    type: "number"
  },
  {
    key: "KICK75_DEFAULT_RGB_SAT",
    label: "Default RGB saturation",
    min: 0,
    max: 255,
    defaultValue: 255,
    type: "number"
  },
  {
    key: "KICK75_DEFAULT_RGB_BRIGHTNESS",
    label: "Default RGB brightness",
    min: 0,
    max: 255,
    defaultValue: 160,
    type: "number"
  }
];

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function findFirmwareRoot() {
  const envPath = process.env.KICK75_QMK_ROOT;
  if (envPath) {
    const resolved = path.resolve(envPath);
    if (fs.existsSync(resolved)) {
      return resolved;
    }
  }

  const direct = path.join(path.dirname(ROOT_DIR), "qmk_firmware-20260111");
  if (fs.existsSync(direct)) {
    return direct;
  }

  const parent = path.dirname(ROOT_DIR);
  const matches = fs
    .readdirSync(parent, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name.startsWith("qmk_firmware"))
    .map((entry) => path.join(parent, entry.name));

  return matches[0] || null;
}

function getConfigPath() {
  const firmwareRoot = findFirmwareRoot();
  if (!firmwareRoot) {
    return null;
  }

  return path.join(
    firmwareRoot,
    "keyboards",
    "nuphy",
    "kick75",
    "ansi",
    "kick75_local_config.h"
  );
}

function parseHeader(text) {
  const values = {};

  for (const field of SCHEMA) {
    const regex = new RegExp(`^#define\\s+${field.key}\\s+(.+)$`, "m");
    const match = text.match(regex);
    if (!match) {
      values[field.key] = field.defaultValue;
      continue;
    }

    const rawValue = match[1].trim();
    values[field.key] = field.type === "number" ? Number(rawValue) : rawValue;
  }

  return values;
}

function readConfig() {
  const configPath = getConfigPath();
  if (!configPath || !fs.existsSync(configPath)) {
    return {
      firmwareRoot: findFirmwareRoot(),
      configPath,
      values: Object.fromEntries(SCHEMA.map((field) => [field.key, field.defaultValue]))
    };
  }

  const text = fs.readFileSync(configPath, "utf8");
  return {
    firmwareRoot: findFirmwareRoot(),
    configPath,
    values: parseHeader(text)
  };
}

function validateConfig(inputValues) {
  const nextValues = {};

  for (const field of SCHEMA) {
    const rawValue = inputValues[field.key];

    if (field.type === "number") {
      const numericValue = Number(rawValue);
      if (!Number.isFinite(numericValue)) {
        throw new Error(`${field.label} must be a number.`);
      }
      if (numericValue < field.min || numericValue > field.max) {
        throw new Error(`${field.label} must stay between ${field.min} and ${field.max}.`);
      }
      nextValues[field.key] = Math.round(numericValue);
    } else if (field.type === "enum") {
      if (!field.options.includes(rawValue)) {
        throw new Error(`${field.label} has an unsupported value.`);
      }
      nextValues[field.key] = rawValue;
    }
  }

  return nextValues;
}

function writeConfig(nextValues) {
  const configPath = getConfigPath();
  if (!configPath || !fs.existsSync(configPath)) {
    throw new Error("Kick75 local config file was not found next to this app.");
  }

  let text = fs.readFileSync(configPath, "utf8");
  for (const field of SCHEMA) {
    const replacement = `#define ${field.key} ${nextValues[field.key]}`;
    const regex = new RegExp(`^#define\\s+${field.key}\\s+.+$`, "m");
    text = text.replace(regex, replacement);
  }

  fs.writeFileSync(configPath, text, "utf8");
}

function readProfile() {
  if (!fs.existsSync(PROFILE_FILE)) {
    return null;
  }

  return JSON.parse(fs.readFileSync(PROFILE_FILE, "utf8"));
}

function writeProfile(values) {
  ensureDir(PROFILE_DIR);
  fs.writeFileSync(
    PROFILE_FILE,
    JSON.stringify(
      {
        savedAt: new Date().toISOString(),
        values
      },
      null,
      2
    ),
    "utf8"
  );
}

function json(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function serveFile(res, filePath) {
  const ext = path.extname(filePath);
  const contentTypeMap = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".ico": "image/x-icon"
  };
  const contentType = contentTypeMap[ext] || "text/plain; charset=utf-8";

  res.writeHead(200, { "Content-Type": contentType });
  fs.createReadStream(filePath).pipe(res);
}

function handleApi(req, res, pathname) {
  if (req.method === "GET" && pathname === "/api/state") {
    const configState = readConfig();
    json(res, 200, {
      config: configState.values,
      configPath: configState.configPath,
      firmwareRoot: configState.firmwareRoot,
      modeOptions: MODE_OPTIONS,
      profile: readProfile(),
      schema: SCHEMA
    });
    return;
  }

  if (req.method === "POST" && pathname === "/api/config") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      try {
        const payload = JSON.parse(body || "{}");
        const nextValues = validateConfig(payload.values || {});
        writeConfig(nextValues);
        if (payload.saveProfile) {
          writeProfile(nextValues);
        }
        json(res, 200, {
          ok: true,
          message: "Firmware config updated.",
          config: readConfig().values
        });
      } catch (error) {
        json(res, 400, {
          ok: false,
          message: error.message
        });
      }
    });
    return;
  }

  if (req.method === "POST" && pathname === "/api/profile") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      try {
        const payload = JSON.parse(body || "{}");
        const nextValues = validateConfig(payload.values || {});
        writeProfile(nextValues);
        json(res, 200, {
          ok: true,
          message: "Profile saved.",
          profile: readProfile()
        });
      } catch (error) {
        json(res, 400, {
          ok: false,
          message: error.message
        });
      }
    });
    return;
  }

  res.writeHead(404);
  res.end("Not found");
}

const server = http.createServer((req, res) => {
  const requestUrl = new URL(req.url, `http://${req.headers.host}`);
  const { pathname } = requestUrl;

  if (pathname.startsWith("/api/")) {
    handleApi(req, res, pathname);
    return;
  }

  const targetFile = pathname === "/" ? "index.html" : pathname.slice(1);
  const filePath = path.join(PUBLIC_DIR, targetFile);
  if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath)) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }

  serveFile(res, filePath);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Kick75 local tool running at http://127.0.0.1:${PORT}`);
  console.log(`Firmware root: ${findFirmwareRoot() || "not found"}`);
});

server.on("error", (error) => {
  if (error && error.code === "EADDRINUSE") {
    console.error(`Kick75 local tool is already running at http://127.0.0.1:${PORT}`);
    process.exit(0);
  }

  throw error;
});
