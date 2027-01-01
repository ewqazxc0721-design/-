# 一周训练记录（PWA 版）

这是一套适合手机浏览器和 iPhone 主屏幕使用的静态网页。

[功能与源码索引](./docs/webapp-function-map.md) · [训练计划](./docs/webapp-function-map.md#plan) · [AI 教练](./docs/webapp-function-map.md#coach) · [苹果健康](./docs/webapp-function-map.md#health) · [回归检查](./docs/webapp-function-map.md#checks)

在「计划 → 本周训练顺序 → 管理」选择「本周安排」或「每周默认」。选用另一天的模板可互换两天，选用未排期的模板会替换当前日，也可以拖动手柄排序。点「保存顺序」后生效。本周调整只影响本周，每周默认从下周起生效，实练记录留在原日期。

在「训练计划管理」点「新建」创建独立模板，点「管理」打开模板库。每个模板可编辑名称、训练重点、动作、组数、每组数量、预设器材和备注。删除使用中的模板前，先指定替代模板。

模板库支持选择一个或多个模板导入、导出。文件不包含每周顺序、模板 ID 或实际训练记录。导入时相同模板自动跳过，同名不同内容默认保留两份。新模板需要自行安排到训练日。

在「工具」点训练设置、AI 教练设置、云同步或苹果健康右侧的「设置」，即可打开对应卡片。

在「工具 → 存储管理 → 查看」可查看本机占用、待同步记录、草稿、最后同步时间和可清理缓存。登录并同步后，本机保留本周计划、模板、含今天在内最近 30 天的训练明细和更早的统计摘要。打开以前的日历时，网页会按月取回旧明细。清理只影响本机已经核对的缓存，云端历史保留。

断网时仍可打卡。重新联网后，已开启「工具 → 云同步（Supabase）→ 设置 → 自动同步」的设备会在网页运行时重试。关闭自动同步时请点「立即同步」。游客记录、未同步修改和训练草稿不会因超过 30 天而清理。首次升级请使用原网址、原浏览器和原账号，保留网站数据。详见[存储、迁移和恢复](./docs/storage-cache.md)。

在「动作库」的训练动作列表下方，点「我的器材 → 管理」添加器材和规格。记录组数时，「选择器材」设置当前组，「器材与次数」可逐组修改。点「×」保留本机草稿，点「取消记录」丢弃当前动作未保存的修改，点「保存组数」写入训练日志。

## 第一次定制训练计划

每次打开网页、从主屏幕冷启动或刷新时，哑铃动画下方会显示当前步骤和进度条。百分比按已完成的启动任务计算。等训练操作准备好后，页面会自动打开。关键资源加载失败或连续 12 秒没有进展时，可以点「重新加载」。如果训练操作已经就绪，只有云端核对超过 12 秒，可以点「先用本机记录」，让云端在后台继续核对。切换底部导航或从后台返回原页面时不会重播。

没有训练记录时，点击「定制训练计划」，或在教练聊天里输入「想练胸和背，每周练三天，只有哑铃」。也可以随时从「计划 → 训练计划管理 → 管理 → 找 AI 教练定制整周计划」进入。

核对目标、训练日、可用时间和器材。年龄、身高、体重都可以跳过。启用「工具 → AI 教练设置」并配置连接后，选择 AI 生成会把表单资料、要求和可用动作发给所设服务。修改时会附上草稿。没有配置时可选择本机方案，本机方案不使用身体指标或文字要求。

预览中点某天的「修改」调整动作、组数和每组数量，或填写「让 AI 修改方案」。点「确认采用为每周计划」后更新个人模板，本周已记录、正在训练和单独调整过的日期保留原安排。以后可点「修改已保存的定制计划」继续编辑。不要把密钥写进聊天或补充要求。

## 用 CLI 或 MCP 控制训练网页

[安装与配对指南](./training-mcp/README.md) · [本机连接与周计划](https://ewqazxc0721-design.github.io/-/mcp.html) · [训练控制页](https://ewqazxc0721-design.github.io/-/?mcp=1)

在 `training-mcp` 目录运行 `node cli.mjs --help`。CLI 直连已配对的网页，提供原来 16 个操作。连续控制时，AI 可以通过 [CLI 会话](./training-mcp/README.md#cli) 逐条发送命令，省去反复启动进程和等待网页轮询的时间。原 MCP 注册和配对仍可用。

可以从 Codex 查询动作库和个人纪录，管理器材、单日模板与本周顺序，预览和采用整周计划，暂存逐组数据、直接打卡、控制倒计时并查看预计剩余时间。读取体重和睡眠仍需单独授权。

通过[只读诊断页](https://ewqazxc0721-design.github.io/-/mcp.html?readonly=1)可对照本机和云端的训练数据，查看阻止同步的具体字段、可自动合并的教练反馈和同步预演结果。网页内的入口在「工具 → 云同步（Supabase）→ 设置 → 查看同步冲突详情」。

更新网站后还需更新本机 `training-mcp`、重新打开对应网页并重启正在使用的 CLI 或 MCP 会话。旧配对请在连接页点「授权已配对电脑使用新版训练功能」。整周计划需核对预览后确认采用。

## 文件说明

- `index.html`：主页面
- `manifest.webmanifest`：PWA 清单
- `sw.js`：离线缓存
- `icons/app-icon-192.png` / `icons/app-icon-512.png`：PWA 位图应用图标
- `icons/module/*.png`：独立居中的训练模块、拖动手柄和绑定状态切图
- `icons/ui/*.png`：独立居中的底部导航与完成状态切图
- `ui-icons.css`：全局切图图标样式
- `ai-companion.js` / `ai-companion.css`：AI 陪练前端
- `plan-modules.css`：每周模块编排和模块编辑样式
- `netlify/functions/realtime-session.mjs`：创建 OpenAI Realtime WebRTC 会话的安全服务端代理
- `supabase-cloud-sync.sql`：云同步数据表、索引与 RLS 权限配置

## 云同步配置

1. 新库先按 `supabase-cloud-sync.sql` 建表，再按[云同步 V2 部署说明](./docs/cloud-transport-v2.md)核验并启用 V2。已有 V2 的项目无需为 30 天缓存修改数据库。已有主档请勿重复运行旧建表脚本。
2. 在 Authentication → URL Configuration 中设置：
   - Site URL：`https://ewqazxc0721-design.github.io/-/`
   - Redirect URLs：添加 `https://ewqazxc0721-design.github.io/-/` 和 `https://ewqazxc0721-design.github.io/-/**`
3. 在 Authentication → Providers → GitHub 中启用 GitHub，并把 GitHub OAuth App 的回调地址设为：
   - `https://bzzbdchqrvwdaenydoqm.supabase.co/auth/v1/callback`

网页会在每次启动时恢复 Supabase 登录会话；GitHub OAuth 回跳后不需要预先开启自动同步。

## AI 陪练部署配置

以下配置适用于仓库保留的实时语音陪练模块。当前主站使用[文字教练](./docs/webapp-function-map.md#character-chat-and-ai-coach)，没有加载语音界面。仅在接入语音模块时，需要在 Netlify 的 Site configuration → Environment variables 中设置以下变量。

- `OPENAI_API_KEY`：OpenAI API Key，仅保存在 Netlify 服务端。
- `AI_COMPANION_ACCESS_TOKEN`：自己生成的随机访问码，建议至少 24 位。
- `OPENAI_REALTIME_MODEL`：可选，默认 `gpt-realtime-mini`。
- `OPENAI_REALTIME_VOICE`：可选，默认 `marin`。

接入语音前端后，客户端访问码与服务端的 `AI_COMPANION_ACCESS_TOKEN` 保持一致。不要把 `OPENAI_API_KEY` 填入网页或提交到 Git。

麦克风和 WebRTC 要求通过 HTTPS 访问。首次开始陪练时，浏览器会请求麦克风权限。

## GitHub Pages 部署

1. 新建一个 GitHub 仓库
2. 把这些文件上传到仓库根目录
3. 打开仓库 `Settings`
4. 进入 `Pages`
5. Source 选择 `Deploy from a branch`
6. Branch 选 `main`，文件夹选 `/root`
7. 保存后等待生成网址

生成后，你会得到类似：

`https://你的用户名.github.io/仓库名/`

## Netlify 部署

### 方法一：拖拽部署
1. 把整套文件放进一个文件夹
2. 打开 Netlify
3. 直接把文件夹拖进部署区域

### 方法二：连接 GitHub
1. 在 Netlify 选择 `Add new site`
2. 连接 GitHub 仓库
3. Build command 留空
4. Publish directory 留空或填 `/`
5. 直接部署

## iPhone 主屏幕使用方式

1. 用 Safari 打开部署后的固定网址
2. 点击“分享”
3. 选择“添加到主屏幕”
4. 以后都从主屏幕打开

## 很重要

不要从这些环境长期使用：
- 聊天里的网页预览
- 文件预览器
- 临时 HTML 打开器
- 会变化地址的在线预览链接

因为这类环境的本地存储不稳定，容易让记录看起来像丢失。

## 备份建议

网页已经带有：
- 导出所有记录（JSON）
- 导入记录（JSON）

建议每周导出一次备份。
