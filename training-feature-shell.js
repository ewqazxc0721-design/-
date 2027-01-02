function renderStepIcon(plus){
  return `<svg class="step-icon" aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 10H17${plus?' M10 3V17':''}"/></svg>`;
}

function recordHeader(id,title,closeId){
  return `<header class="cp-head" tabindex="-1" autofocus>
    <b id="${id}">${title}</b>
    <button id="${closeId}" data-record-close class="btn-outline" type="button" aria-label="关闭${title}">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18L18 6"/></svg>
    </button>
  </header>`;
}

// These sections are mounted once, after the local plan is visible.
document.querySelector(".wrap").insertAdjacentHTML("beforeend", String.raw`
    <section id="history" class="section">
      <nav id="historyNav" class="view-switch" aria-label="训练记录">
        <span data-lens aria-hidden="true"></span>
        <button type="button" class="view-tab active" data-te="history-mode" data-value="logs" aria-controls="te-logs" aria-pressed="true" aria-current="page"><span>训练日志</span></button>
        <button type="button" class="view-tab" data-te="history-mode" data-value="stats" aria-controls="te-statistics" aria-pressed="false"><span>训练统计</span></button>
      </nav>
      <div id="te-logs">
        <div class="card record-shortcut">
          <div class="collapsible-card-head">
            <h2>近三个月趋势</h2>
            <button class="btn-outline" id="aiTrendBtn" type="button">AI 分析最近记录</button>
          </div>
          <div id="aiTrendResult" class="softbox" style="display:none;"></div>
        </div>

        <div class="card">
          <h2>训练日历</h2>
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
          <p id="calendarArchiveStatus" class="help" role="status" hidden></p>
        </div>

        <div class="card record-shortcut">
          <div class="collapsible-card-head">
            <h2>本周反馈填写</h2>
            <button class="btn-outline" id="openWeeklyFeedbackBtn" type="button" aria-haspopup="dialog" aria-controls="weeklyFeedbackModal">填写</button>
          </div>
        </div>
        <div class="card record-shortcut">
          <div class="collapsible-card-head">
            <h2>已保存的周记录</h2>
            <button class="btn-outline" id="weeklyHistoryCollapseBtn" type="button" aria-controls="weeklyHistoryBody" aria-expanded="false">展开</button>
          </div>
          <div class="collapsible-card-body collapsed" id="weeklyHistoryBody">
            <div id="historyList" class="muted">暂无周记录。</div>
          </div>
        </div>
      </div>
      <div id="te-statistics" class="card te" hidden>
        <div class="te-head">
          <h2>训练统计</h2>
          <button type="button" class="btn-outline" data-te="export-data">导出训练备份</button>
        </div>
        <div class="te-toolbar te-period">
          <label>范围
            <select id="te-range">
              <option value="week">本周</option>
              <option value="lastWeek">上周</option>
              <option value="month">本月</option>
              <option value="30">近30天</option>
              <option value="custom">自定义</option>
            </select>
          </label>
          <label class="te-custom-date">起始 <input id="te-from" type="date"></label>
          <label class="te-custom-date">截止 <input id="te-to" type="date"></label>
        </div>
        <div id="te-stat-results"></div>
      </div>
    </section>

    <section id="tools" class="section">
      <div class="card">
        <h2>计数器</h2>
        <div class="counter-value" id="counterValue">0</div>
        <div class="tool-row">
          <button class="btn" id="counterAddBtn">+1</button>
          <button class="btn-outline" id="counterResetBtn">重置</button>
        </div>
      </div>

      <div class="card" id="timerTool">
        <h2>倒计时器</h2>
        <div class="grid2">
          <div>
            <label class="label" for="timerMinutes">分钟</label>
            <input id="timerMinutes" type="number" min="0" max="99" value="1" />
          </div>
          <div>
            <label class="label" for="timerSeconds">秒</label>
            <input id="timerSeconds" type="number" min="0" max="59" value="0" />
          </div>
        </div>

        <div class="tool-row-3" style="margin-top:12px;">
          <button class="btn-outline" type="button" data-timer-preset="30">30s</button>
          <button class="btn-outline" type="button" data-timer-preset="60">60s</button>
          <button class="btn-outline" type="button" data-timer-preset="120">120s</button>
        </div>

        <div class="timer-adjust-row">
          <button class="timer-adjust-btn" id="timerMinus10Btn" type="button" aria-label="减少10秒">${renderStepIcon(false)}</button>
          <div class="timer-value" id="timerDisplay">01:00</div>
          <button class="timer-adjust-btn" id="timerPlus10Btn" type="button" aria-label="增加10秒">${renderStepIcon(true)}</button>
        </div>
        <div class="tool-row-3">
          <button class="btn" id="timerStartBtn">开始</button>
          <button class="btn-outline" id="timerPauseBtn">暂停</button>
          <button class="btn-outline" id="timerResetBtn">重置</button>
        </div>
      </div>


      <div class="card workout-settings-card">
        <div class="collapsible-card-head">
          <h2>训练设置</h2>
          <button class="btn-outline" type="button" data-te="workout-settings" aria-haspopup="dialog" aria-controls="te-overlay" aria-label="训练设置">设置</button>
        </div>
      </div>

      <div class="card">
        <div class="collapsible-card-head">
          <h2>AI 教练设置</h2>
          <button class="btn-outline" id="aiSettingsCollapseBtn" type="button" data-te="wo-tool-settings" aria-haspopup="dialog" aria-controls="te-overlay" aria-label="AI 教练设置">设置</button>
        </div>
        <div id="aiSettingsBody" class="tool-settings-body" hidden>
          <div class="tool-row">
            <button class="btn-outline" id="aiEnabledBtn" type="button">AI 教练：关闭</button>
            <button class="btn-outline" id="aiPetEnabledBtn" type="button">桌宠反馈：关闭</button>
          </div>
          <div class="tool-row" style="margin-top:10px;">
            <button class="btn-outline" id="aiBubbleEnabledBtn" type="button">聊天气泡：关闭</button>
            <button class="btn-outline" id="aiQuietModeBtn" type="button">安静模式：关闭</button>
          </div>
          <div class="tool-row" style="margin-top:10px;">
            <button class="btn-outline" id="aiAutoTrainingCaptureBtn" type="button">训练自动记录：开启</button>
          </div>
          <div class="grid2">
            <div>
              <label for="aiApiMode" class="label">API 调用模式</label>
              <select id="aiApiMode"><option value="direct">前端直连 DeepSeek</option><option value="proxy">代理接口</option></select>
            </div>
            <div>
              <label for="aiModel" class="label">模型名称</label>
              <select id="aiModel"><option value="deepseek-flash">Flash 1214</option><option value="deepseek-v4-pro">V4 Pro</option></select>
            </div>
          </div>
          <label for="aiApiBaseUrl" class="label ai-direct-field">API Base URL</label>
          <input class="ai-direct-field" id="aiApiBaseUrl" placeholder="https://api.deepseek.com" />
          <label for="aiApiKey" class="label ai-direct-field">API Key</label>
          <div class="tool-row ai-direct-field">
            <input id="aiApiKey" type="password" placeholder="sk-..." />
            <button class="btn-outline" id="aiToggleKeyBtn" type="button">显示</button>
          </div>
          <button class="btn-outline full ai-direct-field" id="aiClearKeyBtn" type="button">清除 Key</button>
          <label for="aiProxyUrl" class="label ai-proxy-field">代理 URL</label>
          <input class="ai-proxy-field" id="aiProxyUrl" placeholder="https://your-domain.com/api/ai-coach" />
          <div class="grid2">
            <div>
              <label for="aiFeedbackLength" class="label">反馈长度</label>
              <select id="aiFeedbackLength"><option value="short">短反馈</option><option value="medium">中等反馈</option><option value="detailed">详细分析</option></select>
            </div>
            <div>
              <label for="aiCoachTone" class="label">教练语气</label>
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
            <div class="tool-row" style="margin-top:12px;">
              <button class="btn" id="importCharacterCardBtn" type="button">导入角色卡 JSON</button>
              <button class="btn-outline" id="clearActiveCharacterCardBtn" type="button">不使用角色</button>
            </div>
            <button class="btn-outline full" id="clearCharacterChatSettingsBtn" type="button">清空角色聊天</button>
            <input type="file" id="characterCardFileInput" accept="application/json,.json" style="display:none" />
            <div class="help" id="characterCardStatus">当前角色：未选择</div>
            <div id="characterCardList" class="character-card-list"></div>
          </div>
          <details class="ai-settings-subsection" id="recordAdvanced">
            <summary>高级设置</summary>
            <div class="tool-row" style="margin-top:12px;">
              <button class="btn-outline" id="recordProtocolDebugBtn" type="button">记录调试：关闭</button>
            </div>
            <div id="recordProtocolDebugPanel" class="softbox" style="display:none;margin-top:12px;"></div>
          </details>
        </div>
      </div>

      <div class="card">
        <div class="collapsible-card-head">
          <h2>云同步（Supabase）</h2>
          <button class="btn-outline" id="cloudSyncCollapseBtn" type="button" data-te="wo-tool-settings" aria-haspopup="dialog" aria-controls="te-overlay" aria-label="云同步（Supabase）">设置</button>
        </div>
        <div id="cloudSyncBody" class="tool-settings-body" hidden>
          <div class="help" id="cloudAccountText" role="status" aria-live="polite">GitHub 账号待验证</div>
          <div class="tool-row cloud-auth-row">
            <button class="btn" id="cloudLoginBtn">使用 GitHub 登录</button>
            <button class="btn-outline" id="cloudSwitchBtn" type="button" hidden>切换账号</button>
            <button class="btn-outline" id="cloudLogoutBtn" hidden>退出登录</button>
            <button class="btn-outline" id="cloudAuthRetryBtn" hidden>重新验证 GitHub 账号</button>
          </div>
          <div class="help" id="cloudFirstHint">首次登录会下载该账号的云端存档。游客训练另存，登录后可选择复制。</div>
          <button class="btn-outline full" type="button" id="cloudResumeBtn" hidden>重新验证原账号</button>
          <button class="btn-outline full" type="button" id="cloudGuestBtn" data-te="wo-cloud-guest" hidden>查看本机游客训练</button>
          <button class="btn-outline full" type="button" id="cloudOldBtn" data-te="wo-cloud-legacy" hidden>查看旧版待认领存档</button>
          <div class="tool-row">
            <button class="btn" id="cloudSyncBtn">立即同步</button>
            <button class="btn-outline" id="cloudRestoreBtn">下载云端副本</button>
          </div>
          <button class="btn-outline full" id="cloudLegacyBackupBtn" type="button" hidden>导出首次同步前的本机备份</button>
          <div class="tool-row">
            <button class="btn-outline" id="cloudAutoSyncBtn">自动同步：关闭</button>
            <button class="btn-outline" id="aiSyncKeyBtn" type="button">同步key：开启</button>
          </div>
          <div class="help">同步密钥时，云端存档含 API Key，请勿共享。</div>
          <div class="help" id="cloudStatusText">云端状态：尚未检查</div>
          <div class="help" id="cloudSyncHint">提示：本地导出 JSON 备份建议继续保留。</div>
          <div class="help" id="cloudAutoSyncHint"></div>
          <button class="btn-outline full" type="button" data-te="wo-cloud-inspect" aria-haspopup="dialog">查看同步冲突详情</button>
          <button class="btn-outline full" type="button" data-te="wo-cloud-backups" aria-haspopup="dialog">备份与恢复</button>
        </div>
      </div>

      <div class="card" id="storageSettings">
        <div class="collapsible-card-head">
          <h2>存储管理</h2>
          <button id="storageSettingsBtn" class="btn-outline" type="button" data-te="wo-tool-settings" aria-haspopup="dialog" aria-controls="te-overlay" aria-label="存储管理">查看</button>
        </div>
        <div id="storageBody" class="tool-settings-body" hidden>
          <p class="help">本机保留最近 30 天的训练明细。查看更早的日期时，按月从云端读取。</p>
          <dl class="training-storage-list">
            <div><dt>本机训练数据</dt><dd id="storageBytes">正在读取…</dd></div>
            <div><dt>本机记录</dt><dd id="storageDays">—</dd></div>
            <div><dt>离线范围</dt><dd id="storageRange">—</dd></div>
            <div><dt>待同步记录</dt><dd id="storagePending">—</dd></div>
            <div><dt>训练草稿</dt><dd id="storageDrafts">—</dd></div>
            <div><dt>最后同步</dt><dd id="storageLast">—</dd></div>
            <div><dt>可清理缓存</dt><dd id="storageEligible">—</dd></div>
          </dl>
          <p class="help">占用为当前存档数据估算，不含离线网页和独立恢复库。清理只移除云端已确认的旧明细和图片，保留本周计划、动作模板、未同步数据和草稿。</p>
          <p class="help" role="status" id="storageStatus"></p>
          <div class="tool-row">
            <button id="storageSync" type="button" class="btn">立即同步</button>
            <button id="storageExport" type="button" class="btn-outline">导出备份</button>
          </div>
          <button id="storageClean" type="button" class="btn-outline full" disabled>清理已同步缓存</button>
          <button id="storagePictures" type="button" class="btn-outline full" hidden>取回背景和头像</button>
        </div>
      </div>
      <div class="card" id="healthSettings">
        <div class="collapsible-card-head">
          <h2>苹果健康</h2>
          <button class="btn-outline" id="healthCollapseBtn" type="button" data-te="wo-tool-settings" aria-haspopup="dialog" aria-controls="te-overlay" aria-label="苹果健康">设置</button>
        </div>
        <div id="healthBody" class="tool-settings-body" hidden>
          <div class="tool-row">
            <a class="btn" href="./TrainingHealth.zip?v=7" download="TrainingHealth.zip">下载 ZIP</a>
            <a class="btn-outline" href="./apple-health.html?v=16" target="_blank" rel="noopener">设置教程</a>
          </div>
          <div class="help">解压并打开 TrainingHealth.shortcut。升级到 v7 前先复制旧指令第一项「文本」，导入时粘贴即可沿用令牌。首次请解锁运行并授权。</div>
          <a class="btn-outline full" href="./TrainingHealth.shortcut?v=7" download="TrainingHealth.shortcut">直接下载 .shortcut</a>
          <div class="tool-row">
            <button type="button" class="btn-outline" id="healthPair" disabled>生成上传令牌</button>
            <button type="button" class="btn-outline" id="healthPull">刷新数据</button>
          </div>
          <div class="help" role="status"><span id="healthBadge"></span><span id="healthStatus">请先在「工具 → 云同步 → 设置」中登录。</span></div>
          <div class="help" id="healthLatestWeight" hidden></div>
          <div id="healthKeys" hidden>
            <button type="button" class="btn full" id="healthConfig" hidden>复制上传令牌</button>
            <div class="help" id="healthKeyNotice"></div>
            <button type="button" class="btn-outline full" id="healthHide" hidden>已保存，隐藏令牌</button>
          </div>
          <button type="button" class="btn-outline full" id="healthAI" aria-pressed="false" aria-describedby="healthAIHint" disabled>AI 教练读取健康数据：关闭</button>
          <div class="help" id="healthAIHint">开启后，聊天、复盘和调整计划会向 AI 服务发送近 7 天的每日数值。趋势分析还会发送近 90 天均值。关闭后停止附加，已有聊天记录保留。</div>
          <div id="healthMcpAccess" hidden>
            <button type="button" class="btn-outline full" id="healthMcp" aria-pressed="false" aria-describedby="healthMcpHint" disabled>本机 MCP 读取本周体重和睡眠：关闭</button>
            <div class="help" id="healthMcpHint">仅允许已配对的本机读取本周每日体重、平均睡眠和最晚入睡。刷新、离开控制页或退出登录后关闭。</div>
          </div>
          <div class="ai-settings-subsection" id="healthAdvanced" hidden>
            <div class="collapsible-card-head">
              <h3>手动配置参数</h3>
              <button class="btn-outline collapsible-toggle-btn" id="healthManualBtn" type="button" aria-expanded="false" aria-controls="healthManualBody">展开</button>
            </div>
            <div id="healthManualBody" class="collapsible-card-body collapsed">
              <div class="help">仅自建快捷指令需要逐项复制。方法选 POST，请求体选 JSON。</div>
              <div class="tool-row">
                <button type="button" class="btn-outline" id="healthUrl">复制 URL</button>
                <button type="button" class="btn-outline" id="healthApi">复制 apikey</button>
              </div>
              <button type="button" class="btn-outline full" id="healthToken" hidden>复制 x-health-token</button>
            </div>
            <button type="button" class="btn-danger full" id="healthRevoke">撤销上传令牌</button>
          </div>
        </div>
      </div>
      <div class="card">
        <h2>网页背景</h2>
        <div class="tool-row" style="margin-top:12px;">
          <button class="btn" id="uploadBgBtn">上传背景</button>
          <button class="btn-outline" id="clearBgBtn">移除背景</button>
        </div>
        <input type="file" id="bgFileInput" accept="image/*" style="display:none" />
        <div class="help" id="bgStatusText">当前背景：未设置</div>
      </div>

      <div class="card">
        <h2>数据管理</h2>
        <button class="btn full" id="exportBtn">导出所有记录（JSON）</button>
        <div class="help tool-card-help">导出的 JSON 可能包含 AI API Key，请不要发送给他人。备份含已保存的周反馈，不含苹果健康原始数据。</div>
        <button class="btn-outline full" id="importBtn">导入记录（JSON）</button>
        <input type="file" id="importFile" accept="application/json" style="display:none" />
        <button class="btn-outline full" id="resetPlanCheckBtn">清空全部训练打卡</button>
        <button class="btn-outline full" id="resetAllBtn">清空全部本地记录</button>
      </div>

      <details class="card" id="tabSmoothness" hidden><summary>切屏流畅度自测</summary></details>
      <div class="help" id="appVersionText" style="text-align:center;margin-top:6px;">当前版本：-</div>
    </section>

    <div class="footer-space"></div>
`);

