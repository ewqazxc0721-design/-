// Definitions are also consumed by the stdio checks. No transport or keys here.
import { z } from 'zod';

const key = z.string().trim().min(1).max(512);
const title = z.string().trim().min(1).max(160).regex(/^[^\u0000-\u001f]+$/);
export const note = z.string().max(4000).regex(/^[^\u0000-\u0008\u000b\u000c\u000e-\u001f]*$/);
const revision = z.string().regex(/^[a-f0-9]{64}$/);
const kg = z.number().positive().max(9999);
const row = z.string().regex(/^d[0-6]_i\d+$/);
const part = z.number().int().nonnegative();
const page = { offset: z.number().int().nonnegative().optional(), limit: z.number().int().min(1).max(100).optional() };
const write = {
  revision: revision.optional().describe('提交需同一工具最新读取或预览返回的 revision'),
  preview: z.boolean().default(true).describe('新增操作默认只预览，确认后显式传 false 才保存'),
};
const gear = {
  equipmentId: key.describe('选器材 id，如 dumbbell:8、band、body、none 或 manual'),
  manualKg: kg.optional().describe('仅无可用负重规格时手填，每只或整件 kg'),
  manualKind: key.optional().describe('手填时指定适用的器材类型'),
};
export const setGear = { ...gear, equipmentId: gear.equipmentId.optional() };
const group = z.strictObject({
  group: z.number().int().min(1).max(200).describe('从 1 开始的组号'),
  reps: z.number().int().positive().optional(), seconds: z.number().positive().optional(),
  left: z.number().nonnegative().optional(), right: z.number().nonnegative().optional(),
  ...setGear,
});
const templateRow = z.strictObject({
  index: z.number().int().nonnegative().optional().describe('保留原行填原 index（从 0 起），重排时移动整行，新增时省略'),
  exerciseKey: key.optional().describe('新增或替换时填动作库的 exerciseKey'),
  groups: z.number().int().min(1).max(200).optional(),
  quantity: z.union([z.string().max(1400), z.number().positive()]).optional().describe('固定值、区间、逐组数量，如 10、8–12、12/10/8'),
  equipment: z.array(z.strictObject(gear).nullable()).max(200).optional().describe('器材预设。单项通用，逐组按顺序，null 跳过，空数组清除全部'),
});
const weekday = z.number().int().min(1).max(7);
const program = z.strictObject({
  goal: z.enum(['均衡健身','增肌','提升力量','减脂']).optional(),
  level: z.enum(['刚开始','有些基础','规律训练']).optional(),
  targets: z.array(z.enum(['全身','胸部','背部','肩部','手臂','臀部','腿部','核心'])).min(1).max(8).optional(),
  gear: z.array(key).max(16).optional().describe('器材中文名，需与可用器材一致，默认徒手'),
  minutes: z.union([z.literal(20),z.literal(30),z.literal(45),z.literal(60)]).optional(),
  days: weekday.optional().describe('每周天数。也可用 weekdays 指定具体星期'),
  weekdays: z.array(weekday).min(1).max(7).optional(),
});
const scheduled = z.strictObject({
  weekday,
  items: z.array(z.strictObject({
    exerciseKey: key, sets: z.number().int().min(1).max(6), amount: z.number().int().positive(),
  })).max(16),
});

export const extended = {
  library: {
    readOnly: true,
    description: '查询所有内置和自定义动作。可分页，用名称、别名、动作键、肌群和器材筛选，返回记录单位与本人可选器材。',
    schema: z.strictObject({
      search:key.optional(), exerciseKey:key.optional(), muscle:key.optional(), equipment:key.optional(),
      type:key.optional(), ...page,
    }),
  },
  equipment: {
    description: '管理我的器材。list 读取器材库和已拥有的规格。add 添加设备或重量规格，update 更改已有规格的数量，remove 只移除指定规格。器材无重量时不填 kg。哑铃 kg 按每只计算，count 为 1 或 2。保留历史记录。',
    schema: z.strictObject({
      operation:z.enum(['list','add','update','remove']).default('list'),
      items:z.array(z.strictObject({ kind:key, kg:kg.optional(), count:z.number().int().min(1).max(2).optional() })).min(1).max(100).optional(),
      ...write,
    }),
  },
  templates: {
    description: '管理长期单日训练模板。list 查模板，get 按 id 读详情。update 只改给出的名称、训练重点、备注。要修改动作时传完整有序 rows，按原 index 保留、移动或换动作，省略的行将移除。可预设每组器材。更改影响该模板的本周排期与后续周。',
    schema: z.strictObject({
      operation:z.enum(['list','get','update']).default('list'),id:key.optional(),name:title.optional(),
      focus:z.string().max(512).optional(),note:note.optional(),rows:z.array(templateRow).max(100).optional(),...write,
    }),
  },
  schedule: {
    description: '获取本周模板与实际日期。swap 传本周两个日期进行互换，reorder 按新顺序传全部原日期。只调整当周，实练记录留在原日期。',
    schema: z.strictObject({
      operation:z.enum(['get','swap','reorder']).default('get'),dates:z.array(z.iso.date()).min(2).max(7).optional(),...write,
    }),
  },
  workout: {
    description: 'status 查询本机训练会话、各动作与整场预计剩余时间和常亮状态。start 开始训练，finish 结束保存，discard 放弃会话。keep_awake 设置本机常亮偏好，仅训练中且系统许可时生效。',
    schema: z.strictObject({
      operation:z.enum(['status','start','finish','discard','keep_awake']).default('status'),date:z.iso.date().optional(),
      enabled:z.boolean().optional(), ...write,
    }),
  },
  draft: {
    description: '在训练页外操作与记录组数卡片共用的本机草稿。先 get 读版本。update 暂存指定组数或逐组改动，increment/decrement 加减一组，加到目标会自动保存。save 写入已做组，cancel 仅取消当前动作未保存的草稿。已有记录要更正用 training_record。写入必须有 revision，并传 preview=false。',
    schema: z.strictObject({
      date:z.iso.date(),row,part:part.optional(),operation:z.enum(['get','update','increment','decrement','save','cancel']).default('get'),
      count:z.number().int().min(0).max(200).optional(),sets:z.array(group).min(1).max(200).optional(),...write,
    }),
  },
  personal_records: {
    readOnly: true,
    description: '按 exerciseKey 读取已有实练数据的个人纪录与历史趋势。按器材、单侧、单位分组，排除热身和未经确认的计划补齐组。load 为总外加 kg。',
    schema: z.strictObject({ exerciseKey:key,limit:z.number().int().min(1).max(100).optional() }),
  },
  planner: {
    description: '按目标、每周天数或星期、器材和时长生成整周计划，或用 days 传入助手调整后的动作及剂量进行校验。只使用网页的本地计划引擎，不访问健康数据或模型密钥。先展示完整预览，用户明确同意后用原参数、revision、approval 和 preview=false 采用，保留已开始的训练。',
    schema: z.strictObject({ profile:program, days:z.array(scheduled).min(1).max(7).optional(),approval:revision.optional(),...write }),
  },
};
