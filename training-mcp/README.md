# 训练记录 MCP

[本机连接与周计划](https://ewqazxc0721-design.github.io/-/mcp.html) · [逐组记录与倒计时](https://ewqazxc0721-design.github.io/-/?mcp=1) · [返回训练网页项目](../README.md)

在 Codex 中说「把今天的锤式弯举改成 3 组，每组 10 次」或「补记昨天做的 15 次俯卧撑」。服务通过 stdio 接收指令，由已配对的训练网页核对日期、计划和记录，网页沿用当前账号同步到云端。

## 首次安装

以下命令使用 Windows PowerShell、Git、Node.js 22 及以上版本和 Codex CLI。已下载完整仓库时直接进入其中的 `training-mcp` 目录，跳过克隆命令。

```powershell
git clone --depth 1 https://github.com/ewqazxc0721-design/-.git training-tracker
Set-Location -LiteralPath 'training-tracker/training-mcp'
npm.cmd ci --ignore-scripts
npm.cmd test
```

测试使用隔离训练数据，并通过 stdio 核对六个工具。测试不需要网页登录。接下来在同一目录中注册服务。

```powershell
$node = (Get-Command node.exe).Source
$server = (Resolve-Path -LiteralPath './server.mjs').Path
codex mcp add training-local -- $node $server
codex mcp get training-local
```

若已注册 `training-local`，先用 `codex mcp get training-local` 核对现有路径。保持安装目录位置不变。其他支持 stdio 的客户端可将 `command` 设为 Node 可执行文件的绝对路径，`args` 只填一个 `server.mjs` 绝对路径。配置不会自动复制到 Dot。

## 配对与检查

1. 在同一台电脑的内置浏览器打开[训练网页](https://ewqazxc0721-design.github.io/-/)，用 GitHub 登录并完成云同步。
2. 在同一个浏览器打开[本机连接页](https://ewqazxc0721-design.github.io/-/mcp.html)并保持前台。在上述目录运行 `npm.cmd run pair`。
3. 核对终端和网页显示的设备指纹。两者一致时点击「授权这台电脑」。在 3 分钟内完成操作。
4. 运行 `npm.cmd run verify`。它读取本周数据，有可编辑日期时还会预览一次修改并检查云端版本，整个过程不提交训练变更。
5. 在 Codex 新会话中试说「查看本周训练计划」。记录动作或控制计时器前，另开一个[训练控制页](https://ewqazxc0721-design.github.io/-/?mcp=1)。只保留一个控制页，避免多个计时器争用指令。

## 六个工具

| 工具 | 所需页面 | 功能 |
| --- | --- | --- |
| `training_week` | 本机连接页 | 读取上海时间本周一至周日的云端计划、有效训练组、打卡和本机差异 |
| `training_edit_day` | 本机连接页 | 替换本周今天或之后尚未开始的单日计划，保留长期模板 |
| `training_day` | 训练控制页 | 按日期读取动作、子动作、逐组数据及版本，支持 `search` 搜索动作库 |
| `training_health` | 训练控制页 | 单独授权后，只读本周已同步的体重和睡眠摘要 |
| `training_record` | 训练控制页 | 勾选、撤回、逐组记录、补记计划外动作或修正单组 |
| `training_timer` | 训练控制页 | 查询、设定、启动、暂停、继续、增减时间、重置或停铃 |

关闭对应页面会暂停响应。普通训练页不接收本机指令。可用以下命令单独检查计时器，命令只查询状态。

```powershell
'{"operation":"status"}' | node use.mjs timer
```

### 修改计划和记录

- 先同步有改动的设备。修改计划先用 `training_week` 读取 `revision`、`editable` 和 `lockReason`。提交完整的 `date`、`focus` 和 `items`。空数组表示休息日。登录生成的日历条目可以修改，保存时会重建当日动作和目标，保留备注和旧计划版本。已有打卡、部分训练进度或未结束的训练会话时会保护已有数据。回到训练页同步后查看。
- 记录动作先用 `training_day` 读取对应日期的 `revision`、计划行 `row`、子动作 `part` 和现有组。`check` 补齐计划组数，未提供的次数和重量留空。`uncheck` 会撤回整行及关联工作组。`replace` 替换该子动作的全部工作组，需传入所有要保留的组。
- `extra` 用 `exerciseKey` 或 `exerciseName` 补记额外动作。`correct` 用 `setId` 和一组数据更正，`remove` 按 `setId` 撤回单组。`sets` 数组中每组可填次数 `reps`、秒数 `seconds`、左右侧 `left` 和 `right`、外加总重量 `kg`。
- `training_edit_day` 和 `training_record` 默认提交。试运行务必显式传 `preview: true`。超时或冲突后先回读，避免重复记录。出现 `needs_confirmation` 时，在训练页核对实际完成量。

### 倒计时和周报

计时器操作包括 `status`、`set`、`start`、`pause`、`resume`、`adjust`、`reset`、`dismiss`。设定范围为 1 到 5999 秒，调整可用正负秒数。它控制当前电脑训练页里的倒计时，静音、媒体权限和后台限流可能影响响铃。

每周日 21 点的自动总结需要在客户端另行配置。`training_week` 只返回训练数据。需要在周报中加入体重和睡眠时，请单独授权并调用 `training_health`。授权失效或读取失败时，仅总结训练记录。

### 本周体重和睡眠

1. 在 iPhone 运行已配对的苹果健康快捷指令。打开[训练控制页](https://ewqazxc0721-design.github.io/-/?mcp=1)，确认已登录同一账号。
2. 在「工具 → 苹果健康」开启「本机 MCP 读取本周体重和睡眠」。此开关默认关闭，独立于 AI 教练授权。关闭开关、刷新或离开控制页、切换账号后授权失效。
3. 保持该页在前台，向助手明确提出「读取本周体重和睡眠」。旧版服务需先更新本机代码并重启 MCP 会话。网页填写本周反馈时直接使用已同步数据，无需运行本机服务或打开此开关。

`training_health` 无需参数，按上海时间从周一（`from`）统计到今天（`to`），返回有记录日期的体重（`weights`，单位 kg）、有效睡眠天数（`sleepDays`）、平均睡眠时长（`avgSleep`）和最晚入睡时间（`latestSleep`）。未记录的日期不计入平均值。缺少入睡时间时返回 `null`。本机助手获得的是苹果健康的同步摘要，不含网页反馈中的手动修改。

## 连接与隐私

- 服务处理请求时短暂监听 `127.0.0.1:18379`，只接受配置的训练网页来源。网页与服务通过 P-256 和 AES-GCM 交换消息。登录凭据留在浏览器中。
- 首次启动会在用户主目录的 `.training-local` 中生成设备密钥。请勿提交或分享该目录、浏览器存储、训练备份或命令输出中的个人记录。新浏览器配对后会替换旧授权。
- 连接超时先检查浏览器登录状态、配对状态、所需页面是否在前台以及本地网络访问权限。端口忙时等待上一次操作完成。仅检查服务是否可启动可运行 `node verify.mjs --list`。
- 停用时在连接页点击「断开并取消配对」，再运行 `codex mcp remove training-local` 移除 Codex 配置。该命令保留本地文件。

## 维护

本目录包含服务入口 `server.mjs`、命令行客户端 `use.mjs`、连接检查 `verify.mjs` 和 `test/` 中的隔离测试。测试依赖完整仓库。网页端入口和逻辑保留在根目录的 [mcp.html](../mcp.html)、[mcp-page.js](../mcp-page.js)、[mcp-week.js](../mcp-week.js) 和 [mcp-live.js](../mcp-live.js)。

改动训练网页中的动作匹配或计划解析后，在仓库根目录执行以下检查。`mcp-plan.js` 由生成脚本维护。

```powershell
node .agents/scripts/generate-mcp-plan.js
node .agents/scripts/run-full-regression.js
npm.cmd --prefix training-mcp test
```
