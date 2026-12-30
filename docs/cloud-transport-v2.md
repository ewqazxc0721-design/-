# 云同步 V2 传输和数据库迁移

本文件对应 `training-cloud-transport.js` 和 `supabase-cloud-v2.sql`。前端发布与数据库启用是两个步骤。下文描述部署条件和隔离验收，不代表已迁移线上数据库。

## 兼容范围

- 网页使用已有的 Supabase 登录。传输前后校验活动存档，数据库按 `auth.uid()` 限定目标账号。网页不需要服务端密钥。
- 当前网页调用 `training_cloud_read_v2`。仅当 RPC 不存在或旧客户端 SDK 不支持 RPC 时，允许回到原有只读查询。超时、登录失败、异常返回均不得当作空账号。未启用 V2 的云端只读，本机修改继续保留。旧页面直接向 `app_state` 提交修改的权限在迁移时关闭。
- 每个账号只有一个当前主档。保留原有 `app_state` 五个数据列。服务端另存版本、代次、操作回执、增量路径和备份。迁移不改写用户原表数据，不合并重复行。
- 旧内嵌字段和独立列出现不同值时，保留两版，普通写入在浏览器和数据库都会被拒绝。需先核对原件，明确选择整库替换才可推进。读取旧备份时请注意，网页标准化的预览可能只显示其中一个版本。保留旧档，不根据规范化结果自动修复旧记录。
- 训练日和训练组的身份判定及逐项合并由网页完成。传输按顶层字段、日期和选定的内嵌字典项发送修改，数组以整个变化后的数组传输。不可拆分的关联修改在同一事务完成。远端版本过期时整个请求终止，网页需要重新读取并比较。

## 数据库操作前核对

仅在获得目标环境的部署授权后执行迁移。先用独立测试库完成下方演练，部署窗口内暂停旧版写入，保留可验证的数据库备份和权限清单。脚本要求已存在 `supabase-cloud-sync.sql` 定义的主表和 Supabase 的身份、角色支持。新建的隔离库可先执行原建表脚本。原有生产库不要重新运行旧建表脚本。

可先核对字段和异常数量，以下查询不输出用户内容。

```sql
select column_name,data_type,is_nullable
from information_schema.columns
where table_schema='public' and table_name='app_state'
order by ordinal_position;

select count(*) as ambiguous_owners from (
  select user_id from public.app_state
  group by user_id having user_id is null or count(*)>1
) ambiguous;

select count(*) as conflicting_rows from public.app_state
where (form_json?'__history' and form_json->'__history' is distinct from history_json)
   or (form_json?'__dailyLogs' and form_json->'__dailyLogs' is distinct from daily_logs_json)
   or (form_json?'__planChecks' and form_json->'__planChecks' is distinct from plan_checks_json)
   or (form_json?'__planTemplate' and form_json->'__planTemplate' is distinct from plan_template_json);
```

1. 先检查表结构、账号唯一性、用户关联、触发器、读写授权、总数据量和备份空间。旧库缺列、无归属、行重复或历史列结构异常应先停止并单独核对。禁止按更新时间删除旧档。
2. 部署兼容新接口的页面，旧库阶段只能下载。安排好维护窗口后，由数据库管理员在目标环境执行完整的 `supabase-cloud-v2.sql`。脚本在一个事务中创建唯一索引、限制旧客户端写入、登记版本、保存迁移副本并设置 RPC 权限。锁等待超时或执行出错时回滚事务，排查后再试。
3. 在隔离环境确认读取回执、账号切换、重复提交和旧客户端拒写。检查迁移前后主表内容及行数一致，确认未授权账号无法读取其他账号的存档、备份或回执。不要用个人正式存档进行写入验收。
4. 若上线后发现异常，先暂停新接口写入，保留主表、操作回执、备份和本机待提交操作。核对部署后已成功的写入再决定回退或前滚修复。不要仅恢复部署前整库快照或直接恢复旧客户端写权限。

## 请求和故障处理

| 接口 | 约定 |
| --- | --- |
| `pull` | 初次取完整行。网页用本机已核对的同账号、同代次 IndexedDB 基线取增量，重开后仍可续读。详细规则见[30 天缓存及月度读取](./storage-cache.md)。超出最近 128 版、代次变化或无法还原则取完整行。没有主档且没有历史版本才返回首次空账号。存在版本但主档消失或被旁路改动时暂停写入 |
| `push` | 提交 UID、上次读取的代次和版本、操作 UUID 与变更。相同编号只能提交相同内容。重复请求不会二次生效。强制覆盖也要核对原版本，并在服务端创建新代次 |
| `receipt` | 仅查询操作回执。断网前已提交的操作在下次上传前先核对。若未提交，下一次获准写入时会用同账号事务锁取消旧编号，避免迟到的旧请求写入 |
| `backups`、`backup` | 仅列出本人备份或读取所选副本，不触发恢复。恢复通过应用预览和确认，再按当前版本执行整库替换 |

首次创建的账号没有需要覆盖的旧内容。已有主档每天首次普通写入前保存一次副本，按 UTC 日期保留最近七天。另保留最近五次整库替换前的副本及已有旧档的迁移副本。副本剔除 API Key、令牌等凭据。备份写入或校验失败会连同本次更新一并回滚。回执保存操作编号、请求摘要、版本等元数据，不保存训练内容。变更日志仅保存路径，明确删除项由旧路径与当前数据共同确定。长期使用需监测回执数量和备份容量。

## 隔离验收

标准测试使用 Node 内置测试框架。数据库测试需要额外的 PGlite，本次隔离验收使用版本 0.6.4。可在仓库根目录以 PowerShell 运行，依赖安装到独立临时目录。

```powershell
$testRoot = Join-Path $env:TEMP ("training-v2-" + [guid]::NewGuid())
npm install --ignore-scripts --no-audit --no-fund --prefix $testRoot @electric-sql/pglite@0.6.4
$env:NODE_PATH = Join-Path $testRoot 'node_modules'
node --test .agents/tests/cloud-transport-v2.test.js
```

共八项测试，包含一项真实执行 SQL 的内存 PostgreSQL 集成测试。未安装 PGlite 时仅该项跳过。模拟用户和数据由测试即时生成，数据库随测试关闭。覆盖重复主档阻断、二次迁移、跨账号拒绝、旧客户端写入限制、新设备首次读取、旧内嵌数据差异、过期写入、回执丢失、延迟取消、恢复代次变化、备份失败回滚、增量删除和超出历史窗口后重新全量读取。

PGlite 使用单实例，测试以顺序交错的两端请求模拟竞争。真实网络、Supabase 网关、并行数据库连接、生产数据量和线上授权配置仍需在独立预发布环境另行验证。