document.body.insertAdjacentHTML("beforeend", String.raw`

  <div id="aiCoachPet" class="ai-coach-pet" aria-live="polite">
    <div id="aiCoachBubble" class="ai-coach-bubble" style="display:none;"></div>
    <button id="aiCoachAvatar" class="ai-coach-avatar" type="button" aria-label="AI教练">
      <span class="ai-coach-face"></span>
      <template id="coachGlyph">
        <svg width="30" height="30" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M13.5 4.5C7.4 4.5 3 8.5 3 13.6c0 2.8 1.3 5.1 3.7 7L5.5 25l5.5-2.4c.9.2 1.8.3 2.7.3 6.2 0 11-4.1 11-9.3"/>
          <path d="M20.6 2.2c.6 3.5 1.9 4.9 5.1 5.5-3.2.7-4.5 2-5.1 5.4-.7-3.4-2-4.7-5.3-5.4 3.3-.6 4.6-2 5.3-5.5Z" fill="currentColor" stroke-width="1.2"/>
          <path d="M9 14.3h.1m4.7 0h.1" stroke-width="3"/>
        </svg>
      </template>
    </button>
  </div>

  <div id="aiCoachPanelModal" class="ai-coach-panel-modal" style="display:none;position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:998;align-items:center;justify-content:center;padding:20px;">
    <div id="trainingCaptureToastStack" class="training-capture-toast-stack" aria-live="polite"></div>
    <div class="ai-coach-panel-card" role="dialog" aria-modal="true" aria-labelledby="coachTitle" style="width:min(520px,100%);max-height:min(80vh,760px);overflow:auto;background:#fff;border-radius:24px;padding:22px;">
      <header class="cp-head">
        <div><b id="coachTitle">AI 教练</b><span id="coachSubtitle">训练助手</span></div>
        <button id="closeAiCoachPanelBtn" aria-label="关闭教练" type="button"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18L18 6"/></svg></button>
      </header>
      <nav class="view-switch cp-nav" aria-label="教练功能">
        <span data-lens aria-hidden="true"></span>
        <button type="button" class="view-tab active" data-mode="chat" id="aiPanelChatBtn" aria-pressed="true"><span>聊天</span></button>
        <button type="button" class="view-tab" data-mode="analytics" aria-pressed="false"><span>分析</span></button>
        <button type="button" class="view-tab" data-mode="memory" aria-pressed="false"><span>记忆</span></button>
      </nav>
      <div id="coachFocus"></div>
      <div id="aiCoachPanelContent"></div>
      <div id="aiCoachChatBox" class="ai-coach-chat-box">
        <div class="character-chat-log" id="characterChatLog"></div>
      </div>
      <div id="coachHints" class="character-chat-actions" role="group" aria-label="训练快捷操作"></div>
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

    <dialog id="weeklyFeedbackModal" class="record-dialog" aria-labelledby="weeklyFeedbackTitle">
      ${recordHeader("weeklyFeedbackTitle","本周反馈填写","closeWeeklyFeedbackBtn")}
      <div class="record-scroll">
        <label class="label" for="weekLabel">周次</label>
        <input id="weekLabel" placeholder="例如：12 月第 3 周" />

        <div class="feedback-head">
          <span class="label">本周体重（kg）</span>
          <button type="button" class="mini-btn btn-outline" id="weeklyFeedbackRestore">恢复自动填写</button>
        </div>
        <div class="help" id="recordHealthWeight" hidden></div>
        <div class="grid7">
          ${Array.from("一二三四五六日",(day,i)=>`<label><span>周${day}</span><input id="weight${i+1}" aria-label="周${day}体重" placeholder="—" inputmode="decimal" /></label>`).join("")}
        </div>

        <div class="softbox">自动计算周平均体重：<b id="autoAvg">未填写</b></div>

        <div class="grid2">
          <div>
            <label class="label" for="avgSleep">平均睡眠</label>
            <input id="avgSleep" placeholder="7 小时 40 分" />
          </div>
          <div>
            <label class="label" for="latestSleep">最晚入睡</label>
            <input id="latestSleep" placeholder="01:20" />
          </div>
        </div>

        <div class="help" id="feedbackSleepHint"></div>
        <div class="sleep-csv-import-card">
          <div>
            <div class="sleep-csv-import-title">AutoSleep 睡眠数据</div>
          </div>
          <button class="mini-btn" id="autoSleepCsvImportBtn" type="button">导入 CSV</button>
          <input type="file" id="autoSleepCsvFile" accept=".csv,text/csv" style="display:none" />
          <div class="help" id="autoSleepCsvStatus"></div>
        </div>

        <div class="grid2">
          <div>
            <label class="label" for="trainingDays">训练完成天数</label>
            <input id="trainingDays" placeholder="例如：5" />
          </div>
          <div>
            <label class="label" for="pushupBest">俯卧撑最高一组</label>
            <input id="pushupBest" placeholder="例如：30个" />
          </div>
        </div>

        <div class="grid2">
          <div>
            <label class="label" for="pullupBest">引体最高一组</label>
            <input id="pullupBest" placeholder="例如：8个" />
          </div>
          <div>
            <label class="label" for="pullupTotal">本周引体总量</label>
            <input id="pullupTotal" placeholder="例如：26个" />
          </div>
        </div>

        <div class="help">按本周训练日志统计。只记组数、没记次数的动作不计入最高次数和总次数。</div>

        <label class="label" for="diet">饮食执行情况</label>
        <textarea id="diet" placeholder="例如：三顿基本吃满，晚饭有两天吃得偏少"></textarea>

        <label class="label" for="status">本周状态</label>
        <textarea id="status" placeholder="例如：周四有点累，周五恢复正常"></textarea>

        <label class="label" for="notes">备注</label>
        <textarea id="notes" placeholder="例如：胸部酸胀明显，背部发力感一般"></textarea>

        <button class="btn-outline full" id="aiWeeklyBtn" type="button">生成 AI 教练反馈</button>
        <button class="btn-outline full" id="aiNextPlanBtn" type="button">根据本周情况生成下周计划</button>
        <button class="btn-outline full" id="restoreDraftBackupBtn" type="button" style="display:none;">恢复上次被覆盖前的草稿</button>
        <button class="btn-outline full" id="clearBtn">清空当前填写</button>
        <div class="help">手动修改会保留。保存本周后，表中的体重和睡眠会随周记录同步和备份。</div>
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
      </div>
      <footer class="btns record-actions">
        <button class="btn-outline" id="copyBtn" type="button">复制给教练</button>
        <button class="btn" id="saveBtn" type="button">保存本周</button>
      </footer>
    </dialog>

  <dialog id="calendarDayModal" class="record-dialog" aria-labelledby="calendarDayTitle">
    ${recordHeader("calendarDayTitle","当天训练日志","closeCalendarDayBtn")}
    <div class="record-scroll">
      <div id="calendarDetail"></div>
      <div id="healthDay" class="calendar-detail-card" hidden></div>
    </div>
  </dialog>

  <dialog id="historyRecordModal" class="record-dialog" aria-labelledby="historyRecordTitle">
    ${recordHeader("historyRecordTitle","周记录详情","closeHistoryRecordModalBtn")}
    <section class="record-scroll">
      <div id="historyRecordModalContent"></div>
      <button id="deleteHistoryFromModalBtn" class="btn-danger full" type="button">删除记录</button>
    </section>
    <footer class="btns record-actions">
      <button id="copyHistoryJsonBtn" class="btn-outline" type="button">复制 JSON</button>
      <button id="loadHistoryToFormBtn" class="btn" type="button">载入到当前填写</button>
    </footer>
  </dialog>

  <div id="planGuideModal" style="display:none;position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:998;align-items:center;justify-content:center;padding:20px;">
    <div role="dialog" aria-label="动作说明" style="width:min(560px,100%);background:#fff;border-radius:24px;padding:22px;">
      <div id="planGuideModalContent" tabindex="0"></div>
      <div style="display:flex;justify-content:center;margin-top:14px;">
        <button id="closePlanGuideModalBtn" class="btn-outline" style="min-width:140px;">关闭</button>
      </div>
    </div>
  </div>

  <div id="timerDoneModal" role="alertdialog" aria-modal="true" aria-label="倒计时结束" style="display:none;position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:10030;align-items:center;justify-content:center;padding:20px;">
    <div style="width:min(420px,100%);background:#fff;border-radius:24px;padding:22px;text-align:center;">
      <div style="font-size:24px;font-weight:800;margin-bottom:10px;">倒计时结束</div>
      <div style="font-size:14px;color:#64748b;line-height:1.7;margin-bottom:18px;">
        铃声会持续响，直到你手动关闭。
      </div>
      <button id="stopAlarmBtn" class="btn" style="width:100%;">停止铃声</button>
    </div>
  </div>
`);
