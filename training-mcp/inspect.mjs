import { z } from 'zod';
import { source } from './tools.mjs';

// Read-only requests use mcp.html. Limit the payload here as well as on the
// page, even when the public tool also has operations that can edit a record.
const inspect = z.discriminatedUnion('tool', [
  z.strictObject({ tool: z.literal('week'), source }),
  z.strictObject({ tool: z.literal('day'), source, date: z.iso.date() }),
  z.strictObject({ tool: z.literal('templates'), source, operation: z.enum(['list', 'get']), id: z.string().min(1).max(512).optional() })
    .refine(({operation, id}) => (operation === 'get') === (id !== undefined)),
  z.strictObject({ tool: z.literal('schedule'), source, operation: z.literal('get'), scope: z.enum(['week', 'default']) }),
]);

export function inspectionArgs(tool, args) {
  // The generic tools default preview to true. Don't send a preview command.
  const { preview, ...fields } = args;
  const parsed = inspect.safeParse({ tool, ...fields });
  if (preview === false || !parsed.success) {
    throw Error('source 仅可用于只读查询。单日仅传 date，模板用 list 或 get 加 id，排期用 get 加 scope。请移除写入、预览和搜索参数。');
  }
  return parsed.data;
}

const planFields = z.array(z.strictObject({
  date:z.iso.date(), fields:z.array(z.enum(['template','focus','items','note','actions','equipment'])).max(6),
})).max(7);
const count=z.number().int().nonnegative();
const setChanges = z.array(z.strictObject({
  date:z.iso.date(), filled:count, changed:count, removed:count, unmatched:count, added:count,
}));
const syncStatus = z.strictObject({
  status: z.string(),
  allowAutoApply: z.boolean().optional(),
  reviewRequired: z.boolean().optional(),
  affectedDates: z.array(z.iso.date()).optional(),
  reviewItems: z.array(z.discriminatedUnion('kind', [
    z.strictObject({
      kind:z.enum(['plan','set','history','template','schedule','equipment','other']),
      date:z.iso.date().nullable(),affectedSets:count,
    }),
    // A connection mismatch is a flag, never a setting, URL or credential value.
    z.strictObject({kind:z.literal('credentials'),date:z.null(),affectedSets:z.literal(0)}),
  ])).optional(),
  dirty: z.boolean().optional(),
  automatic: z.boolean().optional(),
  localDiffers: z.boolean().optional(),
  cloudUpdatedAt: z.string().nullable().optional(),
  baseline: z.string().optional(),
  sameVersion: z.boolean().nullable().optional(),
  differences: z.array(z.string()).optional(),
  resolved: z.array(z.string().regex(/^(?:aiPetState\.lastBubbleAt|aiLastFeedback(?:\.(?:title|message|type|priority|createdAt|updatedAt|meta(?:\.(?:task|date|currentTime|threshold|day|exercise|milestone|source|weekLabel|characterCard))?))?)$/)).optional(),
  preview: z.strictObject({
    action: z.enum(['merge','upload','restore','idle']),
    localPlanChanges: z.array(z.iso.date()).max(7),
    cloudPlanChanges: z.array(z.iso.date()).max(7),
    localPlanFields: planFields.optional(), cloudPlanFields: planFields.optional(),
    localSetChanges: setChanges.optional(), cloudSetChanges: setChanges.optional(),
    localSetsPreserved: z.boolean(), cloudSetsPreserved: z.boolean(),
  }).optional(),
  conflicts: z.array(z.strictObject({ path: z.string(), reason: z.string() })),
  weekDates: z.array(z.iso.date()).max(7).optional(),
  complete: z.boolean().optional(),
  error: z.string().nullable().optional(),
});

const side = z.record(z.string(), z.unknown());
const inspection = z.discriminatedUnion('source', [
  z.strictObject({ source: z.literal('local'), local: side }),
  z.strictObject({ source: z.literal('cloud'), cloud: side }),
  z.strictObject({
    source: z.literal('compare'), local: side, cloud: side,
    differences: z.array(z.string()).optional(), localDiffers: z.boolean().optional(),
  }),
]);

// Fail closed if a page accidentally sends a raw snapshot or private fields.
// Paths such as "aiSettings.apiKey" are names and do not contain their value.
const privateKey = /^(?:__.*|.*_json|api_?key|(?:access|refresh|id)?_?token|authorization|credentials?|password|secret|privateKey|uid|user_?id|owner|email|form|aiSettings|.*chatHistory|appleHealth|health|healthSamples|weight(?:s|_kg)?|sleep(?:Days|_min)?|bodyState|backup|checkpoint|snapshot)$/i;
function hasPrivateFields(value, depth = 0) {
  if (value === null || typeof value !== 'object') return false;
  if (depth > 24) return true;
  return Object.entries(value).some(([key, field]) => privateKey.test(key) || hasPrivateFields(field, depth + 1));
}

export function validateReport(action, args, value) {
  if (action === 'sync_status') {
    if (syncStatus.safeParse(value).success) return value;
  } else if (action === 'integrity' || action === 'inspect') {
    const requested = action === 'integrity' ? 'compare' : args.source;
    if (value?.source === requested && inspection.safeParse(value).success && !hasPrivateFields(value)) return value;
  } else return value;
  throw Error('诊断结果格式或隐私校验未通过，已阻止返回。请刷新本机连接页。');
}
