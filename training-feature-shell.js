// These sections are mounted once, after the local plan is visible.
document.querySelector(".wrap").insertAdjacentHTML("beforeend", String.raw`
    <section id="record" class="section">
      <div class="card">
        <h2>本周反馈填写</h2>

        <div class="softbox">
          <b>用一句话填写</b>
          <div class="help" style="margin-top:4px;">把本周体重、睡眠、引体、饮食和状态直接写成一句话，AI 会先分析上下文，再填入对应字段。</div>
          <textarea id="aiNaturalLogInput" placeholder="例如：这周体重55.1、54.6、55.9，平均睡眠7小时，引体最高6个，总量19，饮食一般，周五周六没器材。" style="margin-top:10px;"></textarea>
          <button class="btn-outline full" id="aiParseLogBtn" type="button">AI 解析并填入</button>
          <div class="help" id="aiNaturalLogStatus"></div>
        </div>

        <label class="label">周次</label>
        <input id="weekLabel" placeholder="例如：4月第1周 / 2026-04-01 至 2026-04-07" />

        <label class="label">7天空腹体重（kg）</label>
        <div class="grid7">
          <input id="weight1" placeholder="周一" inputmode="decimal" />
          <input id="weight2" placeholder="周二" inputmode="decimal" />
          <input id="weight3" placeholder="周三" inputmode="decimal" />
          <input id="weight4" placeholder="周四" inputmode="decimal" />
          <input id="weight5" placeholder="周五" inputmode="decimal" />
          <input id="weight6" placeholder="周六" inputmode="decimal" />
          <input id="weight7" placeholder="周日" inputmode="decimal" />
        </div>

        <div class="softbox">自动计算周平均体重：<b id="autoAvg">未填写</b></div>

        <div class="grid2">
          <div>
            <label class="label">平均睡眠</label>
            <input id="avgSleep" placeholder="例如：7小时40分" />
          </div>
          <div>
            <label class="label">最晚入睡</label>
            <input id="latestSleep" placeholder="例如：1:20" />
          </div>
        </div>

        <div class="sleep-csv-import-card">
          <div>
            <div class="sleep-csv-import-title">导入睡眠 CSV</div>
            <div class="sleep-csv-import-desc">支持 AutoSleep 导出的 CSV；自动读取本周实际睡眠时长和最晚就寝时间，不调用 AI。</div>
          </div>
          <button class="mini-btn" id="autoSleepCsvImportBtn" type="button">导入 CSV</button>
          <input type="file" id="autoSleepCsvFile" accept=".csv,text/csv" style="display:none" />
          <div class="help" id="autoSleepCsvStatus"></div>
        </div>

        <div class="grid2">
          <div>
            <label class="label">训练完成天数</label>
            <input id="trainingDays" placeholder="例如：5" />
          </div>
          <div>
            <label class="label">俯卧撑最高一组</label>
            <input id="pushupBest" placeholder="例如：30个" />
          </div>
        </div>

        <div class="grid2">
          <div>
            <label class="label">引体最高一组</label>
            <input id="pullupBest" placeholder="例如：8个" />
          </div>
          <div>
            <label class="label">本周引体总量</label>
            <input id="pullupTotal" placeholder="例如：26个" />
          </div>
        </div>

        <label class="label">饮食执行情况</label>
        <textarea id="diet" placeholder="例如：三顿基本吃满，晚饭有两天吃得偏少"></textarea>

        <label class="label">本周状态</label>
        <textarea id="status" placeholder="例如：周四有点累，周五恢复正常"></textarea>

        <label class="label">备注</label>
        <textarea id="notes" placeholder="例如：胸部酸胀明显，背部发力感一般"></textarea>

        <div class="softbox" id="aiWeeklySummaryDraftCard">
          <b>AI 周总结草稿</b>
          <div class="help" style="margin-top:4px;">基于训练日历里的每日完成项目、自动捕捉记录、体重、睡眠和备注生成，不会覆盖上面的手写内容。</div>
          <div id="aiWeeklySummaryDraftMeta" class="help" style="margin-top:8px;">等待训练日历数据。</div>
          <div id="aiWeeklySummaryDraftContent" style="margin-top:8px;white-space:pre-wrap;">还没有生成草稿。</div>
          <div class="btns" style="margin-top:10px;">
            <button class="btn-outline" id="refreshAiWeeklyDraftBtn" type="button">刷新草稿</button>
            <button class="btn-outline" id="copyAiWeeklyDraftBtn" type="button">复制草稿</button>
          </div>
        </div>

        <div class="btns">
          <button class="btn" id="saveBtn">保存本周（含打卡）</button>
          <button class="btn-outline" id="copyBtn">复制给教练</button>
        </div>

        <button class="btn-outline full" id="aiWeeklyBtn" type="button">生成 AI 教练反馈</button>
        <button class="btn-outline full" id="aiNextPlanBtn" type="button">根据本周情况生成下周计划</button>
        <button class="btn-outline full" id="restoreDraftBackupBtn" type="button" style="display:none;">恢复上次被覆盖前的草稿</button>
        <button class="btn-outline full" id="clearBtn">清空当前填写</button>
        <div class="help">当前内容会自动保存在本机浏览器。换手机、清浏览器数据，记录可能会丢。</div>
      </div>

      <pre id="summaryPreview" style="display:none"></pre>

      <div class="card" id="aiWeeklyFeedbackCard" style="display:none;">
        <h2>AI 教练反馈</h2>
        <div id="aiWeeklyFeedbackContent" class="softbox">还没有生成反馈。</div>
        <div class="btns">
          <button class="btn-outline" id="copyAiWeeklyBtn" type="button">复制 AI 反馈</button>
          <button class="btn-outline" id="saveAiWeeklyBtn" type="button">保存到历史记录</button>
        </div>
      </div>

      <div class="card" id="aiNextPlanCard" style="display:none;">
        <h2>AI 下周计划预览</h2>
        <div id="aiNextPlanContent" class="softbox">还没有生成计划。</div>
        <div class="btns">
          <button class="btn" id="adoptAiPlanBtn" type="button">采用 AI 计划</button>
          <button class="btn-outline" id="copyAiPlanBtn" type="button">复制计划</button>
        </div>
        <button class="btn-outline full" id="regenerateAiPlanBtn" type="button">重新生成</button>
        <button class="btn-danger full" id="cancelAiPlanBtn" type="button">取消预览</button>
      </div>
    </section>

    <section id="history" class="section">
      <div class="card">
        <h2>AI 趋势观察</h2>
        <div class="softbox">提取训练日历和已保存周记录中的近三个月数据，结合饮食备注、体重、睡眠和训练完成记录生成趋势分析。</div>
        <button class="btn-outline full" id="aiTrendBtn" type="button">分析最近记录</button>
        <div id="aiTrendResult" class="softbox" style="display:none;"></div>
      </div>

      <div class="card">
        <h2>训练日历</h2>
        <div class="softbox">按月查看每天训练了什么。点击某一天可以查看完成动作、填写体重 / 睡眠 / 备注，并保存在本地与云端同步。</div>
        <div class="calendar-toolbar">
          <button class="btn-outline" id="calendarPrevBtn">上月</button>
          <div class="badge" id="calendarMonthLabel">-</div>
          <button class="btn-outline" id="calendarNextBtn">下月</button>
        </div>
        <div class="calendar-weekdays">
          <div class="calendar-weekday">一</div>
          <div class="calendar-weekday">二</div>
          <div class="calendar-weekday">三</div>
          <div class="calendar-weekday">四</div>
          <div class="calendar-weekday">五</div>
          <div class="calendar-weekday">六</div>
          <div class="calendar-weekday">日</div>
        </div>
        <div id="calendarGrid" class="calendar-grid"></div>
        <div id="calendarDetail" class="calendar-detail-card">点击某一天查看训练详情。</div>
      </div>

      <div class="card">
        <h2>已保存周记录</h2>
        <div id="historyList" class="muted">还没有保存记录。先去“记录”页填完并保存。</div>
      </div>
    </section>

    <section id="tools" class="section">
      <div class="card">
        <h2>计数器</h2>
        <div class="softbox">适合做组数、动作次数或临时计数。</div>
        <div class="counter-value" id="counterValue">0</div>
        <div class="tool-row">
          <button class="btn" id="counterAddBtn">+1</button>
          <button class="btn-outline" id="counterResetBtn">重置</button>
        </div>
      </div>

      <div class="card">
        <h2>倒计时器</h2>
        <div class="softbox">适合训练组间休息。设置分钟和秒数后，开始倒计时；暂停后可以继续，重置会回到你设定的时间。</div>
        <div class="grid2">
          <div>
            <label class="label">分钟</label>
            <input id="timerMinutes" type="number" min="0" max="99" value="1" />
          </div>
          <div>
            <label class="label">秒</label>
            <input id="timerSeconds" type="number" min="0" max="59" value="0" />
          </div>
        </div>

        <div class="tool-row-3" style="margin-top:12px;">
          <button class="btn-outline" type="button" data-timer-preset="30">30s</button>
          <button class="btn-outline" type="button" data-timer-preset="60">60s</button>
          <button class="btn-outline" type="button" data-timer-preset="120">120s</button>
        </div>

        <div class="timer-adjust-row">
          <button class="timer-adjust-btn" id="timerMinus10Btn" type="button" aria-label="减少10秒">−</button>
          <div class="timer-value" id="timerDisplay">01:00</div>
          <button class="timer-adjust-btn" id="timerPlus10Btn" type="button" aria-label="增加10秒">+</button>
        </div>
        <div class="tool-row-3">
          <button class="btn" id="timerStartBtn">开始</button>
          <button class="btn-outline" id="timerPauseBtn">暂停</button>
          <button class="btn-outline" id="timerResetBtn">重置</button>
        </div>
        <div class="help">建议组间休息可先设 60–90 秒，主力动作可设 90–120 秒。</div>
      </div>


      <div class="card">
        <div class="ai-settings-head">
          <h2>AI 教练设置</h2>
          <button class="btn-outline ai-settings-collapse-btn" id="aiSettingsCollapseBtn" type="button" aria-expanded="false" aria-controls="aiSettingsBody">展开</button>
        </div>
        <div id="aiSettingsBody" class="ai-settings-body collapsed">
          <div class="softbox">开启后，AI 会在你完成训练动作、保存周记录或生成下周计划时，像教练一样给出反馈。桌宠会用短气泡提醒，不会打断当前操作。</div>
          <div class="tool-row" style="margin-top:12px;">
            <button class="btn-outline" id="aiEnabledBtn" type="button">AI 教练：关闭</button>
            <button class="btn-outline" id="aiPetEnabledBtn" type="button">桌宠反馈：关闭</button>
          </div>
          <div class="tool-row" style="margin-top:10px;">
            <button class="btn-outline" id="aiBubbleEnabledBtn" type="button">聊天气泡：关闭</button>
            <button class="btn-outline" id="aiQuietModeBtn" type="button">安静模式：关闭</button>
          </div>
          <div class="tool-row" style="margin-top:10px;">
            <button class="btn-outline" id="aiAutoTrainingCaptureBtn" type="button">训练自动记录：开启</button>
            <button class="btn-outline" id="aiTrainingIntentTriggerBtn" type="button">训练意图触发：开启</button>
          </div>
          <div class="grid2">
            <div>
              <label class="label">API 调用模式</label>
              <select id="aiApiMode"><option value="direct">前端直连 DeepSeek</option><option value="proxy">代理接口</option></select>
            </div>
            <div>
              <label class="label">模型名称</label>
              <select id="aiModel"><option value="deepseek-v4-flash">deepseek-v4-flash</option><option value="deepseek-v4-pro">deepseek-v4-pro</option></select>
            </div>
          </div>
          <label class="label ai-direct-field">API Base URL</label>
          <input class="ai-direct-field" id="aiApiBaseUrl" placeholder="https://api.deepseek.com" />
          <label class="label ai-direct-field">API Key</label>
          <div class="tool-row ai-direct-field">
            <input id="aiApiKey" type="password" placeholder="sk-..." />
            <button class="btn-outline" id="aiToggleKeyBtn" type="button">显示</button>
          </div>
          <button class="btn-outline full ai-direct-field" id="aiClearKeyBtn" type="button">清除 Key</button>
          <label class="label ai-proxy-field">代理 URL</label>
          <input class="ai-proxy-field" id="aiProxyUrl" placeholder="https://your-domain.com/api/ai-coach" />
          <div class="grid2">
            <div>
              <label class="label">反馈长度</label>
              <select id="aiFeedbackLength"><option value="short">短反馈</option><option value="medium">中等反馈</option><option value="detailed">详细分析</option></select>
            </div>
            <div>
              <label class="label">教练语气</label>
              <select id="aiCoachTone"><option value="direct_warm">直接但鼓励</option><option value="strict">严格教练</option><option value="gentle">温和陪练</option><option value="funny">轻松一点</option></select>
            </div>
          </div>
          <label class="label">AI 教练图标</label>
          <div class="tool-row" style="margin-top:6px;">
            <button class="btn-outline" id="uploadAiPetIconBtn" type="button">上传图标</button>
            <button class="btn-outline" id="clearAiPetIconBtn" type="button">恢复默认图标</button>
          </div>
          <input type="file" id="aiPetIconFileInput" accept="image/*" style="display:none" />
          <div class="help" id="aiPetIconStatus">当前图标：默认</div>
          <div class="btns">
            <button class="btn-outline" id="aiTestBtn" type="button">测试 AI 连接</button>
            <button class="btn" id="aiSaveSettingsBtn" type="button">保存 AI 设置</button>
          </div>
          <div class="help" id="aiSettingsStatus">AI 状态：未配置</div>

          <div class="ai-settings-subsection">
            <h3>角色卡管理</h3>
            <div class="softbox">导入 SillyTavern / TavernAI 的 JSON 角色卡后，可以选择当前角色；聊天和 AI 教练会读取当前计划、打卡进度和历史训练记录。</div>
            <div class="tool-row" style="margin-top:12px;">
              <button class="btn" id="importCharacterCardBtn" type="button">导入角色卡 JSON</button>
              <button class="btn-outline" id="clearActiveCharacterCardBtn" type="button">不使用角色</button>
            </div>
            <button class="btn-outline full" id="clearCharacterChatSettingsBtn" type="button">清空角色聊天</button>
            <input type="file" id="characterCardFileInput" accept="application/json,.json" style="display:none" />
            <div class="help" id="characterCardStatus">当前角色：未选择</div>
            <div id="characterCardList" class="character-card-list"></div>
            <div class="softbox">聊天入口在右下角 AI 气泡里。选择角色后，点按气泡或头像就能打开聊天框。</div>
            <div class="help">当前只解析 .json；.png 角色卡解析留待后续。</div>
          </div>
          <div class="ai-settings-subsection">
            <h3>记录协议管理</h3>
            <div class="softbox">记录协议独立于角色卡，负责从角色聊天中提取隐藏训练记录候选；聊天窗口默认只显示自然回复。</div>
            <div class="tool-row" style="margin-top:12px;">
              <button class="btn" id="importRecordProtocolBtn" type="button">导入记录协议 JSON</button>
              <button class="btn-outline" id="recordProtocolEnabledBtn" type="button">记录协议：开启</button>
              <button class="btn-outline" id="recordProtocolDebugBtn" type="button">调试模式：关闭</button>
            </div>
            <div class="tool-row" style="margin-top:10px;">
              <button class="btn-outline" id="exportRecordProtocolBtn" type="button">导出当前协议</button>
              <button class="btn-outline" id="restoreDefaultRecordProtocolBtn" type="button">恢复默认协议</button>
            </div>
            <input type="file" id="recordProtocolFileInput" accept="application/json,.json" style="display:none" />
            <div class="help" id="recordProtocolStatus">当前协议：默认训练记录协议 v1.0.0</div>
            <div id="recordProtocolList" class="character-card-list"></div>
            <div id="recordProtocolDebugPanel" class="softbox" style="display:none;margin-top:12px;"></div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="collapsible-card-head">
          <h2>云同步（Supabase）</h2>
          <button class="btn-outline collapsible-toggle-btn" id="cloudSyncCollapseBtn" type="button" aria-expanded="false" aria-controls="cloudSyncBody">展开</button>
        </div>
        <div id="cloudSyncBody" class="collapsible-card-body collapsed">
          <div class="softbox">首次使用：点“使用 GitHub 登录”；登录成功后，再点“立即同步到云端”。换设备时，用同一个 GitHub 账号登录，再点“从云端恢复到本机”把记录拉回来。</div>
          <div class="tool-row" style="margin-top:12px;">
            <button class="btn" id="cloudLoginBtn">使用 GitHub 登录</button>
            <button class="btn-outline" id="cloudLogoutBtn">退出登录</button>
          </div>
          <div class="tool-row" style="margin-top:12px;">
            <button class="btn" id="cloudSyncBtn">立即同步到云端</button>
            <button class="btn-outline" id="cloudRestoreBtn">从云端恢复到本机</button>
          </div>
          <div class="tool-row" style="margin-top:12px;">
            <button class="btn-outline" id="cloudAutoSyncBtn">自动同步：关闭</button>
            <button class="btn-outline" id="aiSyncKeyBtn" type="button">同步key：开启</button>
          </div>
          <div class="help">API Key 会随你的云端存档同步。请只在你自己的账号和设备中使用，不要把包含 Key 的备份文件或云端账号共享给他人。公开部署网页时，仍建议使用代理接口模式。</div>
          <div class="help" id="cloudStatusText">云端状态：未登录</div>
          <div class="help" id="cloudSyncHint">提示：本地导出 JSON 备份建议继续保留。</div>
          <div class="help" id="cloudAutoSyncHint">自动同步关闭时，仍可手动同步；开启后，本机数据变化会在已登录状态下自动上传，不会自动从云端覆盖本机。</div>
        </div>
      </div>

      <div class="card">
        <h2>网页背景</h2>
        <div class="softbox">支持上传一张图片作为网页背景。背景会保存在当前浏览器，并会随导出备份一起保存；开启自动同步后，也会跟随记录一起同步。</div>
        <div class="tool-row" style="margin-top:12px;">
          <button class="btn" id="uploadBgBtn">上传背景</button>
          <button class="btn-outline" id="clearBgBtn">移除背景</button>
        </div>
        <input type="file" id="bgFileInput" accept="image/*" style="display:none" />
        <div class="help" id="bgStatusText">当前背景：未设置</div>
      </div>

      <div class="card">
        <h2>工具</h2>
        <div class="softbox">这个网页是离线可用的单文件版本。首次打开后，后续也能继续在浏览器里使用。</div>
        <button class="btn full" id="exportBtn">导出所有记录（JSON）</button>
        <div class="help tool-card-help">导出的 JSON 可能包含 AI API Key，请不要发送给他人。</div>
        <button class="btn-outline full" id="importBtn">导入记录（JSON）</button>
        <input type="file" id="importFile" accept="application/json" style="display:none" />
        <button class="btn-outline full" id="resetPlanCheckBtn">清空全部训练打卡</button>
        <button class="btn-outline full" id="resetAllBtn">清空全部本地记录</button>
        <div class="help tool-card-help">建议把这个网页加入手机主屏幕，像小应用一样打开会更方便。</div>
      </div>

      <div class="help" id="appVersionText" style="text-align:center;margin-top:6px;">当前版本：-</div>
    </section>

    <div class="footer-space"></div>
`);

