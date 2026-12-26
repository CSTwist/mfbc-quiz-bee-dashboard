import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DASHBOARD_DIR = path.resolve(__dirname, "..");

function buildVersionStamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-` +
    `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  );
}

const version = process.argv[2] || buildVersionStamp();
const updatedAt = new Date().toISOString();

// 1. Update version.json
const versionJsonPath = path.join(DASHBOARD_DIR, "version.json");
fs.writeFileSync(
  versionJsonPath,
  `${JSON.stringify({ version, updatedAt }, null, 2)}\n`,
  "utf8"
);

// 2. Update APP_VERSION in js/config.js
const configPath = path.join(DASHBOARD_DIR, "js", "config.js");
let configSrc = fs.readFileSync(configPath, "utf8");
if (!/export const APP_VERSION = "[^"]+";/.test(configSrc)) {
  throw new Error("Could not find APP_VERSION export in js/config.js");
}
configSrc = configSrc.replace(
  /export const APP_VERSION = "[^"]+";/,
  `export const APP_VERSION = "${version}";`
);
fs.writeFileSync(configPath, configSrc, "utf8");

// 3. Update styles.css and js/app.js query strings in index.html
const indexPath = path.join(DASHBOARD_DIR, "index.html");
let indexHtml = fs.readFileSync(indexPath, "utf8");
indexHtml = indexHtml
  .replace(/href="styles\.css(?:\?v=[^"]*)?"/, `href="styles.css?v=${version}"`)
  .replace(/src="js\/app\.js(?:\?v=[^"]*)?"/, `src="js/app.js?v=${version}"`);
fs.writeFileSync(indexPath, indexHtml, "utf8");

// 4. Stamp all relative ES module imports across js/*.js and syntax-check every file
const jsDir = path.join(DASHBOARD_DIR, "js");
const jsFiles = fs.readdirSync(jsDir).filter((f) => f.endsWith(".js")).sort();
const touchedJs = [];

for (const file of jsFiles) {
  const full = path.join(jsDir, file);
  const original = fs.readFileSync(full, "utf8");
  const stamped = original.replace(
    /(from\s+["']\.\/[a-zA-Z0-9._-]+\.js)(?:\?v=[^"']*)?(["'])/g,
    `$1?v=${version}$2`
  );
  if (stamped !== original) {
    fs.writeFileSync(full, stamped, "utf8");
    touchedJs.push(`js/${file}`);
  }
  execFileSync(process.execPath, ["--check", full], { stdio: "pipe" });
}

// 5. Update SW_VERSION in sw.js and syntax-check it
const swPath = path.join(DASHBOARD_DIR, "sw.js");
const extraTouched = [];
if (fs.existsSync(swPath)) {
  const swOriginal = fs.readFileSync(swPath, "utf8");
  if (!/const SW_VERSION = "[^"]+";/.test(swOriginal)) {
    throw new Error("Could not find SW_VERSION constant in sw.js");
  }
  const swStamped = swOriginal.replace(
    /const SW_VERSION = "[^"]+";/,
    `const SW_VERSION = "${version}";`
  );
  fs.writeFileSync(swPath, swStamped, "utf8");
  execFileSync(process.execPath, ["--check", swPath], { stdio: "pipe" });
  extraTouched.push("sw.js");
}

console.log(`BUMPED_VERSION=${version} files=${["version.json", "index.html", "js/config.js", ...touchedJs, ...extraTouched].join(",")}`);
