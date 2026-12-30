/* One authority for user consent, record mutations and their derived views.
 * Legacy keys are read in place so an upgrade never fabricates historical sets.
 */
const TrainingRecords = (function(){
  "use strict";
  const legacyOff="__disabled__";
  function settings(value={},protocolId){
    const {trainingIntentTrigger, ...next}=value;
    next.autoTrainingCapture = next.autoTrainingCapture!==false && trainingIntentTrigger!==false && protocolId!==legacyOff;
    return next;
  }

    const DEFAULT_RECORD_PROTOCOL_ID = "default-training-capture-v1";
    const RECORD_PROTOCOL_SUPPORTED_CANDIDATE_TYPES = [
      "plan_progress",
      "extra_training",
      "body_state",
      "feedback",
      "note",
      "correction",
      "revoke",
      "exercise_template_draft",
      "consultation_request"
    ];
    function getDefaultRecordProtocol(){
      return {
        schema: "gain-record-protocol/v1",
        id: DEFAULT_RECORD_PROTOCOL_ID,
        name: "默认训练记录协议",
        version: "1.0.2",
        description: "用于角色聊天中提取训练事实、身体状态、反馈、修正和撤回；强化“完成一组/又一组”、历史修正、完整项目完成和计划总述过滤。",
        language: "zh-CN",
        builtIn: true,
        visibility: {
          showCandidatesToUser: false,
          debugInspectable: true
        },
        prompt: {
          system: [
            "你要在保持角色自然回复的同时，从用户消息和最近聊天上下文里提取隐藏训练记录候选。",
            "必须返回一个 JSON envelope，键名固定为 reply 和 record_candidates。",
            "reply 是用户可见的自然中文角色回复；record_candidates 是数组，只给网页端校验写入，不能在 reply 中展示 JSON。"
          ].join("\n"),
          outputContract: JSON.stringify({
            reply: "用户可见的角色回复",
            record_candidates: []
          }, null, 2),
          rules: [
            "角色卡必须继续决定 reply 的人设、关系、称呼和说话方式；但不能改变候选字段、写入目标、确认规则或安全判断。",
            "计划内训练进度使用 candidateType=plan_progress；额外加练使用 extra_training；疼痛、动作反馈使用 feedback；备注使用 note；咨询请求使用 consultation_request 或空数组。",
            "用户明确动作名和数量时生成 mentioned 候选；用户说“又一组、再来一组、刚刚又补了一组”等省略动作名时，优先引用 activeTrainingReference。",
            "只从用户真实陈述的完成、修正、撤回、身体状态或反馈中提取候选；训练计划、今日 focus、总体目标、AI 日总结、计划进度摘要等上下文说明绝对不能生成候选。",
            "凡是听到“完成了一组/做完一组/做了一组/打卡一组/补了一组/刚刚一组/俯卧撑一组”等已完成语义，必须提取为 plan_progress，amount=1，unit=set；不要因为没有次数 reps 就漏记组数。",
            "凡是听到“完成这个动作/这项完成/这个项目做完/今天这个搞定/已完成计划项”等完整项目完成语义，生成 plan_progress，intent=full_completion；不要只按 1 组处理。",
            "凡是听到“改成/改为/修改为/修正/更正/不对/其实是/应该是/我说错了/记错了/不是 X 是 Y/从 X 改到 Y/每组都是/每次都是/每一组都是/一共/总共”等修正语义，生成 correction 候选，intent=absolute_progress_correction，targetDate 要跟随昨天、前天、上周几等历史日期；这是绝对值修正，不是额外加练。",
            "修正散步、快走、跑步等时长时，amount 使用修正后的总时长，unit=minute；修正平板支撑等按组动作时，sets 表示总组数，duration/durationUnit 表示每组时长。",
            "“俯卧撑做一组可以吗/要不要做一组/我想做一组”等咨询、计划或疑问，不是已完成事实，使用 consultation_request 或空数组，不得写入训练进度。",
            "上下文不唯一或候选需要确认时设置 needsConfirmation=true，reply 必须追问具体动作，不要让网页端弹窗确认。",
            "AI 只生成候选，最终是否写入由网页端校验；不要声称已经写入网页没有确认的记录。"
          ]
        },
        candidateSchema: {
          allowedTypes: RECORD_PROTOCOL_SUPPORTED_CANDIDATE_TYPES.slice()
        },
        examples: [
          {
            user: "我完成了一组深蹲",
            output: {
              reply: "收到，先按深蹲 1 组记上。",
              record_candidates: [{
                candidateType: "plan_progress",
                intent: "new_fact",
                rawText: "我完成了一组深蹲",
                targetDate: "today",
                exerciseRef: { type: "mentioned", displayName: "深蹲" },
                amount: 1,
                unit: "set",
                needsConfirmation: false,
                confidence: 0.9
              }]
            }
          },
          {
            user: "我又做完一组",
            output: {
              reply: "好，接着上一项继续记 1 组。",
              record_candidates: [{
                candidateType: "plan_progress",
                intent: "additional_volume",
                rawText: "我又做完一组",
                targetDate: "today",
                exerciseRef: { type: "activeTrainingReference" },
                amount: 1,
                unit: "set",
                needsConfirmation: false,
                confidence: 0.92
              }]
            }
          },
          {
            user: "我完成了一组俯卧撑",
            output: {
              reply: "收到，俯卧撑先按 1 组推进。",
              record_candidates: [{
                candidateType: "plan_progress",
                intent: "new_fact",
                rawText: "我完成了一组俯卧撑",
                targetDate: "today",
                exerciseRef: { type: "mentioned", displayName: "俯卧撑" },
                amount: 1,
                unit: "set",
                needsConfirmation: false,
                confidence: 0.94
              }]
            }
          },
          {
            user: "俯卧撑做一组可以吗？",
            output: {
              reply: "可以，但这句是在问建议，不自动记训练。做完后告诉我“完成一组俯卧撑”。",
              record_candidates: [{
                candidateType: "consultation_request",
                intent: "training_question",
                rawText: "俯卧撑做一组可以吗？",
                targetDate: "today",
                needsConfirmation: false,
                confidence: 0.86
              }]
            }
          },
          {
            user: "昨天的平板支撑每次都是60s，一共3组",
            output: {
              reply: "收到，我按昨天平板支撑每组 60 秒、共 3 组修正。",
              record_candidates: [{
                candidateType: "correction",
                intent: "absolute_progress_correction",
                rawText: "昨天的平板支撑每次都是60s，一共3组",
                targetDate: "yesterday",
                exerciseRef: { type: "mentioned", displayName: "平板支撑" },
                sets: 3,
                duration: 60,
                durationUnit: "second",
                needsConfirmation: false,
                confidence: 0.93
              }]
            }
          },
          {
            user: "不对，散步其实是30分钟，一共3km",
            output: {
              reply: "好，我把散步按 30 分钟修正，不当成额外加练。",
              record_candidates: [{
                candidateType: "correction",
                intent: "absolute_progress_correction",
                rawText: "不对，散步其实是30分钟，一共3km",
                targetDate: "today",
                exerciseRef: { type: "mentioned", displayName: "散步" },
                amount: 30,
                unit: "minute",
                needsConfirmation: false,
                confidence: 0.9
              }]
            }
          },
          {
            user: "全身补强 + 肩中束泵感 + 核心",
            output: {
              reply: "这看起来是计划重点，不是完成事实，我不会自动记录。",
              record_candidates: []
            }
          }
        ]
      };
    }

  // The contract, parser, date resolution, decisions and audit use one
  // injected vocabulary. No model response gets direct storage access.
  function createInterpreter({parseChineseTrainingNumber,resolveExerciseMention,cleanAiDisplayText,guardIntent}){
    const RECORD_CANDIDATE_ALLOWED_FIELDS = [
      "candidateType",
      "intent",
      "rawText",
      "evidenceText",
      "targetDate",
      "targetDateText",
      "targetDateIso",
      "dateSource",
      "exerciseRef",
      "exerciseKey",
      "amount",
      "unit",
      "duration",
      "durationUnit",
      "sets",
      "reps",
      "repsPerSet",
      "bestSetReps",
      "currentValue",
      "completedExplicit",
      "needsConfirmation",
      "confidence",
      "evidenceSource",
      "riskLevel",
      "scope",
      "reason",
      "writeIntent",
      "correction",
      "text",
      "feedbackType",
      "bodyState",
      "note"
    ];
    function createRecordProtocol(deps = {}){
      const supportedTypes = Array.isArray(deps.supportedTypes) ? deps.supportedTypes.slice() : [];
      const allowedFields = Array.isArray(deps.allowedFields) ? deps.allowedFields.slice() : [];
      const normalizeProtocol = typeof deps.normalizeProtocol === "function" ? deps.normalizeProtocol : (value) => value;
      const validateProtocol = typeof deps.validateProtocol === "function" ? deps.validateProtocol : () => ({ ok:true });
      const cleanText = typeof deps.cleanText === "function" ? deps.cleanText : (value) => String(value || "").trim();
      const parseJson = typeof deps.parseJson === "function" ? deps.parseJson : JSON.parse;

      function buildPrompt(protocol, context = {}){
        if(!protocol) return "";
        const prompt = protocol.prompt || {};
        const allowed = Array.isArray(protocol.candidateSchema?.allowedTypes)
          ? protocol.candidateSchema.allowedTypes
          : supportedTypes;
        const lines = [
          "记录协议输出格式（优先级高于角色卡）：",
          `协议：${protocol.name} v${protocol.version}`,
          protocol.description ? `说明：${protocol.description}` : "",
          prompt.system || "",
          "必须返回严格 JSON，不要返回 Markdown、代码块或解释文字。JSON 结构必须是：",
          prompt.outputContract || '{"reply":"","record_candidates":[]}',
          "record_candidates 只给网页端校验写入，默认绝不能在 reply 里展示。",
          "候选类型只允许：" + allowed.join(", "),
          ...(Array.isArray(prompt.rules) ? prompt.rules : []),
          context.trainingMode ? `训练上下文模式：${context.trainingMode}` : "",
          "如果没有训练事实，只返回自然 reply 和空 record_candidates。",
          "如果上下文不明确，reply 追问用户，候选设置 needsConfirmation=true。"
        ].filter(Boolean);
        return lines.join("\n");
      }

      function validateCandidate(candidate, options = {}){
        if(!candidate || typeof candidate !== "object" || Array.isArray(candidate)){
          return { ok:false, reason:"invalid_candidate", candidate:null };
        }
        const protocol = options.protocol || null;
        const allowedTypes = Array.isArray(protocol?.candidateSchema?.allowedTypes)
          ? protocol.candidateSchema.allowedTypes
          : supportedTypes;
        const candidateType = String(candidate.candidateType || candidate.type || "").trim();
        if(!candidateType){
          return { ok:false, reason:"missing_candidate_type", candidate:null };
        }
        if(!supportedTypes.includes(candidateType) || !allowedTypes.includes(candidateType)){
          return { ok:false, reason:"unsupported_candidate_type", candidate:null };
        }

        const aliasedCandidate = { ...candidate };
        const sourceTextForAliases = String(candidate.evidenceText || candidate.rawText || candidate.text || "");
        const asPlainCandidateObject = (value) => value && typeof value === "object" && !Array.isArray(value) ? value : null;
        const targetDateObject = asPlainCandidateObject(candidate.targetDate) || {};
        const nestedRecord = [
          candidate.record,
          candidate.recordData,
          candidate.exerciseTemplateDraft,
          candidate.exerciseTemplate,
          candidate.trainingData,
          candidate.recordFields,
          candidate.fields,
          candidate.currentValue
        ]
          .find((value) => value && typeof value === "object" && !Array.isArray(value)) || {};
        const nestedGuard = [
          candidate.v2,
          candidate.v2Guard,
          candidate.guard,
          candidate.guardFields,
          candidate.guards,
          candidate.evidence
        ]
          .find((value) => value && typeof value === "object" && !Array.isArray(value)) || {};
        const hasTopLevelDurationAlias = candidate.duration != null || candidate.durationSeconds != null || candidate.durationMinutes != null;
        const readEvidenceNumber = (pattern) => {
          const match = sourceTextForAliases.match(pattern);
          if(!match) return null;
          try{
            return parseChineseTrainingNumber(match[1]);
          }catch(_err){
            return null;
          }
        };
        const readDurationValue = (value) => {
          if(value == null) return null;
          if(Number.isFinite(Number(value)) && Number(value) > 0){
            return { amount:Number(value), unit:"" };
          }
          const isoMatch = String(value || "").trim().match(/^PT(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?$/i);
          if(isoMatch){
            const minutes = Number(isoMatch[1] || 0);
            const seconds = Number(isoMatch[2] || 0);
            if(seconds > 0) return { amount:(minutes * 60) + seconds, unit:"second" };
            if(minutes > 0) return { amount:minutes, unit:"minute" };
          }
          const match = String(value || "").match(/(\d+(?:\.\d+)?)\s*(秒|s|sec|seconds?|分钟|分|min|minutes?)/i);
          if(!match) return null;
          return {
            amount:Number(match[1]),
            unit:/分钟|分|min|minute/i.test(match[2]) ? "minute" : "second"
          };
        };
        const normalizeDurationUnitAlias = (value) => {
          const raw = String(value || "").trim().toLowerCase();
          if(!raw) return "";
          if(["秒", "s", "sec", "secs", "second", "seconds"].includes(raw)) return "second";
          if(["分", "分钟", "min", "mins", "minute", "minutes"].includes(raw)) return "minute";
          return raw;
        };
        if(!aliasedCandidate.evidenceText && candidate.rawText) aliasedCandidate.evidenceText = candidate.rawText;
        if(!aliasedCandidate.evidenceText && nestedGuard.evidenceText) aliasedCandidate.evidenceText = nestedGuard.evidenceText;
        ["evidenceSource", "riskLevel", "scope"].forEach((field) => {
          if(aliasedCandidate[field] == null && nestedGuard[field] != null) aliasedCandidate[field] = nestedGuard[field];
        });
        ["sets", "repsPerSet", "bestSetReps", "amount", "unit", "durationUnit"].forEach((field) => {
          if(aliasedCandidate[field] == null && nestedRecord[field] != null) aliasedCandidate[field] = nestedRecord[field];
        });
        if(aliasedCandidate.repsPerSet == null && nestedRecord.reps != null && nestedRecord.sets != null){
          aliasedCandidate.repsPerSet = nestedRecord.reps;
        }else if(aliasedCandidate.reps == null && nestedRecord.reps != null){
          aliasedCandidate.reps = nestedRecord.reps;
        }
        if(aliasedCandidate.duration == null){
          aliasedCandidate.duration = nestedRecord.duration ??
            nestedRecord.durationPerSet ??
            nestedRecord.perSetDuration ??
            nestedRecord.durationSecondsPerSet ??
            nestedRecord.durationMinutesPerSet ??
            nestedRecord.durationSeconds ??
            nestedRecord.durationMinutes ??
            nestedRecord.durationIso;
        }
        if(aliasedCandidate.durationUnit == null && (nestedRecord.durationMinutes != null || nestedRecord.durationMinutesPerSet != null)) aliasedCandidate.durationUnit = "minute";
        if(aliasedCandidate.durationUnit == null && (nestedRecord.durationSeconds != null || nestedRecord.durationSecondsPerSet != null)) aliasedCandidate.durationUnit = "second";
        const resolveCandidateExercise = (query, sourceText = sourceTextForAliases) => {
          const combined = [query, sourceText].map((item) => String(item || "").trim()).filter(Boolean).join(" ");
          try{
            return resolveExerciseMention(combined || query || sourceText, { preferActiveReference:false });
          }catch(_err){
            return { status:"no_match" };
          }
        };
        const shouldCanonicalizeResolvedExercise = (query, resolved) => {
          if(!resolved || resolved.status !== "matched") return false;
          if(resolved.source === "custom") return true;
          const rawQuery = String(query || "").trim();
          if(!rawQuery) return true;
          const matchedText = String(resolved.matchedText || "").trim();
          return !!(matchedText && rawQuery !== matchedText && rawQuery.includes(matchedText));
        };
        if(!aliasedCandidate.exerciseRef || typeof aliasedCandidate.exerciseRef !== "object" || Array.isArray(aliasedCandidate.exerciseRef)){
          let displayName = String(
            candidate.exerciseName ||
            candidate.movement ||
            candidate.exercise ||
            candidate.action ||
            candidate.description ||
            nestedRecord.exerciseName ||
            nestedRecord.exerciseType ||
            nestedRecord.exerciseDisplayName ||
            nestedRecord.movement ||
            nestedRecord.exercise ||
            ""
          ).trim();
          const resolvedExercise = resolveCandidateExercise(displayName, sourceTextForAliases);
          if(resolvedExercise.status === "matched"){
            if(shouldCanonicalizeResolvedExercise(displayName, resolvedExercise)) displayName = resolvedExercise.displayName;
            aliasedCandidate.exerciseKey = aliasedCandidate.exerciseKey || resolvedExercise.exerciseKey || "";
          }else if(resolvedExercise.status === "ambiguous"){
            displayName = displayName || resolvedExercise.matchedText || "";
            aliasedCandidate.needsConfirmation = true;
            aliasedCandidate.reason = aliasedCandidate.reason || `动作不明确：${resolvedExercise.candidates.map((item) => item.displayName).join(" / ")}`;
          }else{
            displayName = displayName || "";
          }
          if(displayName) aliasedCandidate.exerciseRef = { type:"mentioned", displayName, exerciseKey:aliasedCandidate.exerciseKey || "" };
        }else if(String(aliasedCandidate.exerciseRef.type || "") !== "activeTrainingReference"){
          const rawRef = aliasedCandidate.exerciseRef || {};
          const refQuery = String(rawRef.displayName || rawRef.name || rawRef.exerciseName || rawRef.subjectText || rawRef.exerciseKey || "").trim();
          const resolvedExercise = resolveCandidateExercise(refQuery, sourceTextForAliases);
          if(resolvedExercise.status === "matched"){
            aliasedCandidate.exerciseRef = {
              ...rawRef,
              type:String(rawRef.type || "mentioned").trim() || "mentioned",
              displayName:shouldCanonicalizeResolvedExercise(refQuery, resolvedExercise) ? resolvedExercise.displayName : refQuery,
              exerciseKey:resolvedExercise.exerciseKey || String(rawRef.exerciseKey || "").trim()
            };
            aliasedCandidate.exerciseKey = aliasedCandidate.exerciseKey || resolvedExercise.exerciseKey || "";
          }else if(resolvedExercise.status === "ambiguous"){
            aliasedCandidate.exerciseRef = {
              ...rawRef,
              type:String(rawRef.type || "mentioned").trim() || "mentioned",
              displayName:refQuery || resolvedExercise.matchedText || "",
              exerciseKey:""
            };
            aliasedCandidate.needsConfirmation = true;
            aliasedCandidate.reason = aliasedCandidate.reason || `动作不明确：${resolvedExercise.candidates.map((item) => item.displayName).join(" / ")}`;
          }
        }
        if(!aliasedCandidate.targetDateText){
          const dateText = String(
            candidate.dateText ||
            candidate.targetDateText ||
            (typeof candidate.targetDate === "string" ? candidate.targetDate : "") ||
            targetDateObject.text ||
            targetDateObject.weekday ||
            targetDateObject.label ||
            ""
          ).trim();
          const evidenceDateText = (
            /今天|today/i.test(sourceTextForAliases) ? "today" :
            (/昨天|昨日|yesterday/i.test(sourceTextForAliases) ? "昨天" :
            (/前天/i.test(sourceTextForAliases) ? "前天" :
            ((sourceTextForAliases.match(/周[一二三四五六日天]/) || [])[0] || "")))
          );
          if(dateText && !/^\d{4}-\d{2}-\d{2}$/.test(dateText)) aliasedCandidate.targetDateText = dateText;
          else if(evidenceDateText) aliasedCandidate.targetDateText = evidenceDateText;
        }
        if(aliasedCandidate.targetDateText && typeof aliasedCandidate.targetDate !== "string"){
          aliasedCandidate.targetDate = aliasedCandidate.targetDateText;
        }
        const nestedDateIso = String(
          candidate.date ||
          candidate.record_date ||
          candidate.dateIso ||
          targetDateObject.iso ||
          targetDateObject.dateIso ||
          nestedRecord.date ||
          nestedRecord.record_date ||
          nestedRecord.dateIso ||
          ""
        ).trim();
        if(!aliasedCandidate.targetDateIso && /^\d{4}-\d{2}-\d{2}$/.test(nestedDateIso)){
          aliasedCandidate.targetDateIso = nestedDateIso;
        }
        if(aliasedCandidate.duration == null && candidate.durationSeconds != null){
          aliasedCandidate.duration = candidate.durationSeconds;
          aliasedCandidate.durationUnit = aliasedCandidate.durationUnit || "second";
        }
        if(aliasedCandidate.duration == null && candidate.durationMinutes != null){
          aliasedCandidate.duration = candidate.durationMinutes;
          aliasedCandidate.durationUnit = aliasedCandidate.durationUnit || "minute";
        }
        const explicitDuration = readDurationValue(aliasedCandidate.duration);
        if(explicitDuration){
          aliasedCandidate.duration = explicitDuration.amount;
          if(!aliasedCandidate.durationUnit && explicitDuration.unit) aliasedCandidate.durationUnit = explicitDuration.unit;
        }
        if(aliasedCandidate.durationUnit != null){
          aliasedCandidate.durationUnit = normalizeDurationUnitAlias(aliasedCandidate.durationUnit);
        }
        if(aliasedCandidate.sets == null && ["plan_progress", "extra_training"].includes(candidateType)){
          const setCount = readEvidenceNumber(/(\d+(?:\.\d+)?|[零一二两三四五六七八九十]+)\s*组/);
          if(Number.isFinite(setCount) && setCount > 0) aliasedCandidate.sets = setCount;
        }
        if(aliasedCandidate.amount == null && aliasedCandidate.sets != null && ["plan_progress", "extra_training"].includes(candidateType)){
          aliasedCandidate.amount = aliasedCandidate.sets;
          aliasedCandidate.unit = aliasedCandidate.unit || "set";
        }
        if(aliasedCandidate.duration == null){
          const durationMatch = sourceTextForAliases.match(/(?:每组|每次|每一组|一组)\s*(\d+(?:\.\d+)?|[零一二两三四五六七八九十]+)\s*(秒|s|sec|seconds?|分钟|分|min|minutes?)/i);
          if(durationMatch){
            const duration = readEvidenceNumber(/(?:每组|每次|每一组|一组)\s*(\d+(?:\.\d+)?|[零一二两三四五六七八九十]+)\s*(?:秒|s|sec|seconds?|分钟|分|min|minutes?)/i);
            if(Number.isFinite(duration) && duration > 0){
              aliasedCandidate.duration = duration;
              aliasedCandidate.durationUnit = /分钟|分|min|minute/i.test(durationMatch[2]) ? "minute" : "second";
            }
          }
        }
        const perSetDurationMatch = sourceTextForAliases.match(/(?:每组|每次|每一组|一组)\s*(\d+(?:\.\d+)?|[零一二两三四五六七八九十]+)\s*(秒|s|sec|seconds?|分钟|分|min|minutes?)/i);
        if(perSetDurationMatch && (!hasTopLevelDurationAlias || aliasedCandidate.duration == null)){
          const duration = readEvidenceNumber(/(?:每组|每次|每一组|一组)\s*(\d+(?:\.\d+)?|[零一二两三四五六七八九十]+)\s*(?:秒|s|sec|seconds?|分钟|分|min|minutes?)/i);
          if(Number.isFinite(duration) && duration > 0){
            aliasedCandidate.duration = duration;
            aliasedCandidate.durationUnit = /分钟|分|min|minute/i.test(perSetDurationMatch[2]) ? "minute" : "second";
          }
        }
        if(aliasedCandidate.repsPerSet == null){
          const repsPerSet = readEvidenceNumber(/(?:每组|每次|每一组|一组)\s*(\d+(?:\.\d+)?|[零一二两三四五六七八九十]+)\s*(?:次|个|下|reps?)/i);
          if(Number.isFinite(repsPerSet) && repsPerSet > 0) aliasedCandidate.repsPerSet = repsPerSet;
        }
        if(aliasedCandidate.amount == null && aliasedCandidate.reps == null && aliasedCandidate.repsPerSet == null){
          const reps = readEvidenceNumber(/(\d+(?:\.\d+)?|[零一二两三四五六七八九十]+)\s*(?:次|个|下|reps?)/i);
          if(Number.isFinite(reps) && reps > 0){
            aliasedCandidate.reps = reps;
            aliasedCandidate.amount = reps;
            aliasedCandidate.unit = aliasedCandidate.unit || "rep";
          }
        }
        if(aliasedCandidate.confidence == null){
          const normalizedEvidenceSource = String(aliasedCandidate.evidenceSource || "").trim();
          const normalizedRiskLevel = String(aliasedCandidate.riskLevel || "").trim();
          const normalizedScope = String(aliasedCandidate.scope || "").trim();
          const currentEvidence = normalizedEvidenceSource === "current_user_message";
          const lowRisk = normalizedRiskLevel === "low";
          const singleRecord = normalizedScope === "single_record";
          const ref = aliasedCandidate.exerciseRef || {};
          const hasExerciseReference = !!(ref.exerciseKey || ref.displayName);
          const hasQuantitySignal = ["amount", "sets", "reps", "repsPerSet", "bestSetReps", "duration"]
            .some((field) => Number.isFinite(Number(aliasedCandidate[field])) && Number(aliasedCandidate[field]) > 0);
          const hasDateSignal = !!String(
            aliasedCandidate.targetDateIso ||
            aliasedCandidate.targetDateText ||
            candidate.date ||
            candidate.dateText ||
            candidate.dateIso ||
            targetDateObject.iso ||
            targetDateObject.text ||
            nestedRecord.date ||
            nestedRecord.dateIso ||
            nestedRecord.record_date ||
            ""
          ).trim();
          const safeMissingGuardCandidate = ["plan_progress", "extra_training"].includes(candidateType) &&
            !normalizedEvidenceSource &&
            !normalizedRiskLevel &&
            !normalizedScope &&
            !!String(aliasedCandidate.evidenceText || "").trim() &&
            hasExerciseReference &&
            hasQuantitySignal &&
            hasDateSignal &&
            String(aliasedCandidate.writeIntent || "").trim() !== "ignore" &&
            !aliasedCandidate.needsConfirmation;
          if((currentEvidence && lowRisk && singleRecord) || safeMissingGuardCandidate) aliasedCandidate.confidence = 0.9;
        }
        const clean = {};
        allowedFields.forEach((field) => {
          if(aliasedCandidate[field] != null) clean[field] = aliasedCandidate[field];
        });
        clean.candidateType = candidateType;
        clean.rawText = String(clean.rawText || candidate.text || clean.evidenceText || "");
        ["evidenceText", "targetDateText", "targetDateIso", "dateSource", "writeIntent", "evidenceSource", "riskLevel", "scope", "exerciseKey"].forEach((field) => {
          if(clean[field] != null) clean[field] = String(clean[field] || "").trim();
        });
        clean.intent = String(clean.intent || "");
        clean.targetDate = String(clean.targetDate || clean.targetDateText || "today");
        clean.needsConfirmation = !!clean.needsConfirmation;
        clean.completedExplicit = clean.completedExplicit === true;
        clean.confidence = Number.isFinite(Number(clean.confidence)) ? Number(clean.confidence) : null;
        ["amount","duration","sets","reps","repsPerSet","bestSetReps"].forEach((field) => {
          if(clean[field] != null){
            clean[field] = Number(clean[field]);
            if(!Number.isFinite(clean[field]) || clean[field] <= 0) delete clean[field];
          }
        });
        if(clean.amount != null && (!Number.isFinite(clean.amount) || clean.amount <= 0)) clean.amount = 1;
        if(clean.durationUnit != null) clean.durationUnit = String(clean.durationUnit || "").trim();
        if(clean.currentValue && (typeof clean.currentValue !== "object" || Array.isArray(clean.currentValue))){
          delete clean.currentValue;
        }
        if(clean.exerciseRef && typeof clean.exerciseRef === "object" && !Array.isArray(clean.exerciseRef)){
          clean.exerciseRef = {
            type: String(clean.exerciseRef.type || "").trim(),
            displayName: String(clean.exerciseRef.displayName || clean.exerciseRef.name || "").trim(),
            exerciseKey: String(clean.exerciseRef.exerciseKey || clean.exerciseKey || "").trim()
          };
        }else{
          clean.exerciseRef = { type:"unknown", displayName:"", exerciseKey:"" };
        }
        if(clean.bodyState && typeof clean.bodyState === "object" && !Array.isArray(clean.bodyState)){
          clean.bodyState = {
            weight: clean.bodyState.weight != null ? String(clean.bodyState.weight) : "",
            sleep: clean.bodyState.sleep != null ? String(clean.bodyState.sleep) : "",
            fatigueScore: clean.bodyState.fatigueScore != null ? clean.bodyState.fatigueScore : ""
          };
        }
        if(clean.correction && (typeof clean.correction !== "object" || Array.isArray(clean.correction))){
          delete clean.correction;
        }
        if(needsConfirmation(clean)){
          clean.needsConfirmation = true;
        }
        return { ok:true, reason:"", candidate:clean };
      }

      function needsConfirmation(candidate = {}){
        if(candidate.needsConfirmation) return true;
        const confidence = Number(candidate.confidence);
        if(Number.isFinite(confidence) && confidence > 0 && confidence < 0.55) return true;
        if(["plan_progress", "extra_training", "feedback"].includes(candidate.candidateType)){
          const ref = candidate.exerciseRef || {};
          const hasReference = !!(ref.exerciseKey || ref.displayName || ref.type === "activeTrainingReference");
          if(!hasReference && !String(candidate.rawText || candidate.text || "").trim()) return true;
        }
        return false;
      }

      function parseModelResponse(text, options = {}){
        const protocol = options.protocol || null;
        const rawModelOutput = String(text || "");
        const raw = rawModelOutput.trim();
        let parsed = null;
        let parseError = "";
        const tryParse = (candidateText) => {
          try{
            return parseJson(candidateText);
          }catch(err){
            parseError = err.message || "JSON parse error";
            return null;
          }
        };

        if(raw){
          parsed = tryParse(raw);
          if(!parsed){
            const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
            if(fenced) parsed = tryParse(fenced[1].trim());
          }
          if(!parsed){
            const start = raw.indexOf("{");
            const end = raw.lastIndexOf("}");
            if(start >= 0 && end > start) parsed = tryParse(raw.slice(start, end + 1));
          }
        }

        if(parsed && typeof parsed === "object" && !Array.isArray(parsed) && typeof parsed.reply === "string"){
          const candidates = Array.isArray(parsed.record_candidates) ? parsed.record_candidates : [];
          const validationResults = candidates.map((candidate) => validateCandidate(candidate, { protocol }));
          return {
            ok:true,
            rawModelOutput,
            reply: cleanText(parsed.reply),
            record_candidates: validationResults.filter((item) => item.ok).map((item) => item.candidate),
            rejected_candidates: validationResults.filter((item) => !item.ok).map((item) => ({ reason:item.reason })),
            parseError:""
          };
        }

        return {
          ok:false,
          rawModelOutput,
          reply: cleanText(rawModelOutput),
          record_candidates: [],
          rejected_candidates: [],
          parseError: parseError || "missing reply envelope"
        };
      }

      return Object.freeze({
        normalizeProtocol,
        validateProtocol,
        buildPrompt,
        parseModelResponse,
        validateCandidate,
        needsConfirmation
      });
    }

    function normalizeRecordProtocol(raw, fileName = ""){
      const root = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
      const prompt = root.prompt && typeof root.prompt === "object" && !Array.isArray(root.prompt)
        ? {
            system: String(root.prompt.system || ""),
            outputContract: String(root.prompt.outputContract || ""),
            rules: Array.isArray(root.prompt.rules) ? root.prompt.rules.map((item) => String(item || "").trim()).filter(Boolean) : []
          }
        : null;
      const rawAllowedTypes = Array.isArray(root.candidateSchema?.allowedTypes) ? root.candidateSchema.allowedTypes : [];
      const allowedTypes = rawAllowedTypes
        .map((type) => String(type || "").trim())
        .filter((type, index, arr) => RECORD_PROTOCOL_SUPPORTED_CANDIDATE_TYPES.includes(type) && arr.indexOf(type) === index);
      return {
        schema: String(root.schema || ""),
        id: String(root.id || "").trim() || String(fileName || "").replace(/\.[^.]+$/, "").trim(),
        name: String(root.name || "").trim(),
        version: String(root.version || "").trim(),
        description: String(root.description || "").trim(),
        language: String(root.language || "zh-CN").trim() || "zh-CN",
        builtIn: !!root.builtIn,
        visibility: {
          showCandidatesToUser: false,
          debugInspectable: root.visibility?.debugInspectable !== false
        },
        prompt,
        candidateSchema: root.candidateSchema && typeof root.candidateSchema === "object" && !Array.isArray(root.candidateSchema)
          ? { allowedTypes: allowedTypes.length ? allowedTypes : RECORD_PROTOCOL_SUPPORTED_CANDIDATE_TYPES.slice() }
          : null,
        examples: Array.isArray(root.examples) ? root.examples.slice(0, 20) : [],
        importedAt: root.importedAt || new Date().toISOString()
      };
    }

    function validateRecordProtocol(protocol){
      if(!protocol || typeof protocol !== "object"){
        return { ok:false, reason:"invalid_json", message:"记录协议导入失败：JSON 格式不对" };
      }
      if(protocol.schema !== "gain-record-protocol/v1"){
        return { ok:false, reason:"unsupported_schema", message:"记录协议导入失败：schema 不支持" };
      }
      const missing = [];
      ["id","name","version"].forEach((field) => {
        if(!String(protocol[field] || "").trim()) missing.push(field);
      });
      if(!protocol.prompt || typeof protocol.prompt !== "object") missing.push("prompt");
      if(!protocol.candidateSchema || typeof protocol.candidateSchema !== "object") missing.push("candidateSchema");
      if(missing.length){
        return { ok:false, reason:"missing_required_fields", missing, message:"记录协议导入失败：缺少必要字段" };
      }
      const allowed = Array.isArray(protocol.candidateSchema.allowedTypes) ? protocol.candidateSchema.allowedTypes : [];
      const unsupported = allowed.filter((type) => !RECORD_PROTOCOL_SUPPORTED_CANDIDATE_TYPES.includes(type));
      if(unsupported.length){
        return { ok:false, reason:"unsupported_candidate_type", unsupported, message:"记录协议导入失败：schema 不支持" };
      }
      return { ok:true };
    }

    const recordProtocol = createRecordProtocol({
      supportedTypes: RECORD_PROTOCOL_SUPPORTED_CANDIDATE_TYPES,
      allowedFields: RECORD_CANDIDATE_ALLOWED_FIELDS,
      normalizeProtocol: normalizeRecordProtocol,
      validateProtocol: validateRecordProtocol,
      cleanText: cleanAiDisplayText
    });

    function hashRecordProtocolText(text = ""){
      const raw = String(text || "");
      let hash = 2166136261;
      for(let index = 0; index < raw.length; index += 1){
        hash ^= raw.charCodeAt(index);
        hash = Math.imul(hash, 16777619);
      }
      return `fnv1a-${(hash >>> 0).toString(16)}`;
    }

    function normalizeRecordProtocolSource(source = {}){
      const rawTextPreview = String(source.rawTextPreview || source.rawText || "").slice(0, 80);
      const rawTextHash = String(source.rawTextHash || hashRecordProtocolText(rawTextPreview || source.messageId || ""));
      return {
        kind:String(source.kind || "chat"),
        messageId:String(source.messageId || rawTextHash),
        capturedAtIso:String(source.capturedAtIso || new Date().toISOString()),
        rawTextHash,
        rawTextPreview
      };
    }

    function makeRecordProtocolCandidateId(candidate = {}, index = 0, source = {}){
      if(candidate.candidateId) return String(candidate.candidateId);
      const sourceId = String(source.messageId || source.rawTextHash || "candidate");
      return `${sourceId}:candidate-${index + 1}`;
    }

    function resolveRecordProtocolCandidateDate(candidate = {}, context = {}, currentState = {}){
      const targetDateText = String(candidate.targetDateText || "").trim();
      if(!targetDateText) return { resolved:false, attempted:false };
      const normalizedTargetDateText = targetDateText
        .replace(/^(?:这周|本周|这个周|这一周)/, "周")
        .replace(/^星期/, "周")
        .replace(/^礼拜/, "周");
      const todayIso = String(context.todayIso || "").trim();
      const shiftIsoDate = (days) => {
        if(!/^\d{4}-\d{2}-\d{2}$/.test(todayIso)) return "";
        const [year, month, day] = todayIso.split("-").map((part) => Number(part));
        const date = new Date(Date.UTC(year, month - 1, day + days));
        return date.toISOString().slice(0, 10);
      };
      if(["today", "今天"].includes(normalizedTargetDateText) && todayIso){
        return {
          resolved:true,
          attempted:true,
          targetDateIso:todayIso
        };
      }
      const relativeDateOffsets = {
        yesterday:-1,
        "昨天":-1,
        "昨日":-1,
        "前天":-2,
        tomorrow:1,
        "明天":1
      };
      if(Object.prototype.hasOwnProperty.call(relativeDateOffsets, normalizedTargetDateText)){
        const targetDateIso = shiftIsoDate(relativeDateOffsets[normalizedTargetDateText]);
        if(targetDateIso){
          return {
            resolved:true,
            attempted:true,
            targetDateIso
          };
        }
      }
      const visibleWeekDates = [
        ...(Array.isArray(context.visibleWeekDates) ? context.visibleWeekDates : []),
        ...(Array.isArray(currentState.visibleWeekDates) ? currentState.visibleWeekDates : [])
      ];
      const weekdayMatch = visibleWeekDates.find((day) => (
        day &&
        String(day.weekday || "").trim() === normalizedTargetDateText &&
        String(day.iso || "").trim()
      ));
      if(weekdayMatch){
        return {
          resolved:true,
          attempted:true,
          targetDateIso:String(weekdayMatch.iso).trim()
        };
      }
      return { resolved:false, attempted:true };
    }

    function adaptAiRecordEnvelope(input = {}){
      const envelope = input.envelope && typeof input.envelope === "object" ? input.envelope : {};
      const source = normalizeRecordProtocolSource(input.source || envelope.source || {});
      const rawCandidates = Array.isArray(envelope.candidates)
        ? envelope.candidates
        : (Array.isArray(envelope.record_candidates) ? envelope.record_candidates : []);
      return {
        protocolVersion:"record-protocol/v1",
        source,
        reply:String(envelope.reply || ""),
        candidates:rawCandidates.map((candidate, index) => {
          const clean = candidate && typeof candidate === "object" && !Array.isArray(candidate) ? { ...candidate } : {};
          if(!String(clean.evidenceText || "").trim() && String(clean.rawText || "").trim()){
            clean.evidenceText = String(clean.rawText || "").trim();
          }
          if(!String(clean.targetDateText || "").trim() && String(clean.targetDate || "").trim()){
            clean.targetDateText = String(clean.targetDate || "").trim();
          }
          if(!String(clean.dateSource || "").trim() && String(clean.targetDateText || "").trim()){
            clean.dateSource = clean.targetDateText === "today" ? "default_today" : "explicit";
          }
          const candidateId = makeRecordProtocolCandidateId(clean, index, source);
          const validation = recordProtocol.validateCandidate(clean);
          const normalized = validation.ok ? validation.candidate : clean;
          return {
            ...normalized,
            candidateId
          };
        })
      };
    }

    function normalizeRecordProtocolEngineDurationUnit(unit = ""){
      const raw = String(unit || "").trim().toLowerCase();
      if(!raw) return "";
      if(["second", "seconds", "sec", "secs", "s", "\u79d2"].includes(raw)) return "second";
      if(["minute", "minutes", "min", "mins", "\u5206\u949f", "\u5206"].includes(raw)) return "minute";
      return raw;
    }

    function normalizeRecordProtocolEngineUnit(unit = ""){
      const raw = String(unit || "").trim().toLowerCase();
      if(!raw) return "";
      if(["set", "sets", "\u7ec4", "\u7ec4\u6570", "\u5957", "\u8f6e"].includes(raw)) return "set";
      if(["rep", "reps", "\u6b21", "\u4e2a", "\u4e0b"].includes(raw)) return "rep";
      return normalizeRecordProtocolEngineDurationUnit(raw) || raw;
    }

    function readRecordProtocolNumberAlias(source = {}, keys = []){
      for(const key of keys){
        if(source[key] != null && Number.isFinite(Number(source[key])) && Number(source[key]) > 0){
          return Number(source[key]);
        }
      }
      return undefined;
    }

    function normalizeRecordProtocolCorrectionFields(candidate = {}, correction = {}){
      const fieldSources = [
        correction.fields,
        correction.updates,
        correction.newFields,
        correction.fieldsToModify,
        correction.record,
        correction.recordFields,
        candidate.fields,
        candidate.updates,
        candidate.currentValue
      ].filter((value) => value && typeof value === "object" && !Array.isArray(value));
      const merged = Object.assign({}, ...fieldSources);
      const fields = {};
      const exerciseName = String(
        merged.exerciseName ||
        merged.displayName ||
        merged.newExerciseName ||
        merged.name ||
        ""
      ).trim();
      if(exerciseName) fields.exerciseName = exerciseName;
      const exerciseKey = String(merged.exerciseKey || "").trim();
      if(exerciseKey) fields.exerciseKey = exerciseKey;

      const sets = readRecordProtocolNumberAlias(merged, ["sets", "setCount", "groupCount", "groups"]);
      const reps = readRecordProtocolNumberAlias(merged, ["reps", "repCount", "count", "totalReps"]);
      const repsPerSet = readRecordProtocolNumberAlias(merged, ["repsPerSet", "perSetReps", "repPerSet", "countPerSet"]);
      const bestSetReps = readRecordProtocolNumberAlias(merged, ["bestSetReps"]);
      const amount = readRecordProtocolNumberAlias(merged, ["amount", "value", "quantity"]);
      let duration = readRecordProtocolNumberAlias(merged, [
        "duration",
        "durationPerSet",
        "perSetDuration",
        "minutesPerGroup",
        "secondsPerGroup",
        "durationMinutes",
        "durationSeconds",
        "durationMinutesPerSet",
        "durationSecondsPerSet"
      ]);
      let unit = normalizeRecordProtocolEngineUnit(merged.unit || "");
      let durationUnit = normalizeRecordProtocolEngineDurationUnit(merged.durationUnit || merged.duration_unit || "");

      if(!durationUnit && (merged.durationMinutes != null || merged.durationMinutesPerSet != null || merged.minutesPerGroup != null)) durationUnit = "minute";
      if(!durationUnit && (merged.durationSeconds != null || merged.durationSecondsPerSet != null || merged.secondsPerGroup != null)) durationUnit = "second";
      if(!duration && amount && (unit === "minute" || unit === "second")){
        duration = amount;
        durationUnit = durationUnit || unit;
      }
      if(!unit && sets) unit = "set";
      if(!unit && reps && !repsPerSet) unit = "rep";
      if(!unit && durationUnit) unit = durationUnit;

      if(sets != null) fields.sets = sets;
      if(reps != null) fields.reps = reps;
      if(repsPerSet != null) fields.repsPerSet = repsPerSet;
      if(bestSetReps != null) fields.bestSetReps = bestSetReps;
      if(amount != null) fields.amount = amount;
      if(unit) fields.unit = unit;
      if(duration != null) fields.duration = duration;
      if(durationUnit) fields.durationUnit = durationUnit;

      ["sets", "reps", "repsPerSet", "bestSetReps", "amount", "duration"].forEach((field) => {
        const topLevel = readRecordProtocolNumberAlias(candidate, [field]);
        if(fields[field] == null && topLevel != null) fields[field] = topLevel;
      });
      if(!fields.unit) fields.unit = normalizeRecordProtocolEngineUnit(candidate.unit || "");
      if(!fields.durationUnit) fields.durationUnit = normalizeRecordProtocolEngineDurationUnit(candidate.durationUnit || "");
      if(!fields.duration && fields.amount && (fields.unit === "minute" || fields.unit === "second")){
        fields.duration = fields.amount;
        fields.durationUnit = fields.durationUnit || fields.unit;
      }
      if(fields.duration && !fields.amount && (fields.durationUnit === "minute" || fields.durationUnit === "second")){
        fields.amount = fields.duration;
        fields.unit = fields.unit || fields.durationUnit;
      }
      return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== "" && value != null));
    }

    function describeRecordProtocolCorrection(candidate = {}, context = {}, currentState = {}){
      const correction = candidate.correction && typeof candidate.correction === "object" && !Array.isArray(candidate.correction)
        ? candidate.correction
        : {};
      const targetRecordRef = correction.targetRecordRef && typeof correction.targetRecordRef === "object" && !Array.isArray(correction.targetRecordRef)
        ? { ...correction.targetRecordRef }
        : {};
      const targetSubject = String(targetRecordRef.subjectText || targetRecordRef.exerciseName || targetRecordRef.displayName || "").trim();
      if(targetSubject){
        const resolved = resolveExerciseMention(targetSubject, { preferActiveReference:false });
        if(resolved.status === "matched"){
          targetRecordRef.subjectText = resolved.displayName;
          targetRecordRef.exerciseKey = targetRecordRef.exerciseKey || resolved.exerciseKey || "";
        }
      }
      const newDate = correction.newDate && typeof correction.newDate === "object" && !Array.isArray(correction.newDate)
        ? correction.newDate
        : {};
      const newDateResolution = resolveRecordProtocolCandidateDate(newDate, context, currentState);
      return {
        operation:String(correction.operation || ""),
        targetRecordRef,
        previousDateIso:String(targetRecordRef.previousDateIso || ""),
        fields:normalizeRecordProtocolCorrectionFields(candidate, correction),
        ...(newDate.targetDateText ? { targetDateText:String(newDate.targetDateText || "") } : {}),
        ...(newDateResolution.targetDateIso ? { targetDateIso:newDateResolution.targetDateIso } : {})
      };
    }

    function isRecordProtocolEngineCandidateType(candidateType = ""){
      return [
        "plan_progress",
        "extra_training",
        "feedback",
        "body_state",
        "note",
        "correction",
        "consultation_request"
      ].includes(String(candidateType || ""));
    }

    function decideRecordProtocolCandidate(candidate = {}, context = {}, currentState = {}){
      const candidateId = candidate.candidateId;
      const dateResolution = resolveRecordProtocolCandidateDate(candidate, context, currentState);
      const withResolvedDate = (decision) => dateResolution.targetDateIso
        ? { ...decision, targetDateIso:dateResolution.targetDateIso }
        : decision;
      if(!String(candidate.evidenceText || "").trim()){
        return withResolvedDate({
          candidateId,
          decision:"ignored",
          reason:"missing_evidence_text"
        });
      }
      if(candidate.candidateType === "consultation_request"){
        return withResolvedDate({
          candidateId,
          decision:"ignored",
          reason:"consultation_request"
        });
      }
      if(String(candidate.evidenceSource || "").trim() && String(candidate.evidenceSource || "").trim() !== "current_user_message"){
        return withResolvedDate({
          candidateId,
          decision:"pending",
          reason:"non_current_user_evidence"
        });
      }
      if(String(candidate.riskLevel || "").trim() === "high"){
        return withResolvedDate({
          candidateId,
          decision:"pending",
          reason:"high_risk_candidate"
        });
      }
      if(String(candidate.scope || "").trim() && String(candidate.scope || "").trim() !== "single_record"){
        return withResolvedDate({
          candidateId,
          decision:"pending",
          reason:"non_single_record_scope"
        });
      }
      if(candidate.candidateType === "correction"){
        return withResolvedDate({
          candidateId,
          decision:"pending",
          reason:"correction_requires_confirmation",
          correction:describeRecordProtocolCorrection(candidate, context, currentState)
        });
      }
      if(!isRecordProtocolEngineCandidateType(candidate.candidateType)){
        return withResolvedDate({
          candidateId,
          decision:"ignored",
          reason:"unknown_candidate_type"
        });
      }
      if(Number(candidate.confidence) < 0.85){
        return withResolvedDate({
          candidateId,
          decision:"pending",
          reason:"low_confidence"
        });
      }
      if(candidate.writeIntent === "ignore"){
        return withResolvedDate({
          candidateId,
          decision:"ignored",
          reason:"write_intent_ignore"
        });
      }
      if(candidate.needsConfirmation){
        return withResolvedDate({
          candidateId,
          decision:"pending",
          reason:"needs_confirmation"
        });
      }
      if(dateResolution.attempted && !dateResolution.targetDateIso && candidate.dateSource === "explicit"){
        return {
          candidateId,
          decision:"pending",
          reason:"unresolved_target_date"
        };
      }
      return withResolvedDate({
        candidateId,
        decision:"written",
        reason:"eligible_for_write"
      });
    }

    function cloneRecordProtocolDailyLogs(dailyLogs = {}){
      const safeLogs = dailyLogs && typeof dailyLogs === "object" && !Array.isArray(dailyLogs) ? dailyLogs : {};
      return Object.fromEntries(Object.entries(safeLogs).map(([dateIso, log]) => {
        if(!log || typeof log !== "object" || Array.isArray(log)) return [dateIso, {}];
        return [dateIso, {
          ...log,
          records:Array.isArray(log.records) ? log.records.map((record) => ({ ...record })) : []
        }];
      }));
    }

    function makeRecordProtocolWrittenRecordId(candidate = {}){
      return `record:${String(candidate.candidateId || hashRecordProtocolText(candidate.evidenceText || "")).trim()}`;
    }

    function makeRecordProtocolPlanProgressRecord(candidate = {}, decision = {}, attemptId = ""){
      return {
        recordId:decision.writtenRecordId || makeRecordProtocolWrittenRecordId(candidate),
        type:String(candidate.candidateType || "plan_progress"),
        candidateId:String(candidate.candidateId || ""),
        targetDateIso:String(decision.targetDateIso || ""),
        exerciseName:String(candidate.exerciseRef?.displayName || candidate.exerciseName || "").trim(),
        exerciseKey:String(candidate.exerciseRef?.exerciseKey || candidate.exerciseKey || "").trim(),
        amount:Number.isFinite(Number(candidate.amount)) ? Number(candidate.amount) : undefined,
        unit:String(candidate.unit || ""),
        sets:Number.isFinite(Number(candidate.sets)) ? Number(candidate.sets) : undefined,
        reps:Number.isFinite(Number(candidate.reps)) ? Number(candidate.reps) : undefined,
        repsPerSet:Number.isFinite(Number(candidate.repsPerSet)) ? Number(candidate.repsPerSet) : undefined,
        bestSetReps:Number.isFinite(Number(candidate.bestSetReps)) ? Number(candidate.bestSetReps) : undefined,
        duration:Number.isFinite(Number(candidate.duration)) ? Number(candidate.duration) : undefined,
        durationUnit:String(candidate.durationUnit || ""),
        ...(candidate.currentValue && typeof candidate.currentValue === "object" && !Array.isArray(candidate.currentValue)
          ? { currentValue:{ ...candidate.currentValue } }
          : {}),
        evidenceText:String(candidate.evidenceText || ""),
        ...(candidate.feedbackType ? { feedbackType:String(candidate.feedbackType || "") } : {}),
        ...((candidate.text || candidate.note) ? { text:String(candidate.text || candidate.note || "") } : {}),
        ...(candidate.bodyState && typeof candidate.bodyState === "object" && !Array.isArray(candidate.bodyState)
          ? { bodyState:{ ...candidate.bodyState } }
          : {}),
        aiCapture:{
          attemptId:String(attemptId || ""),
          candidateId:String(candidate.candidateId || ""),
          evidenceText:String(candidate.evidenceText || ""),
          confidence:Number(candidate.confidence || 0)
        }
      };
    }

    function applyRecordProtocolWrittenDecisions(nextDailyLogs, candidates = [], decisions = [], attemptId = ""){
      const nextDecisions = decisions.slice();
      candidates.forEach((candidate, index) => {
        const decision = nextDecisions[index];
        if(
          !decision ||
          decision.decision !== "written" ||
          !["plan_progress", "extra_training", "feedback", "body_state", "note"].includes(candidate.candidateType) ||
          !decision.targetDateIso
        ) return;

        if(guardIntent && ["plan_progress","extra_training"].includes(candidate.candidateType)){
          const detailGuard = guardIntent({
            action:"write", recordType:"training_fact", date:decision.targetDateIso,
            currentValue:{exerciseKey:candidate.exerciseRef?.exerciseKey || candidate.exerciseKey, exercise:candidate.exerciseName || candidate.exerciseRef?.displayName || candidate.subjectText, sets:candidate.sets || (candidate.unit === "set" ? candidate.amount : null), reps:candidate.reps},
            originalText:candidate.evidenceText || candidate.rawText || ""
          });
          if(detailGuard){
            nextDecisions[index] = {...decision, decision:detailGuard.status === "duplicate" ? "ignored" : "pending", reason:"existing_set_details", prompt:detailGuard.prompt};
            return;
          }
        }
        const writtenRecordId = makeRecordProtocolWrittenRecordId(candidate);
        const targetDateIso = decision.targetDateIso;
        const previousLog = nextDailyLogs[targetDateIso] && typeof nextDailyLogs[targetDateIso] === "object" && !Array.isArray(nextDailyLogs[targetDateIso])
          ? nextDailyLogs[targetDateIso]
          : {};
        const records = Array.isArray(previousLog.records) ? previousLog.records.slice() : [];
        const duplicate = records.find((record) => (
          record &&
          (
            String(record.candidateId || "") === String(candidate.candidateId || "") ||
            String(record.recordId || "") === writtenRecordId
          )
        ));
        if(duplicate){
          nextDecisions[index] = {
            ...decision,
            decision:"ignored",
            reason:"duplicate_candidate",
            existingRecordId:String(duplicate.recordId || writtenRecordId),
            targetDateIso
          };
          return;
        }
        const writtenDecision = { ...decision, writtenRecordId };
        records.push(makeRecordProtocolPlanProgressRecord(candidate, writtenDecision, attemptId));
        nextDailyLogs[targetDateIso] = {
          ...previousLog,
          date:previousLog.date || targetDateIso,
          records
        };
        nextDecisions[index] = writtenDecision;
      });
      return nextDecisions;
    }

    function getRecordProtocolConfirmedCandidateIds(input = {}){
      return new Set((Array.isArray(input.confirmedCandidateIds) ? input.confirmedCandidateIds : [])
        .map((candidateId) => String(candidateId || "").trim())
        .filter(Boolean));
    }

    function findRecordProtocolReferencedRecord(dailyLogs = {}, targetRecordRef = {}){
      const recordId = String(targetRecordRef.recordId || "").trim();
      const previousDateIso = String(targetRecordRef.previousDateIso || "").trim();
      const originalEvidenceText = String(targetRecordRef.originalEvidenceText || "").trim();
      const subjectText = String(targetRecordRef.subjectText || "").trim();
      const exerciseKey = String(targetRecordRef.exerciseKey || "").trim();
      const dateEntries = previousDateIso && dailyLogs[previousDateIso]
        ? [[previousDateIso, dailyLogs[previousDateIso]]]
        : Object.entries(dailyLogs);
      for(const [dateIso, log] of dateEntries.slice().reverse()){
        const records = Array.isArray(log?.records) ? log.records : [];
        let recordIndex = -1;
        for(let index = records.length - 1; index >= 0; index -= 1){
          const record = records[index];
          if(!record) continue;
          if(!recordId && record.revoked) continue;
          if(recordId && String(record.recordId || "") === recordId){
            recordIndex = index;
            break;
          }
          if(originalEvidenceText && String(record.evidenceText || "") === originalEvidenceText){
            recordIndex = index;
            break;
          }
          if(exerciseKey && String(record.exerciseKey || "") === exerciseKey){
            recordIndex = index;
            break;
          }
          if(subjectText && String(record.exerciseName || record.subjectText || "").includes(subjectText)){
            recordIndex = index;
            break;
          }
        }
        if(recordIndex >= 0){
          return { dateIso, log, records, recordIndex, record:records[recordIndex] };
        }
      }
      return null;
    }

    function applyRecordProtocolRecordFieldUpdates(record = {}, fields = {}, candidate = {}, correction = {}){
      const next = { ...record };
      const previousFields = {};
      const assign = (field, value) => {
        if(value == null || value === "") return;
        previousFields[field] = next[field];
        next[field] = value;
      };
      const assignNumber = (field, value) => {
        if(value == null || !Number.isFinite(Number(value)) || Number(value) <= 0) return;
        assign(field, Number(value));
      };

      if(fields.exerciseName) assign("exerciseName", String(fields.exerciseName || "").trim());
      if(fields.exerciseKey) assign("exerciseKey", String(fields.exerciseKey || "").trim());
      assignNumber("amount", fields.amount);
      if(fields.unit) assign("unit", normalizeRecordProtocolEngineUnit(fields.unit));
      assignNumber("sets", fields.sets);
      assignNumber("reps", fields.reps);
      assignNumber("repsPerSet", fields.repsPerSet);
      assignNumber("bestSetReps", fields.bestSetReps);
      assignNumber("duration", fields.duration);
      if(fields.durationUnit) assign("durationUnit", normalizeRecordProtocolEngineDurationUnit(fields.durationUnit));
      if(next.duration && !next.amount && (next.durationUnit === "minute" || next.durationUnit === "second")){
        previousFields.amount = next.amount;
        previousFields.unit = next.unit;
        next.amount = next.duration;
        next.unit = next.unit || next.durationUnit;
      }

      if(next.currentValue && typeof next.currentValue === "object" && !Array.isArray(next.currentValue)){
        const currentValue = { ...next.currentValue };
        if(fields.exerciseName) currentValue.exercise = String(fields.exerciseName || "").trim();
        ["sets", "reps", "repsPerSet", "bestSetReps", "duration"].forEach((field) => {
          if(next[field] != null) currentValue[field] = next[field];
        });
        if(next.durationUnit) currentValue.durationUnit = next.durationUnit;
        next.currentValue = currentValue;
      }

      const correctionEntry = {
        candidateId:String(candidate.candidateId || ""),
        evidenceText:String(candidate.evidenceText || ""),
        operation:String(correction.operation || ""),
        previousFields,
        updatedFields:{ ...fields },
        correctedAtIso:new Date().toISOString()
      };
      next.lastCorrectionCandidateId = String(candidate.candidateId || "");
      next.lastCorrectionEvidenceText = String(candidate.evidenceText || "");
      next.correctionHistory = [
        ...(Array.isArray(record.correctionHistory) ? record.correctionHistory.slice(-9) : []),
        correctionEntry
      ];
      if(next.aiCapture && typeof next.aiCapture === "object" && !Array.isArray(next.aiCapture)){
        next.aiCapture = {
          ...next.aiCapture,
          correctedByCandidateId:String(candidate.candidateId || ""),
          correctedEvidenceText:String(candidate.evidenceText || "")
        };
      }
      return next;
    }

    function applyRecordProtocolConfirmedCorrections(nextDailyLogs, candidates = [], decisions = [], context = {}, currentState = {}, confirmedCandidateIds = new Set()){
      const nextDecisions = decisions.slice();
      candidates.forEach((candidate, index) => {
        if(candidate.candidateType !== "correction") return;
        if(!confirmedCandidateIds.has(String(candidate.candidateId || ""))) return;
        const correction = describeRecordProtocolCorrection(candidate, context, currentState);
        if(!["move_record_to_date", "modify_record_fields", "delete_record"].includes(correction.operation)){
          return;
        }
        const found = findRecordProtocolReferencedRecord(nextDailyLogs, correction.targetRecordRef);
        if(!found){
          nextDecisions[index] = {
            candidateId:String(candidate.candidateId || ""),
            decision:"pending",
            reason:"target_record_not_found",
            correction
          };
          return;
        }
        if(correction.operation === "modify_record_fields"){
          const updatedRecord = applyRecordProtocolRecordFieldUpdates(found.record, correction.fields || {}, candidate, correction);
          found.records.splice(found.recordIndex, 1, updatedRecord);
          nextDailyLogs[found.dateIso] = {
            ...(found.log || {}),
            date:(found.log && found.log.date) || found.dateIso,
            records:found.records
          };
          nextDecisions[index] = {
            candidateId:String(candidate.candidateId || ""),
            decision:"written",
            reason:"confirmed_correction_applied",
            correction,
            updatedRecordId:String(updatedRecord.recordId || ""),
            targetDateIso:found.dateIso,
            writtenRecordId:String(updatedRecord.recordId || "")
          };
          return;
        }
        if(correction.operation === "delete_record"){
          const deletedRecord = {
            ...found.record,
            revoked:true,
            revokedByCandidateId:String(candidate.candidateId || ""),
            revokeEvidenceText:String(candidate.evidenceText || ""),
            revokedAtIso:new Date().toISOString()
          };
          found.records.splice(found.recordIndex, 1, deletedRecord);
          nextDailyLogs[found.dateIso] = {
            ...(found.log || {}),
            date:(found.log && found.log.date) || found.dateIso,
            records:found.records
          };
          nextDecisions[index] = {
            candidateId:String(candidate.candidateId || ""),
            decision:"written",
            reason:"confirmed_correction_applied",
            correction,
            deletedRecordId:String(deletedRecord.recordId || ""),
            targetDateIso:found.dateIso,
            writtenRecordId:String(deletedRecord.recordId || "")
          };
          return;
        }
        if(correction.operation !== "move_record_to_date" || !correction.targetDateIso){
          return;
        }
        const movedRecord = {
          ...found.record,
          targetDateIso:correction.targetDateIso,
          movedFromDateIso:found.dateIso
        };
        found.records.splice(found.recordIndex, 1);
        nextDailyLogs[found.dateIso] = {
          ...(found.log || {}),
          date:(found.log && found.log.date) || found.dateIso,
          records:found.records
        };
        const targetLog = nextDailyLogs[correction.targetDateIso] && typeof nextDailyLogs[correction.targetDateIso] === "object" && !Array.isArray(nextDailyLogs[correction.targetDateIso])
          ? nextDailyLogs[correction.targetDateIso]
          : {};
        const targetRecords = Array.isArray(targetLog.records) ? targetLog.records.slice() : [];
        targetRecords.push(movedRecord);
        nextDailyLogs[correction.targetDateIso] = {
          ...targetLog,
          date:targetLog.date || correction.targetDateIso,
          records:targetRecords
        };
        nextDecisions[index] = {
          candidateId:String(candidate.candidateId || ""),
          decision:"written",
          reason:"confirmed_correction_applied",
          correction,
          movedRecordId:String(movedRecord.recordId || ""),
          targetDateIso:correction.targetDateIso
        };
      });
      return nextDecisions;
    }

    function cloneRecordProtocolCaptureAttempts(captureAttempts = []){
      return Array.isArray(captureAttempts)
        ? captureAttempts.map((attempt) => ({
            ...(attempt && typeof attempt === "object" && !Array.isArray(attempt) ? attempt : {}),
            source:attempt && typeof attempt.source === "object" && !Array.isArray(attempt.source) ? { ...attempt.source } : {},
            candidates:Array.isArray(attempt?.candidates) ? attempt.candidates.map((candidate) => ({ ...candidate })) : []
          }))
        : [];
    }

    function makeRecordProtocolAttemptId(source = {}, existingAttempts = []){
      const sourceId = String(source.messageId || source.rawTextHash || "record-protocol").trim();
      return `${sourceId}:attempt-${existingAttempts.length + 1}`;
    }

    function makeRecordProtocolCaptureAttempt(normalizedOutput = {}, decisions = [], attemptId = ""){
      const source = normalizedOutput.source && typeof normalizedOutput.source === "object" ? normalizedOutput.source : {};
      return {
        attemptId,
        protocolVersion:"record-protocol/v1",
        capturedAtIso:String(source.capturedAtIso || ""),
        source:{
          kind:String(source.kind || "chat"),
          messageId:String(source.messageId || ""),
          rawTextHash:String(source.rawTextHash || ""),
          rawTextPreview:String(source.rawTextPreview || "")
        },
        candidates:(Array.isArray(normalizedOutput.candidates) ? normalizedOutput.candidates : []).map((candidate, index) => {
          const decision = decisions[index] || {};
          return {
            candidateId:String(candidate.candidateId || ""),
            candidateType:String(candidate.candidateType || ""),
            confidence:Number(candidate.confidence || 0),
            evidenceText:String(candidate.evidenceText || ""),
            decision:String(decision.decision || ""),
            decisionReason:String(decision.reason || ""),
            ...(decision.writtenRecordId ? { writtenRecordId:String(decision.writtenRecordId) } : {})
          };
        })
      };
    }

    function limitRecordProtocolCaptureAttempts(captureAttempts = [], limit = 100){
      const safeLimit = Math.max(1, Number(limit || 100));
      return Array.isArray(captureAttempts) ? captureAttempts.slice(-safeLimit) : [];
    }

    function applyRecordProtocol(input = {}){
      const currentState = input.currentState && typeof input.currentState === "object" ? input.currentState : {};
      const protocolOutput = input.protocolOutput && typeof input.protocolOutput === "object" ? input.protocolOutput : {};
      const source = protocolOutput.source && typeof protocolOutput.source === "object"
        ? protocolOutput.source
        : (input.context?.source && typeof input.context.source === "object" ? input.context.source : {});
      const normalizedOutput = protocolOutput.protocolVersion === "record-protocol/v1"
        ? adaptAiRecordEnvelope({ envelope:protocolOutput, source:protocolOutput.source || source })
        : adaptAiRecordEnvelope({ envelope:protocolOutput, source });
      const context = input.context && typeof input.context === "object" ? input.context : {};
      const nextDailyLogs = cloneRecordProtocolDailyLogs(currentState.dailyLogs);
      const nextCaptureAttempts = cloneRecordProtocolCaptureAttempts(currentState.captureAttempts);
      const attemptId = makeRecordProtocolAttemptId(normalizedOutput.source, nextCaptureAttempts);
      const confirmedCandidateIds = getRecordProtocolConfirmedCandidateIds(input);
      const baseDecisions = normalizedOutput.candidates.map((candidate) => decideRecordProtocolCandidate(candidate, context, currentState));
      const correctionDecisions = applyRecordProtocolConfirmedCorrections(nextDailyLogs, normalizedOutput.candidates, baseDecisions, context, currentState, confirmedCandidateIds);
      const decisions = applyRecordProtocolWrittenDecisions(nextDailyLogs, normalizedOutput.candidates, correctionDecisions, attemptId);
      nextCaptureAttempts.push(makeRecordProtocolCaptureAttempt(normalizedOutput, decisions, attemptId));
      return {
        nextState:{
          dailyLogs: nextDailyLogs,
          captureAttempts: limitRecordProtocolCaptureAttempts(nextCaptureAttempts, 100)
        },
        decisions,
        assistantFollowUp:undefined
      };
    }

    return Object.freeze({normalizeRecordProtocol,validateRecordProtocol,recordProtocol,hashRecordProtocolText,adaptAiRecordEnvelope,applyRecordProtocol});
  }

  // Deletion generations travel in the existing backup/cloud JSON.
  // A new record made after a deletion belongs to that newer generation.
  function reconcileDeletions(first,second,week,base){
    const a=first.recordDeletions||{},b=second.recordDeletions||{},marks={};
    for(const key of new Set([...Object.keys(a),...Object.keys(b)])){
      if(!/^(?:day:\d{4}-\d{2}-\d{2}|week:[\w-]+)$/.test(key))continue;
      const generation=Math.max(Number(a[key])||0,Number(b[key])||0);
      if(generation>0)marks[key]=generation;
    }
    const prune=state=>{
      const dailyLogs={...state.dailyLogs},planChecks={...state.planChecks},planCheckMeta={...state.planCheckMeta};
      for(const [key,generation] of Object.entries(marks)){
        if(!key.startsWith("day:")||Number(state.recordDeletions?.[key])>=generation)continue;
        const date=key.slice(4),index=week.indexOf(date);
        delete dailyLogs[date];
        if(index<0)continue;
        for(const values of [planChecks,planCheckMeta]){
          for(const name of Object.keys(values))if(name.startsWith("d"+index+"_i"))delete values[name];
        }
      }
      const history=state.history.filter(item=>!marks["week:"+item?.id]);
      return {...state,recordDeletions:marks,dailyLogs,planChecks,planCheckMeta,history};
    };
    // A replacement saved after a deletion has no ancestor in the prior
    // generation. Retaining the old row would turn a re-entry into a conflict.
    return (base?[first,second,base]:[first,second]).map(prune);
  }

  const factIds={records:"recordId",aiCaptureRecords:"id",extraTrainingEvents:"id",feedbackEvents:"id"};
  const rows=value=>Array.isArray(value)?value:[];
  const done=p=>Number(p?.completedAmount)||0;
  const normalized=text=>String(text||"").normalize("NFKC").replace(/[，,。！!\s]/g,"");
  function repeat(ref,text,now){
    const age=now-Date.parse(ref?.at);
    return ref?.kind==="aggregate"&&age>=0&&age<120000&&ref.text===normalized(text)
      && !/又|再做|另外|追加|额外|加做|另做/.test(text);
  }

  // A receipt refers only to new facts and the affected rows. No copy of
  // previous days or whole-state restore can overwrite a later manual edit.
  function receipt(before,after,text,id,now,checks){
    const changes=[];
    for(const [date,log] of Object.entries(after)){
      const old=before[date]||{},facts=[],progress=[];
      for(const [field,key] of Object.entries(factIds)){
        const known=new Set(rows(old[field]).map(x=>x[key]));
        for(const row of rows(log[field])){
          if(row[key]&&!known.has(row[key])&&!row.revoked)facts.push({field,id:row[key],version:JSON.stringify(row)});
        }
      }
      for(const p of rows(log.planProgressItems)){
        const prev=rows(old.planProgressItems).find(x=>x.itemId===p.itemId);
        const amount=prev?done(prev):checks[p.planCheckKey]?Number(p.targetAmount):0;
        if(done(p)===amount)continue;
        progress.push({id:p.itemId,amount,version:JSON.stringify(p)});
      }
      if(facts.length||progress.length)changes.push({date,facts,progress});
    }
    return changes.length?{kind:"aggregate",id,at:now,text:normalized(text),changes}:null;
  }

  function reverse(logs,ref,now){
    const age=Date.parse(now)-Date.parse(ref.at);
    if(!Number.isFinite(age)||age<0||age>1800000)throw Error("已超过 30 分钟，请在历史中核对记录。");
    const changed=()=>{throw Error("这条训练已有变更，请在历史中核对，未撤销。");};
    for(const change of ref.changes){
      const log=logs[change.date];
      if(!log)changed();
      for(const f of change.facts){
        const row=rows(log[f.field]).find(x=>x[factIds[f.field]]===f.id);
        if(JSON.stringify(row)!==f.version)changed();
        row.revoked=true;
        row.localUpdatedAt=now;
      }
      for(const step of change.progress){
        const p=rows(log.planProgressItems).find(x=>x.itemId===step.id);
        if(JSON.stringify(p)!==step.version)changed();
        p.completedAmount=step.amount;
        p.status=step.amount>=p.targetAmount?"completed":"active";
        p.updatedAt=now;
        p.recordRevision=(Number(p.recordRevision)||0)+1;
      }
      log.updatedAtIso=now;
    }
    return logs;
  }

  // A command sees its staged changes. Nested commands commit once, only at
  // the outer boundary. Never keep a draft open across an await.
  function create({storage:base,canCapture}){
    let revision=0, draft=null;
    const daily="gain-daily-logs";
    const begin=()=>canCapture()?revision:null;
    const allowed=permit=>permit!==null&&permit===revision&&canCapture();
    function cancel(){revision++;}
    function write(key,value){
      if(value===null)base.removeItem(key);
      else base.setItem(key,value);
    }
    const storage={
      getItem(key){
        if(!draft?.values.has(key))return base.getItem(key);
        const v=draft.values.get(key);
        return key===daily&&v&&typeof v==="object"?JSON.stringify(v):v;
      },
      getLogs(normalize){
        if(!base.records||draft?.values.has(daily))return null;
        return base.records.logs(normalize);
      },
      setLogs(logs){
        if(!base.records)return storage.setItem(daily,JSON.stringify(logs));
        if(draft)draft.values.set(daily,logs);
        else base.records.commit(new Map([[daily,logs]]));
      },
      setItem(key,value){if(draft)draft.values.set(key,String(value));else write(key,String(value));},
      removeItem(key){if(draft)draft.values.set(key,null);else write(key,null);},
      get length(){return base.length;},
      key(index){return base.key(index);}
    };
    function after(key,effect){
      if(draft)draft.effects.set(key,effect);
      else effect();
    }
    function flush(values){
      const applied=[],changes=new Map();
      try{
        for(const [key,value] of values){
          if(base.records&&window.TrainingCache.managed(key)){changes.set(key,value);continue;}
          const before=base.getItem(key);
          if(before===value)continue;
          write(key,value);
          applied.push([key,before]);
        }
        if(changes.size)base.records.commit(changes);
      }catch(error){
        let incomplete=false;
        for(const [key,before] of applied.reverse()){
          try{write(key,before);}catch(_){incomplete=true;}
        }
        if(incomplete)throw new Error("存储回滚未完成，请核对日志及备份。",{cause:error});
        throw error;
      }
    }
    function run(command){
      if(draft)return command();
      const batch={values:new Map(),effects:new Map()};
      let result;
      draft=batch;
      try{
        result=command();
        if(typeof result?.then==="function")throw new TypeError("请在记录事务之前完成异步操作");
        flush(batch.values);
      }finally{draft=null;}
      for(const effect of batch.effects.values()){
        try{effect();}catch(error){console.error("记录已保存，刷新失败",error);}
      }
      return result;
    }
    // Run the same synchronous domain operation without flushing storage or
    // dispatching effects. Callers can validate a proposed batch before commit.
    function stage(command){
      if(draft)throw Error("记录事务进行中，请稍后再试");
      const batch={values:new Map(),effects:new Map()};
      draft=batch;
      try{
        const result=command();
        if(typeof result?.then==="function")throw new TypeError("预览不支持异步写入");
        if(batch.values.get(daily)&&typeof batch.values.get(daily)==="object")
          batch.values.set(daily,JSON.stringify(batch.values.get(daily)));
        return {result,values:batch.values};
      }finally{draft=null;}
    }
    function capture(permit,command){
      return allowed(permit)?run(command):null;
    }
    function save(updates){
      return run(()=>{
        for(const [key,value] of Object.entries(updates)){
          if(value==null)storage.removeItem(key);
          else if(key===daily)storage.setLogs(value);
          else storage.setItem(key,JSON.stringify(value));
        }
      });
    }
    return Object.freeze({begin,allowed,cancel,storage,run,stage,capture,save,after,get busy(){return !!draft;}});
  }
  return Object.freeze({settings,legacyOff,create,createInterpreter,reconcileDeletions,repeat,receipt,reverse,getDefaultRecordProtocol,DEFAULT_RECORD_PROTOCOL_ID,RECORD_PROTOCOL_SUPPORTED_CANDIDATE_TYPES});
})();
if(typeof module==="object"&&module.exports)module.exports=TrainingRecords;
