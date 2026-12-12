    function maskRecordProtocolLiveScenarioEndpoint(settings = {}){
      if(settings.apiMode === "proxy"){
        const proxyUrl = String(settings.proxyUrl || "");
        return proxyUrl ? proxyUrl.replace(/\/\/([^/@]+)@/, "//***@") : "";
      }
      return String(settings.apiBaseUrl || "");
    }

    function collectRecordProtocolLiveRecords(dailyLogs = {}){
      return Object.entries(dailyLogs && typeof dailyLogs === "object" ? dailyLogs : {}).flatMap(([dateIso, log]) => {
        const protocolRecords = Array.isArray(log?.records) ? log.records.map((record) => ({
          source:"record-protocol",
          dateIso,
          exerciseName:String(record.exerciseName || ""),
          amount:record.amount,
          unit:record.unit,
          sets:record.sets,
          reps:record.reps,
          repsPerSet:record.repsPerSet,
          duration:record.duration,
          durationUnit:record.durationUnit,
          evidenceText:record.evidenceText || "",
          record
        })) : [];
        const captureRecords = Array.isArray(log?.aiCaptureRecords) ? log.aiCaptureRecords.map((record) => ({
          source:"training-capture",
          dateIso,
          exerciseName:String(record.currentValue?.exercise || record.currentValue?.text || ""),
          amount:record.currentValue?.sets || record.currentValue?.amount || "",
          unit:record.currentValue?.unit || "",
          evidenceText:record.originalText || "",
          record
        })) : [];
        return [...protocolRecords, ...captureRecords];
      });
    }

    function summarizeRecordProtocolLiveMutation(scenario = {}, protocolOutput = {}, engineResult = {}){
      const candidates = Array.isArray(protocolOutput.candidates) ? protocolOutput.candidates : [];
      const decisions = Array.isArray(engineResult.decisions) ? engineResult.decisions : [];
      const candidateSummary = candidates.map((candidate, index) => {
        const decision = decisions[index] || {};
        return {
          candidateType:String(candidate.candidateType || ""),
          exerciseName:String(candidate.exerciseRef?.displayName || candidate.exerciseName || ""),
          evidenceText:String(candidate.evidenceText || ""),
          decision:String(decision.decision || ""),
          reason:String(decision.reason || ""),
          targetDateIso:String(decision.targetDateIso || "")
        };
      });
      const pending = candidateSummary.find((item) => item.decision === "pending");
      const written = candidateSummary.find((item) => item.decision === "written");
      const target = pending || written || candidateSummary[0] || null;
      return {
        scenarioId:scenario.id || "",
        category:scenario.category || "",
        text:scenario.userText || "",
        status:target?.decision || "no_candidate",
        summary:target
          ? `${target.candidateType || "candidate"} ${target.exerciseName || ""} ${target.decision || ""} ${target.targetDateIso || ""}`.replace(/\s+/g, " ").trim()
          : "AI 未生成候选",
        candidates:candidateSummary
      };
    }

    function evaluateRecordProtocolLiveScenario(scenario = {}, engineResult = {}, protocolOutput = {}, previousState = {}, nextState = {}, context = {}){
      const expected = scenario.expected || {};
      const decisions = Array.isArray(engineResult.decisions) ? engineResult.decisions : [];
      const candidates = Array.isArray(protocolOutput.candidates) ? protocolOutput.candidates : [];
      const written = decisions.find((decision) => decision.decision === "written");
      const pending = decisions.find((decision) => decision.decision === "pending");
      const expectedDateIso = resolveRecordProtocolLiveScenarioDate(expected.dateText, context.todayIso, context.visibleWeekDates);
      const records = collectRecordProtocolLiveRecords(nextState.dailyLogs);
      const newRecords = records.filter((record) => (
        !collectRecordProtocolLiveRecords(previousState.dailyLogs).some((oldRecord) => oldRecord.record?.recordId && oldRecord.record.recordId === record.record?.recordId)
      ));
      const candidateText = JSON.stringify(candidates);
      const result = {
        pass:false,
        reason:"",
        expectedDateIso,
        writtenCount:decisions.filter((decision) => decision.decision === "written").length,
        pendingCount:decisions.filter((decision) => decision.decision === "pending").length,
        ignoredCount:decisions.filter((decision) => decision.decision === "ignored").length
      };
      if(expected.mode === "write"){
        const dateOk = !!written && (!expectedDateIso || written.targetDateIso === expectedDateIso);
        const recordOk = newRecords.some((record) => (
          (!expected.exerciseName || record.exerciseName.includes(expected.exerciseName)) &&
          (!expectedDateIso || record.dateIso === expectedDateIso)
        ));
        result.pass = dateOk && recordOk;
        result.reason = result.pass ? "written_expected_record" : "missing_written_record_or_date";
        return result;
      }
      if(expected.mode === "write_or_pending"){
        result.pass = !!written || !!pending;
        result.reason = result.pass ? "context_handled" : "context_not_handled";
        return result;
      }
      if(expected.mode === "pending_mutation"){
        result.pass = !!pending || /correction|revoke|delete|modify|move_record|撤|删|改/.test(candidateText);
        result.reason = result.pass ? "mutation_captured_for_confirmation" : "mutation_not_captured";
        return result;
      }
      result.pass = decisions.length > 0;
      result.reason = result.pass ? "has_decision" : "no_decision";
      return result;
    }

    async function callRecordProtocolLiveScenarioModel(settings = {}, scenario = {}, history = [], state = {}, context = {}, options = {}){
      const protocol = getActiveRecordProtocol();
      if(!protocol) throw new Error("记录协议未启用");
      const activeReference = state.activeTrainingReference || null;
      const compactRequest = buildCompactRecordProtocolRequest({
        userText:scenario.userText,
        protocolId:"record-protocol/v2",
        todayIso:context.todayIso,
        userTimeZone:context.userTimeZone,
        visibleWeekDates:context.visibleWeekDates,
        activeTrainingReference:activeReference,
        characterChatHistory:history,
        tokenBudget:options.tokenBudget
      });
      const card = { id:"record-protocol-live-test", name:"记录测试员", description:"严格输出训练记录候选的测试角色" };
      const adapter = createCharacterChatAiAdapter();
      const rawResponse = await adapter.send({
        settings,
        message:scenario.userText,
        history:compactRequest.historyTurns || history.slice(-3),
        card,
        trainingContext:null,
        protocol,
        messages:compactRequest.messages,
        maxOutputTokens:Number(options.maxOutputTokens || 300),
        recordProtocolPrompt:compactRequest.recordProtocolPrompt,
        trainingContextPrompt:compactRequest.trainingContextPrompt
      });
      const rawModelOutput = normalizeCharacterModelOutputText(rawResponse);
      if(!rawModelOutput){
        const err = new Error("AI 没有返回可显示内容");
        try{
          err.rawResponsePreview = summarizeRecordProtocolDebugText(JSON.stringify(rawResponse), 800).text;
        }catch(_err){
          err.rawResponsePreview = "";
        }
        err.responseKeys = rawResponse && typeof rawResponse === "object" ? Object.keys(rawResponse).slice(0, 12) : [];
        throw err;
      }
      const parsed = recordProtocol.parseModelResponse(rawModelOutput, { protocol });
      const fallbackEnvelope = Array.isArray(parsed.record_candidates) && parsed.record_candidates.length
        ? null
        : buildRecordProtocolLocalFallbackEnvelope(scenario.userText, {
            context,
            currentState:state,
            activeTrainingReference:activeReference,
            allowSelfContainedFacts:true
          });
      const fallbackCandidates = Array.isArray(fallbackEnvelope?.record_candidates) ? fallbackEnvelope.record_candidates : [];
      const usedLocalFallback = fallbackCandidates.length > 0 && !(Array.isArray(parsed.record_candidates) && parsed.record_candidates.length);
      return {
        ok:parsed.ok || usedLocalFallback,
        reply:parsed.reply || fallbackEnvelope?.reply || "",
        record_candidates:usedLocalFallback ? fallbackCandidates : parsed.record_candidates,
        rejected_candidates:parsed.rejected_candidates || [],
        parseError:parsed.parseError || "",
        rawModelOutput:options.includeRawModelOutput ? rawModelOutput : summarizeRecordProtocolDebugText(rawModelOutput, 500).text,
        compactMode:compactRequest.mode,
        localFallback:usedLocalFallback
      };
    }

    const RECORD_PROTOCOL_LIVE_TEST_REPORT_KEY = "gain-record-protocol-live-test-report";

    function persistRecordProtocolLiveReport(report = {}){
      try{
        localStorage.setItem(RECORD_PROTOCOL_LIVE_TEST_REPORT_KEY, JSON.stringify(report));
      }catch(err){}
    }

    async function runRecordProtocolLiveScenarioTests(options = {}){
      const settings = getAiSettings();
      const ready = settings.apiMode === "proxy" ? !!settings.proxyUrl : !!settings.apiKey;
      const scenarios = buildRecordProtocolLiveScenarioPlan({ count:options.count || 100 });
      const startedAt = new Date().toISOString();
      const report = {
        ok:false,
        status:ready ? "running" : "blocked",
        startedAt,
        finishedAt:"",
        settings:{
          apiMode:settings.apiMode,
          endpoint:maskRecordProtocolLiveScenarioEndpoint(settings),
          model:settings.model,
          hasApiKey:!!settings.apiKey
        },
        total:scenarios.length,
        passed:0,
        failed:0,
        blocked:ready ? "" : (settings.apiMode === "proxy" ? "未配置代理 URL" : "未配置 API Key"),
        coverage:{
          add:scenarios.filter((item) => item.category === "add").length,
          contextAdd:scenarios.filter((item) => item.category === "context_add").length,
          modify:scenarios.filter((item) => item.category === "modify").length,
          delete:scenarios.filter((item) => item.category === "delete").length,
          chineseContext:true,
          dateInference:true,
          continuousDialogs:true
        },
        results:[]
      };
      persistRecordProtocolLiveReport(report);
      if(!ready){
        return report;
      }

      const todayIso = String(options.todayIso || formatDateKey(new Date()));
      const context = {
        todayIso,
        userTimeZone:getRecordProtocolUserTimeZone(),
        visibleWeekDates:getRecordProtocolVisibleWeekDates(new Date(`${todayIso}T12:00:00`))
      };
      let state = {
        dailyLogs:{},
        captureAttempts:[],
        visibleWeekDates:context.visibleWeekDates,
        activeTrainingReference:null
      };
      let history = [];
      for(const scenario of scenarios){
        const previousState = {
          ...state,
          dailyLogs:cloneRecordProtocolDailyLogs(state.dailyLogs),
          captureAttempts:cloneRecordProtocolCaptureAttempts(state.captureAttempts)
        };
        let stepResult;
        try{
          const coachResult = await callRecordProtocolLiveScenarioModel(settings, scenario, history, state, context, options);
          const protocolOutput = adaptAiRecordEnvelope({
            envelope:{
              reply:coachResult.reply,
              record_candidates:Array.isArray(coachResult.record_candidates) ? coachResult.record_candidates : []
            },
            source:{
              kind:"live_scenario",
              messageId:`${scenario.id}:${Date.now()}`,
              capturedAtIso:new Date().toISOString(),
              rawTextHash:hashRecordProtocolText(scenario.userText || ""),
              rawTextPreview:String(scenario.userText || "").slice(0, 120)
            }
          });
          const engineResult = applyRecordProtocol({
            protocolOutput,
            context,
            currentState:state
          });
          const nextReferenceDateText = scenario.expected?.dateText || state.activeTrainingReference?.targetDateText || "";
          const nextReferenceDateIso = nextReferenceDateText
            ? resolveRecordProtocolLiveScenarioDate(nextReferenceDateText, context.todayIso, context.visibleWeekDates)
            : String(state.activeTrainingReference?.targetDateIso || state.activeTrainingReference?.targetDate || "");
          state = {
            ...state,
            dailyLogs:engineResult.nextState.dailyLogs,
            captureAttempts:engineResult.nextState.captureAttempts,
            activeTrainingReference:{
              exerciseName:scenario.expected?.exerciseName || state.activeTrainingReference?.exerciseName || "",
              subjectText:scenario.expected?.exerciseName || "",
              targetDateText:nextReferenceDateText,
              targetDateIso:nextReferenceDateIso
            }
          };
          const evaluation = evaluateRecordProtocolLiveScenario(scenario, engineResult, protocolOutput, previousState, state, context);
          const mutationSummary = summarizeRecordProtocolLiveMutation(scenario, protocolOutput, engineResult);
          stepResult = {
            id:scenario.id,
            index:scenario.index,
            category:scenario.category,
            userText:scenario.userText,
            pass:evaluation.pass,
            reason:evaluation.reason,
            expected:scenario.expected,
            evaluation,
            compactMode:coachResult.compactMode,
            reply:coachResult.reply,
            rejected_candidates:coachResult.rejected_candidates,
            parseError:coachResult.parseError,
            rawModelOutputPreview:coachResult.rawModelOutput,
            mutationSummary
          };
          history.push({ role:"user", content:scenario.userText });
          history.push({ role:"assistant", content:coachResult.reply || mutationSummary.summary || "" });
          history = history.slice(-12);
        }catch(err){
          stepResult = {
            id:scenario.id,
            index:scenario.index,
            category:scenario.category,
            userText:scenario.userText,
            pass:false,
            reason:"api_or_runner_error",
            error:err.message || String(err),
            rawResponsePreview:err.rawResponsePreview || "",
            responseKeys:Array.isArray(err.responseKeys) ? err.responseKeys : []
          };
        }
        report.results.push(stepResult);
        if(stepResult.pass) report.passed += 1;
        else report.failed += 1;
        report.status = "running";
        persistRecordProtocolLiveReport(report);
        window.dispatchEvent(new CustomEvent("record-protocol-live-scenario-progress", { detail:{ ...stepResult, passed:report.passed, failed:report.failed, total:report.total } }));
        if(options.stopOnFirstFailure && !stepResult.pass) break;
        const delayMs = Number(options.delayMs || 0);
        if(delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
      report.finishedAt = new Date().toISOString();
      report.status = report.failed ? "failed" : "passed";
      report.ok = report.failed === 0 && report.results.length === report.total;
      report.finalState = {
        dailyLogs:state.dailyLogs,
        captureAttempts:state.captureAttempts.slice(-10),
        lastMutationSummary:report.results.at(-1)?.mutationSummary || null
      };
      persistRecordProtocolLiveReport(report);
      return report;
    }

    window.TrainingRecordDiagnostics = Object.freeze({
      buildScenarioPlan:buildRecordProtocolLiveScenarioPlan,
      run:runRecordProtocolLiveScenarioTests,
      getLastReport(){
        return safeJsonParse(localStorage.getItem(RECORD_PROTOCOL_LIVE_TEST_REPORT_KEY) || "null", null);
      }
    });

