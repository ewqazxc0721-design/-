# 训练网页功能与源码索引

[计划](#plan) · [器材与逐组设置](#workout-equipment-records) · [打卡与组数](#sets) · [动作库](#library) · [记录](#history) · [工具](#tools) · [AI 教练](#coach) · [苹果健康](#health) · [本机 MCP](#mcp) · [云同步与备份](#storage) · [回归检查](#checks)

工具页设置卡片、本周训练顺序、训练计划管理及其联动对应 [**v2026.12.20-template-library**](../training-app.js#L1)。[验收步骤](plan-editor-validation.md) 可逐项核对。其他功能沿用原索引，若行号变化请按函数名定位。

| 想查的问题 | 先看这里 | 再看这里 |
| --- | --- | --- |
| 第一次用，怎样生成或修改整周计划？ | [新用户引导和定制计划](#personal-plan) | [首次加载和云端核对](#static-app-shell-pwa) |
| 为什么下周没有沿用这周的换序？ | [本周安排与每周默认](#weekly-modules-and-bound-recording) | [默认模板与当周覆盖](#weekly-plan-json-snapshot) |
| 如何新建、替换或分享一个独立模板？ | [训练模板库](#visual-plan-editor-persistence) | [导入预览和冲突处理](../training-template-io.js) |
| 为什么打卡后日历、统计或肌肉图有差异？ | [组数与打卡写入](#simple-plan-set-records) | [日期和日志](#daily-log-v2-and-calendar) · [有效训练组](#training-details-muscle-statistics) |
| 周反馈里的数字来自哪里？ | [训练日志与手动修改](#weekly-record-history-and-summary) | [健康同步及授权](#health) |
| 教练说已记录，怎样确认是否写入？ | [聊天分流](#character-chat-and-ai-coach) | [记录授权与对账](#ai-record-protocol) · [回执和撤销](#capture-notifications-and-undo) |
| 如何改按钮、手势或首屏布局？ | [共用控件与页面入口](#static-app-shell-pwa) | [生成文件与检查命令](#checks) |
| 如何用 Codex 改计划、补记录或读健康数据？ | [本机 MCP 16 个工具](#mcp) | [配对步骤](../training-mcp/README.md) |

<details>
<summary>按文件查找职责</summary>

| 负责内容 | 主要文件 |
| --- | --- |
| 网页启动和共用控件 | [index.html](../index.html) · [training-plan-view.js](../training-plan-view.js) · [training-feature-shell.js](../training-feature-shell.js) · [training-controls.js](../training-controls.js) · [sw.js](../sw.js) |
| 业务逻辑与数据 | [training-app.js](../training-app.js) 连接页面、计划和存储 · [training-core.js](../training-core.js) 计算组数和统计 · [training-records.js](../training-records.js) 处理写入、撤销和对账协议 |
| 交互和样式 | [training-ui.js](../training-ui.js) · [training-plan.css](../training-plan.css) · [training-app.css](../training-app.css) · [training-enhancements.css](../training-enhancements.css) |
| 计划编辑与媒体 | [plan-editor-ui.js](../plan-editor-ui.js) · [plan-editor.css](../plan-editor.css) · [training-template-io.js](../training-template-io.js) · [exercise-media.js](../exercise-media.js) · [exercise-media.css](../exercise-media.css) |
| AI 教练 | [coach-panel.js](../coach-panel.js) 管理面板 · [coach-runtime.js](../coach-runtime.js) 分派命令与网络请求 · [coach-engine.js](../coach-engine.js) 解析训练和计算分析结果 · [coach-planner.js](../coach-planner.js) 编排和校验个人计划 · [coach-planner-ui.js](../coach-planner-ui.js) 处理问卷、预览和确认保存 |
| 苹果健康与云同步 | [apple-health.js](../apple-health.js) · [supabase-health.sql](../supabase-health.sql) · [supabase-cloud-sync.sql](../supabase-cloud-sync.sql) |
| 本机 MCP | [server.mjs](../training-mcp/server.mjs) · [service.mjs](../training-mcp/service.mjs) · [tools.mjs](../training-mcp/tools.mjs) · [mcp.html](../mcp.html) · [mcp-page.js](../mcp-page.js) · [mcp-week.js](../mcp-week.js) · [mcp-live.js](../mcp-live.js) · [mcp-workout.js](../mcp-workout.js) |

</details>

<a name="static-app-shell-pwa"></a>

## 页面启动与共用控件

从 v2026.12.23-storage-startup 起，玻璃脚本异步加载，训练操作就绪后加载页直接淡出。发布时同步更新变更资源在 HTML 和 `sw.js` 中的版本号，动作库还需要更新 `training-plan-view.js`。同一路径、版本号相同的脚本、样式和 JSON 可复用上一版本缓存。手动刷新动作库仍会请求网络。见[缓存升级回归](../.agents/tests/startup-cache.test.js)。

| 位置 | 源码入口 | 维护要点 |
| --- | --- | --- |
| 首屏与加载顺序 | [资源清单](../index.html#L16)、[`startTrainingPlanPreview`](../training-plan-view.js#L524)、[`loadTrainingRuntime`](../training-plan-view.js#L631)、[`startTrainingApp`](../training-app.js#L16502) | 本机计划只用于预排版，加载期间不接受或缓存点击。全部脚本、样式、动作库、计划和记录、训练控件及启动同步方式都确定后才开放操作。[生成脚本](../.agents/scripts/generate-liquid-glass-functional.js#L58) 将首屏代码内嵌到两个 HTML 入口。 |
| 训练数据加载动画 | [加载界面](../index.html#L661)、[样式](../index.html#L481)、[`startTrainingBoot`](../training-plan-view.js#L556)、[`checkCloudAtStartup`](../training-app.js#L207) | 进度按已完成任务数计算。启用自动同步时等待首次云端核对，核对失败可使用本机数据。关键资源失败或停滞 12 秒时提供「重新加载」。仅云端核对超过 12 秒时，可选「先用本机记录」并继续后台核对。减少动态效果只影响动画，切换导航和后台恢复不重播。 |
| 底部导航 | [底栏结构](../index.html#L675)、[`switchTab`](../training-app.js#L18251) | 计划 `plan`、动作库 `library`、记录 `history`、工具 `tools`。前两页在主 HTML，后两页由 [`training-feature-shell.js:16`](../training-feature-shell.js#L16) 和 [`training-feature-shell.js:88`](../training-feature-shell.js#L88) 挂载。切换后再返回时核对星期条、肌肉分布和记录分段复用原画布，搜索框与清空按钮保留原生内容。底栏独立悬浮，不加整宽遮罩。页面自动定位控件时预留底栏、安全区与 10px 间隙。保留动作库首次访问前的排版，离开后暂停隐藏列表的布局。仅在列表完全高于底栏采样区域时跳过背景采样。检查选中日期、搜索、折叠列表展开及数据变化后的日历刷新。 |
| 纯色按钮与玻璃交互 | [共享样式](../training-glass.css) · [场景](../training-glass.js) · [引擎构建](../vendor/moerat-0.1.0/README.md) | 页面启动后按可见范围挂载 WebGL2 画布，输入值和对话正文不参与玻璃采样。滑轨图标与文字随原版镜片折射，选中区域使用纯白字。保留 10px 光学边缘，画布不接收点击。常亮开关的原生滑块不随玻璃放大到轨道外。按钮保留纯色，深色使用 training-plan.css 的 `--dark-glass-surface`。维护两个入口、辅助页与 sw.js 的完整依赖清单。 |
| 玻璃控件 | [按压](../glass-press.js) · [透镜](../glass-docks.js) · [开关](../glass-switch.js) · [表单](../glass-fields.js) | 导航内外圆角同心，静止时各边留白 5px。检查周末拖动与转屏、开关单次切换、菜单键盘操作、禁用 Worker 后的原生交互及离线重载。 |
| 触屏长按 | [交互保护](../training-app.js) · [滑轨恢复](../training-glass.js) | 手指或笔按住普通按钮时反馈留在原位。滑轨接管文字时只采样一次，空白首帧退回原生按钮，稍后重试一次。手指停留时在约 120ms 和 720ms 检查，空白时重绘并在 40ms 后复查。持续空白只暂停本条玻璃，松手后重新挂载。检查无特效模式的右侧按压对齐、长按计时、纵滑取消、列表两端和搜索选字。动作说明只滚动正文，关闭按钮留在底部。 |
| 二级卡片关闭按钮 | [面板](../training-workout-ui.js) · [共享样式](../training-glass.css) · [浏览器检查](../.agents/scripts/verify-glass-navigation-browser.js) | 标题和底部操作位于滚动正文上方，标题下方与正文上方各留 6px。工具页的训练设置、AI 教练设置、云同步、存储管理、苹果健康需逐张检查关闭按钮、焦点圈、滚动条和滚到底后的九点命中。云同步验证期间保留操作行原有高度。 |
| 液态滑动控件 | [`createLiquidDock`](../training-app.js#L15590)、[`layoutNavigation`](../training-app.js#L15772)、[`mount` L520](../training-ui.js#L520 "training-ui.js:520") | 底栏、星期条、肌肉分布、日志与统计、训练顺序分段、教练模式共用拖动和选择逻辑。检查按下、横拖、松手、取消、纵向滚动和键盘操作。底栏拖动用实际位移，连续触摸的绘制补偿最多 2px，停止或反向时归零。检查拖动中的每帧、松手首帧、快速重按、转屏和丢失捕获，保留放大与折射。 |
| 星期条 | [`dayWindowStart` L434](../training-plan-view.js#L434 "training-plan-view.js:434")、[`renderPlanTabs` L441](../training-plan-view.js#L441 "training-plan-view.js:441")、[`setActivePlanDay` L12857](../training-app.js#L12857 "training-app.js:12857")、[`index.html:631`](../index.html#L631) | 窄屏显示四天，从 600 CSS 像素起显示七天。边缘选中时显示相邻日期，手指平移可浏览整周。 |
| 顶部安全区 | [`training-plan-view.js:525`](../training-plan-view.js#L525)、[`index.html:325`](../index.html#L325) | iPhone 主屏幕模式在系统安全区上再留 24px。四页均没有随滚动开启的顶部模糊层。卡片和导航自身的玻璃效果独立。 |
| 按钮、图标与折叠 | [`training-plan.css:73`](../training-plan.css#L73)、[`training-app.css:10`](../training-app.css#L10)、[`renderStepIcon` L1](../training-feature-shell.js#L1 "training-feature-shell.js:1")、[`bindDefaultCollapsedCard` L10](../training-controls.js#L10 "training-controls.js:10")、[`bindDefaultCollapsedCards` L9462](../training-app.js#L9462 "training-app.js:9462") | 共用按钮外观与焦点样式。加减号共用居中 SVG。折叠状态由按钮和内容区共同维护。 |
| PWA 安装与离线 | [应用清单](../manifest.webmanifest)、[`training-app.js:16420`](../training-app.js#L16420)、[`sw.js:1`](../sw.js#L1)、[`sw.js:86`](../sw.js#L86)、[`matchAppAsset` L72](../sw.js#L72 "sw.js:72")、[`rememberAppAsset` L77](../sw.js#L77 "sw.js:77") | 仅清理训练网站的旧版缓存。动图迁移失败时保留旧缓存，离线打开网页仍优先读取当前版本。快捷指令下载绕过旧缓存。 |

<a name="plan"></a>

## 计划

页面顺序为 [训练计划](../index.html#L707) → [肌肉分布](../index.html#L1419) → [本周训练顺序](../index.html#L1427) → [训练计划管理](../index.html#L1434) → [本周打卡管理](../index.html#L1515)。两个「管理」和「新建」打开[弹出卡片](../index.html#L1442)，主页保持原有位置。

<a name="weekly-plan-json-snapshot"></a>

### 默认模板与本周生效计划

| 层级 | 源码入口 | 决定什么 |
| --- | --- | --- |
| 内置模板 | [`training-plan-view.js:17`](../training-plan-view.js#L17) `DEFAULT_PLAN_TEMPLATE`、[`materializeModuleDays` L173](../training-plan-view.js#L173 "training-plan-view.js:173") | 七个模块的动作、组数、每组数量、训练重点和备注由 `modules` 定义，星期顺序由 `schedule.moduleOrder` 指定。 |
| 已保存的长期模板 | [`getPlanTemplate` L212](../training-plan-view.js#L212 "training-plan-view.js:212")、[`normalizePlanTemplate` L185](../training-plan-view.js#L185 "training-plan-view.js:185")、[`setPlanTemplate` L11943](../training-app.js#L11943 "training-app.js:11943") | `gain-plan-template` 保存模板库和每周默认顺序。`libraryIds` 标记用户可见的独立模板，含尚未安排的模板。首次使用从内置的七个模板开始。 |
| 当周安排 | [`getCurrentWeekRange` L397](../training-plan-view.js#L397 "training-plan-view.js:397")、[`isActivePlanOverride` L256](../training-plan-view.js#L256 "training-plan-view.js:256")、[`getPlanDays` L321](../training-plan-view.js#L321 "training-plan-view.js:321") | 以周一为起点，在每周默认顺序上叠加当周有效的网页编辑、教练调整和换序。查看当前计划从这里开始。 |
| 当天日志快照 | [`getDateForPlanDayInCurrentWeek` L14720](../training-app.js#L14720 "training-app.js:14720")、[`buildPlanProgressItemsForDate` L5529](../training-app.js#L5529 "training-app.js:5529")、[`buildDailyLogShell` L5576](../training-app.js#L5576 "training-app.js:5576") | 按实际日期保存当天项目和进度。历史日期以对应日志为准，调整模板时保留已经做过的训练。 |

按 [默认顺序](../training-plan-view.js#L130) 查看七天的动作和训练量。

| 周一 | 周二 | 周三 | 周四 | 周五 | 周六 | 周日 |
| --- | --- | --- | --- | --- | --- | --- |
| [完全休息](../training-plan-view.js#L24) | [练背](../training-plan-view.js#L36) | [腿部 + 核心](../training-plan-view.js#L52) | [胸部主练 + 三头](../training-plan-view.js#L67) | [练肩](../training-plan-view.js#L82) | [休息 + 轻核心恢复](../training-plan-view.js#L97) | [恢复 + 肩胛姿态修正](../training-plan-view.js#L112) |

<a name="weekly-modules-and-bound-recording"></a>

### 本周训练顺序与跨周

| 操作 | 源码入口 | 行为 |
| --- | --- | --- |
| 管理与范围切换 | [`openSchedule` L620](../plan-editor-ui.js#L620 "plan-editor-ui.js:620")、[`loadSchedule` L631](../plan-editor-ui.js#L631 "plan-editor-ui.js:631")、[`createLiquidDock` L12876](../training-app.js#L12876 "training-app.js:12876") | 「管理」打开二级卡片。滑动切换「本周安排」「每周默认」，两个范围均无导入导出入口。切换前如有未保存修改，会先询问是否放弃。 |
| 下拉互换与拖动 | [`renderWeeklySchedule` L656](../plan-editor-ui.js#L656 "plan-editor-ui.js:656")、[`bindOrder` L571](../plan-editor-ui.js#L571 "plan-editor-ui.js:571")、[`moveWeekDay` L650](../plan-editor-ui.js#L650 "plan-editor-ui.js:650") | 已安排模板与目标日互换，未安排模板替换该日。重复出现的模板按星期区分。手柄支持拖动与键盘移动，星期固定，调整先保存在卡片中。 |
| 保存顺序 | [`saveSchedule` L686](../plan-editor-ui.js#L686 "plan-editor-ui.js:686")、[`trainingScheduleSignature` L12113](../training-app.js#L12113 "training-app.js:12113")、[`saveTrainingSchedule` L12120](../training-app.js#L12120 "training-app.js:12120")、[`pinCurrentTrainingDays` L12150](../training-app.js#L12150 "training-app.js:12150") | 点击「保存顺序」后统一校验并写入。本周调整可带单日改动一起移动，实际记录留在原日期。修改每周默认时保留本周内容，新默认从下周生效。 |
| 跨周与前台恢复 | [`watchPlanWeek` L16597](../training-app.js#L16597 "training-app.js:16597")、[`planChecksForWeek` L334](../training-plan-view.js#L334 "training-plan-view.js:334") | 到下周一或恢复前台时检查周界。过期换序失效，按保存的长期模板显示。仅从当前视图过滤带旧日期的勾选，保留无日期的旧数据和历史日志。 |

<a name="visual-plan-editor-persistence"></a>

### 训练计划管理

| 操作 | 源码入口 | 行为 |
| --- | --- | --- |
| 目录与新建 | [`openTemplates` L125](../plan-editor-ui.js#L125 "plan-editor-ui.js:125")、[`renderCatalog` L116](../plan-editor-ui.js#L116 "plan-editor-ui.js:116")、[`newTemplate` L130](../plan-editor-ui.js#L130 "plan-editor-ui.js:130")、[`trainingTemplateCatalog` L11993](../training-app.js#L11993 "training-app.js:11993") | 「管理」打开训练模板库，各行提供编辑和删除。同名模板用编号区分。「新建」直接进入空白编辑卡片，创建后可在训练顺序中选用。 |
| 编辑与草稿 | [`editTemplate` L134](../plan-editor-ui.js#L134 "plan-editor-ui.js:134")、[`loadEditor` L141](../plan-editor-ui.js#L141 "plan-editor-ui.js:141")、[`refresh` L696](../plan-editor-ui.js#L696 "plan-editor-ui.js:696")、[`accountChanged` L712](../plan-editor-ui.js#L712 "plan-editor-ui.js:712") | 从目录打开三级卡片，和新建共用表单，省去再次选择。草稿按账号和模板区分。无草稿时跟随外部更新，模板已删则返回目录。有草稿时保留输入并在保存前检查冲突。 |
| 从动作库添加或替换 | [`trainingTemplateRows` L12050](../training-app.js#L12050 "training-app.js:12050")、[`openLibrary` L304](../plan-editor-ui.js#L304 "plan-editor-ui.js:304")、[`renderLibrary` L323](../plan-editor-ui.js#L323 "plan-editor-ui.js:323") | 旧组合拆成独立动作卡。铅笔与「添加训练动作」共用弹窗，支持主要和辅助肌群、名称、别名及器材筛选。保留适用的数量及器材。 |
| 排序与删除 | [`moveItem` L262](../plan-editor-ui.js#L262 "plan-editor-ui.js:262")、[`showDelete` L281](../plan-editor-ui.js#L281 "plan-editor-ui.js:281")、[`bindOrder` L571](../plan-editor-ui.js#L571 "plan-editor-ui.js:571") | 拖动手柄调整顺序。左滑显示删除，需要再点一次才从草稿移除。样式见 [plan-editor.css](../plan-editor.css)。 |
| 编辑组数和每组数量 | [`doseControls` L153](../plan-editor-ui.js#L153 "plan-editor-ui.js:153")、[`editDose` L197](../plan-editor-ui.js#L197 "plan-editor-ui.js:197")、[`planDose` L342](../training-core.js#L342 "training-core.js:342")、[`renderPlanDay` L453](../training-plan-view.js#L453 "training-plan-view.js:453") | 区分组、轮、次、每侧和时长。计划行突出目标，实做明细在记录页查看。 |
| 创建、保存与放弃 | [`save` L361](../plan-editor-ui.js#L361 "plan-editor-ui.js:361")、[`createTrainingTemplate` L12185](../training-app.js#L12185 "training-app.js:12185")、[`saveTrainingTemplate` L12279](../training-app.js#L12279 "training-app.js:12279")、[`trainingTemplateSignature` L12067](../training-app.js#L12067 "training-app.js:12067") | 新建只入库。保存既有模板更新引用它的安排，保留单日独立调整和历史实练。只改名称和备注保留原有分组，备注沿用 `protein`。放弃修改只撤销当前编辑。 |
| 删除模板 | [`removeTemplate` L381](../plan-editor-ui.js#L381 "plan-editor-ui.js:381")、[`confirmDelete` L405](../plan-editor-ui.js#L405 "plan-editor-ui.js:405")、[`deleteTrainingTemplate` L12191](../training-app.js#L12191 "training-app.js:12191") | 列出本周和每周默认中正在使用该模板的日期。存在引用时须选另一个模板替代，确认后一起更新。未安排模板可直接确认删除。 |
| 组数与历史日志 | [`templateRowLinks` L12082](../training-app.js#L12082 "training-app.js:12082")、[`relinkPlanChecks` L12345](../training-app.js#L12345 "training-app.js:12345")、[`relinkPlanLog` L12362](../training-app.js#L12362 "training-app.js:12362")、[`alignCloudPlanDays` L2787](../training-app.js#L2787 "training-app.js:2787")、[`renderEarlierPlanEntries` L14935](../training-app.js#L14935 "training-app.js:14935") | 按原行、子动作与动作标识迁移记录。已替换的动作留在原日期，显示在「调整前的训练记录」。新动作单独打卡。 |
| 导出所选模板 | [`showTransfer` L416](../plan-editor-ui.js#L416 "plan-editor-ui.js:416")、[`buildTrainingTemplateExport` L59](../training-template-io.js#L59 "training-template-io.js:59")、[`exportTrainingTemplates` L70](../training-template-io.js#L70 "training-template-io.js:70") | 在模板库里勾选一个或多个模板。JSON 仅包含模板内容、动作标识及逐组器材等配置，省去本地模板 ID、星期顺序和实练记录。 |
| 导入预览与冲突 | [`readTemplates` L74](../training-template-io.js#L74 "training-template-io.js:74")、[`previewTrainingTemplates` L117](../training-template-io.js#L117 "training-template-io.js:117")、[`submitTransfer` L452](../plan-editor-ui.js#L452 "plan-editor-ui.js:452")、[`importTrainingTemplates` L121](../training-template-io.js#L121 "training-template-io.js:121") | 新旧文件只读取模板内容，忽略外部 ID 和排期。相同副本跳过，同名异内容默认保留两份，也可跳过或确认覆盖。 |
| 批量写入 | [`newTrainingTemplateId` L12177](../training-app.js#L12177 "training-app.js:12177")、[`storeTrainingTemplateBatch` L12219](../training-app.js#L12219 "training-app.js:12219") | 新增模板分配本地唯一 ID。确认覆盖使用匹配的本地模板 ID。提交前重新校验账号和目录，导入保持现有排期顺序。 |

<a name="sets"></a>

## 打卡、组数与实际训练

<a name="workout-equipment-records"></a>

### 器材、逐组设置和训练状态

记录按钮仍在计划行左侧。右侧圆钮完成或撤回整项。旧计划合写的多个动作可分开操作，同一动作按记录单位和左右侧合并展示，写回时保留各自的计划项和组标识。

- [`movementCards` L153](../training-workout-ui.js#L153 "training-workout-ui.js:153") 统一计划、[`dayProgress` L164](../training-workout-ui.js#L164 "training-workout-ui.js:164") 教练进度和 [`calendarProgress` L168](../training-workout-ui.js#L168 "training-workout-ui.js:168") 日历的计数。历史日从原快照还原每个动作，查看时不改写日志。

- 从训练动作列表下方的[「我的器材」卡片](../index.html#L1486)进入「管理 → 添加器材」。[卡片按钮样式](../training-plan.css#L299)统一了「管理」「设置」和「展开」「收起」的尺寸。双杠和指力板直接加入。哑铃等选好器材再添加规格，在清单里展开或收起。见 [`showInventory` L52](../training-workout-ui.js#L52 "training-workout-ui.js:52")、[`showCatalogue` L69](../training-workout-ui.js#L69 "training-workout-ui.js:69") 和 [`showSpecs` L81](../training-workout-ui.js#L81 "training-workout-ui.js:81")。
- [`loadProfile` L51](../training-workout.js#L51 "training-workout.js:51") 和 [`available` L86](../training-workout.js#L86 "training-workout.js:86") 按动作、器材类型及件数匹配。无适用规格才显示手填。[`commitCard` L297](../training-workout-ui.js#L297 "training-workout-ui.js:297") 保存每组的器材、件数、每件重量和外加总重。移除器材不改变历史记录。器材按规格同步，正式组记录沿用原训练日志。
- 在「训练计划管理 → 新建或编辑 → 预设器材」，[`renderEquipment` L161](../plan-editor-ui.js#L161 "plan-editor-ui.js:161") 绑定当前动作与对应组数，[`openPreset` L610](../training-workout-ui.js#L610 "training-workout-ui.js:610") 复用训练时的器材选择器。[`planEquipmentForRows` L12436](../training-app.js#L12436 "training-app.js:12436") 按动作和原行对应关系保存 `equipmentPresets`，随模板保存并跟随动作排序。[`usablePresets` L119](../training-workout.js#L119 "training-workout.js:119") 检查个人库存，规格移除不影响历史记录。
- [`prepareChecks` L254](../training-workout-ui.js#L254 "training-workout-ui.js:254") 处理单项勾选和整天完成。[`matchDraft` L352](../training-workout-ui.js#L352 "training-workout-ui.js:352") 校验日期、动作、侧别和已有组的修订信息。[`completedSpec` L230](../training-workout-ui.js#L230 "training-workout-ui.js:230") 保留手动输入，[`setEquipment` L413](../training-core.js#L413 "training-core.js:413") 对新组使用计划预设。[`commitTrainingEntries` L5331](../training-app.js#L5331 "training-app.js:5331") 在同一次本机写入中保存日志、更新勾选并清除本次合并的草稿，失败则回滚。
- [`draftStore` L256](../training-workout.js#L256 "training-workout.js:256") 将未提交的进度按账号、日期和动作暂存到本机。[`currentDraft` L430](../training-workout-ui.js#L430 "training-workout-ui.js:430") 在暂存、手动保存和加号自动完成时检查草稿版本。[`refreshEstimate` L762](../training-workout-ui.js#L762 "training-workout-ui.js:762") 在计数器下显示本动作估时，开始训练后在计划页和教练进度显示整场估时。[`wakeManager` L232](../training-workout.js#L232 "training-workout.js:232") 处理常亮申请和释放，开关只放在「工具 → 训练设置」。
- [`recordBook` L190](../training-workout.js#L190 "training-workout.js:190") 依动作、器材和计量方式统计，排除仅按计划勾选且未确认过的组。[`personalRecord` L901](../training-workout-ui.js#L901 "training-workout-ui.js:901") 显示个人纪录并链接对应日期。
- [草稿与预设验收](../.agents/scripts/verify-workout-drafts-browser.js) · [专项回归](../.agents/tests/workout-first.test.js) · [周计划与双端同步](../.agents/tests/weekly-plan-ui.test.js)

<a name="simple-plan-set-records"></a>

### 记录组数与一键完成

| 操作 | 源码入口 | 应核对的行为 |
| --- | --- | --- |
| 计划行和进度标签 | [`renderPlanProgressChip` L374](../training-plan-view.js#L374 "training-plan-view.js:374")、[`renderPlanDay` L451](../training-plan-view.js#L451 "training-plan-view.js:451")、[`training-plan.css:7`](../training-plan.css#L7) | 勾选按钮固定在同一条右边线上，进度标签独立靠右。完成后隐藏进度标签，保留计划目标和「查看记录」。展开只列每组明细。 |
| 打开记录组数 | [`planGroupContext` L221](../training-ui.js#L221 "training-ui.js:221")、[`getPlanGroupSpecs` L5427](../training-app.js#L5427 "training-app.js:5427")、[`planSetTargets` L429](../training-core.js#L429 "training-core.js:429")、[`dayGroups` L162](../training-workout.js#L162 "training-workout.js:162")、[`openPlan` L393](../training-workout-ui.js#L393 "training-workout-ui.js:393")、[`renderQuick` L506](../training-workout-ui.js#L506 "training-workout-ui.js:506") | 每个动作单独计数。兼容旧计划行，同一动作合并展示，按原行和槽位写回。 |
| 器材和逐组设置 | [`settingRow` L35](../training-workout-ui.js#L35 "training-workout-ui.js:35")、[`showDetails` L554](../training-workout-ui.js#L554 "training-workout-ui.js:554") | 使用统一的液态玻璃按钮选择当前组器材、修改各组次数或时长。计数器保留数值，常规暂存不显示额外提示行。 |
| 取消记录与关闭 | [`cancelQuick` L458](../training-workout-ui.js#L458 "training-workout-ui.js:458") | 「取消记录」只清除当前动作对应版本的未保存草稿，不撤销已保存的打卡。「×」保留草稿。 |
| 计数和保存 | [`step` L545](../training-workout-ui.js#L545 "training-workout-ui.js:545")、[`showDetails` L554](../training-workout-ui.js#L554 "training-workout-ui.js:554")、[`saveQuickGroups` L471](../training-workout-ui.js#L471 "training-workout-ui.js:471")、[`returnTimer` L253](../training-ui.js#L253 "training-ui.js:253") | 通过加号达到计划组数时自动保存并关闭。手输、减组或额外加组可手动保存。保存前复查计划与记录版本，关闭时归还工具页原倒计时器。 |
| 勾选、取消、一键完成 | [`togglePlanCheck` L13365](../training-app.js#L13365 "training-app.js:13365")、[`completeDay` L13388](../training-app.js#L13388 "training-app.js:13388") → [`savePlanChecks` L279](../training-ui.js#L279 "training-ui.js:279")、[`completeQuickDay` L312](../training-ui.js#L312 "training-ui.js:312")、[`checkCard` L302](../training-workout-ui.js#L302 "training-workout-ui.js:302") | 按选中星期对应的日期写入。勾选保留草稿改过的器材和数量，按计划补齐其余组，取消撤回关联组。纯提醒只记完成状态。 |
| 记录每组数值 | [`prescribedValue` L381](../training-core.js#L381 "training-core.js:381")、[`setQuantity` L397](../training-core.js#L397 "training-core.js:397")、[`recordPlanGroups` L432](../training-core.js#L432 "training-core.js:432") | 区分次数、秒数和左右侧。勾选只给新补的组填入可确定的目标，保留已有测量值。区间目标或未填的数量可只记组数。减组或取消打卡后，重新勾选复用原组 ID。单独删除的组保留 `removedIndividually` 标记，补组时不复用该组的重量。 |
| 休息日提醒 | [`isRestInstruction` L590](../training-core.js#L590 "training-core.js:590")、[`syncReminderProgress` L594](../training-core.js#L594 "training-core.js:594")、[`projectWeek` L602](../training-core.js#L602 "training-core.js:602") | 纯提醒按当天的完成清单保留勾选。旧日志中的提醒进度随勾选更新，勾选其他项目时不会被清除。 |
| 同名动作换位 | [`getDailyLogs` L418](../training-plan-view.js#L418 "training-plan-view.js:418")、[`normalizePlanLog` L140](../training-core.js#L140 "training-core.js:140")、[`availableEntryId` L97](../training-core.js#L97 "training-core.js:97") | 旧组跟随原动作。新动作占用旧位置时分配独立编号。读取和合并时分开旧日志中编号重复且仍可区分的记录。 |
| 保存后的联动 | [`rebuildSetProgress` L554](../training-core.js#L554 "training-core.js:554")、[`projectWeek` L602](../training-core.js#L602 "training-core.js:602")、[`commitTrainingEntries` L5331](../training-app.js#L5331 "training-app.js:5331") | 从有效组重算项目进度，按日志日期归周。日志、勾选和元数据一起保存，随后更新摘要、各视图及同步队列。 |
| 清空本周打卡 | [`resetPlanChecks` L13407](../training-app.js#L13407 "training-app.js:13407")、[`clearQuickGroups` L535](../training-core.js#L535 "training-core.js:535") | 撤回本周计划打卡和快捷组数，保留其他周、独立补记、备注及身体数据。 |

<a name="active-training-session"></a>

### 训练会话

- [`startTrainingSession` L8234](../training-app.js#L8234 "training-app.js:8234") 与 [`continueTrainingSession` L8203](../training-app.js#L8203 "training-app.js:8203") 保存或恢复所选训练日、角色和事件草稿。已有未结束的会话时先处理原会话。
- [`finishTrainingSession` L8264](../training-app.js#L8264 "training-app.js:8264") 和 [`finishWithSets` L438](../training-ui.js#L438 "training-ui.js:438") 处理结束保存或放弃。保存时核对会话日期、挂接计划项和超出目标的部分，放弃时不提交草稿。

<a name="training-details-muscle-statistics"></a>

### 肌肉分布与训练统计

| 位置 | 源码入口 | 计算方式 |
| --- | --- | --- |
| 计划设计 / 实际完成 | [`renderPlanMap` L167](../training-ui.js#L167 "training-ui.js:167")、[`bodySVG` L97](../training-ui.js#L97 "training-ui.js:97")、[`mapHTML` L132](../training-ui.js#L132 "training-ui.js:132") | 设计图按选中日的计划动作标出肌群，实际图按同日已存日志计算。前后视图只绘制涉及的肌群。刷新图形时保留切换按钮。 |
| 有效训练量 | [`observations` L191](../training-core.js#L191 "training-core.js:191")、[`stats` L268](../training-core.js#L268 "training-core.js:268")、[`mergeSets` L66](../training-core.js#L66 "training-core.js:66") | 合并逐组和旧记录，避免重复计数。力量训练排除热身、恢复活动、已删除组和待解冲突。没有实做数量时不把计划目标当成测量值。 |
| 记录 → 训练统计 | [`training-feature-shell.js:67`](../training-feature-shell.js#L67)、[`renderStats` L187](../training-ui.js#L187 "training-ui.js:187")、[`calendarHTML` L196](../training-ui.js#L196 "training-ui.js:196")、[`trendHTML` L205](../training-ui.js#L205 "training-ui.js:205") | 按本周、上周、本月、近 30 天或自定义范围显示训练天数、正式组、总次数、计时秒数、日历、肌肉分布和动作进步。布局见 [training-enhancements.css](../training-enhancements.css)。 |
| 从统计日历补记或修正 | [`showDay` L458](../training-ui.js#L458 "training-ui.js:458")、[`openEditor` L343](../training-ui.js#L343 "training-ui.js:343")、[`prepareEntry` L379](../training-ui.js#L379 "training-ui.js:379")、[`planSourceText` L496](../training-core.js#L496 "training-core.js:496")、[`saveEntries` L425](../training-ui.js#L425 "training-ui.js:425")、[`validateSet` L17](../training-core.js#L17 "training-core.js:17") | 补记、修正或处理同步冲突。保存修改前需完成或删除待记录组。组合动作按各自目标核对。删除单组后按组 ID 保留其他组已确认的次数、计时和重量，仍可从计划页修改或取消。 |

<a name="library"></a>

## 动作库

[列表准备和筛选](../training-app.js#L1642) 在启动时分批排版隐藏的动作行。首次点开即可滚到末项。动作目录、检索词、筛选条件或选中项改变时重新核对结果，筛选状态由 [动作库控件](../training-ui.js) 提供。离开后列表暂停排版，返回时保留原按钮和滚动位置。

[底栏拖动](../training-app.js#L15588) 在按下时测量按钮，松手时直接使用本次手势的位置。检查快速横滑、竖滑取消、旋转后重测和启动后立刻进入动作库。[玻璃效果](../training-glass.js) 在启动页淡出时预热绘制程序，启动页关闭后接入控件。

[动作列表滚动](../training-app.css#L180) 到达两端时，继续滑动不会带动页面。从列表外上滑仍能访问「我的器材」。检查 [底栏手势](../glass-docks.js) 时，先小幅横移再上滑应取消拖动。浏览器工具栏收放时，固定底栏的画布边距应保持一致，见 [引擎构建](../vendor/moerat-0.1.0/build.mjs)。

<a name="exercise-library-resolver"></a>

### 搜索、识别与图解

| 位置 | 源码入口 | 维护要点 |
| --- | --- | --- |
| 独立动作库页面 | [`index.html:1468`](../index.html#L1468)、[`renderExerciseLibrary` L1467](../training-app.js#L1467 "training-app.js:1467")、[`bindExerciseLibraryControls` L1490](../training-app.js#L1490 "training-app.js:1490")、[`filterLibrary` L507](../training-ui.js#L507 "training-ui.js:507") | 按名称、肌群、器材和类别筛选。「类别」下的「街健专项」按进阶顺序列出前水平、俄挺和单手引体。组合筛选保留其顺序，切回「全部」恢复原排序。列表间距与完整行显示见 [`training-app.css:180`](../training-app.css#L180)。 |
| 动作目录 | [actions.json](../训练动作库/actions.json)、[`loadExerciseLibraryFromFiles` L1383](../training-app.js#L1383 "training-app.js:1383")、[`getDefaultExerciseLibrary` L1130](../training-app.js#L1130 "training-app.js:1130")、[`getExerciseLibrary` L1199](../training-app.js#L1199 "training-app.js:1199") | 合并内置动作、图解、别名、文件目录和自定义动作。[上游文本资料](../训练动作库/upstream-opengym.json) 与媒体分开维护。 |
| 动作身份 | [`resolveExerciseMention` L1305](../training-app.js#L1305 "training-app.js:1305")、[`getExerciseActionForPlanItem` L1372](../training-app.js#L1372 "training-app.js:1372")、[`exerciseCatalog` L79](../coach-engine.js#L79 "coach-engine.js:79") | 计划、聊天和教练改计划共用完整动作库。检查别名、相似动作、组合动作的 `exerciseKey`，避免为单个例子单写判断。 |
| 图解页面 | [`openExerciseLibraryGuideModal` L1457](../training-app.js#L1457 "training-app.js:1457")、[`renderPlanGuideModal` L12459](../training-app.js#L12459 "training-app.js:12459")、[`renderGuideMediaCard` L12411](../training-app.js#L12411 "training-app.js:12411") | 动作库和训练计划都能打开图解。关闭后保留原来的筛选和滚动位置。 |

<a name="exercise-media-performance-review"></a>

### 动作动画与缓存

- 共 204 个目录动作，[媒体清单](../训练动作库/media-manifest.json) 含 207 组演示，包括两个额外视角和一项旧计划兼容资源。详见[原有演示](../media-review/2026-12-19-ai/release-review.json)和[新增街健演示](../media-review/2026-12-27-street/release-review.json)。
- 动作库和模板编辑器通过 `isStreetSkillLibraryMatch` 按专项展开搜索。计划按完整名称、别名或稳定键识别动作。专项标记 `street-skill` 仅供手动选择，通用健身计划保留原有候选池。
- [`prepare` L127](../exercise-media.js#L127 "exercise-media.js:127")、[`ensureAssets` L111](../exercise-media.js#L111 "exercise-media.js:111") 和 [`render` L40](../exercise-media.js#L40 "exercise-media.js:40") 分别负责预热、读取清单和渲染。[`canAnimateAVIF` L13](../exercise-media.js#L13 "exercise-media.js:13") 与 [`sourcesFor` L31](../exercise-media.js#L31 "exercise-media.js:31") 决定动画 AVIF、WebP、压缩 GIF 和原图的可用顺序。
- [`hydrate` L89](../exercise-media.js#L89 "exercise-media.js:89")、[`play` L58](../exercise-media.js#L58 "exercise-media.js:58") 与 [`sw.js:95`](../sw.js#L95) 处理加载、自动播放和媒体缓存。检查节省流量、减少动态效果、切换视角、离屏暂停和离线回退。参见 [媒体复核](exercise-media-review.md)、[浏览器报告](ai-media-browser-report.json) 和 [第三方说明](third-party-notices.md)。

<a name="history"></a>

## 记录

<a name="daily-log-v2-and-calendar"></a>

### 训练日志与日历

| 位置 | 源码入口 | 显示与写入 |
| --- | --- | --- |
| 训练日志 / 训练统计 | [`selectHistoryView` L32](../training-ui.js#L32 "training-ui.js:32")、[`training-feature-shell.js:17`](../training-feature-shell.js#L17) | 切换时保留日历所选日期和统计范围。日志页依次显示近三个月趋势、训练日历、本周反馈、已保存的周记录。 |
| 训练日历 → 某天 | [`renderCalendar` L14630](../training-app.js#L14630 "training-app.js:14630")、[`renderCalendarDetail` L14775](../training-app.js#L14775 "training-app.js:14775")、[`getCalendarPlanProgressItems` L14686](../training-app.js#L14686 "training-app.js:14686")、[`renderCalendarPlanProgressList` L14728](../training-app.js#L14728 "training-app.js:14728")、[`planGroups` L520](../training-core.js#L520 "training-core.js:520") | 日历格打开当天计划进度、组合动作的实际组数和日志。休息日提醒单独显示，不计入正式组。本周没有存档的日期可预览计划。保存只更新本次编辑过的字段。[`getDailyLogCloudStatus` L14606](../training-app.js#L14606 "training-app.js:14606") 和 [`refreshCalendarCloudStatus` L14622](../training-app.js#L14622 "training-app.js:14622") 在弹窗中区分待同步和已同步。删除当天日志走 [`removeDailyRecord` L14951](../training-app.js#L14951 "training-app.js:14951")。 |
| 三种记录弹窗 | [`training-feature-shell.js:365`](../training-feature-shell.js#L365)、[`training-feature-shell.js:469`](../training-feature-shell.js#L469)、[`training-feature-shell.js:477`](../training-feature-shell.js#L477)、[`openRecordDialog` L15099](../training-app.js#L15099 "training-app.js:15099")、[`bindHistoryModalControls` L16228](../training-app.js#L16228 "training-app.js:16228") | 分别为周反馈、日历详情和已保存周记录详情。共用弹窗标题和关闭行为，样式见 [`training-app.css:1670`](../training-app.css#L1670)。 |
| 近三个月趋势 | [`buildTrendAnalysisContext` L3839](../training-app.js#L3839 "training-app.js:3839")、[`generateTrendAnalysis` L13303](../training-app.js#L13303 "training-app.js:13303") | “AI 分析最近记录”整合日历记录、已保存周反馈和当前表单。教练面板内的本地分析见下方 AI 章节。 |

<a name="weekly-record-history-and-summary"></a>

### 本周反馈与已保存周记录

| 字段或操作 | 源码入口 | 来源和规则 |
| --- | --- | --- |
| 体重和睡眠 | [`weeklyFeedback` L172](../apple-health.js#L172 "apple-health.js:172")、[`refreshWeeklyFeedback` L13625](../training-app.js#L13625 "training-app.js:13625")、[`importAutoSleepCsv` L10810](../training-app.js#L10810 "training-app.js:10810") | 周一至今天的体重按称重日填写。睡眠按醒来日计算平均时长和最晚入睡时间。页面直接读取苹果健康同步结果，也可导入 AutoSleep CSV。 |
| 训练完成天数、俯卧撑最高一组、引体最高一组、本周引体总量 | [`weeklyFeedbackMetrics` L311](../training-core.js#L311 "training-core.js:311") | 从本周截至今天的有效训练日志统计。天数按力量训练日计算，单组最高值取已知次数，缺少有效数量时留空。 |
| 手动调整 | [`markFeedbackEdit` L13617](../training-app.js#L13617 "training-app.js:13617")、[`restoreWeeklyAutomatic` L13663](../training-app.js#L13663 "training-app.js:13663") | 浅蓝色为自动值。手填和历史快照受保护，恢复自动填写后重新取数，保留饮食、状态和备注。 |
| 保存、折叠和查看详情 | [`saveWeek` L14996](../training-app.js#L14996 "training-app.js:14996")、[`renderHistory` L15176](../training-app.js#L15176 "training-app.js:15176")、[`openHistoryRecordModal` L15115](../training-app.js#L15115 "training-app.js:15115") | 周反馈按保存时的数值形成快照。列表默认折叠，点详情弹出独立卡片，可复制 JSON。 |
| 载入与删除 | [`loadHistoryEntryToCurrentForm` L15144](../training-app.js#L15144 "training-app.js:15144")、[`backupCurrentDraft` L15041](../training-app.js#L15041 "training-app.js:15041")、[`restoreDraftBackup` L15060](../training-app.js#L15060 "training-app.js:15060")、[`deleteActiveHistoryEntry` L15167](../training-app.js#L15167 "training-app.js:15167") | 载入历史前备份当前草稿。删除周记录和删除单日日志是两个入口。 |
| 反馈与下周计划 | [`generateAiWeeklyAnalysis` L13112](../training-app.js#L13112 "training-app.js:13112")、[`generateAiNextWeekPlan` L13141](../training-app.js#L13141 "training-app.js:13141")、[`adoptAiPlan` L13169](../training-app.js#L13169 "training-app.js:13169") | 可保存教练反馈、预览和采用下周计划。采用会更新长期模板。旧的一句话填写、AI 周总结草稿卡片已移除，[`generateAiWeeklySummaryDraft` L6122](../training-app.js#L6122 "training-app.js:6122") 仍维护内部摘要。 |

<a name="tools"></a>

## 工具

<a name="timer-counter-background-and-pet"></a>

### 计数器、倒计时与个性化

| 位置 | 源码入口 | 维护要点 |
| --- | --- | --- |
| 独立计数器 | [`training-feature-shell.js:90`](../training-feature-shell.js#L90)、[`stepCounter` L15411](../training-app.js#L15411 "training-app.js:15411")、[`counterAdd` L15415](../training-app.js#L15415 "training-app.js:15415")、[`counterReset` L15420](../training-app.js#L15420 "training-app.js:15420") | 工具页保存独立计数值。计划弹窗复用步进逻辑，每个动作的完成组数单独保存。 |
| 倒计时与提醒 | [`initPortableTools` L15972](../training-app.js#L15972 "training-app.js:15972")、[`timerStart` L15872](../training-app.js#L15872 "training-app.js:15872")、[`timerPause` L15898](../training-app.js#L15898 "training-app.js:15898")、[`timerReset` L15910](../training-app.js#L15910 "training-app.js:15910")、[`adjustTimerBySeconds` L15925](../training-app.js#L15925 "training-app.js:15925") | 预设、输入、长按加减和计划弹窗共用计时状态。[`handleTimerWakeCheck` L15844](../training-app.js#L15844 "training-app.js:15844") 在回到前台时核对结束时间，[`finishTimerAndAlarm` L15796](../training-app.js#L15796 "training-app.js:15796") 处理到点和铃声。 |
| 网页背景和教练头像 | [`handleBackgroundUpload` L10911](../training-app.js#L10911 "training-app.js:10911")、[`handleAiPetIconUpload` L11021](../training-app.js#L11021 "training-app.js:11021")、[`updateAiPetVisibility` L9470](../training-app.js#L9470 "training-app.js:9470") | 背景、头像与显示设置分别保存。检查重载、恢复默认、横竖屏及底部安全区。 |
| 训练反馈和提醒 | [`handleAiExerciseCompleted` L13052](../training-app.js#L13052 "training-app.js:13052")、[`handleAiMilestone` L13075](../training-app.js#L13075 "training-app.js:13075")、[`handleAiDayComplete` L13097](../training-app.js#L13097 "training-app.js:13097")、[`maybeTriggerLateNightSleepReminder` L4160](../training-app.js#L4160 "training-app.js:4160")、[`remind` L367](../coach-panel.js#L367 "coach-panel.js:367") | 区分动作反馈、进度里程碑、完成反馈、深夜提醒和教练定期提醒。检查重复触发、安静模式和页面可见性。 |

「训练设置」、[AI 教练设置](#coach)、[云同步](#storage) 和 [苹果健康](#health) 共用右侧「设置」入口和二级卡片样式。[入口](../training-feature-shell.js#L130) 由 [toolSettings](../training-workout-ui.js#L824) 打开。[openSheet 和 returnSettings](../training-ui.js#L484) 移动及归还原表单，保留输入值与事件绑定。关闭时重新遮住密钥，健康设置打开时刷新。

<a name="coach"></a>

## AI 教练

<a name="character-chat-and-ai-coach"></a>

<a name="personal-plan"></a>

### 新用户引导和定制计划

| 入口 | 源码位置 | 负责的功能 |
| --- | --- | --- |
| 首次提示 | [`index.html:709`](../index.html#L709)、[`fresh` L32](../coach-planner-ui.js#L32 "coach-planner-ui.js:32")、[`ready` L44](../coach-planner-ui.js#L44 "coach-planner-ui.js:44")、[`refreshWelcome` L40](../coach-planner-ui.js#L40 "coach-planner-ui.js:40")、[`hasTraining` L83](../coach-planner.js#L83 "coach-planner.js:83") | 启动时创建的空日志不算训练。启用自动同步后，完成版本核对再判定是否显示。可跳过提示，不影响以后定制。 |
| 计划管理和聊天入口 | [`index.html:1470`](../index.html#L1470)、[`chooseAdjustment` L236](../coach-panel.js#L236 "coach-panel.js:236")、[`show` L147](../coach-panel.js#L147 "coach-panel.js:147")、[`fromChat` L67](../coach-planner-ui.js#L67 "coach-planner-ui.js:67")、[`fromChat` L46](../coach-planner.js#L46 "coach-planner.js:46") | 可从「训练计划管理 → 管理 → 找 AI 教练定制整周计划」或聊天打开。识别到整周定制请求时预填表单，绕过普通聊天历史和自动记账。 |
| 身体资料和时间 | [`formHtml` L183](../coach-planner-ui.js#L183 "coach-planner-ui.js:183")、[`normalize` L24](../coach-planner.js#L24 "coach-planner.js:24")、[`schedule` L20](../coach-planner.js#L20 "coach-planner.js:20")、[`training-app.css:1595`](../training-app.css#L1595) | 年龄、身高、体重可留空。选择目标、重点部位、基础、时间和器材。修改每周天数会分配日期，可再点选训练日。 |
| 生成和校验 | [`generate` L296](../coach-planner-ui.js#L296 "coach-planner-ui.js:296")、[`request` L241](../coach-planner.js#L241 "coach-planner.js:241")、[`catalog` L92](../coach-planner.js#L92 "coach-planner.js:92")、[`validate` L145](../coach-planner.js#L145 "coach-planner.js:145")、[`localPlan` L192](../coach-planner.js#L192 "coach-planner.js:192") | `personal_plan` 请求只使用确认的问卷、器材允许的动作和修改所需的草稿。模型只能选择动作键和剂量。当前动作库决定单位和单侧标记。无连接时可选本机方案。 |
| 整周预览和修改 | [`previewHtml` L208](../coach-planner-ui.js#L208 "coach-planner-ui.js:208")、[`editorHtml` L235](../coach-planner-ui.js#L235 "coach-planner-ui.js:235")、[`saveDay` L289](../coach-planner-ui.js#L289 "coach-planner-ui.js:289")、[`loadSaved` L95](../coach-planner-ui.js#L95 "coach-planner-ui.js:95") | 训练日可改动作、组数和每组数量，也可让 AI 修改。重开时从当前模板读取真实计划。纯休息日保留日期，不增加打卡项目。 |
| 应用为每周计划 | [`guard` L118](../coach-planner-ui.js#L118 "coach-planner-ui.js:118")、[`storePlan` L126](../coach-planner-ui.js#L126 "coach-planner-ui.js:126")、[`includeExistingTrainingLibrary` L11923](../training-app.js#L11923 "training-app.js:11923")、[`setPlanTemplate` L11943](../training-app.js#L11943 "training-app.js:11943") | 确认后采用整周方案，保留用户已建模板和本周已开始、已记录或单独调整的日期。遇到不同内容的同 ID 模板会重新分配标识。账号、周次、计划、进度或动作库变化时重新预览，未保存的模板或排期会阻止采用。 |

### 聊天、分析、记忆和修改计划

| 入口 | 源码位置 | 负责的功能 |
| --- | --- | --- |
| 教练头像与面板 | [`training-feature-shell.js:318`](../training-feature-shell.js#L318)、[`training-feature-shell.js:332`](../training-feature-shell.js#L332)、[`openAiCoachPanel` L16039](../training-app.js#L16039 "training-app.js:16039")、[`show` L147](../coach-panel.js#L147 "coach-panel.js:147") | 打开聊天、分析、记忆三种模式，显示当日进度、快捷操作与消息。 |
| 设置、连接测试与发送 | [`getDefaultAiSettings` L3198](../training-app.js#L3198 "training-app.js:3198")、[`saveAiSettings` L3264](../training-app.js#L3264 "training-app.js:3264")、[`testAiConnection` L16092](../training-app.js#L16092 "training-app.js:16092")、[`sendCharacterChat` L9266](../training-app.js#L9266 "training-app.js:9266") | 默认模型为 `deepseek-flash`，可手选 `deepseek-v4-pro`。测试会先保存表单设置，再请求连接。排查“测试成功但聊天失败”时还要看实际聊天路径。 |
| 请求及费用 | [`callCharacterChat` L8577](../training-app.js#L8577 "training-app.js:8577")、[`callAiCoach` L10109](../training-app.js#L10109 "training-app.js:10109")、[`request` L85](../coach-runtime.js#L85 "coach-runtime.js:85")、[`policy` L513](../coach-engine.js#L513 "coach-engine.js:513")、[`cost` L520](../coach-engine.js#L520 "coach-engine.js:520") | 分别检查聊天和教练任务的直连或代理配置、模型路由和本地费用估算。 |
| 角色与记忆 | [`importCharacterCard` L8419](../training-app.js#L8419 "training-app.js:8419")、[`bindCharacterCardControls` L16161](../training-app.js#L16161 "training-app.js:16161")、[`memories` L101](../coach-panel.js#L101 "coach-panel.js:101")、[`saveMemory` L16](../coach-runtime.js#L16 "coach-runtime.js:16")、[`facts` L22](../coach-runtime.js#L22 "coach-runtime.js:22") | 每个角色在本机最多保留 50 条记忆，构建教练上下文时取最近 12 条。记忆、聊天历史和训练日志各自存储。 |
| 本周复盘与本地分析 | [`analytics` L73](../coach-panel.js#L73 "coach-panel.js:73")、[`exerciseDetails` L294](../coach-engine.js#L294 "coach-engine.js:294")、[`analyses` L328](../coach-engine.js#L328 "coach-engine.js:328")、[`query` L380](../coach-engine.js#L380 "coach-engine.js:380") | 从有效日志比较各周、动作表现和肌群。区分目标组数、已做组数和已知的每组次数。缺失的次数不可从完成勾选反推。 |
| 聊天消息分流 | [`performCharacterChat` L9315](../training-app.js#L9315 "training-app.js:9315")、[`route` L178](../coach-runtime.js#L178 "coach-runtime.js:178") | 优先处理整周定制，再识别排周、计划编辑和训练会话，再处理待确认记录、本地查询或模型请求。排查“追加动作”时先区分修改计划和补记已经做完的动作。 |
| 直接改当天计划 | [`planCommand` L108](../coach-engine.js#L108 "coach-engine.js:108")、[`editPlan` L309](../coach-runtime.js#L309 "coach-runtime.js:309")、[`writeDay` L286](../coach-runtime.js#L286 "coach-runtime.js:286") | 使用完整动作库匹配，歧义时让用户选择。直接命令只写本周指定日，保护未保存的编辑和进行中的训练，保留已完成记录。 |
| 单日调整预览 | [`adjust` L302](../coach-panel.js#L302 "coach-panel.js:302")、[`applyPreview` L352](../coach-panel.js#L352 "coach-panel.js:352") | 确认时检查计划和训练进度是否变化。可选择只改本周当天，或同时修改长期模板。 |
| 重排本周 | [`weekRequest` L429](../coach-engine.js#L429 "coach-engine.js:429")、[`checkWeekOrder` L468](../coach-engine.js#L468 "coach-engine.js:468")、[`adjustWeek` L192](../coach-panel.js#L192 "coach-panel.js:192")、[`applyWeekPreview` L279](../coach-panel.js#L279 "coach-panel.js:279") | 支持互换、明确顺序和建议排期，本地建议见 [`localWeekOrder` L492](../coach-engine.js#L492 "coach-engine.js:492")。只对现有日期做排列，固定已开始的训练日。点“应用到本周”时重新校验，保留长期模板。 |

**旧入口辨认**　[实时语音脚本](../ai-companion.js) 和 [Netlify 会话函数](../netlify/functions/realtime-session.mjs#L7) 仍在仓库，当前主站的 [运行时清单](../index.html#L16) 没有挂载这套语音界面。旧的 `generateDailyAdjust` 也已退出页面操作流程。

<a name="ai-record-protocol"></a>

### 训练自动记录和写入授权

1. [`saveAiSettings` L3264](../training-app.js#L3264 "training-app.js:3264") 和 [`capture` L1628](../training-records.js#L1628 "training-records.js:1628") 共同控制聊天写入。每轮先取得许可，提交时重新核对。中途关闭“训练自动记录”会使在途许可失效，手动打卡和历史编辑仍可用。
2. 简单报组和逐组列表先看 [`parse` L167](../coach-engine.js#L167 "coach-engine.js:167") 与 [`transact` L223](../coach-engine.js#L223 "coach-engine.js:223")。只有组数时保留稳定的组 ID 和未知数量，后续可在原组补充实做次数。
3. 复杂消息经 [`buildCompactRecordProtocolRequest` L4429](../training-app.js#L4429 "training-app.js:4429")、[`adaptAiRecordEnvelope` L812](../training-records.js#L812 "training-records.js:812") 和 [`decideRecordProtocolCandidate` L990](../training-records.js#L990 "training-records.js:990") 检查 `record_candidates`、证据、日期和单位。新记录使用 [`recordExtractionRules` L3118](../training-app.js#L3118 "training-app.js:3118") 的内置规则。旧自定义协议用于备份兼容。
4. [`applyRecordProtocol` L1443](../training-records.js#L1443 "training-records.js:1443")、[`recordChatTurn` L9283](../training-app.js#L9283 "training-app.js:9283") 和 [`run` L1601](../training-records.js#L1601 "training-records.js:1601") 负责应用决策及提交。[`projectWrittenTrainingFacts` L9092](../training-app.js#L9092 "training-app.js:9092") 只将已写入的训练事实用于更新计划。存储失败时回滚，渲染和同步安排在提交后。核实结果看回执和目标日期日志。

<a name="plan-reconciliation"></a>

### 计划对账

[`reconcileTrainingFactWithPlan` L6443](../training-app.js#L6443 "training-app.js:6443") 将训练事实与目标日期快照匹配。缺数量或目标不一致时可进入待确认状态，超出计划的量可拆为额外训练。[`applyPlanProgressDecisionToLog` L6558](../training-app.js#L6558 "training-app.js:6558") 更新对应进度，[`handlePendingPlanReconciliationChatReply` L6677](../training-app.js#L6677 "training-app.js:6677") 处理确认或拒绝。参见 [计划对账规则](plan-reconciliation.md) 和 [候选记录设计](adr/0001-use-candidate-based-ai-record-protocol.md)。

<a name="deterministic-local-fallback"></a>

### 本地解析与故障处理

[`resolveChatRecording` L9236](../training-app.js#L9236 "training-app.js:9236")、[`buildRecordProtocolLocalFallbackEnvelope` L8864](../training-app.js#L8864 "training-app.js:8864") 与 [`runRecordProtocolEngineForCharacterChat` L9113](../training-app.js#L9113 "training-app.js:9113") 处理空回复、格式错误或无效内容。可确定的事实仍需核对日期并进入对账。提交失败后避免通过第二条路径重复写入。调试见 [`training-feature-shell.js:211`](../training-feature-shell.js#L211)、[记录协议](ai-record-protocol-v1.md) 和 [`runRecordProtocolLiveScenarioTests` L182](../training-diagnostics.js#L182 "training-diagnostics.js:182")。

<a name="correction-and-dose-revision"></a>

### 纠错、改量和改日期

[`correction` L169](../coach-runtime.js#L169 "coach-runtime.js:169") 与 [`applyRecordProtocolConfirmedCorrections` L1297](../training-records.js#L1297 "training-records.js:1297") 定位原记录。跨日移动要确认，校正时检查动作、组 ID 和修订版本。[`applyDailySnapshotDoseRevision` L6620](../training-app.js#L6620 "training-app.js:6620") 在确认后修改目标日快照，保留长期模板。最近逐组记录的纠错引用超过 30 分钟失效。

<a name="capture-notifications-and-undo"></a>

### 回执、提示与撤销

- [`receipt` L1514](../training-records.js#L1514 "training-records.js:1514")、[`undoChatTurn` L9296](../training-app.js#L9296 "training-app.js:9296")、[`reverse` L1535](../training-records.js#L1535 "training-records.js:1535") 负责聊天回执与撤销，复查关联组、计划进度和额外训练。
- [`renderTrainingCaptureCards` L5287](../training-app.js#L5287 "training-app.js:5287")、[`scheduleTrainingCaptureToastExpiry` L5239](../training-app.js#L5239 "training-app.js:5239")、[`undoTrainingCaptureRecord` L8007](../training-app.js#L8007 "training-app.js:8007") 负责浮动提示、过期和撤回。提示消失不代表日志已删除。

<a name="health"></a>

## 苹果健康

[配置和自动化指南](../apple-health.html) · [快捷指令](../TrainingHealth.shortcut) · [ZIP 下载包](../TrainingHealth.zip)

当前网页列出 **11 项**指标，分别为体重、睡眠、深度睡眠、静息心率、HRV、步数、活动能量、静息能量、训练时长、训练能量和训练平均心率。体脂率和 Apple“锻炼分钟数”已从快捷指令采集流程移除。训练时长、训练能量和训练平均心率依赖 [Apple Watch 开始与结束自动化](../apple-health.html#L56)。只统计当天成对的起止时间，包含暂停。字段与单位见 [`apple-health.js:4`](../apple-health.js#L4)。

| 环节 | 源码入口 | 数据和权限 |
| --- | --- | --- |
| 工具 → 苹果健康 | [`training-feature-shell.js:244`](../training-feature-shell.js#L244)、[`authChanged` L89](../apple-health.js#L89 "apple-health.js:89")、[`change` L147](../apple-health.js#L147 "apple-health.js:147")、[`apple-health.js:224`](../apple-health.js#L224) | 登录后生成、轮换或撤销快捷指令令牌，查看状态并手动刷新。旧令牌在轮换后失效。 |
| 快捷指令生成 | [`build-health-shortcut.py:91`](../.agents/scripts/build-health-shortcut.py#L91)、[`build-health-shortcut.py:137`](../.agents/scripts/build-health-shortcut.py#L137)、[`build-health-shortcut.py:203`](../.agents/scripts/build-health-shortcut.py#L203)、[`build-health-shortcut.py:241`](../.agents/scripts/build-health-shortcut.py#L241)、[`build-health-shortcut.py:265`](../.agents/scripts/build-health-shortcut.py#L265) | 查询样本并上传，最近 30 天内最新体重按称重日期补传，睡眠和训练按区间处理。生成脚本产出未签名源文件，发布时需同步检查已签名文件与 ZIP 内容。 |
| Supabase 接收 | [`supabase-health.sql:7`](../supabase-health.sql#L7)、[`supabase-health.sql:48`](../supabase-health.sql#L48)、[`supabase-health.sql:56`](../supabase-health.sql#L56)、[`supabase-health.sql:141`](../supabase-health.sql#L141) | 设备令牌与日指标分开存储。公开 RPC 为 `health_pair`、`health_ingest`。服务端校验令牌、合并睡眠区间，按用户和日期更新。 |
| 日历与周反馈 | [`supabase-health.sql:15`](../supabase-health.sql#L15)、[`load` L99](../apple-health.js#L99 "apple-health.js:99")、[`month` L164](../apple-health.js#L164 "apple-health.js:164")、[`showDay` L46](../apple-health.js#L46 "apple-health.js:46")、[`weeklyFeedback` L172](../apple-health.js#L172 "apple-health.js:172") | 只读本人 `health_daily`。原始行保存在网页内存，日历展示对应日期，周反馈保存选定的汇总值。此链路不依赖 MCP。 |
| AI 教练授权 | [`forCoach` L199](../apple-health.js#L199 "apple-health.js:199")、[`request` L85](../coach-runtime.js#L85 "coach-runtime.js:85")、[`feedbackForCoach` L13571](../training-app.js#L13571 "training-app.js:13571") | 按账号独立开关。获准的任务可读取近 7 日健康数据，趋势分析另附近 90 天均值和有效天数。 |
| 本机 MCP 授权 | [`apple-health.js:20`](../apple-health.js#L20)、[`forLocalMcp` L191](../apple-health.js#L191 "apple-health.js:191")、[`mcp-live.js:242`](../mcp-live.js#L242) | 需在控制页另外临时授权，只读本周体重和睡眠摘要。与 AI 教练开关分开。 |

<a name="mcp"></a>

## 本机 MCP

同步预演从 [previewExchange](../training-inspection-worker.js) 调用实际同步使用的 `prepareCloudExchange`，在快照副本上比较计划日期与逐组测量。教练反馈合并规则见 [mergeCoachFeedback 与 sharedPetPreferences](../training-app.js)，旧模板的只读匹配见 [visibleTemplateBinding](../training-plan-view.js)，提醒打卡与有效训练组的划分见 [trainingSets](../training-core.js)。

[只读诊断页](https://ewqazxc0721-design.github.io/-/mcp.html?readonly=1)仅使用已配对的账号。[检查参数和返回字段](../training-mcp/inspect.mjs)负责限制请求，网页端[读取存档和同步基线](../training-inspection.js)，[在独立线程内核对](../training-inspection-worker.js)。`training_sync_status` 复用 [diagnoseCloudMerge](../training-app.js) 的合并检查，`training_integrity` 使用 [mcp-inspect.js](../mcp-inspect.js) 分别解析两端的模板、日程与训练日志。云同步设置内的「查看同步冲突详情」使用同一个诊断入口。

[安装、配对和参数](../training-mcp/README.md) · [本机连接页](https://ewqazxc0721-design.github.io/-/mcp.html) · [训练控制页](https://ewqazxc0721-design.github.io/-/?mcp=1)

[`createTrainingServer` L90](../training-mcp/service.mjs#L90 "training-mcp/service.mjs:90") 注册 16 个工具，新增参数见 [tools.mjs](../training-mcp/tools.mjs)。[`call` L42](../training-mcp/server.mjs#L42 "training-mcp/server.mjs:42") 与 [`poll` L155](../mcp-page.js#L155 "mcp-page.js:155") 处理本机请求和配对页面轮询。普通训练页不接收控制指令，[`training-ui.js:628`](../training-ui.js#L628) 按需加载控制页脚本。操作时保持相应页面在前台。

| 工具 | 所需页面 | 源码入口与用途 |
| --- | --- | --- |
| `training_week` | 本机连接页 | [`calendar` L24](../mcp-week.js#L24 "mcp-week.js:24")、[`week` L66](../mcp-week.js#L66 "mcp-week.js:66") 结合 [`prescription` L31](../mcp-week.js#L31 "mcp-week.js:31") 读取上海时间本周模板、备注、每组目标与器材、实练数量和肌肉统计。 |
| `training_edit_day` | 本机连接页 | [`lockReason` L16](../mcp-week.js#L16 "mcp-week.js:16")、[`change` L101](../mcp-week.js#L101 "mcp-week.js:101")、[`run` L53](../mcp-page.js#L53 "mcp-page.js:53") [`carryRows` L41](../mcp-week.js#L41 "mcp-week.js:41") 保留同一动作的器材预设。仅可替换本周今天及以后未锁定的单日计划，检查版本、条件写入并回读。 |
| `training_day` | 训练控制页 | [`snapshot` L27](../mcp-live.js#L27 "mcp-live.js:27")、[`describe` L59](../mcp-live.js#L59 "mcp-live.js:59") 获取指定日期、计划子项、预设与实际器材、组次、剩余时间、肌肉统计和修订号，也可搜索动作。 |
| `training_record` | 训练控制页 | [`change` L124](../mcp-live.js#L124 "mcp-live.js:124")、[`review` L117](../mcp-live.js#L117 "mcp-live.js:117")、[`save` L190](../mcp-live.js#L190 "mcp-live.js:190") [`applyChecks` L263](../mcp-workout.js#L263 "mcp-workout.js:263") 处理直接勾选和一键完成，先合并草稿再按计划补齐。可撤回勾选、替换某子动作的全部工作组、补记额外动作、纠正或移除单组。与网页共用 [`prepareEntry` L379](../training-ui.js#L379 "training-ui.js:379") 核对每组数据。[`snapshot` L27](../mcp-live.js#L27 "mcp-live.js:27") 会比对记录、删除标记和本机身体数据，写入后回读日志、打卡和自动周总结。 |
| `training_timer` | 训练控制页 | [`timer` L10](../mcp-live.js#L10 "mcp-live.js:10") 查询、设置、启停、继续、调整、重置或停止当前电脑网页的铃声。启动时可关联动作。 |
| `training_health` | 训练控制页 | [`run` L234](../mcp-live.js#L234 "mcp-live.js:234")、[`weeklyHealth` L31](../training-mcp/service.mjs#L31 "training-mcp/service.mjs:31") 返回已授权的本周每日体重、睡眠天数、平均睡眠和最晚入睡时间。 |
| `training_library` | 训练控制页 | [`library` L44](../mcp-workout.js#L44 "mcp-workout.js:44") 通过动作键、名称、别名、肌群和器材查询内置或自定义动作。 |
| `training_equipment` | 训练控制页 | [`inventoryView` L297](../mcp-workout.js#L297 "mcp-workout.js:297")、[`equipmentChange` L301](../mcp-workout.js#L301 "mcp-workout.js:301") 管理已拥有的器材、重量和数量，保留历史快照。 |
| `training_templates` | 训练控制页 | [`templateView` L369](../mcp-workout.js#L369 "mcp-workout.js:369")、[`buildRows` L381](../mcp-workout.js#L381 "mcp-workout.js:381")、[`editTemplate` L437](../mcp-workout.js#L437 "mcp-workout.js:437") 提供 `list/get/create/update/delete`。可读取未排期模板，新增由本机分配 ID，删除仍有引用的模板需传 `replacementId`。 |
| `training_schedule` | 训练控制页 | [`scheduleView` L325](../mcp-workout.js#L325 "mcp-workout.js:325")、[`editSchedule` L336](../mcp-workout.js#L336 "mcp-workout.js:336")、[`saveTrainingSchedule` L12120](../training-app.js#L12120 "training-app.js:12120") 按 `scope` 选择本周 `week` 或每周默认 `default`。支持 `get/assign/swap/reorder`，实际数据保留在原日期。 |
| `training_workout` | 训练控制页 | [`workoutChange` L526](../mcp-workout.js#L526 "mcp-workout.js:526") 管理本机训练会话，[`estimates` L177](../mcp-workout.js#L177 "mcp-workout.js:177") 计算剩余时间，[`setWake` L819](../training-workout-ui.js#L819 "training-workout-ui.js:819") 设置常亮。 |
| `training_draft` | 训练控制页 | [`draftChange` L227](../mcp-workout.js#L227 "mcp-workout.js:227")、[`localDraft` L251](../mcp-workout.js#L251 "mcp-workout.js:251") 处理暂存、取消、加减组与达标保存。 |
| `training_personal_records` | 训练控制页 | [`personalRecords` L62](../mcp-workout.js#L62 "mcp-workout.js:62") 调用 [`recordBook` L190](../training-workout.js#L190 "training-workout.js:190") 汇总动作个人纪录，排除未确认的计划补齐组。 |
| `training_planner` | 训练控制页 | [`prepareProgram` L155](../coach-planner-ui.js#L155 "coach-planner-ui.js:155")、[`storePlan` L126](../coach-planner-ui.js#L126 "coach-planner-ui.js:126") 生成或校验整周计划，与网页 AI 教练共用写入流程，保留用户模板及已开始或单独调整的日期。 |

原有 `training_edit_day` 和 `training_record` 分别用 `training_week` 和 `training_day` 的版本，试运行要显式传 `preview: true`。新增写操作默认预览，提交须带 `revision` 和 `preview: false`。采用整周计划还需匹配 `approval`。[`stage` L1618](../training-records.js#L1618 "training-records.js:1618") 暂存预览，[`recordDifferences` L101](../mcp-workout.js#L101 "mcp-workout.js:101") 检查本机和云端差异，[`commit` L128](../mcp-workout.js#L128 "mcp-workout.js:128") 执行条件写入和回读校验。冲突或超时先回读，避免重复提交。周计划快照 [mcp-plan.js](../mcp-plan.js#L2) 由 [生成脚本](../.agents/scripts/generate-mcp-plan.js#L18) 从主应用提取。

<a name="storage"></a>

## 云同步与本机数据

<a name="local-persistence-and-cloud-sync"></a>

### 同步、冲突与备份

保存训练顺序时，[saveTrainingScheduleWithBackup](../training-app.js) 在当前存档下保留一次性计划备份。IndexedDB 写入后按原串回读校验，检测到账号、备份或计划数据变化就停止提交。旧版完整备份仍可读取。仅当本机空间不足时，再尝试转存其他一次性恢复副本并重试一次。实际训练、草稿和其他账号的记录不参与转存。启动期间空间不足且无法恢复时，可在启动页导出已保存的记录。见[低空间回归](../.agents/tests/weekly-plan-ui.test.js)。

<a name="indexeddb-history-cache"></a>

#### 按日存储和 30 天离线窗口

[TrainingVault](../training-vault.js) 逐项核对原始 JSON 或 zlib 存档后启用 [IndexedDB](../training-cache.js)。[训练写入](../training-records.js) 将有变化的日期、草稿与标记打包提交。已同步的旧明细可转换成统计摘要。待上传、冲突、训练中的日期与游客记录留在本机。

[工具 → 存储管理](../training-feature-shell.js) 显示占用、待同步天数、草稿、最后同步时间和可清理范围。[历史读取与清理](../training-history.js) 按月读取旧日期，只对同账号、同版本的已核对数据执行本机清理。显式完整导出会核对并补回旧明细和图片。见[存储说明](storage-cache.md)和[恢复与同步回归](../.agents/tests/history-cache.test.js)。

#### 账号存档和云同步 V2（v2026.12.23-cloud-vault.2）

| 功能 | 源码入口 | 核对方法 |
| --- | --- | --- |
| 首页启动与登录回调 | [回调分流](../index.html) · [启动入口](../training-plan-view.js) · [入口回归](../.agents/tests/cloud-check.test.js) | 普通访问和正常登录回调均应进入存档检查。仅在专用验收回调明确设置了跳转标记时跳过启动。浏览器将同名元素挂到 window 时仍应正常启动。 |
| [只读登录验收](../cloud-check.html) | [认证和两次读取](../cloud-check.js) · [验收回归](../.agents/tests/cloud-check.test.js) | 可核对当前会话或使用临时 GitHub 授权。仅查询本人主档，核对两次读取版本，不启用训练主页和写入队列。 |
| 登录、游客隔离、切换账号 | [TrainingVault](../training-vault.js) · [网页入口](../index.html) · [MCP 连接](../mcp-page.js) | 首页仅可离线重开当前凭据、账号和存档一致且已初始化的本机记录。首次登录、切换账号和授权回调先验证。后台验证成功后才能同步，换账号后旧页面停止读写。 |
| 首次下载和后续同步 | [firstCloudRead 与 prepareCloudExchange](../training-app.js) · [增量传输](../training-cloud-transport.js) | 默认模板与自动生成的空日志不影响首次下载。未建档必须由服务端明确确认。读失败不会创建空档。 |
| 复制游客或旧版记录 | [TrainingCopies](../training-copies.js) · [showSource](../training-workout-ui.js) | 选择后再确认。来源 ID 与目标 ID 分开。重复复制相同内容会跳过。训练组有新版本时比对原副本，双方都调整过则暂停更新，避免重复计算。 |
| 逐项选择、批量选边、撤销 | [reviewPartialTrainingCopies、reviewBulkChoices、createTrainingReview](../training-app.js) · [冲突卡片](../training-workout-ui.js) | 批量选择只处理有争议的内容。撤销后仍能对同一冲突重新选边。 |
| 备份与恢复 | [replacementPreview](../training-app.js) · [showBackups](../training-workout-ui.js) | 上传替换和下载启用分别预览。整库替换重新核对账号、存档版本和备份，其他设备发现存档代次变化时暂停上传。 |
| 部署和回滚 | [数据库脚本](../supabase-cloud-v2.sql) · [升级说明](cloud-transport-v2.md) | 启用前先检查重复主档和旧列差异。新客户端连接旧服务端时只读云端。 |

回归见 [存档身份](../.agents/tests/training-vault.test.js)、[同步流程与游客复制](../.agents/tests/cloud-vault-flow.test.js)、[部分合并](../.agents/tests/partial-review-v2.test.js) 和 [数据库与传输](../.agents/tests/cloud-transport-v2.test.js)。

#### 登录及云端读取（v2026.12.22-cloud-login.1）

| 操作 | 源码入口 | 核对方法 |
| --- | --- | --- |
| GitHub 登录 | [云端组件及请求](../training-app.js#L119) · [启动核验](../training-app.js#L252) · [授权回调](../training-app.js#L13238) | 主页面和 [MCP 连接页](../mcp.html) 从同一站点加载固定版本的 SDK。关闭自动同步时仍识别账号，验证失败时可重试。 |
| 云端版本与慢速下载 | [只读版本核对](../training-app.js#L12863) · [完整读取](../training-app.js#L12030) · [分段下载](../training-app.js#L168) | 仅自动同步的未改动设备可跳过整份下载。读取连接中断可重试一次，上传回执缺失时先核对结果。 |
| 同步卡住 | [标签页排队](../training-app.js#L2441) · [本机版本库](../training-app.js#L3396) · [检查状态](../training-app.js#L13062) | 先看账号，再看当前步骤的提示。网络失败不会抹掉账号，返回前台时不会叠加相同检查。 |

回归见 [账号与本地 SDK](../.agents/tests/github-account.test.js)、[时限及恢复](../.agents/tests/sync-timeout.test.js) 和 [MCP 超时](../training-mcp/test/deadline.test.mjs)。

#### 逐项核对与历史实练（v2026.12.20-sync-review.1）

| 入口 | 代码 | 核对方法 |
| --- | --- | --- |
| 同步前保护 | [prepareCloudExchange、reviewTrainingCopies、compareTrainingSets](../training-app.js) | 同一基线上的独立编辑可合并。即使字段冲突为零，也要核对影响实练的计划替换。两端都有内容且缺少共同版本时暂停自动合并，仍可预览并下载云端副本。 |
| 工具 → 云同步 → 查看同步冲突详情 | [inspectCloud、reviewPanel](../training-workout-ui.js) · [窄屏样式](../training-enhancements.css) | 选择只留在当前核对界面。暂不处理不提交，返回修改可重新选。预览区分补填和覆盖。 |
| 历史实练 | [reviewHistoricalLinks、projectedPlanRows](../training-app.js) · [projectPlanRows、trainingEntries](../training-core.js) · [模板来源](../training-plan-view.js) | 原记录仍计入训练量。未确认前不勾选不同的动作，单位或关联不明确时限制更正。 |
| 确认与撤销 | [createTrainingReview](../training-app.js) | 按账号保留本机备份及回执。版本过期或回读失败时停止，核对后恢复中断步骤。最近一次提交可在原设备同一训练周撤销，受影响内容已再次修改时停止撤销。 |
| 只读检查 | [statusReport](../training-inspection-worker.js) · [MCP 2.4.0](../training-mcp/README.md) | 对照 `allowAutoApply`、`reviewRequired`、`affectedDates`、`reviewItems`。MCP 不提供确认历史更正的操作。 |

隔离测试见 [云同步诊断](../.agents/tests/cloud-diagnostics.test.js)、[提交和恢复](../.agents/tests/weekly-plan-ui.test.js)、[卡片交互](../.agents/tests/sync-review-ui.test.js) 和 [只读检查](../training-mcp/test/inspect.test.mjs)。

| 操作 | 源码入口 | 注意事项 |
| --- | --- | --- |
| 读取和写入本机数据 | [`createDomainPersistenceAdapter` L1674](../training-app.js#L1674 "training-app.js:1674")、[`createAppState` L2061](../training-app.js#L2061 "training-app.js:2061")、[`readStorageState` L2083](../training-app.js#L2083 "training-app.js:2083")、[`run` L1601](../training-records.js#L1601 "training-records.js:1601") | 用现有存储接口处理快照、批量写入和失败回滚，提交后再刷新页面或排队同步。 |
| 登录和自动同步 | [`training-feature-shell.js:220`](../training-feature-shell.js#L220)、[`signInWithGitHub` L13284](../training-app.js#L13284 "training-app.js:13284")、[`scheduleCloudCheck` L11749](../training-app.js#L11749 "training-app.js:11749")、[`resolveAutoSyncState` L13062](../training-app.js#L13062 "training-app.js:13062") | 开启自动同步后，启动、登录、回前台与恢复联网会请求云端读取。手动同步走相同检查。训练存档表见 [`supabase-cloud-sync.sql:4`](../supabase-cloud-sync.sql#L4)，访问策略见 [`supabase-cloud-sync.sql:26`](../supabase-cloud-sync.sql#L26)。 |
| 三方合并 | [`prepareCloudExchange` L11443](../training-app.js#L11443 "training-app.js:11443")、[`rebaseCloudEdits` L2830](../training-app.js#L2830 "training-app.js:2830")、[`mergeDailyPlanOverrides` L11959](../training-app.js#L11959 "training-app.js:11959")、[`mergeEntries` L161](../training-core.js#L161 "training-core.js:161") | 比较上次共同快照、本机和云端修改。[`mergeCloudDailyLog` L2474](../training-app.js#L2474 "training-app.js:2474") 对同一版计划逐行合并进度，保留各自的勾选及主动取消的提醒。单日调整按日期合并，实练按组版本合并。删除标记由 [`reconcileDeletions` L1476](../training-records.js#L1476 "training-records.js:1476") 处理，避免旧设备恢复已删数据。 |
| 计划换序与组合动作 | [`alignCloudPlanDays` L2787](../training-app.js#L2787 "training-app.js:2787")、[`planRowOrigins` L12134](../training-app.js#L12134 "training-app.js:12134")、[`relinkPlanLog` L12161](../training-app.js#L12161 "training-app.js:12161")、[`alignPlanEntryIds` L121](../training-core.js#L121 "training-core.js:121") | 两台设备同时改计划和打卡时，按原计划行和动作编号对齐。同名动作分别保留，替换的子动作不继承旧组数。 |
| 逐组与逐条冲突 | [`mergeConcurrentLog` L2659](../training-app.js#L2659 "training-app.js:2659")、[`mergeTrainingFacts` L2453](../training-app.js#L2453 "training-app.js:2453")、[`mergeSets` L66](../training-core.js#L66 "training-core.js:66")、[`sameSetContent` L48](../training-core.js#L48 "training-core.js:48") | 同一组相同的测量只统计一次，不同组或不同字段分别合并。同一组被填入不同次数、同一条更正与撤回冲突时暂停。删除后重记按新的记录处理。 |
| 启动、恢复和导入 | [`repairLocalTrainingViews` L2776](../training-app.js#L2776 "training-app.js:2776")、[`reconcileTrainingSnapshot` L2723](../training-app.js#L2723 "training-app.js:2723")、[`buildWeeklyDraft` L6097](../training-app.js#L6097 "training-app.js:6097") | 从尚有效的组数重建当周勾选、当日日志和自动摘要。保留手动填写的总结文字。 |
| 条件写入 | [`readSyncMarker` L11154](../training-app.js#L11154 "training-app.js:11154")、[`cloudRevision` L2889](../training-app.js#L2889 "training-app.js:2889")、[`createSupabaseCloudAdapter` L11369](../training-app.js#L11369 "training-app.js:11369")、[`syncCloudAccount` L11466](../training-app.js#L11466 "training-app.js:11466") | 通过时间戳与 `form_json.__syncRevision` 核对修订。条件更新须匹配一行并取得新版本，竞争时最多尝试三次。账号不符或无法解决的冲突会暂停同步。 |
| 兼容旧表与回读 | [`legacySupabaseRow` L11341](../training-app.js#L11341 "training-app.js:11341")、[`verifyCloudTrainingWrite` L11355](../training-app.js#L11355 "training-app.js:11355") | 以下为旧版写入流程。新版对未升级的云端仅提供读取。旧版只移除服务端明确报告缺少的可选列。周记录列缺失时写入 `form_json.__history`，核对回执中的日志、计划、勾选、周记录和总结。 |
| 从云端恢复 | [`restoreFromCloud` L11649](../training-app.js#L11649 "training-app.js:11649")、[`fetchCloudSnapshot` L11421](../training-app.js#L11421 "training-app.js:11421")、[`validRecordCollections` L1731](../training-app.js#L1731 "training-app.js:1731")、[`importSnapshot` L2224](../training-app.js#L2224 "training-app.js:2224") | 从点击确认开始核对账号和本机内容。遇到新修改或损坏的存档时停止恢复。记录和同步标记一起写入，写入失败时一并回滚。 |
| 导出首次同步前的本机备份 | [`training-feature-shell.js:232`](../training-feature-shell.js#L232)、[`training-app.css:504`](../training-app.css#L504)、[`cloudJournal` L2903](../training-app.js#L2903 "training-app.js:2903")、[`setCloudAccount` L11545](../training-app.js#L11545 "training-app.js:11545")、[`showCloudBackup` L11560](../training-app.js#L11560 "training-app.js:11560") | 云同步卡片内的整行按钮仅在本机有对应账号的备份时可用。IndexedDB 的 `gain-cloud-sync` 按账号保存首次迁移前的副本和同步基线，[`checkpointContent` L2709](../training-app.js#L2709 "training-app.js:2709") 移除 API Key。切换账号会取消进行中的导出。 |
| 导出、导入与清空 | [`training-feature-shell.js:301`](../training-feature-shell.js#L301)、[`exportData` L15332](../training-app.js#L15332 "training-app.js:15332")、[`parseRecordBackup` L15343](../training-app.js#L15343 "training-app.js:15343")、[`importData` L15358](../training-app.js#L15358 "training-app.js:15358")、[`resetAll` L15386](../training-app.js#L15386 "training-app.js:15386") | 导入时检查文件结构，提示日志天数和周记录条数，误选计划模板会指向计划管理入口。[`getAiSettingsForBackup` L3257](../training-app.js#L3257 "training-app.js:3257") 受同步 Key 开关影响，导出文件可能含密钥。清空本机记录会关闭自动同步，保留云端存档。 |

### 常用存储键

| 数据 | 主要键或字段 |
| --- | --- |
| 模板库、默认顺序和本周安排 | `gain-plan-template`、`gain-temp-daily-plan-overrides`、`active-plan-day`、`gain-plan-editor-v1-backup` |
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

下表沿用 [机器可读覆盖清单](webapp-feature-coverage.json) 的 20 个功能 ID。点击 ID 返回对应章节，点击测试名查看断言。新增功能时同步更新两份索引，给出真实测试名。存在未覆盖项时，写明手动检查和建议补充的测试。校验器见 [check-webapp-feature-coverage.js](../.agents/scripts/check-webapp-feature-coverage.js)，清单自身的测试见 [webapp-feature-coverage.test.js](../.agents/tests/webapp-feature-coverage.test.js)。

| 功能 ID | 主要测试文件（省略 `.test.js`） |
| --- | --- |
| [`static-app-shell-pwa`](#static-app-shell-pwa) | [coach-planner](../.agents/tests/coach-planner.test.js) · [ui-regression](../.agents/tests/ui-regression.test.js) · [liquid-glass-functional-ui](../.agents/tests/liquid-glass-functional-ui.test.js) |
| [`weekly-plan-json-snapshot`](#weekly-plan-json-snapshot) | [daily-log-v2-action-library](../.agents/tests/daily-log-v2-action-library.test.js) · [exercise-library-weekly-plan-audit](../.agents/tests/exercise-library-weekly-plan-audit.test.js) |
| [`exercise-library-resolver`](#exercise-library-resolver) | [exercise-library-weekly-plan-audit](../.agents/tests/exercise-library-weekly-plan-audit.test.js) · [record-protocol-v2-low-token](../.agents/tests/record-protocol-v2-low-token.test.js) · [record-protocol](../.agents/tests/record-protocol.test.js) |
| [`daily-log-v2-and-calendar`](#daily-log-v2-and-calendar) | [daily-log-v2-action-library](../.agents/tests/daily-log-v2-action-library.test.js) · [training-capture](../.agents/tests/training-capture.test.js) |
| [`ai-record-protocol`](#ai-record-protocol) | [record-protocol](../.agents/tests/record-protocol.test.js) · [record-protocol-v2-low-token](../.agents/tests/record-protocol-v2-low-token.test.js) · [record-protocol-chat-scenarios](../.agents/tests/record-protocol-chat-scenarios.test.js) · [record-protocol-live-diagnostics](../.agents/tests/record-protocol-live-diagnostics.test.js) · [record-protocol-docs](../.agents/tests/record-protocol-docs.test.js) |
| [`plan-reconciliation`](#plan-reconciliation) | [record-protocol](../.agents/tests/record-protocol.test.js) · [training-capture](../.agents/tests/training-capture.test.js) · [daily-log-v2-action-library](../.agents/tests/daily-log-v2-action-library.test.js) |
| [`deterministic-local-fallback`](#deterministic-local-fallback) | [record-protocol](../.agents/tests/record-protocol.test.js) · [record-protocol-v2-low-token](../.agents/tests/record-protocol-v2-low-token.test.js) |
| [`correction-and-dose-revision`](#correction-and-dose-revision) | [record-protocol](../.agents/tests/record-protocol.test.js) · [training-capture](../.agents/tests/training-capture.test.js) |
| [`character-chat-and-ai-coach`](#character-chat-and-ai-coach) | [coach-planner](../.agents/tests/coach-planner.test.js) · [coach-engine](../.agents/tests/coach-engine.test.js) · [ai-coach-context](../.agents/tests/ai-coach-context.test.js) · [record-protocol](../.agents/tests/record-protocol.test.js) · [record-protocol-v2-low-token](../.agents/tests/record-protocol-v2-low-token.test.js) · [character-chat-scroll](../.agents/tests/character-chat-scroll.test.js) · [ui-regression](../.agents/tests/ui-regression.test.js) |
| [`active-training-session`](#active-training-session) | [training-capture](../.agents/tests/training-capture.test.js) · [record-protocol](../.agents/tests/record-protocol.test.js) |
| [`capture-notifications-and-undo`](#capture-notifications-and-undo) | [training-capture](../.agents/tests/training-capture.test.js) · [daily-log-v2-action-library](../.agents/tests/daily-log-v2-action-library.test.js) · [ui-regression](../.agents/tests/ui-regression.test.js) |
| [`weekly-record-history-and-summary`](#weekly-record-history-and-summary) | [training-capture](../.agents/tests/training-capture.test.js) · [ui-regression](../.agents/tests/ui-regression.test.js) |
| [`local-persistence-and-cloud-sync`](#local-persistence-and-cloud-sync) | [coach-planner](../.agents/tests/coach-planner.test.js) · [training-capture](../.agents/tests/training-capture.test.js) · [ui-regression](../.agents/tests/ui-regression.test.js) |
| [`timer-counter-background-and-pet`](#timer-counter-background-and-pet) | [ai-coach-context](../.agents/tests/ai-coach-context.test.js) |
| [`training-details-muscle-statistics`](#training-details-muscle-statistics) | [training-enhancements](../.agents/tests/training-enhancements.test.js) |
| [`visual-plan-editor-persistence`](#visual-plan-editor-persistence) | [mcp-week](../.agents/tests/mcp-week.test.js) · [plan-editor](../.agents/tests/plan-editor.test.js) · [独立模板](../.agents/tests/weekly-plan-ui.test.js) · [模板文件](../.agents/tests/template-io.test.js) |
| [`weekly-modules-and-bound-recording`](#weekly-modules-and-bound-recording) | [weekly-plan-ui](../.agents/tests/weekly-plan-ui.test.js) |
| [`exercise-media-performance-review`](#exercise-media-performance-review) | [exercise-media](../.agents/tests/exercise-media.test.js) · [daily-log-v2-action-library](../.agents/tests/daily-log-v2-action-library.test.js) |
| [`simple-plan-set-records`](#simple-plan-set-records) | [simple-set-records](../.agents/tests/simple-set-records.test.js) |
| [`workout-equipment-records`](#workout-equipment-records) | [workout-first](../.agents/tests/workout-first.test.js) · [weekly-plan-ui](../.agents/tests/weekly-plan-ui.test.js) · [界面验证](../.agents/scripts/verify-workout-first-browser.js) |

### 专项验证

网页全量脚本仅运行 [脚本中列出的检查](../.agents/scripts/run-full-regression.js#L22) 和 `.agents/tests/*.test.js`。以下按改动范围单独执行。浏览器测试请使用隔离数据、本地测试站点和模拟接口，避免使用个人令牌。

| 范围 | 检查入口 |
| --- | --- |
| 启动与手势 | [首屏及离线](../.agents/scripts/verify-training-startup-browser.js) · [液态导航](../.agents/scripts/verify-glass-navigation-browser.js) · [测试专用入口](../training-smoke.js#L1) |
| 排周与记录 | [周计划](../.agents/scripts/verify-weekly-ui-browser.js) · [模板管理](../.agents/scripts/verify-template-manager-browser.js) · [导入与编辑](../.agents/scripts/verify-plan-editor-browser.js) · [每组数量](../.agents/scripts/verify-plan-reps-browser.js) · [快捷组数](../.agents/scripts/verify-quick-sets-browser.js) · [按钮对齐](../.agents/scripts/verify-training-alignment-browser.js) · [记录弹窗](../.agents/scripts/verify-record-dialogs-browser.js) |
| 动作库和媒体 | [动作库审计](../.agents/scripts/audit-exercise-library.js) · [媒体加载与切换](../.agents/scripts/verify-exercise-media-browser.js) · [动作库核对报告](exercise-library-audit.md) |
| AI 教练 | [设置与请求](../.agents/scripts/verify-chat-settings-browser.js) · [教练对话](../.agents/scripts/verify-coach-browser.js) · [计划修改](../.agents/scripts/verify-coach-plan-browser.js) · [控件与排周](../.agents/scripts/verify-coach-controls-browser.js) · [统一记录与撤销](../.agents/scripts/verify-unified-records-browser.js) |
| 苹果健康 | [页面与授权](../.agents/scripts/verify-health-browser.js) · [SQL 权限与写入](../.agents/scripts/verify-health-sql.js) 需 PGlite · [签名文件内容、ZIP、令牌与指标](../.agents/scripts/verify-health-shortcut.py) 需 Python 和 lzfse |
| 本机 MCP | [周计划与修改](../training-mcp/test/week.test.mjs) · [逐组、计时器和健康权限](../training-mcp/test/live.test.mjs) · [新增功能和云端冲突](../training-mcp/test/controls.test.mjs) · [SDK 调用](../training-mcp/test/protocol.test.mjs) · [浏览器联动](../.agents/scripts/verify-mcp-browser.js) · [配对后只读验证](../training-mcp/verify.mjs) |

真机仍需单独核对 iPhone 主屏幕安全区、后台唤醒、扬声器和振动、快捷指令健康权限与自动化。模拟模型响应只能验证应用逻辑。修改源码后，先按函数名重新定位本页对应行号，再核对链接与测试映射。
