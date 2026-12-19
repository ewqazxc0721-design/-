# 训练网页功能与源码索引

[计划](#plan) · [打卡与组数](#sets) · [动作库](#library) · [记录](#history) · [工具](#tools) · [AI 教练](#coach) · [苹果健康](#health) · [本机 MCP](#mcp) · [云同步与备份](#storage) · [回归检查](#checks)

点击函数名或行号可跳到源码，悬停可看文件路径。定位基于 [`a3fbb6a`](https://github.com/ewqazxc0721-design/-/commit/a3fbb6a34c1c6bc4fc71d21f04b099162c451973)，对应 [**v2026.12.19-set-sync**](../training-app.js#L1)。源码改动后可按函数名重新定位。

| 想查的问题 | 先看这里 | 再看这里 |
| --- | --- | --- |
| 为什么下周没有沿用这周的换序？ | [默认模板和本周覆盖](#weekly-plan-json-snapshot) | [下拉互换、拖动与跨周](#weekly-modules-and-bound-recording) |
| 为什么打卡后日历、统计或肌肉图有差异？ | [组数与打卡写入](#simple-plan-set-records) | [日期和日志](#daily-log-v2-and-calendar) · [有效训练组](#training-details-muscle-statistics) |
| 周反馈里的数字来自哪里？ | [训练日志与手动修改](#weekly-record-history-and-summary) | [健康同步及授权](#health) |
| 教练说已记录，怎样确认是否写入？ | [聊天分流](#character-chat-and-ai-coach) | [记录授权与对账](#ai-record-protocol) · [回执和撤销](#capture-notifications-and-undo) |
| 如何改按钮、手势或首屏布局？ | [共用控件与页面入口](#static-app-shell-pwa) | [生成文件与检查命令](#checks) |
| 如何用 Codex 改计划、补记录或读健康数据？ | [本机 MCP 六个工具](#mcp) | [配对步骤](../training-mcp/README.md) |

<details>
<summary>按文件查找职责</summary>

| 负责内容 | 主要文件 |
| --- | --- |
| 网页启动和共用控件 | [index.html](../index.html) · [training-plan-view.js](../training-plan-view.js) · [training-feature-shell.js](../training-feature-shell.js) · [training-controls.js](../training-controls.js) · [sw.js](../sw.js) |
| 业务逻辑与数据 | [training-app.js](../training-app.js) 连接页面、计划和存储 · [training-core.js](../training-core.js) 计算组数和统计 · [training-records.js](../training-records.js) 处理写入、撤销和对账协议 |
| 交互和样式 | [training-ui.js](../training-ui.js) · [training-plan.css](../training-plan.css) · [training-app.css](../training-app.css) · [training-enhancements.css](../training-enhancements.css) |
| 计划编辑与媒体 | [plan-editor-ui.js](../plan-editor-ui.js) · [plan-editor.css](../plan-editor.css) · [exercise-media.js](../exercise-media.js) · [exercise-media.css](../exercise-media.css) |
| AI 教练 | [coach-panel.js](../coach-panel.js) 管理面板 · [coach-runtime.js](../coach-runtime.js) 分派命令与网络请求 · [coach-engine.js](../coach-engine.js) 解析训练和计算分析结果 |
| 苹果健康与云同步 | [apple-health.js](../apple-health.js) · [supabase-health.sql](../supabase-health.sql) · [supabase-cloud-sync.sql](../supabase-cloud-sync.sql) |
| 本机 MCP | [server.mjs](../training-mcp/server.mjs) · [mcp.html](../mcp.html) · [mcp-page.js](../mcp-page.js) · [mcp-week.js](../mcp-week.js) · [mcp-live.js](../mcp-live.js) |

</details>

<a name="static-app-shell-pwa"></a>

## 页面启动与共用控件

| 位置 | 源码入口 | 维护要点 |
| --- | --- | --- |
| 首屏与加载顺序 | [`index.html:16`](../index.html#L16)、[`startTrainingPlanPreview` L503](../training-plan-view.js#L503 "training-plan-view.js:503")、[`loadTrainingRuntime` L596](../training-plan-view.js#L596 "training-plan-view.js:596")、[`startTrainingApp` L15652](../training-app.js#L15652 "training-app.js:15652") | 先用本机数据绘制计划，再加载动作库、其余页面和交互。首屏代码由 [生成脚本](../.agents/scripts/generate-liquid-glass-functional.js#L58) 内嵌到两个 HTML 入口。 |
| 底部导航 | [`index.html:619`](../index.html#L619)、[`switchTab` L14600](../training-app.js#L14600 "training-app.js:14600") | 计划 `plan`、动作库 `library`、记录 `history`、工具 `tools`。前两页在主 HTML，后两页由 [`training-feature-shell.js:16`](../training-feature-shell.js#L16) 和 [`training-feature-shell.js:88`](../training-feature-shell.js#L88) 挂载。查记录页时使用 `history`。 |
| 液态滑动控件 | [`createLiquidDock` L11984](../training-app.js#L11984 "training-app.js:11984")、[`layoutNavigation` L12139](../training-app.js#L12139 "training-app.js:12139")、[`mount` L591](../training-ui.js#L591 "training-ui.js:591") | 底栏、星期条、肌肉分布、日志与统计、教练模式共用拖动和选择逻辑。检查按下、横拖、松手、取消、纵向滚动和键盘操作。 |
| 星期条 | [`dayWindowStart` L423](../training-plan-view.js#L423 "training-plan-view.js:423")、[`renderPlanTabs` L430](../training-plan-view.js#L430 "training-plan-view.js:430")、[`setActivePlanDay` L12167](../training-app.js#L12167 "training-app.js:12167")、[`index.html:593`](../index.html#L593) | 窄屏显示四天，从 600 CSS 像素起显示七天。边缘选中时显示相邻日期，手指平移可浏览整周。 |
| 顶部安全区 | [`training-plan-view.js:504`](../training-plan-view.js#L504)、[`index.html:318`](../index.html#L318) | iPhone 主屏幕模式在系统安全区上再留 24px。四页均没有随滚动开启的顶部模糊层。卡片和导航自身的玻璃效果独立。 |
| 按钮、图标与折叠 | [`training-plan.css:73`](../training-plan.css#L73)、[`training-app.css:10`](../training-app.css#L10)、[`renderStepIcon` L1](../training-feature-shell.js#L1 "training-feature-shell.js:1")、[`bindDefaultCollapsedCard` L10](../training-controls.js#L10 "training-controls.js:10")、[`bindDefaultCollapsedCards` L9090](../training-app.js#L9090 "training-app.js:9090") | 共用按钮外观与焦点样式。加减号共用居中 SVG。折叠状态由按钮和内容区共同维护。 |
| PWA 安装与离线 | [应用清单](../manifest.webmanifest)、[`training-app.js:15704`](../training-app.js#L15704)、[`sw.js:1`](../sw.js#L1)、[`sw.js:65`](../sw.js#L65) | 核对资源版本、预缓存清单和请求分流。动作媒体缓存独立于应用缓存。快捷指令下载绕过旧缓存。 |

<a name="plan"></a>

## 计划

页面顺序为 [训练计划](../index.html#L655) → [肌肉分布](../index.html#L1302) → [本周训练顺序](../index.html#L1312) → [训练计划管理](../index.html#L1316) → [本周打卡管理](../index.html#L1350)。

<a name="weekly-plan-json-snapshot"></a>

### 默认模板与本周生效计划

| 层级 | 源码入口 | 决定什么 |
| --- | --- | --- |
| 内置模板 | [`training-plan-view.js:17`](../training-plan-view.js#L17) `DEFAULT_PLAN_TEMPLATE`、[`materializeModuleDays` L173](../training-plan-view.js#L173 "training-plan-view.js:173") | 七个模块的动作、组数、每组数量、训练重点和蛋白安排由 `modules` 定义，星期顺序由 `schedule.moduleOrder` 指定。 |
| 已保存的长期模板 | [`getPlanTemplate` L210](../training-plan-view.js#L210 "training-plan-view.js:210")、[`normalizePlanTemplate` L183](../training-plan-view.js#L183 "training-plan-view.js:183")、[`setPlanTemplate` L11469](../training-app.js#L11469 "training-app.js:11469") | 优先读取 `gain-plan-template`，没有可用模板时回到内置值。已有账号可能有自己的模板。[每周训练 JSON](../每周训练json/) 是可导入资料。 |
| 当周安排 | [`getCurrentWeekRange` L384](../training-plan-view.js#L384 "training-plan-view.js:384")、[`isActivePlanOverride` L254](../training-plan-view.js#L254 "training-plan-view.js:254")、[`getPlanDays` L294](../training-plan-view.js#L294 "training-plan-view.js:294") | 以周一为起点，在长期模板上叠加当周有效的网页编辑、教练调整和换序。查看当前计划从这里开始。 |
| 当天日志快照 | [`getDateForPlanDayInCurrentWeek` L13903](../training-app.js#L13903 "training-app.js:13903")、[`buildPlanProgressItemsForDate` L5177](../training-app.js#L5177 "training-app.js:5177")、[`buildDailyLogShell` L5223](../training-app.js#L5223 "training-app.js:5223") | 按实际日期保存当天项目和进度。历史日期以对应日志为准，调整模板时保留已经做过的训练。 |

按 [默认顺序](../training-plan-view.js#L130) 查看七天的动作和训练量。

| 周一 | 周二 | 周三 | 周四 | 周五 | 周六 | 周日 |
| --- | --- | --- | --- | --- | --- | --- |
| [完全休息](../training-plan-view.js#L24) | [练背](../training-plan-view.js#L36) | [腿部 + 核心](../training-plan-view.js#L52) | [胸部主练 + 三头](../training-plan-view.js#L67) | [练肩](../training-plan-view.js#L82) | [休息 + 轻核心恢复](../training-plan-view.js#L97) | [恢复 + 肩胛姿态修正](../training-plan-view.js#L112) |

<a name="weekly-modules-and-bound-recording"></a>

### 本周训练顺序与跨周

| 操作 | 源码入口 | 行为 |
| --- | --- | --- |
| 展开下拉框 | [`renderWeeklySchedule` L349](../plan-editor-ui.js#L349 "plan-editor-ui.js:349")、[`getWeeklyTrainingModules` L11411](../training-app.js#L11411 "training-app.js:11411")、[`weeklyModuleChoices` L11422](../training-app.js#L11422 "training-app.js:11422") | 从本周生效的每一天建立选项，包含已保存的单日调整。同名模块通过星期位置区分，不追加备选模块。 |
| 下拉互换 | [`changeScheduledTrainingModule` L11451](../training-app.js#L11451 "training-app.js:11451") | 校验来源星期与模块标识，在同一份周计划里互换两天。可用“完全休息”和“胸部主练 + 三头”验证两边都保留。 |
| 拖动排序 | [`bindOrder` L299](../plan-editor-ui.js#L299 "plan-editor-ui.js:299")、[`moveWeekDay` L344](../plan-editor-ui.js#L344 "plan-editor-ui.js:344")、[`applyWeeklyDayOrder` L11428](../training-app.js#L11428 "training-app.js:11428")、[`applyWeeklyDayContents` L11434](../training-app.js#L11434 "training-app.js:11434") | 右侧手柄支持拖动和键盘。松手后一次写入受影响的日期，实练留在原日期。下拉互换与拖动共用保存逻辑。 |
| 跨周与前台恢复 | [`watchPlanWeek` L15713](../training-app.js#L15713 "training-app.js:15713")、[`planChecksForWeek` L321](../training-plan-view.js#L321 "training-plan-view.js:321") | 到下周一或恢复前台时检查周界。过期换序失效，按保存的长期模板显示。仅从当前视图过滤带旧日期的勾选，保留无日期的旧数据和历史日志。 |

<a name="visual-plan-editor-persistence"></a>

### 训练计划管理

| 操作 | 源码入口 | 行为 |
| --- | --- | --- |
| 选择星期、添加动作 | [`load` L48](../plan-editor-ui.js#L48 "plan-editor-ui.js:48")、[`renderLibrary` L175](../plan-editor-ui.js#L175 "plan-editor-ui.js:175")、[`moveItem` L133](../plan-editor-ui.js#L133 "plan-editor-ui.js:133")、[`showDelete` L152](../plan-editor-ui.js#L152 "plan-editor-ui.js:152") | 每天有独立草稿。可按肌肉筛选、拖动动作、左滑后点删除。日内排序要保存后才生效。样式见 [plan-editor.css](../plan-editor.css)。 |
| 编辑组数和每组数量 | [`doseControls` L12](../plan-editor-ui.js#L12 "plan-editor-ui.js:12")、[`editDose` L35](../plan-editor-ui.js#L35 "plan-editor-ui.js:35")、[`planDose` L295](../training-core.js#L295 "training-core.js:295")、[`renderPlanDay` L440](../training-plan-view.js#L440 "training-plan-view.js:440") | 区分组、轮、次、每侧和时长。计划行突出目标，实做明细在记录页查看。 |
| 保存与修改范围 | [`save` L184](../plan-editor-ui.js#L184 "plan-editor-ui.js:184")、[`persistVisualPlanDay` L11521](../training-app.js#L11521 "training-app.js:11521")、[`getPlanGroupCount` L5111](../training-app.js#L5111 "training-app.js:5111") | `week` 只改本周当天，`template` 同时更新长期模板。按原行、动作身份和目标重新匹配打卡，调整目标后重新判断完成状态。 |
| 导入、导出与恢复 | [`parseTrainingPlanImport` L11493](../training-app.js#L11493 "training-app.js:11493")、[`buildWeeklyPlanExport` L12894](../training-app.js#L12894 "training-app.js:12894")、[`resetPlanTemplate` L12876](../training-app.js#L12876 "training-app.js:12876") | 导入先校验 1–7 天、星期和动作，保留有效单日调整。导出按本周实际排期收集模块。恢复默认会确认并清除现有打卡和临时安排。 |

<a name="sets"></a>

## 打卡、组数与实际训练

<a name="simple-plan-set-records"></a>

### 记录组数与一键完成

| 操作 | 源码入口 | 应核对的行为 |
| --- | --- | --- |
| 计划行和进度标签 | [`renderPlanProgressChip` L363](../training-plan-view.js#L363 "training-plan-view.js:363")、[`renderPlanDay` L440](../training-plan-view.js#L440 "training-plan-view.js:440")、[`training-plan.css:7`](../training-plan.css#L7) | 勾选按钮固定在同一条右边线上，进度标签独立靠右。行内保留目标与进度，完整逐组数值见当天日志。 |
| 打开记录组数 | [`planGroupContext` L221](../training-ui.js#L221 "training-ui.js:221")、[`openPlan` L326](../training-ui.js#L326 "training-ui.js:326")、[`quickCounter` L296](../training-ui.js#L296 "training-ui.js:296")、[`quickSet` L275](../training-ui.js#L275 "training-ui.js:275") | 绑定所点的计划行、星期和日期。组合动作各有计数器，同名动作按出现顺序区分。按“或”列出的备选默认记第一项。 |
| 计数和保存 | [`stepGroups` L311](../training-ui.js#L311 "training-ui.js:311")、[`saveQuickGroups` L347](../training-ui.js#L347 "training-ui.js:347")、[`returnTimer` L268](../training-ui.js#L268 "training-ui.js:268") | 仅点加号使最后一个未达标动作达到目标时自动保存并关闭。手输、减组或额外加组可手动保存。保存前复查计划与记录版本，关闭时归还工具页倒计时器。 |
| 勾选、取消、一键完成 | [`togglePlanCheck` L12683](../training-app.js#L12683 "training-app.js:12683")、[`completeDay` L12706](../training-app.js#L12706 "training-app.js:12706") → [`savePlanChecks` L368](../training-ui.js#L368 "training-ui.js:368")、[`completeQuickDay` L393](../training-ui.js#L393 "training-ui.js:393") | 按选中星期对应的日期写入。勾选补齐缺组，取消撤回关联组。纯提醒只记完成状态。 |
| 记录每组数值 | [`prescribedValue` L334](../training-core.js#L334 "training-core.js:334")、[`setQuantity` L350](../training-core.js#L350 "training-core.js:350")、[`recordPlanGroups` L366](../training-core.js#L366 "training-core.js:366") | 区分次数、秒数和左右侧。勾选只给新补的组填入可确定的目标，保留已有测量值。区间目标或未填的数量可只记组数。减少组数保留删除标记，再次勾选复用组 ID。 |
| 休息日提醒 | [`isRestInstruction` L506](../training-core.js#L506 "training-core.js:506")、[`syncReminderProgress` L510](../training-core.js#L510 "training-core.js:510")、[`projectWeek` L518](../training-core.js#L518 "training-core.js:518") | 纯提醒按当天的完成清单保留勾选。旧日志中的提醒进度随勾选更新，勾选其他项目时不会被清除。 |
| 同名动作换位 | [`getDailyLogs` L407](../training-plan-view.js#L407 "training-plan-view.js:407")、[`normalizePlanLog` L81](../training-core.js#L81 "training-core.js:81")、[`availableEntryId` L76](../training-core.js#L76 "training-core.js:76") | 旧组跟随原动作。新动作占用旧位置时分配独立编号。读取和合并时分开旧日志中编号重复且仍可区分的记录。 |
| 保存后的联动 | [`rebuildSetProgress` L470](../training-core.js#L470 "training-core.js:470")、[`projectWeek` L518](../training-core.js#L518 "training-core.js:518")、[`commitTrainingEntries` L5031](../training-app.js#L5031 "training-app.js:5031") | 从有效组重算项目进度，在同次提交中保存日志、勾选和元数据，随后更新摘要、各视图及同步队列。 |
| 清空本周打卡 | [`resetPlanChecks` L12725](../training-app.js#L12725 "training-app.js:12725")、[`clearQuickGroups` L451](../training-core.js#L451 "training-core.js:451") | 撤回本周计划打卡和快捷组数，保留其他周、独立补记、备注及身体数据。 |

<a name="active-training-session"></a>

### 训练会话

- [`startTrainingSession` L7854](../training-app.js#L7854 "training-app.js:7854") 与 [`continueTrainingSession` L7844](../training-app.js#L7844 "training-app.js:7844") 保存或恢复所选训练日、角色和事件草稿。已有未结束的会话时先处理原会话。
- [`finishTrainingSession` L7899](../training-app.js#L7899 "training-app.js:7899") 和 [`finishWithSets` L514](../training-ui.js#L514 "training-ui.js:514") 处理结束保存或放弃。保存时核对会话日期、挂接计划项和超出目标的部分，放弃时不提交草稿。

<a name="training-details-muscle-statistics"></a>

### 肌肉分布与训练统计

| 位置 | 源码入口 | 计算方式 |
| --- | --- | --- |
| 计划设计 / 实际完成 | [`renderPlanMap` L167](../training-ui.js#L167 "training-ui.js:167")、[`bodySVG` L97](../training-ui.js#L97 "training-ui.js:97")、[`mapHTML` L132](../training-ui.js#L132 "training-ui.js:132") | 设计图按选中日的计划动作标出肌群，实际图按同日已存日志计算。前后视图只绘制涉及的肌群。刷新图形时保留切换按钮。 |
| 有效训练量 | [`observations` L144](../training-core.js#L144 "training-core.js:144")、[`stats` L221](../training-core.js#L221 "training-core.js:221")、[`mergeSets` L46](../training-core.js#L46 "training-core.js:46") | 合并逐组和旧记录，避免重复计数。力量训练排除热身、恢复活动、已删除组和待解冲突。没有实做数量时不把计划目标当成测量值。 |
| 记录 → 训练统计 | [`training-feature-shell.js:67`](../training-feature-shell.js#L67)、[`renderStats` L187](../training-ui.js#L187 "training-ui.js:187")、[`calendarHTML` L196](../training-ui.js#L196 "training-ui.js:196")、[`trendHTML` L205](../training-ui.js#L205 "training-ui.js:205") | 按本周、上周、本月、近 30 天或自定义范围显示训练天数、正式组、总次数、计时秒数、日历、肌肉分布和动作进步。布局见 [training-enhancements.css](../training-enhancements.css)。 |
| 从统计日历补记或修正 | [`showDay` L534](../training-ui.js#L534 "training-ui.js:534")、[`openEditor` L424](../training-ui.js#L424 "training-ui.js:424")、[`prepareEntry` L460](../training-ui.js#L460 "training-ui.js:460")、[`planSourceText` L422](../training-core.js#L422 "training-core.js:422")、[`saveEntries` L503](../training-ui.js#L503 "training-ui.js:503")、[`validateSet` L17](../training-core.js#L17 "training-core.js:17") | 补记、修正或处理同步冲突。保存修改前需完成或删除待记录组。组合动作分别核对目标，确认后仍能从计划页修改或取消。 |

<a name="library"></a>

## 动作库

<a name="exercise-library-resolver"></a>

### 搜索、识别与图解

| 位置 | 源码入口 | 维护要点 |
| --- | --- | --- |
| 独立动作库页面 | [`index.html:1355`](../index.html#L1355)、[`renderExerciseLibrary` L1460](../training-app.js#L1460 "training-app.js:1460")、[`bindExerciseLibraryControls` L1483](../training-app.js#L1483 "training-app.js:1483")、[`filterLibrary` L578](../training-ui.js#L578 "training-ui.js:578") | 按名称、肌群、器材和类型筛选。列表间距与完整行显示见 [`training-app.css:180`](../training-app.css#L180)。 |
| 动作目录 | [actions.json](../训练动作库/actions.json)、[`loadExerciseLibraryFromFiles` L1376](../training-app.js#L1376 "training-app.js:1376")、[`getDefaultExerciseLibrary` L1123](../training-app.js#L1123 "training-app.js:1123")、[`getExerciseLibrary` L1192](../training-app.js#L1192 "training-app.js:1192") | 合并内置动作、图解、别名、文件目录和自定义动作。[上游文本资料](../训练动作库/upstream-opengym.json) 与媒体分开维护。 |
| 动作身份 | [`resolveExerciseMention` L1298](../training-app.js#L1298 "training-app.js:1298")、[`getExerciseActionForPlanItem` L1365](../training-app.js#L1365 "training-app.js:1365")、[`exerciseCatalog` L79](../coach-engine.js#L79 "coach-engine.js:79") | 计划、聊天和教练改计划共用完整动作库。检查别名、相似动作、组合动作的 `exerciseKey`，避免为单个例子单写判断。 |
| 图解页面 | [`openExerciseLibraryGuideModal` L1450](../training-app.js#L1450 "training-app.js:1450")、[`renderPlanGuideModal` L11769](../training-app.js#L11769 "training-app.js:11769")、[`renderGuideMediaCard` L11721](../training-app.js#L11721 "training-app.js:11721") | 动作库和训练计划都能打开图解。关闭后保留原来的筛选和滚动位置。 |

<a name="exercise-media-performance-review"></a>

### 动作动画与缓存

- 此版本有 110 个目录动作，[媒体清单](../训练动作库/media-manifest.json) 含 113 项资源，包含额外视角及兼容资源。批次和文件校验值见 [发布复核记录](../media-review/2026-12-19-ai/release-review.json)。
- [`prepare` L127](../exercise-media.js#L127 "exercise-media.js:127")、[`ensureAssets` L111](../exercise-media.js#L111 "exercise-media.js:111") 和 [`render` L40](../exercise-media.js#L40 "exercise-media.js:40") 分别负责预热、读取清单和渲染。[`canAnimateAVIF` L13](../exercise-media.js#L13 "exercise-media.js:13") 与 [`sourcesFor` L31](../exercise-media.js#L31 "exercise-media.js:31") 决定动画 AVIF、WebP、压缩 GIF 和原图的可用顺序。
- [`hydrate` L89](../exercise-media.js#L89 "exercise-media.js:89")、[`play` L58](../exercise-media.js#L58 "exercise-media.js:58") 与 [`sw.js:78`](../sw.js#L78) 处理加载、自动播放和媒体缓存。检查节省流量、减少动态效果、切换视角、离屏暂停和离线回退。参见 [媒体复核](exercise-media-review.md)、[浏览器报告](ai-media-browser-report.json) 和 [第三方说明](third-party-notices.md)。

<a name="history"></a>

## 记录

<a name="daily-log-v2-and-calendar"></a>

### 训练日志与日历

| 位置 | 源码入口 | 显示与写入 |
| --- | --- | --- |
| 训练日志 / 训练统计 | [`selectHistoryView` L32](../training-ui.js#L32 "training-ui.js:32")、[`training-feature-shell.js:17`](../training-feature-shell.js#L17) | 切换时保留日历所选日期和统计范围。日志页依次显示近三个月趋势、训练日历、本周反馈、已保存的周记录。 |
| 训练日历 → 某天 | [`renderCalendar` L13975](../training-app.js#L13975 "training-app.js:13975")、[`renderCalendarDetail` L14102](../training-app.js#L14102 "training-app.js:14102")、[`getCalendarPlanProgressItems` L14030](../training-app.js#L14030 "training-app.js:14030")、[`renderCalendarPlanProgressList` L14072](../training-app.js#L14072 "training-app.js:14072")、[`planGroups` L428](../training-core.js#L428 "training-core.js:428") | 日历格打开当天计划进度、组合动作的实际组数和日志。休息日提醒单独显示，不计入正式组。本周没有存档的日期可预览计划。删除当天日志走 [`removeDailyRecord` L14257](../training-app.js#L14257 "training-app.js:14257")。 |
| 三种记录弹窗 | [`training-feature-shell.js:359`](../training-feature-shell.js#L359)、[`training-feature-shell.js:463`](../training-feature-shell.js#L463)、[`training-feature-shell.js:471`](../training-feature-shell.js#L471)、[`openRecordDialog` L14405](../training-app.js#L14405 "training-app.js:14405")、[`bindHistoryModalControls` L15513](../training-app.js#L15513 "training-app.js:15513") | 分别为周反馈、日历详情和已保存周记录详情。共用弹窗标题和关闭行为，样式见 [`training-app.css:1628`](../training-app.css#L1628)。 |
| 近三个月趋势 | [`buildTrendAnalysisContext` L3541](../training-app.js#L3541 "training-app.js:3541")、[`generateTrendAnalysis` L12622](../training-app.js#L12622 "training-app.js:12622") | “AI 分析最近记录”整合日历记录、已保存周反馈和当前表单。教练面板内的本地分析见下方 AI 章节。 |

<a name="weekly-record-history-and-summary"></a>

### 本周反馈与已保存周记录

| 字段或操作 | 源码入口 | 来源和规则 |
| --- | --- | --- |
| 体重和睡眠 | [`weeklyFeedback` L172](../apple-health.js#L172 "apple-health.js:172")、[`refreshWeeklyFeedback` L12986](../training-app.js#L12986 "training-app.js:12986")、[`importAutoSleepCsv` L10425](../training-app.js#L10425 "training-app.js:10425") | 周一至今天的体重按称重日填写。睡眠按醒来日计算平均时长和最晚入睡时间。页面直接读取苹果健康同步结果，也可导入 AutoSleep CSV。 |
| 训练完成天数、俯卧撑最高一组、引体最高一组、本周引体总量 | [`weeklyFeedbackMetrics` L264](../training-core.js#L264 "training-core.js:264") | 从本周截至今天的有效训练日志统计。天数按力量训练日计算，单组最高值取已知次数，缺少有效数量时留空。 |
| 手动调整 | [`markFeedbackEdit` L12978](../training-app.js#L12978 "training-app.js:12978")、[`restoreWeeklyAutomatic` L13024](../training-app.js#L13024 "training-app.js:13024") | 浅蓝色为自动值。手填和历史快照受保护，恢复自动填写后重新取数，保留饮食、状态和备注。 |
| 保存、折叠和查看详情 | [`saveWeek` L14302](../training-app.js#L14302 "training-app.js:14302")、[`renderHistory` L14482](../training-app.js#L14482 "training-app.js:14482")、[`openHistoryRecordModal` L14421](../training-app.js#L14421 "training-app.js:14421") | 周反馈按保存时的数值形成快照。列表默认折叠，点详情弹出独立卡片，可复制 JSON。 |
| 载入与删除 | [`loadHistoryEntryToCurrentForm` L14450](../training-app.js#L14450 "training-app.js:14450")、[`backupCurrentDraft` L14347](../training-app.js#L14347 "training-app.js:14347")、[`restoreDraftBackup` L14366](../training-app.js#L14366 "training-app.js:14366")、[`deleteActiveHistoryEntry` L14473](../training-app.js#L14473 "training-app.js:14473") | 载入历史前备份当前草稿。删除周记录和删除单日日志是两个入口。 |
| 反馈与下周计划 | [`generateAiWeeklyAnalysis` L12431](../training-app.js#L12431 "training-app.js:12431")、[`generateAiNextWeekPlan` L12460](../training-app.js#L12460 "training-app.js:12460")、[`adoptAiPlan` L12488](../training-app.js#L12488 "training-app.js:12488") | 可保存教练反馈、预览和采用下周计划。采用会更新长期模板。旧的一句话填写、AI 周总结草稿卡片已移除，[`generateAiWeeklySummaryDraft` L5766](../training-app.js#L5766 "training-app.js:5766") 仍维护内部摘要。 |

<a name="tools"></a>

## 工具

<a name="timer-counter-background-and-pet"></a>

### 计数器、倒计时与个性化

| 位置 | 源码入口 | 维护要点 |
| --- | --- | --- |
| 独立计数器 | [`training-feature-shell.js:90`](../training-feature-shell.js#L90)、[`stepCounter` L14696](../training-app.js#L14696 "training-app.js:14696")、[`counterAdd` L14700](../training-app.js#L14700 "training-app.js:14700")、[`counterReset` L14705](../training-app.js#L14705 "training-app.js:14705") | 工具页保存独立计数值。计划弹窗复用步进逻辑，每个动作的完成组数单独保存。 |
| 倒计时与提醒 | [`initPortableTools` L15257](../training-app.js#L15257 "training-app.js:15257")、[`timerStart` L15157](../training-app.js#L15157 "training-app.js:15157")、[`timerPause` L15183](../training-app.js#L15183 "training-app.js:15183")、[`timerReset` L15195](../training-app.js#L15195 "training-app.js:15195")、[`adjustTimerBySeconds` L15210](../training-app.js#L15210 "training-app.js:15210") | 预设、输入、长按加减和计划弹窗共用计时状态。[`handleTimerWakeCheck` L15129](../training-app.js#L15129 "training-app.js:15129") 在回到前台时核对结束时间，[`finishTimerAndAlarm` L15081](../training-app.js#L15081 "training-app.js:15081") 处理到点和铃声。 |
| 网页背景和教练头像 | [`handleBackgroundUpload` L10526](../training-app.js#L10526 "training-app.js:10526")、[`handleAiPetIconUpload` L10636](../training-app.js#L10636 "training-app.js:10636")、[`updateAiPetVisibility` L9098](../training-app.js#L9098 "training-app.js:9098") | 背景、头像与显示设置分别保存。检查重载、恢复默认、横竖屏及底部安全区。 |
| 训练反馈和提醒 | [`handleAiExerciseCompleted` L12371](../training-app.js#L12371 "training-app.js:12371")、[`handleAiMilestone` L12394](../training-app.js#L12394 "training-app.js:12394")、[`handleAiDayComplete` L12416](../training-app.js#L12416 "training-app.js:12416")、[`maybeTriggerLateNightSleepReminder` L3861](../training-app.js#L3861 "training-app.js:3861")、[`remind` L362](../coach-panel.js#L362 "coach-panel.js:362") | 区分动作反馈、进度里程碑、完成反馈、深夜提醒和教练定期提醒。检查重复触发、安静模式和页面可见性。 |

工具页还提供 [AI 教练设置](#coach)、[云同步与数据管理](#storage) 和 [苹果健康](#health)。

<a name="coach"></a>

## AI 教练

<a name="character-chat-and-ai-coach"></a>

### 聊天、分析、记忆和修改计划

| 入口 | 源码位置 | 负责的功能 |
| --- | --- | --- |
| 教练头像与面板 | [`training-feature-shell.js:312`](../training-feature-shell.js#L312)、[`training-feature-shell.js:326`](../training-feature-shell.js#L326)、[`openAiCoachPanel` L15324](../training-app.js#L15324 "training-app.js:15324")、[`show` L143](../coach-panel.js#L143 "coach-panel.js:143") | 打开聊天、分析、记忆三种模式，显示当日进度、快捷操作与消息。 |
| 设置、连接测试与发送 | [`getDefaultAiSettings` L2901](../training-app.js#L2901 "training-app.js:2901")、[`saveAiSettings` L2967](../training-app.js#L2967 "training-app.js:2967")、[`testAiConnection` L15377](../training-app.js#L15377 "training-app.js:15377")、[`sendCharacterChat` L8899](../training-app.js#L8899 "training-app.js:8899") | 默认模型为 `deepseek-flash`，可手选 `deepseek-v4-pro`。测试会先保存表单设置，再请求连接。排查“测试成功但聊天失败”时还要看实际聊天路径。 |
| 请求及费用 | [`callCharacterChat` L8210](../training-app.js#L8210 "training-app.js:8210")、[`callAiCoach` L9730](../training-app.js#L9730 "training-app.js:9730")、[`request` L76](../coach-runtime.js#L76 "coach-runtime.js:76")、[`policy` L508](../coach-engine.js#L508 "coach-engine.js:508")、[`cost` L515](../coach-engine.js#L515 "coach-engine.js:515") | 分别检查聊天和教练任务的直连或代理配置、模型路由和本地费用估算。 |
| 角色与记忆 | [`importCharacterCard` L8052](../training-app.js#L8052 "training-app.js:8052")、[`bindCharacterCardControls` L15446](../training-app.js#L15446 "training-app.js:15446")、[`memories` L97](../coach-panel.js#L97 "coach-panel.js:97")、[`saveMemory` L16](../coach-runtime.js#L16 "coach-runtime.js:16")、[`facts` L22](../coach-runtime.js#L22 "coach-runtime.js:22") | 每个角色在本机最多保留 50 条记忆，构建教练上下文时取最近 12 条。记忆、聊天历史和训练日志各自存储。 |
| 本周复盘与本地分析 | [`analytics` L69](../coach-panel.js#L69 "coach-panel.js:69")、[`exerciseDetails` L294](../coach-engine.js#L294 "coach-engine.js:294")、[`analyses` L324](../coach-engine.js#L324 "coach-engine.js:324")、[`query` L376](../coach-engine.js#L376 "coach-engine.js:376") | 从有效日志比较各周、动作表现和肌群。区分目标组数、已做组数和已知的每组次数。缺失的次数不可从完成勾选反推。 |
| 聊天消息分流 | [`performCharacterChat` L8948](../training-app.js#L8948 "training-app.js:8948")、[`route` L162](../coach-runtime.js#L162 "coach-runtime.js:162") | 先识别排周、计划编辑和训练会话，再处理待确认记录、本地查询或模型请求。排查“追加动作”时先区分修改计划和补记已经做完的动作。 |
| 直接改当天计划 | [`planCommand` L108](../coach-engine.js#L108 "coach-engine.js:108")、[`editPlan` L292](../coach-runtime.js#L292 "coach-runtime.js:292")、[`writeDay` L270](../coach-runtime.js#L270 "coach-runtime.js:270") | 使用完整动作库匹配，歧义时让用户选择。直接命令只写本周指定日，保护未保存的编辑和进行中的训练，保留已完成记录。 |
| 单日调整预览 | [`adjust` L297](../coach-panel.js#L297 "coach-panel.js:297")、[`applyPreview` L347](../coach-panel.js#L347 "coach-panel.js:347") | 确认时检查计划和训练进度是否变化。可选择只改本周当天，或同时修改长期模板。 |
| 重排本周 | [`weekRequest` L424](../coach-engine.js#L424 "coach-engine.js:424")、[`checkWeekOrder` L463](../coach-engine.js#L463 "coach-engine.js:463")、[`adjustWeek` L191](../coach-panel.js#L191 "coach-panel.js:191")、[`applyWeekPreview` L274](../coach-panel.js#L274 "coach-panel.js:274") | 支持互换、明确顺序和建议排期，本地建议见 [`localWeekOrder` L487](../coach-engine.js#L487 "coach-engine.js:487")。只对现有日期做排列，固定已开始的训练日。点“应用到本周”时重新校验，保留长期模板。 |

**旧入口辨认**　[实时语音脚本](../ai-companion.js) 和 [Netlify 会话函数](../netlify/functions/realtime-session.mjs#L7) 仍在仓库，当前主站的 [运行时清单](../index.html#L16) 没有挂载这套语音界面。旧的 `generateDailyAdjust` 也已退出页面操作流程。

<a name="ai-record-protocol"></a>

### 训练自动记录和写入授权

1. [`saveAiSettings` L2967](../training-app.js#L2967 "training-app.js:2967") 和 [`capture` L1614](../training-records.js#L1614 "training-records.js:1614") 共同控制聊天写入。每轮先取得许可，提交时重新核对。中途关闭“训练自动记录”会使在途许可失效，手动打卡和历史编辑仍可用。
2. 简单报组和逐组列表先看 [`parse` L167](../coach-engine.js#L167 "coach-engine.js:167") 与 [`transact` L223](../coach-engine.js#L223 "coach-engine.js:223")。只有组数时保留稳定的组 ID 和未知数量，后续可在原组补充实做次数。
3. 复杂消息经 [`buildCompactRecordProtocolRequest` L4129](../training-app.js#L4129 "training-app.js:4129")、[`adaptAiRecordEnvelope` L812](../training-records.js#L812 "training-records.js:812") 和 [`decideRecordProtocolCandidate` L990](../training-records.js#L990 "training-records.js:990") 检查 `record_candidates`、证据、日期和单位。新记录使用 [`recordExtractionRules` L2821](../training-app.js#L2821 "training-app.js:2821") 的内置规则。旧自定义协议用于备份兼容。
4. [`applyRecordProtocol` L1443](../training-records.js#L1443 "training-records.js:1443")、[`recordChatTurn` L8916](../training-app.js#L8916 "training-app.js:8916") 和 [`run` L1599](../training-records.js#L1599 "training-records.js:1599") 负责应用决策及提交。[`projectWrittenTrainingFacts` L8725](../training-app.js#L8725 "training-app.js:8725") 只将已写入的训练事实用于更新计划。存储失败时回滚，渲染和同步安排在提交后。核实结果看回执和目标日期日志。

<a name="plan-reconciliation"></a>

### 计划对账

[`reconcileTrainingFactWithPlan` L6087](../training-app.js#L6087 "training-app.js:6087") 将训练事实与目标日期快照匹配。缺数量或目标不一致时可进入待确认状态，超出计划的量可拆为额外训练。[`applyPlanProgressDecisionToLog` L6202](../training-app.js#L6202 "training-app.js:6202") 更新对应进度，[`handlePendingPlanReconciliationChatReply` L6321](../training-app.js#L6321 "training-app.js:6321") 处理确认或拒绝。参见 [计划对账规则](plan-reconciliation.md) 和 [候选记录设计](adr/0001-use-candidate-based-ai-record-protocol.md)。

<a name="deterministic-local-fallback"></a>

### 本地解析与故障处理

[`resolveChatRecording` L8869](../training-app.js#L8869 "training-app.js:8869")、[`buildRecordProtocolLocalFallbackEnvelope` L8497](../training-app.js#L8497 "training-app.js:8497") 与 [`runRecordProtocolEngineForCharacterChat` L8746](../training-app.js#L8746 "training-app.js:8746") 处理空回复、格式错误或无效内容。可确定的事实仍需核对日期并进入对账。提交失败后避免通过第二条路径重复写入。调试见 [`training-feature-shell.js:205`](../training-feature-shell.js#L205)、[记录协议](ai-record-protocol-v1.md) 和 [`runRecordProtocolLiveScenarioTests` L182](../training-diagnostics.js#L182 "training-diagnostics.js:182")。

<a name="correction-and-dose-revision"></a>

### 纠错、改量和改日期

[`correction` L153](../coach-runtime.js#L153 "coach-runtime.js:153") 与 [`applyRecordProtocolConfirmedCorrections` L1297](../training-records.js#L1297 "training-records.js:1297") 定位原记录。跨日移动要确认，校正时检查动作、组 ID 和修订版本。[`applyDailySnapshotDoseRevision` L6264](../training-app.js#L6264 "training-app.js:6264") 在确认后修改目标日快照，保留长期模板。最近逐组记录的纠错引用超过 30 分钟失效。

<a name="capture-notifications-and-undo"></a>

### 回执、提示与撤销

- [`receipt` L1512](../training-records.js#L1512 "training-records.js:1512")、[`undoChatTurn` L8929](../training-app.js#L8929 "training-app.js:8929")、[`reverse` L1533](../training-records.js#L1533 "training-records.js:1533") 负责聊天回执与撤销，复查关联组、计划进度和额外训练。
- [`renderTrainingCaptureCards` L4987](../training-app.js#L4987 "training-app.js:4987")、[`scheduleTrainingCaptureToastExpiry` L4939](../training-app.js#L4939 "training-app.js:4939")、[`undoTrainingCaptureRecord` L7649](../training-app.js#L7649 "training-app.js:7649") 负责浮动提示、过期和撤回。提示消失不代表日志已删除。

<a name="health"></a>

## 苹果健康

[配置和自动化指南](../apple-health.html) · [快捷指令](../TrainingHealth.shortcut) · [ZIP 下载包](../TrainingHealth.zip)

当前网页列出 **11 项**指标，分别为体重、睡眠、深度睡眠、静息心率、HRV、步数、活动能量、静息能量、训练时长、训练能量和训练平均心率。体脂率和 Apple“锻炼分钟数”已从快捷指令采集流程移除。训练时长、训练能量和训练平均心率依赖 [Apple Watch 开始与结束自动化](../apple-health.html#L56)。只统计当天成对的起止时间，包含暂停。字段与单位见 [`apple-health.js:4`](../apple-health.js#L4)。

| 环节 | 源码入口 | 数据和权限 |
| --- | --- | --- |
| 工具 → 苹果健康 | [`training-feature-shell.js:238`](../training-feature-shell.js#L238)、[`authChanged` L89](../apple-health.js#L89 "apple-health.js:89")、[`change` L147](../apple-health.js#L147 "apple-health.js:147")、[`apple-health.js:224`](../apple-health.js#L224) | 登录后生成、轮换或撤销快捷指令令牌，查看状态并手动刷新。旧令牌在轮换后失效。 |
| 快捷指令生成 | [`build-health-shortcut.py:91`](../.agents/scripts/build-health-shortcut.py#L91)、[`build-health-shortcut.py:137`](../.agents/scripts/build-health-shortcut.py#L137)、[`build-health-shortcut.py:203`](../.agents/scripts/build-health-shortcut.py#L203)、[`build-health-shortcut.py:241`](../.agents/scripts/build-health-shortcut.py#L241)、[`build-health-shortcut.py:265`](../.agents/scripts/build-health-shortcut.py#L265) | 查询样本并上传，最近 30 天内最新体重按称重日期补传，睡眠和训练按区间处理。生成脚本产出未签名源文件，发布时需同步检查已签名文件与 ZIP 内容。 |
| Supabase 接收 | [`supabase-health.sql:7`](../supabase-health.sql#L7)、[`supabase-health.sql:48`](../supabase-health.sql#L48)、[`supabase-health.sql:56`](../supabase-health.sql#L56)、[`supabase-health.sql:141`](../supabase-health.sql#L141) | 设备令牌与日指标分开存储。公开 RPC 为 `health_pair`、`health_ingest`。服务端校验令牌、合并睡眠区间，按用户和日期更新。 |
| 日历与周反馈 | [`supabase-health.sql:15`](../supabase-health.sql#L15)、[`load` L99](../apple-health.js#L99 "apple-health.js:99")、[`month` L164](../apple-health.js#L164 "apple-health.js:164")、[`showDay` L46](../apple-health.js#L46 "apple-health.js:46")、[`weeklyFeedback` L172](../apple-health.js#L172 "apple-health.js:172") | 只读本人 `health_daily`。原始行保存在网页内存，日历展示对应日期，周反馈保存选定的汇总值。此链路不依赖 MCP。 |
| AI 教练授权 | [`forCoach` L199](../apple-health.js#L199 "apple-health.js:199")、[`request` L76](../coach-runtime.js#L76 "coach-runtime.js:76")、[`feedbackForCoach` L12932](../training-app.js#L12932 "training-app.js:12932") | 按账号独立开关。获准的任务可读取近 7 日健康数据，趋势分析另附近 90 天均值和有效天数。 |
| 本机 MCP 授权 | [`apple-health.js:20`](../apple-health.js#L20)、[`forLocalMcp` L191](../apple-health.js#L191 "apple-health.js:191")、[`mcp-live.js:235`](../mcp-live.js#L235) | 需在控制页另外临时授权，只读本周体重和睡眠摘要。与 AI 教练开关分开。 |

<a name="mcp"></a>

## 本机 MCP

[安装、配对和参数](../training-mcp/README.md) · [本机连接页](https://ewqazxc0721-design.github.io/-/mcp.html) · [训练控制页](https://ewqazxc0721-design.github.io/-/?mcp=1)

[`server.mjs:224`](../training-mcp/server.mjs#L224) 注册六个工具。[`call` L43](../training-mcp/server.mjs#L43 "training-mcp/server.mjs:43") 与 [`poll` L100](../mcp-page.js#L100 "mcp-page.js:100") 处理本机请求和配对页面轮询。普通训练页不接收控制指令，[`training-ui.js:681`](../training-ui.js#L681) 按需加载控制页脚本。操作时保持相应页面在前台。

| 工具 | 所需页面 | 源码入口与用途 |
| --- | --- | --- |
| `training_week` | 本机连接页 | [`calendar` L24](../mcp-week.js#L24 "mcp-week.js:24")、[`week` L30](../mcp-week.js#L30 "mcp-week.js:30") 读取上海时间本周计划、打卡、有效组和版本。 |
| `training_edit_day` | 本机连接页 | [`lockReason` L16](../mcp-week.js#L16 "mcp-week.js:16")、[`change` L57](../mcp-week.js#L57 "mcp-week.js:57")、[`run` L45](../mcp-page.js#L45 "mcp-page.js:45") 仅可替换本周今天及以后未锁定的单日计划，检查版本、条件写入并回读。 |
| `training_day` | 训练控制页 | [`snapshot` L25](../mcp-live.js#L25 "mcp-live.js:25")、[`describe` L58](../mcp-live.js#L58 "mcp-live.js:58") 获取指定日期、计划子项、逐组数据和修订号，也可搜索动作。 |
| `training_record` | 训练控制页 | [`change` L116](../mcp-live.js#L116 "mcp-live.js:116")、[`save` L186](../mcp-live.js#L186 "mcp-live.js:186") 勾选或撤回、替换某子动作的全部工作组、补记额外动作、纠正或移除单组。 |
| `training_timer` | 训练控制页 | [`timer` L9](../mcp-live.js#L9 "mcp-live.js:9") 查询、设置、启停、继续、调整、重置或停止当前电脑网页的铃声。 |
| `training_health` | 训练控制页 | [`run` L232](../mcp-live.js#L232 "mcp-live.js:232")、[`server.mjs:145`](../training-mcp/server.mjs#L145) 返回已授权的本周每日体重、睡眠天数、平均睡眠和最晚入睡时间。 |

改计划先读 `training_week`，改实练先读 `training_day`。两个写入工具都要使用对应的 `revision`，仅预览时显式传 `preview: true`。冲突或超时先回读，避免重复提交。周计划快照 [mcp-plan.js](../mcp-plan.js#L2) 由 [生成脚本](../.agents/scripts/generate-mcp-plan.js#L18) 从主应用提取。

<a name="storage"></a>

## 云同步与本机数据

<a name="local-persistence-and-cloud-sync"></a>

### 同步、冲突与备份

| 操作 | 源码入口 | 注意事项 |
| --- | --- | --- |
| 读取和写入本机数据 | [`createDomainPersistenceAdapter` L1667](../training-app.js#L1667 "training-app.js:1667")、[`createAppState` L2004](../training-app.js#L2004 "training-app.js:2004")、[`readStorageState` L2023](../training-app.js#L2023 "training-app.js:2023")、[`run` L1599](../training-records.js#L1599 "training-records.js:1599") | 用现有存储接口处理快照、批量写入和失败回滚，提交后再刷新页面或排队同步。 |
| 登录和自动同步 | [`training-feature-shell.js:214`](../training-feature-shell.js#L214)、[`signInWithGitHub` L11317](../training-app.js#L11317 "training-app.js:11317")、[`scheduleCloudCheck` L10763](../training-app.js#L10763 "training-app.js:10763")、[`resolveAutoSyncState` L11161](../training-app.js#L11161 "training-app.js:11161") | 开启自动同步后，启动、登录、回前台与恢复联网会请求云端读取。手动同步走相同检查。训练存档表见 [`supabase-cloud-sync.sql:4`](../supabase-cloud-sync.sql#L4)，访问策略见 [`supabase-cloud-sync.sql:26`](../supabase-cloud-sync.sql#L26)。 |
| 三方合并 | [`prepareCloudExchange` L11049](../training-app.js#L11049 "training-app.js:11049")、[`rebaseCloudEdits` L2555](../training-app.js#L2555 "training-app.js:2555")、[`mergeDailyPlanOverrides` L11510](../training-app.js#L11510 "training-app.js:11510")、[`mergeEntries` L114](../training-core.js#L114 "training-core.js:114") | 比较上次共同快照、本机和云端修改。[`mergeCloudDailyLog` L2381](../training-app.js#L2381 "training-app.js:2381") 对同一版计划逐行合并进度，保留各自的勾选及主动取消的提醒。单日调整按日期合并，实练按组版本合并。删除标记由 [`reconcileDeletions` L1476](../training-records.js#L1476 "training-records.js:1476") 处理，避免旧设备恢复已删数据。 |
| 条件写入 | [`cloudRevision` L2597](../training-app.js#L2597 "training-app.js:2597")、[`createSupabaseCloudAdapter` L10981](../training-app.js#L10981 "training-app.js:10981")、[`syncCloudAccount` L11072](../training-app.js#L11072 "training-app.js:11072") | 通过时间戳与 `form_json.__syncRevision` 核对修订。条件更新须匹配一行并取得新版本，竞争时最多尝试三次。账号不符或无法解决的冲突会暂停同步。 |
| 从云端恢复 | [`restoreFromCloud` L11204](../training-app.js#L11204 "training-app.js:11204")、[`cloudJournal` L2611](../training-app.js#L2611 "training-app.js:2611")、[`showCloudBackup` L11150](../training-app.js#L11150 "training-app.js:11150") | 明确确认后覆盖本机修改。IndexedDB 的 `gain-cloud-sync` 保存同步基线及首次迁移前的备份，[`checkpointContent` L2549](../training-app.js#L2549 "training-app.js:2549") 移除 API Key。 |
| 导出、导入与清空 | [`training-feature-shell.js:295`](../training-feature-shell.js#L295)、[`exportData` L14638](../training-app.js#L14638 "training-app.js:14638")、[`importData` L14649](../training-app.js#L14649 "training-app.js:14649")、[`resetAll` L14673](../training-app.js#L14673 "training-app.js:14673") | 完整 JSON 备份与计划模板导出分开。[`getAiSettingsForBackup` L2960](../training-app.js#L2960 "training-app.js:2960") 受同步 Key 开关影响，导出文件可能含密钥。清空本机记录会关闭自动同步，保留云端存档。 |

### 常用存储键

| 数据 | 主要键或字段 |
| --- | --- |
| 计划和周内覆盖 | `gain-plan-template`、`gain-temp-daily-plan-overrides`、`active-plan-day`、`gain-plan-editor-v1-backup` |
| 日志、勾选和删除 | `gain-daily-logs` 内的 `planProgressItems` 与 `exerciseEntries[].sets`、`gain-plan-checks`、`gain-plan-check-meta`、`gain-record-deletions-v1`。云端删除信息在 `form_json.__recordDeletions` |
| 动作和会话 | `gain-exercise-library-custom`、`gain-exercise-template-drafts`、`gain-training-session`、`gain-training-v3-backup` |
| 周表单和历史 | `gain-tracker-form`、`gain-tracker-history`、`gain-tracker-form-draft-backup`、`gain-ai-feedback-history`、`gain-ai-weekly-summaries` |
| AI 设置、角色和聊天 | `gain-ai-settings`、`gain-character-cards`、`gain-active-character-card-id`、`gain-character-chat-history`、`coach-memory-v1:角色ID`、`coach-prefs-v1` |
| 对账和纠错上下文 | `gain-plan-reconciliation-pending`、`gain-active-training-reference`、`coach-last-sets-v1:角色ID`、`gain-training-capture-cards`、`gain-training-capture-recent-session`、`gain-training-capture-pending-context` |
| 旧协议和调试 | `gain-record-protocols`、`gain-record-protocol-debug`、`gain-record-protocol-last-debug` |
| 工具与外观 | `portable-counter-value`、`portable-timer-*`、`gain-page-bg-data`、`gain-ai-pet-*`、`gain-ai-milestones`、`gain-late-night-sleep-reminder-date` |
| 同步和健康授权 | `gain-local-state-meta`、`supabase-auto-sync-enabled`、`gain-cloud-marker-v2`、`gain-last-cloud-sync-at`、`apple-health-coach-v1:用户ID`。本机 MCP 健康授权只在当前控制页有效 |

<a name="checks"></a>

## 维护与回归检查

### 生成文件

| 修改的源文件 | 在仓库根目录执行 | 检查结果 |
| --- | --- | --- |
| [index.html](../index.html)、[training-plan-view.js](../training-plan-view.js) 或 [training-plan.css](../training-plan.css) | `node .agents/scripts/generate-liquid-glass-functional.js` | 同步主入口内嵌内容和 [功能副本](../index-liquid-glass-functional.html)。修改缓存资源时同时核对加载清单与 [sw.js](../sw.js)。 |
| 生成脚本所引用的主应用计划逻辑 | `node .agents/scripts/generate-mcp-plan.js` | 更新 [mcp-plan.js](../mcp-plan.js)，不要手改生成副本。两个生成脚本均支持 `--check`。 |

### 自动检查

在仓库根目录运行。前两条检查网页覆盖清单、生成文件和网页单元测试。第三条需先按 [MCP 安装说明](../training-mcp/README.md) 安装依赖。

```powershell
node .agents/scripts/check-webapp-feature-coverage.js
node .agents/scripts/run-full-regression.js
npm.cmd --prefix training-mcp test
```

<a name="coverage-rule"></a>

### 功能与测试对照

下表沿用 [机器可读覆盖清单](webapp-feature-coverage.json) 的 19 个功能 ID。点击 ID 返回对应章节，点击测试名查看断言。新增功能时同步更新两份索引，给出真实测试名。存在未覆盖项时，写明手动检查和建议补充的测试。校验器见 [check-webapp-feature-coverage.js](../.agents/scripts/check-webapp-feature-coverage.js)，清单自身的测试见 [webapp-feature-coverage.test.js](../.agents/tests/webapp-feature-coverage.test.js)。

| 功能 ID | 主要测试文件（省略 `.test.js`） |
| --- | --- |
| [`static-app-shell-pwa`](#static-app-shell-pwa) | [ui-regression](../.agents/tests/ui-regression.test.js) · [liquid-glass-functional-ui](../.agents/tests/liquid-glass-functional-ui.test.js) |
| [`weekly-plan-json-snapshot`](#weekly-plan-json-snapshot) | [daily-log-v2-action-library](../.agents/tests/daily-log-v2-action-library.test.js) · [exercise-library-weekly-plan-audit](../.agents/tests/exercise-library-weekly-plan-audit.test.js) |
| [`exercise-library-resolver`](#exercise-library-resolver) | [exercise-library-weekly-plan-audit](../.agents/tests/exercise-library-weekly-plan-audit.test.js) · [record-protocol-v2-low-token](../.agents/tests/record-protocol-v2-low-token.test.js) · [record-protocol](../.agents/tests/record-protocol.test.js) |
| [`daily-log-v2-and-calendar`](#daily-log-v2-and-calendar) | [daily-log-v2-action-library](../.agents/tests/daily-log-v2-action-library.test.js) · [training-capture](../.agents/tests/training-capture.test.js) |
| [`ai-record-protocol`](#ai-record-protocol) | [record-protocol](../.agents/tests/record-protocol.test.js) · [record-protocol-v2-low-token](../.agents/tests/record-protocol-v2-low-token.test.js) · [record-protocol-chat-scenarios](../.agents/tests/record-protocol-chat-scenarios.test.js) · [record-protocol-live-diagnostics](../.agents/tests/record-protocol-live-diagnostics.test.js) · [record-protocol-docs](../.agents/tests/record-protocol-docs.test.js) |
| [`plan-reconciliation`](#plan-reconciliation) | [record-protocol](../.agents/tests/record-protocol.test.js) · [training-capture](../.agents/tests/training-capture.test.js) · [daily-log-v2-action-library](../.agents/tests/daily-log-v2-action-library.test.js) |
| [`deterministic-local-fallback`](#deterministic-local-fallback) | [record-protocol](../.agents/tests/record-protocol.test.js) · [record-protocol-v2-low-token](../.agents/tests/record-protocol-v2-low-token.test.js) |
| [`correction-and-dose-revision`](#correction-and-dose-revision) | [record-protocol](../.agents/tests/record-protocol.test.js) · [training-capture](../.agents/tests/training-capture.test.js) |
| [`character-chat-and-ai-coach`](#character-chat-and-ai-coach) | [coach-engine](../.agents/tests/coach-engine.test.js) · [ai-coach-context](../.agents/tests/ai-coach-context.test.js) · [record-protocol](../.agents/tests/record-protocol.test.js) · [record-protocol-v2-low-token](../.agents/tests/record-protocol-v2-low-token.test.js) · [character-chat-scroll](../.agents/tests/character-chat-scroll.test.js) · [ui-regression](../.agents/tests/ui-regression.test.js) |
| [`active-training-session`](#active-training-session) | [training-capture](../.agents/tests/training-capture.test.js) · [record-protocol](../.agents/tests/record-protocol.test.js) |
| [`capture-notifications-and-undo`](#capture-notifications-and-undo) | [training-capture](../.agents/tests/training-capture.test.js) · [daily-log-v2-action-library](../.agents/tests/daily-log-v2-action-library.test.js) · [ui-regression](../.agents/tests/ui-regression.test.js) |
| [`weekly-record-history-and-summary`](#weekly-record-history-and-summary) | [training-capture](../.agents/tests/training-capture.test.js) · [ui-regression](../.agents/tests/ui-regression.test.js) |
| [`local-persistence-and-cloud-sync`](#local-persistence-and-cloud-sync) | [training-capture](../.agents/tests/training-capture.test.js) |
| [`timer-counter-background-and-pet`](#timer-counter-background-and-pet) | [ai-coach-context](../.agents/tests/ai-coach-context.test.js) |
| [`training-details-muscle-statistics`](#training-details-muscle-statistics) | [training-enhancements](../.agents/tests/training-enhancements.test.js) |
| [`visual-plan-editor-persistence`](#visual-plan-editor-persistence) | [mcp-week](../.agents/tests/mcp-week.test.js) · [plan-editor](../.agents/tests/plan-editor.test.js) |
| [`weekly-modules-and-bound-recording`](#weekly-modules-and-bound-recording) | [weekly-plan-ui](../.agents/tests/weekly-plan-ui.test.js) |
| [`exercise-media-performance-review`](#exercise-media-performance-review) | [exercise-media](../.agents/tests/exercise-media.test.js) · [daily-log-v2-action-library](../.agents/tests/daily-log-v2-action-library.test.js) |
| [`simple-plan-set-records`](#simple-plan-set-records) | [simple-set-records](../.agents/tests/simple-set-records.test.js) |

### 专项验证

网页全量脚本仅运行 [脚本中列出的检查](../.agents/scripts/run-full-regression.js#L22) 和 `.agents/tests/*.test.js`。以下按改动范围单独执行。浏览器测试请使用隔离数据、本地测试站点和模拟接口，避免使用个人令牌。

| 范围 | 检查入口 |
| --- | --- |
| 启动与手势 | [首屏及离线](../.agents/scripts/verify-training-startup-browser.js) · [液态导航](../.agents/scripts/verify-glass-navigation-browser.js) · [测试专用入口](../training-smoke.js#L1) |
| 排周与记录 | [周计划](../.agents/scripts/verify-weekly-ui-browser.js) · [计划管理](../.agents/scripts/verify-plan-editor-browser.js) · [每组数量](../.agents/scripts/verify-plan-reps-browser.js) · [快捷组数](../.agents/scripts/verify-quick-sets-browser.js) · [按钮对齐](../.agents/scripts/verify-training-alignment-browser.js) · [记录弹窗](../.agents/scripts/verify-record-dialogs-browser.js) |
| 动作库和媒体 | [动作库审计](../.agents/scripts/audit-exercise-library.js) · [媒体加载与切换](../.agents/scripts/verify-exercise-media-browser.js) · [动作库核对报告](exercise-library-audit.md) |
| AI 教练 | [设置与请求](../.agents/scripts/verify-chat-settings-browser.js) · [教练对话](../.agents/scripts/verify-coach-browser.js) · [计划修改](../.agents/scripts/verify-coach-plan-browser.js) · [控件与排周](../.agents/scripts/verify-coach-controls-browser.js) · [统一记录与撤销](../.agents/scripts/verify-unified-records-browser.js) |
| 苹果健康 | [页面与授权](../.agents/scripts/verify-health-browser.js) · [SQL 权限与写入](../.agents/scripts/verify-health-sql.js) 需 PGlite · [签名文件内容、ZIP、令牌与指标](../.agents/scripts/verify-health-shortcut.py) 需 Python 和 lzfse |
| 本机 MCP | [周计划与修改](../training-mcp/test/week.test.mjs) · [逐组、计时器和健康权限](../training-mcp/test/live.test.mjs) · [配对后只读验证](../training-mcp/verify.mjs) |

真机仍需单独核对 iPhone 主屏幕安全区、后台唤醒、扬声器和振动、快捷指令健康权限与自动化。模拟模型响应只能验证应用逻辑。修改源码后，先按函数名重新定位本页对应行号，再核对链接与测试映射。
