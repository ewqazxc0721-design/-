    function installTestEntry(){
      if(!isSmokeTestMode()) return;

      const getVisibleSectionIds = () => Array
        .from(document.querySelectorAll(".section.active"))
        .map((section) => section.id);

      const getBaselineStatus = () => {
        const activeTab = document.querySelector(".tab.active");
        const planSection = $("plan");
        const historySection = $("history");
        const toolsSection = $("tools");
        const recordSection = $("record");

        return {
          activeTab: activeTab ? activeTab.dataset.tab || "" : "",
          visibleSectionIds: getVisibleSectionIds(),
          sections: {
            plan: {
              active: !!(planSection && planSection.classList.contains("active")),
              dayTabCount: document.querySelectorAll("#dayTabs .day-tab").length,
              planTextLength: $("planContainer") ? $("planContainer").textContent.trim().length : 0
            },
            record: {
              active: !!(recordSection && recordSection.classList.contains("active")),
              hasSummaryPreview: !!$("summaryPreview")
            },
            history: {
              active: !!(historySection && historySection.classList.contains("active")),
              hasHistoryList: !!$("historyList"),
              calendarCellCount: document.querySelectorAll("#calendarGrid .calendar-cell").length
            },
            tools: {
              active: !!(toolsSection && toolsSection.classList.contains("active")),
              hasCounter: !!$("counterValue")
            }
          }
        };
      };

      window.TrainingTrackerTestEntry = Object.freeze({
        switchToTab(name){
          switchTab(name, false);
          return getBaselineStatus();
        },
        getBaselineStatus,
        renderCriticalViews(){
          renderPlan();
          renderHistory();
          return getBaselineStatus();
        },
        readFormSnapshot(){
          return getForm();
        },
        writeFormSnapshot(data){
          setForm({
            ...defaultForm,
            ...(data || {})
          });
          updateSummary();
          return getForm();
        },
        readStoredFormSnapshot(){
          return JSON.parse(localStorage.getItem(FORM_KEY) || "{}");
        },
        readAppState(){
          appState.load();
          return appState.getState();
        },
        patchAppState(partialState, reason = "测试 patch"){
          return appState.patch(partialState || {}, { reason });
        },
        resetAppState(){
          return appState.resetLocal({ reason:"测试 reset" });
        },
        exportAppStateSnapshot(){
          appState.load();
          return appState.exportSnapshot();
        },
        importAppStateSnapshot(snapshot){
          const state = appState.importSnapshot(snapshot || {}, { source:"测试导入" });
          applyAppStateToUi(state, { reason:"测试导入" });
          return appState.exportSnapshot();
        },
        clearAppStateLocalData(){
          const state = appState.clearLocalData({ reason:"测试清空" });
          applyAppStateToUi(state, { reason:"测试清空" });
          return appState.exportSnapshot();
        },
        clearDomainPersistenceWriteLog(){
          domainPersistence.clearWriteLog();
        },
        getDomainPersistenceWriteLog(){
          return domainPersistence.getWriteLog();
        },
        getArchitectureSeamStatus(){
          return {
            planReconciliationWriter:
              typeof planReconciliationWriter.applyTrainingFact === "function" &&
              typeof planReconciliationWriter.reconcile === "function",
            characterChatCaptureOrchestrator:
              typeof characterChatCaptureOrchestrator.runSuccess === "function" &&
              typeof characterChatCaptureOrchestrator.runFailure === "function",
            domainPersistence:
              typeof domainPersistence.setJson === "function" &&
              typeof domainPersistence.getWriteLog === "function",
            testEntryPublicApi:true
          };
        },
        runPersistenceAdapterChecks(){
          const savedLogs = localStorage.getItem(DAILY_LOGS_KEY);
          const savedChecks = localStorage.getItem(PLAN_CHECKS_KEY);
          const savedChat = localStorage.getItem(CHARACTER_CHAT_HISTORY_KEY);
          const savedSession = localStorage.getItem(TRAINING_SESSION_KEY);
          domainPersistence.clearWriteLog();
          try{
            setDailyLogs({ "2026-05-12":{ date:"2026-05-12", aiCaptureRecords:[] } });
            setPlanChecks({ "d1_i0":true });
            setCharacterChatHistory([{ role:"user", content:"persistence check", at:"2026-05-12T00:00:00.000Z" }]);
            setTrainingSession({ id:"session-check", status:"active", date:"2026-05-12", planDayIndex:1 });
            const writes = domainPersistence.getWriteLog().map((entry) => entry.key);
            const storedLogs = getDailyLogs();
            const storedChecks = getPlanChecks();
            const storedChat = getCharacterChatHistory();
            const storedSession = getTrainingSession();
            return {
              writesOncePerDomain:writes.join("|") === [DAILY_LOGS_KEY, PLAN_CHECKS_KEY, CHARACTER_CHAT_HISTORY_KEY, TRAINING_SESSION_KEY].join("|"),
              domainsDoNotCross:
                storedLogs["2026-05-12"]?.date === "2026-05-12" &&
                storedChecks["d1_i0"] === true &&
                storedChat[0]?.content === "persistence check" &&
                storedSession?.id === "session-check",
              writeCount:writes.length
            };
          }finally{
            if(savedLogs == null) localStorage.removeItem(DAILY_LOGS_KEY);
            else localStorage.setItem(DAILY_LOGS_KEY, savedLogs);
            if(savedChecks == null) localStorage.removeItem(PLAN_CHECKS_KEY);
            else localStorage.setItem(PLAN_CHECKS_KEY, savedChecks);
            if(savedChat == null) localStorage.removeItem(CHARACTER_CHAT_HISTORY_KEY);
            else localStorage.setItem(CHARACTER_CHAT_HISTORY_KEY, savedChat);
            if(savedSession == null) localStorage.removeItem(TRAINING_SESSION_KEY);
            else localStorage.setItem(TRAINING_SESSION_KEY, savedSession);
            domainPersistence.clearWriteLog();
          }
        },
        countAppStatePatchNotifications(){
          let count = 0;
          const unsubscribe = appState.subscribe(() => { count += 1; });
          appState.patch({ form:{ ...appState.getState().form, notes:"AppState subscribe check" } }, { reason:"测试订阅" });
          unsubscribe();
          return count;
        },
        runTrainingPlanModuleChecks(){
          const baseState = {
            planTemplate:{
              days:[
                { day:"周一", weekday:"一", focus:"下肢", items:["深蹲 2组", "俯卧撑 3组"], protein:"训练后" },
                { day:"周二", weekday:"二", focus:"休息", items:["拉伸 1组"], protein:"睡前" }
              ]
            },
            tempDailyPlanOverrides:{},
            planChecks:{ "d0_i0":true },
            planCheckMeta:{ "d0_i0":{ source:"seed" } },
            dailyLogs:{},
            activePlanDay:0
          };
          const before = JSON.stringify(baseState);
          const view = trainingPlan.deriveView(baseState, { activeDay:99 });
          const toggled = trainingPlan.applyAction(baseState, {
            type:"togglePlanCheck",
            key:"d0_i1",
            source:"manual",
            now:"2026-01-01T00:00:00.000Z"
          });
          const untoggled = trainingPlan.applyAction(toggled.state, {
            type:"togglePlanCheck",
            key:"d0_i1",
            now:"2026-01-01T00:01:00.000Z"
          });
          const completed = trainingPlan.applyAction(baseState, {
            type:"completeDay",
            dayIndex:1,
            now:"2026-01-01T00:02:00.000Z"
          });
          const adjusted = trainingPlan.applyAction({
            ...completed.state,
            planChecks:{ ...completed.state.planChecks, "d0_i0":true, "d0_i1":true }
          }, {
            type:"applyTemporaryAdjustment",
            dayIndex:0,
            adjustedItems:["保加利亚分腿蹲 2组", "臀桥 2组"],
            focus:"临时下肢",
            protein:"训练后半小时",
            message:"膝盖不适，降低冲击",
            now:"2026-01-01T00:03:00.000Z"
          });
          const adjustedView = trainingPlan.deriveView(adjusted.state, { activeDay:0 });
          const cleared = trainingPlan.applyAction(adjusted.state, {
            type:"clearTemporaryAdjustment",
            dayIndex:0,
            now:"2026-01-01T00:04:00.000Z"
          });
          const recorded = trainingPlan.applyAction(completed.state, {
            type:"recordDaySnapshot",
            dayIndex:1,
            date:"2026-01-06",
            now:"2026-01-01T00:05:00.000Z"
          });
          const summary = trainingPlan.buildSummary(baseState.planChecks, baseState.planTemplate.days);

          return {
            activeDayClamped:view.activeDay === 1,
            percentFromChecks:view.percent === "33.3%",
            summaryIncludesCompleted:summary.includes("周一：完成 1/2 项") && summary.includes("本周训练完成百分比：33.3%"),
            toggleAddsMeta:toggled.state.planChecks["d0_i1"] === true && toggled.state.planCheckMeta["d0_i1"].source === "manual",
            secondToggleRemovesMeta:untoggled.state.planChecks["d0_i1"] !== true && !untoggled.state.planCheckMeta["d0_i1"],
            completeDayOnlyTargetsDay:completed.state.planChecks["d1_i0"] === true && completed.state.planChecks["d0_i0"] === true,
            temporaryAdjustReplacesItems:adjustedView.days[0].isTemporary === true && adjustedView.days[0].items[0].text.includes("保加利亚"),
            temporaryAdjustClearsDayChecks:!adjusted.state.planChecks["d0_i0"] && !adjusted.state.planChecks["d0_i1"],
            clearTemporaryRestoresBase:!cleared.state.tempDailyPlanOverrides["0"] && !cleared.state.planChecks["d0_i0"],
            recordDaySnapshotWritesDailyLog:recorded.state.dailyLogs["2026-01-06"].completedItems.length === 1 && recorded.state.dailyLogs["2026-01-06"].allItems[0] === "拉伸 1组",
            pureInputNotMutated:JSON.stringify(baseState) === before
          };
        },
        runTrainingCaptureModuleChecks(){
          const seedState = {
            planTemplate:{
              days:[
                { day:"周一", weekday:"一", focus:"下肢", items:["深蹲 2组", "俯卧撑 3组"], protein:"训练后" }
              ]
            },
            tempDailyPlanOverrides:{},
            planChecks:{},
            planCheckMeta:{},
            dailyLogs:{},
            activePlanDay:0
          };
          const before = JSON.stringify(seedState);
          const pending = trainingCapture.applyCandidate(seedState, {
            candidateType:"plan_progress",
            needsConfirmation:true,
            reason:"需要确认动作"
          }, { date:"2026-01-05", now:"2026-01-05T08:00:00.000Z" });
          const firstProgress = trainingCapture.applyCandidate(seedState, {
            candidateType:"plan_progress",
            currentValue:{ exercise:"深蹲", sets:2, text:"深蹲 2 组" },
            rawText:"深蹲 2 组",
            recordId:"cap-plan-1"
          }, { date:"2026-01-05", now:"2026-01-05T08:01:00.000Z", source:"training_capture" });
          const duplicate = trainingCapture.applyCandidate(firstProgress.state, {
            candidateType:"plan_progress",
            currentValue:{ exercise:"深蹲", sets:2, text:"深蹲 2 组" },
            rawText:"深蹲 2 组",
            recordId:"cap-plan-duplicate"
          }, { date:"2026-01-05", now:"2026-01-05T08:02:00.000Z", source:"training_capture" });
          const extra = trainingCapture.applyCandidate(firstProgress.state, {
            candidateType:"extra_training",
            currentValue:{ exercise:"跳绳", duration:10, durationUnit:"分钟", text:"跳绳 10 分钟" },
            rawText:"跳绳 10 分钟",
            recordId:"cap-extra-1"
          }, { date:"2026-01-05", now:"2026-01-05T08:03:00.000Z" });
          const feedback = trainingCapture.applyCandidate(extra.state, {
            candidateType:"feedback",
            feedbackType:"safety",
            text:"膝盖有点痛",
            currentValue:{ exercise:"深蹲", text:"膝盖有点痛" },
            rawText:"深蹲时膝盖有点痛",
            recordId:"cap-feedback-1"
          }, { date:"2026-01-05", now:"2026-01-05T08:04:00.000Z" });
          const body = trainingCapture.applyCandidate(feedback.state, {
            candidateType:"body_state",
            bodyState:{ weight:72.5, sleep:"7小时", fatigueScore:3 },
            currentValue:{ weight:72.5, sleep:"7小时", fatigueScore:3 },
            rawText:"体重 72.5 睡眠 7 小时 疲劳 3",
            recordId:"cap-body-1"
          }, { date:"2026-01-05", now:"2026-01-05T08:05:00.000Z" });
          const note = trainingCapture.applyCandidate(body.state, {
            candidateType:"note",
            note:"今天训练状态不错",
            rawText:"今天训练状态不错",
            recordId:"cap-note-1"
          }, { date:"2026-01-05", now:"2026-01-05T08:06:00.000Z" });
          const factsBeforeUndo = trainingCapture.collectDailyFacts(note.state, "2026-01-05");
          const undoPlan = trainingCapture.undo(note.state, "cap-plan-1", { now:"2026-01-05T08:07:00.000Z" });
          const undoExtra = trainingCapture.undo(note.state, "cap-extra-1", { now:"2026-01-05T08:08:00.000Z" });
          const undoBody = trainingCapture.undo(note.state, "cap-body-1", { now:"2026-01-05T08:09:00.000Z" });
          const factsAfterExtraUndo = trainingCapture.collectDailyFacts(undoExtra.state, "2026-01-05");
          const summarized = trainingCapture.summarizeRecord(firstProgress.record);

          return {
            pendingDoesNotWrite:pending.status === "pending_confirmation" && Object.keys(pending.state.dailyLogs).length === 0,
            planProgressCompletesCheck:firstProgress.status === "plan_progress" && firstProgress.state.planChecks["d0_i0"] === true,
            planProgressWritesRecord:firstProgress.state.dailyLogs["2026-01-05"].aiCaptureRecords[0].id === "cap-plan-1",
            duplicateRejected:duplicate.status === "duplicate" && duplicate.state.dailyLogs["2026-01-05"].aiCaptureRecords.length === 1,
            extraTrainingCaptured:extra.status === "extra_training" && extra.state.dailyLogs["2026-01-05"].extraTrainingEvents[0].snapshotDisplayName === "跳绳",
            safetyFeedbackCaptured:feedback.state.dailyLogs["2026-01-05"].feedbackEvents[0].feedbackType === "safety",
            bodyStateCaptured:body.state.dailyLogs["2026-01-05"].bodyState.weight === "72.5" && body.state.dailyLogs["2026-01-05"].bodyState.sleep === "7小时",
            noteCaptured:note.state.dailyLogs["2026-01-05"].note.includes("今天训练状态不错"),
            dailyFactsCollectProgress:factsBeforeUndo.planProgress[0].displayName.includes("深蹲") && factsBeforeUndo.extraTraining[0].displayName === "跳绳",
            dailyFactsFeedbackSeparated:factsBeforeUndo.safetyFeedback.length === 1 && factsBeforeUndo.technicalFeedback.length === 0,
            undoPlanRevertsCheck:undoPlan.status === "undone" && !undoPlan.state.planChecks["d0_i0"] && undoPlan.state.dailyLogs["2026-01-05"].aiCaptureRecords.find((record) => record.id === "cap-plan-1").revoked,
            undoExtraRevokesEvent:undoExtra.state.dailyLogs["2026-01-05"].extraTrainingEvents[0].revoked === true && factsAfterExtraUndo.extraTraining.length === 0,
            undoBodyRestoresPreviousState:!undoBody.state.dailyLogs["2026-01-05"].bodyState.weight && !undoBody.state.dailyLogs["2026-01-05"].bodyState.sleep,
            summarizeRecordMatchesExistingLanguage:summarized.includes("深蹲") && summarized.includes("2组"),
            pureInputNotMutated:JSON.stringify(seedState) === before
          };
        },
        async runRecordProtocolAiCoachModuleChecks(){
          const protocol = getDefaultRecordProtocol();
          const prompt = recordProtocol.buildPrompt(protocol, { trainingMode:"module_test" });
          const validEnvelopeText = JSON.stringify({
            reply:"收到，先按深蹲记一组。",
            record_candidates:[{
              candidateType:"plan_progress",
              intent:"new_fact",
              rawText:"深蹲 1 组",
              targetDate:"today",
              exerciseRef:{ type:"mentioned", displayName:"深蹲" },
              amount:1,
              unit:"set",
              needsConfirmation:false,
              confidence:0.92
            }]
          });
          const parsed = recordProtocol.parseModelResponse(validEnvelopeText, { protocol });
          const fenced = recordProtocol.parseModelResponse("```json\n" + validEnvelopeText + "\n```", { protocol });
          const invalidJson = recordProtocol.parseModelResponse("```json\n{ broken json\n```", { protocol });
          const missingType = recordProtocol.parseModelResponse(JSON.stringify({
            reply:"这条格式不完整，不自动记录。",
            record_candidates:[{ rawText:"深蹲一组", exerciseRef:{ type:"mentioned", displayName:"深蹲" } }]
          }), { protocol });
          const confirmationCandidate = recordProtocol.validateCandidate({
            candidateType:"plan_progress",
            rawText:"又一组",
            exerciseRef:{ type:"activeTrainingReference" },
            amount:1,
            unit:"set",
            needsConfirmation:true,
            reason:"需要确认上一项"
          }, { protocol });
          const unsupportedCandidate = recordProtocol.validateCandidate({
            candidateType:"unknown_type",
            rawText:"不支持"
          }, { protocol });
          const planOverviewCandidate = sanitizeRecordCandidate({
            candidateType:"plan_progress",
            intent:"new_fact",
            rawText:"全身补强 + 肩中束泵感 + 核心",
            targetDate:"today",
            exerciseRef:{ type:"mentioned", displayName:"全身补强 + 肩中束泵感 + 核心" },
            confidence:0.72
          }, protocol);
          const correctionCandidate = sanitizeRecordCandidate({
            candidateType:"correction",
            intent:"absolute_progress_correction",
            rawText:"昨天的平板支撑每次都是60s，一共3组",
            targetDate:"yesterday",
            exerciseRef:{ type:"mentioned", displayName:"平板支撑" },
            sets:3,
            duration:60,
            durationUnit:"second",
            confidence:0.93
          }, protocol);
          const fullCompletionCandidate = sanitizeRecordCandidate({
            candidateType:"plan_progress",
            intent:"full_completion",
            rawText:"俯卧撑这个项目做完了",
            targetDate:"today",
            exerciseRef:{ type:"mentioned", displayName:"俯卧撑" },
            confidence:0.92
          }, protocol);
          const storageKeysForCorrectionCheck = [
            PLAN_TEMPLATE_KEY,
            TEMP_DAILY_PLAN_OVERRIDES_KEY,
            DAILY_LOGS_KEY,
            PLAN_CHECKS_KEY,
            PLAN_CHECK_META_KEY,
            ACTIVE_PLAN_DAY_KEY
          ];
          const savedStorageForCorrectionCheck = Object.fromEntries(storageKeysForCorrectionCheck.map((key) => [key, localStorage.getItem(key)]));
          let misclassifiedCorrectionWritesCapture = false;
          try{
            setPlanTemplate({
              version:1,
              meta:{ weekLabel:"2026-05-11 至 2026-05-17", weekStart:"2026-05-11", weekEnd:"2026-05-17", goal:"诊断" },
              days:[
                { day:"周一", weekday:1, focus:"", items:["休息"], protein:"" },
                { day:"周二", weekday:2, focus:"", items:["休息"], protein:"" },
                { day:"周三", weekday:3, focus:"", items:["休息"], protein:"" },
                { day:"周四", weekday:4, focus:"", items:["休息"], protein:"" },
                { day:"周五", weekday:5, focus:"", items:["休息"], protein:"" },
                { day:"周六", weekday:6, focus:"核心", items:["平板支撑 3组 × 30秒"], protein:"" },
                { day:"周日", weekday:7, focus:"", items:["休息"], protein:"" }
              ]
            }, true);
            localStorage.removeItem(DAILY_LOGS_KEY);
            const misclassifiedCorrection = sanitizeRecordCandidate({
              candidateType:"plan_progress",
              intent:"new_fact",
              rawText:"周六的平板支撑时间从30s改到60s",
              targetDate:"周六",
              exerciseRef:{ type:"mentioned", displayName:"平板支撑" },
              amount:60,
              unit:"rep",
              confidence:0.86
            }, protocol);
            const misclassifiedProcess = processRecordCandidates([misclassifiedCorrection], {
              userText:"周六的平板支撑时间从30s改到60s",
              now:new Date("2026-05-17T12:00:00+08:00")
            });
            const correctionLog = getDailyLogs()["2026-05-16"];
            const correctionRecord = correctionLog?.aiCaptureRecords?.[0];
            misclassifiedCorrectionWritesCapture = !!(
              misclassifiedCorrection?.candidateType === "correction" &&
              Number(misclassifiedCorrection.duration) === 60 &&
              misclassifiedCorrection.durationUnit === "秒" &&
              misclassifiedProcess.writes[0]?.status === "correction" &&
              correctionRecord?.currentValue?.duration === 60 &&
              correctionRecord.currentValue.durationUnit === "秒" &&
              summarizeTrainingCaptureRecord(correctionRecord).includes("60秒") &&
              !summarizeTrainingCaptureRecord(correctionRecord).includes("60次")
            );
          }finally{
            storageKeysForCorrectionCheck.forEach((key) => {
              if(savedStorageForCorrectionCheck[key] == null) localStorage.removeItem(key);
              else localStorage.setItem(key, savedStorageForCorrectionCheck[key]);
            });
          }

          const fakeCard = {
            id:"coach-card",
            name:"陪练角色",
            description:"直接、温暖、像现场教练",
            personality:"",
            scenario:"",
            first_mes:"开始训练吧",
            mes_example:"",
            avatar:""
          };
          const trainingContext = {
            today:{ day:"周一", focus:"下肢" },
            activeTrainingSession:null
          };
          const baseState = {
            planTemplate:{
              days:[
                { day:"周一", weekday:"一", focus:"下肢", items:["深蹲 1组", "俯卧撑 1组"], protein:"训练后" }
              ]
            },
            tempDailyPlanOverrides:{},
            planChecks:{},
            planCheckMeta:{},
            dailyLogs:{},
            activePlanDay:0
          };
          const settings = { apiMode:"direct", model:"fake", temperature:0.1, maxTokens:300 };

          const makeCoach = (aiAdapter) => createAiCoach({
            recordProtocol,
            aiAdapter,
            buildSystemPrompt:(card, context, activeProtocol) => [
              characterCardPromptBlock(card),
              buildRecordProtocolPrompt(activeProtocol, { trainingMode: context ? "training_related_chat" : "ordinary_chat" }),
              buildCharacterTrainingContextPrompt(context)
            ].filter(Boolean).join("\n"),
            normalizeModelOutput:normalizeCharacterModelOutputText,
            now:() => new Date("2026-01-05T09:00:00.000Z")
          });

          const ordinary = await makeCoach({
            async send(){ return { message:"普通角色回复，不包含训练候选。" }; }
          }).sendMessage({
            card:fakeCard,
            trainingContext:null,
            protocol:null,
            message:"聊聊天",
            history:[],
            settings
          });

          const valid = await makeCoach({
            async send(){ return validEnvelopeText; }
          }).sendMessage({
            card:fakeCard,
            trainingContext,
            protocol,
            message:"深蹲 1 组",
            history:[{ role:"assistant", content:"准备开始" }],
            settings
          });

          const captured = valid.record_candidates.length
            ? trainingCapture.applyCandidate(baseState, valid.record_candidates[0], {
                date:"2026-01-05",
                now:"2026-01-05T09:01:00.000Z",
                source:"record_protocol"
              })
            : { status:"missing_candidate", state:baseState };
          const protocolCorrectionPromptCovered = prompt.includes("计划进度摘要") && prompt.includes("absolute_progress_correction") && prompt.includes("每一组都是");
          const fullCompletionRecognized = fullCompletionCandidate && isRecordCandidateFullCompletion(fullCompletionCandidate);

          const needsConfirm = await makeCoach({
            async send(){
              return JSON.stringify({
                reply:"你是指上一项继续一组吗？",
                record_candidates:[{
                  candidateType:"plan_progress",
                  rawText:"又一组",
                  targetDate:"today",
                  exerciseRef:{ type:"activeTrainingReference" },
                  amount:1,
                  unit:"set",
                  needsConfirmation:true,
                  reason:"需要确认上一项",
                  confidence:0.8
                }]
              });
            }
          }).sendMessage({
            card:fakeCard,
            trainingContext,
            protocol,
            message:"又一组",
            history:[],
            settings
          });
          const pendingCapture = needsConfirm.record_candidates.length
            ? trainingCapture.applyCandidate(baseState, needsConfirm.record_candidates[0], {
                date:"2026-01-05",
                now:"2026-01-05T09:02:00.000Z"
              })
            : { status:"missing_candidate", state:baseState };

          const invalidCandidate = await makeCoach({
            async send(){
              return JSON.stringify({
                reply:"格式不完整，这条先不自动记录。",
                record_candidates:[{ rawText:"缺少 candidateType", amount:1 }]
              });
            }
          }).sendMessage({
            card:fakeCard,
            trainingContext,
            protocol,
            message:"缺少类型",
            history:[],
            settings
          });

          const invalidEnvelope = await makeCoach({
            async send(){ return "{ not json"; }
          }).sendMessage({
            card:fakeCard,
            trainingContext,
            protocol,
            message:"坏 JSON",
            history:[],
            settings
          });

          let failureCaught = false;
          try{
            await makeCoach({
              async send(){ throw new Error("fake adapter failure"); }
            }).sendMessage({
              card:fakeCard,
              trainingContext,
              protocol,
              message:"调用失败",
              history:[],
              settings
            });
          }catch(err){
            failureCaught = /fake adapter failure/.test(err.message || "");
          }

          const setKeywordSamples = [
            "我完成了一组俯卧撑",
            "我做了一组俯卧撑",
            "我做完一组俯卧撑",
            "刚刚做完了1组俯卧撑",
            "俯卧撑一组",
            "又来一组俯卧撑",
            "补了一组俯卧撑",
            "打卡一组俯卧撑"
          ];
          const setKeywordIntents = setKeywordSamples.map((sample) => extractLocalTrainingCaptureIntent(sample, { skipPendingMerge:true, now:new Date("2026-01-05T09:10:00.000Z") }));
          const futureQuestionIntent = extractLocalTrainingCaptureIntent("俯卧撑做一组可以吗？", { skipPendingMerge:true, now:new Date("2026-01-05T09:11:00.000Z") });

          return {
            defaultProtocolIncludesPushupSetExample:protocol.version === "1.0.2" && prompt.includes("完成了一组") && prompt.includes("不要因为没有次数 reps 就漏记组数"),
            defaultProtocolBlocksPlanOverview:planOverviewCandidate === null && protocolCorrectionPromptCovered,
            defaultProtocolKeepsCorrectionCandidate:correctionCandidate && correctionCandidate.candidateType === "correction" && Number(correctionCandidate.sets) === 3 && Number(correctionCandidate.duration) === 60,
            misclassifiedDurationCorrectionWritesCapture:misclassifiedCorrectionWritesCapture,
            defaultProtocolRecognizesFullCompletion:fullCompletionRecognized === true,
            setKeywordSamplesAllRecognized:setKeywordIntents.every((intent) => intent.action === "write" && intent.currentValue.exercise === "俯卧撑" && Number(intent.currentValue.sets || 0) === 1),
            consultationQuestionDoesNotAutoWrite:futureQuestionIntent.action !== "write",
            promptIncludesProtocol:prompt.includes("记录协议输出格式") && prompt.includes("record_candidates") && prompt.includes("plan_progress"),
            validParseKeepsCandidate:parsed.ok === true && parsed.record_candidates.length === 1 && parsed.record_candidates[0].candidateType === "plan_progress",
            fencedParseWorks:fenced.ok === true && fenced.record_candidates.length === 1,
            invalidJsonRejected:invalidJson.ok === false && invalidJson.record_candidates.length === 0 && !!invalidJson.parseError,
            missingTypeRejected:missingType.ok === true && missingType.record_candidates.length === 0 && missingType.rejected_candidates.length === 1,
            confirmationRulePreserved:confirmationCandidate.ok === true && recordProtocol.needsConfirmation(confirmationCandidate.candidate) === true,
            unsupportedRejected:unsupportedCandidate.ok === false,
            ordinaryChatNoCandidates:ordinary.ok === true && ordinary.reply.includes("普通角色回复") && ordinary.record_candidates.length === 0,
            validCandidateFlowsToTrainingCapture:valid.ok === true && captured.status === "plan_progress" && captured.state.planChecks["d0_i0"] === true,
            confirmationFlowsToPendingCapture:needsConfirm.ok === true && pendingCapture.status === "pending_confirmation" && Object.keys(pendingCapture.state.dailyLogs).length === 0,
            invalidCandidateDoesNotWrite:invalidCandidate.ok === true && invalidCandidate.record_candidates.length === 0 && invalidCandidate.rejected_candidates.length === 1,
            invalidEnvelopeDoesNotWrite:invalidEnvelope.ok === false && invalidEnvelope.record_candidates.length === 0,
            aiFailureSurfacesError:failureCaught === true,
            aiCoachBuildsPromptInModule:valid.messages[0].content.includes("记录协议输出格式") && valid.messages[0].content.includes("当前启用角色卡")
          };
        },
        runLiquidDockModuleChecks(){
          const mainItems = [
            { left:20, width:80 },
            { left:100, width:80 },
            { left:180, width:80 },
            { left:260, width:80 }
          ];
          const mainMetrics = liquidDock.computeIndicatorMetrics(mainItems, 1, {
            containerWidth:360,
            contentWidth:360,
            scale:1.13,
            edgeGap:8,
            visibleLeft:8,
            visibleRight:352,
            fixedIndicatorWidth:true
          });
          const mainSnap = liquidDock.computeSnapTarget(mainMetrics, { left:188 }, { mode:"left" });

          const dayItems = [
            { left:8, width:92, center:54 },
            { left:108, width:92, center:154 },
            { left:208, width:92, center:254 }
          ];
          const dayMetrics = liquidDock.computeIndicatorMetrics(dayItems, 0, {
            contentWidth:320,
            scale:1.18,
            edgeGap:8,
            minIndicatorWidth:68,
            visibleLeft:8,
            visibleRight:312,
            snapBy:"itemCenter"
          });
          const daySnap = liquidDock.computeSnapTarget(dayMetrics, {
            left:180,
            width:dayMetrics.snapWidths[1],
            center:240
          }, { mode:"center" });

          const fakeIndicator = {
            style:{ transform:"translateX(42px) scaleX(1.12)" }
          };

          const mainDomMetrics = getTabMetrics();
          const dayDomMetrics = getDayDockMetrics();

          return {
            mainIndicatorMetrics:mainMetrics.__liquidDockModule === true && Math.round(mainMetrics.width) === 90 && Math.round(mainMetrics.activeLeft) === 95,
            mainSnapChoosesNearest:mainSnap && mainSnap.index === 2,
            dayIndicatorMetrics:dayMetrics.__liquidDockModule === true && dayMetrics.snapCenters[2] === 254 && dayMetrics.width >= 68,
            daySnapUsesCenters:daySnap && daySnap.index === 2,
            transformParserSupportsScale:liquidDock.readTranslateX(fakeIndicator) === 42,
            adapterInterfacePresent:typeof createLiquidDock === "function" && typeof liquidDock.computeIndicatorMetrics === "function" && typeof createLiquidDock({ enableClick:false }).attach === "function",
            mainDockUsesModule:!!(mainDomMetrics && mainDomMetrics.__liquidDockModule === true),
            dayDockUsesModule:!!(dayDomMetrics && dayDomMetrics.__liquidDockModule === true)
          };
        },

        async runCloudSyncFakeAdapterChecks(){
          const originalSnapshot = appState.exportSnapshot();
          let remoteRecord = null;
          let failPush = false;
          let tick = 0;
          const stamps = [
            "2026-01-02T00:00:00.000Z",
            "2026-01-03T00:00:00.000Z",
            "2026-01-04T00:00:00.000Z"
          ];
          const fakeCloudAdapter = {
            async pullSnapshot(){
              return remoteRecord;
            },
            async pushSnapshot({ snapshot, updatedAt } = {}){
              if(failPush) throw new Error("fake network failure");
              remoteRecord = {
                snapshot,
                updated_at: updatedAt
              };
              return { ok:true, updatedAt };
            },
            toAppSnapshot(record){
              return record && record.snapshot;
            }
          };
          const fakeCloudSync = createCloudSync({
            appState,
            cloudAdapter: fakeCloudAdapter,
            now: () => new Date(stamps[Math.min(tick++, stamps.length - 1)])
          });

          const results = {
            pushSuccess: false,
            pullSuccess: false,
            invalidSnapshotRejected: false,
            localStatePreservedOnFailure: false
          };

          try{
            appState.importSnapshot({
              ...originalSnapshot,
              form: { ...originalSnapshot.form, weekLabel:"CloudSync local week" },
              history: [{ id:"cloud-sync-local", weekLabel:"CloudSync local history" }],
              updatedAt:"2026-01-01T00:00:00.000Z"
            }, { source:"测试 CloudSync 初始状态" });

            const pushResult = await fakeCloudSync.pushSnapshot({
              userId:"fake-user",
              reason:"测试 push success",
              skipVersionCheck:true
            });
            results.pushSuccess = !!(
              pushResult.ok &&
              remoteRecord &&
              remoteRecord.snapshot &&
              remoteRecord.snapshot.form.weekLabel === "CloudSync local week" &&
              remoteRecord.snapshot.history[0].id === "cloud-sync-local"
            );

            remoteRecord = {
              snapshot: {
                ...pushResult.snapshot,
                form: { ...pushResult.snapshot.form, weekLabel:"CloudSync remote week" },
                history: [{ id:"cloud-sync-remote", weekLabel:"CloudSync remote history" }],
                updatedAt:"2026-01-03T00:00:00.000Z"
              },
              updated_at:"2026-01-03T00:00:00.000Z"
            };
            const pullResult = await fakeCloudSync.pullSnapshot({
              userId:"fake-user",
              reason:"测试 pull success"
            });
            const restored = fakeCloudSync.restoreSnapshot(pullResult.snapshot, {
              source:"测试云端恢复",
              reason:"测试云端恢复"
            });
            results.pullSuccess = !!(
              pullResult.ok &&
              restored.form.weekLabel === "CloudSync remote week" &&
              restored.history[0].id === "cloud-sync-remote"
            );

            const beforeInvalid = JSON.stringify(appState.exportSnapshot());
            remoteRecord = { snapshot:null, updated_at:"2026-01-04T00:00:00.000Z" };
            try{
              await fakeCloudSync.pullSnapshot({ userId:"fake-user", reason:"测试 invalid snapshot" });
            }catch(err){
              results.invalidSnapshotRejected = JSON.stringify(appState.exportSnapshot()) === beforeInvalid;
            }

            const beforeFailure = JSON.stringify(appState.exportSnapshot());
            remoteRecord = null;
            failPush = true;
            try{
              await fakeCloudSync.pushSnapshot({
                userId:"fake-user",
                reason:"测试 network failure",
                skipVersionCheck:true
              });
            }catch(err){
              results.localStatePreservedOnFailure = JSON.stringify(appState.exportSnapshot()) === beforeFailure;
            }
          }finally{
            appState.importSnapshot(originalSnapshot, { source:"测试 CloudSync 恢复原状态" });
            applyAppStateToUi(appState.getState(), { reason:"测试 CloudSync 恢复原状态" });
          }

          return results;
        },
        storageKeys: Object.freeze({
          form: FORM_KEY,
          history: HISTORY_KEY,
          dailyLogs: DAILY_LOGS_KEY,
          planChecks: PLAN_CHECKS_KEY,
          aiSettings: AI_SETTINGS_KEY,
          characterCards: CHARACTER_CARDS_KEY,
          activeCharacterCardId: ACTIVE_CHARACTER_CARD_ID_KEY,
          recordProtocols: RECORD_PROTOCOLS_KEY,
          localStateMeta: LOCAL_STATE_META_KEY
        })
      });

      window.dispatchEvent(new CustomEvent("training-tracker:test-entry-ready"));
    }

    installTestEntry();