document.body.insertAdjacentHTML("beforeend", String.raw`

  <div id="aiCoachPet" class="ai-coach-pet" aria-live="polite">
    <div id="aiCoachBubble" class="ai-coach-bubble" style="display:none;"></div>
    <button id="aiCoachAvatar" class="ai-coach-avatar" type="button" aria-label="AI教练">
      <span class="ai-coach-face">🏋️</span>
    </button>
  </div>

  <div id="aiCoachPanelModal" class="ai-coach-panel-modal" style="display:none;position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:998;align-items:center;justify-content:center;padding:20px;">
    <div id="trainingCaptureToastStack" class="training-capture-toast-stack" aria-live="polite"></div>
    <div class="ai-coach-panel-card" style="width:min(520px,100%);max-height:min(80vh,760px);overflow:auto;background:rgba(255,255,255,.94);backdrop-filter:blur(18px) saturate(150%);-webkit-backdrop-filter:blur(18px) saturate(150%);border-radius:24px;padding:22px;box-shadow:0 20px 50px rgba(15,23,42,.2);">
      <div id="aiCoachPanelContent"></div>
      <div id="aiCoachChatBox" class="ai-coach-chat-box">
        <div class="ai-coach-chat-title">角色聊天</div>
        <div class="character-chat-log" id="characterChatLog"></div>
      </div>
      <div class="btns ai-coach-panel-actions character-chat-actions">
        <button id="aiPanelChatBtn" class="btn-outline" type="button">角色聊天</button>
        <button id="aiPanelHistoryBtn" class="btn-outline" type="button">查看反馈历史</button>
      </div>
      <button id="closeAiCoachPanelBtn" class="btn full" type="button">关闭</button>
      <div id="aiCoachChatComposer" class="character-chat-composer">
        <div class="character-chat-input-row">
          <textarea id="characterChatInput" placeholder="输入要对当前角色说的话" rows="1"></textarea>
          <button class="btn character-chat-send-btn" id="sendCharacterChatBtn" type="button" aria-label="发送角色聊天" title="发送">
            <svg class="character-chat-send-icon" aria-hidden="true" viewBox="0 0 24 24" focusable="false">
              <path d="M19 5.5v5.75a4.25 4.25 0 0 1-4.25 4.25H6.75" fill="none" stroke="currentColor" stroke-width="2.45" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M10.35 11.15 6 15.5l4.35 4.35" fill="none" stroke="currentColor" stroke-width="2.45" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </div>
      </div>
    </div>
  </div>

  <div id="historyRecordModal" style="display:none;position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:998;align-items:center;justify-content:center;padding:20px;">
    <div style="width:min(560px,100%);max-height:min(82vh,760px);overflow:auto;background:rgba(255,255,255,.94);backdrop-filter:blur(18px) saturate(150%);-webkit-backdrop-filter:blur(18px) saturate(150%);border-radius:24px;padding:22px;box-shadow:0 20px 50px rgba(15,23,42,.2);">
      <div id="historyRecordModalContent"></div>
      <div class="btns">
        <button id="copyHistoryJsonBtn" class="btn-outline" type="button">复制 JSON</button>
        <button id="loadHistoryToFormBtn" class="btn-outline" type="button">载入到当前填写</button>
      </div>
      <div class="btns">
        <button id="deleteHistoryFromModalBtn" class="btn-danger" type="button">删除记录</button>
        <button id="closeHistoryRecordModalBtn" class="btn" type="button">关闭</button>
      </div>
    </div>
  </div>

  <div id="planGuideModal" style="display:none;position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:998;align-items:center;justify-content:center;padding:20px;">
    <div style="width:min(560px,100%);max-height:min(80vh,760px);overflow:auto;background:rgba(255,255,255,.92);backdrop-filter:blur(18px) saturate(150%);-webkit-backdrop-filter:blur(18px) saturate(150%);border-radius:24px;padding:22px;box-shadow:0 20px 50px rgba(15,23,42,.2);">
      <div id="planGuideModalContent"></div>
      <div style="display:flex;justify-content:center;margin-top:14px;">
        <button id="closePlanGuideModalBtn" class="btn-outline" style="min-width:140px;">关闭</button>
      </div>
    </div>
  </div>

  <div id="timerDoneModal" style="display:none;position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:999;align-items:center;justify-content:center;padding:20px;">
    <div style="width:min(420px,100%);background:#fff;border-radius:24px;padding:22px;box-shadow:0 20px 50px rgba(15,23,42,.2);text-align:center;">
      <div style="font-size:24px;font-weight:800;margin-bottom:10px;">倒计时结束</div>
      <div style="font-size:14px;color:#64748b;line-height:1.7;margin-bottom:18px;">
        铃声会持续响，直到你手动关闭。
      </div>
      <button id="stopAlarmBtn" class="btn" style="width:100%;">停止铃声</button>
    </div>
  </div>
`);
