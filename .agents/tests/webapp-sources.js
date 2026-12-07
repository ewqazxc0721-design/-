const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..", "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

function readAppScripts(){
  return [read("training-plan-view.js"), read("training-app.js")].join("\n");
}

function readAppBeforeDom(){
  const script = readAppScripts();
  const boot = script.indexOf('document.querySelectorAll(".tab").forEach((btn) => {\n      btn.addEventListener("click"');
  if(boot < 0) throw new Error("App DOM bindings were not found");
  return script.slice(0, boot);
}

function readPageWithAssets(){
  return [read("index.html"), read("training-feature-shell.js"), read("training-app.css"), readAppScripts()].join("\n");
}

module.exports = { read, readAppBeforeDom, readAppScripts, readPageWithAssets };
