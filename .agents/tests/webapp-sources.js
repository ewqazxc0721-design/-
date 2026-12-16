const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..", "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

function readAppScripts(){
  return [read("training-plan-view.js"), read("training-controls.js"), read("training-records.js"), read("training-app.js")].join("\n");
}

function readAppBeforeDom(){
  const script = readAppScripts();
  const boot = script.indexOf('// Bind app controls after the feature shell is present.');
  if(boot < 0) throw new Error("App DOM bindings were not found");
  return script.slice(0, boot);
}

function readPageWithAssets(){
  return [read("index.html"), read("training-feature-shell.js"), read("training-app.css"), readAppScripts()].join("\n");
}

module.exports = { read, readAppBeforeDom, readAppScripts, readPageWithAssets };

// Independent historical doses keep regression scenarios stable when the current template changes.
const historicalPlan = JSON.stringify({version:1, days:["周一","周二","周三","周四","周五","周六","周日"].map((day,i)=>({
  day, focus:i===6?"休息 / 恢复":"训练", protein:"",
  items: [
    ["侧平举 4组 × 15–20次","俯卧撑 3组 × 10次"],
    ["引体向上 4组 × 5次","弹力绳划船 3组 × 12次","单臂哑铃划船 4组 × 每侧12–15次"],
    ["快走 20分钟"],
    ["标准俯卧撑 4组 × 12次","引体向上 4组 × 5次","窄距俯卧撑 3组 × 10次","反向卷腹 3组 × 15次","侧平举 4组 × 15–20次"],
    ["划船 3组 × 12次"],["深蹲 3组 × 12次"],
    ["散步 20分钟","拉伸 10分钟","记录体重","多吃，多睡"]
  ][i]
}))});
module.exports.historicalPlan = historicalPlan;
module.exports.readWeeklyPlan = filename => JSON.parse(fs.readFileSync(filename, "utf8").replace(/^\uFEFF/, ""));
