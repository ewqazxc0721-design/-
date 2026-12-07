    const APP_VERSION = "v2026.12.07-startup";
    const DAILY_LOG_SCHEMA_VERSION = 2;
    const OFFICIAL_EXERCISE_LIBRARY_KEYS = new Set([
      "decline-pushup",
      "wide-pushup",
      "deep-pushup",
      "decline-deep-pushup",
      "standard-pushup",
      "close-grip-pushup",
      "mechanical-drop-pushup",
      "pike-pushup",
      "crow-stand",
      "db-floor-press",
      "db-fly",
      "db-shoulder-press",
      "lateral-raise",
      "single-arm-lateral-raise",
      "band-lateral-raise",
      "front-raise",
      "pullup",
      "horizontal-pullup",
      "eccentric-pullup",
      "pull-up-hold",
      "scapular-pull",
      "pullup-or-band-pulldown",
      "single-arm-db-row",
      "bent-over-db-row",
      "band-row",
      "lat-pulldown-band",
      "band-straight-arm-pulldown",
      "band-face-pull",
      "reverse-fly",
      "db-curl",
      "hammer-curl",
      "triceps-overhead",
      "goblet-squat",
      "rdl",
      "bulgarian-split-squat",
      "db-calf-raise",
      "leg-raise",
      "reverse-crunch",
      "short-plank",
      "plank",
      "side-plank",
      "dead-bug",
      "crunch",
      "russian-twist",
      "bird-dog",
      "brisk-walk",
      "walk",
      "upper-body-stretch",
      "full-body-stretch",
      "general-stretch",
      "adductor-stretch",
      "scapular-pushup",
      "shoulder-circles",
      "bodyweight-squat",
      "close-squat",
      "offset-squat",
      "assisted-single-leg-half-squat",
      "assisted-single-leg-squat-box",
      "short-bridge",
      "table-bridge",
      "high-low-bridge",
      "hanging-knee-raise",
      "dead-hang-grip",
      "hip-circles",
      "ankle-mobility",
      "chest-stretch",
      "lat-stretch",
      "hip-flexor-stretch"
    ]);
    const CUSTOM_EXERCISE_LIBRARY_KEY = "gain-exercise-library-custom";
    const EXERCISE_TEMPLATE_DRAFTS_KEY = "gain-exercise-template-drafts";
    const ACTIVE_TRAINING_REFERENCE_KEY = "gain-active-training-reference";
    const RECORD_PROTOCOLS_KEY = "gain-record-protocols";
    const ACTIVE_RECORD_PROTOCOL_ID_KEY = "gain-active-record-protocol-id";
    const RECORD_PROTOCOL_DEBUG_KEY = "gain-record-protocol-debug";
    const RECORD_PROTOCOL_LAST_DEBUG_KEY = "gain-record-protocol-last-debug";
    const LAST_CLOUD_SYNC_AT_KEY = "gain-last-cloud-sync-at";
    const FORM_KEY = "gain-tracker-form";
    const HISTORY_KEY = "gain-tracker-history";

    const PAGE_BG_KEY = "gain-page-bg-data";
    const COUNTER_KEY = "portable-counter-value";
    const TIMER_REMAINING_KEY = "portable-timer-remaining-ms";
    const TIMER_INITIAL_KEY = "portable-timer-initial-ms";
    const TIMER_END_AT_KEY = "portable-timer-end-at";
    const TIMER_RUNNING_KEY = "portable-timer-running";
    const TIMER_ALARM_PENDING_KEY = "portable-timer-alarm-pending";
    const CLOUD_AUTO_SYNC_KEY = "supabase-auto-sync-enabled";
    const LOCAL_STATE_META_KEY = "gain-local-state-meta";
    const AI_SETTINGS_KEY = "gain-ai-settings";
    const AI_LAST_FEEDBACK_KEY = "gain-ai-last-feedback";
    const AI_FEEDBACK_HISTORY_KEY = "gain-ai-feedback-history";
    const AI_PET_STATE_KEY = "gain-ai-pet-state";
    const AI_PET_ICON_KEY = "gain-ai-pet-icon";
    const AI_MILESTONE_KEY = "gain-ai-milestones";
    const AI_SETTINGS_COLLAPSED_KEY = "gain-ai-settings-collapsed";
    const CHARACTER_CARDS_KEY = "gain-character-cards";
    const ACTIVE_CHARACTER_CARD_ID_KEY = "gain-active-character-card-id";
    const CHARACTER_CHAT_HISTORY_KEY = "gain-character-chat-history";
    const TRAINING_CAPTURE_CARDS_KEY = "gain-training-capture-cards";
    const TRAINING_CAPTURE_RECENT_KEY = "gain-training-capture-recent-session";
    const TRAINING_CAPTURE_PENDING_KEY = "gain-training-capture-pending-context";
    const PLAN_RECONCILIATION_PENDING_KEY = "gain-plan-reconciliation-pending";
    const TRAINING_CAPTURE_TOAST_MS = 5000;
    const AI_WEEKLY_SUMMARIES_KEY = "gain-ai-weekly-summaries";
    const PLAN_CHECK_META_KEY = "gain-plan-check-meta";
    const FORM_DRAFT_BACKUP_KEY = "gain-tracker-form-draft-backup";
    const LATE_NIGHT_SLEEP_REMINDER_KEY = "gain-late-night-sleep-reminder-date";
    const LATE_NIGHT_SLEEP_REMINDER_CHECK_MS = 60000;
    const AI_BUBBLE_MIN_INTERVAL = 10000;

    const SUPABASE_URL = "https://bzzbdchqrvwdaenydoqm.supabase.co";
    const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_NshT086od8vjfXFIhGvrkw_DgqzzXAL";
    const SUPABASE_TABLE = "app_state";
    const SUPABASE_SCRIPT_URL = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
    let sb = null;
    let supabaseClientPromise = null;
    let supabaseAuthStateSubscribed = false;

    function loadExternalScript(src){
      return new Promise((resolve, reject) => {
        const existing = document.querySelector(`script[data-dynamic-src="${src}"]`);
        if(existing){
          if(existing.dataset.loaded === "1"){
            resolve();
          }else{
            existing.addEventListener("load", () => resolve(), { once:true });
            existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), { once:true });
          }
          return;
        }
        if(!document?.head?.appendChild){
          reject(new Error("Document head unavailable for dynamic script loading"));
          return;
        }
        const script = document.createElement("script");
        script.src = src;
        script.async = true;
        script.dataset.dynamicSrc = src;
        script.onload = () => {
          script.dataset.loaded = "1";
          resolve();
        };
        script.onerror = () => {
          script.remove();
          reject(new Error(`Failed to load ${src}`));
        };
        document.head.appendChild(script);
      });
    }

    async function getSupabaseClient(){
      if(sb) return sb;
      if(!supabaseClientPromise){
        supabaseClientPromise = loadExternalScript(SUPABASE_SCRIPT_URL)
          .then(() => {
            const createClient = window.supabase && window.supabase.createClient;
            if(typeof createClient !== "function"){
              throw new Error("Supabase client unavailable");
            }
            sb = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
            bindSupabaseAuthStateListener();
            return sb;
          })
          .catch((err) => {
            supabaseClientPromise = null;
            throw err;
          });
      }
      return supabaseClientPromise;
    }

    function bindSupabaseAuthStateListener(){
      if(supabaseAuthStateSubscribed || !sb?.auth?.onAuthStateChange) return;
      supabaseAuthStateSubscribed = true;
      sb.auth.onAuthStateChange((event) => {
        refreshCloudUi().catch(() => {});
        if((event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") && isAutoSyncEnabled()){
          resolveAutoSyncState("auth state change").catch((err) => {
            console.error("auth state cloud check failed", err);
          });
        }
      });
    }

    function runWhenIdle(callback, timeout = 2000){
      if(typeof requestIdleCallback === "function"){
        requestIdleCallback(callback, { timeout });
        return;
      }
      setTimeout(callback, Math.min(timeout, 1200));
    }

    function scheduleCloudStartupCheck(){
      updateAutoSyncUi();
      if(!isAutoSyncEnabled()) return;
      runWhenIdle(() => {
        refreshCloudUi().catch((err) => {
          console.error("cloud startup check failed", err);
        });
      }, 1500);
    }


    const formKeys = [
      "weekLabel",
      "weight1","weight2","weight3","weight4","weight5","weight6","weight7",
      "avgSleep","latestSleep","trainingDays",
      "pushupBest","pullupBest","pullupTotal",
      "diet","status","notes"
    ];

    const defaultForm = Object.fromEntries(formKeys.map((key) => [key, ""]));

    const EXERCISE_GUIDES = [
      {
        id:"decline-pushup",
        title:"下斜俯卧撑",
        keywords:["下斜俯卧撑","脚抬高俯卧撑"],
        focus:["上胸","前三角","肱三头"],
        diagram:"起始：双手撑地，脚放高处，身体成一直线\n下降：屈肘下放，胸口朝两手中间\n底部：胸接近地面，核心收紧\n推起：掌根发力，推回起始位",
        cautions:["腰不要塌，臀不要翘","肘别完全外张，约30–45°更稳","脚抬太高会让肩前侧压力变大"]
      },
      {
        id:"wide-pushup",
        title:"宽距俯卧撑",
        keywords:["宽距俯卧撑","宽距","宽距标准俯卧撑"],
        focus:["胸大肌外侧感受","前三角","肱三头辅助"],
        diagram:"起始：手距比标准俯卧撑宽，本周控制在肩宽1.3-1.5倍\n支撑：身体仍保持一条线\n下放：底部让胸部主动发力，不耸肩\n推起：顶端不要完全放松休息，保持胸部张力",
        cautions:["不要做极宽版本","手距过宽容易增加肩前侧压力","这是胸部补充刺激，不是主要进阶动作"]
      },
      {
        id:"deep-pushup",
        title:"标准深幅俯卧撑",
        keywords:["标准深幅俯卧撑","深幅俯卧撑","拉伸俯卧撑","标准俯卧撑深幅版"],
        focus:["胸","前三角","肱三头","底部控制"],
        diagram:"起始：双手垫高，让胸部能比普通地面俯卧撑下降更深\n下放：肩胛保持稳定，底部胸部有拉伸感\n底部：停0.5-1秒，不借反弹\n推起：维持身体一条线，受控回到顶端",
        cautions:["肩前侧不适时立即缩小幅度或改标准俯卧撑","不要在底部松垮肩胛","这是低量胸部补强，不做到力竭"]
      },
      {
        id:"decline-deep-pushup",
        title:"下斜深幅俯卧撑",
        keywords:["下斜深幅俯卧撑","下斜深幅","脚抬高深幅俯卧撑","下斜俯卧撑深幅版"],
        focus:["上胸","胸","前三角","肱三头"],
        diagram:"起始：双脚抬高20-40cm，双手放在俯卧撑架、稳定书本或其他稳固支撑上\n下放：肘部约45度，身体保持一条线，胸部下到明显拉伸\n底部：停0.5-1秒，确认肩前侧没有顶痛\n推起：胸部和手臂发力回到顶端",
        cautions:["支撑物必须稳固，不要使用会滑动或边缘不安全的物体","肩前侧不适时优先改标准深幅俯卧撑或普通标准俯卧撑","它是胸部主刺激变式，不是六艺正式升级路线"]
      },
      {
        id:"standard-pushup",
        title:"俯卧撑",
        keywords:["俯卧撑","标准俯卧撑","徒手俯卧撑"],
        focus:["胸","三头","核心稳定"],
        diagram:"起始：手在肩下或略宽，身体从头到脚保持一条线\n下降：胸口主动靠近地面，肩胛自然回收\n推起：掌根发力推回起始位，核心保持收紧",
        cautions:["全程身体一条线","不要耸肩或塌腰","胸和髋一起移动，不要只点头"]
      },
      {
        id:"close-grip-pushup",
        title:"窄距俯卧撑",
        keywords:["窄距俯卧撑","窄距"],
        focus:["肱三头","胸","核心稳定"],
        diagram:"起始：双手比标准俯卧撑更靠近\n下降：肘更贴近身体两侧，胸口向双手之间下放\n推起：三头和胸共同发力，保持身体一线",
        cautions:["手腕不适先减量或略放宽手距","肘不要外张过多","不要为了次数牺牲躯干稳定"]
      },
      {
        id:"mechanical-drop-pushup",
        title:"机械递减俯卧撑",
        keywords:["机械递减俯卧撑","跪姿俯卧撑递减"],
        focus:["胸","三头","容量补足"],
        diagram:"先做较难版本到接近力竭，再切到更容易的俯卧撑版本继续完成训练量\n常见顺序：标准俯卧撑 -> 跪姿俯卧撑，或下斜/标准 -> 标准/跪姿",
        cautions:["递减后仍要保持动作形态","不要用塌腰或耸肩换次数","肩肘不适时提前停止"]
      },
      {
        id:"pike-pushup",
        title:"下犬式俯卧撑 / Pike Push-up",
        keywords:["下犬式俯卧撑","Pike Push-up","Pike Pushup","派克俯卧撑"],
        focus:["肩前束","肩中束","肱三头","核心稳定"],
        diagram:"起始：双手撑地，髋部抬高，身体呈倒 V\n下降：屈肘让头部朝两手之间下放\n底部：肩部保持主动，不塌肩\n推起：手掌推地回到倒 V 姿势",
        cautions:["动作慢，不要用头去点地","肩不舒服就缩短幅度","核心收紧，避免腰椎塌下去"]
      },
      {
        id:"crow-stand",
        title:"乌鸦式",
        keywords:["乌鸦式","Crow Stand","倒立撑第二式乌鸦式","乌鸦式平衡"],
        focus:["手腕","肩部","肱三头","核心平衡"],
        diagram:"起始：蹲姿，双手撑在身体前方，约肩宽\n前倾：双臂略弯，身体向前倾，双膝贴靠或夹在两肘外侧\n离地：逐步把重心转移到手掌，让双脚离地\n保持：稳定呼吸，用手指压力微调平衡，再控制回落",
        cautions:["不追疲劳，只练平衡和手腕适应","手腕不适时取消","先找平衡点，不要直接向前栽"]
      },
      {
        id:"db-floor-press",
        title:"哑铃地板卧推",
        keywords:["哑铃地板卧推","地板卧推","卧推"],
        focus:["胸","前三角","肱三头"],
        diagram:"起始：仰卧屈膝，哑铃在胸两侧\n推起：向上推到手臂接近伸直\n下降：控制下放，直到大臂轻触地面再推起",
        cautions:["下背自然即可，不要硬拱桥","手腕保持中立","触地后别弹起借力"]
      },
      {
        id:"db-fly",
        title:"哑铃飞鸟",
        keywords:["哑铃飞鸟","飞鸟"],
        focus:["胸部拉伸位感受","胸部夹紧收缩"],
        diagram:"起始：双手在胸上方，肘微屈\n展开：像抱大树一样向两侧打开\n合拢：沿弧线回到胸前上方",
        cautions:["肘角度固定，不要做成卧推","下放不用太深，肩前侧不舒服就收一点","重量宁轻勿重"]
      },
      {
        id:"db-shoulder-press",
        title:"哑铃肩推",
        keywords:["哑铃肩推","肩推"],
        focus:["肩前束","肩中束","肱三头"],
        diagram:"起始：哑铃在耳朵两侧\n推起：向上略向内推\n顶端：不过度耸肩\n下放：控制回到耳侧",
        cautions:["腰不要过度后仰","下巴微收，避免头前伸","肩痛时缩短活动范围"]
      },
      {
        id:"lateral-raise",
        title:"侧平举",
        keywords:["侧平举"],
        focus:["肩中束"],
        diagram:"起始：双手在身体两侧，肘微屈\n抬起：向身体两侧抬到接近肩高\n下放：慢慢回到起始位",
        cautions:["不要借摆动甩上去","手肘略高于手腕更容易找肩","不必刻意抬太高，肩高附近即可"]
      },
      {
        id:"single-arm-lateral-raise",
        title:"单臂侧平举",
        keywords:["单臂侧平举","单侧侧平举"],
        focus:["肩中束","左右侧控制"],
        diagram:"起始：单手持铃或拉力器手柄，身体保持稳定\n抬起：手臂向身体侧方抬到接近肩高\n下放：控制回到起始位，避免身体侧摆借力",
        cautions:["不要用躯干晃动带起重量","保持肩胛稳定，不要耸肩","两侧分别完成，弱侧优先控制动作质量"]
      },
      {
        id:"band-lateral-raise",
        title:"弹力绳侧平举",
        keywords:["弹力绳侧平举","弹力带侧平举","阻力带侧平举"],
        focus:["肩中束","弹力绳持续张力"],
        diagram:"起始：踩住弹力绳，手握绳端在身体侧方\n抬起：沿侧方抬到接近肩高，保持肘微屈\n下放：慢慢回位，不要让弹力绳突然回弹",
        cautions:["确认弹力绳固定稳","不要借身体摆动","张力太大时缩短幅度或换轻阻力"]
      },
      {
        id:"front-raise",
        title:"前平举",
        keywords:["前平举"],
        focus:["肩前束"],
        diagram:"起始：哑铃在大腿前\n抬起：沿身体前方举到肩高附近\n下放：控制回位",
        cautions:["避免惯性甩重","肩前侧紧张时减重量","不要抬到头顶"]
      },
      {
        id:"leg-raise",
        title:"仰卧举腿",
        keywords:["仰卧举腿"],
        focus:["下腹控制","髋屈控制"],
        diagram:"起始：仰卧，双腿伸直或微屈\n上抬：腹部收紧，把双腿抬到接近垂直\n下放：慢慢下放到腰仍能贴住地面的范围",
        cautions:["腰离地太多就缩短下放幅度","不要甩腿借力","下放越慢越能练到控制"]
      },
      {
        id:"reverse-crunch",
        title:"反向卷腹",
        keywords:["反向卷腹"],
        focus:["下腹卷动","骨盆后倾"],
        diagram:"起始：仰卧屈膝，骨盆保持可控\n卷起：膝向胸口方向收，小幅度卷起骨盆\n回位：慢慢放回，不要让腰猛地砸回地面",
        cautions:["重点是骨盆卷动，不是大幅甩腿","动作范围小也有效","腰不适时先减少次数和幅度"]
      },
      {
        id:"short-plank",
        title:"短平板支撑",
        keywords:["短平板支撑"],
        focus:["核心稳定","抗伸展"],
        diagram:"起始：前臂撑地，身体成一条线\n保持：收紧腹部和臀部，短时间高质量维持\n结束：保持控制，不要突然塌腰落地",
        cautions:["短时间也要保持标准姿势","腰酸明显时立刻停下调整","不要屏气硬撑"]
      },
      {
        id:"plank",
        title:"平板支撑",
        keywords:["平板支撑"],
        focus:["核心稳定","抗伸展"],
        diagram:"起始：前臂撑地，肩在肘上方，身体从头到脚一线\n保持：腹部、臀部同时收紧，稳定呼吸\n结束：膝盖先落地，再放松身体",
        cautions:["不要塌腰或撅臀","肩膀不要耸到耳朵旁","宁可缩短时间，也不要靠变形硬撑"]
      },
      {
        id:"side-plank",
        title:"侧桥",
        keywords:["侧桥","侧平板","侧向平板支撑"],
        focus:["侧腹","抗侧屈","肩胛稳定"],
        diagram:"起始：侧身前臂撑地，双脚叠放或前后错开\n撑起：让肩、髋、脚形成一条线\n保持：侧腹发力，骨盆不要向下掉",
        cautions:["支撑肩不舒服时缩短时间","骨盆不要前后转动","先做短组数，保证左右侧质量一致"]
      },
      {
        id:"dead-bug",
        title:"死虫",
        keywords:["死虫","Dead Bug"],
        focus:["核心稳定","抗伸展","上下肢协调"],
        diagram:"起始：仰卧，手臂朝上，髋膝约 90 度\n伸展：对侧手脚慢慢向远处伸直\n回位：腰背保持贴地，回到起始位后换边",
        cautions:["腰离地就缩短伸展幅度","动作越慢越有效","不要为了伸得远而失去骨盆控制"]
      },
      {
        id:"crunch",
        title:"卷腹",
        keywords:["卷腹","Crunch"],
        focus:["腹直肌","上腹卷动"],
        diagram:"起始：仰卧屈膝，手轻放头侧或胸前\n卷起：上背离地，肋骨向骨盆靠近\n回位：控制下放，不要用脖子猛拉",
        cautions:["不要拉脖子","下背保持自然贴近地面","顶端短暂停顿再下放"]
      },
      {
        id:"russian-twist",
        title:"俄罗斯转体",
        keywords:["俄罗斯转体"],
        focus:["腹斜肌","抗旋转控制"],
        diagram:"起始：坐姿，躯干微后仰，核心收紧\n转体：胸口带动躯干左右旋转\n回正：每次转动都保持腰背稳定，不要只甩手",
        cautions:["腰不舒服时缩小幅度或双脚落地","不要靠手臂快速甩动","保持呼吸，不要憋气"]
      },
      {
        id:"pullup",
        title:"引体向上",
        keywords:["引体向上","标准引体向上","引体","正手引体"],
        focus:["背阔肌","圆肌","肱二头"],
        diagram:"起始：正握横杆，手距约肩宽或略宽，双脚离地\n准备：身体绷紧，肩部收紧，从几乎伸直但不完全放松的手臂开始\n拉起：拉到下巴过杆，顶部短暂停顿\n下放：平稳下降，不摆动，不用惯性",
        cautions:["不要用摆动或惯性补次数","训练组优先动作质量，不按最大次数硬冲","升级仍以严格标准引体次数为准"]
      },
      {
        id:"horizontal-pullup",
        title:"水平引体向上",
        keywords:["水平引体向上","水平引体","高低桌水平引体","高低桌水平引体或水平引体向上"],
        focus:["上背","背阔肌","肱二头","肩胛控制"],
        diagram:"起始：找到稳固桌沿、低杠或类似可抓握物，身体在下方绷紧，脚跟触地\n拉起：让身体整体上移，胸部靠近支撑物\n顶部：停顿并夹背\n下放：有控制地回到起始位",
        cautions:["支撑物必须稳，不要抓会移动的桌沿","不要塌腰或耸肩拉","本周用于补背部训练量，不做到力竭"]
      },
      {
        id:"eccentric-pullup",
        title:"离心引体向上",
        keywords:["离心引体向上","引体离心"],
        focus:["背阔肌","肱二头","离心控制"],
        diagram:"起始：借助跳起或垫脚到引体顶端\n下降：用 3–5 秒慢慢下放到手臂接近伸直\n重置：脚落地后重新进入顶端，不要连续乱摆",
        cautions:["不要从顶端直接掉下去","肩肘不适时减少离心时间","每次重置后再开始下一次"]
      },
      {
        id:"pull-up-hold",
        title:"引体向上顶峰停留",
        keywords:["引体向上顶峰停留","顶峰停留引体","引体顶峰停留"],
        focus:["背阔肌","肩胛下沉","顶端控制"],
        diagram:"起始：拉到引体向上顶端或借助踏台到顶端\n保持：下巴接近或超过杠，肩胛下沉，胸口靠近杠\n结束：受控下放或脚落地重置",
        cautions:["不要耸肩硬卡在顶端","保持下巴微收，不要仰头凑杠","无法稳定停留时先缩短秒数"]
      },
      {
        id:"pullup-or-band-pulldown",
        displayName:"引体向上或弹力绳高位下拉",
        title:"引体向上/弹力绳高位下拉",
        keywords:["引体向上/弹力绳高位下拉","引体向上/弹力绳下拉"],
        focus:["背阔肌","肩胛下沉"],
        diagram:"组合项：能做引体时优先做引体向上；需要降阶时改做弹力绳高位下拉\n两者都先完成肩胛下沉，再让肘向下向后带",
        cautions:["不要把两个动作都算成同一组额外加量","当天疲劳高时选择弹力绳版本","腰不要后仰借力"]
      },
      {
        id:"scapular-pull",
        title:"肩胛引体 / 沉肩悬垂",
        keywords:["肩胛引体/沉肩悬垂","肩胛引体","沉肩悬垂"],
        focus:["肩胛下沉","背阔肌启动","下斜方肌"],
        diagram:"起始：双手悬垂，手臂保持伸直\n下沉：不弯肘，把肩膀从耳朵旁拉远\n顶端：胸口微微抬起，背部有发力感\n回位：控制肩胛上提回到悬垂",
        cautions:["不要做成半个引体向上","全程手臂尽量伸直","先小幅度找背阔发力"]
      },
      {
        id:"single-arm-db-row",
        title:"单臂哑铃划船",
        keywords:["单臂哑铃划船","单臂划船"],
        focus:["背阔肌","中下斜方肌","菱形肌"],
        diagram:"起始：一侧手膝或手扶稳定支撑，另一手持哑铃\n拉起：肘向后向髋方向带，背部夹紧\n下放：肩胛前伸，受控回到底部",
        cautions:["不要耸肩拉","不要把动作做成手臂弯举","躯干不要跟着大幅扭转"]
      },
      {
        id:"bent-over-db-row",
        title:"俯身双哑铃划船",
        keywords:["俯身双哑铃划船","双哑铃划船"],
        focus:["背阔肌","中下斜方肌","下背等长稳定"],
        diagram:"起始：髋折叠俯身，双手持哑铃，脊柱中立\n拉起：双肘向后向髋方向带\n下放：保持背部稳定，控制哑铃回到起始位",
        cautions:["下背不稳时先减重量","不要用躯干猛甩哑铃","胸口保持打开，脖子放松"]
      },
      {
        id:"band-row",
        title:"弹力绳划船",
        keywords:["弹力绳划船","弹力带划船","阻力带划船"],
        focus:["背阔肌","菱形肌","肩胛后缩"],
        diagram:"起始：弹力绳固定在身前，双手握住绳端\n拉起：肩胛后缩，肘向后贴近身体带动\n回位：控制弹力绳回弹，保持胸口打开",
        cautions:["确认弹力绳固定稳","不要耸肩拉","回位不要完全松掉张力"]
      },
      {
        id:"lat-pulldown-band",
        title:"弹力绳高位下拉",
        keywords:["弹力绳高位下拉","弹力绳下拉","高位下拉"],
        focus:["背阔肌","肩胛下沉"],
        diagram:"起始：绳固定高处，双手抓绳\n下拉：肘向下向后带，拉向锁骨或上胸\n回位：慢慢放回",
        cautions:["别用腰猛后仰借力","先想肩胛下沉再拉肘","回位别松掉张力"]
      },
      {
        id:"band-straight-arm-pulldown",
        title:"弹力绳直臂下拉",
        keywords:["弹力绳直臂下拉","直臂下拉"],
        focus:["背阔肌","肩胛下沉","核心稳定"],
        diagram:"起始：弹力绳固定高处，双臂伸直或微屈\n下拉：手臂沿弧线向大腿方向压下\n底部：背阔收紧，胸口保持打开\n回位：控制弹力绳回到高处",
        cautions:["不要弯肘做成下压","别用腰后仰借力","重量宁轻，先找背阔收缩"]
      },
      {
        id:"band-face-pull",
        title:"弹力绳面拉",
        keywords:["弹力绳面拉","面拉","弹力带面拉"],
        focus:["后束","中下斜方肌","肩胛稳定"],
        diagram:"起始：弹力绳固定在脸部高度附近，双手握绳\n拉起：手向脸两侧拉开，肘外展，肩胛后缩\n回位：受控放回，保持张力",
        cautions:["不要耸肩","不要用下背后仰代偿","重量过大容易变成摆动"]
      },
      {
        id:"reverse-fly",
        title:"俯身反向飞鸟",
        keywords:["俯身反向飞鸟","反向飞鸟","后束飞鸟"],
        focus:["后束","菱形肌","肩胛稳定"],
        diagram:"起始：髋折叠俯身，双臂自然下垂，肘微屈\n打开：双臂向身体两侧抬起，像展开翅膀\n下放：控制回到起始位",
        cautions:["不要耸肩","重量宁轻勿重","保持躯干稳定，不要靠摆动甩起"]
      },
      {
        id:"db-curl",
        title:"哑铃弯举",
        keywords:["哑铃弯举"],
        focus:["肱二头"],
        diagram:"起始：双手持哑铃，掌心向前或自然旋转\n弯举：上臂尽量固定，前臂向上卷起\n下放：控制回到底部，不要完全放松张力",
        cautions:["不要摆腰借力","手腕别后折","顶端停顿一下会更容易找到发力"]
      },
      {
        id:"hammer-curl",
        title:"锤式弯举",
        keywords:["锤式弯举"],
        focus:["肱肌","肱桡肌","肱二头辅助"],
        diagram:"起始：双手持哑铃，掌心相对\n弯举：保持锤式握法向上卷起\n下放：控制回到底部，保持肘部位置稳定",
        cautions:["不要摆腰借力","肘不要向前飘太多","重量过大时容易变成甩动"]
      },
      {
        id:"band-curl",
        title:"弹力绳弯举",
        keywords:["弹力绳弯举","弹力带弯举","阻力带弯举"],
        focus:["肱二头","弹力绳持续张力"],
        diagram:"起始：双脚踩住弹力绳，双手握住绳端，肘贴近身体两侧\n弯举：上臂尽量固定，前臂向上卷起\n下放：受控回到底部，保持弹力绳仍有张力",
        cautions:["确认脚下固定稳","不要摆腰借力","张力太大时换轻阻力或缩短站距"]
      },
      {
        id:"triceps-overhead",
        title:"过顶哑铃臂屈伸",
        keywords:["过顶哑铃臂屈伸","臂屈伸"],
        focus:["肱三头长头"],
        diagram:"起始：哑铃举过头顶，肘朝前\n下放：前臂向后折叠\n推起：伸肘回到头顶",
        cautions:["肘尽量别外张太开","核心收紧避免下背代偿","肩不舒服时先减重"]
      },
      {
        id:"goblet-squat",
        title:"哑铃杯式深蹲",
        keywords:["哑铃杯式深蹲","杯式深蹲","深蹲"],
        focus:["股四头","臀","核心"],
        diagram:"起始：哑铃抱胸前，脚略宽于肩\n下蹲：臀向后下坐，膝盖跟脚尖同向\n站起：全脚掌发力站回",
        cautions:["不要塌腰含胸","膝盖不要内扣","蹲不深先保证稳定和中立位"]
      },
      {
        id:"bulgarian-split-squat",
        title:"保加利亚分腿蹲",
        keywords:["保加利亚分腿蹲","分腿蹲"],
        focus:["股四头","臀","单腿稳定"],
        diagram:"起始：后脚搭在凳子或固定支撑上，前脚站稳\n下降：前腿屈膝下蹲，躯干略前倾\n底部：前脚全脚掌踩稳，膝盖跟脚尖同向\n站起：前腿发力站回",
        cautions:["前脚别站太近，膝盖压力会变大","先徒手找平衡再加哑铃","不要用后腿猛蹬"]
      },
      {
        id:"rdl",
        title:"哑铃罗马尼亚硬拉",
        keywords:["哑铃罗马尼亚硬拉","罗马尼亚硬拉","硬拉"],
        focus:["腘绳肌","臀","下背等长稳定"],
        diagram:"起始：双手持铃站立\n下放：髋向后折叠，哑铃贴近大腿向下\n底部：感到大腿后侧拉伸\n起身：夹臀伸髋站起",
        cautions:["重点是髋折叠，不是弯腰找地","背部保持中立","下放到拉伸明显即可，不必强求更低"]
      },
      {
        id:"db-calf-raise",
        title:"哑铃提踵",
        keywords:["哑铃提踵","提踵"],
        focus:["腓肠肌","比目鱼肌","脚踝稳定"],
        diagram:"起始：手持哑铃站稳，脚掌踩实\n上抬：脚跟向上抬到最高点\n顶端：小腿收紧，停 1 秒\n下放：控制脚跟回落，保持平衡",
        cautions:["不要快速弹跳","顶峰停顿比追重量更重要","需要时扶墙保持稳定"]
      },
      {
        id:"scapular-pushup",
        title:"肩胛俯卧撑",
        keywords:["肩胛俯卧撑","肩胛撑","肩胛支撑"],
        focus:["肩胛稳定","前锯肌","胸肩热身"],
        diagram:"起始：直臂俯卧撑支撑，身体保持一条线\n下沉：手臂不弯，让肩胛自然靠近\n推远：把地面推远，肩胛前伸，背上方微微拱起\n回位：保持核心稳定，节奏慢而可控",
        cautions:["全程不要屈肘做成小俯卧撑","腰不要塌，臀不要翘","只做肩胛活动，幅度宁小勿乱"]
      },
      {
        id:"shoulder-circles",
        title:"肩绕环",
        keywords:["肩绕环","肩部绕环","肩关节绕环"],
        focus:["肩关节活动度","肩胛热身"],
        diagram:"站姿或跪姿保持躯干稳定\n肩膀带动手臂做小到中等幅度绕环\n先向前绕，再向后绕，保持呼吸自然",
        cautions:["不要用腰背大幅摆动代偿","肩前侧夹痛时缩小幅度","热身动作不追求速度"]
      },
      {
        id:"bodyweight-squat",
        title:"标准深蹲",
        keywords:["标准深蹲","徒手深蹲","深蹲","全深蹲"],
        focus:["股四头","臀","髋膝踝协调"],
        diagram:"起始：双脚约肩宽或略宽，脚尖略微外转\n下蹲：背部保持挺直，髋和膝同时弯曲\n底部：有控制地下到足够深，大腿后侧接近小腿\n站起：只靠腿部力量站起，不用摇晃反弹",
        cautions:["膝盖不要内扣","脚跟不要抬起","窄距深蹲不稳时用它作为安全回退"]
      },
      {
        id:"close-squat",
        title:"窄距深蹲",
        keywords:["窄距深蹲","窄站距深蹲","窄距深蹲测试"],
        focus:["股四头","臀","踝关节活动度"],
        diagram:"起始：双脚脚跟相碰或非常接近，脚尖微微外转，双臂前伸帮助平衡\n下蹲：胸部逐渐接近大腿，脚跟保持贴地\n底部：膝盖不内扣，身体不后倒\n站起：从底部稳定站回",
        cautions:["脚跟抬起、膝盖内扣或身体后倒时退回标准深蹲","先用慢速和小幅度建立控制","不要为了到底而牺牲膝踝稳定"]
      },
      {
        id:"offset-squat",
        title:"偏重深蹲",
        keywords:["偏重深蹲","偏重深蹲预备","第七式偏重深蹲"],
        focus:["股四头","臀","单腿稳定","平衡协调"],
        diagram:"起始：一只脚踩地，另一只脚的脚跟放在前方支撑物上\n下蹲：主力腿承担大部分负荷，辅助腿只帮助平衡\n底部：短暂停顿，保持脚跟贴地和身体控制\n站起：主力腿发力回到起始位",
        cautions:["支撑物从稳定低物开始，不必一开始就用球","前方支撑腿不能承担主要发力","本周只做预备探索，平衡明显差时取消"]
      },
      {
        id:"assisted-single-leg-half-squat",
        title:"辅助单腿半深蹲",
        keywords:["辅助单腿半深蹲","单腿半深蹲","扶墙单腿半深蹲"],
        focus:["股四头","臀","单腿稳定"],
        diagram:"起始：单脚站稳，手扶墙或门框保持平衡\n下降：慢慢屈膝屈髋，下到能控制的半程深度\n站起：前脚全脚掌发力，膝盖保持稳定\n换边：左右侧分别完成，不抢速度",
        cautions:["不要追求极限深度","膝盖不要左右晃或内扣","扶手只辅助平衡，不要把自己拉起来"]
      },
      {
        id:"assisted-single-leg-squat-box",
        title:"辅助单腿深蹲到箱/椅",
        keywords:["辅助单腿深蹲到箱/椅","辅助单腿深蹲到箱","辅助单腿深蹲到椅","单腿深蹲到箱","箱式单腿深蹲"],
        focus:["股四头","臀","单腿稳定"],
        diagram:"起始：站在箱或椅前，单脚站稳，另一腿向前轻伸\n下降：慢慢坐向箱面，只轻触不放松\n站起：站立腿发力推回，保持膝盖跟脚尖同向\n辅助：需要时扶墙或门框控制平衡",
        cautions:["箱子要稳，不要滑动","触箱后不要整个人塌坐","膝盖疼或晃动明显时升高箱面"]
      },
      {
        id:"short-bridge",
        title:"臀桥 / 短桥",
        keywords:["臀桥","短桥","臀桥或短桥"],
        focus:["臀","腘绳肌","脊柱后侧链"],
        diagram:"起始：仰卧屈膝，脚掌踩地，手臂放身体两侧\n抬起：收紧臀部，把髋部抬到肩、髋、膝接近一线\n顶端：停顿一瞬间，感受臀部发力\n下放：慢慢回到地面，不要砸下去",
        cautions:["不要用腰猛拱代替伸髋","膝盖保持稳定不要外翻内扣","顶端肋骨不要过度外翻"]
      },
      {
        id:"table-bridge",
        title:"直桥",
        keywords:["直桥预备/桌桥","直桥预备","桌桥","直桥"],
        focus:["脊柱后侧链","肩伸展","臀","手臂支撑"],
        diagram:"起始：坐姿，双腿伸直，双手撑在髋部两侧\n抬起：手掌下压，手臂绷紧，把髋部向上推到双腿和躯干成一条线\n顶部：看向上方，身体由手掌和脚跟支撑\n下放：受控回到起始位",
        cautions:["肩腕无不适再增加次数","标准版本困难时先缩短力臂或弯腿","腰部不适时退回短桥"]
      },
      {
        id:"high-low-bridge",
        title:"高低桥",
        keywords:["高低桥","桥第三式高低桥"],
        focus:["脊柱后侧链","肩胸活动度","手腕支撑","桥进阶"],
        diagram:"起始：找一个约膝盖高度或略高的稳固支撑物，身体向后躺在支撑物上，双脚踩地\n手位：双手放在头部两侧，手指朝脚\n推起：用手和腿推起髋部，让背部形成弧形\n完成：不要求手臂完全伸直，先以控制和舒适为主",
        cautions:["支撑物越高越容易，先从更容易的高度开始","腰部不适时退回直桥","不要强行压到手腕或肩部疼痛位置"]
      },
      {
        id:"hanging-knee-raise",
        title:"悬垂屈膝举腿",
        keywords:["悬垂屈膝举腿","悬垂举膝","屈膝举腿","悬垂屈膝"],
        focus:["下腹控制","髋屈控制","握力"],
        diagram:"起始：双手抓住高过头顶的横杆，身体自然悬垂，肩部保持收紧\n上举：平稳抬膝到骨盆高度，大腿约与地面平行\n顶部：腹部收紧并短暂停顿\n下放：控制下降到身体伸展",
        cautions:["不要完全挂在关节上","不摆动，不甩腿","握力不足或动作变形时改仰卧举腿"]
      },
      {
        id:"dead-hang-grip",
        title:"悬垂抓握",
        keywords:["悬垂抓握","悬垂","死悬垂","抓握悬垂"],
        focus:["握力","肩胛稳定","前臂"],
        diagram:"起始：双手握杠，脚离地或轻触地面减重\n保持：肩膀远离耳朵，身体稳定，呼吸自然\n结束：脚先落地，再松手退出",
        cautions:["不要耸肩挂死","手掌疼痛或肘肩不适时缩短时间","不要从杠上突然跳落"]
      },
      {
        id:"hip-circles",
        title:"髋部环绕",
        keywords:["髋部环绕","髋关节环绕","髋绕环"],
        focus:["髋关节活动度","热身"],
        diagram:"站姿双脚踩稳，双手可扶髋\n骨盆带动髋部做小幅环绕\n左右方向都做，逐渐找到顺畅范围",
        cautions:["不要用腰椎大幅扭转代偿","动作保持慢而均匀","有髋部夹痛时缩小幅度"]
      },
      {
        id:"ankle-mobility",
        title:"踝关节活动",
        keywords:["踝关节活动","踝活动","踝关节活动度"],
        focus:["踝关节活动度","小腿","深蹲准备"],
        diagram:"进入半跪或弓步位，前脚全脚掌踩稳\n膝盖沿脚尖方向缓慢向前移动\n回到起始位，重复几次后换边",
        cautions:["脚跟不要离地","膝盖不要向内扣","只做活动度，不要压到疼痛"]
      },
      {
        id:"chest-stretch",
        title:"胸小肌/胸大肌拉伸",
        keywords:["胸小肌/胸大肌拉伸","胸小肌拉伸","胸大肌拉伸","胸部拉伸"],
        focus:["胸大肌","胸小肌","肩前侧放松"],
        diagram:"前臂或手掌扶在墙边，肩膀放松\n身体慢慢向外转开，找到胸前侧拉伸感\n保持稳定呼吸，再缓慢退出换边",
        cautions:["不要把肩顶到疼痛位置","只要拉伸感，不追求越痛越好","肩前侧不适时降低手臂高度"]
      },
      {
        id:"lat-stretch",
        title:"背阔肌拉伸",
        keywords:["背阔肌拉伸","背阔拉伸"],
        focus:["背阔肌","肩背活动度"],
        diagram:"双手扶墙、桌沿或固定支撑\n髋部向后坐，胸口慢慢向下沉\n在腋下到背侧找到拉伸感，保持呼吸",
        cautions:["不要压到肩关节刺痛","腰不要塌得太夸张","两侧分别做时注意左右差异"]
      },
      {
        id:"hip-flexor-stretch",
        title:"髋屈肌拉伸",
        keywords:["髋屈肌拉伸","髋屈肌放松","髂腰肌拉伸"],
        focus:["髋屈肌","髂腰肌","股直肌"],
        diagram:"半跪姿，前脚踩稳，后膝垫软物\n骨盆轻微后倾，身体整体向前移动一点\n在后侧髋前方找到拉伸感，保持呼吸后换边",
        cautions:["不要用塌腰换幅度","膝盖不舒服时垫厚一点","只保持拉伸感，不要弹震"]
      },
      {
        id:"bird-dog",
        title:"鸟狗",
        keywords:["鸟狗","Bird Dog"],
        focus:["核心稳定","臀","肩胛稳定"],
        diagram:"起始：四点跪姿，双手在肩下，双膝在髋下\n伸展：对侧手脚同时向远处伸直\n停顿：骨盆保持水平，腰不塌\n回位：慢慢收回，再换另一侧",
        cautions:["不要为了抬高腿而塌腰","动作越慢越能练核心稳定","骨盆左右晃动明显就缩短幅度"]
      },
      {
        id:"adductor-stretch",
        title:"大腿内侧拉伸 / 放松",
        keywords:["大腿内侧放松拉伸","大腿内侧拉伸","大腿内侧轻度放松","大腿内侧"],
        focus:["内收肌","髋部活动度","恢复"],
        diagram:"起始：进入侧向或侧卧大腿内侧拉伸位\n拉伸：慢慢打开髋部，找到大腿内侧拉伸感\n保持：稳定呼吸 30–40 秒\n回位：缓慢退出，不要弹震",
        cautions:["只要拉伸感，不追求疼痛","酸痛明显时减小幅度","两侧都做，注意左右差异"]
      },
      {
        id:"brisk-walk",
        title:"快走",
        keywords:["快走"],
        focus:["恢复","循环","低强度有氧"],
        diagram:"保持轻微气喘但能说话的节奏，步幅自然，手臂轻微摆动\n结束前逐渐放慢，不要突然停下",
        cautions:["恢复日不要做成高强度冲刺","膝踝不适时降低速度","保持能稳定呼吸的强度"]
      },
      {
        id:"walk",
        title:"散步",
        keywords:["散步"],
        focus:["恢复","循环","放松"],
        diagram:"保持轻松步速，呼吸自然，身体放松\n适合休息日或训练后作为低压力活动",
        cautions:["不要为了补量走到疲劳明显","脚底或膝盖不适时减少时长","天气或路面差时优先安全"]
      },
      {
        id:"upper-body-stretch",
        title:"胸、背、肩拉伸",
        keywords:["胸、背、肩拉伸","胸、背、髋部拉伸","肩背拉伸","肩部轻拉伸"],
        focus:["胸背肩活动度","恢复"],
        diagram:"围绕胸、背、肩做轻柔拉伸，每个方向保持稳定呼吸\n需要髋部放松时另加髋屈肌或内收肌拉伸",
        cautions:["拉伸不要弹震","只要拉伸感，不追求疼痛","肩前侧不适时缩小幅度"]
      },
      {
        id:"full-body-stretch",
        title:"全身拉伸",
        keywords:["全身拉伸","全身轻拉伸"],
        focus:["全身恢复","活动度"],
        diagram:"按肩背、髋、腿后侧、内侧等部位依次轻柔拉伸\n每个动作保持稳定呼吸，整体以恢复为主",
        cautions:["不要把恢复拉伸做成高强度训练","酸痛明显的部位缩短时间","出现刺痛或麻木立即停止"]
      },
      {
        id:"general-stretch",
        title:"拉伸",
        keywords:["拉伸","通用拉伸"],
        focus:["恢复","活动度"],
        diagram:"缓慢进入拉伸位，保持稳定呼吸，再缓慢退出\n具体部位按当天计划文字执行",
        cautions:["不要弹震","有疼痛而不是拉伸感时立即停","训练后拉伸以放松为主"]
      }
    ];

    const EXERCISE_GIF_MAP = {
      "肩胛引体/沉肩悬垂": { gif:"custom_scapular_pull.gif", label:"肩胛引体 / 沉肩悬垂", note:"现成动作 GIF，用于参考手臂伸直时肩胛下沉和回放的轨迹。", sourceUrl:"https://loadmuscle.com/exercises/scapular-pull-up", sourceLabel:"素材来源：LoadMuscle" },
      "肩胛引体": { gif:"custom_scapular_pull.gif", label:"肩胛引体 / 沉肩悬垂", note:"现成动作 GIF，用于参考手臂伸直时肩胛下沉和回放的轨迹。", sourceUrl:"https://loadmuscle.com/exercises/scapular-pull-up", sourceLabel:"素材来源：LoadMuscle" },
      "沉肩悬垂": { gif:"custom_scapular_pull.gif", label:"肩胛引体 / 沉肩悬垂", note:"现成动作 GIF，用于参考手臂伸直时肩胛下沉和回放的轨迹。", sourceUrl:"https://loadmuscle.com/exercises/scapular-pull-up", sourceLabel:"素材来源：LoadMuscle" },
      "弹力绳直臂下拉": { gif:"custom_band_straight_arm_pulldown.gif", label:"弹力绳直臂下拉", note:"现成动作 GIF，用于参考直臂下拉轨迹和背阔发力。", sourceUrl:"https://loadmuscle.com/exercises/band-straight-arm-pulldown", sourceLabel:"素材来源：LoadMuscle" },
      "弹力绳下拉": { gif:"0983.gif", label:"近似替代图示：弹力绳高位下拉", note:"计划里的“弹力绳下拉”按高位下拉处理，重点看先沉肩再把肘向下带。" },
      "保加利亚分腿蹲": { gif:"custom_bulgarian_split_squat.gif", label:"保加利亚分腿蹲", note:"现成动作 GIF，用于参考后脚抬高、前腿主导下蹲和站起的轨迹。", sourceUrl:"https://loadmuscle.com/exercises/bulgarian-split-squat", sourceLabel:"素材来源：LoadMuscle" },
      "哑铃提踵": { gif:"custom_dumbbell_calf_raise.gif", label:"哑铃提踵", note:"现成动作 GIF，用于参考脚跟抬起、顶峰停顿和受控下放。", sourceUrl:"https://loadmuscle.com/exercises/dumbbell-standing-calf-raise", sourceLabel:"素材来源：LoadMuscle" },
      "鸟狗": { gif:"bird_dog.gif", label:"鸟狗", note:"现成动作 GIF，用于参考对侧手脚伸展和骨盆稳定。", sourceUrl:"https://tenor.com/view/bird-dog-gif-27559649", sourceLabel:"素材来源：Tenor" },
      "下犬式俯卧撑": { gif:"pike_push_up.webp", label:"下犬式俯卧撑 / Pike Push-up", note:"现成动作图，用于参考倒 V 姿势下的肩推动作轨迹。", sourceUrl:"https://loadmuscle.com/exercises/pike-push-up", sourceLabel:"素材来源：LoadMuscle" },
      "Pike Push-up": { gif:"pike_push_up.webp", label:"下犬式俯卧撑 / Pike Push-up", note:"现成动作图，用于参考倒 V 姿势下的肩推动作轨迹。", sourceUrl:"https://loadmuscle.com/exercises/pike-push-up", sourceLabel:"素材来源：LoadMuscle" },
      "乌鸦式": { path:"每周训练json/2026.6.15-2026.6.21_六艺动作图解_assets/image00693.jpeg", label:"乌鸦式准备", note:"平衡图见动作图解 md 中 image00694.jpeg。", sourceLabel:"本地图解：2026.6.15-2026.6.21 六艺动作图解" },
      "大腿内侧放松拉伸": { gif:"adductor_stretch.webp", label:"大腿内侧拉伸", note:"现成动作图，用于参考内收肌拉伸姿势。", sourceUrl:"https://loadmuscle.com/exercises/standing-wide-knees-adductor-stretch", sourceLabel:"素材来源：LoadMuscle" },
      "大腿内侧拉伸": { gif:"adductor_stretch.webp", label:"大腿内侧拉伸", note:"现成动作图，用于参考内收肌拉伸姿势。", sourceUrl:"https://loadmuscle.com/exercises/standing-wide-knees-adductor-stretch", sourceLabel:"素材来源：LoadMuscle" },
      "大腿内侧轻度放松": { gif:"adductor_stretch.webp", label:"大腿内侧拉伸", note:"现成动作图，用于参考内收肌拉伸姿势。", sourceUrl:"https://loadmuscle.com/exercises/standing-wide-knees-adductor-stretch", sourceLabel:"素材来源：LoadMuscle" },
      "快走": { gif:"marching_on_spot.webp", label:"快走 / 原地踏步参考", note:"快走没有固定器械轨迹，这里用原地踏步动作图作节奏和姿态参考。", sourceUrl:"https://loadmuscle.com/exercises/marching-on-spot", sourceLabel:"素材来源：LoadMuscle" },
      "散步": { gif:"marching_on_spot.webp", label:"散步 / 原地踏步参考", note:"散步没有固定器械轨迹，这里用原地踏步动作图作节奏和姿态参考。", sourceUrl:"https://loadmuscle.com/exercises/marching-on-spot", sourceLabel:"素材来源：LoadMuscle" },
      "胸、背、肩拉伸": { gif:"standing_back_rotation_stretch.webp", label:"胸背肩拉伸参考", note:"现成动作图，用于参考上肢和躯干拉伸节奏；髋部拉伸请按文字提示补充。", sourceUrl:"https://loadmuscle.com/exercises/standing-reach-up-back-rotation-stretch", sourceLabel:"素材来源：LoadMuscle" },
      "胸、背、髋部拉伸": { gif:"standing_back_rotation_stretch.webp", label:"胸背拉伸参考", note:"现成动作图，用于参考上肢和躯干拉伸节奏；髋部拉伸请按文字提示补充。", sourceUrl:"https://loadmuscle.com/exercises/standing-reach-up-back-rotation-stretch", sourceLabel:"素材来源：LoadMuscle" },
      "肩背拉伸": { gif:"standing_back_rotation_stretch.webp", label:"肩背拉伸参考", note:"现成动作图，用于参考肩背活动和躯干旋转。", sourceUrl:"https://loadmuscle.com/exercises/standing-reach-up-back-rotation-stretch", sourceLabel:"素材来源：LoadMuscle" },
      "肩部轻拉伸": { gif:"standing_back_rotation_stretch.webp", label:"肩背拉伸参考", note:"现成动作图，用于参考肩背活动和躯干旋转。", sourceUrl:"https://loadmuscle.com/exercises/standing-reach-up-back-rotation-stretch", sourceLabel:"素材来源：LoadMuscle" },
      "全身轻拉伸": { gif:"standing_back_rotation_stretch.webp", label:"全身轻拉伸参考", note:"现成动作图，用于参考轻量拉伸节奏；不同部位可按计划文字分开做。", sourceUrl:"https://loadmuscle.com/exercises/standing-reach-up-back-rotation-stretch", sourceLabel:"素材来源：LoadMuscle" },
      "全身拉伸": { gif:"standing_back_rotation_stretch.webp", label:"全身拉伸参考", note:"现成动作图，用于参考轻量拉伸节奏；不同部位可按计划文字分开做。", sourceUrl:"https://loadmuscle.com/exercises/standing-reach-up-back-rotation-stretch", sourceLabel:"素材来源：LoadMuscle" },
      "拉伸": { gif:"standing_back_rotation_stretch.webp", label:"通用拉伸参考", note:"现成动作图，用于参考轻量拉伸节奏；具体部位按计划文字执行。", sourceUrl:"https://loadmuscle.com/exercises/standing-reach-up-back-rotation-stretch", sourceLabel:"素材来源：LoadMuscle" },
      "肩胛俯卧撑": { gif:"custom_scapular_pushup.gif", label:"肩胛俯卧撑", note:"真实动作 GIF，用于参考直臂支撑时肩胛前伸和回收。", sourceUrl:"https://loadmuscle.com/exercises/scapula-push-up", sourceLabel:"素材来源：LoadMuscle" },
      "肩绕环": { gif:"custom_shoulder_circles.gif", label:"肩绕环", note:"真实动作 GIF，用于参考热身时肩关节绕环节奏。", sourceUrl:"https://loadmuscle.com/exercises/shoulder-circle", sourceLabel:"素材来源：LoadMuscle" },
      "肩部绕环": { gif:"custom_shoulder_circles.gif", label:"肩绕环", note:"真实动作 GIF，用于参考热身时肩关节绕环节奏。", sourceUrl:"https://loadmuscle.com/exercises/shoulder-circle", sourceLabel:"素材来源：LoadMuscle" },
      "标准深幅俯卧撑": { gif:"0662.gif", label:"标准俯卧撑轨迹参考", note:"深幅版本无独立配图；沿用标准俯卧撑轨迹，差异靠文字说明体现双手垫高和更深下放。" },
      "下斜深幅俯卧撑": { path:"每周训练json/2026.6.15-2026.6.21_六艺动作图解_assets/image00548.jpeg", label:"俯卧撑动作幅度控制参考", note:"原图解没有专属下斜深幅配图；复用动作幅度控制图，文字说明区分脚抬高和深幅执行。", sourceLabel:"本地图解：2026.6.15-2026.6.21 六艺动作图解" },
      "徒手深蹲": { gif:"custom_bodyweight_squat.gif", label:"标准深蹲 / 徒手深蹲", note:"真实动作 GIF，用于参考标准深蹲的下蹲和站起轨迹。", sourceUrl:"https://loadmuscle.com/exercises/air-squat", sourceLabel:"素材来源：LoadMuscle" },
      "标准深蹲": { gif:"custom_bodyweight_squat.gif", label:"标准深蹲 / 徒手深蹲", note:"真实动作 GIF，用于参考标准深蹲的下蹲和站起轨迹。", sourceUrl:"https://loadmuscle.com/exercises/air-squat", sourceLabel:"素材来源：LoadMuscle" },
      "窄距深蹲": { gif:"custom_close_squat.gif", label:"窄距深蹲", note:"真实动作 GIF，演示窄站距深蹲轨迹；计划中按徒手版本执行。", sourceUrl:"https://oss.exercisedb.dev/api/v1/exercises/search?search=narrow%20squat", sourceLabel:"素材来源：ExerciseDB" },
      "偏重深蹲": { path:"每周训练json/2026.6.15-2026.6.21_六艺动作图解_assets/image00589.jpeg", label:"偏重深蹲起始", note:"底部图见动作图解 md 中 image00590.jpeg。", sourceLabel:"本地图解：2026.6.15-2026.6.21 六艺动作图解" },
      "辅助单腿半深蹲": { gif:"custom_assisted_single_leg_squat.gif", label:"辅助单腿半深蹲", note:"真实动作 GIF，用于参考辅助单腿下蹲轨迹和单腿稳定。", sourceUrl:"https://loadmuscle.com/exercises/suspender-single-leg-squat", sourceLabel:"素材来源：LoadMuscle" },
      "辅助单腿深蹲到箱/椅": { gif:"custom_assisted_single_leg_squat.gif", label:"辅助单腿深蹲到箱/椅", note:"真实动作 GIF，用于参考辅助单腿下蹲轨迹；箱/椅高度按计划文字控制。", sourceUrl:"https://loadmuscle.com/exercises/suspender-single-leg-squat", sourceLabel:"素材来源：LoadMuscle" },
      "辅助单腿深蹲到箱": { gif:"custom_assisted_single_leg_squat.gif", label:"辅助单腿深蹲到箱/椅", note:"真实动作 GIF，用于参考辅助单腿下蹲轨迹；箱/椅高度按计划文字控制。", sourceUrl:"https://loadmuscle.com/exercises/suspender-single-leg-squat", sourceLabel:"素材来源：LoadMuscle" },
      "辅助单腿深蹲到椅": { gif:"custom_assisted_single_leg_squat.gif", label:"辅助单腿深蹲到箱/椅", note:"真实动作 GIF，用于参考辅助单腿下蹲轨迹；箱/椅高度按计划文字控制。", sourceUrl:"https://loadmuscle.com/exercises/suspender-single-leg-squat", sourceLabel:"素材来源：LoadMuscle" },
      "臀桥": { gif:"custom_glute_bridge.gif", label:"臀桥 / 短桥", note:"真实动作 GIF，用于参考髋部抬起、顶峰停顿和受控下放。", sourceUrl:"https://loadmuscle.com/exercises/glute-bridge-two-legs-on-floor", sourceLabel:"素材来源：LoadMuscle" },
      "短桥": { gif:"custom_glute_bridge.gif", label:"臀桥 / 短桥", note:"真实动作 GIF，用于参考髋部抬起、顶峰停顿和受控下放。", sourceUrl:"https://loadmuscle.com/exercises/glute-bridge-two-legs-on-floor", sourceLabel:"素材来源：LoadMuscle" },
      "直桥预备/桌桥": { gif:"custom_table_bridge.gif", label:"直桥预备 / 桌桥", note:"真实动作 GIF，用于参考桥系列里手脚推地、髋部上抬的轨迹。", sourceUrl:"https://loadmuscle.com/exercises/table-top-bridge", sourceLabel:"素材来源：LoadMuscle" },
      "直桥预备": { gif:"custom_table_bridge.gif", label:"直桥预备 / 桌桥", note:"真实动作 GIF，用于参考桥系列里手脚推地、髋部上抬的轨迹。", sourceUrl:"https://loadmuscle.com/exercises/table-top-bridge", sourceLabel:"素材来源：LoadMuscle" },
      "桌桥": { gif:"custom_table_bridge.gif", label:"直桥预备 / 桌桥", note:"真实动作 GIF，用于参考桥系列里手脚推地、髋部上抬的轨迹。", sourceUrl:"https://loadmuscle.com/exercises/table-top-bridge", sourceLabel:"素材来源：LoadMuscle" },
      "直桥": { path:"每周训练json/2026.6.15-2026.6.21_六艺动作图解_assets/image00661.jpeg", label:"直桥起始", note:"顶部图见动作图解 md 中 image00662.jpeg。", sourceLabel:"本地图解：2026.6.15-2026.6.21 六艺动作图解" },
      "高低桥": { path:"每周训练json/2026.6.15-2026.6.21_六艺动作图解_assets/image00663.jpeg", label:"高低桥起始", note:"顶部图见动作图解 md 中 image00664.jpeg。", sourceLabel:"本地图解：2026.6.15-2026.6.21 六艺动作图解" },
      "水平引体向上": { path:"每周训练json/2026.6.15-2026.6.21_六艺动作图解_assets/image00608.jpeg", label:"水平引体向上起始", note:"顶部图见动作图解 md 中 image00609.jpeg。", sourceLabel:"本地图解：2026.6.15-2026.6.21 六艺动作图解" },
      "悬垂屈膝举腿": { gif:"custom_hanging_knee_raise.gif", label:"悬垂屈膝举腿", note:"真实动作 GIF，用于参考屈膝举腿时骨盆控制和下放节奏。", sourceUrl:"https://loadmuscle.com/exercises/assisted-hanging-knee-raise", sourceLabel:"素材来源：LoadMuscle" },
      "悬垂举膝": { gif:"custom_hanging_knee_raise.gif", label:"悬垂屈膝举腿", note:"真实动作 GIF，用于参考屈膝举腿时骨盆控制和下放节奏。", sourceUrl:"https://loadmuscle.com/exercises/assisted-hanging-knee-raise", sourceLabel:"素材来源：LoadMuscle" },
      "悬垂抓握": { gif:"custom_dead_hang_grip.gif", label:"悬垂抓握", note:"真实动作 GIF，用于参考主动悬垂和握力保持姿势。", sourceUrl:"https://loadmuscle.com/exercises/dead-hang-stretch", sourceLabel:"素材来源：LoadMuscle" },
      "髋部环绕": { gif:"custom_hip_circles.gif", label:"髋部环绕", note:"真实动作 GIF，用于参考热身时髋部小幅环绕。", sourceUrl:"https://loadmuscle.com/exercises/standing-hip-circle", sourceLabel:"素材来源：LoadMuscle" },
      "踝关节活动": { gif:"custom_ankle_mobility.gif", label:"踝关节活动", note:"真实动作 GIF，用于参考踝背屈活动。", sourceUrl:"https://loadmuscle.com/exercises/ankle-dorsal-flexion", sourceLabel:"素材来源：LoadMuscle" },
      "胸小肌/胸大肌拉伸": { gif:"custom_chest_stretch.gif", label:"胸小肌 / 胸大肌拉伸", note:"真实动作 GIF，用于参考门框胸部拉伸姿势。", sourceUrl:"https://loadmuscle.com/exercises/doorway-chest-stretch", sourceLabel:"素材来源：LoadMuscle" },
      "胸小肌拉伸": { gif:"custom_chest_stretch.gif", label:"胸小肌 / 胸大肌拉伸", note:"真实动作 GIF，用于参考门框胸部拉伸姿势。", sourceUrl:"https://loadmuscle.com/exercises/doorway-chest-stretch", sourceLabel:"素材来源：LoadMuscle" },
      "胸大肌拉伸": { gif:"custom_chest_stretch.gif", label:"胸小肌 / 胸大肌拉伸", note:"真实动作 GIF，用于参考门框胸部拉伸姿势。", sourceUrl:"https://loadmuscle.com/exercises/doorway-chest-stretch", sourceLabel:"素材来源：LoadMuscle" },
      "背阔肌拉伸": { gif:"custom_lat_stretch.gif", label:"背阔肌拉伸", note:"真实动作 GIF，用于参考手扶支撑、髋部后坐的背阔拉伸。", sourceUrl:"https://loadmuscle.com/exercises/kneeling-lat-stretch", sourceLabel:"素材来源：LoadMuscle" },
      "髋屈肌拉伸": { gif:"custom_hip_flexor_stretch.gif", label:"髋屈肌拉伸", note:"真实动作 GIF，用于参考髋屈肌与股四头拉伸。", sourceUrl:"https://loadmuscle.com/exercises/intermediate-hip-flexor-and-quad-stretch", sourceLabel:"素材来源：LoadMuscle" },

      "下斜俯卧撑": { gif:"0279.gif", label:"下斜俯卧撑", note:"" },
      "宽距俯卧撑": { gif:"1311.gif", label:"宽距俯卧撑", note:"" },
      "俯卧撑": { gif:"0662.gif", label:"标准俯卧撑", note:"" },
      "标准俯卧撑": { gif:"0662.gif", label:"标准俯卧撑", note:"" },
      "窄距俯卧撑": { gif:"0259.gif", label:"窄距俯卧撑", note:"" },
      "机械递减俯卧撑": { gif:"3211.gif", label:"机械递减参考：跪姿俯卧撑", note:"用于演示力竭后切到更容易版本的思路。" },
      "哑铃地板卧推": { gif:"custom_dumbbell_floor_press.webp", label:"哑铃地板卧推", note:"现成动作图，用于参考地板卧推的肘部触地和受控推起。", sourceUrl:"https://loadmuscle.com/exercises/dumbbell-alternating-floor-press", sourceLabel:"素材来源：LoadMuscle" },
      "哑铃飞鸟": { gif:"0308.gif", label:"哑铃飞鸟", note:"" },
      "哑铃肩推": { gif:"0405.gif", label:"哑铃肩推", note:"演示为坐姿版本。" },
      "侧平举": { gif:"0334.gif", label:"侧平举", note:"" },
      "单臂侧平举": { gif:"custom_single_arm_lateral_raise.webp", label:"单臂侧平举", note:"现成动作图，用于参考单侧抬臂轨迹；素材为拉力器单臂侧平举，发力路径与哑铃单臂侧平举接近。", sourceUrl:"https://loadmuscle.com/exercises/cable-single-arm-lateral-raise", sourceLabel:"素材来源：LoadMuscle" },
      "弹力绳侧平举": { gif:"custom_band_lateral_raise.webp", label:"弹力绳侧平举", note:"现成动作图，用于参考弹力绳侧平举的持续张力和抬臂轨迹。", sourceUrl:"https://loadmuscle.com/exercises/band-lateral-raise", sourceLabel:"素材来源：LoadMuscle" },
      "前平举": { gif:"0310.gif", label:"前平举", note:"" },
      "仰卧举腿": { gif:"0620.gif", label:"仰卧举腿", note:"" },
      "反向卷腹": { gif:"0872.gif", label:"反向卷腹", note:"" },
      "短平板支撑": { gif:"2135.gif", label:"近似替代图示：短平板支撑", note:"使用平板支撑动作姿势参考；短平板支撑区别在于保持时间更短、质量优先。" },
      "平板支撑": { gif:"2135.gif", label:"近似替代图示：平板支撑", note:"源库仅提供加重版平板支撑 GIF，可作为动作姿势参考。" },
      "侧桥": { gif:"0705.gif", label:"侧桥", note:"" },
      "死虫": { gif:"0276.gif", label:"死虫", note:"" },
      "卷腹": { gif:"0274.gif", label:"卷腹", note:"" },
      "俄罗斯转体": { gif:"0687.gif", label:"俄罗斯转体", note:"" },
      "引体向上": { gif:"0652.gif", label:"引体向上", note:"" },
      "离心引体向上": { gif:"0652.gif", label:"离心引体向上说明", note:"使用同一动作轨迹参考：可借助跳起到顶点，然后用 3–5 秒慢慢下放。" },
      "引体向上顶峰停留": { gif:"custom_pull_up_hold.webp", label:"引体向上顶峰停留", note:"现成动作图，用于参考顶端保持时的下巴、肩胛和躯干位置。", sourceUrl:"https://loadmuscle.com/exercises/top-pull-up-hold", sourceLabel:"素材来源：LoadMuscle" },
      "引体向上/弹力绳高位下拉": { gif:"0652.gif", label:"组合项：引体向上或弹力绳高位下拉", note:"组合项按当天能力在引体向上和弹力绳高位下拉之间选择；弹力绳版本请打开“弹力绳高位下拉”动作卡。" },
      "单臂哑铃划船": { gif:"1330.gif", label:"近似替代图示：单臂哑铃划船", note:"源库为单臂哑铃划船变式。" },
      "俯身双哑铃划船": { gif:"0293.gif", label:"俯身双哑铃划船", note:"" },
      "弹力绳划船": { gif:"0988.gif", label:"弹力绳划船", note:"" },
      "弹力绳高位下拉": { gif:"0983.gif", label:"弹力绳高位下拉", note:"演示为跪姿单臂高位下拉。" },
      "弹力绳面拉": { gif:"1022.gif", label:"近似替代图示：弹力绳面拉", note:"源库未收录同名面拉 GIF，已用最接近的后束划船型动作替代。" },
      "俯身反向飞鸟": { gif:"0383.gif", label:"俯身反向飞鸟", note:"" },
      "哑铃弯举": { gif:"1677.gif", label:"近似替代图示：哑铃弯举", note:"演示为坐姿弯举。" },
      "弹力绳弯举": { gif:"1677.gif", label:"近似替代图示：弹力绳弯举", note:"源库未收录同名弹力绳弯举 GIF，先用弯举轨迹作为肱二头动作参考；实际训练保持弹力绳持续张力。" },
      "锤式弯举": { gif:"0313.gif", label:"锤式弯举", note:"" },
      "过顶哑铃臂屈伸": { gif:"0430.gif", label:"过顶哑铃臂屈伸", note:"演示为站姿版本。" },
      "哑铃杯式深蹲": { gif:"1760.gif", label:"哑铃杯式深蹲", note:"" },
      "哑铃罗马尼亚硬拉": { gif:"1459.gif", label:"哑铃罗马尼亚硬拉", note:"" }
    };

    let externalExerciseLibraryActions = [];
    let exerciseLibraryCache = null;

    function stableTextHash(text){
      const raw = String(text || "");
      let hash = 2166136261;
      for(let i = 0; i < raw.length; i += 1){
        hash ^= raw.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      return (hash >>> 0).toString(36);
    }

    function makeExerciseKey(prefix, text){
      return `${prefix}_${stableTextHash(text)}`;
    }

    function uniqueCleanList(values){
      const seen = new Set();
      return (Array.isArray(values) ? values : [values])
        .flatMap((value) => Array.isArray(value) ? value : [value])
        .map((value) => String(value || "").trim())
        .filter((value) => {
          if(!value || seen.has(value)) return false;
          seen.add(value);
          return true;
        });
    }

    function inferExerciseCategory(name, focus = []){
      const text = `${name || ""} ${uniqueCleanList(focus).join(" ")}`;
      if(/拉伸|散步|快走|恢复|放松/.test(text)) return "recovery";
      if(/胸|俯卧撑|卧推|飞鸟/.test(text)) return "push";
      if(/背|划船|引体|下拉|面拉/.test(text)) return "pull";
      if(/肩|平举|肩推/.test(text)) return "shoulder";
      if(/腿|蹲|硬拉|提踵|臀|腘/.test(text)) return "legs";
      if(/腹|核心|平板|侧桥|死虫|卷腹|转体/.test(text)) return "core";
      return "general";
    }

    function normalizeExerciseLibraryAction(action, fallback = {}){
      const displayName = String(action?.displayName || action?.title || action?.name || fallback.displayName || "").trim();
      const aliases = uniqueCleanList([
        displayName,
        action?.aliases,
        action?.keywords,
        action?.replaceAliases ? [] : fallback.aliases
      ]);
      const sourceName = displayName || aliases[0] || fallback.displayName || fallback.exerciseKey || "自定义动作";
      const exerciseKey = String(action?.exerciseKey || action?.id || fallback.exerciseKey || makeExerciseKey("ex", sourceName)).trim();
      const mediaPath = action?.media?.path || action?.mediaPath || action?.gifPath || (action?.gif ? `gifs/${action.gif}` : fallback.media?.path || "");
      const sourceUrl = action?.sourceUrl || action?.media?.sourceUrl || fallback.sourceUrl || "";
      const sourceLabel = action?.sourceLabel || action?.media?.sourceLabel || fallback.sourceLabel || "";
      const focus = uniqueCleanList([action?.muscleGroups, action?.focus, fallback.muscleGroups]);
      const normalized = {
        exerciseKey,
        replaceAliases:!!action?.replaceAliases,
        englishName:action?.englishName || fallback.englishName || "",
        primaryMuscles:uniqueCleanList(action?.primaryMuscles || fallback.primaryMuscles || []),
        secondaryMuscles:uniqueCleanList(action?.secondaryMuscles || fallback.secondaryMuscles || []),
        movementTags:uniqueCleanList(action?.movementTags || fallback.movementTags || []),
        equipment:uniqueCleanList(action?.equipment || fallback.equipment || []),
        exerciseType:action?.exerciseType || fallback.exerciseType || "strength",
        recordingMode:action?.recordingMode || fallback.recordingMode || "reps",
        laterality:action?.laterality || fallback.laterality || "bilateral",
        description:action?.description || fallback.description || "",
        provenance:action?.provenance || fallback.provenance || null,
        instructions:uniqueCleanList(action?.instructions || fallback.instructions || []),
        mediaMatch:action?.mediaMatch || fallback.mediaMatch || "reference",
        displayName: sourceName,
        aliases,
        category: action?.category || fallback.category || inferExerciseCategory(sourceName, focus),
        muscleGroups: focus,
        normalizationTags: uniqueCleanList([action?.normalizationTags, fallback.normalizationTags, action?.category]),
        userCreated: !!(action?.userCreated || fallback.userCreated),
        status: action?.status || fallback.status || "confirmed",
        auditLog: Array.isArray(action?.auditLog) ? action.auditLog : (fallback.auditLog || []),
        guide: {
          diagram: action?.guide?.diagram || action?.diagram || fallback.guide?.diagram || "",
          cautions: uniqueCleanList([action?.guide?.cautions, action?.cautions, fallback.guide?.cautions])
        },
        media: mediaPath ? {
          path: mediaPath,
          label: action?.media?.label || action?.label || fallback.media?.label || sourceName,
          note: action?.media?.note || action?.note || fallback.media?.note || "",
          sourceUrl,
          sourceLabel,
          variantLabel:action?.media?.variantLabel || fallback.media?.variantLabel || "",
          reviewSampleId:action?.media?.reviewSampleId || fallback.media?.reviewSampleId || "",
          approvalStatus:action?.media?.approvalStatus || fallback.media?.approvalStatus || "",
          approvalReceipt:action?.media?.approvalReceipt || fallback.media?.approvalReceipt || "",
          variants:(Array.isArray(action?.media?.variants)?action.media.variants:(fallback.media?.variants||[])).filter(v=>v?.path&&v.approvalStatus==="approved").map(v=>({...v}))
        } : null
      };
      if(sourceUrl || sourceLabel){
        normalized.auditLog = [
          ...normalized.auditLog,
          {
            type:"source",
            sourceUrl,
            sourceLabel,
            status:normalized.status,
            at: action?.sourceCheckedAt || fallback.sourceCheckedAt || ""
          }
        ].filter((item) => item.sourceUrl || item.sourceLabel || item.type !== "source");
      }
      return normalized;
    }

    function mergeExerciseLibraryAction(base, patch){
      const next = normalizeExerciseLibraryAction({
        ...base,
        ...patch,
        aliases: patch?.replaceAliases ? uniqueCleanList([patch.displayName, patch.aliases]) : uniqueCleanList([base?.aliases, patch?.aliases]),
        muscleGroups: uniqueCleanList([base?.muscleGroups, patch?.muscleGroups]),
        normalizationTags: uniqueCleanList([base?.normalizationTags, patch?.normalizationTags]),
        auditLog: [...(Array.isArray(base?.auditLog) ? base.auditLog : []), ...(Array.isArray(patch?.auditLog) ? patch.auditLog : [])],
        guide: {
          diagram: patch?.guide?.diagram || base?.guide?.diagram || "",
          cautions: uniqueCleanList([base?.guide?.cautions, patch?.guide?.cautions])
        },
        media: patch?.media || base?.media || null
      }, base);
      return next;
    }

    function findExerciseGuideForName(name){
      const raw = String(name || "").trim();
      if(!raw) return null;
      const candidates = (EXERCISE_GUIDES || []).map((guide) => {
        const titleParts = guide.id === "pullup-or-band-pulldown"
          ? []
          : String(guide.title || "").split(/[\/／]/).map((part) => part.trim()).filter(Boolean);
        return { guide, keywords:uniqueCleanList([guide.keywords, titleParts, guide.displayName, guide.title]) };
      });
      const exact = candidates.find((entry) => entry.keywords.some((keyword) => keyword === raw));
      if(exact) return exact.guide;
      const containsRaw = candidates.find((entry) => entry.keywords.some((keyword) => keyword.includes(raw)));
      if(containsRaw) return containsRaw.guide;
      const rawContainsKeyword = candidates.find((entry) => entry.keywords.some((keyword) => raw.includes(keyword)));
      return rawContainsKeyword?.guide || null;
    }

    function getExerciseGuideDisplayName(guide){
      const raw = String(guide?.displayName || guide?.title || "").trim();
      if(!raw) return "";
      return raw.split(/[\/／]/).map((part) => part.trim()).filter(Boolean)[0] || raw;
    }

    function addExerciseLibraryAction(map, action, fallback = {}){
      const normalized = normalizeExerciseLibraryAction(action, fallback);
      const existing = map.get(normalized.exerciseKey);
      map.set(normalized.exerciseKey, existing ? mergeExerciseLibraryAction(existing, normalized) : normalized);
      return map.get(normalized.exerciseKey);
    }

    function getCustomExerciseLibraryActions(){
      const list = safeJsonParse(localStorage.getItem(CUSTOM_EXERCISE_LIBRARY_KEY) || "[]", []);
      return Array.isArray(list) ? list : [];
    }

    function setCustomExerciseLibraryActions(actions){
      const safe = Array.isArray(actions) ? actions.map((action) => normalizeExerciseLibraryAction(action)) : [];
      localStorage.setItem(CUSTOM_EXERCISE_LIBRARY_KEY, JSON.stringify(safe));
      exerciseLibraryCache = null;
      return safe;
    }

    function getExerciseTemplateDrafts(){
      const drafts = safeJsonParse(localStorage.getItem(EXERCISE_TEMPLATE_DRAFTS_KEY) || "[]", []);
      return Array.isArray(drafts) ? drafts : [];
    }

    function setExerciseTemplateDrafts(drafts){
      const safe = Array.isArray(drafts) ? drafts : [];
      localStorage.setItem(EXERCISE_TEMPLATE_DRAFTS_KEY, JSON.stringify(safe));
      return safe;
    }

    function createExerciseTemplateDraft(name, options = {}){
      const displayName = String(name || "").trim();
      if(!displayName) return null;
      const existing = readExerciseLibraryAction(displayName);
      if(existing) return { status:"existing", action:existing };
      const draft = {
        id:`draft_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        displayName,
        aliases:uniqueCleanList([displayName, options.aliases]),
        explanation:options.explanation || "",
        guide:{
          diagram:options.diagram || "",
          cautions:uniqueCleanList(options.cautions || [])
        },
        muscleGroups:uniqueCleanList(options.muscleGroups || []),
        normalizationTags:uniqueCleanList(options.normalizationTags || []),
        sources:uniqueCleanList(options.sources || ["user_chat"]),
        status:"pending_confirmation",
        sourceText:options.sourceText || "",
        createdAt:new Date().toISOString()
      };
      setExerciseTemplateDrafts([draft, ...getExerciseTemplateDrafts().filter((item) => item.displayName !== displayName)].slice(0, 20));
      return { status:"draft", draft };
    }

    function confirmExerciseTemplateDraft(draftId){
      const drafts = getExerciseTemplateDrafts();
      const draft = drafts.find((item) => item.id === draftId);
      if(!draft) return { status:"not_found" };
      if(!draft.guide?.cautions?.length){
        return { status:"needs_review", reason:"missing_cautions", draft };
      }
      const action = normalizeExerciseLibraryAction({
        ...draft,
        exerciseKey: makeExerciseKey("custom", draft.displayName),
        userCreated:true,
        status:"confirmed",
        auditLog:[{ type:"user_confirmed", at:new Date().toISOString(), sourceText:draft.sourceText || "" }]
      });
      setCustomExerciseLibraryActions([action, ...getCustomExerciseLibraryActions().filter((item) => item.exerciseKey !== action.exerciseKey)]);
      setExerciseTemplateDrafts(drafts.filter((item) => item.id !== draftId));
      return { status:"confirmed", action };
    }

    function getExerciseLibraryAliasPatches(){
      return {
        pullup:["引体","正手引体"],
        "eccentric-pullup":["引体离心"],
        "standard-pushup":["标准俯卧撑","徒手俯卧撑"],
        "close-grip-pushup":["窄距"],
        "lat-pulldown-band":["弹力带高位下拉","阻力带高位下拉"],
        "band-row":["弹力带划船","阻力带划船"],
        "single-arm-db-row":["单臂划船"],
        "band-face-pull":["面拉","弹力带面拉"],
        "reverse-fly":["反向飞鸟","后束飞鸟"],
        "side-plank":["侧平板","侧向平板支撑"]
      };
    }

    function getDefaultExerciseLibrary(){
      const map = new Map();
      (EXERCISE_GUIDES || []).forEach((guide) => {
        const displayName = getExerciseGuideDisplayName(guide) || guide.title;
        addExerciseLibraryAction(map, {
          exerciseKey: guide.id || makeExerciseKey("guide", displayName),
          displayName,
          aliases: uniqueCleanList([guide.title, guide.keywords]),
          muscleGroups: guide.focus || [],
          normalizationTags: [guide.id || "", inferExerciseCategory(displayName, guide.focus)],
          guide:{
            diagram:guide.diagram || "",
            cautions:guide.cautions || []
          },
          status:"confirmed"
        });
      });
      Object.entries(EXERCISE_GIF_MAP || {}).forEach(([name, media]) => {
        const guide = findExerciseGuideForName(name) || findExerciseGuideForName(media?.label);
        const exerciseKey = guide?.id || makeExerciseKey("gif", media?.label || name);
        const displayName = guide ? getExerciseGuideDisplayName(guide) : (media?.label || name);
        const mediaPath = media?.path || (media?.gif ? `gifs/${media.gif}` : "");
        addExerciseLibraryAction(map, {
          exerciseKey,
          displayName,
          aliases: uniqueCleanList([name, media?.label, guide?.keywords, guide?.title]),
          muscleGroups: guide?.focus || [],
          normalizationTags: [guide?.id || "", "gif_media"].filter(Boolean),
          guide:{
            diagram:guide?.diagram || "",
            cautions:guide?.cautions || []
          },
          media: mediaPath ? {
            path:mediaPath,
            label:media.label || displayName,
            note:media.note || "",
            sourceUrl:media.sourceUrl || "",
            sourceLabel:media.sourceLabel || ""
          } : null,
          sourceUrl:media.sourceUrl || "",
          sourceLabel:media.sourceLabel || "",
          status:"confirmed"
        });
      });
      (TRAINING_CAPTURE_ACTION_ALIASES || []).forEach((entry) => {
        const guide = findExerciseGuideForName(entry.canonical);
        addExerciseLibraryAction(map, {
          exerciseKey: guide?.id || makeExerciseKey("alias", entry.canonical),
          displayName: entry.canonical,
          aliases: entry.aliases || [],
          muscleGroups: guide?.focus || [],
          normalizationTags:["capture_alias"]
        });
      });
      const patches = getExerciseLibraryAliasPatches();
      Object.entries(patches).forEach(([exerciseKey, aliases]) => {
        const existing = map.get(exerciseKey);
        if(existing){
          map.set(exerciseKey, mergeExerciseLibraryAction(existing, { exerciseKey, aliases }));
        }
      });
      [...externalExerciseLibraryActions, ...getCustomExerciseLibraryActions()].forEach((action) => {
        addExerciseLibraryAction(map, action);
      });
      return Array.from(map.values())
        .filter((action) => OFFICIAL_EXERCISE_LIBRARY_KEYS.has(action.exerciseKey) || action.userCreated)
        .sort((a, b) => a.displayName.localeCompare(b.displayName, "zh-CN"));
    }

    function getExerciseLibrary(options = {}){
      if(!exerciseLibraryCache || options.refresh){
        exerciseLibraryCache = getDefaultExerciseLibrary();
      }
      return exerciseLibraryCache.map((entry) => ({ ...entry, aliases:[...(entry.aliases || [])] }));
    }

    function getExerciseLibraryMediaKeys(){
      return Object.keys(EXERCISE_GIF_MAP || {});
    }

    function isExerciseLibraryMatch(entry, query){
      const raw = String(query || "").trim();
      if(!raw || !entry) return false;
      const normalizedRaw = normalizeTrainingSearchText(raw);
      const names = uniqueCleanList([entry.displayName, entry.aliases]);
      return names.some((name) => {
        const normalizedName = normalizeTrainingSearchText(name);
        if(name === raw || normalizedName === normalizedRaw) return true;
        if(name.includes(raw) || normalizedName.includes(normalizedRaw)) return raw.length >= 2;
        const isSpecificAlias = raw.length <= String(name || "").length || String(name || "").length >= 3 || /^[a-z0-9 ]+$/i.test(name);
        return isSpecificAlias && (raw.includes(name) || normalizedRaw.includes(normalizedName));
      });
    }

    function readExerciseLibraryAction(query){
      const raw = String(query || "").trim();
      if(!raw) return null;
      const library = getExerciseLibrary();
      const exact = library.find((entry) => uniqueCleanList([entry.displayName, entry.aliases]).some((name) => name === raw));
      if(exact) return exact;
      return library.find((entry) => isExerciseLibraryMatch(entry, raw)) || null;
    }

    function getExerciseMentionResolverSource(action = {}, matchedName = ""){
      if(action.userCreated) return "custom";
      if(String(matchedName || "") && String(matchedName || "") !== String(action.displayName || "")) return "alias";
      if(action.media?.path) return "guide";
      if(action.guide) return "guide";
      return "exercise_library";
    }

    function getExerciseMentionResolverNames(action = {}){
      return uniqueCleanList([action.displayName, action.aliases, action.media?.label, action.guide?.title]);
    }

    function getExerciseMentionMatches(text = "", options = {}){
      const raw = String(text || "").trim();
      const normalizedRaw = normalizeTrainingSearchText(raw);
      if(!raw || !normalizedRaw) return [];
      const library = Array.isArray(options.exerciseLibrary) ? options.exerciseLibrary : getExerciseLibrary();
      const matches = [];
      library.forEach((action) => {
        if(!action || typeof action !== "object") return;
        getExerciseMentionResolverNames(action).forEach((name) => {
          const displayName = String(name || "").trim();
          if(!displayName) return;
          const normalizedName = normalizeTrainingSearchText(displayName);
          if(!normalizedName) return;
          const isEnglish = /^[a-z0-9 ]+$/i.test(normalizedName);
          const source = isEnglish ? normalizedRaw : raw;
          const needle = isEnglish ? normalizedName : displayName;
          const exact = raw === displayName || normalizedRaw === normalizedName;
          const index = exact ? 0 : source.indexOf(needle);
          if(index < 0) return;
          const hasEnoughSpecificity = exact || displayName.length >= 2 || normalizedName.length >= 3;
          if(!hasEnoughSpecificity) return;
          matches.push({
            exerciseKey:String(action.exerciseKey || "").trim(),
            displayName:String(action.displayName || displayName).trim(),
            matchedText:displayName,
            alias:displayName,
            normalizedAlias:normalizedName,
            index,
            end:index + String(needle || "").length,
            matchLength:String(needle || "").length,
            source:getExerciseMentionResolverSource(action, displayName),
            action
          });
        });
      });
      const byRangeAndKey = new Map();
      matches.forEach((match) => {
        const key = `${match.index}:${match.end}:${match.exerciseKey || match.displayName}`;
        const previous = byRangeAndKey.get(key);
        if(!previous || match.matchLength > previous.matchLength){
          byRangeAndKey.set(key, match);
        }
      });
      return Array.from(byRangeAndKey.values())
        .sort((a, b) => a.index - b.index || b.matchLength - a.matchLength || a.displayName.localeCompare(b.displayName, "zh-CN"));
    }

    function resolveExerciseMention(text = "", options = {}){
      const raw = String(text || "").trim();
      const active = options.activeTrainingReference && typeof options.activeTrainingReference === "object"
        ? options.activeTrainingReference
        : {};
      const preferActiveReference = options.preferActiveReference !== false;
      const activeName = String(active.exerciseName || active.displayName || active.subjectText || active.planItemText || "").trim();
      const activeKey = String(active.exerciseKey || "").trim();
      const contextReferenceOnly = /(?:刚才|刚刚|那个|那条|这个|这条|上一项|上一条|又补|再补|继续)/.test(raw);
      if(preferActiveReference && activeName && (raw.includes(activeName) || contextReferenceOnly)){
        const action = activeKey
          ? getExerciseLibrary().find((entry) => String(entry.exerciseKey || "") === activeKey)
          : readExerciseLibraryAction(activeName);
        return {
          status:"matched",
          exerciseKey:activeKey || String(action?.exerciseKey || "").trim(),
          displayName:String(action?.displayName || activeName).trim(),
          matchedText:activeName,
          source:"active_reference",
          candidates:[]
        };
      }

      const matches = getExerciseMentionMatches(raw, options);
      if(!matches.length){
        return { status:"no_match", exerciseKey:"", displayName:"", matchedText:"", source:"unknown", candidates:[] };
      }
      const primary = matches[0];
      const sameSpan = matches.filter((match) => match.index === primary.index && match.end === primary.end);
      const distinctSameSpan = Array.from(new Map(sameSpan.map((match) => [match.displayName || match.exerciseKey, match])).values());
      if(distinctSameSpan.length > 1){
        const exactDisplayMatches = distinctSameSpan.filter((match) => String(match.displayName || "").trim() === String(match.matchedText || "").trim());
        if(exactDisplayMatches.length === 1){
          const exact = exactDisplayMatches[0];
          return {
            status:"matched",
            exerciseKey:exact.exerciseKey,
            displayName:exact.displayName,
            matchedText:exact.matchedText,
            source:exact.source,
            candidates:[]
          };
        }
        return {
          status:"ambiguous",
          exerciseKey:"",
          displayName:"",
          matchedText:primary.matchedText,
          source:primary.source,
          candidates:distinctSameSpan.map((match) => ({
            exerciseKey:match.exerciseKey,
            displayName:match.displayName,
            matchedText:match.matchedText,
            source:match.source
          }))
        };
      }
      return {
        status:"matched",
        exerciseKey:primary.exerciseKey,
        displayName:primary.displayName,
        matchedText:primary.matchedText,
        source:primary.source,
        candidates:[]
      };
    }

    function getExerciseActionForPlanItem(itemText){
      const name = getPlanItemExerciseName(itemText);
      return readExerciseLibraryAction(name) || readExerciseLibraryAction(itemText) || normalizeExerciseLibraryAction({
        exerciseKey: makeExerciseKey("custom", name || itemText),
        displayName: name || itemText,
        aliases:[name, itemText],
        userCreated:true,
        status:"draft"
      });
    }

    async function loadExerciseLibraryFromFiles(prefetched){
      try{
        const response = await (prefetched || fetch(EXERCISE_LIBRARY_FILE, { cache:"no-cache" }));
        if(!response || !response.ok) return { status:"fallback", actions:getExerciseLibrary() };
        const data = await response.json();
        externalExerciseLibraryActions = Array.isArray(data?.actions) ? data.actions : (Array.isArray(data) ? data : []);
        externalExerciseLibraryActions.forEach(action => { if(action.exerciseKey) OFFICIAL_EXERCISE_LIBRARY_KEYS.add(action.exerciseKey); });
        exerciseLibraryCache = null;
        return { status:"loaded", actions:getExerciseLibrary({ refresh:true }) };
      }catch(err){
        return { status:"fallback", actions:getExerciseLibrary() };
      }
    }

    let exerciseLibraryQuery = "";
    let activeExerciseLibraryKey = "";

    function getFilteredExerciseLibrary(){
      const query = String(exerciseLibraryQuery || "").trim();
      const library = getExerciseLibrary();
      const filtered = window.TrainingEnhancements ? window.TrainingEnhancements.filterLibrary(library) : library;
      if(!query) return filtered;
      return filtered.filter((entry) => isExerciseLibraryMatch(entry, query) || String(entry.englishName || "").toLowerCase().includes(query.toLowerCase()));
    }

    function formatExerciseLibraryMeta(action){
      return [
        action.category || "",
        (action.muscleGroups || []).slice(0, 4).join(" / "),
        action.media?.path ? "有图解" : ""
      ].filter(Boolean).join(" · ");
    }

    function renderExerciseLibraryDetail(action){
      const box = $("exerciseLibraryDetail");
      if(!box) return;
      if(!action){
        box.innerHTML = `<div class="help">点一下训练动作，会弹出和计划图解一样的卡片。</div>`;
        return;
      }
      box.innerHTML = `<div class="help">已选：${escapeHtml(action.displayName)}。图解会在弹出的动作卡片中显示。</div>`;
    }

    function renderExerciseLibraryGuideModal(action){
      if(window.TrainingEnhancements && action) return window.TrainingEnhancements.showGuide(action);
      const content = $("planGuideModalContent");
      if(!content) return;
      if(!action){
        content.innerHTML = `
          <div style="font-size:22px;font-weight:800;margin-bottom:10px;">训练动作库</div>
          <div class="softbox">选择一个训练动作后，这里会显示图解、发力重点和注意事项。</div>
        `;
        return;
      }
      const cautions = (action.guide?.cautions || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("");
      const aliases = (action.aliases || []).filter((alias) => alias !== action.displayName).slice(0, 12).join("、");
      content.innerHTML = `
        <div class="guide-result" style="margin-top:0;background:transparent;border:none;padding:0;">
          <div class="guide-top">
            <div>
              <div class="guide-title">${escapeHtml(action.displayName)}</div>
              <div class="guide-meta">来自：训练动作库</div>
              <div class="guide-meta">${escapeHtml(formatExerciseLibraryMeta(action))}</div>
              <div class="guide-meta">exerciseKey：${escapeHtml(action.exerciseKey)}</div>
              ${aliases ? `<div class="guide-meta">别名：${escapeHtml(aliases)}</div>` : ""}
            </div>
          </div>
          ${renderGuideMediaCard(action.media, { fallbackLabel:action.displayName })}
          ${action.guide?.diagram ? `<div class="guide-diagram">${escapeHtml(action.guide.diagram)}</div>` : ""}
          ${cautions ? `<ul class="guide-list">${cautions}</ul>` : ""}
        </div>
      `;
    }

    function openExerciseLibraryGuideModal(exerciseKey){
      const raw = String(exerciseKey || "").trim();
      const action = getExerciseLibrary().find((entry) => entry.exerciseKey === raw) || readExerciseLibraryAction(raw);
      if(!action) return { status:"not_found" };
      activeExerciseLibraryKey = action.exerciseKey;
      renderExerciseLibraryGuideModal(action);
      const modal = $("planGuideModal");
      if(modal) modal.style.display = "flex";
      return { status:"opened", action };
    }

    function renderExerciseLibrary(){
      if($("exerciseLibraryBody")?.classList.contains("collapsed")) return;
      const list = $("exerciseLibraryList");
      const status = $("exerciseLibraryStatus");
      if(!list) return;
      const actions = getFilteredExerciseLibrary();
      const library = getExerciseLibrary();
      if(status){
        status.textContent = `已加载 ${library.length} 个动作；当前显示 ${actions.length} 个。`;
      }
      if(activeExerciseLibraryKey && !library.some((action) => action.exerciseKey === activeExerciseLibraryKey)){
        activeExerciseLibraryKey = "";
      }
      list.innerHTML = actions.map((action) => `
        <button class="exercise-library-entry ${action.exerciseKey === activeExerciseLibraryKey ? "active" : ""}" data-exercise-key="${escapeHtml(action.exerciseKey)}" type="button">
          <div class="exercise-library-entry-title">${escapeHtml(action.displayName)}</div>
          <div class="exercise-library-entry-meta">${escapeHtml(formatExerciseLibraryMeta(action))}</div>
        </button>
      `).join("") || `<div class="softbox">没有找到匹配动作。</div>`;
      list.querySelectorAll("[data-exercise-key]").forEach((btn) => {
        btn.onclick = () => {
          activeExerciseLibraryKey = btn.getAttribute("data-exercise-key") || "";
          renderExerciseLibrary();
          openExerciseLibraryGuideModal(activeExerciseLibraryKey);
        };
      });
      renderExerciseLibraryDetail(library.find((action) => action.exerciseKey === activeExerciseLibraryKey) || null);
    }

    function bindExerciseLibraryControls(){
      const input = $("exerciseLibrarySearch");
      if(input && input.dataset.bound !== "1"){
        input.dataset.bound = "1";
        input.addEventListener("input", () => {
          exerciseLibraryQuery = input.value;
          activeExerciseLibraryKey = "";
          renderExerciseLibrary();
        });
      }
      const reload = $("reloadExerciseLibraryBtn");
      if(reload && reload.dataset.bound !== "1"){
        reload.dataset.bound = "1";
        reload.onclick = async () => {
          const status = $("exerciseLibraryStatus");
          if(status) status.textContent = "正在刷新动作库...";
          await loadExerciseLibraryFromFiles();
          renderExerciseLibrary();
          window.TrainingEnhancements?.refreshPlan();
          window.PlanEditor?.refresh();
        };
      }
    }

    let planGuideQuery = "";
    let activeGuideItemText = "";
    let activeGuideDayName = "";
    let activePlanDay = Number(localStorage.getItem(ACTIVE_PLAN_DAY_KEY) || "0");
    let calendarCursor = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    let selectedCalendarDate = (() => {
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, "0");
      const d = String(now.getDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    })();
    let counterValue = Number(localStorage.getItem(COUNTER_KEY) || "0");
    let timerInterval = null;
    let timerRemainingMs = Number(localStorage.getItem(TIMER_REMAINING_KEY) || "60000");
    let timerInitialMs = Number(localStorage.getItem(TIMER_INITIAL_KEY) || "60000");
    let timerEndAt = Number(localStorage.getItem(TIMER_END_AT_KEY) || "0");
    let timerRunning = localStorage.getItem(TIMER_RUNNING_KEY) === "1";

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    let timerAudioCtx = null;
    let timerAlarmLoop = null;
    let timerAlarmAudio = null;
    let timerAlarmAudioUrl = "";
    let timerAlarmActive = false;
    let timerAlarmPending = localStorage.getItem(TIMER_ALARM_PENDING_KEY) === "1";
    let timerAudioUnlocked = false;
    let timerFallbackBeepLoop = null;
    let timerAlarmSession = 0;
    let timerHoldDelay = 0;
    let timerHoldInterval = 0;
    let aiBubbleHideTimer = 0;
    let aiPendingFeedbackTimer = 0;
    let trainingCaptureToastTimer = 0;
    let latestAiWeeklyResult = null;
    let latestAiPlanResult = null;
    let latestAiDailyAdjust = null;
    let latestAiTrendResult = null;
    let activeHistoryRecordId = 0;
    let planSwipeStartX = 0;
    let planSwipeStartY = 0;
    let planSwipeTracking = false;
    let lateNightSleepReminderInterval = 0;
    let lateNightSleepReminderRunning = false;







    const RECORD_PROTOCOL_DISABLED_ID = "__disabled__";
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



    function createLiquidDock(options = {}){
      const config = { ...options };

      function clamp(value, min, max){
        const numeric = Number(value);
        const low = Number.isFinite(min) ? min : 0;
        const high = Number.isFinite(max) ? max : low;
        if(!Number.isFinite(numeric)) return low;
        return Math.max(low, Math.min(numeric, high));
      }

      function toItemBox(item, index){
        const left = Number(item?.left ?? item?.offsetLeft ?? 0);
        const width = Math.max(0, Number(item?.width ?? item?.offsetWidth ?? 0));
        const center = Number.isFinite(Number(item?.center)) ? Number(item.center) : left + width / 2;
        return {
          index,
          left: Number.isFinite(left) ? left : 0,
          width: Number.isFinite(width) ? width : 0,
          center
        };
      }

      function computeIndicatorMetrics(items = [], activeIndex = 0, metricOptions = {}){
        const itemBoxes = (Array.isArray(items) ? items : []).map(toItemBox);
        if(!itemBoxes.length){
          return {
            itemBoxes:[],
            indicatorBoxes:[],
            activeIndex:0,
            width:0,
            activeLeft:0,
            edgeGap:0,
            visibleLeft:0,
            visibleRight:0,
            contentWidth:0,
            maxLeft:0,
            snapLefts:[],
            snapWidths:[],
            snapCenters:[],
            __liquidDockModule:true
          };
        }

        const edgeGap = Number.isFinite(Number(metricOptions.edgeGap)) ? Number(metricOptions.edgeGap) : 0;
        const scale = Number.isFinite(Number(metricOptions.scale)) ? Number(metricOptions.scale) : 1;
        const minIndicatorWidth = Math.max(0, Number(metricOptions.minIndicatorWidth || 0));
        const rightMost = itemBoxes.reduce((max, box) => Math.max(max, box.left + box.width), 0);
        const contentWidth = Math.max(
          Number(metricOptions.contentWidth || 0),
          Number(metricOptions.containerWidth || 0),
          rightMost + edgeGap
        );
        const visibleLeft = Number.isFinite(Number(metricOptions.visibleLeft)) ? Number(metricOptions.visibleLeft) : edgeGap;
        const visibleRight = Number.isFinite(Number(metricOptions.visibleRight)) ? Number(metricOptions.visibleRight) : contentWidth - edgeGap;
        const safeVisibleRight = Math.max(visibleLeft, visibleRight);
        const clampedActiveIndex = clamp(activeIndex, 0, itemBoxes.length - 1);
        const activeBox = itemBoxes[clampedActiveIndex] || itemBoxes[0];
        const fixedWidth = metricOptions.fixedIndicatorWidth
          ? Math.max(minIndicatorWidth, activeBox.width * scale)
          : null;
        const indicatorBoxForItem = typeof metricOptions.indicatorBoxForItem === "function"
          ? metricOptions.indicatorBoxForItem
          : null;

        const indicatorBoxes = itemBoxes.map((box, index) => {
          if(indicatorBoxForItem){
            const customBox = indicatorBoxForItem(box, {
              index,
              activeIndex:clampedActiveIndex,
              scale,
              edgeGap,
              minIndicatorWidth,
              visibleLeft,
              visibleRight:safeVisibleRight,
              contentWidth
            });
            if(customBox && Number.isFinite(Number(customBox.left)) && Number.isFinite(Number(customBox.width))){
              const left = Number(customBox.left);
              const width = Math.max(minIndicatorWidth, Number(customBox.width));
              return {
                left,
                width,
                center:Number.isFinite(Number(customBox.center)) ? Number(customBox.center) : left + width / 2
              };
            }
          }

          const desiredWidth = Math.max(minIndicatorWidth, fixedWidth != null ? fixedWidth : box.width * scale);
          const maxLeft = Math.max(visibleLeft, safeVisibleRight - desiredWidth);
          const left = clamp(box.center - desiredWidth / 2, visibleLeft, maxLeft);
          return {
            left,
            width:desiredWidth,
            center:left + desiredWidth / 2
          };
        });

        const activeIndicatorBox = indicatorBoxes[clampedActiveIndex] || indicatorBoxes[0];
        return {
          itemBoxes,
          indicatorBoxes,
          activeIndex:clampedActiveIndex,
          contentWidth,
          edgeGap,
          visibleLeft,
          visibleRight:safeVisibleRight,
          width:activeIndicatorBox.width,
          activeLeft:activeIndicatorBox.left,
          maxLeft:Math.max(visibleLeft, safeVisibleRight - activeIndicatorBox.width),
          snapLefts:indicatorBoxes.map((box) => box.left),
          snapWidths:indicatorBoxes.map((box) => box.width),
          snapCenters:(metricOptions.snapBy === "itemCenter" ? itemBoxes : indicatorBoxes).map((box) => box.center),
          __liquidDockModule:true
        };
      }

      function computeSnapTarget(metrics, pointerPosition = {}, snapOptions = {}){
        const snapLefts = Array.isArray(metrics?.snapLefts) ? metrics.snapLefts : [];
        if(!snapLefts.length) return null;

        const snapCenters = Array.isArray(metrics?.snapCenters) && metrics.snapCenters.length
          ? metrics.snapCenters
          : snapLefts.map((left, index) => left + ((metrics.snapWidths && metrics.snapWidths[index]) || metrics.width || 0) / 2);

        const mode = snapOptions.mode || "left";
        const currentWidth = Number(pointerPosition.width ?? metrics?.width ?? 0);
        const targetValue = mode === "center"
          ? Number(pointerPosition.center ?? (Number(pointerPosition.left || 0) + currentWidth / 2))
          : Number(pointerPosition.left ?? pointerPosition.currentLeft ?? 0);
        const targets = mode === "center" ? snapCenters : snapLefts;

        let nearestIndex = 0;
        let nearestDistance = Infinity;
        targets.forEach((value, index) => {
          const distance = Math.abs(targetValue - value);
          if(distance < nearestDistance){
            nearestDistance = distance;
            nearestIndex = index;
          }
        });

        return {
          index:nearestIndex,
          distance:nearestDistance,
          left:snapLefts[nearestIndex],
          width:(metrics.snapWidths && metrics.snapWidths[nearestIndex]) || metrics.width || 0,
          center:snapCenters[nearestIndex],
          __liquidDockModule:true
        };
      }

      function readTranslateX(indicator){
        if(!indicator) return 0;
        const styleTransform = indicator.style ? indicator.style.transform : "";
        const transform = styleTransform || (typeof getComputedStyle === "function" ? getComputedStyle(indicator).transform : "");
        if(!transform || transform === "none") return 0;
        const translateMatch = String(transform).match(/translateX\((-?\d+(?:\.\d+)?)px\)/);
        if(translateMatch) return parseFloat(translateMatch[1]) || 0;
        const matrixMatch = String(transform).match(/matrix(?:3d)?\(([^)]+)\)/);
        if(matrixMatch){
          const parts = matrixMatch[1].split(",").map((part) => parseFloat(part.trim()));
          if(parts.length === 6) return parts[4] || 0;
          if(parts.length === 16) return parts[12] || 0;
        }
        try{
          return new DOMMatrix(transform).m41 || 0;
        }catch(err){
          return 0;
        }
      }

      function getRoot(){
        return typeof config.root === "function" ? config.root() : config.root || null;
      }

      function getDomMetrics(metricOptions = {}){
        const root = getRoot();
        const indicator = root && config.indicatorSelector ? root.querySelector(config.indicatorSelector) : null;
        const items = root && config.itemSelector ? Array.from(root.querySelectorAll(config.itemSelector)) : [];
        if(!root || !indicator || !items.length) return null;
        const activeIndex = typeof config.getActiveIndex === "function" ? config.getActiveIndex({ root, items, indicator }) : 0;
        const boxes = items.map((item) => ({
          left:item.offsetLeft || 0,
          width:item.offsetWidth || 0,
          center:(item.offsetLeft || 0) + (item.offsetWidth || 0) / 2
        }));
        return {
          root,
          indicator,
          items,
          ...computeIndicatorMetrics(boxes, activeIndex, metricOptions)
        };
      }

      function updateIndicator(metricOptions = {}, renderOptions = {}){
        const metrics = getDomMetrics(metricOptions);
        if(!metrics) return null;
        metrics.indicator.style.width = metrics.width + "px";
        const transform = typeof config.transformIndicator === "function"
          ? config.transformIndicator(metrics.activeLeft, metrics, renderOptions)
          : `translateX(${metrics.activeLeft}px)`;
        metrics.indicator.style.transform = transform;
        return metrics;
      }

      function attach(){
        const root = getRoot();
        if(!root || root.dataset.liquidDockBound === "1") return false;
        root.dataset.liquidDockBound = "1";
        if(config.enableClick !== false){
          root.addEventListener("click", (event) => {
            const target = event.target instanceof Element ? event.target.closest(config.itemSelector) : null;
            if(!target) return;
            const items = Array.from(root.querySelectorAll(config.itemSelector));
            const index = items.indexOf(target);
            if(index >= 0 && typeof config.onSelect === "function"){
              config.onSelect(index, target, event);
            }
          });
        }
        return true;
      }

      return Object.freeze({
        computeIndicatorMetrics,
        computeSnapTarget,
        readTranslateX,
        getDomMetrics,
        updateIndicator,
        attach,
        interfaceName:"LiquidDock"
      });
    }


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

    function createAiCoach(deps = {}){
      const protocolModule = deps.recordProtocol;
      const aiAdapter = deps.aiAdapter;
      const buildSystemPrompt = typeof deps.buildSystemPrompt === "function" ? deps.buildSystemPrompt : () => "";
      const normalizeModelOutput = typeof deps.normalizeModelOutput === "function" ? deps.normalizeModelOutput : (value) => String(value || "");
      const now = typeof deps.now === "function" ? deps.now : () => new Date();

      async function sendMessage(request = {}){
        const message = String(request.message || "").trim();
        if(!message) return { ok:false, status:"empty_message", reply:"", record_candidates:[] };
        if(!request.card) throw new Error("请先选择角色卡");
        if(!aiAdapter || typeof aiAdapter.send !== "function") throw new Error("AI adapter 未配置");

        const history = Array.isArray(request.history) ? request.history.slice(-12) : [];
        const protocol = request.protocol || null;
        const trainingContext = request.trainingContext || null;
        const providedMessages = Array.isArray(request.messages)
          ? request.messages
            .filter((item) => item && ["system","user","assistant"].includes(String(item.role || "")))
            .map((item) => ({ role:String(item.role || ""), content:String(item.content || "") }))
          : [];
        const messages = providedMessages.length ? providedMessages : [
          { role:"system", content:buildSystemPrompt(request.card, trainingContext, protocol) },
          ...history.map((item) => ({ role:item.role, content:String(item.content || "") })),
          { role:"user", content:message }
        ];

        const rawResponse = await aiAdapter.send({
          ...request,
          message,
          history,
          protocol,
          trainingContext,
          messages
        });
        const rawModelOutput = normalizeModelOutput(rawResponse);
        if(!rawModelOutput) throw new Error("AI 没有返回可显示内容");

        if(protocol && protocolModule){
          const envelope = protocolModule.parseModelResponse(rawModelOutput, { protocol });
          return {
            ok:envelope.ok,
            status:envelope.ok ? "ok" : "parse_error",
            reply:envelope.reply,
            record_candidates:envelope.record_candidates,
            rejected_candidates:envelope.rejected_candidates || [],
            parseError:envelope.parseError,
            rawModelOutput,
            messages,
            sentAt:now().toISOString()
          };
        }

        return {
          ok:true,
          status:"ok",
          reply: cleanAiDisplayText(rawModelOutput),
          record_candidates:[],
          rejected_candidates:[],
          parseError:"",
          rawModelOutput,
          messages,
          sentAt:now().toISOString()
        };
      }

      return Object.freeze({ sendMessage });
    }

    function createStorageAdapter(storage){
      const target = storage || localStorage;
      return {
        getItem(key){
          return target.getItem(String(key));
        },
        setItem(key, value){
          target.setItem(String(key), String(value));
        },
        removeItem(key){
          target.removeItem(String(key));
        },
        key(index){
          return typeof target.key === "function" ? target.key(index) : null;
        },
        get length(){
          return typeof target.length === "number" ? target.length : 0;
        }
      };
    }

    function createDomainPersistenceAdapter(storage){
      const target = createStorageAdapter(storage || localStorage);
      const writeLog = [];
      function remember(type, key){
        writeLog.push({ type, key:String(key), at:new Date().toISOString() });
      }
      return Object.freeze({
        setJson(key, value){
          target.setItem(key, JSON.stringify(value));
          remember("setJson", key);
          return value;
        },
        setString(key, value){
          target.setItem(key, String(value));
          remember("setString", key);
          return value;
        },
        setPresence(key, enabled){
          if(enabled) target.setItem(key, "1");
          else target.removeItem(key);
          remember(enabled ? "setPresence" : "removePresence", key);
          return !!enabled;
        },
        remove(key){
          target.removeItem(key);
          remember("remove", key);
        },
        getWriteLog(){
          return writeLog.slice();
        },
        clearWriteLog(){
          writeLog.length = 0;
        }
      });
    }

    const domainPersistence = createDomainPersistenceAdapter(localStorage);

    function cloneAppStateValue(value){
      if(value === undefined) return undefined;
      return JSON.parse(JSON.stringify(value));
    }

    function asPlainObject(value, fallback = {}){
      return value && typeof value === "object" && !Array.isArray(value) ? value : fallback;
    }

    function asArray(value, fallback = []){
      return Array.isArray(value) ? value : fallback;
    }

    function normalizeAppStateForm(value){
      const source = asPlainObject(value, {});
      return {
        ...defaultForm,
        ...source
      };
    }

    function normalizeAppStateString(value, fallback = ""){
      return typeof value === "string" ? value : String(value ?? fallback);
    }

    function normalizeAppStateNumber(value, fallback = 0){
      const next = Number(value);
      return Number.isFinite(next) ? next : fallback;
    }

    function normalizeAppStateBoolean(value){
      return value === true || value === "1";
    }

    function normalizeAppStateRecordProtocols(value){
      const safe = [];
      const seen = new Set();
      asArray(value).forEach((item) => {
        const protocol = normalizeRecordProtocol(item);
        const validation = validateRecordProtocol(protocol);
        if(!validation.ok || seen.has(protocol.id)) return;
        seen.add(protocol.id);
        safe.push(protocol);
      });
      return safe;
    }

    function createAppStateDefaults(){
      return {
        form: { ...defaultForm },
        history: [],
        dailyLogs: {},
        lastCloudSyncAt: "",
        planChecks: {},
        planCheckMeta: {},
        planTemplate: normalizePlanTemplate(DEFAULT_PLAN_TEMPLATE),
        tempDailyPlanOverrides: {},
        activePlanDay: 0,
        counterValue: 0,
        timerRemainingMs: 60000,
        timerInitialMs: 60000,
        timerEndAt: 0,
        timerRunning: false,
        timerAlarmPending: false,
        localStateMeta: {},
        pageBackground: "",
        aiSettings: normalizeAiSettings({}),
        aiFeedbackHistory: [],
        aiLastFeedback: null,
        aiWeeklySummaries: {},
        aiPetState: null,
        aiPetIcon: "",
        aiMilestones: {},
        characterCards: [],
        activeCharacterCardId: "",
        characterChatHistory: [],
        recordProtocols: [],
        activeRecordProtocolId: DEFAULT_RECORD_PROTOCOL_ID,
        recordProtocolDebug: false,
        recordProtocolLastDebug: null,
        activeTrainingReference: null,
        trainingCaptureCards: [],
        trainingSession: null,
        formDraftBackup: null,
        customExerciseLibrary: [],
        exerciseTemplateDrafts: [],
        updatedAt: ""
      };
    }

    function createAppStateSchema(){
      const jsonField = (key, fallback, normalize = (value) => value) => ({
        key,
        read(raw){
          return normalize(safeJsonParse(raw || "null", cloneAppStateValue(fallback)));
        },
        write(storage, value){
          storage.setItem(key, JSON.stringify(normalize(value)));
        }
      });

      const stringField = (key, fallback = "") => ({
        key,
        read(raw){
          return raw === null ? fallback : String(raw);
        },
        write(storage, value){
          const text = String(value || "");
          if(text) storage.setItem(key, text);
          else storage.removeItem(key);
        }
      });

      const numberField = (key, fallback = 0) => ({
        key,
        read(raw){
          return raw === null ? fallback : normalizeAppStateNumber(raw, fallback);
        },
        write(storage, value){
          storage.setItem(key, String(normalizeAppStateNumber(value, fallback)));
        }
      });

      const booleanFlagField = (key, fallback = false) => ({
        key,
        read(raw){
          return raw === null ? fallback : raw === "1";
        },
        write(storage, value){
          storage.setItem(key, value ? "1" : "0");
        }
      });

      const booleanPresenceField = (key) => ({
        key,
        read(raw){
          return raw === "1";
        },
        write(storage, value){
          if(value) storage.setItem(key, "1");
          else storage.removeItem(key);
        }
      });

      return {
        form: jsonField(FORM_KEY, defaultForm, normalizeAppStateForm),
        history: jsonField(HISTORY_KEY, [], (value) => asArray(value, [])),
        dailyLogs: jsonField(DAILY_LOGS_KEY, {}, (value) => asPlainObject(value, {})),
        lastCloudSyncAt: stringField(LAST_CLOUD_SYNC_AT_KEY, ""),
        planChecks: jsonField(PLAN_CHECKS_KEY, {}, (value) => asPlainObject(value, {})),
        planCheckMeta: jsonField(PLAN_CHECK_META_KEY, {}, (value) => asPlainObject(value, {})),
        planTemplate: jsonField(PLAN_TEMPLATE_KEY, DEFAULT_PLAN_TEMPLATE, normalizePlanTemplate),
        tempDailyPlanOverrides: jsonField(TEMP_DAILY_PLAN_OVERRIDES_KEY, {}, normalizeTempDailyPlanOverrides),
        activePlanDay: numberField(ACTIVE_PLAN_DAY_KEY, 0),
        counterValue: numberField(COUNTER_KEY, 0),
        timerRemainingMs: numberField(TIMER_REMAINING_KEY, 60000),
        timerInitialMs: numberField(TIMER_INITIAL_KEY, 60000),
        timerEndAt: numberField(TIMER_END_AT_KEY, 0),
        timerRunning: booleanFlagField(TIMER_RUNNING_KEY, false),
        timerAlarmPending: booleanFlagField(TIMER_ALARM_PENDING_KEY, false),
        localStateMeta: jsonField(LOCAL_STATE_META_KEY, {}, (value) => asPlainObject(value, {})),
        pageBackground: stringField(PAGE_BG_KEY, ""),
        aiSettings: jsonField(AI_SETTINGS_KEY, {}, normalizeAiSettings),
        aiFeedbackHistory: jsonField(AI_FEEDBACK_HISTORY_KEY, [], (value) => asArray(value, []).slice(0, 50)),
        aiLastFeedback: jsonField(AI_LAST_FEEDBACK_KEY, null, (value) => value && typeof value === "object" ? value : null),
        aiWeeklySummaries: jsonField(AI_WEEKLY_SUMMARIES_KEY, {}, (value) => asPlainObject(value, {})),
        aiPetState: jsonField(AI_PET_STATE_KEY, null, (value) => value && typeof value === "object" ? value : null),
        aiPetIcon: stringField(AI_PET_ICON_KEY, ""),
        aiMilestones: jsonField(AI_MILESTONE_KEY, {}, (value) => asPlainObject(value, {})),
        characterCards: jsonField(CHARACTER_CARDS_KEY, [], normalizeCharacterCardList),
        activeCharacterCardId: stringField(ACTIVE_CHARACTER_CARD_ID_KEY, ""),
        characterChatHistory: jsonField(CHARACTER_CHAT_HISTORY_KEY, [], (value) => asArray(value, []).slice(-40)),
        recordProtocols: jsonField(RECORD_PROTOCOLS_KEY, [], normalizeAppStateRecordProtocols),
        activeRecordProtocolId: stringField(ACTIVE_RECORD_PROTOCOL_ID_KEY, DEFAULT_RECORD_PROTOCOL_ID),
        recordProtocolDebug: booleanPresenceField(RECORD_PROTOCOL_DEBUG_KEY),
        recordProtocolLastDebug: jsonField(RECORD_PROTOCOL_LAST_DEBUG_KEY, null, (value) => value && typeof value === "object" ? value : null),
        activeTrainingReference: jsonField(ACTIVE_TRAINING_REFERENCE_KEY, null, (value) => value && typeof value === "object" ? value : null),
        trainingCaptureCards: jsonField(TRAINING_CAPTURE_CARDS_KEY, [], (value) => asArray(value, [])),
        trainingSession: jsonField(TRAINING_SESSION_KEY, null, (value) => value && typeof value === "object" ? value : null),
        formDraftBackup: jsonField(FORM_DRAFT_BACKUP_KEY, null, (value) => value && typeof value === "object" ? value : null),
        customExerciseLibrary: jsonField(CUSTOM_EXERCISE_LIBRARY_KEY, [], (value) => asArray(value, []).map((action) => normalizeExerciseLibraryAction(action))),
        exerciseTemplateDrafts: jsonField(EXERCISE_TEMPLATE_DRAFTS_KEY, [], (value) => asArray(value, []))
      };
    }

    function normalizeAppStateSnapshot(snapshot){
      if(!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)){
        throw new Error("备份文件不是有效的对象");
      }

      const defaults = createAppStateDefaults();
      const source = { ...snapshot };
      const form = { ...asPlainObject(source.form, {}) };

      const embeddedMap = {
        __pageBackground: "pageBackground",
        __dailyLogs: "dailyLogs",
        __planChecks: "planChecks",
        __planCheckMeta: "planCheckMeta",
        __planTemplate: "planTemplate",
        __tempDailyPlanOverrides: "tempDailyPlanOverrides",
        __lastCloudSyncAt: "lastCloudSyncAt",
        __updatedAt: "updatedAt",
        __aiWeeklySummaries: "aiWeeklySummaries",
        __aiSettings: "aiSettings",
        __aiFeedbackHistory: "aiFeedbackHistory",
        __aiLastFeedback: "aiLastFeedback",
        __aiPetState: "aiPetState",
        __aiPetIcon: "aiPetIcon",
        __aiMilestones: "aiMilestones",
        __characterCards: "characterCards",
        __activeCharacterCardId: "activeCharacterCardId",
        __characterChatHistory: "characterChatHistory",
        __recordProtocols: "recordProtocols",
        __activeRecordProtocolId: "activeRecordProtocolId",
        __recordProtocolDebug: "recordProtocolDebug",
        __trainingSession: "trainingSession",
        __customExerciseLibrary: "customExerciseLibrary",
        __exerciseTemplateDrafts: "exerciseTemplateDrafts"
      };

      Object.entries(embeddedMap).forEach(([legacyKey, stateKey]) => {
        const currentValue = source[stateKey];
        const defaultValue = defaults[stateKey];
        const hasOnlyDefaultValue = JSON.stringify(currentValue) === JSON.stringify(defaultValue);
        const hasEmptyValue = currentValue === undefined ||
          currentValue === "" ||
          currentValue === null ||
          (Array.isArray(currentValue) && currentValue.length === 0) ||
          (currentValue && typeof currentValue === "object" && !Array.isArray(currentValue) && Object.keys(currentValue).length === 0);
        if(form[legacyKey] !== undefined && (hasEmptyValue || hasOnlyDefaultValue)){
          source[stateKey] = form[legacyKey];
        }
        delete form[legacyKey];
      });

      const next = {
        ...defaults,
        form: normalizeAppStateForm(form),
        history: asArray(source.history, defaults.history),
        dailyLogs: asPlainObject(source.dailyLogs, defaults.dailyLogs),
        lastCloudSyncAt: normalizeAppStateString(source.lastCloudSyncAt, defaults.lastCloudSyncAt),
        planChecks: asPlainObject(source.planChecks, defaults.planChecks),
        planCheckMeta: asPlainObject(source.planCheckMeta, defaults.planCheckMeta),
        planTemplate: normalizePlanTemplate(source.planTemplate || defaults.planTemplate),
        tempDailyPlanOverrides: normalizeTempDailyPlanOverrides(source.tempDailyPlanOverrides || defaults.tempDailyPlanOverrides),
        activePlanDay: normalizeAppStateNumber(source.activePlanDay, defaults.activePlanDay),
        counterValue: normalizeAppStateNumber(source.counterValue, defaults.counterValue),
        timerRemainingMs: normalizeAppStateNumber(source.timerRemainingMs, defaults.timerRemainingMs),
        timerInitialMs: normalizeAppStateNumber(source.timerInitialMs, defaults.timerInitialMs),
        timerEndAt: normalizeAppStateNumber(source.timerEndAt, defaults.timerEndAt),
        timerRunning: normalizeAppStateBoolean(source.timerRunning),
        timerAlarmPending: normalizeAppStateBoolean(source.timerAlarmPending),
        localStateMeta: asPlainObject(source.localStateMeta, defaults.localStateMeta),
        pageBackground: normalizeAppStateString(source.pageBackground, defaults.pageBackground),
        aiSettings: normalizeAiSettings(source.aiSettings || defaults.aiSettings),
        aiFeedbackHistory: asArray(source.aiFeedbackHistory, defaults.aiFeedbackHistory).slice(0, 50),
        aiLastFeedback: source.aiLastFeedback && typeof source.aiLastFeedback === "object" ? source.aiLastFeedback : defaults.aiLastFeedback,
        aiWeeklySummaries: asPlainObject(source.aiWeeklySummaries, defaults.aiWeeklySummaries),
        aiPetState: source.aiPetState && typeof source.aiPetState === "object" ? source.aiPetState : defaults.aiPetState,
        aiPetIcon: normalizeAppStateString(source.aiPetIcon, defaults.aiPetIcon),
        aiMilestones: asPlainObject(source.aiMilestones, defaults.aiMilestones),
        characterCards: normalizeCharacterCardList(source.characterCards || defaults.characterCards),
        activeCharacterCardId: normalizeAppStateString(source.activeCharacterCardId, defaults.activeCharacterCardId),
        characterChatHistory: asArray(source.characterChatHistory, defaults.characterChatHistory).slice(-40),
        recordProtocols: normalizeAppStateRecordProtocols(source.recordProtocols || defaults.recordProtocols),
        activeRecordProtocolId: normalizeAppStateString(source.activeRecordProtocolId || DEFAULT_RECORD_PROTOCOL_ID, DEFAULT_RECORD_PROTOCOL_ID),
        recordProtocolDebug: normalizeAppStateBoolean(source.recordProtocolDebug),
        recordProtocolLastDebug: source.recordProtocolLastDebug && typeof source.recordProtocolLastDebug === "object" ? source.recordProtocolLastDebug : defaults.recordProtocolLastDebug,
        activeTrainingReference: source.activeTrainingReference && typeof source.activeTrainingReference === "object" ? source.activeTrainingReference : defaults.activeTrainingReference,
        trainingCaptureCards: asArray(source.trainingCaptureCards, defaults.trainingCaptureCards),
        trainingSession: source.trainingSession && typeof source.trainingSession === "object" ? source.trainingSession : defaults.trainingSession,
        formDraftBackup: source.formDraftBackup && typeof source.formDraftBackup === "object" ? source.formDraftBackup : defaults.formDraftBackup,
        customExerciseLibrary: asArray(source.customExerciseLibrary, defaults.customExerciseLibrary).map((action) => normalizeExerciseLibraryAction(action)),
        exerciseTemplateDrafts: asArray(source.exerciseTemplateDrafts, defaults.exerciseTemplateDrafts),
        updatedAt: normalizeAppStateString(source.updatedAt, defaults.updatedAt)
      };

      if(next.activeCharacterCardId && !next.characterCards.some((card) => card.id === next.activeCharacterCardId)){
        next.activeCharacterCardId = "";
      }

      const recordProtocolIds = new Set([DEFAULT_RECORD_PROTOCOL_ID, RECORD_PROTOCOL_DISABLED_ID, ...next.recordProtocols.map((protocol) => protocol.id)]);
      if(!recordProtocolIds.has(next.activeRecordProtocolId)){
        next.activeRecordProtocolId = DEFAULT_RECORD_PROTOCOL_ID;
      }

      return next;
    }

    function createAppState(options = {}){
      const storage = createStorageAdapter(options.storage || localStorage);
      const now = typeof options.now === "function" ? options.now : () => new Date();
      const schema = createAppStateSchema();
      const managedKeys = Object.values(schema).map((field) => field.key);
      const listeners = new Set();
      let state = createAppStateDefaults();

      function notify(change){
        const snapshot = getState();
        listeners.forEach((listener) => {
          try{
            listener(snapshot, change);
          }catch(err){
            console.error("AppState subscriber failed", err);
          }
        });
      }

      function readStorageState(){
        const defaults = createAppStateDefaults();
        const next = { ...defaults };
        Object.entries(schema).forEach(([name, field]) => {
          const raw = storage.getItem(field.key);
          if(raw === null){
            next[name] = cloneAppStateValue(defaults[name]);
            return;
          }
          next[name] = field.read(raw);
        });

        let normalized = normalizeAppStateSnapshot(next);
        normalized.localStateMeta = asPlainObject(next.localStateMeta, {});
        normalized.updatedAt = String(normalized.localStateMeta?.updated_at || normalized.localStateMeta?.updatedAt || "");
        if(options.initialState){
          normalized = normalizeAppStateSnapshot({ ...normalized, ...options.initialState });
        }
        return normalized;
      }

      function persist(nextState, fields = Object.keys(schema)){
        fields.forEach((name) => {
          const field = schema[name];
          if(!field) return;
          field.write(storage, nextState[name]);
        });
      }

      function load(){
        state = readStorageState();
        return getState();
      }

      function getState(){
        return cloneAppStateValue(state);
      }

      function patch(partialState, meta = {}){
        const clean = {};
        Object.keys(partialState || {}).forEach((key) => {
          if(schema[key] || key === "updatedAt"){
            clean[key] = partialState[key];
          }
        });

        const candidate = normalizeAppStateSnapshot({
          ...state,
          ...clean
        });
        const changedFields = Object.keys(clean).filter((key) => schema[key] && JSON.stringify(state[key]) !== JSON.stringify(candidate[key]));

        if(changedFields.length === 0 && !clean.updatedAt){
          return getState();
        }

        const updatedAt = clean.updatedAt || now().toISOString();
        candidate.updatedAt = updatedAt;
        candidate.localStateMeta = {
          ...asPlainObject(candidate.localStateMeta, {}),
          updated_at: updatedAt,
          reason: meta.reason || candidate.localStateMeta?.reason || "AppState patch"
        };

        state = candidate;
        persist(state, Array.from(new Set([...changedFields, "localStateMeta"])));
        notify({ type:"patch", reason: meta.reason || "", changedFields });
        return getState();
      }

      function resetLocal(meta = {}){
        managedKeys.forEach((key) => storage.removeItem(key));
        state = createAppStateDefaults();
        notify({ type:"resetLocal", reason: meta.reason || "" });
        return getState();
      }

      function clearLocalData(options = {}){
        const previous = getState();
        resetLocal({ reason: options.reason || "clearLocalData" });
        if(options.preserveSettings){
          const preserved = {
            aiSettings: previous.aiSettings,
            cloudAutoSync: previous.cloudAutoSync
          };
          patch(preserved, { reason:"preserve settings after clear" });
        }
        return getState();
      }

      function exportSnapshot(){
        const snapshot = getState();
        return {
          form: snapshot.form,
          history: snapshot.history,
          dailyLogs: snapshot.dailyLogs,
          lastCloudSyncAt: snapshot.lastCloudSyncAt,
          planChecks: snapshot.planChecks,
          planCheckMeta: snapshot.planCheckMeta,
          planTemplate: snapshot.planTemplate,
          tempDailyPlanOverrides: snapshot.tempDailyPlanOverrides,
          activePlanDay: snapshot.activePlanDay,
          counterValue: snapshot.counterValue,
          timerRemainingMs: snapshot.timerRemainingMs,
          timerInitialMs: snapshot.timerInitialMs,
          timerEndAt: snapshot.timerEndAt,
          timerRunning: snapshot.timerRunning,
          timerAlarmPending: snapshot.timerAlarmPending,
          localStateMeta: snapshot.localStateMeta,
          aiWeeklySummaries: snapshot.aiWeeklySummaries,
          pageBackground: snapshot.pageBackground,
          aiSettings: snapshot.aiSettings,
          aiFeedbackHistory: snapshot.aiFeedbackHistory,
          aiLastFeedback: snapshot.aiLastFeedback,
          aiPetState: snapshot.aiPetState,
          aiPetIcon: snapshot.aiPetIcon,
          aiMilestones: snapshot.aiMilestones,
          characterCards: snapshot.characterCards,
          activeCharacterCardId: snapshot.activeCharacterCardId,
          characterChatHistory: snapshot.characterChatHistory,
          recordProtocols: snapshot.recordProtocols,
          activeRecordProtocolId: snapshot.activeRecordProtocolId,
          recordProtocolDebug: snapshot.recordProtocolDebug,
          recordProtocolLastDebug: snapshot.recordProtocolLastDebug,
          activeTrainingReference: snapshot.activeTrainingReference,
          trainingCaptureCards: snapshot.trainingCaptureCards,
          trainingSession: snapshot.trainingSession,
          formDraftBackup: snapshot.formDraftBackup,
          customExerciseLibrary: snapshot.customExerciseLibrary,
          exerciseTemplateDrafts: snapshot.exerciseTemplateDrafts,
          updatedAt: snapshot.updatedAt
        };
      }

      function importSnapshot(snapshot, meta = {}){
        const next = normalizeAppStateSnapshot(snapshot);
        const updatedAt = next.updatedAt || now().toISOString();
        next.updatedAt = updatedAt;
        next.localStateMeta = {
          ...asPlainObject(next.localStateMeta, {}),
          updated_at: updatedAt,
          reason: meta.reason || meta.source || "importSnapshot"
        };
        state = next;
        persist(state);
        notify({ type:"importSnapshot", reason: meta.reason || meta.source || "", source: meta.source || "" });
        return getState();
      }

      function subscribe(listener){
        listeners.add(listener);
        return () => listeners.delete(listener);
      }

      load();

      return Object.freeze({
        load,
        getState,
        patch,
        resetLocal,
        clearLocalData,
        exportSnapshot,
        importSnapshot,
        subscribe,
        managedKeys: Object.freeze([...managedKeys])
      });
    }



    function getSnapshotUpdatedAt(snapshot){
      return String(snapshot?.updatedAt || snapshot?.localStateMeta?.updated_at || snapshot?.localStateMeta?.updatedAt || snapshot?.lastCloudSyncAt || inferSnapshotContentUpdatedAt(snapshot) || "");
    }

    function inferSnapshotContentUpdatedAt(snapshot){
      const source = asPlainObject(snapshot, {});
      const candidates = [
        source.updatedAt,
        source.localStateMeta?.updated_at,
        source.localStateMeta?.updatedAt,
        source.lastCloudSyncAt
      ];

      Object.values(asPlainObject(source.planCheckMeta, {})).forEach((meta) => {
        if(!meta || typeof meta !== "object") return;
        candidates.push(meta.updatedAt, meta.createdAt, meta.capturedAt);
      });

      Object.values(asPlainObject(source.dailyLogs, {})).forEach((log) => {
        if(!log || typeof log !== "object") return;
        candidates.push(log.updatedAtIso, log.updatedAt, log.createdAtIso, log.createdAt);
        [
          ...asArray(log.records),
          ...asArray(log.aiCaptureRecords),
          ...asArray(log.extraTrainingEvents),
          ...asArray(log.planProgressItems)
        ].forEach((item) => {
          if(!item || typeof item !== "object") return;
          candidates.push(item.updatedAtIso, item.updatedAt, item.capturedAt, item.createdAt);
        });
      });

      asArray(source.history).forEach((entry) => {
        if(!entry || typeof entry !== "object") return;
        candidates.push(entry.updatedAtIso, entry.updatedAt, entry.createdAtIso, entry.createdAt);
        if(typeof entry.id === "number" && entry.id > 946684800000){
          candidates.push(new Date(entry.id).toISOString());
        }
      });

      const session = asPlainObject(source.trainingSession, null);
      if(session){
        candidates.push(session.updatedAtIso, session.updatedAt, session.startedAt, session.createdAt);
      }

      let bestMs = 0;
      let bestValue = "";
      candidates.forEach((value) => {
        const ms = Date.parse(value || "");
        if(Number.isFinite(ms) && ms > bestMs){
          bestMs = ms;
          bestValue = String(value);
        }
      });
      return bestValue;
    }

    function withCloudOperationTimeout(task, label, timeoutMs = 20000){
      const limit = Number(timeoutMs);
      if(!Number.isFinite(limit) || limit <= 0){
        return Promise.resolve().then(() => task(undefined));
      }
      let timer = 0;
      const controller = typeof AbortController === "function" ? new AbortController() : null;
      return Promise.race([
        Promise.resolve().then(() => task(controller ? controller.signal : undefined)),
        new Promise((_, reject) => {
          timer = setTimeout(() => {
            const err = new Error(`${label} timed out after ${limit}ms`);
            err.name = "TimeoutError";
            reject(err);
            if(controller) controller.abort(err);
          }, limit);
        })
      ]).finally(() => clearTimeout(timer));
    }

    function readCloudAdapterSnapshot(cloudAdapter, payload){
      const source = cloudAdapter && typeof cloudAdapter.toAppSnapshot === "function"
        ? cloudAdapter.toAppSnapshot(payload)
        : (payload && typeof payload === "object" && payload.snapshot ? payload.snapshot : payload);
      return normalizeAppStateSnapshot(source);
    }

    function getCloudMergeIdentity(item, index = 0){
      if(item && typeof item === "object" && !Array.isArray(item)){
        const keys = ["id", "recordId", "candidateId", "attemptId", "eventId", "sourceRecordId", "itemId", "planItemId"];
        for(const key of keys){
          if(item[key] !== undefined && item[key] !== null && String(item[key]).trim()){
            return `${key}:${String(item[key]).trim()}`;
          }
        }
      }
      try{
        return `json:${JSON.stringify(item)}`;
      }catch(err){
        return `index:${index}`;
      }
    }

    function mergeCloudUniqueArray(preferred = [], secondary = [], identityFn = getCloudMergeIdentity){
      const merged = [];
      const seen = new Set();
      [preferred, secondary].forEach((list) => {
        asArray(list, []).forEach((item, index) => {
          const key = identityFn(item, index);
          if(seen.has(key)) return;
          seen.add(key);
          merged.push(cloneAppStateValue(item));
        });
      });
      return merged;
    }

    function getCloudPlanProgressIdentity(item, index = 0){
      if(item && typeof item === "object" && !Array.isArray(item)){
        const key = item.itemId || item.planItemId || item.id || item.snapshotItemText || item.snapshotDisplayName;
        if(key !== undefined && key !== null && String(key).trim()) return `plan:${String(key).trim()}`;
      }
      return getCloudMergeIdentity(item, index);
    }

    function getCloudPlanProgressScore(item){
      if(!item || typeof item !== "object" || Array.isArray(item)) return 0;
      const completed = Number(item.completedAmount ?? item.completed ?? item.amount ?? 0) || 0;
      const target = Number(item.targetAmount ?? item.target ?? 0) || 0;
      const checked = item.checked === true || item.completed === true || (target > 0 && completed >= target);
      return (checked ? 1000000 : 0) + completed;
    }

    function mergeCloudPlanProgressItems(preferred = [], secondary = []){
      const map = new Map();
      [secondary, preferred].forEach((list) => {
        asArray(list, []).forEach((item, index) => {
          const key = getCloudPlanProgressIdentity(item, index);
          const existing = map.get(key);
          if(item?.groupRecordUpdatedAt || existing?.groupRecordUpdatedAt){
            if(String(item?.groupRecordUpdatedAt||"") >= String(existing?.groupRecordUpdatedAt||""))map.set(key,cloneAppStateValue(item));
            return;
          }
          if(!existing || getCloudPlanProgressScore(item) >= getCloudPlanProgressScore(existing)){
            map.set(key, cloneAppStateValue(item));
          }
        });
      });
      return Array.from(map.values());
    }

    function mergeCloudTruthMap(preferred = {}, secondary = {}){
      const result = { ...asPlainObject(secondary, {}), ...asPlainObject(preferred, {}) };
      Object.keys(asPlainObject(secondary, {})).forEach((key) => {
        if(secondary[key] === true || preferred[key] === true) result[key] = true;
      });
      return result;
    }

    function mergeCloudDailyLog(preferredLog = {}, secondaryLog = {}){
      const preferred = asPlainObject(preferredLog, {});
      const secondary = asPlainObject(secondaryLog, {});
      const merged = {
        ...cloneAppStateValue(secondary),
        ...cloneAppStateValue(preferred)
      };
      if(window.TrainingCore){
        merged.exerciseEntries = window.TrainingCore.mergeEntries(preferred.exerciseEntries, secondary.exerciseEntries);
        if(merged.exerciseEntries.length) merged.schemaVersion = Math.max(3, Number(merged.schemaVersion) || 0);
      }
      merged.records = mergeCloudUniqueArray(preferred.records, secondary.records);
      merged.aiCaptureRecords = mergeCloudUniqueArray(preferred.aiCaptureRecords, secondary.aiCaptureRecords);
      merged.captureAttempts = mergeCloudUniqueArray(preferred.captureAttempts, secondary.captureAttempts);
      merged.extraTrainingEvents = mergeCloudUniqueArray(preferred.extraTrainingEvents, secondary.extraTrainingEvents);
      merged.planProgressItems = mergeCloudPlanProgressItems(preferred.planProgressItems, secondary.planProgressItems);

      const planWinner=String(preferred.planEditedAt||"")>=String(secondary.planEditedAt||"")?preferred:secondary;
      if(planWinner.planEditedAt){
        const other=planWinner===preferred?secondary:preferred;
        for(const key of ["allItems","planDay","focus","planEditedAt","planRevisions","snapshotVersion","isTemporaryPlan"]) if(planWinner[key]!==undefined)merged[key]=cloneAppStateValue(planWinner[key]);
        merged.planProgressItems=(planWinner.planProgressItems||[]).map(p=>{
          const old=(other.planProgressItems||[]).find(q=>q.snapshotItemText===p.snapshotItemText && q.exerciseKey===p.exerciseKey);
          return old?{...p,completedAmount:Math.max(Number(p.completedAmount)||0,Number(old.completedAmount)||0)}:p;
        });
        const valid=new Set(merged.planProgressItems.map(p=>p.itemId));
        merged.exerciseEntries=(merged.exerciseEntries||[]).map(e=>{
          const winnerEntry=(planWinner.exerciseEntries||[]).find(x=>x.id===e.id);
          if(winnerEntry)return {...e,planItemId:winnerEntry.planItemId,reconciliationState:winnerEntry.reconciliationState,previousPlanItemId:winnerEntry.previousPlanItemId};
          if(!e.planItemId || valid.has(e.planItemId))return e;
          const old=(other.planProgressItems||[]).find(p=>p.itemId===e.planItemId);
          const next=old && merged.planProgressItems.find(p=>p.snapshotItemText===old.snapshotItemText && p.exerciseKey===old.exerciseKey);
          return {...e,planItemId:next?.itemId||null,previousPlanItemId:e.planItemId};
        });
      }
      if(window.TrainingCore) window.TrainingCore.rebuildSetProgress(merged);
      merged.completedItems = mergeCloudUniqueArray(preferred.completedItems, secondary.completedItems, (item) => `completed:${String(item)}`);
      merged.completedCount = Math.max(Number(preferred.completedCount) || 0, Number(secondary.completedCount) || 0, Number(merged.completedCount) || 0);
      merged.totalItems = Math.max(Number(preferred.totalItems) || 0, Number(secondary.totalItems) || 0, Number(merged.totalItems) || 0);
      if(planWinner.planEditedAt){ merged.completedItems=(merged.planProgressItems||[]).filter(p=>p.status==="completed").map(p=>p.snapshotItemText);merged.completedCount=merged.completedItems.length;merged.totalItems=(merged.allItems||[]).length; }
      return merged;
    }

    function mergeCloudDailyLogs(preferred = {}, secondary = {}){
      const result = {};
      const preferredLogs = asPlainObject(preferred, {});
      const secondaryLogs = asPlainObject(secondary, {});
      Array.from(new Set([...Object.keys(secondaryLogs), ...Object.keys(preferredLogs)])).forEach((dateIso) => {
        result[dateIso] = mergeCloudDailyLog(preferredLogs[dateIso], secondaryLogs[dateIso]);
        if(!result[dateIso].date) result[dateIso].date = dateIso;
      });
      return result;
    }

    function mergeCloudAppStateSnapshots(localSnapshot, remoteSnapshot, updatedAt, options = {}){
      const local = normalizeAppStateSnapshot(localSnapshot);
      const remote = normalizeAppStateSnapshot(remoteSnapshot);
      const localMs = parseTimeMs(getSnapshotUpdatedAt(local));
      const remoteMs = parseTimeMs(getSnapshotUpdatedAt(remote));
      const preferred = options.preferLocalSnapshot === true || localMs >= remoteMs ? local : remote;
      const secondary = preferred === local ? remote : local;
      const preferLocalPlanChecks = options.preferLocalPlanChecks === true;
      const planCheckSource = preferLocalPlanChecks ? local : preferred;
      const planCheckSecondary = preferLocalPlanChecks ? remote : secondary;
      const mergedSnapshot = normalizeAppStateSnapshot({
        ...secondary,
        ...preferred,
        tempDailyPlanOverrides: mergeDailyPlanOverrides(local.tempDailyPlanOverrides, remote.tempDailyPlanOverrides),
        history: mergeCloudUniqueArray(preferred.history, secondary.history),
        dailyLogs: mergeCloudDailyLogs(preferred.dailyLogs, secondary.dailyLogs),
        planChecks: preferLocalPlanChecks
          ? asPlainObject(planCheckSource.planChecks, {})
          : mergeCloudTruthMap(planCheckSource.planChecks, planCheckSecondary.planChecks),
        planCheckMeta: preferLocalPlanChecks
          ? asPlainObject(planCheckSource.planCheckMeta, {})
          : { ...asPlainObject(planCheckSecondary.planCheckMeta, {}), ...asPlainObject(planCheckSource.planCheckMeta, {}) },
        aiWeeklySummaries: { ...asPlainObject(secondary.aiWeeklySummaries, {}), ...asPlainObject(preferred.aiWeeklySummaries, {}) },
        aiFeedbackHistory: mergeCloudUniqueArray(preferred.aiFeedbackHistory, secondary.aiFeedbackHistory),
        characterChatHistory: mergeCloudUniqueArray(preferred.characterChatHistory, secondary.characterChatHistory).slice(-40),
        trainingSession: window.TrainingCore && preferred.trainingSession?.id && preferred.trainingSession.id === secondary.trainingSession?.id
          ? {...preferred.trainingSession, setEntries:window.TrainingCore.mergeEntries(preferred.trainingSession.setEntries, secondary.trainingSession.setEntries)}
          : preferred.trainingSession,
        trainingCaptureCards: mergeCloudUniqueArray(preferred.trainingCaptureCards, secondary.trainingCaptureCards),
        customExerciseLibrary: mergeCloudUniqueArray(preferred.customExerciseLibrary, secondary.customExerciseLibrary),
        exerciseTemplateDrafts: mergeCloudUniqueArray(preferred.exerciseTemplateDrafts, secondary.exerciseTemplateDrafts),
        lastCloudSyncAt: updatedAt || preferred.lastCloudSyncAt || secondary.lastCloudSyncAt,
        updatedAt: updatedAt || preferred.updatedAt || secondary.updatedAt
      });
      if(window.TrainingCore){
        const weekDates = getPlanDays().map((day, index) => getDateForPlanDayInCurrentWeek(day.day, index));
        for(const log of Object.values(mergedSnapshot.dailyLogs || {})){
          if(!weekDates.includes(log.date)) continue;
          if(log.planEditedAt){
            const dayIndex=getPlanDays().findIndex((day,i)=>getDateForPlanDayInCurrentWeek(day.day,i)===log.date);
            Object.keys(mergedSnapshot.planChecks).filter(key=>key.startsWith(`d${dayIndex}_i`)).forEach(key=>delete mergedSnapshot.planChecks[key]);
            for(const item of (log.planProgressItems||[]))if(item.status==='completed')mergedSnapshot.planChecks[item.planCheckKey]=true;
          }
          for(const item of (log.planProgressItems || [])){
            if(!item.setRecordManaged || !item.planCheckKey) continue;
            if(item.status === "completed") mergedSnapshot.planChecks[item.planCheckKey] = true;
            else delete mergedSnapshot.planChecks[item.planCheckKey];
          }
        }
      }
      return mergedSnapshot;
    }

    function createCloudSync(options = {}){
      const appStatePort = options.appState;
      const cloudAdapter = options.cloudAdapter;
      const now = typeof options.now === "function" ? options.now : () => new Date();
      const operationTimeoutMs = Number.isFinite(Number(options.operationTimeoutMs)) ? Number(options.operationTimeoutMs) : 20000;

      if(!appStatePort || typeof appStatePort.exportSnapshot !== "function" || typeof appStatePort.importSnapshot !== "function"){
        throw new Error("createCloudSync requires an AppState snapshot interface");
      }
      if(!cloudAdapter || typeof cloudAdapter.pushSnapshot !== "function" || typeof cloudAdapter.pullSnapshot !== "function"){
        throw new Error("createCloudSync requires a cloud adapter with pushSnapshot/pullSnapshot");
      }

      let status = {
        phase: "idle",
        lastSyncedAt: "",
        error: "",
        blocked: false
      };

      function setStatus(next){
        status = {
          ...status,
          ...next
        };
        return getStatus();
      }

      function getStatus(){
        return { ...status };
      }

      async function pullSnapshot(params = {}){
        const { userId, reason = "pullSnapshot" } = params || {};
        if(!userId) throw new Error("缺少云端用户，无法读取快照");
        setStatus({ phase:"pulling", error:"", blocked:false });
        try{
          const remote = await withCloudOperationTimeout(
            (signal) => cloudAdapter.pullSnapshot({ userId, reason, signal }),
            "Cloud pull",
            operationTimeoutMs
          );
          if(!remote){
            setStatus({ phase:"missing", error:"", blocked:false });
            return { ok:false, missing:true, snapshot:null, remote:null };
          }
          const snapshot = readCloudAdapterSnapshot(cloudAdapter, remote);
          setStatus({
            phase:"pulled",
            lastSyncedAt: getSnapshotUpdatedAt(snapshot),
            error:"",
            blocked:false
          });
          return {
            ok:true,
            missing:false,
            snapshot,
            remote,
            updatedAt: getSnapshotUpdatedAt(snapshot)
          };
        }catch(err){
          setStatus({ phase:"error", error:getCloudErrorMessage(err), blocked:false });
          throw err;
        }
      }

      async function pushSnapshot(params = {}){
        const {
          userId,
          reason = "pushSnapshot",
          skipVersionCheck = false,
          preferLocalPlanChecks = false
        } = params || {};
        if(!userId) throw new Error("缺少云端用户，无法上传快照");

        setStatus({ phase:"pushing", error:"", blocked:false });

        try{
          if(typeof appStatePort.load === "function"){
            appStatePort.load();
          }
          const localSnapshot = normalizeAppStateSnapshot(appStatePort.exportSnapshot());
          const previous = await withCloudOperationTimeout(
            (signal) => cloudAdapter.pullSnapshot({ userId, reason:"version-check", signal }),
            "Cloud version check",
            operationTimeoutMs
          );
          let remoteSnapshot = null;

          if(previous){
            remoteSnapshot = readCloudAdapterSnapshot(cloudAdapter, previous);
          }

          if(remoteSnapshot && !skipVersionCheck){
            const localMs = parseTimeMs(getSnapshotUpdatedAt(localSnapshot));
            const remoteMs = parseTimeMs(getSnapshotUpdatedAt(remoteSnapshot));
            if(remoteMs > localMs + 1000){
              setStatus({
                phase:"blocked",
                lastSyncedAt:getSnapshotUpdatedAt(remoteSnapshot),
                error:"",
                blocked:true
              });
              return {
                ok:false,
                blocked:true,
                snapshot:localSnapshot,
                remote:previous,
                remoteSnapshot,
                updatedAt:getSnapshotUpdatedAt(remoteSnapshot)
              };
            }
          }

          const uploadUpdatedAt = now().toISOString();
          const mergedSnapshot = remoteSnapshot
            ? mergeCloudAppStateSnapshots(localSnapshot, remoteSnapshot, uploadUpdatedAt, { preferLocalPlanChecks })
            : localSnapshot;
          const outgoingSnapshot = normalizeAppStateSnapshot({
            ...mergedSnapshot,
            lastCloudSyncAt: uploadUpdatedAt,
            updatedAt: uploadUpdatedAt
          });

          await withCloudOperationTimeout(
            (signal) => cloudAdapter.pushSnapshot({
              userId,
              snapshot: outgoingSnapshot,
              updatedAt: uploadUpdatedAt,
              previous,
              reason,
              signal
            }),
            "Cloud push",
            operationTimeoutMs
          );

          if(typeof appStatePort.load === "function"){
            appStatePort.load();
          }
          const latestLocalSnapshot = normalizeAppStateSnapshot(appStatePort.exportSnapshot());
          const localChangedDuringPush = JSON.stringify(latestLocalSnapshot) !== JSON.stringify(localSnapshot);
          const synchronizedSnapshot = localChangedDuringPush
            ? normalizeAppStateSnapshot({
                ...mergeCloudAppStateSnapshots(latestLocalSnapshot, outgoingSnapshot, "", {
                  preferLocalPlanChecks:true,
                  preferLocalSnapshot:true
                }),
                lastCloudSyncAt:uploadUpdatedAt,
                updatedAt:getSnapshotUpdatedAt(latestLocalSnapshot) || uploadUpdatedAt
              })
            : outgoingSnapshot;
          const syncedState = appStatePort.importSnapshot(synchronizedSnapshot, {
            source:"cloudSync.pushSnapshot",
            reason
          });

          setStatus({
            phase:"pushed",
            lastSyncedAt:uploadUpdatedAt,
            error:"",
            blocked:false
          });

          return {
            ok:true,
            blocked:false,
            snapshot:syncedState,
            updatedAt:uploadUpdatedAt,
            remote:previous,
            needsResync:localChangedDuringPush
          };
        }catch(err){
          setStatus({ phase:"error", error:getCloudErrorMessage(err), blocked:false });
          throw err;
        }
      }

      function restoreSnapshot(snapshot, meta = {}){
        const normalized = normalizeAppStateSnapshot(snapshot);
        const state = appStatePort.importSnapshot(normalized, {
          source: meta.source || "云端恢复",
          reason: meta.reason || "云端恢复"
        });
        setStatus({
          phase:"restored",
          lastSyncedAt:getSnapshotUpdatedAt(state),
          error:"",
          blocked:false
        });
        return state;
      }

      return Object.freeze({
        pushSnapshot,
        pullSnapshot,
        restoreSnapshot,
        getStatus
      });
    }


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

        if(window.TrainingEnhancements && ["plan_progress","extra_training"].includes(candidate.candidateType)){
          const detailGuard = window.TrainingEnhancements.guardIntent({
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

    function getRecordProtocols(){
      const stored = safeJsonParse(localStorage.getItem(RECORD_PROTOCOLS_KEY) || "[]", []);
      const list = Array.isArray(stored) ? stored : [];
      const map = new Map();
      const fallback = getDefaultRecordProtocol();
      map.set(fallback.id, fallback);
      list.forEach((item) => {
        const protocol = normalizeRecordProtocol(item);
        const validation = validateRecordProtocol(protocol);
        if(validation.ok && protocol.id !== DEFAULT_RECORD_PROTOCOL_ID) map.set(protocol.id, protocol);
      });
      return Array.from(map.values());
    }

    function setRecordProtocols(protocols){
      const safe = [];
      const seen = new Set();
      (Array.isArray(protocols) ? protocols : []).forEach((item) => {
        const protocol = normalizeRecordProtocol(item);
        const validation = validateRecordProtocol(protocol);
        if(!validation.ok || seen.has(protocol.id)) return;
        seen.add(protocol.id);
        safe.push(protocol);
      });
      domainPersistence.setJson(RECORD_PROTOCOLS_KEY, safe);
      renderRecordProtocolUi();
      queueAutoSync("记录协议更新");
      return getRecordProtocols();
    }

    function isRecordProtocolEnabled(){
      return localStorage.getItem(ACTIVE_RECORD_PROTOCOL_ID_KEY) !== RECORD_PROTOCOL_DISABLED_ID;
    }

    function setRecordProtocolEnabled(enabled){
      if(enabled){
        const current = localStorage.getItem(ACTIVE_RECORD_PROTOCOL_ID_KEY);
        if(!current || current === RECORD_PROTOCOL_DISABLED_ID){
          domainPersistence.setString(ACTIVE_RECORD_PROTOCOL_ID_KEY, DEFAULT_RECORD_PROTOCOL_ID);
        }
      }else{
        domainPersistence.setString(ACTIVE_RECORD_PROTOCOL_ID_KEY, RECORD_PROTOCOL_DISABLED_ID);
      }
      renderRecordProtocolUi();
      queueAutoSync("记录协议启用状态更新");
    }

    function getActiveRecordProtocol(){
      if(!isRecordProtocolEnabled()) return null;
      const protocols = getRecordProtocols();
      const activeId = localStorage.getItem(ACTIVE_RECORD_PROTOCOL_ID_KEY) || DEFAULT_RECORD_PROTOCOL_ID;
      return protocols.find((protocol) => protocol.id === activeId) || protocols.find((protocol) => protocol.id === DEFAULT_RECORD_PROTOCOL_ID) || null;
    }

    function setActiveRecordProtocolId(id){
      const target = String(id || "").trim();
      const protocols = getRecordProtocols();
      const next = protocols.some((protocol) => protocol.id === target) ? target : DEFAULT_RECORD_PROTOCOL_ID;
      domainPersistence.setString(ACTIVE_RECORD_PROTOCOL_ID_KEY, next);
      renderRecordProtocolUi();
      queueAutoSync("当前记录协议更新");
      return getActiveRecordProtocol();
    }

    function isRecordProtocolDebugEnabled(){
      return localStorage.getItem(RECORD_PROTOCOL_DEBUG_KEY) === "1";
    }

    function setRecordProtocolDebugEnabled(enabled){
      if(enabled){
        domainPersistence.setPresence(RECORD_PROTOCOL_DEBUG_KEY, true);
      }else{
        domainPersistence.setPresence(RECORD_PROTOCOL_DEBUG_KEY, false);
      }
      renderRecordProtocolUi();
      return isRecordProtocolDebugEnabled();
    }

    function getRecordProtocolLastDebug(){
      const debug = safeJsonParse(localStorage.getItem(RECORD_PROTOCOL_LAST_DEBUG_KEY) || "null", null);
      return debug && typeof debug === "object" ? debug : null;
    }

    function summarizeRecordProtocolDebugText(text = "", maxChars = 1200){
      const raw = String(text || "");
      const limit = Math.max(1, Number(maxChars || 1200));
      if(raw.length <= limit){
        return {
          text:raw,
          truncated:false,
          originalLength:raw.length
        };
      }
      const marker = "...[truncated]";
      const keep = Math.max(1, limit - marker.length);
      return {
        text:raw.slice(0, keep) + marker,
        truncated:true,
        originalLength:raw.length
      };
    }

    function setRecordProtocolLastDebug(debug){
      const safe = debug && typeof debug === "object" ? { ...debug, updatedAt:new Date().toISOString() } : null;
      if(safe){
        const rawModelOutputSummary = summarizeRecordProtocolDebugText(safe.rawModelOutput || "", 1200);
        safe.rawModelOutput = rawModelOutputSummary.text;
        safe.rawModelOutputTruncated = rawModelOutputSummary.truncated;
        safe.rawModelOutputOriginalLength = rawModelOutputSummary.originalLength;
        domainPersistence.setJson(RECORD_PROTOCOL_LAST_DEBUG_KEY, safe);
      }else{
        domainPersistence.remove(RECORD_PROTOCOL_LAST_DEBUG_KEY);
      }
      renderRecordProtocolUi();
      return safe;
    }

    function getDefaultAiSettings(){
      return {
        enabled: false,
        provider: "deepseek",
        apiMode: "direct",
        apiBaseUrl: "https://api.deepseek.com",
        proxyUrl: "",
        apiKey: "",
        model: "deepseek-v4-flash",
        temperature: 0.7,
        maxTokens: 500,
        deskPetEnabled: true,
        bubbleEnabled: true,
        soundEnabled: false,
        autoFeedbackOnCheck: true,
        autoFeedbackOnDayComplete: true,
        autoWeeklyAnalysis: true,
        autoPlanGeneration: false,
        autoTrainingCapture: true,
        trainingIntentTrigger: true,
        coachTone: "direct_warm",
        feedbackLength: "short",
        quietMode: false,
        bubbleDurationMs: 4000,
        syncApiKeyToCloud: true
      };
    }

    function normalizeAiSettings(raw){
      const defaults = getDefaultAiSettings();
      const next = { ...defaults, ...(raw && typeof raw === "object" ? raw : {}) };
      next.enabled = !!next.enabled;
      next.deskPetEnabled = next.deskPetEnabled !== false;
      next.bubbleEnabled = next.bubbleEnabled !== false;
      next.quietMode = !!next.quietMode;
      next.autoFeedbackOnCheck = next.autoFeedbackOnCheck !== false;
      next.autoFeedbackOnDayComplete = next.autoFeedbackOnDayComplete !== false;
      next.autoWeeklyAnalysis = next.autoWeeklyAnalysis !== false;
      next.autoTrainingCapture = next.autoTrainingCapture !== false;
      next.trainingIntentTrigger = next.trainingIntentTrigger !== false;
      next.syncApiKeyToCloud = next.syncApiKeyToCloud !== false;
      next.apiMode = next.apiMode === "proxy" ? "proxy" : "direct";
      next.apiBaseUrl = String(next.apiBaseUrl || defaults.apiBaseUrl).trim() || defaults.apiBaseUrl;
      next.proxyUrl = String(next.proxyUrl || "").trim();
      next.apiKey = String(next.apiKey || "").trim();
      next.model = ["deepseek-v4-flash","deepseek-v4-pro"].includes(next.model) ? next.model : defaults.model;
      next.coachTone = ["direct_warm","strict","gentle","funny"].includes(next.coachTone) ? next.coachTone : defaults.coachTone;
      next.feedbackLength = ["short","medium","detailed"].includes(next.feedbackLength) ? next.feedbackLength : defaults.feedbackLength;
      next.temperature = Number.isFinite(Number(next.temperature)) ? Number(next.temperature) : defaults.temperature;
      next.maxTokens = Number.isFinite(Number(next.maxTokens)) ? Number(next.maxTokens) : defaults.maxTokens;
      next.bubbleDurationMs = Math.max(1500, Math.min(10000, Number(next.bubbleDurationMs) || defaults.bubbleDurationMs));
      return next;
    }

    function getAiSettings(){
      return normalizeAiSettings(safeJsonParse(localStorage.getItem(AI_SETTINGS_KEY) || "{}", {}));
    }

    function getAiSettingsForBackup(){
      const settings = getAiSettings();
      if(!settings.syncApiKeyToCloud){
        return { ...settings, apiKey: "" };
      }
      return settings;
    }

    function saveAiSettings(settings, options = {}){
      domainPersistence.setJson(AI_SETTINGS_KEY, normalizeAiSettings(settings));
      updateAiSettingsUi();
      updateAiPetVisibility();
      queueAutoSync("AI 设置更新");
      if(options.bubble){
        showCoachBubble("AI 教练设置已保存。", "normal", 2600, { force:true });
      }
    }

    function makeCharacterCardId(){
      if(window.crypto && crypto.randomUUID) return crypto.randomUUID();
      return `character_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }

    function characterCardText(value, max = 5000){
      let text = "";
      if(Array.isArray(value)){
        text = value.map((x) => String(x || "").trim()).filter(Boolean).join("\n");
      }else if(value && typeof value === "object"){
        text = JSON.stringify(value);
      }else{
        text = String(value || "");
      }
      return text.trim().slice(0, max);
    }

    function normalizeCharacterCard(raw, sourceName = ""){
      const root = raw && typeof raw === "object" ? raw : {};
      const data = root.data && typeof root.data === "object" ? root.data : root;
      const get = (...keys) => {
        for(const key of keys){
          if(data[key] != null && data[key] !== "") return data[key];
          if(root[key] != null && root[key] !== "") return root[key];
        }
        return "";
      };
      const sourceBaseName = String(sourceName || "").replace(/\.[^.]+$/, "").trim();
      const name = characterCardText(get("name", "char_name", "display_name"), 120) || sourceBaseName || "未命名角色";
      return {
        id: characterCardText(root.id || data.id, 160) || makeCharacterCardId(),
        name,
        description: characterCardText(get("description"), 8000),
        personality: characterCardText(get("personality"), 8000),
        scenario: characterCardText(get("scenario"), 8000),
        first_mes: characterCardText(get("first_mes", "first_message", "greeting"), 8000),
        mes_example: characterCardText(get("mes_example", "example_dialogue", "example_messages"), 8000),
        avatar: characterCardText(get("avatar", "avatar_url", "image"), 12000),
        sourceName: characterCardText(sourceName || root.sourceName || data.sourceName || "", 240),
        sourceFormat: characterCardText(root.sourceFormat || data.sourceFormat || root.spec || data.spec || (root.data ? "SillyTavern/TavernAI data" : "TavernAI JSON"), 120),
        importedAt: root.importedAt || new Date().toISOString()
      };
    }

    function normalizeCharacterCardList(value){
      const list = Array.isArray(value) ? value : [];
      const seen = new Set();
      return list.map((item) => normalizeCharacterCard(item))
        .filter((card) => {
          if(!card.id || seen.has(card.id)) return false;
          seen.add(card.id);
          return true;
        })
        .slice(0, 30);
    }

    function getCharacterCards(){
      return normalizeCharacterCardList(safeJsonParse(localStorage.getItem(CHARACTER_CARDS_KEY) || "[]", []));
    }

    function getActiveCharacterCardId(){
      return localStorage.getItem(ACTIVE_CHARACTER_CARD_ID_KEY) || "";
    }

    function getActiveCharacterCard(){
      const activeId = getActiveCharacterCardId();
      return getCharacterCards().find((card) => card.id === activeId) || null;
    }

    function getCharacterChatHistory(){
      const list = safeJsonParse(localStorage.getItem(CHARACTER_CHAT_HISTORY_KEY) || "[]", []);
      return Array.isArray(list)
        ? list.filter((item) => item && ["user","assistant"].includes(item.role)).slice(-40)
        : [];
    }

    function setCharacterChatHistory(history, options = {}){
      const safe = Array.isArray(history) ? history.filter((item) => item && ["user","assistant"].includes(item.role)).slice(-40) : [];
      domainPersistence.setJson(CHARACTER_CHAT_HISTORY_KEY, safe);
      renderCharacterChat();
      if(options.sync) queueAutoSync("角色聊天记录更新");
    }

    function buildAiCoachChatMirrorText(feedback = {}){
      const title = cleanAiDisplayText(feedback.title || "AI 教练");
      const seen = new Set();
      const lines = title ? [`【${title}】`] : [];
      const addLine = (value, label = "") => {
        const text = cleanAiDisplayText(normalizePlanItemText(value || ""));
        if(!text || seen.has(`${label}:${text}`)) return;
        seen.add(`${label}:${text}`);
        lines.push(label ? `${label}：${text}` : text);
      };
      const addList = (value, label) => {
        const list = Array.isArray(value) ? value : [];
        const text = list.map((item) => cleanAiDisplayText(normalizePlanItemText(item))).filter(Boolean).join("；");
        if(text) addLine(text, label);
      };
      const addObject = (value, label) => {
        if(!value || typeof value !== "object" || Array.isArray(value)) return;
        const text = Object.entries(value)
          .map(([key, val]) => {
            const cleaned = cleanAiDisplayText(Array.isArray(val) ? val.join("、") : String(val || ""));
            return cleaned ? `${key}=${cleaned}` : "";
          })
          .filter(Boolean)
          .join("；");
        if(text) addLine(text, label);
      };
      const addPlan = (plan) => {
        const days = Array.isArray(plan?.days) ? plan.days : [];
        const planLines = days.map((day, index) => {
          const name = cleanAiDisplayText(day?.day || day?.weekday || `第${index + 1}天`);
          const focus = cleanAiDisplayText(day?.focus || "");
          const items = Array.isArray(day?.items)
            ? day.items.map((item) => cleanAiDisplayText(normalizePlanItemText(item))).filter(Boolean).join("；")
            : "";
          return [name, focus].filter(Boolean).join("｜") + (items ? `：${items}` : "");
        }).filter(Boolean);
        addList(planLines, "计划");
      };

      addLine(feedback.message || feedback.coach_message || feedback.summary || feedback.reason || "");
      addLine(feedback.praise, "鼓励");
      addLine(feedback.warning, "提醒");
      addLine(feedback.recovery, "恢复");
      addList(feedback.progress, "进展");
      addList(feedback.problems, "问题");
      addList(feedback.next_week_advice, "下周建议");
      addList(feedback.observations, "观察");
      addList(feedback.risks, "风险");
      addList(feedback.suggestions, "建议");
      addList(feedback.changes, "变化");
      addList(feedback.warnings, "提醒");
      addList(feedback.adjustedItems, "今日调整");
      addPlan(feedback.plan);
      addObject(feedback.formPatch, "已填入");
      addList(feedback.missingFields, "待补充");

      return lines.join("\n").trim();
    }

    function appendAiCoachOutputToCharacterChat(feedback = {}, meta = {}, options = {}){
      if(options.syncToCharacterChat === false) return null;
      const activeCharacterCard = getActiveCharacterCard();
      if(!activeCharacterCard) return null;
      const content = buildAiCoachChatMirrorText(feedback);
      if(!content) return null;

      const history = getCharacterChatHistory();
      const type = feedback?.type || "coach_feedback";
      const latest = history[history.length - 1];
      if(latest && latest.source === "ai_coach" && latest.aiFeedbackType === type && latest.content === content){
        return latest;
      }

      const entry = {
        role:"assistant",
        content,
        source:"ai_coach",
        aiFeedbackType:type,
        title: cleanAiDisplayText(feedback?.title || "AI 教练"),
        characterCardId: activeCharacterCard.id,
        meta: meta || {},
        at:new Date().toISOString()
      };
      setCharacterChatHistory([...history, entry], { sync:true });
      return entry;
    }

    let characterChatScrollSerial = 0;

    function scrollCharacterChatToLatest(options = {}){
      const log = $("characterChatLog");
      if(!log) return;
      const setToBottom = () => {
        const nextLog = $("characterChatLog");
        if(!nextLog) return;
        nextLog.scrollTop = nextLog.scrollHeight || 0;
      };

      setToBottom();
      if(options.defer === false) return;

      const serial = ++characterChatScrollSerial;
      const run = () => {
        if(serial !== characterChatScrollSerial) return;
        setToBottom();
      };
      requestAnimationFrame(() => {
        run();
        requestAnimationFrame(run);
      });
      [60, 180, 360].forEach((delay) => setTimeout(run, delay));
    }

    function setCharacterCards(cards, options = {}){
      const normalized = normalizeCharacterCardList(cards);
      localStorage.setItem(CHARACTER_CARDS_KEY, JSON.stringify(normalized));
      const activeId = getActiveCharacterCardId();
      if(activeId && !normalized.some((card) => card.id === activeId)){
        localStorage.removeItem(ACTIVE_CHARACTER_CARD_ID_KEY);
        localStorage.removeItem(CHARACTER_CHAT_HISTORY_KEY);
      }
      renderCharacterCards();
      if(options.sync !== false) queueAutoSync("角色卡更新");
      return normalized;
    }

    function setActiveCharacterCardId(id, options = {}){
      const previousId = getActiveCharacterCardId();
      const exists = id && getCharacterCards().some((card) => card.id === id);
      const nextId = exists ? id : "";
      if(previousId !== nextId && isOpenTrainingSession(getTrainingSession())){
        pushTrainingCaptureCard({
          kind:"warn",
          title:"先结束当前训练会话",
          message:"训练会话绑定进入时的角色。要切换角色，请先结束并保存或放弃当前训练会话。",
          trainingSessionActions:true,
          canUndo:false,
          canModify:false
        });
        return;
      }
      if(exists){
        localStorage.setItem(ACTIVE_CHARACTER_CARD_ID_KEY, id);
      }else{
        localStorage.removeItem(ACTIVE_CHARACTER_CARD_ID_KEY);
      }
      if(previousId !== nextId){
        localStorage.removeItem(CHARACTER_CHAT_HISTORY_KEY);
        clearTrainingCaptureRecentSession();
        clearPendingTrainingCaptureContext();
      }
      renderCharacterCards();
      if(options.sync !== false) queueAutoSync("当前角色卡更新");
    }

    function isRenderableAvatar(value){
      return /^(data:image\/|https?:\/\/|blob:)/i.test(String(value || "").trim());
    }

    function characterCardPromptBlock(card){
      if(!card) return "";
      const fields = [
        ["name", card.name],
        ["description", card.description],
        ["personality", card.personality],
        ["scenario", card.scenario],
        ["first_mes", card.first_mes],
        ["mes_example", card.mes_example],
        ["avatar", card.avatar]
      ].filter(([, value]) => String(value || "").trim());
      if(!fields.length) return "";
      return [
        "当前启用角色卡。AI 回复时应优先保持角色卡设定、说话风格和场景，但仍必须遵守当前任务的输出格式与安全要求。",
        ...fields.map(([key, value]) => `${key}: ${value}`)
      ].join("\n");
    }

    function characterCardPromptPayload(card){
      if(!card) return null;
      return {
        name: card.name,
        description: card.description,
        personality: card.personality,
        scenario: card.scenario,
        first_mes: card.first_mes,
        mes_example: card.mes_example,
        avatar: card.avatar
      };
    }

    function getDayProgressContext(dayIndex, days = getPlanDays(), checks = getPlanChecks()){
      const day = days[dayIndex];
      if(!day) return null;
      const items = normalizePlanItemsList(day.items || []);
      const completedItems = items.filter((_, itemIndex) => checks[`d${dayIndex}_i${itemIndex}`]);
      const missedItems = items.filter((_, itemIndex) => !checks[`d${dayIndex}_i${itemIndex}`]);
      return {
        dayIndex,
        day: day.day || `第${dayIndex + 1}天`,
        weekday: inferPlanWeekday(day, dayIndex),
        date: getDateForPlanDayInCurrentWeek(day.day, dayIndex),
        focus: day.focus || "",
        items,
        completedItems,
        missedItems,
        completedCount: completedItems.length,
        totalCount: items.length,
        completionRate: items.length ? Math.round(completedItems.length / items.length * 100) + "%" : "0%",
        protein: day.protein || "",
        isTemporary: !!day.isTemporary,
        temporaryMessage: day.temporaryMessage || ""
      };
    }

    function getRecentDailyLogsBrief(limit = 14){
      return Object.values(getDailyLogs())
        .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
        .slice(0, limit)
        .map((log) => ({
          date: log.date || "",
          planDay: log.planDay || "",
          focus: log.focus || "",
          completedCount: log.completedCount || 0,
          totalItems: log.totalItems || 0,
          completedItems: normalizePlanItemsList(log.completedItems || []).slice(0, 10),
          weight: log.weight || "",
          sleep: log.sleep || "",
          note: characterCardText(log.note || "", 300),
          aiCaptureRecords: (Array.isArray(log.aiCaptureRecords) ? log.aiCaptureRecords : [])
            .filter((record) => !record.revoked)
            .slice(-8)
            .map((record) => ({
              id: record.id || "",
              recordType: record.recordType || "",
              summary: summarizeTrainingCaptureRecord(record),
              sourceType: record.sourceType || "",
              capturedRoleName: record.capturedRoleName || ""
            })),
          aiDailySummary: characterCardText(log.aiDailySummary?.text || "", 360),
          isTemporaryPlan: !!log.isTemporaryPlan
        }));
    }

    function formatTrendDateKey(date){
      const d = date instanceof Date ? date : new Date(date);
      if(!Number.isFinite(d.getTime())) return "";
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    }

    function parseTrendDateKey(key){
      const parts = String(key || "").trim().split("-").map((x) => parseInt(x, 10));
      if(parts.length !== 3 || parts.some((x) => !Number.isFinite(x))) return null;
      const date = new Date(parts[0], parts[1] - 1, parts[2]);
      if(date.getFullYear() !== parts[0] || date.getMonth() !== parts[1] - 1 || date.getDate() !== parts[2]) return null;
      return date;
    }

    function shiftTrendMonths(date, monthOffset){
      const base = date instanceof Date && Number.isFinite(date.getTime()) ? date : new Date();
      const day = base.getDate();
      const target = new Date(base.getFullYear(), base.getMonth() + Number(monthOffset || 0), 1);
      const daysInTargetMonth = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
      target.setDate(Math.min(day, daysInTargetMonth));
      return new Date(target.getFullYear(), target.getMonth(), target.getDate());
    }

    function parseTrendNumber(value){
      const text = String(value ?? "").replace(/,/g, ".").trim();
      const match = text.match(/-?\d+(?:\.\d+)?/);
      if(!match) return null;
      const num = Number(match[0]);
      return Number.isFinite(num) ? num : null;
    }

    function parseTrendWeightKg(value){
      const num = parseTrendNumber(value);
      return num != null && num >= 30 && num <= 200 ? num : null;
    }

    function parseTrendSleepHours(value){
      const text = String(value ?? "").trim();
      if(!text) return null;
      const hourMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:小时|时|h|hr|hrs)/i);
      const minuteMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:分钟|分|min|m)/i);
      if(hourMatch || minuteMatch){
        const hours = hourMatch ? Number(hourMatch[1]) : 0;
        const minutes = minuteMatch ? Number(minuteMatch[1]) : 0;
        const total = hours + minutes / 60;
        return total >= 0 && total <= 16 ? Number(total.toFixed(2)) : null;
      }
      const colonMatch = text.match(/^(\d{1,2}):(\d{1,2})$/);
      if(colonMatch){
        const total = Number(colonMatch[1]) + Number(colonMatch[2]) / 60;
        return total >= 0 && total <= 16 ? Number(total.toFixed(2)) : null;
      }
      const num = parseTrendNumber(text);
      return num != null && num >= 0 && num <= 16 ? num : null;
    }

    function averageTrendNumbers(values, digits = 2){
      const nums = values.filter((value) => Number.isFinite(value));
      if(!nums.length) return null;
      const avg = nums.reduce((sum, value) => sum + value, 0) / nums.length;
      return Number(avg.toFixed(digits));
    }

    function roundTrendNumber(value, digits = 1){
      return Number.isFinite(value) ? Number(value.toFixed(digits)) : null;
    }

    function getRecentCalendarLogsForTrend(months = 3, now = new Date(), logs = getDailyLogs()){
      const safeMonths = Math.max(1, Number(months) || 3);
      const end = now instanceof Date && Number.isFinite(now.getTime())
        ? new Date(now.getFullYear(), now.getMonth(), now.getDate())
        : new Date();
      const start = shiftTrendMonths(end, -safeMonths);
      return Object.entries(logs || {})
        .map(([key, raw]) => {
          const log = raw && typeof raw === "object" ? raw : {};
          const parsed = parseTrendDateKey(log.date || key) || parseTrendDateKey(key);
          if(!parsed) return null;
          const dateKey = formatTrendDateKey(parsed);
          return { ...log, date: dateKey, _trendTime: parsed.getTime() };
        })
        .filter((log) => log && log._trendTime >= start.getTime() && log._trendTime <= end.getTime())
        .sort((a, b) => a._trendTime - b._trendTime)
        .map(({ _trendTime, ...log }) => log);
    }

    function parseTrendDateLoose(value){
      if(value instanceof Date && Number.isFinite(value.getTime())){
        return new Date(value.getFullYear(), value.getMonth(), value.getDate());
      }
      const text = String(value ?? "").trim();
      if(!text) return null;

      const compact = text.match(/(20\d{2})(\d{2})(\d{2})/);
      if(compact){
        const d = parseTrendDateKey(`${compact[1]}-${compact[2]}-${compact[3]}`);
        if(d) return d;
      }

      const normalized = text
        .replace(/[年/.]/g, "-")
        .replace(/[月]/g, "-")
        .replace(/[日号]/g, "")
        .replace(/[T\s].*$/, "")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");
      const iso = normalized.match(/(20\d{2})-(\d{1,2})-(\d{1,2})/);
      if(iso){
        const d = parseTrendDateKey(`${iso[1]}-${String(iso[2]).padStart(2, "0")}-${String(iso[3]).padStart(2, "0")}`);
        if(d) return d;
      }

      const parsedMs = Date.parse(text);
      if(Number.isFinite(parsedMs)){
        const d = new Date(parsedMs);
        return new Date(d.getFullYear(), d.getMonth(), d.getDate());
      }
      return null;
    }

    function parseTrendWeekRangeFromLabel(label){
      const text = String(label || "").trim();
      if(!text) return null;
      const compactMatches = [...text.matchAll(/(20\d{2})(\d{2})(\d{2})/g)];
      if(compactMatches.length){
        const dates = compactMatches
          .map((m) => parseTrendDateKey(`${m[1]}-${m[2]}-${m[3]}`))
          .filter(Boolean);
        if(dates.length){
          return {
            startDate: dates[0],
            endDate: dates[dates.length - 1]
          };
        }
      }
      const dateMatches = [...text.matchAll(/(20\d{2})[年\-/.](\d{1,2})[月\-/.](\d{1,2})/g)];
      if(dateMatches.length){
        const dates = dateMatches
          .map((m) => parseTrendDateKey(`${m[1]}-${String(m[2]).padStart(2, "0")}-${String(m[3]).padStart(2, "0")}`))
          .filter(Boolean);
        if(dates.length){
          return {
            startDate: dates[0],
            endDate: dates[dates.length - 1]
          };
        }
      }
      return null;
    }

    function getTrendHistoryEntryRange(entry = {}){
      const range = parseTrendWeekRangeFromLabel(entry.weekLabel);
      if(range) return range;
      const savedDate = parseTrendDateLoose(entry.createdAt) || parseTrendDateLoose(entry.updatedAt) || parseTrendDateLoose(entry.id);
      if(savedDate) return { startDate:savedDate, endDate:savedDate };
      return null;
    }

    function getRecentWeeklyHistoryForTrend(months = 3, now = new Date(), history = getHistory()){
      const safeMonths = Math.max(1, Number(months) || 3);
      const end = now instanceof Date && Number.isFinite(now.getTime())
        ? new Date(now.getFullYear(), now.getMonth(), now.getDate())
        : new Date();
      const start = shiftTrendMonths(end, -safeMonths);
      return (Array.isArray(history) ? history : [])
        .map((entry) => {
          const safeEntry = entry && typeof entry === "object" ? entry : {};
          const range = getTrendHistoryEntryRange(safeEntry);
          if(!range) return null;
          const endTime = range.endDate.getTime();
          const startTime = range.startDate.getTime();
          const overlapsWindow = endTime >= start.getTime() && startTime <= end.getTime();
          if(!overlapsWindow) return null;
          return {
            ...safeEntry,
            trendStartDate: formatTrendDateKey(range.startDate),
            trendEndDate: formatTrendDateKey(range.endDate),
            _trendTime: endTime
          };
        })
        .filter(Boolean)
        .sort((a, b) => a._trendTime - b._trendTime)
        .map(({ _trendTime, ...entry }) => entry);
    }

    function parseTrendPercent(value){
      const num = parseTrendNumber(value);
      if(num == null) return null;
      if(num >= 0 && num <= 1) return Math.round(num * 100);
      if(num >= 0 && num <= 100) return Math.round(num);
      return null;
    }

    function summarizeTrendFocusCounts(records){
      const counts = {};
      records.forEach((log) => {
        const label = String(log.focus || log.planDay || "未标注").trim() || "未标注";
        counts[label] = (counts[label] || 0) + 1;
      });
      return Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([name, count]) => ({ name, count }));
    }

    function collectTrendDietSignals(calendarRecords = [], weeklySnapshots = [], currentForm = {}){
      const dietKeyword = /饮食|蛋白|蛋白粉|主食|碳水|热量|加餐|牛奶|香蕉|鸡蛋|肉|米饭|面|吃|饭|外卖|胃口|饿|撑|奶/i;
      const signals = [];
      calendarRecords.forEach((log) => {
        const text = [log.note, log.diet, log.status].map((x) => String(x || "").trim()).filter(Boolean).join("；");
        if(text && dietKeyword.test(text)){
          signals.push({ source:"calendar", date:log.date, text:text.slice(0, 140) });
        }
      });
      weeklySnapshots.forEach((entry) => {
        const text = [entry.diet, entry.notes, entry.status].map((x) => String(x || "").trim()).filter(Boolean).join("；");
        if(text && dietKeyword.test(text)){
          signals.push({ source:"weekly", weekLabel:entry.weekLabel || "", text:text.slice(0, 140) });
        }
      });
      const currentDiet = [currentForm.diet, currentForm.notes, currentForm.status].map((x) => String(x || "").trim()).filter(Boolean).join("；");
      if(currentDiet && dietKeyword.test(currentDiet)){
        signals.push({ source:"current_form", weekLabel:currentForm.weekLabel || "当前填写", text:currentDiet.slice(0, 140) });
      }
      return signals.slice(0, 12);
    }

    function buildTrendAnalysisContext({ now = new Date(), calendarLogs = [], history = [], currentForm = {}, planCheckSummary = {} } = {}){
      const end = now instanceof Date && Number.isFinite(now.getTime())
        ? new Date(now.getFullYear(), now.getMonth(), now.getDate())
        : new Date();
      const start = shiftTrendMonths(end, -3);
      const records = Array.isArray(calendarLogs) ? calendarLogs : [];
      const recentWeeklyHistory = getRecentWeeklyHistoryForTrend(3, end, Array.isArray(history) ? history : []);

      const calendarRecords = records.map((log) => {
        const completedItems = Array.isArray(log.completedItems) ? log.completedItems : [];
        const allItems = Array.isArray(log.allItems) ? log.allItems : [];
        const completedCount = Number.isFinite(Number(log.completedCount)) ? Number(log.completedCount) : completedItems.length;
        const inferredTotal = allItems.length || completedItems.length || completedCount;
        const totalItems = Number.isFinite(Number(log.totalItems)) ? Number(log.totalItems) : inferredTotal;
        const weightKg = parseTrendWeightKg(log.weight);
        const sleepHours = parseTrendSleepHours(log.sleep);
        return {
          date: String(log.date || "").trim(),
          planDay: String(log.planDay || "").trim(),
          focus: String(log.focus || "").trim(),
          completedCount,
          totalItems,
          completionRatePercent: totalItems ? Math.round(completedCount / totalItems * 100) : null,
          completedItems: completedItems.slice(0, 12),
          weight: String(log.weight || "").trim(),
          weightKg,
          sleep: String(log.sleep || "").trim(),
          sleepHours,
          note: String(log.note || "").trim().slice(0, 300),
          isTemporaryPlan: !!log.isTemporaryPlan
        };
      });

      const weeklySnapshots = recentWeeklyHistory.map((entry) => {
        const completedCount = Number.isFinite(Number(entry.completedCount)) ? Number(entry.completedCount) : null;
        const totalPlanItems = Number.isFinite(Number(entry.totalPlanItems)) ? Number(entry.totalPlanItems) : null;
        const completionPercent = parseTrendPercent(entry.completionPercent);
        const trainingDaysNum = parseTrendNumber(entry.trainingDays);
        const avgWeightKg = parseTrendWeightKg(entry.avgWeight);
        const avgSleepHours = parseTrendSleepHours(entry.avgSleep || entry.averageSleep);
        return {
          id: entry.id || "",
          weekLabel: entry.weekLabel || "",
          startDate: entry.trendStartDate || "",
          endDate: entry.trendEndDate || "",
          savedAt: entry.createdAt || "",
          avgWeight: entry.avgWeight || "",
          avgWeightKg,
          averageSleep: entry.avgSleep || entry.averageSleep || "",
          averageSleepHours: avgSleepHours,
          latestSleep: entry.latestSleep || "",
          trainingDays: entry.trainingDays || "",
          trainingDaysNum: trainingDaysNum != null ? trainingDaysNum : null,
          diet: entry.diet || "",
          status: entry.status || "",
          notes: entry.notes || "",
          pullupBest: entry.pullupBest || "",
          pullupTotal: entry.pullupTotal || "",
          pushupBest: entry.pushupBest || "",
          completionPercent: entry.completionPercent || "",
          completionRatePercent: completionPercent,
          completedCount: completedCount ?? "",
          totalPlanItems: totalPlanItems ?? "",
          planSummary: String(entry.planSummary || "").slice(0, 900),
          aiWeeklySummary: String(entry.aiWeeklySummaryDraft?.text || entry.aiWeeklySummary?.text || entry.aiWeeklySummary || "").slice(0, 500)
        };
      });

      const weightSamples = calendarRecords
        .filter((log) => log.weightKg != null)
        .map((log) => ({ date:log.date, valueKg:log.weightKg, source:"calendar" }));
      weeklySnapshots.forEach((entry, index) => {
        if(entry.avgWeightKg != null){
          weightSamples.push({
            date: entry.endDate || entry.weekLabel || `历史周记录${index + 1}`,
            valueKg: entry.avgWeightKg,
            source:"weekly"
          });
        }
      });
      weightSamples.sort((a, b) => {
        const da = parseTrendDateLoose(a.date)?.getTime() || 0;
        const db = parseTrendDateLoose(b.date)?.getTime() || 0;
        return da - db;
      });

      const sleepSamples = calendarRecords
        .filter((log) => log.sleepHours != null)
        .map((log) => ({ date:log.date, hours:log.sleepHours, source:"calendar" }));
      weeklySnapshots.forEach((entry, index) => {
        if(entry.averageSleepHours != null){
          sleepSamples.push({
            date: entry.endDate || entry.weekLabel || `历史周记录${index + 1}`,
            hours: entry.averageSleepHours,
            source:"weekly"
          });
        }
      });
      sleepSamples.sort((a, b) => {
        const da = parseTrendDateLoose(a.date)?.getTime() || 0;
        const db = parseTrendDateLoose(b.date)?.getTime() || 0;
        return da - db;
      });

      const calendarCompletedItems = calendarRecords.reduce((sum, log) => sum + (Number(log.completedCount) || 0), 0);
      const calendarTotalItems = calendarRecords.reduce((sum, log) => sum + (Number(log.totalItems) || 0), 0);
      const weeklyCompletedItems = weeklySnapshots.reduce((sum, entry) => sum + (Number(entry.completedCount) || 0), 0);
      const weeklyTotalItems = weeklySnapshots.reduce((sum, entry) => sum + (Number(entry.totalPlanItems) || 0), 0);
      const weeklyTrainingDays = weeklySnapshots.reduce((sum, entry) => sum + (Number(entry.trainingDaysNum) || 0), 0);
      const weeklyCompletionRates = weeklySnapshots.map((entry) => entry.completionRatePercent).filter((value) => Number.isFinite(value));
      const firstWeight = weightSamples[0] || null;
      const lastWeight = weightSamples[weightSamples.length - 1] || null;
      const weightValues = weightSamples.map((item) => item.valueKg);
      const sleepValues = sleepSamples.map((item) => item.hours);
      const dietSignals = collectTrendDietSignals(calendarRecords, weeklySnapshots, currentForm);
      const lowSleepDays = sleepSamples.filter((item) => item.hours < 7);

      return {
        window:{
          months:3,
          startDate:formatTrendDateKey(start),
          endDate:formatTrendDateKey(end),
          calendarLogDays:calendarRecords.length,
          weeklyRecordCount:weeklySnapshots.length,
          source:"calendar_daily_logs_and_saved_weekly_records"
        },
        calendarRecords,
        weeklySnapshots,
        recentWeeklyRecords: weeklySnapshots,
        planCheckSummary,
        weight:{
          source: weightSamples.length ? "calendar+weekly" : "none",
          sampleCount:weightSamples.length,
          calendarSampleCount:weightSamples.filter((item) => item.source === "calendar").length,
          weeklySampleCount:weightSamples.filter((item) => item.source === "weekly").length,
          first:firstWeight,
          last:lastWeight,
          averageKg:averageTrendNumbers(weightValues, 2),
          minKg:weightValues.length ? Math.min(...weightValues) : null,
          maxKg:weightValues.length ? Math.max(...weightValues) : null,
          changeKg:firstWeight && lastWeight ? roundTrendNumber(lastWeight.valueKg - firstWeight.valueKg, 2) : null
        },
        sleep:{
          source: sleepSamples.length ? "calendar+weekly" : "none",
          sampleCount:sleepSamples.length,
          calendarSampleCount:sleepSamples.filter((item) => item.source === "calendar").length,
          weeklySampleCount:sleepSamples.filter((item) => item.source === "weekly").length,
          averageHours:averageTrendNumbers(sleepValues, 2),
          minHours:sleepValues.length ? Math.min(...sleepValues) : null,
          maxHours:sleepValues.length ? Math.max(...sleepValues) : null,
          lowSleepDays:lowSleepDays.slice(0, 8)
        },
        training:{
          sessions:calendarRecords.length,
          weeklyRecords:weeklySnapshots.length,
          calendarCompletedItems,
          calendarTotalItems,
          weeklyCompletedItems,
          weeklyTotalItems,
          completedItems:calendarCompletedItems + weeklyCompletedItems,
          totalItems:calendarTotalItems + weeklyTotalItems,
          completionRatePercent:(calendarTotalItems + weeklyTotalItems) ? Math.round((calendarCompletedItems + weeklyCompletedItems) / (calendarTotalItems + weeklyTotalItems) * 100) : null,
          weeklyAverageCompletionRatePercent:averageTrendNumbers(weeklyCompletionRates, 1),
          weeklyTrainingDays,
          focusCounts:summarizeTrendFocusCounts(calendarRecords),
          temporaryPlanDays:calendarRecords.filter((log) => log.isTemporaryPlan).length
        },
        diet:{
          signalCount:dietSignals.length,
          signals:dietSignals,
          calendarNoteCount:dietSignals.filter((item) => item.source === "calendar").length,
          weeklyRecordCount:dietSignals.filter((item) => item.source === "weekly").length
        },
        dataQuality:{
          missing:[
            !calendarRecords.length ? "近三个月日历训练日志" : "",
            !weeklySnapshots.length ? "近三个月已保存周记录" : "",
            !weightSamples.length ? "体重记录" : "",
            !sleepSamples.length ? "睡眠记录" : "",
            !dietSignals.length ? "饮食/备注记录" : ""
          ].filter(Boolean)
        }
      };
    }

    function buildLocalTrendAnalysis(payload = {}){
      const context = payload.trendContext || buildTrendAnalysisContext({
        calendarLogs: payload.calendarDailyLogs || payload.dailyLogs || [],
        history: payload.recentWeeklyRecords || payload.recentHistory || [],
        currentForm: payload.currentForm || {},
        planCheckSummary: payload.planCheckSummary || {}
      });
      const observations = [];
      const risks = [];
      const suggestions = [];
      const windowText = `${context.window?.startDate || "近三个月"} 至 ${context.window?.endDate || "今天"}`;
      const training = context.training || {};
      const weight = context.weight || {};
      const sleep = context.sleep || {};
      const diet = context.diet || {};
      const roleName = String(payload.activeCharacterCard?.name || "").trim();

      if(training.sessions || training.weeklyRecords){
        const rateText = training.completionRatePercent != null ? `，合并完成率约 ${training.completionRatePercent}%` : "";
        observations.push(`${windowText} 共读取日历 ${training.sessions || 0} 天、已保存周记录 ${training.weeklyRecords || 0} 条，合并统计完成 ${training.completedItems || 0}/${training.totalItems || 0} 个动作${rateText}。`);
        if(training.weeklyRecords){
          const weeklyRateText = training.weeklyAverageCompletionRatePercent != null ? `，周记录平均完成率约 ${training.weeklyAverageCompletionRatePercent}%` : "";
          observations.push(`近三个月周记录覆盖 ${training.weeklyRecords} 周，记录训练天数合计 ${training.weeklyTrainingDays || 0} 天${weeklyRateText}。`);
        }
        if(Array.isArray(training.focusCounts) && training.focusCounts.length){
          observations.push(`日历训练重点最多的是 ${training.focusCounts.map((item) => `${item.name} ${item.count}天`).join("、")}。`);
        }
      }else{
        observations.push(`${windowText} 日历和已保存周记录里都没有训练数据，当前无法判断训练连续性。`);
        risks.push("没有日历训练记录和保存周记录时，AI 只能泛化建议，无法判断训练量是否真的执行。");
        suggestions.push("先把每次训练保存到日历，并定期保存周记录，再补体重、睡眠和备注。");
      }

      if(weight.sampleCount){
        const change = Number.isFinite(weight.changeKg) ? `${weight.changeKg >= 0 ? "+" : ""}${weight.changeKg}kg` : "暂无变化值";
        observations.push(`体重记录 ${weight.sampleCount} 次：${weight.first?.date || "-"} 为 ${weight.first?.valueKg}kg，${weight.last?.date || "-"} 为 ${weight.last?.valueKg}kg，区间变化 ${change}，均值 ${weight.averageKg ?? "-"}kg。`);
        if(Number.isFinite(weight.changeKg) && weight.changeKg <= 0){
          risks.push(`近三个月体重没有上升（${change}），对增肌增重目标不利。`);
          suggestions.push("饮食优先加主食和蛋白：训练后蛋白粉保留，晚饭少时加牛奶、香蕉或一份主食。");
        }else if(Number.isFinite(weight.changeKg) && weight.changeKg > 0){
          suggestions.push("体重在往上走，先保持当前加餐节奏，不要突然大幅加训练量。");
        }
      }else{
        risks.push("缺少体重记录，无法判断增重是否有效。");
        suggestions.push("每周至少记录 2–3 次空腹体重，趋势比单日数字更重要。");
      }

      if(sleep.sampleCount){
        observations.push(`睡眠记录 ${sleep.sampleCount} 次，平均约 ${sleep.averageHours ?? "-"} 小时，最低 ${sleep.minHours ?? "-"} 小时。`);
        if(Number(sleep.averageHours) < 7 || (sleep.lowSleepDays || []).length){
          risks.push(`睡眠偏少：${(sleep.lowSleepDays || []).length} 天低于 7 小时，恢复可能拖住训练表现。`);
          suggestions.push("睡眠低于 7 小时的第二天不要硬冲容量，主项保留，辅助动作减量。");
        }
      }else{
        risks.push("缺少睡眠记录，无法判断恢复质量。");
        suggestions.push("日历里补睡眠时长；睡眠差的训练日要主动降低强度。");
      }

      if(diet.signalCount){
        const latestDiet = diet.signals?.[0]?.text || "";
        observations.push(`饮食/备注有效记录 ${diet.signalCount} 条，最近可用线索：${latestDiet || "已记录但信息较短"}。`);
      }else{
        risks.push("饮食记录太少，无法判断热量和蛋白是否稳定。");
        suggestions.push("日历备注里直接写“主食/蛋白/加餐/胃口”，趋势分析才能把饮食和体重联系起来。");
      }

      if(training.completionRatePercent != null && training.completionRatePercent < 70){
        risks.push(`训练完成率约 ${training.completionRatePercent}%，计划可能偏满或执行被恢复/时间影响。`);
        suggestions.push("下次计划先保留主项，把最容易漏的辅助动作后移或减组。");
      }

      if(!suggestions.length){
        suggestions.push("继续按日历记录训练、体重、睡眠和饮食；下一轮重点看体重是否稳定上升。");
      }

      const coachCore = suggestions[0] || "先把记录补齐，再根据趋势调整。";
      return {
        type:"trend_analysis",
        title:"AI 趋势观察",
        observations:observations.slice(0, 5),
        risks:risks.slice(0, 5),
        suggestions:suggestions.slice(0, 5),
        coach_message: roleName ? `${roleName}会盯着你执行：${coachCore}` : coachCore
      };
    }


    function isLateNightSleepReminderTime(date = new Date()){
      const hour = date.getHours();
      const minute = date.getMinutes();
      return (hour === 1 && minute >= 30) || (hour > 1 && hour < 6);
    }

    function getLateNightSleepReminderDateKey(date = new Date()){
      return formatDateKey(date);
    }

    function buildLateNightSleepReminderPayload(date = new Date()){
      const form = getForm();
      return {
        currentTime: date.toLocaleTimeString("zh-CN", { hour:"2-digit", minute:"2-digit", hour12:false }),
        date: formatDateKey(date),
        threshold:"01:30",
        activePlanDayIndex: activePlanDay,
        activePlanDay: getDayProgressContext(activePlanDay),
        recentDailyLogs:getRecentDailyLogsBrief(3),
        latestSleep: form.latestSleep || "",
        averageSleep: form.avgSleep || "",
        status: form.status || "",
        notes: form.notes || ""
      };
    }

    async function generateLateNightSleepReminder(date = new Date()){
      const payload = buildLateNightSleepReminderPayload(date);
      const result = await callAiCoach("late_night_sleep_reminder", payload, { timeoutMs:12000 });
      const feedback = {
        ...(result.data || {}),
        type:"late_night_sleep_reminder",
        title:(result.data && result.data.title) || "深夜睡觉提醒",
        priority:(result.data && result.data.priority) || "high",
        durationMs:Number((result.data && result.data.durationMs) || 7000)
      };
      const message = cleanAiDisplayText(feedback.message || feedback.coach_message || feedback.recovery || "已经超过 1 点半了，该睡觉了。训练和增肌都要靠恢复，手机放下，明天再练。");
      feedback.message = message;
      showCoachBubble(message, feedback.priority || "high", feedback.durationMs || 7000, { force:true });
      saveAiFeedback(feedback, {
        task:"late_night_sleep_reminder",
        date:payload.date,
        currentTime:payload.currentTime,
        threshold:payload.threshold
      });
      return feedback;
    }

    async function maybeTriggerLateNightSleepReminder(date = new Date()){
      if(lateNightSleepReminderRunning) return false;
      if(!isLateNightSleepReminderTime(date)) return false;
      const reminderKey = getLateNightSleepReminderDateKey(date);
      if(localStorage.getItem(LATE_NIGHT_SLEEP_REMINDER_KEY) === reminderKey) return false;

      lateNightSleepReminderRunning = true;
      localStorage.setItem(LATE_NIGHT_SLEEP_REMINDER_KEY, reminderKey);
      try{
        await generateLateNightSleepReminder(date);
        return true;
      }catch(err){
        console.error("深夜睡觉提醒失败", err);
        localStorage.removeItem(LATE_NIGHT_SLEEP_REMINDER_KEY);
        return false;
      }finally{
        lateNightSleepReminderRunning = false;
      }
    }

    function startLateNightSleepReminderWatcher(){
      if(lateNightSleepReminderInterval) return;
      maybeTriggerLateNightSleepReminder().catch((err) => console.error("深夜睡觉提醒检查失败", err));
      lateNightSleepReminderInterval = setInterval(() => {
        maybeTriggerLateNightSleepReminder().catch((err) => console.error("深夜睡觉提醒检查失败", err));
      }, LATE_NIGHT_SLEEP_REMINDER_CHECK_MS);
    }


    function getWeeklyRecordsForCharacterChat(limit = 5){
      return getHistory().slice(0, limit).map((entry) => ({
        weekLabel: entry.weekLabel || "",
        createdAt: entry.createdAt || "",
        avgWeight: entry.avgWeight || "",
        avgSleep: entry.avgSleep || "",
        latestSleep: entry.latestSleep || "",
        trainingDays: entry.trainingDays || "",
        completionPercent: entry.completionPercent || "",
        completedCount: entry.completedCount || 0,
        totalPlanItems: entry.totalPlanItems || 0,
        pullupBest: entry.pullupBest || "",
        pullupTotal: entry.pullupTotal || "",
        diet: entry.diet || "",
        status: entry.status || "",
        notes: characterCardText(entry.notes || "", 260),
        planSummary: characterCardText(entry.planSummary || "", 900),
        aiWeeklySummaryDraft: characterCardText(entry.aiWeeklySummaryDraft?.text || entry.aiWeeklySummaryDraft?.suggestedText || "", 700),
        aiCoachMessage: characterCardText(entry.aiWeeklyFeedback?.coach_message || entry.aiWeeklyFeedback?.summary || "", 400)
      }));
    }

    function buildCharacterTrainingContext(){
      const days = getPlanDays();
      const checks = getPlanChecks();
      const activeDayContext = getDayProgressContext(activePlanDay, days, checks);
      const todayIndex = getTodayPlanDayIndex(days);
      const todayDayContext = getDayProgressContext(todayIndex, days, checks);
      const form = getForm();
      return {
        goal: "增肌增重、提升引体向上、稳定完成每周训练",
        currentDate: formatDateKey(new Date()),
        weekLabel: form.weekLabel || formatCurrentWeekLabel(),
        activePlanDayIndex: activePlanDay,
        activePlanDay: activeDayContext,
        todayPlanDayIndex: todayIndex,
        todayPlanDay: todayDayContext,
        currentWeekBody: {
          weights: [form.weight1, form.weight2, form.weight3, form.weight4, form.weight5, form.weight6, form.weight7].map((v) => v || ""),
          averageWeightKg: calcAverage([form.weight1, form.weight2, form.weight3, form.weight4, form.weight5, form.weight6, form.weight7]) || "",
          averageSleep: form.avgSleep || "",
          latestSleep: form.latestSleep || "",
          trainingDays: form.trainingDays || "",
          pullupBest: form.pullupBest || "",
          pullupTotal: form.pullupTotal || "",
          diet: form.diet || "",
          status: form.status || "",
          notes: characterCardText(form.notes || "", 400)
        },
        currentPlan: days.map((day, index) => ({
          dayIndex: index,
          day: day.day || `第${index + 1}天`,
          weekday: inferPlanWeekday(day, index),
          focus: day.focus || "",
          items: normalizePlanItemsList(day.items || []),
          protein: day.protein || "",
          isTemporary: !!day.isTemporary,
          temporaryMessage: day.temporaryMessage || ""
        })),
        planCheckSummary: getPlanCheckSummaryJson(checks, days),
        recentDailyLogs: getRecentDailyLogsBrief(14),
        recentWeeklyRecords: getWeeklyRecordsForCharacterChat(5),
        aiWeeklySummaries: getAiWeeklySummaries(),
        activeTrainingReference: getActiveTrainingReference(),
        activeTrainingSession: getTrainingSession()
      };
    }

    function buildCharacterTrainingContextPrompt(context){
      if(!context) return "";
      return [
        "用户训练上下文如下。你可以读取这些数据来督促用户训练、提醒今天未完成动作、复盘历史表现、鼓励按计划执行。",
        "不要逐字复述整段数据；只在回复中引用和当前对话有关的训练事实。",
        "如果用户偷懒、拖延或想跳过训练，可以保持角色语气督促，但不要羞辱用户；如果数据提示疼痛、睡眠差或过度疲劳，先提醒降强度和安全。",
        "训练上下文 JSON：",
        JSON.stringify(context, null, 2)
      ].join("\n");
    }

    const DEFAULT_RECORD_PROTOCOL_V2_BUDGET = Object.freeze({
      maxSystemPromptChars:900,
      maxContextChars:700,
      maxHistoryTurns:3,
      maxUserTextChars:500,
      maxOutputTokens:300
    });

    function normalizeRecordProtocolV2Budget(budget = {}){
      const normalized = { ...DEFAULT_RECORD_PROTOCOL_V2_BUDGET };
      Object.keys(normalized).forEach((key) => {
        const value = Number(budget[key]);
        if(Number.isFinite(value) && value > 0) normalized[key] = Math.floor(value);
      });
      return normalized;
    }

    function truncateRecordProtocolV2Text(text = "", maxChars = 500){
      const raw = String(text || "");
      const limit = Math.max(1, Number(maxChars || 500));
      if(raw.length <= limit){
        return { text:raw, truncated:false };
      }
      const marker = "...[truncated]";
      const keep = Math.max(1, limit - marker.length);
      return {
        text:raw.slice(0, keep) + marker,
        truncated:true
      };
    }

    function hasRecordProtocolV2CompletedFactSignal(text = ""){
      const raw = String(text || "");
      return /(?:\u505a\u4e86|\u505a\u5b8c|\u5b8c\u6210|\u7ec3\u4e86|\u7ec3\u5b8c|\u52a0\u7ec3|\u6253\u5361|finished|completed|done|trained|logged)/i.test(raw);
    }

    function hasRecordProtocolV2TrainingAttributeFactSignal(text = ""){
      const raw = String(text || "");
      return /(?:\u6bcf\u7ec4|\u5355\u7ec4|\u4e00\u7ec4).{0,12}(?:\u65f6\u95f4|\u65f6\u957f|\u505a|hold|duration)?\s*(?:\u662f|=|:|：)?\s*(?:\d+(?:\.\d+)?|[\u4e00\u4e8c\u4e24\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d\u5341]+)\s*(?:\u5206\u949f|\u5206|\u79d2|minutes?|mins?|seconds?|secs?|s)/i.test(raw)
        || /(?:\u65f6\u95f4|\u65f6\u957f|\u6bcf\u7ec4\u65f6\u95f4|\u6bcf\u7ec4\u65f6\u957f).{0,8}(?:\u662f|=|:|：)?\s*(?:\d+(?:\.\d+)?|[\u4e00\u4e8c\u4e24\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d\u5341]+)\s*(?:\u5206\u949f|\u5206|\u79d2|minutes?|mins?|seconds?|secs?|s)/i.test(raw);
    }

    function hasRecordProtocolV2QuantitySignal(text = ""){
      const raw = String(text || "");
      return /(?:\d+(?:\.\d+)?|[\u4e00\u4e8c\u4e24\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d\u5341]+)\s*(?:\u7ec4|\u6b21|\u4e2a|\u4e0b|\u5206\u949f|\u79d2|sets?|reps?|minutes?|mins?|seconds?|secs?)/i.test(raw);
    }

    function hasRecordProtocolV2ExerciseSignal(text = "", input = {}){
      const raw = String(text || "");
      const active = input.activeTrainingReference && typeof input.activeTrainingReference === "object"
        ? input.activeTrainingReference
        : {};
      try{
        const resolved = resolveExerciseMention(raw, { activeTrainingReference:active });
        if(resolved.status === "matched" || resolved.status === "ambiguous") return true;
        return Array.isArray(getMatchedTrainingExercisesFromText(raw)) && getMatchedTrainingExercisesFromText(raw).length > 0;
      }catch(err){
        return false;
      }
    }

    function isRecordProtocolV2SelfContainedRecordText(text = "", input = {}){
      return (hasRecordProtocolV2CompletedFactSignal(text) || hasRecordProtocolV2TrainingAttributeFactSignal(text))
        && hasRecordProtocolV2QuantitySignal(text)
        && hasRecordProtocolV2ExerciseSignal(text, input);
    }

    function isRecordProtocolV2ContextDependentCorrectionText(text = ""){
      const raw = String(text || "");
      return /(?:\u521a\u624d|\u521a\u521a|\u90a3\u4e2a|\u90a3\u6761|\u8fd9\u4e2a|\u8fd9\u6761|\u6539\u5230|\u6539\u6210|\u4e0d\u662f|\u4e0d\u5bf9|\u4fee\u6b63|\u7ea0\u6b63|\u79fb\u5230|\u5220\u6389|\u64a4\u56de|that|previous|change|correct|move|delete|revoke)/i.test(raw);
    }

    function getRecordProtocolV2ActiveReferenceText(input = {}){
      const active = input.activeTrainingReference && typeof input.activeTrainingReference === "object"
        ? input.activeTrainingReference
        : {};
      return [
        active.exerciseName,
        active.displayName,
        active.planItemText,
        active.subjectText
      ].map((item) => String(item || "").trim()).filter(Boolean);
    }

    function isRecordProtocolV2RelevantHistoryTurn(turn = {}, input = {}){
      const content = String(turn.content || "");
      if(!content) return false;
      const activeTexts = getRecordProtocolV2ActiveReferenceText(input);
      if(activeTexts.some((text) => text && content.includes(text))) return true;
      try{
        const resolved = resolveExerciseMention(content, { activeTrainingReference:input.activeTrainingReference || {} });
        if(resolved.status === "matched" || resolved.status === "ambiguous") return true;
      }catch(_err){}
      return /(?:\u5b8c\u6210|\u505a\u4e86|\u6539\u5230|\u4fee\u6b63|\u7ea0\u6b63|completed|finished|correct|change|move)/i.test(content);
    }

    function buildRecordProtocolV2HistoryTurns(input = {}, budget = DEFAULT_RECORD_PROTOCOL_V2_BUDGET){
      const maxTurns = Math.max(0, Number(budget.maxHistoryTurns || 0));
      if(!maxTurns) return [];
      const history = Array.isArray(input.characterChatHistory)
        ? input.characterChatHistory
        : (Array.isArray(input.history) ? input.history : []);
      return history
        .filter((turn) => turn && typeof turn === "object" && isRecordProtocolV2RelevantHistoryTurn(turn, input))
        .slice(-maxTurns)
        .map((turn) => ({
          role:["system","user","assistant"].includes(String(turn.role || "")) ? String(turn.role || "") : "user",
          content:truncateRecordProtocolV2Text(turn.content || "", 180).text
        }));
    }

    function buildRecordProtocolV2Prompt(budget = DEFAULT_RECORD_PROTOCOL_V2_BUDGET){
      const lines = [
        "record-protocol/v2 compact extraction.",
        "Return strict JSON only, no analysis or markdown: {\"reply\":\"\",\"record_candidates\":[]}.",
        "Use only existing v1 candidateType values: " + RECORD_PROTOCOL_SUPPORTED_CANDIDATE_TYPES.join(", ") + ".",
        "Each candidate should include evidenceText from the current user message.",
        "For v2 guard fields include evidenceSource, riskLevel, and scope when known.",
        "Prefer evidenceSource=current_user_message, riskLevel=low, scope=single_record for self-contained facts.",
        "For rename/count/time/date changes, use candidateType=correction with correction.operation=modify_record_fields or move_record_to_date.",
        "For delete/remove/do not record requests, use candidateType=correction with correction.operation=delete_record and keep it for confirmation.",
        "Do not invent records. If no training fact is present, return an empty record_candidates array."
      ];
      return truncateRecordProtocolV2Text(lines.join("\n"), budget.maxSystemPromptChars).text;
    }

    function buildRecordProtocolV2ContextPrompt(input = {}, budget = DEFAULT_RECORD_PROTOCOL_V2_BUDGET){
      const context = {
        todayIso:String(input.todayIso || ""),
        userTimeZone:String(input.userTimeZone || ""),
        visibleWeekDates:Array.isArray(input.visibleWeekDates) ? input.visibleWeekDates.slice(0, 7) : [],
        activeTrainingReference:input.activeTrainingReference || null,
        activeTrainingSessionSummary:input.activeTrainingSessionSummary || null
      };
      const raw = "compact training context JSON:\n" + JSON.stringify(context);
      return truncateRecordProtocolV2Text(raw, budget.maxContextChars).text;
    }

    function buildRecordProtocolV2HistoryPrompt(historyTurns = [], budget = DEFAULT_RECORD_PROTOCOL_V2_BUDGET){
      const turns = (Array.isArray(historyTurns) ? historyTurns : []).map((turn) => ({
        role:String(turn.role || "user"),
        content:String(turn.content || "")
      }));
      const raw = "recent relevant history JSON:\n" + JSON.stringify(turns);
      return truncateRecordProtocolV2Text(raw, Math.max(300, Number(budget.maxContextChars || 700))).text;
    }

    function buildRecordProtocolV2ComplexTaskPrompt(){
      return [
        "Complex reference extraction task.",
        "Use current user message as evidenceText; use activeTrainingReference and recent relevant history only to resolve implicit subject/date.",
        "If current text says 刚才那个/刚才那条/那个 plus 又补了一组, emit plan_progress or extra_training with amount=1, unit=set, exerciseRef from activeTrainingReference, and targetDateText from the referenced record/date when known.",
        "If current text says 删除/删掉/不要记, emit candidateType=correction with correction.operation=delete_record and needsConfirmation=true.",
        "If current text says 改成/改为/名称改成, emit candidateType=correction with correction.operation=modify_record_fields and needsConfirmation=true.",
        "Do not return empty record_candidates for current text that asks to add, modify, move, delete, revoke, or 补一组; if uncertain, return a correction candidate with needsConfirmation=true.",
        "Output exactly one JSON object. The first character must be { and the last character must be }."
      ].join("\n");
    }

    function buildCompactRecordProtocolRequest(input = {}){
      const budget = normalizeRecordProtocolV2Budget(input.tokenBudget || input.budget || {});
      const clippedUserText = truncateRecordProtocolV2Text(input.userText || "", budget.maxUserTextChars);
      const contextDependentCorrection = isRecordProtocolV2ContextDependentCorrectionText(input.userText || "");
      if(contextDependentCorrection){
        const recordProtocolPrompt = buildRecordProtocolV2Prompt(budget);
        const trainingContextPrompt = buildRecordProtocolV2ContextPrompt(input, budget);
        const historyTurns = buildRecordProtocolV2HistoryTurns(input, budget);
        const historyPrompt = buildRecordProtocolV2HistoryPrompt(historyTurns, budget);
        const complexTaskPrompt = buildRecordProtocolV2ComplexTaskPrompt();
        return {
          protocolId:String(input.protocolId || "record-protocol/v2"),
          mode:"complex_correction",
          systemPrompt:recordProtocolPrompt,
          contextPrompt:trainingContextPrompt,
          recordProtocolPrompt,
          trainingContextPrompt,
          historyPrompt,
          complexTaskPrompt,
          historyTurns,
          userText:clippedUserText.text,
          userTextTruncated:clippedUserText.truncated,
          maxOutputTokens:budget.maxOutputTokens,
          messages:[
            { role:"system", content:[recordProtocolPrompt, trainingContextPrompt, historyPrompt, complexTaskPrompt].filter(Boolean).join("\n\n") },
            { role:"user", content:clippedUserText.text }
          ],
          budget
        };
      }
      const selfContainedRecord = isRecordProtocolV2SelfContainedRecordText(input.userText || "", input);
      if(selfContainedRecord){
        const recordProtocolPrompt = buildRecordProtocolV2Prompt(budget);
        const trainingContextPrompt = buildRecordProtocolV2ContextPrompt(input, budget);
        return {
          protocolId:String(input.protocolId || "record-protocol/v2"),
          mode:"compact_record_extraction",
          systemPrompt:recordProtocolPrompt,
          contextPrompt:trainingContextPrompt,
          recordProtocolPrompt,
          trainingContextPrompt,
          historyTurns:[],
          userText:clippedUserText.text,
          userTextTruncated:clippedUserText.truncated,
          maxOutputTokens:budget.maxOutputTokens,
          messages:[
            { role:"system", content:[recordProtocolPrompt, trainingContextPrompt].filter(Boolean).join("\n\n") },
            { role:"user", content:clippedUserText.text }
          ],
          budget
        };
      }
      return {
        protocolId:String(input.protocolId || "record-protocol/v2"),
        mode:"ordinary_chat",
        systemPrompt:"",
        contextPrompt:"",
        recordProtocolPrompt:"",
        trainingContextPrompt:"",
        historyTurns:[],
        userText:clippedUserText.text,
        userTextTruncated:clippedUserText.truncated,
        maxOutputTokens:budget.maxOutputTokens,
        messages:[
          { role:"user", content:clippedUserText.text }
        ],
        budget
      };
    }

    const TRAINING_CAPTURE_ACTION_ALIASES = [
      { canonical:"引体向上", aliases:["引体向上","引体","pull up","pull-up","pullup","pull ups","pull-ups"] },
      { canonical:"离心引体向上", aliases:["离心引体向上","引体离心","eccentric pull up","eccentric pull-up"] },
      { canonical:"引体向上顶峰停留", aliases:["引体向上顶峰停留","顶峰停留引体","引体顶峰停留","pull up hold","pull-up hold"] },
      { canonical:"俯卧撑", aliases:["俯卧撑","push up","push-up","pushups","push ups"] },
      { canonical:"窄距俯卧撑", aliases:["窄距俯卧撑","close grip push up","close-grip push-up"] },
      { canonical:"机械递减俯卧撑", aliases:["机械递减俯卧撑","mechanical drop pushup","mechanical drop push-up"] },
      { canonical:"侧平举", aliases:["侧平举","侧平","lateral raise","side raise"] },
      { canonical:"单臂侧平举", aliases:["单臂侧平举","单侧侧平举","single arm lateral raise","single-arm lateral raise"] },
      { canonical:"弹力绳侧平举", aliases:["弹力绳侧平举","弹力带侧平举","band lateral raise"] },
      { canonical:"哑铃飞鸟", aliases:["哑铃飞鸟","dumbbell fly","db fly"] },
      { canonical:"俯身反向飞鸟", aliases:["俯身反向飞鸟","反向飞鸟","reverse fly","rear delt fly"] },
      { canonical:"哑铃肩推", aliases:["哑铃肩推","肩推","shoulder press"] },
      { canonical:"哑铃地板卧推", aliases:["哑铃地板卧推","地板卧推","卧推","bench press","floor press"] },
      { canonical:"哑铃杯式深蹲", aliases:["哑铃杯式深蹲","杯式深蹲","深蹲","squat","goblet squat"] },
      { canonical:"哑铃罗马尼亚硬拉", aliases:["哑铃罗马尼亚硬拉","罗马尼亚硬拉","硬拉","rdl","deadlift"] },
      { canonical:"单臂哑铃划船", aliases:["单臂哑铃划船","单臂划船","single arm dumbbell row","single-arm dumbbell row"] },
      { canonical:"俯身双哑铃划船", aliases:["俯身双哑铃划船","双哑铃划船","bent over dumbbell row","bent-over dumbbell row"] },
      { canonical:"弹力绳划船", aliases:["弹力绳划船","弹力带划船","阻力带划船","band row"] },
      { canonical:"弹力绳面拉", aliases:["弹力绳面拉","面拉","face pull"] },
      { canonical:"哑铃弯举", aliases:["哑铃弯举","dumbbell curl","db curl"] },
      { canonical:"锤式弯举", aliases:["锤式弯举","hammer curl"] },
      { canonical:"平板支撑", aliases:["平板支撑","plank"] },
      { canonical:"短平板支撑", aliases:["短平板支撑","short plank"] },
      { canonical:"侧桥", aliases:["侧桥","侧平板","侧向平板支撑","side plank","side plank hold"] },
      { canonical:"死虫", aliases:["死虫","dead bug","deadbug"] },
      { canonical:"卷腹", aliases:["卷腹","crunch","crunches"] },
      { canonical:"反向卷腹", aliases:["反向卷腹","reverse crunch"] },
      { canonical:"仰卧举腿", aliases:["仰卧举腿","leg raise"] },
      { canonical:"俄罗斯转体", aliases:["俄罗斯转体","russian twist"] },
      { canonical:"跑步", aliases:["跑步","跑了","慢跑","run","running"] },
      { canonical:"快走", aliases:["快走","walk","walking"] },
      { canonical:"散步", aliases:["散步","stroll"] },
      { canonical:"腿部训练", aliases:["练腿","腿练","练完腿","腿部训练"] }
    ];

    function normalizeTrainingSearchText(text){
      return String(text || "")
        .toLowerCase()
        .replace(/[-_]/g, " ")
        .replace(/[，。！？、；：,.!?;:()[\]{}]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    }

    function getTrainingCaptureAliasEntries(){
      const entries = [];
      try{
        getExerciseLibrary().forEach((action) => {
          getExerciseMentionResolverNames(action).forEach((alias) => {
            entries.push({
              canonical:action.displayName,
              exerciseKey:action.exerciseKey || "",
              alias,
              source:"exercise_library"
            });
          });
        });
      }catch(_err){}
      TRAINING_CAPTURE_ACTION_ALIASES.forEach((entry) => {
        (entry.aliases || []).forEach((alias) => entries.push({ canonical:entry.canonical, alias }));
      });
      (EXERCISE_GUIDES || []).forEach((guide) => {
        const canonical = guide.title.split("/")[0].trim();
        (guide.keywords || []).forEach((alias) => entries.push({ canonical, alias }));
      });
      const seen = new Set();
      return entries
        .map((entry) => ({ ...entry, normalizedAlias:normalizeTrainingSearchText(entry.alias) }))
        .filter((entry) => {
          const key = `${entry.canonical}:${entry.normalizedAlias}`;
          if(!entry.normalizedAlias || seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .sort((a, b) => b.normalizedAlias.length - a.normalizedAlias.length);
    }

    function getMatchedTrainingExercisesFromText(text, options = {}){
      const raw = String(text || "");
      const normalized = normalizeTrainingSearchText(raw);
      if(!normalized) return [];
      const entries = getTrainingCaptureAliasEntries();
      const matches = [];
      entries.forEach((entry) => {
        const isEnglishAlias = /^[a-z ]+$/.test(entry.normalizedAlias);
        const source = isEnglishAlias ? normalized : raw;
        const needle = isEnglishAlias ? entry.normalizedAlias : entry.alias;
        const index = source.indexOf(needle);
        if(index < 0) return;
        const end = index + String(needle || "").length;
        const duplicateAliasMatch = matches.some((match) => (
          match.index === index &&
          match.end === end &&
          match.normalizedAlias === entry.normalizedAlias
        ));
        const nestedInLongerMatch = matches.some((match) => (
          index >= match.index &&
          end <= match.end &&
          String(match.alias || "").length > String(entry.alias || "").length
        ));
        if(duplicateAliasMatch || nestedInLongerMatch) return;
        if(matches.some((match) => match.canonical === entry.canonical)) return;
        matches.push({
          canonical: entry.canonical,
          alias: entry.alias,
          normalizedAlias: entry.normalizedAlias,
          index,
          end,
          ambiguous:false
        });
      });
      return matches.sort((a, b) => a.index - b.index || b.alias.length - a.alias.length);
    }

    function matchExerciseFromText(text, options = {}){
      const raw = String(text || "");
      const normalized = normalizeTrainingSearchText(raw);
      if(!normalized) return null;
      const resolved = resolveExerciseMention(raw, options);
      if(resolved.status === "ambiguous"){
        return {
          ambiguous:true,
          canonical:resolved.matchedText || "",
          candidates:resolved.candidates.map((item) => item.displayName),
          exerciseCandidates:resolved.candidates
        };
      }
      if(resolved.status === "matched"){
        return {
          canonical:resolved.displayName,
          alias:resolved.matchedText,
          exerciseKey:resolved.exerciseKey,
          ambiguous:false
        };
      }
      const hasSpecificFly = /哑铃飞鸟|反向飞鸟|俯身反向飞鸟|dumbbell fly|reverse fly|rear delt fly/i.test(raw);
      if(/飞鸟/.test(raw) && !hasSpecificFly){
        return { ambiguous:true, canonical:"飞鸟", candidates:["哑铃飞鸟","俯身反向飞鸟"] };
      }
      const match = getMatchedTrainingExercisesFromText(raw, options)[0];
      return match ? { canonical:match.canonical, alias:match.alias, ambiguous:false } : null;
    }

    function classifyCharacterTrainingIntent(text, options = {}){
      const raw = String(text || "").trim();
      const t = normalizeTrainingSearchText(raw);
      if(!raw) return { action:"none", reason:"empty" };
      if(/比如|举例|假设|如果我说|怎么记|会怎么记|功能|机制/.test(raw)){
        return { action:"none", reason:"meta_discussion" };
      }
      if(/别记|不要记|不用记|不要记录|别记录/.test(raw)){
        return { action:"no_record", reason:"user_declined_recording" };
      }
      const safety = /疼|痛|刺痛|头晕|胸闷|胸痛|呼吸不|麻木|扭伤|拉伤|膝盖|肩膀怪|不舒服|眩晕|恶心/.test(raw);
      if(safety) return { action:"safety", reason:"safety_risk" };
      if(isTrainingSessionStartRequest(raw)){
        return { action:"start_training_session", reason:"user_started_training" };
      }
      if(isTrainingSessionDiscardRequest(raw)){
        return { action:"discard_training_session", reason:"user_discarded_training" };
      }
      if(isTrainingSessionFinishRequest(raw)){
        return { action:"finish_training_session", reason:"user_finished_training" };
      }
      const skip = /今天没练|没训练|跳过|休息一天|今天休息|没去健身房|没练完/.test(raw);
      if(skip) return { action:"capture", recordType:"skipped_training", reason:"skipped_training" };
      const metric = /体重\s*\d|睡了\s*\d|睡眠\s*\d|主观疲劳\s*\d|疲劳\s*\d\s*分/.test(raw);
      if(metric) return { action:"capture", recordType:"body_metric", reason:"body_metric" };
      const consultationQuestion = /(?:吗|么|\?|？|要不要|能不能|可以吗|可不可以|应该|怎么|如何|建议|安排)/.test(raw);
      const completedFactSignal = /(?:做了|做完|完成|练了|练完|跑了|走了|打卡(?:了)?|搞定|补了|补完|刚刚|刚才|已经|已|又|再来|继续)/.test(raw);
      if(consultationQuestion && !completedFactSignal){
        return { action:"none", reason:"consultation_question" };
      }
      if(isShortTrainingReferenceText(raw)){
        return { action:"capture", recordType:"training_fact", reason:"short_training_reference" };
      }
      const exercise = matchExerciseFromText(raw, options);
      const trainingVerb = /做了|做完|完成|练了|练完|跑了|走了|打卡|搞定|补了|补完|刷了|来了一?组|组|每组|次数|reps?|kg|公斤|分钟|min/.test(t);
      const trainingFeeling = /练完|训练后|练得|发力|没感觉|酸|泵感|重量|力竭|代偿|状态/.test(raw);
      const genericTired = /今天.*累|好累|很累|疲惫/.test(raw) && !/练|训练|腿|胸|背|肩|跑|动作/.test(raw);
      if(genericTired) return { action:"none", reason:"generic_fatigue" };
      if(exercise && exercise.ambiguous) return { action:"follow_up", reason:"ambiguous_exercise", candidates:exercise.candidates };
      if(exercise && (trainingVerb || trainingFeeling)) return { action:"capture", recordType:trainingFeeling && !trainingVerb ? "technical_feedback" : "training_fact", reason:"training_related" };
      if(trainingFeeling) return { action:"follow_up", reason:"missing_exercise_or_quantity" };
      return { action:"none", reason:"ordinary_chat" };
    }

    function isTrainingSessionStartRequest(text){
      const raw = String(text || "").trim();
      if(!raw) return false;
      const consultation = /\u600e\u4e48|\u5982\u4f55|\u8be5\u7ec3\u4ec0\u4e48|\u7ec3\u4ec0\u4e48|\u5206\u6790|\u770b\u770b|\u5efa\u8bae|\u5b89\u6392|\u52a8\u4f5c\u8981\u70b9|\u8ba1\u5212|\u5417|\u4e48|\?/.test(raw);
      const activeStart = /\u5f00\u7ec3|\u5f00\u8bad|\u7ec3\u8d77\u6765|\u5f00\u59cb\u4eca\u5929\u8bad\u7ec3|\u5f00\u59cb\u4eca\u65e5\u8bad\u7ec3|\u8fdb\u5165\u8bad\u7ec3\u6a21\u5f0f|\u6211\u8981\u8bad\u7ec3|\u6211\u8981\u5f00\u59cb\u8bad\u7ec3|\u6211\u60f3\u5f00\u59cb\u8bad\u7ec3|\u51c6\u5907\u8bad\u7ec3|\u73b0\u5728\u8bad\u7ec3|\u4eca\u5929\u8bad\u7ec3\u4e86|\u4eca\u65e5\u8bad\u7ec3\u4e86/.test(raw);
      if(consultation && !activeStart) return false;
      return activeStart
        || /(?:\u6211\u8981|\u6211\u60f3|\u51c6\u5907|\u73b0\u5728|\u4eca\u5929|\u4eca\u65e5).{0,8}(?:\u5f00\u59cb\u7ec3|\u53bb\u8bad\u7ec3|\u8bad\u7ec3\u4e86|\u5065\u8eab\u4e86)/.test(raw)
        || /(?:\u5f00\u59cb|\u542f\u52a8|\u5f00\u542f|\u8fdb\u5165).{0,8}(?:\u4eca\u5929|\u4eca\u65e5|\u672c\u6b21)?(?:\u8bad\u7ec3|\u5065\u8eab)/.test(raw);
    }

    function isTrainingSessionFinishRequest(text){
      const raw = String(text || "").trim();
      if(!raw) return false;
      const consultation = /\u600e\u4e48|\u5982\u4f55|\u8981\u4e0d\u8981|\u53ef\u4ee5|\u5417|\u4e48|\?/.test(raw);
      const activeFinish = /\u7ed3\u675f\u8bad\u7ec3|\u7ed3\u675f\u5e76\u4fdd\u5b58|\u7ed3\u675f\u8bad\u7ec3\u5e76\u4fdd\u5b58|\u4fdd\u5b58\u8bad\u7ec3|\u4fdd\u5b58\u672c\u6b21\u8bad\u7ec3|\u5b8c\u6210\u8bad\u7ec3|\u4eca\u5929\u8bad\u7ec3\u7ed3\u675f\u4e86|\u8bad\u7ec3\u7ed3\u675f|\u7ec3\u5b8c\u4e86|\u7ec3\u5b8c\u4fdd\u5b58|\u6536\u5c3e\u4fdd\u5b58/.test(raw);
      if(consultation) return false;
      return activeFinish
        || /(?:\u7ed3\u675f|\u5b8c\u6210|\u4fdd\u5b58|\u6536\u5c3e).{0,8}(?:\u8bad\u7ec3|\u672c\u6b21|\u4f1a\u8bdd)/.test(raw);
    }

    function isTrainingSessionDiscardRequest(text){
      const raw = String(text || "").trim();
      if(!raw) return false;
      const consultation = /\u600e\u4e48|\u5982\u4f55|\u8981\u4e0d\u8981|\u53ef\u4ee5|\u5417|\u4e48|\?/.test(raw);
      const activeDiscard = /\u653e\u5f03\u8bad\u7ec3|\u653e\u5f03\u672c\u6b21\u8bad\u7ec3|\u53d6\u6d88\u8bad\u7ec3|\u4e22\u5f03\u8bad\u7ec3|\u4f5c\u5e9f\u8bad\u7ec3|\u4e0d\u4fdd\u5b58|\u4e0d\u7528\u4fdd\u5b58|\u4e0d\u8981\u4fdd\u5b58|\u8fd9\u6b21\u4e0d\u7b97|\u672c\u6b21\u4e0d\u7b97|\u8bad\u7ec3\u4f5c\u5e9f/.test(raw);
      if(consultation) return false;
      return activeDiscard
        || /(?:\u653e\u5f03|\u53d6\u6d88|\u4e22\u5f03|\u4f5c\u5e9f|\u4e0d\u4fdd\u5b58).{0,8}(?:\u8bad\u7ec3|\u672c\u6b21|\u4f1a\u8bdd|\u8bb0\u5f55)/.test(raw);
    }

    function getTodayTrainingSessionDayIndex(){
      const days = getPlanDays();
      const todayIndex = getTodayPlanDayIndex(days);
      return Number.isInteger(Number(todayIndex)) ? Number(todayIndex) : activePlanDay;
    }

    function shouldAttachTrainingContextToCharacterChat(userText){
      const settings = getAiSettings();
      if(!settings.trainingIntentTrigger) return false;
      const intent = classifyCharacterTrainingIntent(userText);
      return ["capture","follow_up","safety","start_training_session","finish_training_session","discard_training_session"].includes(intent.action);
    }

    function parseChineseTrainingNumber(value){
      const raw = String(value || "").trim();
      if(!raw) return null;
      if(/^\d+(?:\.\d+)?$/.test(raw)) return Number(raw);
      const digits = { 零:0, 一:1, 二:2, 两:2, 三:3, 四:4, 五:5, 六:6, 七:7, 八:8, 九:9 };
      if(Object.prototype.hasOwnProperty.call(digits, raw)) return digits[raw];
      if(raw === "十") return 10;
      const tenIndex = raw.indexOf("十");
      if(tenIndex >= 0){
        const highText = raw.slice(0, tenIndex);
        const lowText = raw.slice(tenIndex + 1);
        const high = highText ? digits[highText] : 1;
        const low = lowText ? digits[lowText] : 0;
        if(Number.isFinite(high) && Number.isFinite(low)) return high * 10 + low;
      }
      return null;
    }

    function formatPlannedRepsText(prefix, repsText, unit){
      const cleanPrefix = String(prefix || "").replace(/\s+/g, "");
      const cleanReps = String(repsText || "").replace(/\s+/g, "");
      const cleanUnit = String(unit || "次").trim() || "次";
      return cleanReps ? `${cleanPrefix}${cleanReps}${cleanUnit}` : "";
    }

    function parsePlanItemTrainingDose(itemText){
      const text = String(itemText || "");
      const dose = {};
      const plannedSets = text.match(/(\d+)\s*组/);
      const repsMatch = text.match(/(每侧|每边|每组)?\s*(\d+(?:\s*[–—-]\s*\d+)?)\s*(次|个|下|reps?)/i);
      const durationMatch = text.match(/(\d+(?:\.\d+)?(?:\s*[–—-]\s*\d+)?)\s*(分钟|min|秒|s)/i);
      if(plannedSets) dose.plannedSets = Number(plannedSets[1]);
      if(repsMatch){
        dose.plannedRepsText = formatPlannedRepsText(repsMatch[1] || "", repsMatch[2], repsMatch[3]);
        if(/^\d+$/.test(String(repsMatch[2] || "").trim())) dose.plannedRepsPerSet = Number(repsMatch[2]);
      }
      if(durationMatch){
        dose.plannedDurationText = `${String(durationMatch[1]).replace(/\s+/g, "")}${durationMatch[2]}`;
      }
      return dose;
    }

    function parsePlanDoseNumberRange(text = ""){
      const match = String(text || "").match(/(\d+(?:\.\d+)?)(?:\s*[–—-]\s*(\d+(?:\.\d+)?))?/);
      if(!match) return null;
      const min = Number(match[1]);
      const max = Number(match[2] || match[1]);
      if(!Number.isFinite(min) || !Number.isFinite(max)) return null;
      return { min:Math.min(min, max), max:Math.max(min, max) };
    }

    function parseCaptureQuantity(text){
      const raw = String(text || "");
      const numberToken = "(\\d+(?:\\.\\d+)?|[一二两三四五六七八九十]+)";
      const quantity = {};
      const setRegex = new RegExp(`${numberToken}\\s*(?:组|组数|套|轮|sets?)`, "i");
      const setsMatch = raw.match(setRegex);
      const eachRepsMatch = raw.match(new RegExp(`每\\s*组\\s*${numberToken}\\s*(?:个|次|下|reps?)?`, "i"));
      const bestSetMatch = raw.match(new RegExp(`(?:最高|最多|最佳|最好)(?:一组|单组)?[^\\d一二两三四五六七八九十]{0,8}${numberToken}\\s*(?:个|次|下|reps?)?`, "i"));
      const totalPatterns = [
        new RegExp(`(?:总共|总计|合计|累计|一共|总量|总次数)[^\\d一二两三四五六七八九十]{0,8}${numberToken}\\s*(?:个|次|下|reps?)?`, "i"),
        new RegExp(`${numberToken}\\s*(?:个|次|下|reps?)?[^。！？；;，,]{0,12}(?:总共|总计|合计|累计|一共|总量|总次数)`, "i")
      ];
      const durationMatches = [...raw.matchAll(/(\d+(?:\.\d+)?)\s*(分钟|min|秒|s)(?:\b|$)?/gi)];
      const durationMatch = durationMatches.length
        ? (/(?:改成|改为|修改为|修正|更正|不对|其实是|应该是|从|到|每组都是|每次都是|每一组都是)/.test(raw)
          ? durationMatches[durationMatches.length - 1]
          : durationMatches[0])
        : null;
      const weightMatch = raw.match(/(\d+(?:\.\d+)?)\s*(?:kg|公斤|千克)/i);
      if(setsMatch) quantity.sets = parseChineseTrainingNumber(setsMatch[1]);
      if(eachRepsMatch) quantity.repsPerSet = parseChineseTrainingNumber(eachRepsMatch[1]);
      for(const pattern of totalPatterns){
        const totalMatch = raw.match(pattern);
        if(totalMatch){
          quantity.reps = parseChineseTrainingNumber(totalMatch[1]);
          break;
        }
      }
      if(quantity.reps == null){
        const plainReps = [...raw.matchAll(new RegExp(`${numberToken}\\s*(?:个|次|下|reps?)`, "gi"))]
          .map((m) => ({ value:parseChineseTrainingNumber(m[1]), index:m.index || 0, text:m[0] }))
          .filter((m) => Number.isFinite(m.value));
        const excluded = [];
        if(bestSetMatch) excluded.push(bestSetMatch.index || 0);
        if(eachRepsMatch) excluded.push(eachRepsMatch.index || 0);
        const candidate = plainReps.find((m) => !excluded.some((idx) => Math.abs(m.index - idx) <= 6));
        if(candidate) quantity.reps = candidate.value;
      }
      if(durationMatch){
        quantity.duration = Number(durationMatch[1]);
        quantity.durationUnit = /秒|s/i.test(durationMatch[2]) ? "秒" : "分钟";
      }
      if(weightMatch) quantity.weightKg = Number(weightMatch[1]);
      if(bestSetMatch) quantity.bestSetReps = parseChineseTrainingNumber(bestSetMatch[1]);
      if(quantity.bestSetReps && quantity.reps && quantity.bestSetReps > quantity.reps){
        const maybeTotal = quantity.bestSetReps;
        quantity.bestSetReps = quantity.reps;
        quantity.reps = maybeTotal;
      }
      Object.keys(quantity).forEach((key) => {
        if(quantity[key] == null || Number.isNaN(quantity[key])) delete quantity[key];
      });
      return quantity;
    }

    function isMultiTrainingFactSplitBlocked(text){
      return /改成|改为|修改|修正|更正|不对|不是|删除|删掉|撤回|不要记/.test(String(text || ""));
    }

    function getTrainingFactSplitDatePrefix(raw, firstExerciseIndex = 0){
      const preamble = String(raw || "").slice(0, Math.max(0, Number(firstExerciseIndex || 0)));
      const dateTokens = [...preamble.matchAll(/今天|刚才|昨天|昨晚|前天|上周[一二三四五六日天]?|这周[一二三四五六日天]?|本周[一二三四五六日天]?|周[一二三四五六日天]/g)]
        .map((match) => match[0])
        .filter(Boolean);
      return dateTokens.length ? dateTokens[dateTokens.length - 1] : "";
    }

    function splitLocalTrainingFactSegments(text, options = {}){
      const raw = String(text || "").trim();
      if(!raw || isMultiTrainingFactSplitBlocked(raw)) return [];
      const matches = getMatchedTrainingExercisesFromText(raw, options)
        .filter((match) => Number.isFinite(Number(match.index)) && Number.isFinite(Number(match.end)))
        .sort((a, b) => Number(a.index) - Number(b.index));
      if(matches.length < 2) return [];
      const datePrefix = getTrainingFactSplitDatePrefix(raw, matches[0].index);
      const segments = matches.map((match, index) => {
        const next = matches[index + 1];
        const end = next ? Number(next.index) : raw.length;
        let segment = raw.slice(Number(match.index), end)
          .replace(/^[\s，,、；;。.!！?？]+|[\s，,、；;。.!！?？]+$/g, "")
          .trim();
        if(datePrefix && segment && !hasExplicitTrainingCaptureDate(segment)){
          segment = `${datePrefix}${segment}`;
        }
        return { text:segment, match };
      }).filter((segment) => {
        if(!segment.text) return false;
        const quantity = parseCaptureQuantity(segment.text);
        return hasTrainingCaptureQuantity(quantity);
      });
      return segments.length >= 2 ? segments : [];
    }

    function resolveTrainingCaptureDate(text, now = new Date()){
      const raw = String(text || "");
      const base = now instanceof Date && Number.isFinite(now.getTime()) ? now : new Date();
      if(/前天/.test(raw)) return formatDateKey(addDays(base, -2));
      if(/昨天|昨晚/.test(raw)) return formatDateKey(addDays(base, -1));
      const weekMatch = raw.match(/(?:(上周|本周|这周)([一二三四五六日天])|周([一二三四五六日天]))/);
      if(weekMatch){
        const weekdayText = weekMatch[2] || weekMatch[3];
        const weekday = { 一:1, 二:2, 三:3, 四:4, 五:5, 六:6, 日:7, 天:7 }[weekdayText];
        const range = getCurrentWeekRange(base);
        const currentWeekDate = parseDateKey(range.dates[weekday - 1]);
        if(weekMatch[1] === "上周") return formatDateKey(addDays(currentWeekDate, -7));
        const futurePlanIntent = /这周|本周|要|准备|打算|计划/.test(raw);
        if(!futurePlanIntent && currentWeekDate && currentWeekDate.getTime() > base.getTime()){
          return formatDateKey(addDays(currentWeekDate, -7));
        }
        return formatDateKey(currentWeekDate);
      }
      return formatDateKey(base);
    }

    function hasExplicitTrainingCaptureDate(text){
      return /今天|刚刚|昨天|昨晚|前天|上周|周[一二三四五六日天]/.test(String(text || ""));
    }

    function hasTrainingCaptureQuantity(value = {}){
      return !!(value.reps || value.bestSetReps || value.sets || value.repsPerSet || value.duration || value.weightKg || value.sleep || value.fatigueScore);
    }

    function shouldAskForTrainingQuantity(recordType, value = {}, text = ""){
      if(recordType !== "training_fact") return false;
      const raw = String(text || value.text || "");
      if(/做完|完成|练完|打卡(?:了)?|全做完|搞定|补完|没练|跳过|休息/.test(raw)) return false;
      if(value.duration || value.sets || value.reps || value.repsPerSet || value.bestSetReps || value.weightKg) return false;
      return !!value.exercise;
    }

    function mergeCaptureValues(base = {}, patch = {}){
      const merged = { ...(base || {}), ...(patch || {}) };
      const texts = [base.text, patch.text].filter(Boolean).map(String);
      merged.text = texts.length ? Array.from(new Set(texts)).join("；") : (merged.text || "");
      merged.exercise = patch.exercise || base.exercise || "";
      ["reps","bestSetReps","sets","repsPerSet","duration","durationUnit","weightKg","sleep","fatigueScore","status"].forEach((key) => {
        if(patch[key] == null && base[key] != null) merged[key] = base[key];
      });
      if(merged.bestSetReps && merged.reps && merged.bestSetReps > merged.reps){
        const maybeTotal = merged.bestSetReps;
        merged.bestSetReps = merged.reps;
        merged.reps = maybeTotal;
      }
      return merged;
    }

    function getCurrentCaptureRoleKey(){
      const card = getActiveCharacterCard();
      return card?.id || "__no_character__";
    }

    function getPendingTrainingCaptureContext(){
      const ctx = safeJsonParse(localStorage.getItem(TRAINING_CAPTURE_PENDING_KEY) || "null", null);
      if(!ctx || typeof ctx !== "object") return null;
      if(ctx.roleKey && ctx.roleKey !== getCurrentCaptureRoleKey()) return null;
      const ageMs = Date.now() - Date.parse(ctx.updatedAt || ctx.createdAt || "");
      if(!Number.isFinite(ageMs) || ageMs > 5 * 60 * 1000){
        clearPendingTrainingCaptureContext();
        return null;
      }
      return ctx;
    }

    function setPendingTrainingCaptureContext(ctx){
      if(!ctx){
        clearPendingTrainingCaptureContext();
        return null;
      }
      const next = {
        id: ctx.id || `pending_capture_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        roleKey:getCurrentCaptureRoleKey(),
        createdAt:ctx.createdAt || new Date().toISOString(),
        updatedAt:new Date().toISOString(),
        ...ctx
      };
      localStorage.setItem(TRAINING_CAPTURE_PENDING_KEY, JSON.stringify(next));
      return next;
    }

    function clearPendingTrainingCaptureContext(){
      localStorage.removeItem(TRAINING_CAPTURE_PENDING_KEY);
    }

    function buildMergedIntentFromPending(pending, text, options = {}){
      if(!pending) return null;
      const incoming = extractLocalTrainingCaptureIntent(text, { ...options, skipPendingMerge:true });
      const hasIncomingData = incoming?.action === "write" || /^(一共|总共|总计|合计|累计|最高|最多|最佳|每组|\d|[一二两三四五六七八九十])/.test(String(text || "").trim());
      if(!hasIncomingData && incoming?.action !== "follow_up") return null;
      const incomingValue = incoming?.action === "write" ? incoming.currentValue : buildCaptureCurrentValue(text, pending.recordType || "training_fact", { canonical:pending.currentValue?.exercise || "" });
      const mergedValue = mergeCaptureValues(pending.currentValue || {}, incomingValue || {});
      if(!pending.date && incoming?.date) pending.date = incoming.date;
      if(!mergedValue.exercise && !incomingValue.exercise) return null;
      const recordType = pending.recordType || incoming?.recordType || "training_fact";
      if(shouldAskForTrainingQuantity(recordType, mergedValue, mergedValue.text)){
        setPendingTrainingCaptureContext({ ...pending, currentValue:mergedValue, recordType, date:pending.date || incoming?.date });
        return {
          action:"follow_up",
          reason:"pending_missing_quantity",
          prompt:`可以，我先不乱记。${mergedValue.exercise ? `${mergedValue.exercise} ` : ""}一共多少个？最高一组几个？`
        };
      }
      return {
        action:"write",
        date: pending.date || incoming?.date || resolveTrainingCaptureDate(mergedValue.text, options.now || new Date()),
        sourceType: pending.sourceType || incoming?.sourceType || "character_chat",
        trainingSessionId: pending.trainingSessionId || incoming?.trainingSessionId || "",
        recordType,
        currentValue:enrichCaptureValueWithMatchedPlan(mergedValue, { date:pending.date || incoming?.date, recordType }),
        originalValue:{ ...(pending.originalValue || pending.currentValue || {}), ...(incoming?.originalValue || incomingValue || {}) },
        originalText:[pending.originalText, text].filter(Boolean).join("\n"),
        completedExplicit: !!(pending.completedExplicit || incoming?.completedExplicit),
        confidence:"medium",
        mergedFromPending:true
      };
    }

    function getTrainingCaptureRecentSession(){
      const rec = safeJsonParse(localStorage.getItem(TRAINING_CAPTURE_RECENT_KEY) || "null", null);
      if(!rec || typeof rec !== "object") return { roleKey:getCurrentCaptureRoleKey(), records:[] };
      if(rec.roleKey && rec.roleKey !== getCurrentCaptureRoleKey()) return { roleKey:getCurrentCaptureRoleKey(), records:[] };
      return { roleKey:getCurrentCaptureRoleKey(), records:Array.isArray(rec.records) ? rec.records.slice(0, 8) : [] };
    }

    function setTrainingCaptureRecentSession(rec){
      const safe = { roleKey:getCurrentCaptureRoleKey(), records:Array.isArray(rec?.records) ? rec.records.slice(0, 8) : [] };
      localStorage.setItem(TRAINING_CAPTURE_RECENT_KEY, JSON.stringify(safe));
      renderTrainingCaptureCards();
      return safe;
    }

    function clearTrainingCaptureRecentSession(){
      localStorage.removeItem(TRAINING_CAPTURE_RECENT_KEY);
      renderTrainingCaptureCards();
    }

    function rememberTrainingCaptureRecord(record){
      if(!record || !record.id) return;
      const rec = getTrainingCaptureRecentSession();
      const item = { recordId:record.id, date:record.date, summary:summarizeTrainingCaptureRecord(record), createdAt:new Date().toISOString() };
      rec.records = [item, ...rec.records.filter((it) => it.recordId !== item.recordId)].slice(0, 8);
      setTrainingCaptureRecentSession(rec);
    }

    function getLatestRecentTrainingCapture(){
      const rec = getTrainingCaptureRecentSession();
      return rec.records.find((item) => findTrainingCaptureRecord(item.recordId)?.record && !findTrainingCaptureRecord(item.recordId)?.record.revoked) || rec.records[0] || null;
    }

    function getActiveTrainingSessionForCapture(options = {}){
      const session = options.trainingSession || getTrainingSession();
      return isOpenTrainingSession(session) ? session : null;
    }

    function inferRecordTypeFromText(text, intent = {}){
      const raw = String(text || "");
      if(intent.action === "safety") return "safety_feedback";
      if(intent.recordType) return intent.recordType;
      if(/没练|跳过|休息/.test(raw)) return "skipped_training";
      if(/体重|睡了|睡眠|主观疲劳|疲劳\s*\d\s*分/.test(raw)) return "body_metric";
      if(/没感觉|发力|酸|重量|代偿|状态|累/.test(raw) && !/做了|做完|完成/.test(raw)) return "technical_feedback";
      return "training_fact";
    }

    function buildCaptureCurrentValue(text, recordType, exerciseMatch){
      const raw = String(text || "");
      const quantity = parseCaptureQuantity(raw);
      const value = {
        text: raw,
        exercise: exerciseMatch?.canonical || "",
        ...quantity
      };
      if(recordType === "body_metric"){
        const weight = raw.match(/体重[^\d]*(\d+(?:\.\d+)?)/);
        const sleep = raw.match(/睡(?:了|眠)?[^\d]*(\d+(?:\.\d+)?)\s*(小时|h|分钟|分)?/i);
        const fatigue = raw.match(/疲劳[^\d]*(\d+)/);
        if(weight) value.weightKg = Number(weight[1]);
        if(sleep){
          value.sleep = `${sleep[1]}${sleep[2] || "小时"}`;
        }
        if(fatigue) value.fatigueScore = Number(fatigue[1]);
      }
      if(recordType === "skipped_training"){
        value.status = /休息/.test(raw) ? "rest" : "skipped";
      }
      return value;
    }

    function enrichCaptureValueWithMatchedPlan(currentValue, intentShell = {}){
      const match = findPlanItemMatchForCapture({
        date:intentShell.date,
        recordType:intentShell.recordType,
        currentValue
      });
      if(!match) return currentValue;
      const dose = parsePlanItemTrainingDose(match.item);
      return {
        ...currentValue,
        matchedPlanItem: match.item,
        matchedPlanKey: match.key,
        plannedSets: currentValue.plannedSets || dose.plannedSets,
        plannedRepsPerSet: currentValue.plannedRepsPerSet || dose.plannedRepsPerSet,
        plannedRepsText: currentValue.plannedRepsText || dose.plannedRepsText,
        plannedDurationText: currentValue.plannedDurationText || dose.plannedDurationText
      };
    }

    function extractLocalTrainingCaptureIntent(text, options = {}){
      if(!options.skipPendingMerge){
        const pending = getPendingTrainingCaptureContext();
        const merged = buildMergedIntentFromPending(pending, text, options);
        if(merged) return merged;
      }
      const intent = classifyCharacterTrainingIntent(text, options);
      if(intent.action === "none" || intent.action === "no_record") return { action:intent.action, reason:intent.reason };
      if(intent.action === "follow_up"){
        return {
          action:"follow_up",
          reason:intent.reason,
          prompt: intent.candidates?.length
            ? `你说的是 ${intent.candidates.join("，还是 ")}？`
            : "这条训练信息还缺动作或数量，要不要补一句我再帮你记？"
        };
      }
      const exerciseMatch = matchExerciseFromText(text, options);
      if(exerciseMatch?.ambiguous){
        return {
          action:"follow_up",
          reason:"ambiguous_exercise",
          prompt:`你说的是 ${exerciseMatch.candidates.join("，还是 ")}？`
        };
      }
      const exerciseMatches = getMatchedTrainingExercisesFromText(text, options);
      const activeSession = getActiveTrainingSessionForCapture(options);
      const date = activeSession && !hasExplicitTrainingCaptureDate(text)
        ? activeSession.date
        : resolveTrainingCaptureDateWithActiveReference(text, options, exerciseMatch);
      const recordType = inferRecordTypeFromText(text, intent);
      const baseCurrentValue = applyActiveTrainingReferenceToValue(
        buildCaptureCurrentValue(text, recordType, exerciseMatch),
        date
      );
      let currentValue = enrichCaptureValueWithMatchedPlan(
        baseCurrentValue,
        { date, recordType }
      );
      currentValue = applyPerSetDoseReferenceToValue(currentValue, date, text, exerciseMatch);
      if(recordType === "training_fact" && isShortTrainingReferenceText(text) && !currentValue.exercise){
        return {
          action:"follow_up",
          reason:"ambiguous_short_training_reference",
          prompt:"这条我还不能确定要续在哪个动作上，所以先不记录。你说一下动作名我再帮你记。"
        };
      }
      const completedExplicit = /做完|完成|练完|打卡(?:了)?|全做完|搞定|补完/.test(String(text || ""));
      if(recordType === "training_fact" && completedExplicit && exerciseMatches.length > 1){
        currentValue.completedExercises = exerciseMatches.map((match) => match.canonical);
        currentValue.exercise = currentValue.completedExercises.join("、");
      }
      if(shouldAskForTrainingQuantity(recordType, currentValue, text)){
        setPendingTrainingCaptureContext({
          date,
          sourceType: options.sourceType || (activeSession ? "training_session" : "character_chat"),
          trainingSessionId: activeSession?.id || "",
          recordType,
          currentValue,
          originalValue:{ ...currentValue },
          originalText:String(text || ""),
          completedExplicit,
          confidence:"low"
        });
        return { action:"follow_up", reason:"missing_training_quantity", prompt:`可以，我先不乱记。${currentValue.exercise} 一共多少个？最高一组几个？` };
      }
      const canWriteWithoutAi = !!(recordType !== "training_fact" || currentValue.exercise || currentValue.duration || currentValue.reps || currentValue.sets || currentValue.bestSetReps || completedExplicit);
      if(!canWriteWithoutAi){
        return { action:"follow_up", reason:"low_confidence", prompt:"这条我不敢直接猜，补一下动作或数量我再记录。" };
      }
      return {
        action:"write",
        date,
        sourceType: options.sourceType || (activeSession ? "training_session" : "character_chat"),
        trainingSessionId: activeSession?.id || "",
        recordType,
        currentValue,
        originalValue:{ ...currentValue },
        originalText:String(text || ""),
        completedExplicit,
        confidence: exerciseMatch?.canonical || recordType !== "training_fact" ? "medium" : "low"
      };
    }

    function extractLocalTrainingCaptureIntents(text, options = {}){
      if(options.skipMultiFactSplit) return [extractLocalTrainingCaptureIntent(text, options)];
      const pending = !options.skipPendingMerge ? getPendingTrainingCaptureContext() : null;
      if(pending) return [extractLocalTrainingCaptureIntent(text, options)];
      const segments = splitLocalTrainingFactSegments(text, options);
      if(segments.length < 2) return [extractLocalTrainingCaptureIntent(text, options)];
      const intents = segments
        .map((segment) => extractLocalTrainingCaptureIntent(segment.text, {
          ...options,
          skipPendingMerge:true,
          skipMultiFactSplit:true
        }))
        .filter((intent) => intent && ["write", "follow_up"].includes(String(intent.action || "")));
      return intents.length >= 2 ? intents : [extractLocalTrainingCaptureIntent(text, options)];
    }

    function normalizeTrainingCaptureToasts(cards, nowMs = Date.now()){
      return (Array.isArray(cards) ? cards : [])
        .filter((card) => card && typeof card === "object")
        .map((card) => {
          const item = { ...card };
          const expiresAt = Number(item.expiresAt || 0);
          if(Number.isFinite(expiresAt) && expiresAt > 0){
            if(expiresAt <= nowMs) return null;
            item.expiresAt = expiresAt;
            return item;
          }
          item.expiresAt = nowMs + TRAINING_CAPTURE_TOAST_MS;
          return item;
        })
        .filter(Boolean)
        .slice(0, 5);
    }

    function getTrainingCaptureCards(){
      const list = safeJsonParse(localStorage.getItem(TRAINING_CAPTURE_CARDS_KEY) || "[]", []);
      const safe = normalizeTrainingCaptureToasts(list);
      const safeJson = JSON.stringify(safe);
      if(!Array.isArray(list) || JSON.stringify(list) !== safeJson){
        localStorage.setItem(TRAINING_CAPTURE_CARDS_KEY, safeJson);
      }
      return safe;
    }

    function prepareTrainingCaptureCardForInsert(card, options = {}){
      const nowMs = Number(options.nowMs || Date.now());
      const item = { ...card };
      delete item.collapsed;
      delete item.expandedUntil;
      item.expiresAt = nowMs + TRAINING_CAPTURE_TOAST_MS;
      return item;
    }

    function expireTrainingCaptureToasts(nowMs = Date.now()){
      const list = safeJsonParse(localStorage.getItem(TRAINING_CAPTURE_CARDS_KEY) || "[]", []);
      const safe = normalizeTrainingCaptureToasts(list, nowMs);
      localStorage.setItem(TRAINING_CAPTURE_CARDS_KEY, JSON.stringify(safe));
      renderTrainingCaptureCards();
      return safe;
    }

    function scheduleTrainingCaptureToastExpiry(cards = []){
      if(trainingCaptureToastTimer){
        clearTimeout(trainingCaptureToastTimer);
        trainingCaptureToastTimer = 0;
      }
      const nowMs = Date.now();
      const nextAt = cards
        .map((card) => Number(card?.expiresAt || 0))
        .filter((time) => time > nowMs)
        .sort((a, b) => a - b)[0] || 0;
      if(!nextAt) return;
      const delay = Math.max(80, nextAt - nowMs + 20);
      trainingCaptureToastTimer = setTimeout(() => expireTrainingCaptureToasts(), delay);
      if(trainingCaptureToastTimer && typeof trainingCaptureToastTimer.unref === "function"){
        trainingCaptureToastTimer.unref();
      }
    }

    function setTrainingCaptureCards(cards){
      const safe = normalizeTrainingCaptureToasts(cards);
      localStorage.setItem(TRAINING_CAPTURE_CARDS_KEY, JSON.stringify(safe));
      renderTrainingCaptureCards();
      scheduleTrainingCaptureToastExpiry(safe);
      return safe;
    }

    function dismissTrainingCaptureToast(id){
      const targetId = String(id || "");
      if(!targetId) return getTrainingCaptureCards();
      return setTrainingCaptureCards(getTrainingCaptureCards().filter((card) => String(card.id || "") !== targetId));
    }

    function clearTrainingCaptureCards(){
      localStorage.removeItem(TRAINING_CAPTURE_CARDS_KEY);
      renderTrainingCaptureCards();
    }

    function pushTrainingCaptureCard(card){
      const item = prepareTrainingCaptureCardForInsert({
        id:`capture_card_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        createdAt:new Date().toISOString(),
        kind:"success",
        ...card
      });
      setTrainingCaptureCards([item, ...getTrainingCaptureCards()].slice(0, 5));
      return item;
    }

    function renderTrainingCaptureCards(){
      const stack = $("trainingCaptureToastStack");
      if(!stack) return;
      const cards = getTrainingCaptureCards();
      if(!cards.length){
        stack.innerHTML = "";
        return;
      }
      stack.innerHTML = cards.map((card) => {
        const kindClass = card.kind === "error" ? "error" : (card.kind === "warn" ? "warn" : "");
        const cardId = escapeHtml(card.id || "");
        return `
          <div class="training-capture-card ${kindClass}" role="status">
            <div class="training-capture-card-title">${escapeHtml(card.title || "训练记录")}</div>
            <div class="training-capture-card-message">${escapeHtml(card.message || "")}</div>
            <button class="training-capture-toast-close" type="button" data-capture-toast-dismiss="${cardId}" aria-label="关闭通知" title="关闭">&times;</button>
          </div>
        `;
      }).join("");
      stack.querySelectorAll("[data-capture-toast-dismiss]").forEach((btn) => {
        const id = btn.getAttribute("data-capture-toast-dismiss") || "";
        btn.onclick = () => dismissTrainingCaptureToast(id);
      });
      scheduleTrainingCaptureToastExpiry(cards);
      return;
    }

    function getAiWeeklySummaries(){
      const map = safeJsonParse(localStorage.getItem(AI_WEEKLY_SUMMARIES_KEY) || "{}", {});
      return map && typeof map === "object" && !Array.isArray(map) ? map : {};
    }

    function setAiWeeklySummaries(map){
      localStorage.setItem(AI_WEEKLY_SUMMARIES_KEY, JSON.stringify(map || {}));
      queueAutoSync("AI 周总结更新");
      return map || {};
    }

    function getPlanCheckMeta(){
      const map = safeJsonParse(localStorage.getItem(PLAN_CHECK_META_KEY) || "{}", {});
      return map && typeof map === "object" && !Array.isArray(map) ? map : {};
    }

    function setPlanCheckMeta(meta){
      domainPersistence.setJson(PLAN_CHECK_META_KEY, meta || {});
    }

    function getPlanDayIndexForDate(dateKey){
      const date = parseDateKey(dateKey);
      if(!date) return 0;
      return (date.getDay() + 6) % 7;
    }

    function getPlanDayType(day = {}){
      const text = `${day.day || ""} ${day.focus || ""}`.trim();
      return /恢复|休息/.test(text) ? "note_only" : "training";
    }

    function getPlanItemTargetDose(itemText){
      const text = String(itemText || "");
      const dose = parsePlanItemTrainingDose(text);
      if(dose.plannedSets) return { targetAmount:dose.plannedSets, unit:"组", plannedRepsText:dose.plannedRepsText || "", plannedDurationText:dose.plannedDurationText || "" };
      const rounds = text.match(/(\d+)\s*轮/);
      if(rounds) return { targetAmount:Number(rounds[1]), unit:"轮", plannedRepsText:"", plannedDurationText:"" };
      const duration = text.match(/(\d+(?:\.\d+)?)\s*(分钟|min|秒|s)/i);
      if(duration) return { targetAmount:Number(duration[1]), unit:/秒|s/i.test(duration[2]) ? "秒" : "分钟", plannedRepsText:"", plannedDurationText:dose.plannedDurationText || `${duration[1]}${duration[2]}` };
      const reps = text.match(/(\d+)\s*(次|个|下|reps?)/i);
      if(reps) return { targetAmount:Number(reps[1]), unit:reps[2] || "次", plannedRepsText:dose.plannedRepsText || `${reps[1]}${reps[2] || "次"}`, plannedDurationText:"" };
      return { targetAmount:1, unit:"项", plannedRepsText:dose.plannedRepsText || "", plannedDurationText:dose.plannedDurationText || "" };
    }

    function makePlanProgressItemId(dayIndex, itemIndex, itemText, action){
      const exerciseKey = action?.exerciseKey || makeExerciseKey("item", getPlanItemExerciseName(itemText) || itemText);
      return `d${dayIndex}_i${itemIndex}_${exerciseKey}`;
    }

    function buildPlanProgressItem(dayIndex, itemIndex, itemText, previousItems = [], checks = getPlanChecks()){
      const action = getExerciseActionForPlanItem(itemText);
      const dose = getPlanItemTargetDose(itemText);
      const itemId = makePlanProgressItemId(dayIndex, itemIndex, itemText, action);
      const previous = previousItems.find((item) => item?.itemId === itemId)
        || previousItems.find((item) => item?.exerciseKey === action.exerciseKey && item?.snapshotDisplayName === action.displayName)
        || null;
      const checkKey = `d${dayIndex}_i${itemIndex}`;
      const checked = !!checks[checkKey];
      const completedAmount = previous?.setRecordManaged ? Number(previous.completedAmount || 0) : checked
        ? dose.targetAmount
        : Math.min(Number(previous?.completedAmount || 0), dose.targetAmount);
      return {
        ...(previous || {}),
        itemId,
        planCheckKey:checkKey,
        sourcePlanItemIndex:itemIndex,
        exerciseKey:action.exerciseKey,
        snapshotDisplayName:action.displayName,
        snapshotItemText:itemText,
        snapshotAliases:uniqueCleanList(action.aliases),
        snapshotTags:uniqueCleanList([action.category, action.normalizationTags]),
        targetAmount:dose.targetAmount,
        unit:dose.unit,
        completedAmount,
        plannedRepsText:dose.plannedRepsText || "",
        plannedDurationText:dose.plannedDurationText || "",
        status:completedAmount >= dose.targetAmount ? "completed" : "active",
        updatedAt:previous?.updatedAt || ""
      };
    }

    function isTrackablePlanProgressItemText(itemText){
      const text = String(itemText || "").trim();
      if(!text || !/\d/.test(text)) return false;
      if(/记录|体重|睡眠|多吃|多睡|喝水|热量|蛋白/.test(text)) return false;
      const name = getPlanItemExerciseName(text).replace(/^(?:可选|选做|轻度|轻)\s*[:：]?\s*/, "").trim();
      return !!(readExerciseLibraryAction(name) || readExerciseLibraryAction(text));
    }

    function buildPlanProgressItemsForDate(dateKey, day, previous = {}){
      const dayIndex = getPlanDayIndexForDate(dateKey);
      const previousItems = Array.isArray(previous.planProgressItems) ? previous.planProgressItems : [];
      const checks = getPlanChecks();
      const dayType = previous.dayType || getPlanDayType(day);
      const sourceItems = normalizePlanItemsList((Array.isArray(previous.allItems) && previous.allItems.length) ? previous.allItems : (day.items || []));
      const indexedItems = sourceItems.map((item, itemIndex) => ({ item, itemIndex }));
      const progressItems = dayType === "note_only"
        ? indexedItems.filter(({ item }) => isTrackablePlanProgressItemText(item))
        : indexedItems;
      return progressItems.map(({ item, itemIndex }) => buildPlanProgressItem(dayIndex, itemIndex, item, previousItems, checks));
    }

    function buildLegacyCompatibility(previous = {}, nextProgressItems = []){
      const oldAiRecords = Array.isArray(previous.aiCaptureRecords) ? previous.aiCaptureRecords : [];
      const removedPlanItems = Array.isArray(previous.planProgressItems)
        ? previous.planProgressItems
            .filter((oldItem) => Number(oldItem.completedAmount || 0) > 0 && !nextProgressItems.some((item) => item.itemId === oldItem.itemId))
            .map((oldItem) => ({
              itemId:oldItem.itemId,
              exerciseKey:oldItem.exerciseKey,
              snapshotDisplayName:oldItem.snapshotDisplayName,
              completedAmount:oldItem.completedAmount,
              targetAmount:oldItem.targetAmount,
              unit:oldItem.unit,
              removedAt:new Date().toISOString()
            }))
        : [];
      return {
        ...(previous.legacyCompatibility || {}),
        allItemsMigrated:Array.isArray(previous.allItems),
        completedItemsMigrated:Array.isArray(previous.completedItems),
        aiCaptureRecords:Array.isArray(previous.legacyCompatibility?.aiCaptureRecords)
          ? previous.legacyCompatibility.aiCaptureRecords
          : oldAiRecords.map((record) => ({ id:record.id || "", status:"legacy_review", excludedFromSummary:!!record.revoked })),
        removedPlanItems:[
          ...(Array.isArray(previous.legacyCompatibility?.removedPlanItems) ? previous.legacyCompatibility.removedPlanItems : []),
          ...removedPlanItems
        ]
      };
    }

    function normalizeDailyLogV2(dateKey, previous = {}){
      return buildDailyLogShell(dateKey, previous || {});
    }

    function buildDailyLogShell(dateKey, previous = {}){
      const dayIndex = getPlanDayIndexForDate(dateKey);
      const day = getPlanDays()[dayIndex] || {};
      const checks = getPlanChecks();
      const items = normalizePlanItemsList((Array.isArray(previous.allItems) && previous.allItems.length) ? previous.allItems : (day.items || []));
      const completedItems = items.filter((_, itemIndex) => checks[`d${dayIndex}_i${itemIndex}`]);
      const dayType = previous.dayType || getPlanDayType(day);
      const planProgressItems = buildPlanProgressItemsForDate(dateKey, day, previous);
      return {
        schemaVersion: Math.max(DAILY_LOG_SCHEMA_VERSION, Number(previous.schemaVersion) || 0),
        exerciseEntries:Array.isArray(previous.exerciseEntries) ? previous.exerciseEntries : [],
        date: dateKey,
        dayType,
        snapshotVersion:Number(previous.snapshotVersion || 0) || 1,
        planEditedAt:previous.planEditedAt || "",
        planRevisions:previous.planRevisions || [],
        planDay: previous.planDay || day.day || "",
        focus: previous.focus || day.focus || "",
        allItems: previous.allItems || items,
        baseItems: previous.baseItems || day.baseItems || [],
        isTemporaryPlan: !!(previous.isTemporaryPlan || day.isTemporary),
        aiAdjustMessage: previous.aiAdjustMessage || day.temporaryMessage || "",
        planSource: previous.planSource || (day.isTemporary ? "temporary_ai_plan" : "weekly_plan"),
        planProgressItems,
        extraTrainingEvents:Array.isArray(previous.extraTrainingEvents) ? previous.extraTrainingEvents : [],
        feedbackEvents:Array.isArray(previous.feedbackEvents) ? previous.feedbackEvents : [],
        temporaryPlanContext: previous.temporaryPlanContext || null,
        bodyState:{
          ...(previous.bodyState || {}),
          weight: previous.bodyState?.weight || previous.weight || "",
          sleep: previous.bodyState?.sleep || previous.sleep || ""
        },
        completedItems,
        completedCount: completedItems.length,
        totalItems: Number(previous.totalItems || items.length || 0),
        weight: previous.weight || "",
        sleep: previous.sleep || "",
        note: previous.note || "",
        records: Array.isArray(previous.records) ? previous.records : [],
        aiCaptureRecords: Array.isArray(previous.aiCaptureRecords) ? previous.aiCaptureRecords : [],
        aiDailySummary: previous.aiDailySummary || null,
        legacyCompatibility: buildLegacyCompatibility(previous, planProgressItems),
        createdAt: previous.createdAt || new Date().toLocaleString("zh-CN"),
        updatedAt: new Date().toLocaleString("zh-CN"),
        updatedAtIso: new Date().toISOString()
      };
    }

    function syncDailyLogCompletionFromPlan(log, dateKey){
      const dayIndex = getPlanDayIndexForDate(dateKey);
      const day = getPlanDays()[dayIndex] || {};
      const checks = getPlanChecks();
      const items = normalizePlanItemsList(log.allItems?.length ? log.allItems : day.items || []);
      log.allItems = items;
      log.totalItems = items.length;
      log.completedItems = items.filter((_, itemIndex) => checks[`d${dayIndex}_i${itemIndex}`]);
      log.completedCount = log.completedItems.length;
      log.schemaVersion = Math.max(DAILY_LOG_SCHEMA_VERSION, Number(log.schemaVersion) || 0);
      log.dayType = log.dayType || getPlanDayType(day);
      log.planProgressItems = buildPlanProgressItemsForDate(dateKey, day, log);
      log.legacyCompatibility = buildLegacyCompatibility(log, log.planProgressItems);
      return log;
    }

    function ensureDailyLogSnapshot(dateOrKey = new Date(), options = {}){
      const dateKey = typeof dateOrKey === "string" ? dateOrKey : formatDateKey(dateOrKey);
      const logs = getDailyLogs();
      const previous = logs[dateKey] || {};
      const needsBuild = !previous.schemaVersion || Number(previous.schemaVersion) < DAILY_LOG_SCHEMA_VERSION || options.refresh;
      const next = needsBuild ? buildDailyLogShell(dateKey, previous) : syncDailyLogCompletionFromPlan({ ...previous }, dateKey);
      logs[dateKey] = next;
      if(needsBuild || options.persist !== false){
        setDailyLogs(logs, { syncToCloud: !!options.syncToCloud });
      }
      return next;
    }

    function ensureTodayDailyLogSnapshot(now = new Date()){
      return ensureDailyLogSnapshot(formatDateKey(now), { persist:true });
    }

    function getActiveTrainingReference(){
      const ref = safeJsonParse(localStorage.getItem(ACTIVE_TRAINING_REFERENCE_KEY) || "null", null);
      if(!ref || typeof ref !== "object") return null;
      const ageMs = Date.now() - Date.parse(ref.lastUpdatedAt || "");
      if(!Number.isFinite(ageMs) || ageMs > 5 * 60 * 1000){
        localStorage.removeItem(ACTIVE_TRAINING_REFERENCE_KEY);
        return null;
      }
      return ref;
    }

    function setActiveTrainingReference(ref){
      if(!ref){
        localStorage.removeItem(ACTIVE_TRAINING_REFERENCE_KEY);
        return null;
      }
      const next = { ...ref, lastUpdatedAt:new Date().toISOString() };
      localStorage.setItem(ACTIVE_TRAINING_REFERENCE_KEY, JSON.stringify(next));
      return next;
    }

    function clearActiveTrainingReference(){
      localStorage.removeItem(ACTIVE_TRAINING_REFERENCE_KEY);
    }

    function isShortTrainingReferenceText(text){
      const raw = String(text || "").trim();
      if(!raw) return false;
      return /^(又|再|再来|继续|同样|刚才那个|上一项)?\s*(一|二|两|三|四|五|六|七|八|九|十|\d+)\s*(组|次|个|下|分钟|min|秒|s)?$/.test(raw)
        || /^(又|再|再来|继续)\s*(一组|一组吧|一组了|做一组|来一组)$/.test(raw)
        || /^(我)?\s*(又|再|继续|刚刚又|刚才又|刚又)?\s*(做了|做完了?|完成了?|补了|补完了?|打卡了?|搞定了?|来了一?组)?\s*(一|二|两|三|四|五|六|七|八|九|十|\d+)\s*(组|次|个|下|分钟|min|秒|s)\s*(了|吧)?$/.test(raw);
    }

    function applyActiveTrainingReferenceToValue(currentValue, dateKey){
      if(currentValue?.exercise || !isShortTrainingReferenceText(currentValue?.text)) return currentValue;
      const ref = getActiveTrainingReference();
      if(!ref || ref.targetDate !== dateKey) return currentValue;
      const log = getDailyLogs()[dateKey];
      const item = (Array.isArray(log?.planProgressItems) ? log.planProgressItems : [])
        .find((progress) => progress.itemId === ref.itemId && progress.exerciseKey === ref.exerciseKey && Number(progress.snapshotVersion || log.snapshotVersion || 1) === Number(ref.snapshotVersion || log.snapshotVersion || 1));
      if(!item || item.status === "completed" || Number(item.completedAmount || 0) >= Number(item.targetAmount || 0)) return currentValue;
      return {
        ...currentValue,
        exercise:item.snapshotDisplayName,
        matchedPlanItem:item.snapshotItemText,
        matchedPlanKey:item.planCheckKey,
        plannedSets:item.unit === "组" ? item.targetAmount : currentValue.plannedSets,
        plannedRepsText:item.plannedRepsText || currentValue.plannedRepsText || "",
        plannedDurationText:item.plannedDurationText || currentValue.plannedDurationText || ""
      };
    }

    function isPerSetDoseStatement(text = ""){
      const raw = String(text || "");
      return /每组|每次|每一组|一组/.test(raw) && /(\d+(?:\.\d+)?|[一二两三四五六七八九十]+)\s*(秒|s|sec|seconds?|分钟|分|min|minutes?|次|个|下|reps?)/i.test(raw);
    }

    function activeTrainingReferenceMatchesText(ref = {}, text = "", exerciseMatch = null){
      if(!ref) return false;
      const raw = String(text || "");
      const names = [
        ref.displayName,
        ref.exerciseName,
        ref.subjectText,
        ref.planItemText
      ].map((item) => String(item || "").trim()).filter(Boolean);
      if(names.some((name) => raw.includes(name))) return true;
      const canonical = String(exerciseMatch?.canonical || exerciseMatch?.displayName || "").trim();
      if(canonical && names.some((name) => name === canonical || name.includes(canonical) || canonical.includes(name))) return true;
      const key = String(exerciseMatch?.exerciseKey || "").trim();
      return !!(key && String(ref.exerciseKey || "").trim() === key);
    }

    function getActiveTrainingReferencePlanItem(dateKey = "", text = "", exerciseMatch = null){
      const ref = getActiveTrainingReference();
      if(!ref || ref.targetDate !== dateKey) return null;
      const log = getDailyLogs()[dateKey];
      const item = (Array.isArray(log?.planProgressItems) ? log.planProgressItems : [])
        .find((progress) => progress.itemId === ref.itemId && progress.exerciseKey === ref.exerciseKey && Number(progress.snapshotVersion || log.snapshotVersion || 1) === Number(ref.snapshotVersion || log.snapshotVersion || 1));
      if(!item) return null;
      if(text && !activeTrainingReferenceMatchesText(ref, text, exerciseMatch) && !textMatchesPlanProgressItem(text, item)) return null;
      return item;
    }

    function resolveTrainingCaptureDateWithActiveReference(text, options = {}, exerciseMatch = null){
      if(hasExplicitTrainingCaptureDate(text)) return resolveTrainingCaptureDate(text, options.now || new Date(Date.now()));
      const ref = getActiveTrainingReference();
      if(ref?.targetDate && activeTrainingReferenceMatchesText(ref, text, exerciseMatch)){
        return ref.targetDate;
      }
      return resolveTrainingCaptureDate(text, options.now || new Date(Date.now()));
    }

    function applyPerSetDoseReferenceToValue(currentValue = {}, dateKey = "", text = "", exerciseMatch = null){
      if(!isPerSetDoseStatement(text)) return currentValue;
      const item = getActiveTrainingReferencePlanItem(dateKey, text, exerciseMatch);
      if(!item) return currentValue;
      const hasPerSetDose = currentValue.repsPerSet || currentValue.duration;
      if(!hasPerSetDose) return currentValue;
      const targetSets = item.unit === "组" ? Number(item.targetAmount || 0) : 0;
      return {
        ...currentValue,
        exercise:item.snapshotDisplayName || currentValue.exercise,
        matchedPlanItem:item.snapshotItemText,
        matchedPlanKey:item.planCheckKey,
        sets:currentValue.sets || (targetSets > 0 ? targetSets : currentValue.sets),
        plannedSets:currentValue.plannedSets || (targetSets > 0 ? targetSets : undefined),
        plannedRepsText:item.plannedRepsText || currentValue.plannedRepsText || "",
        plannedDurationText:item.plannedDurationText || currentValue.plannedDurationText || ""
      };
    }

    function splitTrainingExerciseNames(text){
      return String(text || "")
        .split(/[、，,和与\/／；;]+/)
        .map((name) => name.trim())
        .filter((name) => name && name.length >= 2);
    }

    function hasExplicitPlankMention(text){
      const raw = String(text || "");
      if(/平板支撑/.test(raw)) return true;
      if(!/\bplank\b/i.test(raw)) return false;
      return !/\bside\s+plank\b/i.test(raw);
    }

    function hasCoreGuideSiblingMention(text){
      return /侧桥|侧平板|侧向平板支撑|死虫|卷腹|俄罗斯转体|side\s+plank|dead\s*bug|crunch|russian\s+twist/i.test(String(text || ""));
    }

    function sanitizeTrainingExerciseNamesForRecord(record, names){
      const raw = [record?.originalText, record?.currentValue?.text].filter(Boolean).join(" ");
      if(!raw) return names;
      if(!names.includes("平板支撑")) return names;
      if(hasExplicitPlankMention(raw)) return names;
      if(!hasCoreGuideSiblingMention(raw)) return names;
      return names.filter((name) => name !== "平板支撑");
    }

    function getTrainingCaptureDisplayExercise(record){
      const value = record?.currentValue || {};
      const names = [];
      if(Array.isArray(value.completedExercises)){
        value.completedExercises.forEach((name) => names.push(String(name || "").trim()));
      }
      splitTrainingExerciseNames(value.exercise).forEach((name) => names.push(name));
      const safeNames = sanitizeTrainingExerciseNamesForRecord(record, Array.from(new Set(names.filter(Boolean))));
      return safeNames.join("、") || String(value.exercise || "");
    }

    function repairFalseGuideAliasTrainingRecords(){
      const logs = getDailyLogs();
      let changed = false;
      Object.entries(logs).forEach(([dateKey, log]) => {
        const records = Array.isArray(log?.aiCaptureRecords) ? log.aiCaptureRecords : [];
        if(!records.length) return;
        const nextRecords = records.map((record) => {
          if(record?.recordType !== "training_fact") return record;
          const value = record.currentValue || {};
          const names = [];
          if(Array.isArray(value.completedExercises)){
            value.completedExercises.forEach((name) => names.push(String(name || "").trim()));
          }
          splitTrainingExerciseNames(value.exercise).forEach((name) => names.push(name));
          const uniqueNames = Array.from(new Set(names.filter(Boolean)));
          const safeNames = sanitizeTrainingExerciseNamesForRecord(record, uniqueNames);
          if(safeNames.length === uniqueNames.length) return record;
          changed = true;
          return {
            ...record,
            currentValue:{
              ...value,
              exercise:safeNames.join("、"),
              completedExercises:Array.isArray(value.completedExercises) ? safeNames : value.completedExercises
            },
            localUpdatedAt:new Date().toISOString()
          };
        });
        if(nextRecords.some((record, index) => record !== records[index])){
          log.aiCaptureRecords = nextRecords;
          log.aiDailySummary = generateAiDailySummaryForLog(log);
          log.updatedAt = new Date().toLocaleString("zh-CN");
          log.updatedAtIso = new Date().toISOString();
          logs[dateKey] = log;
        }
      });
      if(changed){
        setDailyLogs(logs, { syncToCloud:false });
      }
      return changed;
    }

    function summarizeTrainingCaptureRecord(record){
      return trainingCapture.summarizeRecord(record);
    }

    function normalizeRecordProtocolFactUnit(unit = "", fallback = "项"){
      const raw = String(unit || "").trim().toLowerCase();
      if(["set", "sets", "组"].includes(raw)) return "组";
      if(["rep", "reps", "次", "个", "下"].includes(raw)) return "次";
      if(["second", "seconds", "sec", "secs", "s", "秒"].includes(raw)) return "秒";
      if(["minute", "minutes", "min", "mins", "分钟", "分"].includes(raw)) return "分钟";
      return String(unit || fallback || "项").trim() || "项";
    }

    function getRecordProtocolDisplayInfo(record = {}){
      const name = String(
        record.exerciseName ||
        record.displayName ||
        record.exerciseRef?.displayName ||
        record.currentValue?.exercise ||
        ""
      ).trim();
      const action = readExerciseLibraryAction(name);
      return {
        displayName:action?.displayName || name || "训练记录",
        exerciseKey:action?.exerciseKey || makeExerciseKey("record-protocol", name || record.recordId || "training")
      };
    }

    function getRecordProtocolAmountInfo(record = {}){
      const sets = Number(record.sets || (normalizeRecordProtocolFactUnit(record.unit, "") === "组" ? record.amount : 0));
      if(Number.isFinite(sets) && sets > 0) return { amount:sets, unit:"组" };
      const amount = Number(record.amount);
      if(Number.isFinite(amount) && amount > 0){
        return { amount, unit:normalizeRecordProtocolFactUnit(record.unit, "项") };
      }
      const reps = Number(record.reps || record.bestSetReps || 0);
      if(Number.isFinite(reps) && reps > 0) return { amount:reps, unit:"次" };
      const duration = Number(record.duration || 0);
      if(Number.isFinite(duration) && duration > 0){
        return { amount:duration, unit:normalizeRecordProtocolFactUnit(record.durationUnit, "分钟") };
      }
      const repsPerSet = Number(record.repsPerSet || 0);
      if(Number.isFinite(repsPerSet) && repsPerSet > 0) return { amount:repsPerSet, unit:"次" };
      return null;
    }

    function recordProtocolRecordToDailyFact(record = {}, log = {}){
      const type = String(record.type || record.candidateType || "");
      if(!["plan_progress", "extra_training"].includes(type) || record.revoked) return null;
      const amountInfo = getRecordProtocolAmountInfo(record);
      if(!amountInfo) return null;
      const info = getRecordProtocolDisplayInfo(record);
      const base = {
        id:record.recordId || record.candidateId || "",
        source:"record_protocol",
        exerciseKey:info.exerciseKey,
        displayName:info.displayName,
        evidenceText:record.evidenceText || record.aiCapture?.evidenceText || "",
        countsTowardTraining:log?.dayType === "training"
      };
      const duration = Number(record.duration || 0);
      const repsPerSet = Number(record.repsPerSet || 0);
      const detail = {
        ...base,
        duration:Number.isFinite(duration) && duration > 0 ? duration : undefined,
        durationUnit:record.durationUnit ? normalizeRecordProtocolFactUnit(record.durationUnit, "") : "",
        repsPerSet:Number.isFinite(repsPerSet) && repsPerSet > 0 ? repsPerSet : undefined
      };
      if(type === "plan_progress"){
        return {
          bucket:"planProgress",
          item:{
            ...detail,
            itemId:base.id,
            completedAmount:amountInfo.amount,
            targetAmount:amountInfo.amount,
            unit:amountInfo.unit,
            status:"captured"
          }
        };
      }
      return {
        bucket:"extraTraining",
        item:{
          ...detail,
          amount:amountInfo.amount,
          unit:amountInfo.unit
        }
      };
    }

    function mergeRecordProtocolFacts(log = {}, facts = {}){
      const merged = {
        ...facts,
        planProgress:Array.isArray(facts.planProgress) ? facts.planProgress.slice() : [],
        extraTraining:Array.isArray(facts.extraTraining) ? facts.extraTraining.slice() : []
      };
      (Array.isArray(log?.records) ? log.records : [])
        .map((record) => recordProtocolRecordToDailyFact(record, log))
        .filter(Boolean)
        .forEach((fact) => {
          if(fact.bucket === "planProgress") merged.planProgress.push(fact.item);
          if(fact.bucket === "extraTraining") merged.extraTraining.push(fact.item);
        });
      return merged;
    }

    function summarizeRecordProtocolDailyRecord(record = {}){
      const info = getRecordProtocolDisplayInfo(record);
      const pieces = [];
      if(Number(record.sets) > 0) pieces.push(`${Number(record.sets)}组`);
      if(Number(record.repsPerSet) > 0) pieces.push(`每组${Number(record.repsPerSet)}次`);
      if(Number(record.reps) > 0 && !Number(record.repsPerSet)) pieces.push(`${Number(record.reps)}次`);
      if(Number(record.duration) > 0) pieces.push(`${Number(record.duration)}${normalizeRecordProtocolFactUnit(record.durationUnit, "分钟")}`);
      if(!pieces.length){
        const amountInfo = getRecordProtocolAmountInfo(record);
        if(amountInfo) pieces.push(`${amountInfo.amount}${amountInfo.unit}`);
      }
      return `${info.displayName}${pieces.length ? ` ${pieces.join(" ")}` : ""}`;
    }

    function buildRecordProtocolCalendarRecords(log = {}){
      return (Array.isArray(log?.records) ? log.records : [])
        .filter((record) => !record.revoked && ["plan_progress", "extra_training"].includes(String(record.type || record.candidateType || "")))
        .map((record) => ({
          id:record.recordId || record.candidateId || "",
          summary:summarizeRecordProtocolDailyRecord(record),
          source:"record_protocol"
        }));
    }

    function collectDailyFacts(dateOrLog){
      const log = typeof dateOrLog === "string" ? getDailyLogs()[dateOrLog] : dateOrLog;
      return mergeRecordProtocolFacts(log || {}, trainingCapture.collectDailyFacts(log || {}));
    }

    function generateAiDailySummaryForLog(log){
      const facts = collectDailyFacts(log);
      const pieces = [];
      if(facts.planProgress.length){
        pieces.push(`计划进度：${facts.planProgress.map((item) => `${item.displayName} ${item.completedAmount}/${item.targetAmount}${item.unit}`).join("、")}`);
      }
      if(facts.extraTraining.length){
        pieces.push(`额外训练：${facts.extraTraining.map((item) => `${item.displayName} +${item.amount}${item.unit}`).join("、")}`);
      }
      if(facts.safetyFeedback.length){
        pieces.push(`安全反馈：${facts.safetyFeedback.map((item) => item.text || item.snapshotDisplayName || "安全反馈").join("、")}`);
      }
      if(facts.technicalFeedback.length){
        pieces.push(`技术反馈：${facts.technicalFeedback.map((item) => item.text || item.snapshotDisplayName || "技术反馈").join("、")}`);
      }
      if(facts.bodyState.weight) pieces.push(`体重：${facts.bodyState.weight}`);
      if(facts.bodyState.sleep) pieces.push(`睡眠：${facts.bodyState.sleep}`);
      if(facts.legacyCaptureRecords.length) pieces.push(`自动捕捉：${facts.legacyCaptureRecords.join("、")}`);
      const text = pieces.length
        ? `AI 日总结：${pieces.join("；")}。`
        : "AI 日总结：暂无有效训练日历事实。";
      return {
        source:"ai_daily_summary",
        text,
        generatedAt:new Date().toISOString(),
        stale:false,
        localUpdatedAt:new Date().toISOString()
      };
    }

    function collectWeeklyDailyFacts(range){
      const logs = getDailyLogs();
      return range.dates.map((dateKey) => {
        const log = logs[dateKey];
        if(!log) return null;
        const facts = collectDailyFacts(log);
        const completedItems = Array.isArray(log.completedItems) ? log.completedItems.filter(Boolean) : [];
        const planProgress = facts.planProgress.map((item) => `${item.displayName} ${item.completedAmount}/${item.targetAmount}${item.unit}`);
        const extraTraining = facts.extraTraining.map((item) => `${item.displayName} +${item.amount}${item.unit}`);
        const records = [...planProgress, ...extraTraining, ...facts.legacyCaptureRecords];
        const pieces = [];
        if(completedItems.length) pieces.push(`完成计划：${completedItems.join("、")}`);
        if(planProgress.length) pieces.push(`计划进度：${planProgress.join("、")}`);
        if(extraTraining.length) pieces.push(`额外训练：${extraTraining.join("、")}`);
        if(facts.safetyFeedback.length) pieces.push(`安全反馈：${facts.safetyFeedback.map((item) => item.text || "安全反馈").join("、")}`);
        if(records.length) pieces.push(`自动捕捉：${records.join("、")}`);
        if(facts.bodyState.weight) pieces.push(`体重：${facts.bodyState.weight}`);
        if(facts.bodyState.sleep) pieces.push(`睡眠：${facts.bodyState.sleep}`);
        if(log.note) pieces.push(`备注：${String(log.note).slice(0, 120)}`);
        if(!pieces.length) return null;
        return {
          date: dateKey,
          completedItems,
          records,
          weight: facts.bodyState.weight || "",
          sleep: facts.bodyState.sleep || "",
          note: log.note || "",
          text: pieces.join("；")
        };
      }).filter(Boolean);
    }

    function buildAiWeeklySummaryText(facts){
      const dayCount = new Set(facts.map((fact) => fact.date)).size;
      const completedItemCount = facts.reduce((sum, fact) => sum + fact.completedItems.length, 0);
      const autoRecordCount = facts.reduce((sum, fact) => sum + fact.records.length, 0);
      if(!facts.length){
        return {
          text:"AI 周总结草稿：本周还没有训练日历事实。完成训练、保存当天日志或让 AI 捕捉部分/额外训练后，这里会自动更新。",
          dayCount:0,
          completedItemCount:0,
          autoRecordCount:0
        };
      }
      const stats = [
        `本周已有 ${dayCount} 天训练日历事实`,
        completedItemCount ? `完成计划 ${completedItemCount} 项` : "",
        autoRecordCount ? `自动捕捉 ${autoRecordCount} 条` : ""
      ].filter(Boolean).join("，");
      return {
        text:`AI 周总结草稿：${stats}。${facts.map((fact) => `${fact.date} ${fact.text}`).join("；")}。`,
        dayCount,
        completedItemCount,
        autoRecordCount
      };
    }

    function generateAiWeeklySummaryDraft(date = new Date()){
      const range = getCurrentWeekRange(date);
      const dailyFacts = collectWeeklyDailyFacts(range);
      const built = buildAiWeeklySummaryText(dailyFacts);
      const summaries = getAiWeeklySummaries();
      const current = summaries[range.start];
      const summary = {
        weekStart:range.start,
        weekEnd:range.end,
        source:"ai_weekly_summary",
        text:built.text,
        dailyFacts,
        factDayCount:built.dayCount,
        completedItemCount:built.completedItemCount,
        autoRecordCount:built.autoRecordCount,
        generatedAt:new Date().toISOString(),
        stale:false,
        userModified: !!current?.userModified,
        localUpdatedAt:new Date().toISOString()
      };
      if(current?.userModified){
        summary.suggestedText = built.text;
        summary.text = current.text || built.text;
        summary.stale = true;
      }
      summaries[range.start] = summary;
      setAiWeeklySummaries(summaries);
      return summary;
    }

    function refreshAiWeeklySummaryDraftForDate(dateKey){
      const date = parseDateKey(dateKey);
      const summary = generateAiWeeklySummaryDraft(date || new Date());
      renderAiWeeklySummaryDraftCard(date || new Date());
      return summary;
    }

    function getPlanItemExerciseName(itemText){
      const text = String(itemText || "").trim();
      if(!text) return "";
      const doseIndex = text.search(/\s*\d/);
      return (doseIndex >= 0 ? text.slice(0, doseIndex) : text).trim();
    }

    function getPlanItemExerciseAliases(itemText){
      const name = getPlanItemExerciseName(itemText);
      if(!name) return [];
      const aliases = [name];
      if(/[\/／]/.test(name)){
        name.split(/[\/／]/).map((part) => part.trim()).filter(Boolean).forEach((part) => aliases.push(part));
      }
      return Array.from(new Set(aliases.filter((alias) => alias.length >= 2)));
    }

    function getTrainingCaptureExerciseNames(intent){
      const value = intent.currentValue || {};
      const names = [];
      if(Array.isArray(value.completedExercises)){
        value.completedExercises.forEach((name) => names.push(String(name || "").trim()));
      }
      if(value.exercise){
        String(value.exercise).split(/[、，,和与\/／]+/).forEach((name) => names.push(name.trim()));
      }
      getMatchedTrainingExercisesFromText([intent.originalText, value.text].filter(Boolean).join(" ")).forEach((match) => {
        names.push(match.canonical);
        names.push(match.alias);
      });
      return Array.from(new Set(names.filter((name) => name && name.length >= 2)));
    }

    function doesCaptureMentionPlanItem(intent, itemText){
      const raw = [intent.originalText, intent.currentValue?.text].filter(Boolean).join(" ");
      const itemAliases = getPlanItemExerciseAliases(itemText);
      if(itemAliases.some((alias) => raw.includes(alias))) return true;
      const names = getTrainingCaptureExerciseNames(intent);
      return names.some((name) => {
        return itemText.includes(name) || itemAliases.some((alias) => name.includes(alias) || alias.includes(name));
      });
    }

    function findPlanItemMatchesForCapture(intent){
      const dateKey = intent.date || formatDateKey(new Date());
      const dayIndex = getPlanDayIndexForDate(dateKey);
      const day = getPlanDays()[dayIndex];
      if(!day) return [];
      return normalizePlanItemsList(day.items || [])
        .map((item, itemIndex) => ({ dayIndex, itemIndex, item, key:`d${dayIndex}_i${itemIndex}` }))
        .filter((match) => doesCaptureMentionPlanItem(intent, match.item));
    }

    function findPlanItemMatchForCapture(intent){
      const matches = findPlanItemMatchesForCapture(intent);
      if(matches.length <= 1) return matches[0] || null;
      const exercise = String(intent?.currentValue?.exercise || "").trim();
      if(!exercise) return null;
      const scored = matches
        .map((match) => {
          const itemExercise = getPlanItemExerciseName(match.item);
          let score = 0;
          if(itemExercise === exercise) score += 100;
          if(match.item.includes(exercise)) score += 60;
          if(exercise.includes(itemExercise) && itemExercise.length >= 2) score += 25;
          return { match, score };
        })
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score);
      if(!scored.length) return null;
      return scored.length === 1 || scored[0].score > scored[1].score ? scored[0].match : null;
    }

    function isPreciseQuantityMatch(intent, itemText){
      const value = intent.currentValue || {};
      const item = String(itemText || "");
      if(value.sets && !item.includes(`${value.sets}组`)) return false;
      if(value.repsPerSet && !item.includes(String(value.repsPerSet))) return false;
      return !!(value.sets || value.repsPerSet);
    }

    function isExtraTrainingCaptureText(text){
      return /额外|另外|还有|多做|多加|加练|再加|顺便|超过计划|比计划多/.test(String(text || ""));
    }

    function isTrainingSessionPlanItemCompletion(intent, match){
      if(!intent || intent.recordType !== "training_fact") return false;
      if(intent.sourceType !== "training_session" && !intent.trainingSessionId) return false;
      if(!match || isExtraTrainingCaptureText(intent.originalText || intent.currentValue?.text)) return false;
      const value = intent.currentValue || {};
      const plannedDose = parsePlanItemTrainingDose(match.item);
      if(plannedDose.plannedSets && value.sets && value.sets !== plannedDose.plannedSets) return false;
      if(plannedDose.plannedRepsPerSet && value.repsPerSet && value.repsPerSet !== plannedDose.plannedRepsPerSet) return false;
      if(!getTrainingValuePlanDoseAgreement(value, { snapshotItemText:match.item, plannedDurationText:plannedDose.plannedDurationText || "" }).matches) return false;
      return !!((intent.completedExplicit && hasTrainingCaptureQuantity(value)) || isPreciseQuantityMatch(intent, match.item));
    }

    function checkTrainingSessionPlanItem(intent, match, options = {}){
      const dateKey = intent.date || formatDateKey(new Date());
      const logs = getDailyLogs();
      const checks = getPlanChecks();
      const alreadyChecked = !!checks[match.key];
      checks[match.key] = true;
      setPlanChecks(checks);

      const meta = getPlanCheckMeta();
      if(!alreadyChecked || !meta[match.key]){
        meta[match.key] = {
          source:"training_session",
          trainingSessionId:intent.trainingSessionId || "",
          updatedAt:new Date().toISOString()
        };
        setPlanCheckMeta(meta);
      }

      const log = buildDailyLogShell(dateKey, logs[dateKey] || {});
      syncDailyLogCompletionFromPlan(log, dateKey);
      log.aiDailySummary = generateAiDailySummaryForLog(log);
      log.updatedAt = new Date().toLocaleString("zh-CN");
      log.updatedAtIso = new Date().toISOString();
      logs[dateKey] = log;
      persistDailyLogsAfterTrainingCapture(logs, { syncToCloud:true });
      refreshAiWeeklySummaryDraftForDate(dateKey);
      renderPlan();
      if(options.createCard !== false){
        const synthetic = {
          id:`session_check_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          date:dateKey,
          sourceType:"training_session",
          trainingSessionId:intent.trainingSessionId || getTrainingSession()?.id || "",
          recordType:"training_fact",
          currentValue:{ text:`已完成计划项：${match.item}`, exercise:match.item }
        };
        rememberTrainingCaptureRecord(synthetic);
        updateTrainingSessionAggregateCard(synthetic) || pushTrainingCaptureCard({
          title:"已完成计划项",
          message:`已在 ${dateKey} 勾选：${match.item}`,
          canUndo:false,
          canModify:false
        });
      }
      maybePromptTrainingSessionClose(match.dayIndex);
      return { status:"checked", date:dateKey, planCheckKey:match.key, item:match.item, alreadyChecked };
    }

    function maybeAutoCompletePlanItemForCapture(intent, recordId){
      if(intent.recordType !== "training_fact") return [];
      const matches = findPlanItemMatchesForCapture(intent);
      if(!matches.length) return [];
      const value = intent.currentValue || {};
      const checks = getPlanChecks();
      const meta = getPlanCheckMeta();
      const completedKeys = [];
      matches.forEach((match) => {
        const plannedDose = parsePlanItemTrainingDose(match.item);
        if(plannedDose.plannedSets && value.sets && value.sets < plannedDose.plannedSets) return;
        if(!getTrainingValuePlanDoseAgreement(value, { snapshotItemText:match.item, plannedDurationText:plannedDose.plannedDurationText || "" }).matches) return;
        if(!intent.completedExplicit && !isPreciseQuantityMatch(intent, match.item)) return;
        if(checks[match.key]) return;
        checks[match.key] = true;
        meta[match.key] = { source:"training_capture", recordId, updatedAt:new Date().toISOString() };
        completedKeys.push(match.key);
      });
      if(!completedKeys.length) return [];
      setPlanChecks(checks);
      setPlanCheckMeta(meta);
      return completedKeys;
    }

    function makeTrainingCaptureRecordId(){
      return `capture_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }

    function findDuplicateCaptureRecord(log, intent){
      const records = Array.isArray(log?.aiCaptureRecords) ? log.aiCaptureRecords : [];
      const signature = `${intent.recordType}:${intent.currentValue?.exercise || ""}:${intent.currentValue?.text || ""}:${intent.currentValue?.reps || ""}:${intent.currentValue?.duration || ""}`;
      return records.find((record) => {
        if(record.revoked) return false;
        const recordSignature = `${record.recordType}:${record.currentValue?.exercise || ""}:${record.currentValue?.text || ""}:${record.currentValue?.reps || ""}:${record.currentValue?.duration || ""}`;
        return recordSignature === signature;
      }) || null;
    }

    function findPlanProgressItemForMatch(log, match){
      if(!log || !match) return null;
      const items = Array.isArray(log.planProgressItems) ? log.planProgressItems : [];
      return items.find((item) => item.planCheckKey === match.key)
        || items.find((item) => item.sourcePlanItemIndex === match.itemIndex)
        || null;
    }

    function getStructuredTrainingAmount(value = {}, progressItem = {}){
      if(value.sets) return { amount:Number(value.sets), unit:"组" };
      if(value.duration){
        if(progressItem.unit === "组") return { amount:0, unit:"组", durationOnly:true };
        return { amount:Number(value.duration), unit:value.durationUnit || progressItem.unit || "分钟" };
      }
      if(value.reps) return { amount:Number(value.reps), unit:"次" };
      if(value.repsPerSet && progressItem.unit !== "组") return { amount:Number(value.repsPerSet), unit:"次" };
      return { amount:1, unit:progressItem.unit || "项" };
    }

    function createExtraTrainingEvent(intent, progressItem, amountInfo, recordId){
      return {
        id:`extra_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        sourceMessageId:recordId || intent.id || "",
        exerciseKey:progressItem?.exerciseKey || readExerciseLibraryAction(intent.currentValue?.exercise)?.exerciseKey || makeExerciseKey("extra", intent.currentValue?.exercise || intent.originalText),
        snapshotDisplayName:progressItem?.snapshotDisplayName || intent.currentValue?.exercise || "额外训练",
        amount:Number(amountInfo.amount || 0),
        unit:amountInfo.unit || "项",
        repsPerSet:Number(intent.currentValue?.repsPerSet || amountInfo.repsPerSet || 0) || undefined,
        duration:Number(intent.currentValue?.duration || amountInfo.duration || 0) || undefined,
        durationUnit:intent.currentValue?.durationUnit || amountInfo.durationUnit || "",
        countsTowardPlan:amountInfo.countsTowardPlan !== false,
        targetDate:intent.date || formatDateKey(new Date()),
        rawText:intent.originalText || intent.currentValue?.text || "",
        revoked:false,
        correctedFrom:null,
        createdAt:new Date().toISOString()
      };
    }

    function getPendingPlanReconciliation(){
      const pending = safeJsonParse(localStorage.getItem(PLAN_RECONCILIATION_PENDING_KEY) || "null", null);
      if(!pending || typeof pending !== "object") return null;
      const ageMs = Date.now() - Date.parse(pending.updatedAt || pending.createdAt || "");
      if(!Number.isFinite(ageMs) || ageMs > 10 * 60 * 1000){
        clearPendingPlanReconciliation();
        return null;
      }
      return pending;
    }

    function setPendingPlanReconciliation(pending){
      if(!pending){
        clearPendingPlanReconciliation();
        return null;
      }
      const next = {
        id: pending.id || `pending_reconcile_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        createdAt: pending.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...pending
      };
      localStorage.setItem(PLAN_RECONCILIATION_PENDING_KEY, JSON.stringify(next));
      return next;
    }

    function clearPendingPlanReconciliation(){
      localStorage.removeItem(PLAN_RECONCILIATION_PENDING_KEY);
    }

    function normalizePlanDoseUnit(unit, fallback = "组"){
      return normalizeRecordCandidateUnit(unit, fallback);
    }

    function getPlanProgressItemDose(progressItem = {}){
      const dose = parsePlanItemTrainingDose(progressItem.snapshotItemText || "");
      const plannedDuration = getPlannedDurationInfoForProgressItem(progressItem);
      return {
        targetAmount:Number(progressItem.targetAmount || dose.plannedSets || 1) || 1,
        unit:progressItem.unit || (dose.plannedSets ? "组" : "项"),
        repsPerSet:Number(dose.plannedRepsPerSet || progressItem.plannedRepsPerSet || 0) || 0,
        plannedRepsText:progressItem.plannedRepsText || dose.plannedRepsText || "",
        duration:Number(plannedDuration?.amount || 0) || 0,
        durationMin:Number(plannedDuration?.min || plannedDuration?.amount || 0) || 0,
        durationMax:Number(plannedDuration?.max || plannedDuration?.amount || 0) || 0,
        durationUnit:plannedDuration?.unit || ""
      };
    }

    function formatPlanDoseForPrompt(progressItem = {}){
      const dose = getPlanProgressItemDose(progressItem);
      const parts = [];
      if(dose.unit === "组") parts.push(`${dose.targetAmount}组`);
      else parts.push(`${dose.targetAmount}${dose.unit || "项"}`);
      if(dose.repsPerSet) parts.push(`每组${dose.repsPerSet}次`);
      if(dose.duration) parts.push(`每组${dose.duration}${dose.durationUnit || "分钟"}`);
      return parts.join(" ") || progressItem.snapshotItemText || "计划剂量";
    }

    function buildPlanReconciliationFactFromValue(value = {}, source = {}, progressItem = null){
      const amountInfo = source.amountInfo || getStructuredTrainingAmount(value, progressItem || {});
      const sets = Number(value.sets || (amountInfo.unit === "组" ? amountInfo.amount : 0)) || 0;
      const unit = normalizePlanDoseUnit(amountInfo.unit || source.unit || (sets ? "组" : ""), progressItem?.unit || "组");
      return {
        exercise:value.exercise || progressItem?.snapshotDisplayName || source.exercise || "",
        evidenceText:source.evidenceText || source.rawText || value.text || "",
        completedExplicit:!!source.completedExplicit,
        explicitExtra:!!source.explicitExtra,
        hasQuantity:!!source.hasQuantity,
        amount:Number(amountInfo.amount || sets || value.reps || value.duration || 0) || 0,
        unit,
        sets,
        reps:Number(value.reps || 0) || 0,
        repsPerSet:Number(value.repsPerSet || 0) || 0,
        duration:Number(value.duration || 0) || 0,
        durationUnit:value.durationUnit ? normalizeRecordCandidateDurationUnit(value.durationUnit, value.durationUnit) : "",
        value:{ ...value }
      };
    }

    function reconcileTrainingFactWithPlan({ fact = {}, dateIso = "", dailyLog = {}, activeTrainingReference = null, pendingReconciliation = null } = {}){
      const planItems = Array.isArray(dailyLog.planProgressItems) ? dailyLog.planProgressItems : [];
      let progressItem = fact.progressItem || null;
      if(!progressItem && fact.itemId){
        progressItem = planItems.find((item) => item.itemId === fact.itemId) || null;
      }
      if(!progressItem && fact.exerciseKey){
        progressItem = planItems.find((item) => item.exerciseKey === fact.exerciseKey) || null;
      }
      if(!progressItem && activeTrainingReference?.targetDate === dateIso){
        progressItem = planItems.find((item) => item.itemId === activeTrainingReference.itemId && item.exerciseKey === activeTrainingReference.exerciseKey) || null;
      }
      if(!progressItem) return { decision:"no_match", reason:"no_matching_plan_item" };
      if(fact.explicitExtra) return { decision:"actual_training_only", reason:"explicit_extra_training", progressItem };

      const plannedDose = getPlanProgressItemDose(progressItem);
      const current = Number(progressItem.completedAmount || 0);
      const target = Number(plannedDose.targetAmount || progressItem.targetAmount || 1) || 1;
      const remaining = Math.max(0, target - current);

      if(fact.completedExplicit && !fact.hasQuantity){
        return {
          decision:"ask_planned_dose_confirmation",
          reason:"completion_without_quantity",
          progressItem,
          plannedDose,
          prompt:`我先确认一下：${progressItem.snapshotDisplayName || fact.exercise} 是按今天计划 ${formatPlanDoseForPrompt(progressItem)} 完成的吗？确认后我再给计划打勾。`
        };
      }

      const factDurationUnit = fact.durationUnit ? normalizeRecordCandidateDurationUnit(fact.durationUnit, plannedDose.durationUnit || "分钟") : "";
      if(plannedDose.repsPerSet && fact.repsPerSet && Number(fact.repsPerSet) !== Number(plannedDose.repsPerSet)){
        return {
          decision:"dose_revision_pending",
          reason:"reps_per_set_mismatch",
          progressItem,
          plannedDose,
          reportedDose:{ sets:fact.sets || fact.amount, repsPerSet:fact.repsPerSet },
          prompt:`今天计划是 ${progressItem.snapshotDisplayName} ${formatPlanDoseForPrompt(progressItem)}，你记录的是${fact.sets || fact.amount || ""}组 每组${fact.repsPerSet}次。要把今天这项计划改成每组${fact.repsPerSet}次后再结算吗？`
        };
      }
      const evidenceContainsPlanItem = normalizeTrainingSearchText(fact.evidenceText || "").includes(normalizeTrainingSearchText(progressItem.snapshotItemText || ""));
      const plannedDurationMin = Number(plannedDose.durationMin || plannedDose.duration || 0);
      const plannedDurationMax = Number(plannedDose.durationMax || plannedDose.duration || 0);
      const durationWithinPlan = plannedDose.duration && fact.duration && factDurationUnit === plannedDose.durationUnit
        && Number(fact.duration) >= Math.min(plannedDurationMin, plannedDurationMax)
        && Number(fact.duration) <= Math.max(plannedDurationMin, plannedDurationMax);
      const durationIsPerSetDose = normalizePlanDoseUnit(plannedDose.unit || "", "") === "组";
      if(durationIsPerSetDose && plannedDose.duration && fact.duration && !evidenceContainsPlanItem && !durationWithinPlan){
        return {
          decision:"dose_revision_pending",
          reason:"duration_mismatch",
          progressItem,
          plannedDose,
          reportedDose:{ sets:fact.sets || fact.amount, duration:fact.duration, durationUnit:factDurationUnit },
          prompt:`今天计划是 ${progressItem.snapshotDisplayName} ${formatPlanDoseForPrompt(progressItem)}，你记录的是${fact.sets || fact.amount || ""}组 每组${fact.duration}${factDurationUnit}。要把今天这项计划改成每组${fact.duration}${factDurationUnit}后再结算吗？`
        };
      }

      const amount = Number(fact.sets || fact.amount || 0);
      if(!Number.isFinite(amount) || amount <= 0) return { decision:"no_match", reason:"missing_amount", progressItem };
      if(amount < remaining){
        return { decision:"partial_plan_progress", reason:"below_plan_amount", progressItem, amount, plannedDose, planAmount:amount, surplusAmount:0 };
      }
      if(amount > remaining && remaining > 0){
        return { decision:"plan_progress_with_extra", reason:"surplus_amount", progressItem, amount, plannedDose, planAmount:remaining, surplusAmount:amount - remaining };
      }
      if(remaining <= 0){
        return { decision:"actual_training_only", reason:"plan_already_complete", progressItem, amount, plannedDose, surplusAmount:amount };
      }
      return { decision:"plan_progress", reason:"matches_plan", progressItem, amount, plannedDose, planAmount:amount, surplusAmount:0 };
    }

    function buildPlanReconciliationPending(decision, fact, dateKey, source = {}){
      const item = decision.progressItem;
      const plannedDose = decision.plannedDose || getPlanProgressItemDose(item);
      return setPendingPlanReconciliation({
        mode: decision.decision === "ask_planned_dose_confirmation" ? "planned_dose_confirmation" : "dose_revision",
        targetDate:dateKey,
        itemId:item?.itemId || "",
        exerciseKey:item?.exerciseKey || "",
        displayName:item?.snapshotDisplayName || fact.exercise || "",
        planCheckKey:item?.planCheckKey || "",
        originalPlanItemText:item?.snapshotItemText || "",
        originalDose:plannedDose,
        reportedDose:decision.reportedDose || {
          sets:fact.sets || fact.amount || 0,
          repsPerSet:fact.repsPerSet || 0,
          duration:fact.duration || 0,
          durationUnit:fact.durationUnit || ""
        },
        suggestedDose:{
          targetAmount:plannedDose.targetAmount,
          unit:plannedDose.unit,
          repsPerSet:fact.repsPerSet || plannedDose.repsPerSet || 0,
          duration:fact.duration || plannedDose.duration || 0,
          durationUnit:fact.durationUnit || plannedDose.durationUnit || ""
        },
        surplusAmount:Math.max(0, Number((fact.sets || fact.amount || 0) - plannedDose.targetAmount) || 0),
        evidenceText:fact.evidenceText || "",
        sourceCandidateId:source.candidateId || "",
        sourceRecordId:source.recordId || ""
      });
    }

    function makePlanReconciliationPendingResult(decision, fact, dateKey, source = {}){
      buildPlanReconciliationPending(decision, fact, dateKey, source);
      return {
        status:"pending_confirmation",
        date:dateKey,
        reason:decision.reason,
        prompt:decision.prompt || "这条记录需要先确认计划剂量。"
      };
    }

    function applyPlanProgressDecisionToLog(log, dateKey, decision, fact, recordId = "", source = "record_protocol"){
      const progressItem = decision.progressItem;
      if(!progressItem) return { status:"skipped", reason:"no_plan_item" };
      const current = Number(progressItem.completedAmount || 0);
      const target = Number(progressItem.targetAmount || decision.plannedDose?.targetAmount || 1) || 1;
      const planAmount = Number(decision.planAmount || decision.amount || 0);
      const nextAmount = Math.min(target, current + Math.max(0, planAmount));
      progressItem.completedAmount = nextAmount;
      progressItem.status = nextAmount >= target ? "completed" : "active";
      progressItem.updatedAt = new Date().toISOString();
      let extraEventId = "";
      if(nextAmount >= target && progressItem.planCheckKey){
        const checks = getPlanChecks();
        const meta = getPlanCheckMeta();
        checks[progressItem.planCheckKey] = true;
        meta[progressItem.planCheckKey] = meta[progressItem.planCheckKey] || { source, recordId:recordId || "", updatedAt:new Date().toISOString() };
        setPlanChecks(checks);
        setPlanCheckMeta(meta);
      }
      const surplus = Number(decision.surplusAmount || 0);
      if(surplus > 0){
        const intent = {
          id:recordId || `reconcile_${Date.now()}`,
          date:dateKey,
          originalText:fact.evidenceText || "",
          currentValue:{ ...(fact.value || {}), exercise:fact.exercise || progressItem.snapshotDisplayName }
        };
        const event = createExtraTrainingEvent(intent, progressItem, {
          amount:surplus,
          unit:progressItem.unit || fact.unit || "组",
          duration:fact.duration || 0,
          durationUnit:fact.durationUnit || "",
          repsPerSet:fact.repsPerSet || 0
        }, recordId || intent.id);
        log.extraTrainingEvents = [...(Array.isArray(log.extraTrainingEvents) ? log.extraTrainingEvents : []), event];
        extraEventId = event.id;
      }
      setActiveTrainingReferenceFromProgressItem(progressItem, log);
      return {
        status:"plan_progress",
        itemId:progressItem.itemId,
        planCheckKey:progressItem.planCheckKey,
        previousAmount:current,
        completedAmount:nextAmount,
        targetAmount:target,
        amount:planAmount,
        unit:progressItem.unit || fact.unit,
        extraEventId
      };
    }

    function buildRevisedPlanItemText(item, suggestedDose = {}){
      const name = item.snapshotDisplayName || getPlanItemExerciseName(item.snapshotItemText || "") || "训练项";
      const amount = Number(suggestedDose.targetAmount || item.targetAmount || 1) || 1;
      const unit = suggestedDose.unit || item.unit || "组";
      const parts = [`${name} ${amount}${unit}`];
      if(suggestedDose.repsPerSet) parts.push(`每组${suggestedDose.repsPerSet}次`);
      if(suggestedDose.duration) parts.push(`每组${suggestedDose.duration}${suggestedDose.durationUnit || "分钟"}`);
      return parts.join(" ");
    }

    function applyDailySnapshotDoseRevision(log, item, suggestedDose = {}){
      if(!log || !item) return null;
      const revisedText = buildRevisedPlanItemText(item, suggestedDose);
      const itemIndex = Number.isInteger(Number(item.sourcePlanItemIndex)) ? Number(item.sourcePlanItemIndex) : -1;
      const allItems = normalizePlanItemsList(log.allItems || []);
      if(itemIndex >= 0){
        allItems[itemIndex] = revisedText;
        log.allItems = allItems;
      }
      item.snapshotItemText = revisedText;
      item.targetAmount = Number(suggestedDose.targetAmount || item.targetAmount || 1) || 1;
      item.unit = suggestedDose.unit || item.unit || "组";
      item.plannedRepsText = suggestedDose.repsPerSet ? `每组${suggestedDose.repsPerSet}次` : "";
      item.plannedDurationText = suggestedDose.duration ? `${suggestedDose.duration}${suggestedDose.durationUnit || "分钟"}` : "";
      log.snapshotVersion = Number(log.snapshotVersion || 1) + 1;
      return item;
    }

    function appendActualTrainingOnlyEvent(log, dateKey, pending, options = {}){
      const item = (Array.isArray(log.planProgressItems) ? log.planProgressItems : [])
        .find((progress) => progress.itemId === pending.itemId || progress.exerciseKey === pending.exerciseKey) || null;
      const reported = pending.reportedDose || {};
      const value = {
        exercise:pending.displayName || item?.snapshotDisplayName || "",
        sets:Number(reported.sets || pending.surplusAmount || 0) || Number(pending.originalDose?.targetAmount || 1),
        repsPerSet:Number(reported.repsPerSet || 0) || undefined,
        duration:Number(reported.duration || 0) || undefined,
        durationUnit:reported.durationUnit || "",
        text:pending.evidenceText || ""
      };
      const event = createExtraTrainingEvent({
        id:options.recordId || pending.id,
        date:dateKey,
        originalText:pending.evidenceText || "",
        currentValue:value
      }, item, {
        amount:value.sets || 1,
        unit:"组",
        duration:value.duration || 0,
        durationUnit:value.durationUnit || "",
        repsPerSet:value.repsPerSet || 0,
        countsTowardPlan:false
      }, options.recordId || pending.id);
      log.extraTrainingEvents = [...(Array.isArray(log.extraTrainingEvents) ? log.extraTrainingEvents : []), event];
      return event;
    }

    function isPlanReconciliationConfirmText(text){
      const raw = String(text || "").trim();
      return /^(确认|可以|对|是|是的|没错|按这个|同意|改吧|就这样|好)$/i.test(raw) || /确认.*(?:修改|改|记录)|可以.*(?:修改|改|记录)|同意.*(?:修改|改)/.test(raw);
    }

    function isPlanReconciliationRejectText(text){
      const raw = String(text || "").trim();
      return /不用改|不要改|不改|别改|只记录|按实际记录|别动计划|不修改/.test(raw);
    }

    function handlePendingPlanReconciliationChatReply(text){
      const pending = getPendingPlanReconciliation();
      if(!pending) return null;
      if(!isPlanReconciliationConfirmText(text) && !isPlanReconciliationRejectText(text)) return null;
      const logs = getDailyLogs();
      const dateKey = pending.targetDate || formatDateKey(new Date());
      const log = buildDailyLogShell(dateKey, logs[dateKey] || {});
      const item = (Array.isArray(log.planProgressItems) ? log.planProgressItems : [])
        .find((progress) => progress.itemId === pending.itemId || progress.exerciseKey === pending.exerciseKey) || null;
      if(!item){
        clearPendingPlanReconciliation();
        return { handled:true, reply:"我没找到刚才那条计划项，所以先没有改动记录。" };
      }
      if(isPlanReconciliationRejectText(text)){
        appendActualTrainingOnlyEvent(log, dateKey, pending);
        syncDailyLogCompletionFromPlan(log, dateKey);
        log.aiDailySummary = generateAiDailySummaryForLog(log);
        log.updatedAt = new Date().toLocaleString("zh-CN");
        log.updatedAtIso = new Date().toISOString();
        logs[dateKey] = log;
        persistDailyLogsAfterTrainingCapture(logs, { syncToCloud:true });
        refreshAiWeeklySummaryDraftForDate(dateKey);
        clearPendingPlanReconciliation();
        renderPlan();
        return { handled:true, reply:`好，我不改计划，已把${pending.displayName || "这项训练"}按实际完成内容单独记录。` };
      }

      const suggested = pending.mode === "dose_revision" ? pending.suggestedDose : pending.originalDose;
      const revisedItem = pending.mode === "dose_revision" ? applyDailySnapshotDoseRevision(log, item, suggested) : item;
      const reported = pending.reportedDose || {};
      const fact = planReconciliationWriter.buildFact({
        exercise:pending.displayName || revisedItem.snapshotDisplayName,
        sets:Number(reported.sets || suggested.targetAmount || revisedItem.targetAmount || 1) || 1,
        repsPerSet:Number(reported.repsPerSet || suggested.repsPerSet || 0) || 0,
        duration:Number(reported.duration || suggested.duration || 0) || 0,
        durationUnit:reported.durationUnit || suggested.durationUnit || "",
        text:pending.evidenceText || ""
      }, {
        completedExplicit:true,
        hasQuantity:true,
        evidenceText:pending.evidenceText || ""
      }, revisedItem);
      fact.progressItem = revisedItem;
      const decision = planReconciliationWriter.reconcile({
        fact,
        dateIso:dateKey,
        dailyLog:log,
        activeTrainingReference:getActiveTrainingReference()
      });
      planReconciliationWriter.applyDecision(log, dateKey, decision, fact, pending.sourceRecordId || pending.id, "plan_reconciliation_confirmed");
      syncDailyLogCompletionFromPlan(log, dateKey);
      log.aiDailySummary = generateAiDailySummaryForLog(log);
      log.updatedAt = new Date().toLocaleString("zh-CN");
      log.updatedAtIso = new Date().toISOString();
      logs[dateKey] = log;
      persistDailyLogsAfterTrainingCapture(logs, { syncToCloud:true });
      refreshAiWeeklySummaryDraftForDate(dateKey);
      clearPendingPlanReconciliation();
      renderPlan();
      const extraText = Number(decision.surplusAmount || 0) > 0 ? `，多出的${decision.surplusAmount}${revisedItem.unit || "组"}已记为加练` : "";
      return { handled:true, reply:`确认了，已更新 ${dateKey} 的${revisedItem.snapshotDisplayName}计划进度${extraText}。` };
    }

    function applyTrainingFactToStructuredLog(log, intent, recordId){
      if(!log || intent.recordType !== "training_fact") return { status:"skipped" };
      if(!Array.isArray(log.planProgressItems) || !log.planProgressItems.length){
        return { status:"note_only", reason:"no_training_snapshot" };
      }
      const match = findPlanItemMatchForCapture(intent);
      const progressItem = findPlanProgressItemForMatch(log, match);
      const value = intent.currentValue || {};
      if(!progressItem){
        if(!value.exercise) return { status:"skipped" };
        const amountInfo = getStructuredTrainingAmount(value, {});
        const event = createExtraTrainingEvent(intent, null, amountInfo, recordId);
        log.extraTrainingEvents = [...(Array.isArray(log.extraTrainingEvents) ? log.extraTrainingEvents : []), event];
        return { status:"extra_training", eventId:event.id, amount:amountInfo.amount, unit:amountInfo.unit };
      }
      const amountInfo = intent.completedExplicit && !value.sets && !value.duration && !value.reps
        ? { amount:progressItem.targetAmount, unit:progressItem.unit }
        : getStructuredTrainingAmount(value, progressItem);
      if(!Number.isFinite(amountInfo.amount) || amountInfo.amount <= 0) return { status:"skipped" };
      const isExtra = isExtraTrainingCaptureText(intent.originalText || value.text || "");
      const current = Number(progressItem.completedAmount || 0);
      const target = Number(progressItem.targetAmount || 0) || amountInfo.amount;
      const perSetDoseFollowUp = !isExtra && current >= target && isPerSetDoseStatement(intent.originalText || value.text || "");
      if(perSetDoseFollowUp){
        const fact = planReconciliationWriter.buildFact(value, {
          amountInfo,
          completedExplicit:intent.completedExplicit,
          explicitExtra:false,
          hasQuantity:hasTrainingCaptureQuantity(value),
          evidenceText:intent.originalText || value.text || ""
        }, progressItem);
        fact.progressItem = progressItem;
        const decision = planReconciliationWriter.reconcile({
          fact,
          dateIso:log.date,
          dailyLog:log,
          activeTrainingReference:getActiveTrainingReference()
        });
        if(decision.decision === "ask_planned_dose_confirmation" || decision.decision === "dose_revision_pending"){
          return { status:"pending_confirmation", reason:decision.reason, prompt:decision.prompt, decision, fact };
        }
      }
      if(isExtra || current >= target){
        const event = createExtraTrainingEvent(intent, progressItem, amountInfo, recordId);
        log.extraTrainingEvents = [...(Array.isArray(log.extraTrainingEvents) ? log.extraTrainingEvents : []), event];
        return { status:"extra_training", itemId:progressItem.itemId, eventId:event.id, amount:amountInfo.amount, unit:amountInfo.unit };
      }
      const fact = planReconciliationWriter.buildFact(value, {
        amountInfo,
        completedExplicit:intent.completedExplicit,
        explicitExtra:isExtra,
        hasQuantity:hasTrainingCaptureQuantity(value),
        evidenceText:intent.originalText || value.text || ""
      }, progressItem);
      fact.progressItem = progressItem;
      const decision = planReconciliationWriter.reconcile({
        fact,
        dateIso:log.date,
        dailyLog:log,
        activeTrainingReference:getActiveTrainingReference()
      });
      if(decision.decision === "ask_planned_dose_confirmation" || decision.decision === "dose_revision_pending"){
        return { status:"pending_confirmation", reason:decision.reason, prompt:decision.prompt, decision, fact };
      }
      if(decision.decision === "actual_training_only"){
        const event = createExtraTrainingEvent(intent, progressItem, amountInfo, recordId);
        log.extraTrainingEvents = [...(Array.isArray(log.extraTrainingEvents) ? log.extraTrainingEvents : []), event];
        return { status:"extra_training", itemId:progressItem.itemId, eventId:event.id, amount:amountInfo.amount, unit:amountInfo.unit, reason:decision.reason };
      }
      return planReconciliationWriter.applyDecision(log, log.date, decision, fact, recordId || "", "structured_progress");
    }

    function applyFeedbackOrBodyFactToStructuredLog(log, intent, recordId){
      if(!log || !intent) return { status:"skipped" };
      const value = intent.currentValue || {};
      if(intent.recordType === "body_metric"){
        log.bodyState = {
          ...(log.bodyState || {}),
          weight: value.weightKg ? String(value.weightKg) : (log.bodyState?.weight || log.weight || ""),
          sleep: value.sleep || log.bodyState?.sleep || log.sleep || "",
          fatigueScore: value.fatigueScore || log.bodyState?.fatigueScore || ""
        };
        if(value.weightKg) log.weight = String(value.weightKg);
        if(value.sleep) log.sleep = value.sleep;
        return { status:"body_state" };
      }
      if(intent.recordType === "safety_feedback" || intent.recordType === "technical_feedback"){
        const action = readExerciseLibraryAction(value.exercise || value.text || "");
        const event = {
          id:`feedback_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          sourceMessageId:recordId || "",
          feedbackType:intent.recordType === "safety_feedback" ? "safety" : "technical",
          exerciseKey:action?.exerciseKey || "",
          snapshotDisplayName:action?.displayName || value.exercise || "",
          text:value.text || intent.originalText || "",
          countsTowardTraining:false,
          createdAt:new Date().toISOString()
        };
        log.feedbackEvents = [...(Array.isArray(log.feedbackEvents) ? log.feedbackEvents : []), event];
        return { status:event.feedbackType };
      }
      return { status:"skipped" };
    }

    function applyStructuredDailyLogWrite(log, intent, recordId){
      const training = applyTrainingFactToStructuredLog(log, intent, recordId);
      if(training.status !== "skipped") return training;
      return applyFeedbackOrBodyFactToStructuredLog(log, intent, recordId);
    }

    function createPlanReconciliationWriter(){
      return Object.freeze({
        buildFact:buildPlanReconciliationFactFromValue,
        reconcile:reconcileTrainingFactWithPlan,
        buildPending:buildPlanReconciliationPending,
        makePendingResult:makePlanReconciliationPendingResult,
        applyDecision:applyPlanProgressDecisionToLog,
        applyDailySnapshotDoseRevision,
        appendActualTrainingOnlyEvent,
        handlePendingChatReply:handlePendingPlanReconciliationChatReply,
        applyTrainingFact:applyTrainingFactToStructuredLog,
        applyStructuredDailyLogWrite
      });
    }

    const planReconciliationWriter = createPlanReconciliationWriter();


    function normalizeRecordCandidateDurationUnit(unit, fallback = "分钟"){
      const raw = String(unit || fallback || "").trim().toLowerCase();
      if(["second","seconds","sec","secs","s","秒"].includes(raw)) return "秒";
      if(["minute","minutes","min","mins","分钟"].includes(raw)) return "分钟";
      return fallback || "分钟";
    }

    function getRecordCandidateText(candidate = {}){
      return [
        candidate.rawText,
        candidate.text,
        candidate.note,
        candidate.exerciseRef?.displayName,
        candidate.currentValue?.text,
        candidate.currentValue?.exercise
      ].filter(Boolean).join(" ");
    }

    function hasRecordCandidateQuantity(candidate = {}){
      const value = candidate.currentValue && typeof candidate.currentValue === "object" && !Array.isArray(candidate.currentValue)
        ? candidate.currentValue
        : {};
      return !!(
        candidate.amount || candidate.duration || candidate.sets || candidate.reps || candidate.repsPerSet || candidate.bestSetReps ||
        value.amount || value.duration || value.sets || value.reps || value.repsPerSet || value.bestSetReps ||
        /\d+(?:\.\d+)?\s*(组|次|个|下|分钟|min|秒|s|km|公里|千米|kg|公斤)/i.test(getRecordCandidateText(candidate))
      );
    }

    function hasRecordCandidateCorrectionSignal(candidate = {}){
      const raw = getRecordCandidateText(candidate);
      const intent = String(candidate.intent || "").toLowerCase();
      return /correction|absolute_progress_correction|correct/.test(intent)
        || /改成|改为|修改为|修正|更正|不对|其实是|应该是|我说错|记错|不是|从.+到|每组都是|每次都是|每一组都是|一共|总共/.test(raw);
    }

    function getRecordCandidateFinalDurationCorrection(candidate = {}){
      if(!hasRecordCandidateCorrectionSignal(candidate)) return null;
      const raw = getRecordCandidateText(candidate);
      const matches = [...raw.matchAll(/(\d+(?:\.\d+)?)\s*(分钟|min|秒|s)(?:\b|$)?/gi)];
      if(!matches.length) return null;
      const match = matches[matches.length - 1];
      const duration = Number(match[1]);
      if(!Number.isFinite(duration) || duration <= 0) return null;
      return {
        duration,
        durationUnit: normalizeRecordCandidateDurationUnit(match[2], /秒|s/i.test(match[2]) ? "秒" : "分钟")
      };
    }

    function hasRecordCandidateExplicitRepText(candidate = {}){
      return /\d+(?:\.\d+)?\s*(次|个|下|reps?)/i.test(getRecordCandidateText(candidate));
    }

    function hasRecordCandidateCompletionSignal(candidate = {}){
      const raw = getRecordCandidateText(candidate);
      return candidate.completedExplicit === true
        || /做了|做完|完成|练了|练完|跑了|走了|打卡|搞定|补了|补完|刚刚|刚才|已经|已|又|再来|继续/.test(raw)
        || hasRecordCandidateCorrectionSignal(candidate);
    }

    function isPlanOverviewOnlyText(text){
      const raw = String(text || "").trim();
      if(!raw) return false;
      const hasCompletion = /做了|做完|完成|练了|练完|跑了|走了|打卡|搞定|补了|补完|刚刚|刚才|已经|已|改成|改为|修正|更正|不对|其实是|应该是/.test(raw);
      if(hasCompletion) return false;
      if(/AI\s*日总结|AI\s*周总结|计划进度|训练计划|今日计划|本周计划|计划重点|总体描述|总体目标|focus|目标肌群/i.test(raw)) return true;
      const focusWords = /全身|补强|泵感|核心|腹部|胸|背|肩|二头|三头|下肢|腿|恢复|休息|热身|拉伸|主练|强化|容量|训练日/.test(raw);
      const joinedFocus = /[+＋]/.test(raw) && focusWords;
      const hasDose = /\d+(?:\.\d+)?\s*(组|次|个|下|分钟|min|秒|s|km|公里|千米)/i.test(raw);
      const looksLikeExerciseLine = hasDose && /平板支撑|散步|快走|俯卧撑|深蹲|引体|划船|飞鸟|侧平举|卷腹|死虫|侧桥|转体/.test(raw);
      return joinedFocus && !looksLikeExerciseLine;
    }

    function isRecordCandidatePlanOverviewOnly(candidate = {}){
      if(!["plan_progress","extra_training","note"].includes(candidate.candidateType)) return false;
      const raw = getRecordCandidateText(candidate);
      if(!raw) return false;
      if(isPlanOverviewOnlyText(raw)) return true;
      const exerciseName = String(candidate.exerciseRef?.displayName || candidate.currentValue?.exercise || "").trim();
      if(exerciseName && isPlanOverviewOnlyText(exerciseName)) return true;
      if(!hasRecordCandidateCompletionSignal(candidate) && !hasRecordCandidateQuantity(candidate)){
        return /全身补强|肩中束泵感|计划重点|总体目标|今日\s*focus/i.test(raw);
      }
      return false;
    }

    function isRecordCandidateFullCompletion(candidate = {}){
      const raw = getRecordCandidateText(candidate);
      const intent = String(candidate.intent || "").toLowerCase();
      if(/full_completion|complete_item|completed_item|all_done|entire_item|whole_item/.test(intent)) return true;
      if(/完成(?:了)?(?:这个|这个动作|这项|这一项|项目|计划项|当天项目|今日项目|全部)|(?:这个|这项|这一项|项目|计划项).{0,8}(?:做完|完成|搞定)|全做完|全部做完|已完成计划项/.test(raw)) return true;
      return false;
    }

    function getPlannedDurationInfoForProgressItem(progressItem = {}){
      const dose = parsePlanItemTrainingDose(progressItem.snapshotItemText || "");
      if(dose.plannedRepsText) return null;
      const text = String(progressItem.plannedDurationText || dose.plannedDurationText || "").trim();
      const match = text.match(/(\d+(?:\.\d+)?)(?:\s*[–—-]\s*\d+(?:\.\d+)?)?\s*(秒|s|sec|seconds?|分钟|分|min|minutes?)/i);
      if(!match) return null;
      const range = parsePlanDoseNumberRange(text) || { min:Number(match[1]), max:Number(match[1]) };
      return {
        amount:Number(match[1]),
        min:range.min,
        max:range.max,
        unit:normalizeRecordCandidateDurationUnit(match[2], /秒|s|sec/i.test(match[2]) ? "秒" : "分钟")
      };
    }

    function getTrainingValuePlanDoseAgreement(value = {}, progressItem = {}){
      if(!progressItem) return { matches:false, reason:"no_plan_item" };
      const dose = parsePlanItemTrainingDose(progressItem.snapshotItemText || "");
      const plannedRepsPerSet = Number(dose.plannedRepsPerSet || 0);
      if(plannedRepsPerSet && value.repsPerSet && Number(value.repsPerSet) !== plannedRepsPerSet){
        return { matches:false, reason:"reps_per_set_mismatch" };
      }
      const plannedDuration = getPlannedDurationInfoForProgressItem(progressItem);
      if(plannedDuration && Number.isFinite(plannedDuration.amount) && plannedDuration.amount > 0 && value.duration){
        const actualUnit = normalizeRecordCandidateDurationUnit(value.durationUnit || plannedDuration.unit, plannedDuration.unit);
        const durationWithinRange = actualUnit === plannedDuration.unit
          && Number(value.duration) >= Number(plannedDuration.min || plannedDuration.amount)
          && Number(value.duration) <= Number(plannedDuration.max || plannedDuration.amount);
        const text = String(value.text || "").trim();
        const mentionsWholePlanItem = text && normalizeTrainingSearchText(text).includes(normalizeTrainingSearchText(progressItem.snapshotItemText || ""));
        if(!mentionsWholePlanItem && !durationWithinRange){
          return { matches:false, reason:"duration_mismatch" };
        }
      }
      return { matches:true, reason:"matched" };
    }

    function getRecordCandidatePlanDoseAgreement(candidate = {}, progressItem = {}, value = null){
      return getTrainingValuePlanDoseAgreement(value || buildRecordCandidateCurrentValue(candidate, progressItem), progressItem);
    }

    function hasRecordCandidateExplicitExtraIntent(candidate = {}){
      const raw = getRecordCandidateText(candidate);
      const intent = String(candidate.intent || "").toLowerCase();
      return isExtraTrainingCaptureText(raw) || /extra_training|explicit_extra|bonus|over_plan|beyond_plan/.test(intent);
    }

    function shouldRouteRecordCandidateThroughPlanProgress(candidate = {}, progressItem = null, value = null){
      if(!progressItem) return false;
      if(hasRecordCandidateCorrectionSignal(candidate) || hasRecordCandidateExplicitExtraIntent(candidate)) return false;
      if(!hasRecordCandidateCompletionSignal(candidate) && !hasRecordCandidateQuantity(candidate)) return false;
      return true;
    }

    function appendExtraTrainingEventForRecordCandidate(logs, log, dateKey, candidate, context = {}, progressItem = null, amountInfo = null, currentValue = null, extra = {}){
      const value = currentValue || buildRecordCandidateCurrentValue(candidate, progressItem || {});
      const info = amountInfo || buildRecordCandidateAmountInfo(candidate, progressItem || {});
      const displayName = candidate.exerciseRef?.displayName || progressItem?.snapshotDisplayName || candidate.rawText || "额外训练";
      const intent = {
        id:`candidate_${Date.now()}`,
        date:dateKey,
        originalText:candidate.rawText || context.userText || "",
        currentValue:{ ...value, exercise:value.exercise || displayName, text:value.text || candidate.rawText || context.userText || "" }
      };
      const event = createExtraTrainingEvent(intent, progressItem, info, intent.id);
      log.extraTrainingEvents = [...(Array.isArray(log.extraTrainingEvents) ? log.extraTrainingEvents : []), event];
      log.aiDailySummary = generateAiDailySummaryForLog(log);
      log.updatedAt = new Date().toLocaleString("zh-CN");
      log.updatedAtIso = new Date().toISOString();
      logs[dateKey] = log;
      persistDailyLogsAfterTrainingCapture(logs, { syncToCloud:true });
      refreshAiWeeklySummaryDraftForDate(dateKey);
      return { status:"extra_training", date:dateKey, eventId:event.id, ...(progressItem?.itemId ? { itemId:progressItem.itemId } : {}), ...extra };
    }

    function buildRecordCandidateCurrentValue(candidate = {}, progressItem = {}){
      const existing = candidate.currentValue && typeof candidate.currentValue === "object" && !Array.isArray(candidate.currentValue)
        ? { ...candidate.currentValue }
        : {};
      const text = String(existing.text || candidate.rawText || candidate.text || candidate.note || "").trim();
      const parsed = parseCaptureQuantity(text);
      const exerciseMatch = matchExerciseFromText(text);
      const exercise = String(
        existing.exercise ||
        candidate.exerciseRef?.displayName ||
        progressItem.snapshotDisplayName ||
        exerciseMatch?.canonical ||
        ""
      ).trim();
      const value = {
        ...parsed,
        ...existing,
        text: existing.text || text
      };
      if(exercise) value.exercise = exercise;
      ["sets","reps","repsPerSet","bestSetReps","duration"].forEach((field) => {
        if(candidate[field] != null && Number.isFinite(Number(candidate[field]))){
          value[field] = Number(candidate[field]);
        }
      });
      if(candidate.durationUnit || value.durationUnit){
        value.durationUnit = normalizeRecordCandidateDurationUnit(candidate.durationUnit || value.durationUnit, progressItem.unit === "秒" ? "秒" : "分钟");
      }
      const amount = Number(candidate.amount);
      if(Number.isFinite(amount) && amount > 0){
        const unit = normalizeRecordCandidateUnit(candidate.unit, progressItem.unit || "组");
        if(unit === "组") value.sets = value.sets || amount;
        else if(unit === "分钟" || unit === "秒"){
          value.duration = value.duration || amount;
          value.durationUnit = normalizeRecordCandidateDurationUnit(unit, unit);
        }else{
          value.reps = value.reps || amount;
        }
      }
      if(value.duration && !value.durationUnit){
        value.durationUnit = progressItem.unit === "秒" ? "秒" : "分钟";
      }
      return value;
    }

    function normalizeRecordCandidateForApp(candidate = {}){
      const next = { ...candidate };
      const correctionLike = hasRecordCandidateCorrectionSignal(next);
      if(next.candidateType === "plan_progress" && correctionLike){
        next.candidateType = "correction";
        next.intent = /correction|correct/.test(String(next.intent || "").toLowerCase()) ? next.intent : "absolute_progress_correction";
      }
      const finalDuration = getRecordCandidateFinalDurationCorrection(next);
      if(next.candidateType === "correction" && finalDuration){
        next.duration = finalDuration.duration;
        next.durationUnit = finalDuration.durationUnit;
        if(!hasRecordCandidateExplicitRepText(next)){
          if(normalizeRecordCandidateUnit(next.unit, "") === "次" && Number(next.amount) === finalDuration.duration){
            delete next.amount;
            delete next.unit;
          }
          delete next.reps;
          delete next.repsPerSet;
          delete next.bestSetReps;
          if(next.currentValue && typeof next.currentValue === "object" && !Array.isArray(next.currentValue)){
            next.currentValue = { ...next.currentValue };
            delete next.currentValue.reps;
            delete next.currentValue.repsPerSet;
            delete next.currentValue.bestSetReps;
          }
        }
      }
      if(!next.completedExplicit){
        next.completedExplicit = hasRecordCandidateCompletionSignal(next) && !/可以吗|要不要|能不能|应该|怎么|如何|\?|？/.test(getRecordCandidateText(next));
      }
      if(next.candidateType === "plan_progress" && isRecordCandidateFullCompletion(next)){
        next.intent = next.intent || "full_completion";
      }
      return next;
    }

    function getCorrectionAmountInfo(candidate = {}, progressItem = {}, value = null){
      const currentValue = value || buildRecordCandidateCurrentValue(candidate, progressItem);
      if(progressItem.unit === "组"){
        if(currentValue.sets) return { amount:Number(currentValue.sets), unit:"组" };
        if(isRecordCandidateFullCompletion(candidate)) return { amount:Number(progressItem.targetAmount || 1), unit:"组" };
        if(currentValue.duration) return { amount:0, unit:"组", durationOnly:true };
      }
      if((progressItem.unit === "分钟" || progressItem.unit === "秒") && currentValue.duration){
        return { amount:Number(currentValue.duration), unit:currentValue.durationUnit || progressItem.unit };
      }
      return buildRecordCandidateAmountInfo(candidate, progressItem);
    }

    function findCaptureRecordForCorrection(log = {}, candidate = {}, value = {}){
      const records = Array.isArray(log?.aiCaptureRecords) ? log.aiCaptureRecords : [];
      const correction = candidate.correction && typeof candidate.correction === "object" && !Array.isArray(candidate.correction)
        ? candidate.correction
        : {};
      const targetRecordRef = correction.targetRecordRef && typeof correction.targetRecordRef === "object" && !Array.isArray(correction.targetRecordRef)
        ? correction.targetRecordRef
        : {};
      const recordId = String(targetRecordRef.recordId || candidate.recordId || candidate.targetRecordId || "").trim();
      const originalEvidenceText = String(targetRecordRef.originalEvidenceText || "").trim();
      const subjectText = String(
        value.exercise ||
        candidate.exerciseRef?.displayName ||
        candidate.exerciseName ||
        targetRecordRef.subjectText ||
        targetRecordRef.exerciseName ||
        targetRecordRef.displayName ||
        ""
      ).trim();
      const normalizedSubject = normalizeTrainingSearchText(subjectText);
      for(let index = records.length - 1; index >= 0; index -= 1){
        const record = records[index];
        if(!record || record.revoked) continue;
        if(recordId && String(record.id || record.recordId || "") === recordId){
          return { records, index, record };
        }
        const recordText = String(record.originalText || record.currentValue?.text || "").trim();
        if(originalEvidenceText && (recordText === originalEvidenceText || recordText.includes(originalEvidenceText))){
          return { records, index, record };
        }
        const recordExercise = String(record.currentValue?.exercise || record.exerciseName || "").trim();
        const normalizedRecordExercise = normalizeTrainingSearchText(recordExercise);
        if(normalizedSubject && normalizedRecordExercise && (
          normalizedRecordExercise.includes(normalizedSubject) ||
          normalizedSubject.includes(normalizedRecordExercise)
        )){
          return { records, index, record };
        }
      }
      return null;
    }

    function updateCaptureRecordWithCorrection(existingRecord = {}, correctionRecord = {}, candidate = {}, context = {}){
      const existingValue = existingRecord.currentValue && typeof existingRecord.currentValue === "object" && !Array.isArray(existingRecord.currentValue)
        ? existingRecord.currentValue
        : {};
      const correctionValue = correctionRecord.currentValue && typeof correctionRecord.currentValue === "object" && !Array.isArray(correctionRecord.currentValue)
        ? correctionRecord.currentValue
        : {};
      const currentValue = {
        ...existingValue,
        ...correctionValue
      };
      if(!correctionValue.exercise && existingValue.exercise) currentValue.exercise = existingValue.exercise;
      if(!correctionValue.text && existingValue.text) currentValue.text = existingValue.text;
      const correctionText = String(candidate.rawText || candidate.evidenceText || context.userText || correctionValue.text || "").trim();
      const originalText = [existingRecord.originalText, correctionText].filter(Boolean).join("\n");
      return {
        ...existingRecord,
        currentValue,
        originalValue:existingRecord.originalValue || existingValue,
        originalText,
        confidence:correctionRecord.confidence || existingRecord.confidence || "medium",
        userModified:true,
        autoCompletedPlanChecks:Array.isArray(correctionRecord.autoCompletedPlanChecks) ? correctionRecord.autoCompletedPlanChecks : [],
        structuredWrite:correctionRecord.structuredWrite || existingRecord.structuredWrite || { status:"correction" },
        localUpdatedAt:new Date().toISOString(),
        correctionHistory:[
          ...(Array.isArray(existingRecord.correctionHistory) ? existingRecord.correctionHistory.slice(-9) : []),
          {
            candidateType:String(candidate.candidateType || "correction"),
            evidenceText:correctionText,
            previousValue:{ ...existingValue },
            updatedValue:{ ...currentValue },
            correctedAt:new Date().toISOString()
          }
        ]
      };
    }

    function processCorrectionCandidate(candidate, context = {}){
      const dateKey = resolveRecordCandidateDate(candidate, context);
      const logs = getDailyLogs();
      const log = buildDailyLogShell(dateKey, logs[dateKey] || {});
      if(candidate.needsConfirmation){
        return { status:"pending_confirmation", date:dateKey, prompt:candidate.reason || "这条修正需要确认具体动作。" };
      }

      const progressItem = findPlanProgressItemForRecordCandidate(log, candidate);
      const value = buildRecordCandidateCurrentValue(candidate, progressItem || {});
      if(!progressItem && !value.exercise){
        return { status:"ignored", reason:"no_matching_correction_target", date:dateKey };
      }

      const existingCapture = findCaptureRecordForCorrection(log, candidate, value);
      const recordId = existingCapture?.record?.id || makeTrainingCaptureRecordId();
      const record = {
        id:recordId,
        date:dateKey,
        capturedAt:new Date().toISOString(),
        sourceType:"record_protocol",
        trainingSessionId:"",
        capturedRoleId:getActiveCharacterCard()?.id || "",
        capturedRoleName:getActiveCharacterCard()?.name || "",
        candidateType:"correction",
        recordType:"training_fact",
        currentValue:value,
        originalValue:{ ...value },
        originalText:candidate.rawText || context.userText || value.text || "",
        confidence:candidate.confidence || "medium",
        userModified:true,
        revoked:false,
        autoCompletedPlanChecks:[],
        structuredWrite:{ status:"correction_note" },
        localUpdatedAt:new Date().toISOString(),
        cloudVersion:0,
        writeType:"correction"
      };

      let status = "correction";
      if(progressItem){
        const amountInfo = getCorrectionAmountInfo(candidate, progressItem, value);
        const previousAmount = Number(progressItem.completedAmount || 0);
        const target = Number(progressItem.targetAmount || 0) || Number(amountInfo.amount || 0) || 1;
        const absoluteAmount = Number(amountInfo.amount || 0);
        let completedAmount = previousAmount;
        let extraEventId = "";

        if(Number.isFinite(absoluteAmount) && absoluteAmount > 0 && !amountInfo.durationOnly){
          completedAmount = Math.min(target, absoluteAmount);
          progressItem.completedAmount = completedAmount;
          progressItem.status = completedAmount >= target ? "completed" : "active";
          progressItem.updatedAt = new Date().toISOString();

          const checks = getPlanChecks();
          const meta = getPlanCheckMeta();
          if(progressItem.planCheckKey){
            if(absoluteAmount >= target){
              checks[progressItem.planCheckKey] = true;
              meta[progressItem.planCheckKey] = {
                source:"record_protocol_correction",
                recordId,
                updatedAt:new Date().toISOString()
              };
              record.autoCompletedPlanChecks = [progressItem.planCheckKey];
            }else{
              delete checks[progressItem.planCheckKey];
              delete meta[progressItem.planCheckKey];
            }
            setPlanChecks(checks);
            setPlanCheckMeta(meta);
          }

          if(absoluteAmount > target && (amountInfo.unit || progressItem.unit) === progressItem.unit){
            const extraAmount = absoluteAmount - target;
            const event = createExtraTrainingEvent(
              {
                id:recordId,
                date:dateKey,
                originalText:record.originalText,
                currentValue:{ ...value, exercise:value.exercise || progressItem.snapshotDisplayName }
              },
              progressItem,
              { amount:extraAmount, unit:progressItem.unit },
              recordId
            );
            log.extraTrainingEvents = [...(Array.isArray(log.extraTrainingEvents) ? log.extraTrainingEvents : []), event];
            extraEventId = event.id;
          }
        }

        record.currentValue.exercise = record.currentValue.exercise || progressItem.snapshotDisplayName;
        record.structuredWrite = {
          status:"correction",
          itemId:progressItem.itemId,
          planCheckKey:progressItem.planCheckKey,
          previousAmount,
          completedAmount,
          targetAmount:target,
          amount:absoluteAmount || 0,
          unit:amountInfo.unit || progressItem.unit,
          durationOnly:!!amountInfo.durationOnly,
          extraEventId
        };
        setActiveTrainingReferenceFromProgressItem(progressItem, log);
      }

      if(existingCapture){
        const updatedRecord = updateCaptureRecordWithCorrection(existingCapture.record, record, candidate, context);
        existingCapture.records.splice(existingCapture.index, 1, updatedRecord);
        log.aiCaptureRecords = existingCapture.records;
        syncDailyLogCompletionFromPlan(log, dateKey);
        log.aiDailySummary = generateAiDailySummaryForLog(log);
        log.updatedAt = new Date().toLocaleString("zh-CN");
        log.updatedAtIso = new Date().toISOString();
        logs[dateKey] = log;
        persistDailyLogsAfterTrainingCapture(logs, { syncToCloud:true });
        refreshAiWeeklySummaryDraftForDate(dateKey);
        renderPlan();
        return { status, date:dateKey, recordId, record:updatedRecord };
      }

      log.aiCaptureRecords = [...(Array.isArray(log.aiCaptureRecords) ? log.aiCaptureRecords : []), record];
      syncDailyLogCompletionFromPlan(log, dateKey);
      log.aiDailySummary = generateAiDailySummaryForLog(log);
      log.updatedAt = new Date().toLocaleString("zh-CN");
      log.updatedAtIso = new Date().toISOString();
      logs[dateKey] = log;
      persistDailyLogsAfterTrainingCapture(logs, { syncToCloud:true });
      refreshAiWeeklySummaryDraftForDate(dateKey);
      renderPlan();
      return { status, date:dateKey, recordId, record };
    }

    function sanitizeRecordCandidate(candidate, protocol = getActiveRecordProtocol()){
      const validation = recordProtocol.validateCandidate(candidate, { protocol });
      if(!validation.ok) return null;
      const safe = normalizeRecordCandidateForApp(validation.candidate);
      if(isRecordCandidatePlanOverviewOnly(safe)) return null;
      return safe;
    }

    function parseCharacterRecordEnvelope(modelText, protocol = getActiveRecordProtocol()){
      return recordProtocol.parseModelResponse(modelText, { protocol });
    }

    function resolveRecordCandidateDate(candidate, context = {}){
      const raw = String(candidate?.targetDate || "today").trim();
      const now = context.now || new Date(Date.now());
      if(raw === "today" || raw === "今天" || !raw) return formatDateKey(now);
      if(raw === "yesterday" || raw === "昨天") return formatDateKey(addDays(now, -1));
      if(/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
      return resolveTrainingCaptureDate([candidate?.rawText, context.userText].filter(Boolean).join(" "), now);
    }

    function normalizeRecordCandidateUnit(unit, fallback = "组"){
      const raw = String(unit || "").trim().toLowerCase();
      if(["set","sets","组","组数","套","轮"].includes(raw)) return "组";
      if(["rep","reps","次","个","下"].includes(raw)) return "次";
      if(["minute","minutes","min","分钟"].includes(raw)) return "分钟";
      if(["second","seconds","sec","s","秒"].includes(raw)) return "秒";
      return fallback || "组";
    }

    function isActiveTrainingReferenceUsable(ref, log, targetDate){
      if(!ref || !log || ref.targetDate !== targetDate) return false;
      const item = (Array.isArray(log.planProgressItems) ? log.planProgressItems : [])
        .find((progress) => progress.itemId === ref.itemId && progress.exerciseKey === ref.exerciseKey);
      if(!item) return false;
      if(Number(ref.snapshotVersion || log.snapshotVersion || 1) !== Number(log.snapshotVersion || item.snapshotVersion || 1)) return false;
      return item;
    }

    function textMatchesPlanProgressItem(text, item){
      const raw = String(text || "").trim();
      if(!raw || !item) return false;
      const normalized = normalizeTrainingSearchText(raw);
      const fields = [
        item.snapshotDisplayName,
        item.snapshotItemText,
        ...(Array.isArray(item.snapshotAliases) ? item.snapshotAliases : [])
      ].map((value) => String(value || "").trim()).filter(Boolean);
      return fields.some((field) => {
        const normalizedField = normalizeTrainingSearchText(field);
        return field.includes(raw) || raw.includes(field) || normalizedField.includes(normalized) || normalized.includes(normalizedField);
      });
    }

    function getPlanProgressItemTextMatchScore(text, item){
      const raw = String(text || "").trim();
      if(!raw || !item) return 0;
      const normalized = normalizeTrainingSearchText(raw);
      const itemText = String(item.snapshotItemText || "").trim();
      const normalizedItemText = normalizeTrainingSearchText(itemText);
      if(normalizedItemText && normalized.includes(normalizedItemText)) return 1000 + normalizedItemText.length;
      let score = 0;
      const displayName = String(item.snapshotDisplayName || "").trim();
      const normalizedDisplayName = normalizeTrainingSearchText(displayName);
      if(normalizedDisplayName && normalized.includes(normalizedDisplayName)) score += 120 + normalizedDisplayName.length;
      (Array.isArray(item.snapshotAliases) ? item.snapshotAliases : []).forEach((alias) => {
        const normalizedAlias = normalizeTrainingSearchText(alias);
        if(normalizedAlias && normalized.includes(normalizedAlias)) score = Math.max(score, 90 + normalizedAlias.length);
      });
      if(!score) return 0;
      const parsed = parseCaptureQuantity(raw);
      const dose = getPlanProgressItemDose(item);
      if(dose.unit === "组" && parsed.sets && Number(parsed.sets) === Number(dose.targetAmount)) score += 50;
      if(dose.unit !== "组" && parsed.duration && Number(parsed.duration) === Number(dose.targetAmount)) score += 50;
      if(dose.unit !== "组" && parsed.reps && Number(parsed.reps) === Number(dose.targetAmount)) score += 50;
      if(dose.duration && parsed.duration){
        const actualUnit = normalizeRecordCandidateDurationUnit(parsed.durationUnit || dose.durationUnit, dose.durationUnit);
        const min = Number(dose.durationMin || dose.duration || 0);
        const max = Number(dose.durationMax || dose.duration || 0);
        if(actualUnit === dose.durationUnit && Number(parsed.duration) >= Math.min(min, max) && Number(parsed.duration) <= Math.max(min, max)){
          score += 35;
        }
      }
      if(dose.plannedRepsText && normalizeTrainingSearchText(dose.plannedRepsText) && normalized.includes(normalizeTrainingSearchText(dose.plannedRepsText))){
        score += 25;
      }
      return score;
    }

    function findBestPlanProgressItemForText(log, text, options = {}){
      const items = Array.isArray(log?.planProgressItems) ? log.planProgressItems : [];
      const minScore = Number(options.minScore || 100);
      const scored = items
        .map((item) => ({ item, score:getPlanProgressItemTextMatchScore(text, item) }))
        .filter((entry) => entry.score >= minScore)
        .sort((a, b) => b.score - a.score || String(b.item.snapshotItemText || "").length - String(a.item.snapshotItemText || "").length);
      if(!scored.length) return null;
      if(scored.length > 1 && scored[0].score === scored[1].score) return null;
      return scored[0].item;
    }

    function findPlanProgressItemForRecordCandidate(log, candidate){
      if(!log || !Array.isArray(log.planProgressItems)) return null;
      const ref = candidate.exerciseRef || {};
      const rawText = candidate.rawText || candidate.evidenceText || candidate.text || candidate.currentValue?.text || "";
      if(candidate.itemId){
        const byItemId = log.planProgressItems.find((item) => item.itemId === candidate.itemId);
        if(byItemId) return byItemId;
      }
      const textMatch = findBestPlanProgressItemForText(log, rawText);
      if(textMatch) return textMatch;
      if(ref.type === "activeTrainingReference"){
        return isActiveTrainingReferenceUsable(getActiveTrainingReference(), log, log.date) || null;
      }
      if(ref.type === "exerciseKey" && ref.exerciseKey){
        const keyMatches = log.planProgressItems.filter((item) => item.exerciseKey === ref.exerciseKey);
        if(keyMatches.length === 1) return keyMatches[0];
        const scoredKeyMatches = keyMatches
          .map((item) => ({ item, score:getPlanProgressItemTextMatchScore(rawText || ref.displayName || "", item) }))
          .filter((entry) => entry.score > 0)
          .sort((a, b) => b.score - a.score);
        if(scoredKeyMatches.length === 1 || (scoredKeyMatches.length > 1 && scoredKeyMatches[0].score > scoredKeyMatches[1].score)){
          return scoredKeyMatches[0].item;
        }
        return keyMatches[0] || null;
      }
      const displayName = ref.displayName || candidate.rawText || "";
      return log.planProgressItems.find((item) => textMatchesPlanProgressItem(displayName, item))
        || log.planProgressItems.find((item) => textMatchesPlanProgressItem(rawText, item))
        || null;
    }

    function buildRecordCandidateAmountInfo(candidate, progressItem = {}){
      const value = buildRecordCandidateCurrentValue(candidate, progressItem);
      if(progressItem.unit === "组"){
        if(value.sets) return { amount:Number(value.sets), unit:"组" };
        if(value.duration) return { amount:0, unit:"组", durationOnly:true };
      }
      if(value.duration && progressItem.unit !== "组"){
        return { amount:Number(value.duration), unit:value.durationUnit || progressItem.unit || "分钟" };
      }
      if(value.reps) return { amount:Number(value.reps), unit:"次" };
      const amount = Number(candidate.amount || 1);
      return {
        amount: Number.isFinite(amount) && amount > 0 ? amount : 1,
        unit: normalizeRecordCandidateUnit(candidate.unit, progressItem.unit || "组")
      };
    }

    function setActiveTrainingReferenceFromProgressItem(item, log){
      if(!item || !log) return null;
      return setActiveTrainingReference({
        exerciseKey:item.exerciseKey,
        displayName:item.snapshotDisplayName,
        itemId:item.itemId,
        targetDate:log.date,
        completedAmount:Number(item.completedAmount || 0),
        targetAmount:Number(item.targetAmount || 0),
        unit:item.unit || "项",
        snapshotVersion:log.snapshotVersion || 1
      });
    }

    function appendRecordProtocolNote(log, text){
      const note = String(text || "").trim();
      if(!note) return false;
      const existing = String(log.note || "").trim();
      log.note = existing ? `${existing}\n${note}` : note;
      return true;
    }

    function processPlanProgressCandidate(candidate, context = {}){
      const dateKey = resolveRecordCandidateDate(candidate, context);
      const logs = getDailyLogs();
      const log = buildDailyLogShell(dateKey, logs[dateKey] || {});
      if(candidate.needsConfirmation){
        return { status:"pending_confirmation", date:dateKey, prompt:candidate.reason || "你是指哪一个动作？" };
      }
      const progressItem = findPlanProgressItemForRecordCandidate(log, candidate);
      if(!progressItem){
        return { status:"ignored", reason:"no_matching_plan_item", date:dateKey };
      }
      const current = Number(progressItem.completedAmount || 0);
      const target = Number(progressItem.targetAmount || 0) || 1;
      const currentValue = buildRecordCandidateCurrentValue(candidate, progressItem);
      let amountInfo = buildRecordCandidateAmountInfo(candidate, progressItem);
      if(isRecordCandidateFullCompletion(candidate)){
        amountInfo = { amount:Math.max(0, target - current), unit:progressItem.unit, fullCompletion:true };
      }
      const fact = planReconciliationWriter.buildFact(currentValue, {
        amountInfo,
        completedExplicit:hasRecordCandidateCompletionSignal(candidate) || candidate.completedExplicit,
        explicitExtra:hasRecordCandidateExplicitExtraIntent(candidate),
        hasQuantity:hasRecordCandidateQuantity(candidate),
        evidenceText:candidate.rawText || context.userText || currentValue.text || "",
        rawText:candidate.rawText || context.userText || ""
      }, progressItem);
      fact.progressItem = progressItem;
      const decision = planReconciliationWriter.reconcile({
        fact,
        dateIso:dateKey,
        dailyLog:log,
        activeTrainingReference:getActiveTrainingReference()
      });
      if(decision.decision === "ask_planned_dose_confirmation" || decision.decision === "dose_revision_pending"){
        return planReconciliationWriter.makePendingResult(decision, fact, dateKey, { candidateId:candidate.candidateId || candidate.id || "" });
      }
      if(decision.decision === "actual_training_only"){
        return appendExtraTrainingEventForRecordCandidate(logs, log, dateKey, candidate, context, progressItem, amountInfo, currentValue, { reason:decision.reason });
      }
      if(!Number.isFinite(Number(amountInfo.amount)) || Number(amountInfo.amount) <= 0){
        return { status:"ignored", reason:amountInfo.durationOnly ? "duration_without_sets_for_set_based_item" : "invalid_amount", date:dateKey };
      }
      const structured = planReconciliationWriter.applyDecision(log, dateKey, decision, fact, candidate.recordId || candidate.candidateId || "", "record_protocol");
      syncDailyLogCompletionFromPlan(log, dateKey);
      const updatedItem = (Array.isArray(log.planProgressItems) ? log.planProgressItems : [])
        .find((item) => item.itemId === progressItem.itemId) || progressItem;
      setActiveTrainingReferenceFromProgressItem(updatedItem, log);
      log.aiDailySummary = generateAiDailySummaryForLog(log);
      log.updatedAt = new Date().toLocaleString("zh-CN");
      log.updatedAtIso = new Date().toISOString();
      logs[dateKey] = log;
      persistDailyLogsAfterTrainingCapture(logs, { syncToCloud:true });
      refreshAiWeeklySummaryDraftForDate(dateKey);
      renderPlan();
      return {
        status:"plan_progress",
        date:dateKey,
        itemId:updatedItem.itemId,
        completedAmount:Number(updatedItem.completedAmount || structured.completedAmount),
        targetAmount:Number(updatedItem.targetAmount || structured.targetAmount),
        extraEventId:structured.extraEventId || ""
      };
    }

    function processExtraTrainingCandidate(candidate, context = {}){
      const dateKey = resolveRecordCandidateDate(candidate, context);
      const logs = getDailyLogs();
      const log = buildDailyLogShell(dateKey, logs[dateKey] || {});
      const progressItem = findPlanProgressItemForRecordCandidate(log, candidate);
      const currentValue = buildRecordCandidateCurrentValue(candidate, progressItem || {});
      if(shouldRouteRecordCandidateThroughPlanProgress(candidate, progressItem, currentValue)){
        return processPlanProgressCandidate({
          ...candidate,
          candidateType:"plan_progress",
          intent:isRecordCandidateFullCompletion(candidate) ? (candidate.intent || "full_completion") : candidate.intent
        }, context);
      }
      const amountInfo = buildRecordCandidateAmountInfo(candidate, progressItem || {});
      return appendExtraTrainingEventForRecordCandidate(logs, log, dateKey, candidate, context, progressItem, amountInfo, currentValue);
    }

    function processFeedbackCandidate(candidate, context = {}){
      const dateKey = resolveRecordCandidateDate(candidate, context);
      const logs = getDailyLogs();
      const log = buildDailyLogShell(dateKey, logs[dateKey] || {});
      const text = String(candidate.text || candidate.rawText || context.userText || "").trim();
      if(!text) return { status:"ignored", reason:"empty_feedback", date:dateKey };
      const progressItem = findPlanProgressItemForRecordCandidate(log, candidate);
      const event = {
        id:`feedback_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        sourceMessageId:"",
        feedbackType: candidate.feedbackType || (/疼|痛|不舒服|膝盖|肩|腰/.test(text) ? "safety" : "technical"),
        exerciseKey:progressItem?.exerciseKey || "",
        snapshotDisplayName:progressItem?.snapshotDisplayName || candidate.exerciseRef?.displayName || "",
        text,
        countsTowardTraining:false,
        createdAt:new Date().toISOString()
      };
      log.feedbackEvents = [...(Array.isArray(log.feedbackEvents) ? log.feedbackEvents : []), event];
      log.aiDailySummary = generateAiDailySummaryForLog(log);
      log.updatedAt = new Date().toLocaleString("zh-CN");
      log.updatedAtIso = new Date().toISOString();
      logs[dateKey] = log;
      persistDailyLogsAfterTrainingCapture(logs, { syncToCloud:true });
      refreshAiWeeklySummaryDraftForDate(dateKey);
      return { status:"feedback", date:dateKey, eventId:event.id };
    }

    function processBodyStateCandidate(candidate, context = {}){
      const dateKey = resolveRecordCandidateDate(candidate, context);
      const logs = getDailyLogs();
      const log = buildDailyLogShell(dateKey, logs[dateKey] || {});
      const body = candidate.bodyState || {};
      if(body.weight) log.weight = String(body.weight);
      if(body.sleep) log.sleep = String(body.sleep);
      log.bodyState = {
        ...(log.bodyState || {}),
        weight: body.weight ? String(body.weight) : (log.bodyState?.weight || log.weight || ""),
        sleep: body.sleep ? String(body.sleep) : (log.bodyState?.sleep || log.sleep || ""),
        fatigueScore: body.fatigueScore ? String(body.fatigueScore) : (log.bodyState?.fatigueScore || "")
      };
      if(!body.weight && !body.sleep && !body.fatigueScore && candidate.rawText){
        appendRecordProtocolNote(log, candidate.rawText);
      }
      log.aiDailySummary = generateAiDailySummaryForLog(log);
      log.updatedAt = new Date().toLocaleString("zh-CN");
      log.updatedAtIso = new Date().toISOString();
      logs[dateKey] = log;
      persistDailyLogsAfterTrainingCapture(logs, { syncToCloud:true });
      refreshAiWeeklySummaryDraftForDate(dateKey);
      return { status:"body_state", date:dateKey };
    }

    function processNoteCandidate(candidate, context = {}){
      const dateKey = resolveRecordCandidateDate(candidate, context);
      const logs = getDailyLogs();
      const log = buildDailyLogShell(dateKey, logs[dateKey] || {});
      const text = candidate.note || candidate.text || candidate.rawText || context.userText || "";
      if(!appendRecordProtocolNote(log, text)) return { status:"ignored", reason:"empty_note", date:dateKey };
      log.aiDailySummary = generateAiDailySummaryForLog(log);
      log.updatedAt = new Date().toLocaleString("zh-CN");
      log.updatedAtIso = new Date().toISOString();
      logs[dateKey] = log;
      persistDailyLogsAfterTrainingCapture(logs, { syncToCloud:true });
      refreshAiWeeklySummaryDraftForDate(dateKey);
      return { status:"note", date:dateKey };
    }

    function processRecordCandidates(candidates, context = {}){
      const result = {
        writes: [],
        pending: [],
        ignored: [],
        assistantFollowUp: ""
      };
      const protocol = getActiveRecordProtocol();
      const safeCandidates = (Array.isArray(candidates) ? candidates : [])
        .map((candidate) => sanitizeRecordCandidate(candidate, protocol))
        .filter(Boolean);
      safeCandidates.forEach((candidate) => {
        let processed;
        if(candidate.candidateType === "consultation_request"){
          processed = { status:"consultation_request", date:resolveRecordCandidateDate(candidate, context) };
        }else if(candidate.needsConfirmation){
          processed = { status:"pending_confirmation", date:resolveRecordCandidateDate(candidate, context), prompt:candidate.reason || "你是指哪一个动作？" };
        }else if(candidate.candidateType === "plan_progress"){
          processed = processPlanProgressCandidate(candidate, context);
        }else if(candidate.candidateType === "correction"){
          processed = processCorrectionCandidate(candidate, context);
        }else if(candidate.candidateType === "extra_training"){
          processed = processExtraTrainingCandidate(candidate, context);
        }else if(candidate.candidateType === "feedback"){
          processed = processFeedbackCandidate(candidate, context);
        }else if(candidate.candidateType === "body_state"){
          processed = processBodyStateCandidate(candidate, context);
        }else if(candidate.candidateType === "note"){
          processed = processNoteCandidate(candidate, context);
        }else{
          processed = { status:"ignored", reason:"reserved_candidate_type", candidateType:candidate.candidateType };
        }

        if(processed.status === "pending_confirmation"){
          result.pending.push({ candidate, ...processed });
          if(!result.assistantFollowUp) result.assistantFollowUp = processed.prompt || "你是指哪一个动作？";
        }else if(["plan_progress","extra_training","feedback","body_state","note","correction"].includes(processed.status)){
          result.writes.push({ candidate, ...processed });
        }else{
          result.ignored.push({ candidate, ...processed });
        }
      });
      return result;
    }

    function persistDailyLogsAfterTrainingCapture(logs, options = {}){
      setDailyLogs(logs, { syncToCloud: options.syncToCloud });
      renderCalendar();
      renderCalendarDetail();
      updateSummary();
    }

    function formatTrainingCaptureCardMessage(record){
      return `已记录到 ${record.date}：${summarizeTrainingCaptureRecord(record)}`;
    }

    function normalizeTrainingRecordIntent(intent, options = {}){
      if(!intent || intent.action !== "write") return { ok:false, reason:"no_write_intent" };
      const dateKey = intent.date || formatDateKey(new Date());
      const recordType = intent.recordType || "training_fact";
      const currentValue = mergeCaptureValues({}, intent.currentValue || {});
      if(recordType === "training_fact" && !currentValue.exercise && !currentValue.duration && !currentValue.reps && !currentValue.sets && !currentValue.bestSetReps){
        return { ok:false, reason:"low_confidence", prompt:"缺少可确认的动作或数量，不自动写入。" };
      }
      if(recordType === "technical_feedback" && !currentValue.exercise && !currentValue.text){
        return { ok:false, reason:"missing_feedback_target", prompt:"缺少反馈对象，不自动写入。" };
      }
      if(recordType === "safety_feedback") currentValue.safetyFlag = true;
      const writeType = recordType === "safety_feedback"
        ? "abnormal_note"
        : (recordType === "training_fact" && (intent.completedExplicit || hasTrainingCaptureQuantity(currentValue)) ? "completion_with_note" : "note_only");
      return {
        ok:true,
        intent:{
          ...intent,
          date:dateKey,
          recordType,
          currentValue,
          originalValue:intent.originalValue || currentValue,
          writeType,
          allowAutoComplete: writeType === "completion_with_note" && recordType === "training_fact"
        }
      };
    }

    function shouldBlockTrainingWithoutExistingSnapshot(intent, logs, options = {}){
      if(intent.recordType !== "training_fact") return false;
      if(logs[intent.date]) return false;
      if(intent.sourceType === "training_session" || intent.trainingSessionId) return false;
      if(!hasExplicitTrainingCaptureDate(intent.originalText || intent.currentValue?.text || "")) return false;
      const target = parseDateKey(intent.date);
      const today = parseDateKey(formatDateKey(options.now || new Date(Date.now())));
      if(!target || !today) return false;
      return target.getTime() < today.getTime();
    }

    function updateTrainingSessionAggregateCard(record){
      if(!record || record.sourceType !== "training_session") return false;
      const session = getTrainingSession();
      const cards = getTrainingCaptureCards();
      const existingIndex = cards.findIndex((card) => card.trainingSessionAggregate && card.trainingSessionId === (record.trainingSessionId || session?.id || ""));
      const sessionRecords = Object.values(getDailyLogs()).flatMap((log) => Array.isArray(log.aiCaptureRecords) ? log.aiCaptureRecords : [])
        .filter((item) => !item.revoked && item.sourceType === "training_session" && (item.trainingSessionId || "") === (record.trainingSessionId || session?.id || ""));
      const ids = sessionRecords.map((item) => item.id).filter(Boolean);
      const latestSummary = sessionRecords.slice(-4).map((item) => summarizeTrainingCaptureRecord(item)).join("；");
      const card = {
        id: existingIndex >= 0 ? cards[existingIndex].id : `capture_card_session_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        createdAt: existingIndex >= 0 ? cards[existingIndex].createdAt : new Date().toISOString(),
        kind:"success",
        title:"本次训练记录",
        message:`本次训练已记录 ${sessionRecords.length || 1} 项${latestSummary ? `：${latestSummary}` : "。"}`,
        trainingSessionAggregate:true,
        trainingSessionId: record.trainingSessionId || session?.id || "",
        trainingSessionActions:true,
        recordIds:ids,
        canUndo:false,
        canModify:false
      };
      const nextCard = prepareTrainingCaptureCardForInsert(card);
      if(existingIndex >= 0){
        cards[existingIndex] = nextCard;
        setTrainingCaptureCards(cards);
      }else{
        setTrainingCaptureCards([nextCard, ...cards].slice(0, 5));
      }
      return true;
    }

    function writeTrainingCaptureIntent(intent, options = {}){
      if(window.TrainingEnhancements){
        const duplicateDetail = window.TrainingEnhancements.guardIntent(intent);
        if(duplicateDetail) return duplicateDetail;
      }
      const normalized = normalizeTrainingRecordIntent(intent, options);
      if(!normalized.ok){
        if(options.createCard !== false && normalized.prompt){
          pushTrainingCaptureCard({ kind:"warn", title:"需要确认", message:normalized.prompt, canUndo:false, canModify:false });
        }
        return { status:"ignored", reason:normalized.reason || "invalid_intent" };
      }
      intent = normalized.intent;
      const logs = getDailyLogs();
      const dateKey = intent.date || formatDateKey(new Date());
      if(shouldBlockTrainingWithoutExistingSnapshot(intent, logs, options)){
        const note = `未写入结构化训练：${intent.originalText || intent.currentValue?.text || ""}`;
        logs[dateKey] = buildDailyLogShell(dateKey, {
          ...(logs[dateKey] || {}),
          dayType:"note_only",
          note:[logs[dateKey]?.note, note].filter(Boolean).join("\n")
        });
        logs[dateKey].aiDailySummary = generateAiDailySummaryForLog(logs[dateKey]);
        persistDailyLogsAfterTrainingCapture(logs, { syncToCloud:true });
        if(options.createCard !== false){
          pushTrainingCaptureCard({
            kind:"warn",
            title:"暂不记录结构化训练",
            message:"目标日期没有训练日快照，这条只留下备注，不进入训练统计。",
            canUndo:false,
            canModify:false
          });
        }
        return { status:"not_recorded", reason:"missing_training_snapshot", date:dateKey };
      }
      const log = buildDailyLogShell(dateKey, logs[dateKey] || {});
      const duplicate = findDuplicateCaptureRecord(log, intent);
      if(duplicate){
        pushTrainingCaptureCard({
          kind:"warn",
          title:"记录未重复新增",
          message:`这条和刚才的 ${summarizeTrainingCaptureRecord(duplicate)} 很像，已保留原记录。`,
          recordId:duplicate.id
        });
        return { status:"duplicate", recordId:duplicate.id, record:duplicate };
      }

      const card = getActiveCharacterCard();
      const record = {
        id: options.recordId || makeTrainingCaptureRecordId(),
        date: dateKey,
        capturedAt:new Date().toISOString(),
        sourceType:intent.sourceType || "character_chat",
        trainingSessionId:intent.trainingSessionId || "",
        capturedRoleId: card?.id || "",
        capturedRoleName: card?.name || "",
        recordType:intent.recordType || "training_fact",
        currentValue:intent.currentValue || {},
        originalValue:intent.originalValue || intent.currentValue || {},
        originalText:intent.originalText || intent.currentValue?.text || "",
        confidence:intent.confidence || "medium",
        userModified:false,
        revoked:false,
        autoCompletedPlanChecks:[],
        localUpdatedAt:new Date().toISOString(),
        cloudVersion:0,
        mergedFromPending:!!intent.mergedFromPending,
        writeType:intent.writeType || "note_only"
      };
      record.autoCompletedPlanChecks = [];
      record.structuredWrite = applyStructuredDailyLogWrite(log, intent, record.id);
      if(record.structuredWrite?.status === "pending_confirmation"){
        buildPlanReconciliationPending(record.structuredWrite.decision, record.structuredWrite.fact, dateKey, { recordId:record.id });
        logs[dateKey] = log;
        persistDailyLogsAfterTrainingCapture(logs, { syncToCloud:true });
        if(options.createCard !== false){
          pushTrainingCaptureCard({
            kind:"warn",
            title:"需要确认",
            message:record.structuredWrite.prompt || "这条训练和当天计划剂量不一致，先确认后再写入。",
            canUndo:false,
            canModify:false
          });
        }
        return { status:"pending_confirmation", date:dateKey, reason:record.structuredWrite.reason, prompt:record.structuredWrite.prompt };
      }
      if(intent.allowAutoComplete !== false && record.structuredWrite?.status === "plan_progress" && record.structuredWrite.planCheckKey && getPlanChecks()[record.structuredWrite.planCheckKey]){
        record.autoCompletedPlanChecks = [record.structuredWrite.planCheckKey];
      }
      log.aiCaptureRecords = [...(Array.isArray(log.aiCaptureRecords) ? log.aiCaptureRecords : []), record];
      if(record.autoCompletedPlanChecks.length) renderPlan();
      syncDailyLogCompletionFromPlan(log, dateKey);
      log.aiDailySummary = generateAiDailySummaryForLog(log);
      log.updatedAt = new Date().toLocaleString("zh-CN");
      log.updatedAtIso = new Date().toISOString();
      logs[dateKey] = log;
      persistDailyLogsAfterTrainingCapture(logs, { syncToCloud:true });
      refreshAiWeeklySummaryDraftForDate(dateKey);
      rememberTrainingCaptureRecord(record);
      clearPendingTrainingCaptureContext();
      if(options.createCard !== false){
        if(record.sourceType === "training_session" && options.aggregateSessionCard !== false){
          updateTrainingSessionAggregateCard(record);
        }else{
          pushTrainingCaptureCard({
            kind: record.recordType === "safety_feedback" ? "warn" : "success",
            title: record.recordType === "safety_feedback" ? "已记录安全反馈" : (record.mergedFromPending ? "已合并记录" : "已记录"),
            message:formatTrainingCaptureCardMessage(record),
            recordId:record.id
          });
        }
      }
      return { status:"recorded", recordId:record.id, record, date:dateKey };
    }

    function findTrainingCaptureRecord(recordId){
      const logs = getDailyLogs();
      for(const [dateKey, log] of Object.entries(logs)){
        const records = Array.isArray(log?.aiCaptureRecords) ? log.aiCaptureRecords : [];
        const index = records.findIndex((record) => record.id === recordId);
        if(index >= 0) return { logs, dateKey, log, records, index, record:records[index] };
      }
      return null;
    }

    function rollbackStructuredWriteForRecord(log, record){
      const structured = record?.structuredWrite || {};
      if(!structured.status) return false;
      let changed = false;
      if(structured.status === "plan_progress" && structured.itemId){
        const item = (Array.isArray(log.planProgressItems) ? log.planProgressItems : []).find((progress) => progress.itemId === structured.itemId);
        if(item){
          const previousAmount = Number.isFinite(Number(structured.previousAmount))
            ? Number(structured.previousAmount)
            : Math.max(0, Number(item.completedAmount || 0) - Number(structured.amount || record.currentValue?.sets || 1));
          item.completedAmount = Math.max(0, previousAmount);
          item.status = item.completedAmount >= Number(item.targetAmount || 0) && Number(item.targetAmount || 0) > 0 ? "completed" : "active";
          item.updatedAt = new Date().toISOString();
          const checks = getPlanChecks();
          const meta = getPlanCheckMeta();
          if(item.planCheckKey && item.status !== "completed"){
            delete checks[item.planCheckKey];
            delete meta[item.planCheckKey];
            setPlanChecks(checks);
            setPlanCheckMeta(meta);
          }
          changed = true;
        }
      }
      if(structured.status === "correction" && structured.itemId){
        const item = (Array.isArray(log.planProgressItems) ? log.planProgressItems : []).find((progress) => progress.itemId === structured.itemId);
        if(item){
          item.completedAmount = Number(structured.previousAmount || 0);
          item.status = item.completedAmount >= Number(item.targetAmount || 0) && Number(item.targetAmount || 0) > 0 ? "completed" : "active";
          item.updatedAt = new Date().toISOString();
          const checks = getPlanChecks();
          const meta = getPlanCheckMeta();
          if(item.planCheckKey && item.status !== "completed"){
            delete checks[item.planCheckKey];
            delete meta[item.planCheckKey];
          }
          setPlanChecks(checks);
          setPlanCheckMeta(meta);
          changed = true;
        }
        if(structured.extraEventId){
          (Array.isArray(log.extraTrainingEvents) ? log.extraTrainingEvents : []).forEach((event) => {
            if(event.id === structured.extraEventId){
              event.revoked = true;
              event.revokedAt = new Date().toISOString();
              changed = true;
            }
          });
        }
      }
      if(structured.status === "extra_training"){
        const events = Array.isArray(log.extraTrainingEvents) ? log.extraTrainingEvents : [];
        events.forEach((event) => {
          if(event.id === structured.eventId || event.sourceMessageId === record.id){
            event.revoked = true;
            event.revokedAt = new Date().toISOString();
            changed = true;
          }
        });
      }
      if(structured.status === "safety" || structured.status === "technical"){
        (Array.isArray(log.feedbackEvents) ? log.feedbackEvents : []).forEach((event) => {
          if(event.sourceMessageId === record.id){
            event.revoked = true;
            event.revokedAt = new Date().toISOString();
            changed = true;
          }
        });
      }
      return changed;
    }

    function undoTrainingCaptureRecord(recordId){
      const found = findTrainingCaptureRecord(recordId);
      if(!found) return { status:"not_found" };
      const { logs, dateKey, log, records, index, record } = found;
      rollbackStructuredWriteForRecord(log, record);
      records[index] = {
        ...record,
        revoked:true,
        localUpdatedAt:new Date().toISOString()
      };
      const checks = getPlanChecks();
      const meta = getPlanCheckMeta();
      (record.autoCompletedPlanChecks || []).forEach((key) => {
        if(meta[key]?.source === "training_capture" && meta[key]?.recordId === record.id){
          delete checks[key];
          delete meta[key];
        }
      });
      setPlanChecks(checks);
      setPlanCheckMeta(meta);
      log.aiCaptureRecords = records;
      syncDailyLogCompletionFromPlan(log, dateKey);
      log.aiDailySummary = generateAiDailySummaryForLog(log);
      log.updatedAt = new Date().toLocaleString("zh-CN");
      log.updatedAtIso = new Date().toISOString();
      logs[dateKey] = log;
      persistDailyLogsAfterTrainingCapture(logs, { syncToCloud:true });
      refreshAiWeeklySummaryDraftForDate(dateKey);
      pushTrainingCaptureCard({
        kind:"warn",
        title:"已撤回",
        message:`已撤回 ${dateKey} 的自动捕捉记录。`,
        recordId:record.id,
        canUndo:false
      });
      renderTrainingCaptureCards();
      return { status:"undone", recordId:record.id };
    }

    function modifyTrainingCaptureRecord(recordId, patch = {}){
      const found = findTrainingCaptureRecord(recordId);
      if(!found) return { status:"not_found" };
      const { logs, dateKey, log, records, index, record } = found;
      const nextRecord = {
        ...record,
        currentValue:{ ...(record.currentValue || {}), ...(patch.currentValue || {}) },
        userModified:true,
        localUpdatedAt:new Date().toISOString()
      };
      records[index] = nextRecord;
      log.aiCaptureRecords = records;
      log.aiDailySummary = generateAiDailySummaryForLog(log);
      log.updatedAt = new Date().toLocaleString("zh-CN");
      log.updatedAtIso = new Date().toISOString();
      logs[dateKey] = log;
      persistDailyLogsAfterTrainingCapture(logs, { syncToCloud:true });
      refreshAiWeeklySummaryDraftForDate(dateKey);
      pushTrainingCaptureCard({
        title:"已修改",
        message:formatTrainingCaptureCardMessage(nextRecord),
        recordId:nextRecord.id
      });
      return { status:"modified", recordId:nextRecord.id, record:nextRecord };
    }

    function modifyLatestTrainingCaptureRecord(recordId, text){
      const intent = extractLocalTrainingCaptureIntent(text, { skipPendingMerge:true });
      const patch = intent?.action === "write" ? { currentValue:intent.currentValue } : { currentValue:{ text:String(text || "") } };
      clearPendingTrainingCaptureContext();
      return modifyTrainingCaptureRecord(recordId, patch);
    }

    function findLatestRelatedTrainingCaptureRecord(){
      const records = Object.values(getDailyLogs()).flatMap((log) => Array.isArray(log.aiCaptureRecords) ? log.aiCaptureRecords : []);
      return records
        .filter((record) => !record.revoked)
        .sort((a, b) => Date.parse(b.capturedAt || "") - Date.parse(a.capturedAt || ""))[0] || null;
    }

    function hasExplicitTrainingCaptureCorrectionSignal(text = ""){
      const raw = String(text || "");
      if(/不是|不对|改成|改为|改到|修改|修正|更正|记错|说错/.test(raw)) return true;
      return /(?:刚才那条|刚才这个|该记录|这条记录|这个记录|上条记录|上一条记录).{0,10}(?:改|修|更|到|成|为)/.test(raw);
    }

    function buildTrainingCaptureCorrectionPatch(text = ""){
      const raw = String(text || "");
      const numberToken = "(\\d+(?:\\.\\d+)?|[一二两三四五六七八九十]+)";
      const readNumber = (value) => {
        try{
          const parsed = parseChineseTrainingNumber(value);
          return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
        }catch(_err){
          return null;
        }
      };
      const durationMatch = raw.match(new RegExp(`${numberToken}\\s*(秒|s|sec|seconds?|分钟|min|minutes?)`, "i"));
      if(durationMatch){
        const duration = readNumber(durationMatch[1]);
        if(duration){
          return {
            currentValue:{
              duration,
              durationUnit:/分钟|min|minute/i.test(durationMatch[2]) ? "分钟" : "秒"
            }
          };
        }
      }
      const repsMatch = raw.match(new RegExp(`${numberToken}\\s*(?:个|次|下|reps?)`, "i"))
        || raw.match(new RegExp(`(?:改成|改为|改到|修改为|修正为|更正为|不是|不对|是|到)\\s*${numberToken}`, "i"));
      if(repsMatch){
        const reps = readNumber(repsMatch[1]);
        if(reps) return { currentValue:{ reps } };
      }
      return null;
    }

    function handleTrainingCaptureCorrection(text){
      const raw = String(text || "");
      const latest = findLatestRelatedTrainingCaptureRecord();
      if(!latest) return null;
      if(/另外|还有|再加|顺便/.test(raw)) return null;
      if(!hasExplicitTrainingCaptureCorrectionSignal(raw)) return null;
      const patch = buildTrainingCaptureCorrectionPatch(raw) || { currentValue:{ text:raw } };
      return modifyTrainingCaptureRecord(latest.id, patch);
    }

    function processLocalTrainingCaptureIntent(intent, options = {}){
      if(intent.action === "follow_up"){
        pushTrainingCaptureCard({
          kind:"warn",
          title:intent.reason === "missing_training_quantity" || intent.reason === "pending_missing_quantity" ? "等待补充" : "需要确认",
          message:intent.prompt || "这条训练信息还不够明确，我先不写入。",
          canUndo:false,
          canModify:false
        });
        return { status:"follow_up", reason:intent.reason, prompt:intent.prompt };
      }
      if(intent.action !== "write") return { status:"ignored", reason:intent.reason || "no_write_intent" };
      const matchedPlanItem = findPlanItemMatchForCapture(intent);
      if(isTrainingSessionPlanItemCompletion(intent, matchedPlanItem)){
        return checkTrainingSessionPlanItem(intent, matchedPlanItem, options);
      }
      return writeTrainingCaptureIntent(intent, options);
    }

    function handleCharacterTrainingCapture(text, options = {}){
      const settings = getAiSettings();
      const classified = classifyCharacterTrainingIntent(text, options);
      if(classified.action === "none") return { status:"ignored", reason:classified.reason };
      if(classified.action === "no_record"){
        clearPendingTrainingCaptureContext();
        const latest = findLatestRelatedTrainingCaptureRecord();
        if(latest) return undoTrainingCaptureRecord(latest.id);
        return { status:"declined", reason:"user_declined_recording" };
      }
      if(!settings.trainingIntentTrigger){
        if(classified.action === "safety"){
          return { status:"safety_minimum", reason:"trainingIntentTrigger" };
        }
        return { status:"disabled", reason:"trainingIntentTrigger" };
      }
      if(!settings.autoTrainingCapture){
        return { status:"disabled", reason:"autoTrainingCapture" };
      }
      const corrected = handleTrainingCaptureCorrection(text);
      if(corrected) return corrected;
      const intents = extractLocalTrainingCaptureIntents(text, options);
      if(intents.length > 1){
        const results = intents.map((intent) => processLocalTrainingCaptureIntent(intent, options));
        const handled = results.filter((result) => ["plan_progress","extra_training","checked","recorded","modified","undone","pending_confirmation"].includes(String(result.status || "")));
        const followUp = results.find((result) => result.status === "follow_up");
        if(handled.length){
          return {
            status:"recorded",
            results,
            records:results.map((result) => result.record).filter(Boolean),
            pending:results.filter((result) => result.status === "pending_confirmation")
          };
        }
        return followUp || results[0] || { status:"ignored", reason:"no_write_intent" };
      }
      return processLocalTrainingCaptureIntent(intents[0] || extractLocalTrainingCaptureIntent(text, options), options);
    }


    function setTrainingSession(session){
      if(session){
        domainPersistence.setJson(TRAINING_SESSION_KEY, session);
      }else{
        domainPersistence.remove(TRAINING_SESSION_KEY);
      }
      queueAutoSync("训练会话状态更新");
      renderTrainingCaptureCards();
      return session;
    }


    function continueTrainingSession(){
      const session = getTrainingSession();
      if(!isOpenTrainingSession(session)) return { status:"not_found" };
      activePlanDay = Number.isInteger(Number(session.dayIndex)) ? Number(session.dayIndex) : activePlanDay;
      localStorage.setItem(ACTIVE_PLAN_DAY_KEY, String(activePlanDay));
      openAiCoachPanel(false, { focusChat:true });
      renderPlan();
      return { status:"continued", session };
    }

    function startTrainingSession(dayIndex = activePlanDay){
      const existing = getTrainingSession();
      if(isOpenTrainingSession(existing)){
        pushTrainingCaptureCard({
          kind:"warn",
          title:"训练会话未结束",
          message:`你还有一个 ${existing.dayName || "训练日"} 会话草稿。可继续、结束保存或放弃。`,
          trainingSessionActions:true,
          canUndo:false,
          canModify:false
        });
        openAiCoachPanel(false, { focusChat:true });
        return existing;
      }
      const day = getPlanDays()[dayIndex];
      if(!day) return null;
      const card = getActiveCharacterCard();
      const session = {
        id:`session_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        status:"active",
        dayIndex,
        dayName:day.day || `第${dayIndex + 1}天`,
        date:getDateForPlanDayInCurrentWeek(day.day, dayIndex),
        focus:day.focus || "",
        items:normalizePlanItemsList(day.items || []),
        characterCardId:card?.id || "",
        characterCardName:card?.name || "",
        events:[],
        startedAt:new Date().toISOString(),
        updatedAt:new Date().toISOString()
      };
      setTrainingSession(session);
      pushTrainingCaptureCard({
        title:"训练会话已开始",
        message:`${session.dayName} · ${session.characterCardName ? `陪练角色：${session.characterCardName}` : "未绑定角色"}。退出页面后会保留草稿。`,
        trainingSessionActions:true,
        canUndo:false,
        canModify:false
      });
      renderPlan();
      openAiCoachPanel(false, { focusChat:true });
      return session;
    }

    function finishTrainingSession(options = {}){
      const session = getTrainingSession();
      if(!isOpenTrainingSession(session)) return { status:"not_found" };
      const save = options.save !== false;
      const finished = {
        ...session,
        status: save ? "finished" : "discarded",
        endedAt:new Date().toISOString(),
        updatedAt:new Date().toISOString()
      };
      if(save){
        const summaryIntent = {
          action:"write",
          date:session.date || formatDateKey(new Date()),
          sourceType:"training_session",
          trainingSessionId:session.id || "",
          recordType:"training_fact",
          currentValue:{
            text:`训练会话结束：${session.dayName || ""}`,
            exercise:session.focus || "训练会话",
            status:"session_finished",
            completedItems:(getPlanDays()[session.dayIndex]?.items || []).filter((_, itemIndex) => getPlanChecks()[`d${session.dayIndex}_i${itemIndex}`])
          },
          originalValue:{ text:`训练会话结束：${session.dayName || ""}` },
          originalText:`训练会话结束：${session.dayName || ""}`,
          completedExplicit:false,
          confidence:"medium"
        };
        writeTrainingCaptureIntent(summaryIntent, { createCard:false });
      }
      setTrainingSession(null);
      pushTrainingCaptureCard({
        kind: save ? "success" : "warn",
        title: save ? "训练会话已保存" : "训练会话已放弃",
        message: save ? "本次训练会话已沉淀到当天自动捕捉记录。" : "会话草稿已放弃，不写入训练事实。",
        canUndo:false,
        canModify:false
      });
      renderPlan();
      return { status:finished.status, session:finished };
    }

    function maybePromptTrainingSessionClose(dayIndex){
      const session = getTrainingSession();
      if(!session || session.status !== "active" || Number(session.dayIndex) !== Number(dayIndex)) return false;
      const day = getPlanDays()[dayIndex];
      if(!day) return false;
      const checks = getPlanChecks();
      const done = normalizePlanItemsList(day.items || []).every((_, itemIndex) => checks[`d${dayIndex}_i${itemIndex}`]);
      if(!done) return false;
      session.status = "closing";
      session.updatedAt = new Date().toISOString();
      setTrainingSession(session);
      pushTrainingCaptureCard({
        title:"今日项目已完成",
        message:"训练会话进入收尾确认。你可以补充感受，也可以稍后结束并保存。",
        trainingSessionActions:true,
        canUndo:false,
        canModify:false
      });
      return true;
    }

    function renderCharacterCards(){
      const listEl = $("characterCardList");
      const statusEl = $("characterCardStatus");
      if(!listEl && !statusEl) return;
      const cards = getCharacterCards();
      const activeId = getActiveCharacterCardId();
      const active = cards.find((card) => card.id === activeId) || null;
      if(statusEl){
        statusEl.textContent = active ? `当前角色：${active.name} · 已联动 AI 教练` : "当前角色：未选择";
      }
      updateAiPetAvatar();
      updateAiSettingsUi();
      if(!listEl) return;
      if(!cards.length){
        listEl.innerHTML = `<div class="softbox">还没有角色卡。先导入 SillyTavern / TavernAI 的 .json 角色卡。</div>`;
        renderCharacterChat();
        return;
      }
      listEl.innerHTML = cards.map((card) => {
        const isActive = card.id === activeId;
        const avatar = isRenderableAvatar(card.avatar)
          ? `<img src="${escapeHtml(card.avatar)}" alt="">`
          : escapeHtml((card.name || "?").slice(0, 1));
        const summary = card.description || card.personality || card.scenario || card.first_mes || "未填写描述";
        return `
          <div class="character-card-item">
            <div class="character-card-avatar" aria-hidden="true">${avatar}</div>
            <div>
              <div class="character-card-title">
                <span>${escapeHtml(card.name)}</span>
                ${isActive ? `<span class="character-card-badge">使用中</span>` : ""}
              </div>
              <div class="character-card-summary">${escapeHtml(summary.slice(0, 120))}${summary.length > 120 ? "..." : ""}</div>
              <div class="character-card-actions">
                <button class="${isActive ? "btn" : "btn-outline"}" type="button" data-character-select="${escapeHtml(card.id)}">${isActive ? "已选择" : "选择"}</button>
                <button class="btn-danger" type="button" data-character-delete="${escapeHtml(card.id)}">删除</button>
              </div>
            </div>
          </div>
        `;
      }).join("");
      listEl.querySelectorAll("[data-character-select]").forEach((btn) => {
        btn.onclick = () => setActiveCharacterCardId(btn.getAttribute("data-character-select") || "");
      });
      listEl.querySelectorAll("[data-character-delete]").forEach((btn) => {
        btn.onclick = () => deleteCharacterCard(btn.getAttribute("data-character-delete") || "");
      });
      renderCharacterChat();
    }

    function buildCharacterChatMessageHtml(item){
      const roleClass = item.role === "user" ? "user" : "assistant";
      return `<div class="character-chat-msg ${roleClass}">${escapeHtml(item.content || "")}</div>`;
    }

    function buildCharacterChatLogHtml(active, history = []){
      if(!active){
        return `<div class="character-chat-empty-message">选择一个角色卡后开始聊天。</div>`;
      }
      if(!history.length){
        const first = active.first_mes || `你好，我是${active.name}。`;
        return `<div class="character-chat-msg assistant">${escapeHtml(first)}</div>`;
      }
      return history.map((item) => buildCharacterChatMessageHtml(item)).join("");
    }

    function renderCharacterChat(){
      const log = $("characterChatLog");
      if(!log) return;
      const active = getActiveCharacterCard();
      const history = getCharacterChatHistory();
      log.classList.toggle("character-chat-empty", !active);
      log.innerHTML = buildCharacterChatLogHtml(active, history);
      if(!active) return;
      log.classList.remove("character-chat-empty");
      scrollCharacterChatToLatest();
    }

    function deleteCharacterCard(id){
      const cards = getCharacterCards();
      const card = cards.find((item) => item.id === id);
      if(!card) return;
      if(!confirm(`删除角色卡「${card.name}」吗？`)) return;
      setCharacterCards(cards.filter((item) => item.id !== id));
    }

    function importCharacterCard(file){
      if(!file) return;
      if(!/\.json$/i.test(file.name || "")){
        alert("目前只支持 .json 角色卡；.png 角色卡解析留待后续实现。");
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        try{
          const raw = JSON.parse(event.target.result);
          const card = normalizeCharacterCard(raw, file.name);
          const cards = getCharacterCards();
          const saved = setCharacterCards([card, ...cards.filter((item) => item.id !== card.id)]);
          setActiveCharacterCardId(saved[0]?.id || "", { sync:false });
          queueAutoSync("导入角色卡");
          alert(`已导入角色卡：${card.name}`);
        }catch(err){
          console.error(err);
          alert("角色卡导入失败：JSON 格式不对");
        }
      };
      reader.readAsText(file);
    }

    function renderRecordProtocolUi(){
      const protocols = getRecordProtocols();
      const active = getActiveRecordProtocol();
      const enabled = isRecordProtocolEnabled();
      const status = $("recordProtocolStatus");
      if(status){
        status.textContent = enabled && active
          ? `当前协议：${active.name} v${active.version}`
          : "当前协议：已停用";
      }
      const enabledBtn = $("recordProtocolEnabledBtn");
      if(enabledBtn){
        enabledBtn.textContent = `记录协议：${enabled ? "开启" : "关闭"}`;
        enabledBtn.className = enabled ? "btn" : "btn-outline";
      }
      const debugBtn = $("recordProtocolDebugBtn");
      if(debugBtn){
        const debugEnabled = isRecordProtocolDebugEnabled();
        debugBtn.textContent = `调试模式：${debugEnabled ? "开启" : "关闭"}`;
        debugBtn.className = debugEnabled ? "btn" : "btn-outline";
      }
      const listEl = $("recordProtocolList");
      if(listEl){
        listEl.innerHTML = protocols.map((protocol) => {
          const isActive = enabled && active?.id === protocol.id;
          const canDelete = protocol.id !== DEFAULT_RECORD_PROTOCOL_ID;
          return `
            <div class="character-card-item">
              <div class="character-card-avatar" aria-hidden="true">协</div>
              <div>
                <div class="character-card-title">
                  <span>${escapeHtml(protocol.name)}</span>
                  <span class="character-card-badge">v${escapeHtml(protocol.version)}</span>
                  ${isActive ? `<span class="character-card-badge">使用中</span>` : ""}
                </div>
                <div class="character-card-summary">${escapeHtml(protocol.description || "未填写描述")}</div>
                <div class="character-card-actions">
                  <button class="${isActive ? "btn" : "btn-outline"}" type="button" data-record-protocol-select="${escapeHtml(protocol.id)}">${isActive ? "已选择" : "选择"}</button>
                  ${canDelete ? `<button class="btn-danger" type="button" data-record-protocol-delete="${escapeHtml(protocol.id)}">删除</button>` : `<button class="btn-outline" type="button" disabled>默认协议</button>`}
                </div>
              </div>
            </div>
          `;
        }).join("");
        listEl.querySelectorAll("[data-record-protocol-select]").forEach((btn) => {
          btn.onclick = () => setActiveRecordProtocolId(btn.getAttribute("data-record-protocol-select") || "");
        });
        listEl.querySelectorAll("[data-record-protocol-delete]").forEach((btn) => {
          btn.onclick = () => deleteRecordProtocol(btn.getAttribute("data-record-protocol-delete") || "");
        });
      }
      const debugPanel = $("recordProtocolDebugPanel");
      if(debugPanel){
        const debug = getRecordProtocolLastDebug();
        if(isRecordProtocolDebugEnabled() && debug){
          debugPanel.style.display = "block";
          debugPanel.innerHTML = `
            <div class="label">最近一次记录候选调试</div>
            <div class="help">原始模型输出</div>
            <pre style="white-space:pre-wrap;overflow:auto;">${escapeHtml(debug.rawModelOutput || "")}</pre>
            <div class="help">解析后的 reply</div>
            <pre style="white-space:pre-wrap;overflow:auto;">${escapeHtml(debug.reply || "")}</pre>
            <div class="help">解析后的 record_candidates</div>
            <pre style="white-space:pre-wrap;overflow:auto;">${escapeHtml(JSON.stringify(debug.record_candidates || [], null, 2))}</pre>
            <div class="help">标准协议输出</div>
            <pre style="white-space:pre-wrap;overflow:auto;">${escapeHtml(JSON.stringify(debug.protocolOutput || null, null, 2))}</pre>
            <div class="help">引擎决策</div>
            <pre style="white-space:pre-wrap;overflow:auto;">${escapeHtml(JSON.stringify(debug.engineDecisions || debug.engineResult?.decisions || [], null, 2))}</pre>
            <div class="help">确定性 fallback 结果</div>
            <pre style="white-space:pre-wrap;overflow:auto;">${escapeHtml(JSON.stringify(debug.deterministicCaptureResult || null, null, 2))}</pre>
            ${debug.parseError ? `<div class="help">解析错误</div><pre style="white-space:pre-wrap;overflow:auto;">${escapeHtml(debug.parseError)}</pre>` : ""}
          `;
        }else{
          debugPanel.style.display = "none";
          debugPanel.innerHTML = "";
        }
      }
    }

    function deleteRecordProtocol(id){
      const target = String(id || "").trim();
      if(!target || target === DEFAULT_RECORD_PROTOCOL_ID) return;
      const next = getRecordProtocols().filter((protocol) => protocol.id !== target);
      setRecordProtocols(next);
      if(getActiveRecordProtocol()?.id === target){
        setActiveRecordProtocolId(DEFAULT_RECORD_PROTOCOL_ID);
      }
    }

    function importRecordProtocol(file){
      if(!file) return;
      if(!/\.json$/i.test(file.name || "")){
        alert("记录协议导入失败：JSON 格式不对");
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        try{
          const raw = JSON.parse(event.target.result);
          const protocol = normalizeRecordProtocol(raw, file.name);
          const validation = validateRecordProtocol(protocol);
          if(!validation.ok){
            alert(validation.message);
            return;
          }
          const next = [protocol, ...getRecordProtocols().filter((item) => item.id !== protocol.id)];
          setRecordProtocols(next);
          setActiveRecordProtocolId(protocol.id);
          alert(`已导入记录协议：${protocol.name}`);
        }catch(err){
          alert("记录协议导入失败：JSON 格式不对");
        }
      };
      reader.readAsText(file);
    }

    function exportActiveRecordProtocol(){
      const protocol = getActiveRecordProtocol() || getDefaultRecordProtocol();
      downloadJson(`记录协议_${protocol.id}.json`, protocol);
    }

    function restoreDefaultRecordProtocol(){
      const next = getRecordProtocols().filter((protocol) => protocol.id !== DEFAULT_RECORD_PROTOCOL_ID);
      setRecordProtocols(next);
      setActiveRecordProtocolId(DEFAULT_RECORD_PROTOCOL_ID);
      setRecordProtocolEnabled(true);
      alert("已恢复默认记录协议");
    }

    function buildRecordProtocolPrompt(protocol, context = {}){
      return recordProtocol.buildPrompt(protocol, context);
    }

    function buildCharacterChatSystemPrompt(card, trainingContext = null, recordProtocolOverride = undefined){
      const recordProtocol = recordProtocolOverride === undefined ? getActiveRecordProtocol() : recordProtocolOverride;
      const hasActiveTrainingSession = trainingContext && isOpenTrainingSession(trainingContext.activeTrainingSession);
      const trainingModeLines = trainingContext ? [
        ...(hasActiveTrainingSession ? [
          "训练会话教练模式：用户已经主动开始本次训练；训练会话中必须继续遵循角色卡的人设、关系、称呼和说话方式，并在角色内完成教练职责。",
          "当前回复要像现场陪练：给下一步动作、组间休息和强度提醒；可以推进计划和安全提醒，但不能变成通用教练，也不能在 reply 中展示记录协议、候选、JSON 或内部判断。"
        ] : []),
        "本轮消息触发训练意图：可以临时读取训练上下文，并用 AI 教练能力判断训练事实、训练反馈、恢复和风险。",
        "训练判断必须专业、清楚、可执行；角色语气只影响怎么说，不能改变安全、记录和计划判断。",
        "不要编造训练数据；如果没有记录就明确说还没看到记录。疼痛、头晕、胸闷、麻木等风险必须优先提醒停止相关训练。"
      ] : [
        "普通角色聊天模式：默认不要主动带入训练计划、打卡进度、教练身份或训练复盘。",
        "只有用户明确提到训练、恢复、疼痛、体重、睡眠等影响训练的话题时，才进入训练相关回复。",
        "如果用户在普通聊天里提到明显疼痛、头晕、胸闷或麻木，只给最低限度常识安全提醒，不鼓励继续危险训练。"
      ];
      return [
        "安全底线：你正在和用户进行角色聊天。拒绝危险、违法或明显越界内容；疼痛、头晕、胸闷、麻木等风险优先建议停止相关训练并降低强度。",
        recordProtocol
          ? "你必须返回记录协议要求的 JSON envelope；用户界面只会展示 reply，候选 JSON 会被隐藏并由网页端校验。"
          : "请自然回复普通文本，不要返回 JSON、Markdown 表格、代码块或接口原始响应。",
        buildRecordProtocolPrompt(recordProtocol, { trainingMode: hasActiveTrainingSession ? "active_training_session" : (trainingContext ? "training_related_chat" : "ordinary_chat") }),
        "保持角色卡的人设、语气、关系和场景；不要跳出角色解释角色卡。",
        ...trainingModeLines,
        characterCardPromptBlock(card),
        buildCharacterTrainingContextPrompt(trainingContext)
      ].filter(Boolean).join("\n");
    }

    function createCharacterChatAiAdapter(){
      return {
        async send({ settings, message, history, card, trainingContext, protocol, messages, maxOutputTokens, recordProtocolPrompt, trainingContextPrompt, signal } = {}){
          const controller = signal ? null : new AbortController();
          const requestSignal = signal || controller.signal;
          const timeout = controller ? setTimeout(() => controller.abort(), 25000) : null;
          try{
            let res;
            if(settings.apiMode === "proxy"){
              res = await fetch(settings.proxyUrl, {
                method:"POST",
                headers:{ "Content-Type":"application/json" },
                signal: requestSignal,
                body: JSON.stringify({
                  task:"character_chat",
                  payload:{ message, history, characterCard:characterCardPromptPayload(card), trainingContext, recordProtocol:protocol, messages },
                  settings:{
                    model:settings.model,
                    temperature:settings.temperature,
                    maxTokens:maxOutputTokens || settings.maxTokens,
                    characterCardPrompt: characterCardPromptBlock(card),
                    recordProtocolPrompt: recordProtocolPrompt != null ? String(recordProtocolPrompt || "") : recordProtocol.buildPrompt(protocol, {
                      trainingMode: trainingContext?.activeTrainingSession ? "active_training_session" : (trainingContext ? "training_related_chat" : "ordinary_chat")
                    }),
                    trainingContextPrompt: trainingContextPrompt != null ? String(trainingContextPrompt || "") : buildCharacterTrainingContextPrompt(trainingContext),
                    responseFormat: protocol ? { type:"json_object" } : null
                  }
                })
              });
            }else{
              const directMaxTokens = Number.isFinite(Number(maxOutputTokens))
                ? Math.max(1, Number(maxOutputTokens))
                : Math.max(300, settings.maxTokens ?? 700);
              res = await fetch(`${settings.apiBaseUrl.replace(/\/$/, "")}/chat/completions`, {
                method:"POST",
                headers:{
                  "Content-Type":"application/json",
                  "Authorization":`Bearer ${settings.apiKey}`
                },
                signal: requestSignal,
                body: JSON.stringify({
                  model: settings.model || "deepseek-v4-flash",
                  temperature: protocol ? 0 : (settings.temperature ?? 0.7),
                  max_tokens: directMaxTokens,
                  messages,
                  ...(protocol ? { response_format:{ type:"json_object" } } : {})
                })
              });
            }
            if(!res.ok) throw new Error(`HTTP ${res.status}`);
            const json = await res.json();
            if(extractAiResponseErrorMessage(json)) throw createAiResponseError(json);
            return json;
          }finally{
            if(timeout) clearTimeout(timeout);
          }
        }
      };
    }

    async function callCharacterChat(userText){
      const settings = getAiSettings();
      const card = getActiveCharacterCard();
      if(!card) throw new Error("请先选择角色卡");
      if(settings.apiMode === "direct" && !settings.apiKey) throw new Error("请先在 AI 设置里填写 API Key");
      if(settings.apiMode === "proxy" && !settings.proxyUrl) throw new Error("请先在 AI 设置里填写代理 URL");

      const activeProtocol = getActiveRecordProtocol();
      const characterTrainingIntent = classifyCharacterTrainingIntent(userText);
      const chatHistory = getCharacterChatHistory().slice(-12);
      const priorHistory = chatHistory.filter((item, index) => !(
        index === chatHistory.length - 1 &&
        item &&
        item.role === "user" &&
        String(item.content || "") === String(userText || "")
      ));
      const sessionIntent = ["start_training_session","finish_training_session","discard_training_session"].includes(characterTrainingIntent.action);
      const hasOpenTrainingSession = isOpenTrainingSession(getTrainingSession());
      const compactRequest = activeProtocol && !sessionIntent && !hasOpenTrainingSession
        ? buildCompactRecordProtocolRequest({
            userText,
            protocolId:"record-protocol/v2",
            todayIso:formatDateKey(new Date()),
            userTimeZone:getRecordProtocolUserTimeZone(),
            visibleWeekDates:getRecordProtocolVisibleWeekDates(new Date()),
            activeTrainingReference:getActiveTrainingReference(),
            activeTrainingSessionSummary:null,
            characterChatHistory:priorHistory
          })
        : null;
      const shouldUseCompactRecordProtocol = !!(compactRequest && compactRequest.mode !== "ordinary_chat");
      const protocol = shouldUseCompactRecordProtocol || sessionIntent || hasOpenTrainingSession ? activeProtocol : null;
      const trainingContext = sessionIntent || hasOpenTrainingSession
        ? buildCharacterTrainingContext()
        : null;
      const coach = createAiCoach({
        recordProtocol,
        aiAdapter:createCharacterChatAiAdapter(),
        buildSystemPrompt:buildCharacterChatSystemPrompt,
        normalizeModelOutput:normalizeCharacterModelOutputText
      });

      return coach.sendMessage({
        card,
        trainingContext,
        protocol,
        message:userText,
        history:shouldUseCompactRecordProtocol ? [] : priorHistory,
        settings,
        ...(shouldUseCompactRecordProtocol ? {
          messages:compactRequest.messages,
          maxOutputTokens:compactRequest.maxOutputTokens,
          recordProtocolPrompt:compactRequest.recordProtocolPrompt,
          trainingContextPrompt:compactRequest.trainingContextPrompt,
          compactRecordProtocolRequest:compactRequest
        } : {})
      });
    }

    function hasRecordProtocolWriteOrPending(processResult = {}){
      return !!(
        (Array.isArray(processResult.writes) && processResult.writes.length) ||
        (Array.isArray(processResult.pending) && processResult.pending.length)
      );
    }

    function shouldRunDeterministicCharacterCaptureFallback(text, processResult = {}, options = {}){
      if(hasRecordProtocolWriteOrPending(processResult)) return false;
      const aiCandidateCount = Number(options.aiCandidateCount || 0);
      if(aiCandidateCount > 0 && options.usedProtocolLocalFallback !== true) return false;
      const classified = classifyCharacterTrainingIntent(text);
      return ["capture", "safety"].includes(classified.action);
    }

    function maybeRunDeterministicCharacterCaptureFallback(text, processResult = {}, options = {}){
      if(!shouldRunDeterministicCharacterCaptureFallback(text, processResult, options)){
        const aiCandidateCount = Number(options.aiCandidateCount || 0);
        const alreadyHandled = hasRecordProtocolWriteOrPending(processResult);
        return {
          status:"skipped",
          reason:!alreadyHandled && aiCandidateCount > 0 && options.usedProtocolLocalFallback !== true
            ? "model_candidates_already_decided"
            : "not_training_or_already_handled"
        };
      }
      try{
        return handleCharacterTrainingCapture(text, { ...options, sourceType:options.sourceType || "character_chat" });
      }catch(err){
        console.warn("deterministic training capture fallback failed", err);
        return { status:"error", reason:err.message || "fallback_failed" };
      }
    }

    function isDeterministicCharacterCaptureHandled(result = {}){
      return ["plan_progress", "extra_training", "checked", "recorded", "modified", "undone"].includes(String(result.status || ""));
    }

    function maybeBuildLocalDateCorrectionFallback(text = ""){
      const raw = String(text || "").trim();
      if(!raw) return null;
      const dateMatch = raw.match(/(?:改到|移到|挪到|记到|改成|改为)\s*(昨天|前天|今天|周一|周二|周三|周四|周五|周六|周日|周天)/);
      if(!dateMatch) return null;
      const exercise = matchExerciseFromText(raw);
      const exerciseName = exercise && !exercise.ambiguous ? exercise.canonical : "";
      if(!exerciseName) return null;
      const targetDateText = dateMatch[1];
      const prompt = `AI 暂时没有回复，这条日期修正需要确认：是否把${exerciseName}记录改到${targetDateText}？`;
      pushTrainingCaptureCard({
        kind:"warn",
        title:"需要确认",
        message:prompt,
        canUndo:false,
        canModify:false
      });
      return {
        status:"pending_correction",
        reason:"ai_empty_date_correction",
        prompt,
        exerciseName,
        targetDateText
      };
    }

    function buildCharacterChatAiFailureReply(error = {}, deterministicCaptureResult = {}){
      const message = error?.message || "请检查 AI 配置";
      if(isDeterministicCharacterCaptureHandled(deterministicCaptureResult)){
        return `AI 暂时没有回复，但这条训练已用本地规则先记录。`;
      }
      if(deterministicCaptureResult?.status === "pending_confirmation" && deterministicCaptureResult.prompt){
        return deterministicCaptureResult.prompt;
      }
      if(deterministicCaptureResult?.status === "pending_correction"){
        return deterministicCaptureResult.prompt || "AI 暂时没有回复，这条修正需要确认后再处理。";
      }
      if(deterministicCaptureResult?.status === "follow_up" && deterministicCaptureResult.prompt){
        return `AI 暂时没有回复，${deterministicCaptureResult.prompt}`;
      }
      return `发送失败：${message}`;
    }

    function looksLikeRecordProtocolReasoningLeak(text = ""){
      const raw = String(text || "");
      if(!raw.trim()) return false;
      const markers = [
        /activeTrainingReference/i,
        /record_candidates/i,
        /candidateType/i,
        /needsConfirmation/i,
        /modify_record_fields|delete_record|move_record_to_date/i,
        /\bemit\b/i,
        /\bplan_progress\b|\bextra_training\b|\bbody_state\b|\bcorrection\b|\brevoke\b/i,
        /记录候选|候选记录|记录协议|协议输出|协议推理|候选[:：]/,
        /组数未知|次数未知|每组次数未知|每组时长未知|每组时间未知/,
        /在\s*reply\s*中|reply\s*中问|只先记录|先记录两组|问他次数|补全/,
        /根据指令|根据上下文|我们分析|We need to parse/i
      ];
      const hits = markers.reduce((count, pattern) => count + (pattern.test(raw) ? 1 : 0), 0);
      if(hits >= 2) return true;
      if(/candidateType|record_candidates|activeTrainingReference/i.test(raw)) return true;
      if(/needsConfirmation/i.test(raw) && /候选|记录|plan_progress|extra_training|reply/i.test(raw)) return true;
      if(/\bplan_progress\b|\bextra_training\b/i.test(raw) && /记录|候选|needsConfirmation|reply/i.test(raw)) return true;
      return false;
    }

    function buildRecordProtocolParseFailureReply(processResult = {}, deterministicCaptureResult = {}){
      if(deterministicCaptureResult?.status === "pending_confirmation" && deterministicCaptureResult.prompt){
        return deterministicCaptureResult.prompt;
      }
      if(isDeterministicCharacterCaptureHandled(deterministicCaptureResult)){
        return "我刚刚的记录格式有点乱，但这条训练已用本地规则先记录。";
      }
      if(processResult && Array.isArray(processResult.writes) && processResult.writes.length){
        return "我刚刚的记录格式有点乱，但这条训练已用本地规则先记录。";
      }
      if(processResult && Array.isArray(processResult.pending) && processResult.pending.length){
        return "我刚刚的记录格式有点乱，这条修改需要你确认后再处理。";
      }
      return "我刚刚的记录格式有点乱，已用本地规则再校验这条训练记录。";
    }

    function getRecordProtocolVisibleWeekDates(now = new Date()){
      const weekdays = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
      return getCurrentWeekRange(now).dates.map((iso, index) => ({
        iso,
        weekday:weekdays[index]
      }));
    }

    function getRecordProtocolUserTimeZone(){
      try{
        return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      }catch(err){
        return "";
      }
    }

    function getRecordProtocolStoredCaptureAttempts(){
      const debug = getRecordProtocolLastDebug();
      const attempts = debug?.engineResult?.nextState?.captureAttempts;
      return Array.isArray(attempts) ? attempts : [];
    }

    function readRecordProtocolFallbackNumber(text = "", pattern){
      const match = String(text || "").match(pattern);
      if(!match) return null;
      try{
        const value = parseChineseTrainingNumber(match[1]);
        return Number.isFinite(value) && value > 0 ? value : null;
      }catch(_err){
        return null;
      }
    }

    function resolveRecordProtocolFallbackDateText(text = "", activeReference = {}, context = {}){
      const raw = String(text || "");
      const explicit = raw.match(/今天|昨天|昨日|前天|周一|周二|周三|周四|周五|周六|周日|周天/);
      if(explicit){
        return explicit[0] === "昨日" ? "昨天" : (explicit[0] === "周天" ? "周日" : explicit[0]);
      }
      const activeText = String(activeReference.targetDateText || activeReference.dateText || "").trim();
      if(activeText) return activeText;
      const activeIso = String(activeReference.targetDateIso || activeReference.targetDate || activeReference.dateIso || "").trim();
      const todayIso = String(context.todayIso || "").trim();
      const shiftIso = (days) => {
        if(!/^\d{4}-\d{2}-\d{2}$/.test(todayIso)) return "";
        const [year, month, day] = todayIso.split("-").map((part) => Number(part));
        return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
      };
      if(activeIso && todayIso){
        if(activeIso === todayIso) return "today";
        if(activeIso === shiftIso(-1)) return "昨天";
        if(activeIso === shiftIso(-2)) return "前天";
      }
      const weekday = (Array.isArray(context.visibleWeekDates) ? context.visibleWeekDates : [])
        .find((day) => String(day.iso || "").trim() === activeIso && String(day.weekday || "").trim());
      if(weekday) return String(weekday.weekday || "").trim();
      return "today";
    }

    function getRecordProtocolFallbackExerciseName(text = "", activeReference = {}){
      const resolved = getRecordProtocolFallbackExerciseMatch(text, activeReference);
      return resolved && !resolved.ambiguous ? resolved.displayName : "";
    }

    function getRecordProtocolFallbackExerciseMatch(text = "", activeReference = {}){
      const raw = String(text || "");
      const resolved = resolveExerciseMention(raw, { activeTrainingReference:activeReference || {} });
      if(resolved.status === "matched"){
        return {
          displayName:resolved.displayName,
          exerciseKey:resolved.exerciseKey,
          matchedText:resolved.matchedText,
          source:resolved.source,
          ambiguous:false
        };
      }
      if(resolved.status === "ambiguous"){
        return {
          displayName:"",
          exerciseKey:"",
          matchedText:resolved.matchedText,
          source:resolved.source,
          ambiguous:true,
          candidates:resolved.candidates
        };
      }
      const activeName = String(activeReference.exerciseName || activeReference.displayName || activeReference.subjectText || activeReference.planItemText || "").trim();
      if(activeName && raw.includes(activeName)){
        return { displayName:activeName, exerciseKey:String(activeReference.exerciseKey || ""), ambiguous:false };
      }
      const match = matchExerciseFromText(raw);
      if(match && !match.ambiguous && match.canonical){
        return { displayName:match.canonical, exerciseKey:String(match.exerciseKey || ""), ambiguous:false };
      }
      if(match && match.ambiguous){
        return { displayName:"", exerciseKey:"", ambiguous:true, candidates:(match.exerciseCandidates || []).map((item) => ({ ...item })) };
      }
      return activeName ? { displayName:activeName, exerciseKey:String(activeReference.exerciseKey || ""), ambiguous:false } : null;
    }

    function findRecordProtocolFallbackPlanProgressItem(text = "", context = {}){
      const raw = String(text || "").trim();
      if(!raw) return null;
      const dateKey = resolveTrainingCaptureDate(raw, context.now || new Date(Date.now()));
      const logs = getDailyLogs();
      const log = buildDailyLogShell(dateKey, logs[dateKey] || {});
      const item = findBestPlanProgressItemForText(log, raw);
      return item ? { dateKey, item } : null;
    }

    function buildRecordProtocolLocalFallbackEnvelope(userText = "", options = {}){
      const raw = String(userText || "").trim();
      if(!raw) return null;
      const hasMutationAction = /改成|改为|修改|修正|更正|不对|不是|删除|删掉|撤回|不要记/.test(raw);
      const hasContextSupplement = /(?:刚才|刚刚|那个|那条|上一项|上一个).{0,12}(?:补了|补完|又补|再补|一组)|(?:又|再|继续).{0,8}(?:补了|补完|一组)/.test(raw);
      const hasSelfContainedFact = /做了|做完|完成|练了|练完|加练|打卡|搞定/.test(raw);
      const hasRecordAction = hasMutationAction || hasContextSupplement || options.forceRecordAction === true || (options.allowSelfContainedFacts === true && hasSelfContainedFact);
      const consultationOnly = /应该|建议|怎么|如何|可以吗|要不要|能不能|\?|？/.test(raw) && !hasRecordAction;
      if(consultationOnly || !hasRecordAction) return null;
      if(!options.skipMultiFactSplit && !hasMutationAction && !hasContextSupplement){
        const splitSegments = splitLocalTrainingFactSegments(raw, options);
        if(splitSegments.length > 1){
          const splitCandidates = splitSegments.flatMap((segment) => {
            const envelope = buildRecordProtocolLocalFallbackEnvelope(segment.text, {
              ...options,
              forceRecordAction:true,
              skipMultiFactSplit:true
            });
            return Array.isArray(envelope?.record_candidates) ? envelope.record_candidates : [];
          });
          if(splitCandidates.length > 1){
            return { reply:"", record_candidates:splitCandidates };
          }
        }
      }

      const activeReference = options.activeTrainingReference && typeof options.activeTrainingReference === "object"
        ? options.activeTrainingReference
        : {};
      const context = options.context && typeof options.context === "object" ? options.context : {};
      const targetDateText = resolveRecordProtocolFallbackDateText(raw, activeReference, context);
      const planItemMatch = findRecordProtocolFallbackPlanProgressItem(raw, context);
      let exerciseMatch = getRecordProtocolFallbackExerciseMatch(raw, activeReference);
      if(planItemMatch?.item){
        exerciseMatch = {
          displayName:planItemMatch.item.snapshotDisplayName,
          exerciseKey:String(planItemMatch.item.exerciseKey || ""),
          matchedText:planItemMatch.item.snapshotItemText,
          source:"plan_snapshot",
          ambiguous:false
        };
      }
      const exerciseName = exerciseMatch && !exerciseMatch.ambiguous ? exerciseMatch.displayName : "";
      const base = {
        evidenceText:raw,
        evidenceSource:"current_user_message",
        riskLevel:"low",
        scope:"single_record",
        confidence:0.9,
        ...(targetDateText ? { targetDateText, dateSource:targetDateText === "today" ? "default_today" : "explicit" } : {})
      };
      const fallbackCandidateType = /加练|补了|又补|再补|额外/.test(raw) ? "extra_training" : "plan_progress";
      if(exerciseMatch?.ambiguous){
        return {
          reply:"",
          record_candidates:[{
            ...base,
            candidateType:fallbackCandidateType,
            needsConfirmation:true,
            reason:`动作不明确：${(exerciseMatch.candidates || []).map((item) => item.displayName).filter(Boolean).join(" / ")}`,
            exerciseRef:{ type:"unknown", displayName:exerciseMatch.matchedText || "", exerciseKey:"" }
          }]
        };
      }
      if(/删除|删掉|撤回|不要记/.test(raw)){
        return {
          reply:"",
          record_candidates:[{
            ...base,
            candidateType:"correction",
            needsConfirmation:true,
            correction:{
              operation:/撤回/.test(raw) ? "revoke_record" : "delete_record",
              targetRecordRef:{
                subjectText:exerciseName,
                previousDateIso:String(activeReference.targetDateIso || activeReference.targetDate || activeReference.dateIso || "")
              }
            }
          }]
        };
      }
      if(/改成|改为|修改|修正|更正|不对|不是/.test(raw)){
        return {
          reply:"",
          record_candidates:[{
            ...base,
            candidateType:"correction",
            needsConfirmation:true,
            correction:{
              operation:"modify_record_fields",
              targetRecordRef:{
                subjectText:exerciseName,
                previousDateIso:String(activeReference.targetDateIso || activeReference.targetDate || activeReference.dateIso || "")
              }
            }
          }]
        };
      }
      if(!exerciseName) return null;
      const setAmount = readRecordProtocolFallbackNumber(raw, /(\d+(?:\.\d+)?|[零一二两三四五六七八九十]+)\s*组/) || (/一组|补了?一组|又补/.test(raw) ? 1 : null);
      const repAmount = readRecordProtocolFallbackNumber(raw, /(\d+(?:\.\d+)?|[零一二两三四五六七八九十]+)\s*(?:次|个|下|reps?)/i);
      const totalDurationMatch = raw.match(/(\d+(?:\.\d+)?|[零一二两三四五六七八九十]+)\s*(秒|s|sec|seconds?|分钟|分|min|minutes?)/i);
      const totalDuration = totalDurationMatch
        ? readRecordProtocolFallbackNumber(raw, /(\d+(?:\.\d+)?|[零一二两三四五六七八九十]+)\s*(?:秒|s|sec|seconds?|分钟|分|min|minutes?)/i)
        : null;
      const amount = setAmount || repAmount || totalDuration;
      if(!amount) return null;
      const unit = setAmount ? "set" : (repAmount ? "rep" : (/分钟|分|min|minute/i.test(totalDurationMatch?.[2] || "") ? "minute" : "second"));
      const candidate = {
        ...base,
        candidateType:fallbackCandidateType,
        exerciseRef:{
          type:planItemMatch?.item ? "exerciseKey" : "mentioned",
          displayName:exerciseName,
          exerciseKey:String(exerciseMatch?.exerciseKey || "")
        },
        ...(planItemMatch?.item?.itemId ? { itemId:planItemMatch.item.itemId } : {}),
        amount,
        unit,
        writeIntent:"auto"
      };
      if(unit === "set") candidate.sets = amount;
      if(unit === "rep") candidate.reps = amount;
      if(unit === "minute" || unit === "second"){
        candidate.duration = amount;
        candidate.durationUnit = unit;
      }
      const repsPerSet = readRecordProtocolFallbackNumber(raw, /(?:每组|每次|一组)\s*(\d+(?:\.\d+)?|[零一二两三四五六七八九十]+)\s*(?:次|个|下)/);
      if(repsPerSet) candidate.repsPerSet = repsPerSet;
      const durationMatch = raw.match(/(?:每组|每次|一组)\s*(\d+(?:\.\d+)?|[零一二两三四五六七八九十]+)\s*(秒|s|sec|seconds?|分钟|min|minutes?)/i);
      if(durationMatch){
        const duration = readRecordProtocolFallbackNumber(raw, /(?:每组|每次|一组)\s*(\d+(?:\.\d+)?|[零一二两三四五六七八九十]+)\s*(?:秒|s|sec|seconds?|分钟|min|minutes?)/i);
        if(duration){
          candidate.duration = duration;
          candidate.durationUnit = /分钟|min|minute/i.test(durationMatch[2]) ? "minute" : "second";
        }
      }
      return { reply:"", record_candidates:[candidate] };
    }

    function makeRecordProtocolChatSource(userText = "", coachResult = {}){
      const capturedAtIso = coachResult.sentAt || new Date().toISOString();
      const rawTextPreview = String(userText || "").slice(0, 120);
      return {
        kind:"chat",
        messageId:`character-chat:${hashRecordProtocolText(`${capturedAtIso}:${rawTextPreview}`)}`,
        capturedAtIso,
        rawTextHash:hashRecordProtocolText(userText || ""),
        rawTextPreview
      };
    }

    function shouldUseRecordProtocolLocalFallback(userText = "", coachResult = {}, originalCandidates = []){
      if(Array.isArray(originalCandidates) && originalCandidates.length) return false;
      if(coachResult?.forceProtocolLocalFallback === true) return true;
      if(coachResult?.ok === false) return true;
      if(String(coachResult?.parseError || "").trim()) return true;
      return /改成|改为|修改|修正|更正|不对|不是|删除|删掉|撤回|不要记/.test(String(userText || ""));
    }

    function makeEmptyRecordProtocolProcessResult(){
      return {
        writes:[],
        pending:[],
        ignored:[],
        assistantFollowUp:""
      };
    }

    function mergeRecordProtocolProcessResults(base = {}, extra = {}){
      return {
        writes:[
          ...(Array.isArray(base.writes) ? base.writes : []),
          ...(Array.isArray(extra.writes) ? extra.writes : [])
        ],
        pending:[
          ...(Array.isArray(base.pending) ? base.pending : []),
          ...(Array.isArray(extra.pending) ? extra.pending : [])
        ],
        ignored:[
          ...(Array.isArray(base.ignored) ? base.ignored : []),
          ...(Array.isArray(extra.ignored) ? extra.ignored : [])
        ],
        assistantFollowUp:extra.assistantFollowUp || base.assistantFollowUp || ""
      };
    }

    function getRecordProtocolDecisionForCandidate(decisions = [], candidate = {}, index = 0){
      const candidateId = String(candidate?.candidateId || "").trim();
      if(candidateId){
        const byId = decisions.find((decision) => String(decision?.candidateId || "").trim() === candidateId);
        if(byId) return byId;
      }
      return decisions[index] || {};
    }

    function shouldReplayProtocolCandidateThroughPlanReconciliation(candidate = {}, decision = {}, context = {}){
      const type = String(candidate.candidateType || "");
      if(!["plan_progress", "extra_training"].includes(type)) return false;
      if(!["written", "pending"].includes(String(decision.decision || ""))) return false;
      const replayCandidate = {
        ...candidate,
        targetDate:decision.targetDateIso || candidate.targetDateIso || candidate.targetDate || candidate.targetDateText || "today"
      };
      const dateKey = resolveRecordCandidateDate(replayCandidate, context);
      const logs = getDailyLogs();
      const log = buildDailyLogShell(dateKey, logs[dateKey] || {});
      return !!findPlanProgressItemForRecordCandidate(log, replayCandidate);
    }

    function replayRecordProtocolCandidatesThroughPlanReconciliation(protocolOutput = {}, engineResult = {}, context = {}){
      const candidates = Array.isArray(protocolOutput?.candidates) ? protocolOutput.candidates : [];
      const decisions = Array.isArray(engineResult?.decisions) ? engineResult.decisions : [];
      const replayCandidates = candidates
        .map((candidate, index) => {
          const decision = getRecordProtocolDecisionForCandidate(decisions, candidate, index);
          if(!shouldReplayProtocolCandidateThroughPlanReconciliation(candidate, decision, context)) return null;
          const evidenceText = String(candidate.evidenceText || candidate.rawText || context.userText || "").trim();
          return {
            ...candidate,
            targetDate:decision.targetDateIso || candidate.targetDateIso || candidate.targetDate || candidate.targetDateText || "today",
            rawText:candidate.rawText || evidenceText,
            text:candidate.text || evidenceText
          };
        })
        .filter(Boolean);
      if(!replayCandidates.length) return makeEmptyRecordProtocolProcessResult();
      return processRecordCandidates(replayCandidates, context);
    }

    function runRecordProtocolEngineForCharacterChat(userText = "", coachResult = {}){
      const now = new Date();
      const visibleWeekDates = getRecordProtocolVisibleWeekDates(now);
      const context = {
        todayIso:formatDateKey(now),
        userTimeZone:getRecordProtocolUserTimeZone(),
        visibleWeekDates,
        now
      };
      const originalCandidates = Array.isArray(coachResult.record_candidates) ? coachResult.record_candidates : [];
      const useProtocolLocalFallback = shouldUseRecordProtocolLocalFallback(userText, coachResult, originalCandidates);
      const fallbackEnvelope = useProtocolLocalFallback
        ? buildRecordProtocolLocalFallbackEnvelope(userText, {
            context,
            activeTrainingReference:getActiveTrainingReference(),
            allowSelfContainedFacts:true
          })
        : null;
      const recordCandidates = originalCandidates.length
        ? originalCandidates
        : (Array.isArray(fallbackEnvelope?.record_candidates) ? fallbackEnvelope.record_candidates : []);
      const protocolOutput = adaptAiRecordEnvelope({
        envelope:{
          reply:coachResult.reply || fallbackEnvelope?.reply || "",
          record_candidates:recordCandidates
        },
        source:makeRecordProtocolChatSource(userText, coachResult)
      });
      const currentDailyLogs = getDailyLogs();
      const engineResult = applyRecordProtocol({
        protocolOutput,
        context,
        currentState:{
          dailyLogs:currentDailyLogs,
          captureAttempts:getRecordProtocolStoredCaptureAttempts(),
          visibleWeekDates
        }
      });
      if(JSON.stringify(engineResult.nextState.dailyLogs || {}) !== JSON.stringify(currentDailyLogs || {})){
        setDailyLogs(engineResult.nextState.dailyLogs, { syncToCloud:true });
      }
      const appReconciliationResult = replayRecordProtocolCandidatesThroughPlanReconciliation(protocolOutput, engineResult, {
        userText,
        now
      });
      return {
        protocolOutput,
        engineResult,
        appReconciliationResult,
        aiCandidateCount:originalCandidates.length,
        usedProtocolLocalFallback:useProtocolLocalFallback && !!fallbackEnvelope
      };
    }

    function recordProtocolEngineResultToProcessResult(engineResult = {}){
      const decisions = Array.isArray(engineResult.decisions) ? engineResult.decisions : [];
      return {
        writes:decisions.filter((decision) => decision.decision === "written"),
        pending:decisions.filter((decision) => decision.decision === "pending"),
        ignored:decisions.filter((decision) => decision.decision === "ignored"),
        assistantFollowUp:engineResult.assistantFollowUp || ""
      };
    }

    function getDeterministicCapturePrompt(result = {}){
      return result && ["follow_up", "pending_confirmation"].includes(String(result.status || ""))
        ? result.prompt || ""
        : "";
    }

    function composeCharacterChatReply(coachResult = {}, processResult = {}, deterministicCaptureResult = {}){
      const jsonish = /^\s*(?:```|\{|\[)/.test(String(coachResult.rawModelOutput || ""));
      const protocolReasoningLeak = looksLikeRecordProtocolReasoningLeak(coachResult.rawModelOutput || coachResult.reply || "");
      let reply = coachResult.ok
        ? coachResult.reply
        : ((jsonish || protocolReasoningLeak) ? buildRecordProtocolParseFailureReply(processResult, deterministicCaptureResult) : coachResult.reply);
      if(looksLikeRecordProtocolReasoningLeak(reply)){
        reply = buildRecordProtocolParseFailureReply(processResult, deterministicCaptureResult);
      }
      [processResult.assistantFollowUp, getDeterministicCapturePrompt(deterministicCaptureResult)].filter(Boolean).forEach((followUp) => {
        if(followUp && !reply.includes(followUp)) reply = [reply, followUp].filter(Boolean).join("\n");
      });
      return reply || "（没有返回内容）";
    }

    function buildCharacterChatCaptureDebugPayload(payload = {}){
      return {
        rawModelOutput:payload.rawModelOutput || "",
        reply:payload.reply || "",
        record_candidates:Array.isArray(payload.record_candidates) ? payload.record_candidates : [],
        protocolOutput:payload.protocolOutput || null,
        engineResult:payload.engineResult || { decisions:[] },
        appReconciliationResult:payload.appReconciliationResult,
        engineDecisions:payload.engineDecisions || payload.engineResult?.decisions || [],
        aiCandidateCount:Number(payload.aiCandidateCount || 0),
        usedProtocolLocalFallback:!!payload.usedProtocolLocalFallback,
        rejected_candidates:Array.isArray(payload.rejected_candidates) ? payload.rejected_candidates : [],
        parseError:payload.parseError || "",
        processResult:payload.processResult || { writes:[], pending:[], ignored:[] },
        deterministicCaptureResult:payload.deterministicCaptureResult || null
      };
    }

    function createCharacterChatCaptureOrchestrator(){
      function runSuccess(text, coachResult = {}){
        const protocolRun = runRecordProtocolEngineForCharacterChat(text, coachResult);
        const processResult = mergeRecordProtocolProcessResults(
          recordProtocolEngineResultToProcessResult(protocolRun.engineResult),
          protocolRun.appReconciliationResult
        );
        const deterministicCaptureResult = maybeRunDeterministicCharacterCaptureFallback(text, processResult, {
          sourceType:"character_chat",
          aiCandidateCount:protocolRun.aiCandidateCount,
          usedProtocolLocalFallback:protocolRun.usedProtocolLocalFallback
        });
        return {
          reply:composeCharacterChatReply(coachResult, processResult, deterministicCaptureResult),
          debug:buildCharacterChatCaptureDebugPayload({
            rawModelOutput:coachResult.rawModelOutput,
            reply:coachResult.reply,
            record_candidates:coachResult.record_candidates,
            protocolOutput:protocolRun.protocolOutput,
            engineResult:protocolRun.engineResult,
            appReconciliationResult:protocolRun.appReconciliationResult,
            aiCandidateCount:protocolRun.aiCandidateCount,
            usedProtocolLocalFallback:protocolRun.usedProtocolLocalFallback,
            rejected_candidates:coachResult.rejected_candidates || [],
            parseError:coachResult.parseError,
            processResult,
            deterministicCaptureResult
          })
        };
      }

      function runFailure(text, err){
        let protocolFallback = null;
        let processResult = { writes:[], pending:[], ignored:[] };
        try{
          protocolFallback = runRecordProtocolEngineForCharacterChat(text, {
            reply:"",
            rawModelOutput:"",
            record_candidates:[],
            rejected_candidates:[],
            parseError:err?.message || "AI call failed"
          });
          processResult = mergeRecordProtocolProcessResults(
            recordProtocolEngineResultToProcessResult(protocolFallback.engineResult),
            protocolFallback.appReconciliationResult
          );
        }catch(protocolErr){
          console.error("记录协议本地兜底失败", protocolErr);
        }
        let deterministicCaptureResult = maybeRunDeterministicCharacterCaptureFallback(text, processResult, {
          sourceType:"character_chat",
          aiCandidateCount:protocolFallback?.aiCandidateCount || 0,
          usedProtocolLocalFallback:!!protocolFallback?.usedProtocolLocalFallback
        });
        if(!isDeterministicCharacterCaptureHandled(deterministicCaptureResult) && !["follow_up", "pending_correction", "pending_confirmation"].includes(String(deterministicCaptureResult?.status || ""))){
          deterministicCaptureResult = maybeBuildLocalDateCorrectionFallback(text) || deterministicCaptureResult;
        }
        const reply = (processResult.writes.length || processResult.pending.length)
          ? buildRecordProtocolParseFailureReply(processResult, deterministicCaptureResult)
          : buildCharacterChatAiFailureReply(err, deterministicCaptureResult);
        return {
          reply,
          debug:buildCharacterChatCaptureDebugPayload({
            protocolOutput:protocolFallback?.protocolOutput,
            engineResult:protocolFallback?.engineResult,
            appReconciliationResult:protocolFallback?.appReconciliationResult,
            aiCandidateCount:protocolFallback?.aiCandidateCount || 0,
            usedProtocolLocalFallback:!!protocolFallback?.usedProtocolLocalFallback,
            parseError:err?.message || "AI call failed",
            processResult,
            deterministicCaptureResult
          })
        };
      }

      return Object.freeze({
        runSuccess,
        runFailure,
        composeReply:composeCharacterChatReply
      });
    }

    const characterChatCaptureOrchestrator = createCharacterChatCaptureOrchestrator();

    async function sendCharacterChat(){
      const input = $("characterChatInput");
      const btn = $("sendCharacterChatBtn");
      const text = String(input?.value || "").trim();
      if(!text) return;
      const card = getActiveCharacterCard();
      if(!card){
        alert("请先选择一个角色卡");
        return;
      }
      const history = getCharacterChatHistory();
      setCharacterChatHistory([...history, { role:"user", content:text, at:new Date().toISOString() }]);
      const characterTrainingIntent = classifyCharacterTrainingIntent(text);
      if(characterTrainingIntent.action === "start_training_session"){
        startTrainingSession(getTodayTrainingSessionDayIndex());
      }else if(characterTrainingIntent.action === "finish_training_session"){
        finishTrainingSession({ save:true });
      }else if(characterTrainingIntent.action === "discard_training_session"){
        finishTrainingSession({ save:false });
      }
      if(input) input.value = "";
      if(btn) btn.disabled = true;
      const pendingPlanReply = handlePendingPlanReconciliationChatReply(text);
      if(pendingPlanReply?.handled){
        setRecordProtocolLastDebug({
          rawModelOutput:"",
          reply:pendingPlanReply.reply,
          record_candidates:[],
          protocolOutput:null,
          engineResult:{ decisions:[] },
          engineDecisions:[],
          aiCandidateCount:0,
          usedProtocolLocalFallback:false,
          rejected_candidates:[],
          parseError:"",
          processResult:{ writes:[], pending:[], ignored:[] },
          deterministicCaptureResult:{ status:"plan_reconciliation_reply" }
        });
        setCharacterChatHistory([...getCharacterChatHistory(), { role:"assistant", content:pendingPlanReply.reply || "已处理。", at:new Date().toISOString() }]);
        if(btn) btn.disabled = false;
        return;
      }
      try{
        const coachResult = await callCharacterChat(text);
        const capture = characterChatCaptureOrchestrator.runSuccess(text, coachResult);
        setRecordProtocolLastDebug(capture.debug);
        setCharacterChatHistory([...getCharacterChatHistory(), { role:"assistant", content:capture.reply || "（没有返回内容）", at:new Date().toISOString() }]);
      }catch(err){
        const capture = characterChatCaptureOrchestrator.runFailure(text, err);
        if(/^发送失败/.test(capture.reply)){
          console.error(err);
        }
        setRecordProtocolLastDebug(capture.debug);
        setCharacterChatHistory([...getCharacterChatHistory(), { role:"assistant", content:capture.reply, at:new Date().toISOString() }]);
      }finally{
        if(btn) btn.disabled = false;
      }
    }

    function getAiFeedbackHistory(){
      const list = safeJsonParse(localStorage.getItem(AI_FEEDBACK_HISTORY_KEY) || "[]", []);
      return Array.isArray(list) ? list : [];
    }

    function saveAiFeedback(feedback, meta = {}){
      const activeCharacterCard = getActiveCharacterCard();
      const item = {
        type: feedback?.type || "coach_feedback",
        title: feedback?.title || "AI 教练",
        message: cleanAiDisplayText(feedback?.message || feedback?.coach_message || feedback?.summary || ""),
        meta: activeCharacterCard ? { ...meta, characterCard:{ id:activeCharacterCard.id, name:activeCharacterCard.name } } : meta,
        createdAt: new Date().toISOString()
      };
      localStorage.setItem(AI_LAST_FEEDBACK_KEY, JSON.stringify(item));
      const list = getAiFeedbackHistory();
      list.unshift(item);
      localStorage.setItem(AI_FEEDBACK_HISTORY_KEY, JSON.stringify(list.slice(0, 50)));
      appendAiCoachOutputToCharacterChat({ ...feedback, title:item.title, message:item.message, type:item.type }, item.meta);
      queueAutoSync("AI 反馈更新");
      return item;
    }

    function getAiLastFeedback(){
      return safeJsonParse(localStorage.getItem(AI_LAST_FEEDBACK_KEY) || "null", null);
    }

    function getAiPetState(){
      return {
        visible:true,
        muted:false,
        collapsed:false,
        position:"right-bottom",
        lastBubbleAt:0,
        ...safeJsonParse(localStorage.getItem(AI_PET_STATE_KEY) || "{}", {})
      };
    }

    function setAiPetState(petState){
      localStorage.setItem(AI_PET_STATE_KEY, JSON.stringify({ ...getAiPetState(), ...(petState || {}) }));
    }

    let aiSettingsCollapsed = true;

    function isAiSettingsCollapsed(){
      return aiSettingsCollapsed;
    }

    function setAiSettingsCollapsed(collapsed){
      aiSettingsCollapsed = !!collapsed;
      updateAiSettingsCollapseUi();
    }

    function updateAiSettingsCollapseUi(){
      const body = $("aiSettingsBody");
      const btn = $("aiSettingsCollapseBtn");
      const collapsed = isAiSettingsCollapsed();
      if(body) body.classList.toggle("collapsed", collapsed);
      if(btn){
        btn.textContent = collapsed ? "展开" : "收起";
        btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
      }
    }

    function setCollapsibleCardState(btn, body, collapsed){
      if(body) body.classList.toggle("collapsed", collapsed);
      if(btn){
        btn.textContent = collapsed ? "展开" : "收起";
        btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
      }
    }

    function bindDefaultCollapsedCard(btnId, bodyId){
      const btn = $(btnId);
      const body = $(bodyId);
      if(!btn || !body) return;
      setCollapsibleCardState(btn, body, true);
      btn.onclick = () => {
        const collapsed = !body.classList.contains("collapsed");
        setCollapsibleCardState(btn, body, collapsed);
        if(!collapsed && bodyId === "exerciseLibraryBody") renderExerciseLibrary();
        if(!collapsed && bodyId === "planTemplateBody") window.PlanEditor?.refresh();
      };
    }

    function bindDefaultCollapsedCards(){
      bindDefaultCollapsedCard("exerciseLibraryCollapseBtn", "exerciseLibraryBody");

      bindDefaultCollapsedCard("planTemplateCollapseBtn", "planTemplateBody");
      bindDefaultCollapsedCard("cloudSyncCollapseBtn", "cloudSyncBody");
    }

    function updateAiPetVisibility(){
      const settings = getAiSettings();
      const pet = $("aiCoachPet");
      updateAiPetAvatar();
      if(!pet) return;
      const hasCharacterChat = !!getActiveCharacterCard();
      pet.classList.toggle("show", !!(settings.deskPetEnabled && (settings.enabled || hasCharacterChat)));
    }

    function showCoachBubble(message, priority = "normal", durationMs = 4000, options = {}){
      const text = cleanAiDisplayText(message);
      if(!text) return;
      const settings = getAiSettings();
      if(!options.force && (!settings.enabled || !settings.deskPetEnabled || !settings.bubbleEnabled || settings.quietMode)) return;
      const pet = $("aiCoachPet");
      const bubble = $("aiCoachBubble");
      if(!pet || !bubble) return;

      const state = getAiPetState();
      const now = Date.now();
      const canBypass = priority === "high" || priority === "risk" || options.force;
      if(!canBypass && now - Number(state.lastBubbleAt || 0) < AI_BUBBLE_MIN_INTERVAL){
        clearTimeout(aiPendingFeedbackTimer);
        aiPendingFeedbackTimer = setTimeout(() => {
          showCoachBubble(text, priority, durationMs, { ...options, force:true });
        }, AI_BUBBLE_MIN_INTERVAL - (now - Number(state.lastBubbleAt || 0)) + 50);
        return;
      }

      setAiPetState({ lastBubbleAt: now });
      updateAiPetVisibility();
      bubble.textContent = text;
      bubble.style.display = "block";
      requestAnimationFrame(() => bubble.classList.add("show"));
      pet.classList.add("talking");
      clearTimeout(aiBubbleHideTimer);
      aiBubbleHideTimer = setTimeout(() => {
        bubble.classList.remove("show");
        setTimeout(() => {
          if(!bubble.classList.contains("show")) bubble.style.display = "none";
        }, 240);
        pet.classList.remove("talking");
      }, Math.max(1500, durationMs || settings.bubbleDurationMs || 4000));
    }

    function updateAiSettingsUi(){
      const settings = getAiSettings();
      updateAiSettingsCollapseUi();
      const setBtn = (id, label, enabled) => {
        const btn = $(id);
        if(!btn) return;
        btn.textContent = `${label}：${enabled ? "开启" : "关闭"}`;
        btn.className = enabled ? "btn" : "btn-outline";
      };
      setBtn("aiEnabledBtn", "AI 教练", settings.enabled);
      setBtn("aiPetEnabledBtn", "桌宠反馈", settings.deskPetEnabled);
      setBtn("aiBubbleEnabledBtn", "聊天气泡", settings.bubbleEnabled);
      setBtn("aiQuietModeBtn", "安静模式", settings.quietMode);
      setBtn("aiAutoTrainingCaptureBtn", "训练自动记录", settings.autoTrainingCapture);
      setBtn("aiTrainingIntentTriggerBtn", "训练意图触发", settings.trainingIntentTrigger);
      const syncBtn = $("aiSyncKeyBtn");
      if(syncBtn){
        syncBtn.textContent = `同步key：${settings.syncApiKeyToCloud ? "开启" : "关闭"}`;
        syncBtn.className = settings.syncApiKeyToCloud ? "btn" : "btn-outline";
      }
      const fields = {
        aiApiMode: settings.apiMode,
        aiApiBaseUrl: settings.apiBaseUrl,
        aiProxyUrl: settings.proxyUrl,
        aiApiKey: settings.apiKey,
        aiModel: settings.model,
        aiFeedbackLength: settings.feedbackLength,
        aiCoachTone: settings.coachTone
      };
      Object.entries(fields).forEach(([id, value]) => {
        const el = $(id);
        if(el && el.value !== String(value || "")) el.value = String(value || "");
      });
      document.querySelectorAll(".ai-direct-field").forEach((el) => {
        el.style.display = settings.apiMode === "direct" ? "" : "none";
      });
      document.querySelectorAll(".ai-proxy-field").forEach((el) => {
        el.style.display = settings.apiMode === "proxy" ? "" : "none";
      });
      const status = $("aiSettingsStatus");
      if(status){
        const ready = settings.apiMode === "proxy" ? !!settings.proxyUrl : !!settings.apiKey;
        const activeCharacterCard = getActiveCharacterCard();
        const roleText = activeCharacterCard ? ` · 角色：${activeCharacterCard.name}` : "";
        status.textContent = settings.enabled
          ? `AI 状态：已开启 · ${ready ? "接口已填写" : "等待填写接口"}${roleText}`
          : `AI 状态：已关闭${roleText}`;
      }
      renderRecordProtocolUi();
    }

    function collectAiSettingsFromUi(){
      const current = getAiSettings();
      return normalizeAiSettings({
        ...current,
        apiMode: $("aiApiMode")?.value || current.apiMode,
        apiBaseUrl: $("aiApiBaseUrl")?.value || current.apiBaseUrl,
        proxyUrl: $("aiProxyUrl")?.value || "",
        apiKey: $("aiApiKey")?.value || "",
        model: $("aiModel")?.value || current.model,
        feedbackLength: $("aiFeedbackLength")?.value || current.feedbackLength,
        coachTone: $("aiCoachTone")?.value || current.coachTone
      });
    }

    function buildAiCoachSystemPrompt(settings, characterCard = null){
      const toneMap = {
        direct_warm:"语气直接但温暖，像认真负责的教练。",
        strict:"语气更严格，强调执行力和动作质量。",
        gentle:"语气温和，更多鼓励，少批评。",
        funny:"语气轻松一点，但不要油腻，不要卖萌过度。"
      };
      const lines = [
        "你是一个真实的中文健身教练，负责给用户提供训练反馈、鼓励和计划调整建议。",
        "用户目标以增肌、增重、提升引体向上、改善上肢体型为主。",
        "你说话要像真人教练，不要像客服。语气直接、简短、有鼓励，但不要过度夸张。",
        "训练中即时反馈必须短，不超过 60 个中文字符，除非任务要求详细分析。",
        "如果发现睡眠不足、疼痛、过度训练、动作风险，要优先提醒安全和恢复。",
        "不要编造用户没有提供的数据。不要给医疗诊断；疼痛持续时建议停止相关动作并咨询专业人士。",
        toneMap[settings.coachTone] || toneMap.direct_warm,
        "必须返回合法 JSON，不要返回 Markdown、代码块、表格或接口原始响应。",
        "不要输出 id/object/model/choices/reasoning_content 等接口字段。",
        "如果启用了角色卡，只把人物性格、口吻和关系感写进 message/summary/coach_message/recovery 等面向用户的中文字段；JSON 键名和结构必须保持任务要求。"
      ];
      const cardBlock = characterCardPromptBlock(characterCard);
      if(cardBlock) lines.push(cardBlock);
      return lines.join("\n");
    }

    function buildAiCoachUserPrompt(task, payload, settings){
      const formats = {
        exercise_completed: '{"type":"exercise_completed","title":"动作完成","message":"","priority":"normal","durationMs":3000}',
        day_complete: '{"type":"day_complete","title":"今日训练完成","message":"","praise":"","warning":"","recovery":"","durationMs":5000}',
        weekly_analysis: '{"type":"weekly_analysis","title":"本周教练反馈","summary":"","progress":[],"problems":[],"next_week_advice":[],"coach_message":""}',
        next_week_plan: '{"type":"next_week_plan","title":"下周训练计划","plan":{"version":1,"days":[]},"changes":[],"reason":""}',
        daily_adjust: '{"type":"daily_adjust","title":"今日训练调整","mode":"normal","message":"","adjustedItems":[],"warnings":[],"recovery":""}',
        natural_language_log: '{"type":"natural_language_log","formPatch":{},"confidence":"medium","missingFields":[],"message":""}',
        trend_analysis: '{"type":"trend_analysis","title":"AI 趋势观察","observations":[],"risks":[],"suggestions":[],"coach_message":""}',
        late_night_sleep_reminder: '{"type":"late_night_sleep_reminder","title":"深夜睡觉提醒","message":"","priority":"high","recovery":"","durationMs":7000}',
        test_connection: '{"type":"test_connection","title":"连接测试","message":"AI 教练连接成功。"}'
      };
      const taskRules = {
        exercise_completed: "如果 payload.encouragementContext 存在，可以结合计数器、今日体重、今日睡眠和当天计划进度给一句短鼓励；不要机械复述所有数据。",
        day_complete: "结合 payload.encouragementContext 的计数器、今日体重、今日睡眠、当天完成情况给收尾建议；睡眠差或体重持续偏低时优先提醒恢复和进食。",
        daily_adjust: [
          "今日调整必须真的改变训练：adjustedItems 不能完整照抄原 items；至少减少、替换或重排 1 个动作。",
          "adjustedItems 只放最终执行动作文本数组，不要放对象、解释、原始计划或 Markdown。",
          "message 用角色语气直接说明今天怎么练；不要说“输出 JSON”“任务要求”“角色卡”。",
          "如果器材不足，必须按可用器材替换动作；如果睡眠差、能量累、明显酸痛或只有 20 分钟，必须降低训练量。",
          "必须严格遵守 payload.state.gear：gear=只有弹力绳时，adjustedItems 里禁止出现哑铃、杠铃、单杠、引体向上、离心引体、dumbbell、barbell、pull-up；所有划船、弯举、推举、下拉都要改为弹力绳版本。",
          "gear=只有哑铃时，adjustedItems 里禁止出现弹力绳、弹力带、阻力带、单杠、引体向上、离心引体；下拉/引体类改为哑铃划船类。",
          "gear=无器械时，adjustedItems 里禁止出现哑铃、弹力绳、弹力带、阻力带、杠铃、单杠、引体向上；只能保留徒手训练、拉伸、核心训练。"
        ].join("\n"),
        weekly_analysis: "面向用户的字段保留角色口吻，但不要把推理过程、任务说明或 JSON 要求写进内容。",
        next_week_plan: "plan.days 必须是可执行的新计划；changes 说明具体改了什么，不要只返回“保留当前计划”。",
        natural_language_log: [
          "只返回能填入表单的 formPatch 和一句自然提示，不要展示解析过程。",
          "字段必须严格归类：pullupBest=引体向上单组最高次数；pullupTotal=本周/当天/本次引体向上总次数、总量、累计、合计。",
          "遇到类似‘做了19个引体向上，最高一组6个’时，必须返回 pullupTotal:'19'，pullupBest:'6'；绝不能把总量数字填入最高一组。",
          "‘最高一组/单组最高/最多一组’附近的数字才填 pullupBest；‘总量/总共/合计/累计/一共/做了X个引体向上’附近的数字填 pullupTotal。",
          "weight1 到 weight7 分别代表周一到周日；看到‘周四体重56kg’必须填 weight4:'56'，不能填到 weight1 或第一个空格。",
          "如果一句话后半句用‘然后/当天/那天/晚上/还’承接前一个周几，要继承前一个周几。例如‘周四体重56kg，然后晚上吃火锅’的饮食应写成‘周四晚上吃火锅’。",
          "diet=饮食执行情况，只填吃饭、蛋白、主食、碳水、热量、加餐、胃口等饮食相关内容；不要把体重、睡眠、休息日整句复制进来。",
          "status=本周状态，只填疲劳、精神、恢复、酸痛、发力感、训练表现、身体状态、睡眠好坏等状态内容。",
          "notes=备注，只填器材限制、出差、加班、没练/跳过、休息日、特殊安排、补充说明等其他备注。",
          "如果用户明确写了‘饮食/本周状态/备注’标签，要按标签后面的内容分别填入对应字段，不能混到同一栏。",
          "先理解整句上下文再决定字段，只填用户明确提供的字段；不确定就留空，不要猜。"
        ].join("\n"),
        trend_analysis: [
          "必须优先基于 payload.trendContext、payload.calendarDailyLogs 与 payload.recentWeeklyRecords：这是训练日历和已保存周记录中近三个月的真实训练、体重、睡眠和备注数据。",
          "必须分别总结饮食、体重、睡眠、训练记录；训练记录要同时参考日历记录和已保存周记录；至少引用 2 个具体数字、日期范围或完成率。",
          "不要用“记录越完整趋势越准”“需要补齐记录”这类模板空话替代分析；数据不足时要明确指出是哪类数据不足。",
          "如果 payload.activeCharacterCard 存在，observations/risks/suggestions/coach_message 的中文表达必须带入角色卡的性格和说话方式，但不要写“角色卡”三个字给用户看。",
          "只给趋势观察和建议，不要展示推理过程或接口字段。"
        ].join("\n"),
        late_night_sleep_reminder: "现在已经超过 01:30；用角色卡口吻提醒用户立刻收尾睡觉，语气坚定但关心；不要安排训练，不要展开分析；不超过 80 个中文字符，可以补一句明天再练。",
        test_connection: "只返回连接成功消息。"
      };
      return [
        `任务类型：${task}`,
        `反馈长度：${settings.feedbackLength}`,
        "用户当前数据：",
        JSON.stringify(payload || {}, null, 2),
        "输出要求：必须返回 JSON；不要 Markdown；不要代码块；不要解释 JSON 外内容；不要输出接口原始响应字段。",
        "所有面向用户的中文内容要像真实中文健身教练。如果 payload.activeCharacterCard 存在，要参考该角色卡的人物性格和说话方式，但训练建议仍然专业、清楚、可执行。",
        taskRules[task] || "",
        `返回格式参考：${formats[task] || "{}"}`
      ].filter(Boolean).join("\n");
    }

    const LOCAL_COACH_LINES = {
      exercise_completed:["可以，这组完成得不错。","很好，继续稳住动作质量。","这个动作拿下了，下一项别急。","做得好，后面保持节奏。","主项之后别乱冲，动作干净更重要。"],
      main_lift_completed:["主项完成了，今天训练已经有质量了。","这组很关键，今天的训练主线立住了。","可以，核心动作拿下，后面做补强就行。"],
      half_done:["训练已经过半，后面保持质量。","前半段做得不错，后面别乱赶。","主项差不多完成了，剩下动作稳住。"],
      day_complete:["今天训练闭环了，做得很好。","主项和补强都完成了，这次训练很完整。","今天可以收工，接下来重点是吃和睡。"]
    };

    function pickLocalCoachLine(bucket){
      const arr = LOCAL_COACH_LINES[bucket] || LOCAL_COACH_LINES.exercise_completed;
      return arr[Math.floor(Math.random() * arr.length)] || "继续稳住动作质量。";
    }

    function getFallbackCoachFeedback(task, payload = {}){
      if(task === "exercise_completed"){
        const percent = Number(payload.progressPercent || 0);
        const bucket = percent >= 100 ? "day_complete" : percent >= 50 ? "half_done" : "exercise_completed";
        return { type:"exercise_completed", title:"动作完成", message:pickLocalCoachLine(bucket), priority:"normal", durationMs:3000 };
      }
      if(task === "day_complete"){
        return { type:"day_complete", title:"今日训练完成", message:"今天训练闭环了。接下来吃和睡要跟上，不然刺激就浪费了。", praise:"执行力不错。", warning:"不建议额外加练，先保证恢复。", recovery:"训练后补蛋白和主食。", durationMs:5000 };
      }
      if(task === "weekly_analysis"){
        return { type:"weekly_analysis", title:"本周教练反馈", summary:"本周记录已整理。重点看完成率、体重趋势和恢复是否稳定。", progress:["能完成的训练先保持节奏","打卡数据已经可以用于复盘"], problems:["饮食和睡眠字段不完整时，判断会偏保守"], next_week_advice:["下周训练量先别大幅增加","每天把主食和蛋白补稳","睡眠不足日降低强度"], coach_message:"方向先稳住，别急着堆量，把吃、睡、动作质量做好。" };
      }
      if(task === "next_week_plan"){
        const current = getPlanTemplate();
        return { type:"next_week_plan", title:"下周训练计划", plan:current, changes:["保留当前计划结构"], reason:"当前没有可用 AI 接口，先保留现有计划，建议按本周反馈小幅调整。" };
      }
      if(task === "daily_adjust"){
        const day = getPlanDays()[activePlanDay] || { items:[] };
        return { type:"daily_adjust", title:"今日训练调整", mode:"reduced", message:"今天按状态保守一点，保留主项，训练量减少约三成。", adjustedItems:(day.items || []).slice(0, Math.max(3, Math.ceil((day.items || []).length * .65))), warnings:["不要做到力竭","有明显疼痛就停止相关动作"], recovery:"训练后补蛋白，今晚尽量早点睡。" };
      }
      if(task === "late_night_sleep_reminder"){
        return { type:"late_night_sleep_reminder", title:"深夜睡觉提醒", message:"已经超过 1 点半了，该睡觉了。训练和增肌都要靠恢复，手机放下，明天再练。", priority:"high", recovery:"现在先睡，明天状态会更稳。", durationMs:7000 };
      }
      if(task === "natural_language_log"){
        return parseNaturalLogFallback(payload.text || "");
      }
      if(task === "trend_analysis"){
        return buildLocalTrendAnalysis(payload);
      }
      return { type:task, title:"AI 教练", message:"AI 教练连接成功。" };
    }

    function extractJsonFromText(text){
      const raw = stripMarkdownFences(String(text || "").trim());
      if(!raw) return null;
      try{ return JSON.parse(raw); }catch(e){}
      const start = raw.indexOf("{");
      const end = raw.lastIndexOf("}");
      if(start >= 0 && end > start){
        try{ return JSON.parse(raw.slice(start, end + 1)); }catch(e){}
      }
      return null;
    }

    function stripMarkdownFences(text){
      let raw = String(text || "").trim();
      raw = raw.replace(/^```(?:json|javascript|js|text|markdown)?\s*/i, "").replace(/\s*```$/i, "").trim();
      return raw;
    }

    function cleanAiDisplayText(text){
      return stripMarkdownFences(text)
        .replace(/```[\s\S]*?```/g, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
    }

    function readContentBlocks(content){
      if(typeof content === "string") return content;
      if(Array.isArray(content)){
        return content.map((part) => {
          if(typeof part === "string") return part;
          return readContentBlocks(part);
        }).join("").trim();
      }
      if(content && typeof content === "object"){
        if(typeof content.text === "string") return content.text;
        if(typeof content.output_text === "string") return content.output_text;
        if(typeof content.content === "string" || Array.isArray(content.content)) return readContentBlocks(content.content);
        if(typeof content.message === "string") return content.message;
      }
      return "";
    }

    function extractAssistantContentFromApiResponse(json){
      if(!json || typeof json !== "object") return "";
      if(Array.isArray(json.choices)){
        const choice = json.choices[0] || {};
        const message = choice.message || choice.delta || {};
        return (
          readContentBlocks(message.content).trim() ||
          readContentBlocks(message.reasoning_content).trim() ||
          readContentBlocks(choice.text).trim() ||
          readContentBlocks(choice.content).trim()
        );
      }
      if(typeof json.output_text === "string") return json.output_text.trim();
      if(Array.isArray(json.output)) return readContentBlocks(json.output).trim();
      if(json.data && typeof json.data === "object"){
        const nested = extractAssistantContentFromApiResponse(json.data);
        if(nested) return nested;
      }
      if(typeof json.message === "string") return json.message.trim();
      if(typeof json.content === "string") return json.content.trim();
      if(typeof json.reply === "string") return json.reply.trim();
      if(typeof json.data?.message === "string") return json.data.message.trim();
      return "";
    }

    function extractAiResponseErrorMessage(value){
      if(!value || typeof value !== "object") return "";
      const directError = value.error;
      if(typeof directError === "string") return directError.trim();
      if(directError && typeof directError === "object"){
        return String(directError.message || directError.error || directError.type || "").trim();
      }
      if(value.data && typeof value.data === "object") return extractAiResponseErrorMessage(value.data);
      if(value.result && typeof value.result === "object") return extractAiResponseErrorMessage(value.result);
      return "";
    }

    function createAiResponseError(value){
      const message = extractAiResponseErrorMessage(value) || "未知 API 错误";
      const err = new Error(`AI API 错误：${message}`);
      try{
        err.rawResponsePreview = summarizeRecordProtocolDebugText(JSON.stringify(value), 800).text;
      }catch(_err){
        err.rawResponsePreview = "";
      }
      err.responseKeys = value && typeof value === "object" ? Object.keys(value).slice(0, 12) : [];
      return err;
    }

    function unwrapAiCoachEnvelope(value){
      if(!value || typeof value !== "object") return value;
      if(Array.isArray(value.choices)){
        const content = extractAssistantContentFromApiResponse(value);
        return content ? extractJsonFromText(content) : null;
      }
      if(typeof value.data === "string"){
        const parsed = extractJsonFromText(value.data);
        if(parsed) return parsed;
      }
      if(value.data && typeof value.data === "object"){
        const unwrapped = unwrapAiCoachEnvelope(value.data);
        if(unwrapped && typeof unwrapped === "object") return unwrapped;
      }
      if(value.result && typeof value.result === "object") return unwrapAiCoachEnvelope(value.result);
      if(value.output && typeof value.output === "object") return unwrapAiCoachEnvelope(value.output);
      if(typeof value.message === "string"){
        const parsed = extractJsonFromText(value.message);
        if(parsed) return parsed;
      }
      return value;
    }

    function normalizeCharacterModelOutputText(value){
      if(typeof value === "string") return value.trim();
      if(!value || typeof value !== "object") return "";
      if(Array.isArray(value)) return readContentBlocks(value).trim();
      if(Array.isArray(value.choices)) return extractAssistantContentFromApiResponse(value);
      if(typeof value.output_text === "string") return value.output_text.trim();
      if(value.data && typeof value.data === "object"){
        const nested = normalizeCharacterModelOutputText(value.data);
        if(nested) return nested;
      }
      if(value.result && typeof value.result === "object"){
        const nested = normalizeCharacterModelOutputText(value.result);
        if(nested) return nested;
      }
      if(value.output && typeof value.output === "object"){
        const nested = normalizeCharacterModelOutputText(value.output);
        if(nested) return nested;
      }
      if(Array.isArray(value.record_candidates) || Object.prototype.hasOwnProperty.call(value, "reply")){
        return JSON.stringify({
          reply: String(value.reply || value.message || value.content || ""),
          record_candidates: Array.isArray(value.record_candidates) ? value.record_candidates : []
        });
      }
      if(typeof value.message === "string") return value.message.trim();
      if(typeof value.content === "string") return value.content.trim();
      if(typeof value.data === "string") return value.data.trim();
      return "";
    }

    function normalizeChatReplyText(value){
      let text = "";
      if(typeof value === "string"){
        text = value;
      }else if(value && typeof value === "object"){
        text = extractAssistantContentFromApiResponse(value);
        if(!text && (value.message || value.content || value.reply)){
          text = String(value.message || value.content || value.reply || "");
        }
      }
      text = stripMarkdownFences(text);
      const parsed = extractJsonFromText(text);
      if(parsed && typeof parsed === "object"){
        if(Array.isArray(parsed.choices)) return normalizeChatReplyText(parsed);
        const nested = parsed.message || parsed.content || parsed.reply || parsed.text || parsed.coach_message;
        if(typeof nested === "string") return stripMarkdownFences(nested);
      }
      return cleanAiDisplayText(text);
    }

    function planItemsSignature(items){
      return normalizePlanItemsList(items).map((item) => item.replace(/[^\w\u4e00-\u9fff]+/g, "").toLowerCase()).join("|");
    }

    function reduceTrainingVolumeText(item, state = {}){
      let text = String(item || "");
      const needsReduction = /20分钟|差|累|明显/.test(`${state.time || ""}${state.sleep || ""}${state.energy || ""}${state.soreness || ""}`);
      if(!needsReduction) return text;
      text = text.replace(/6组/g, "4组").replace(/5组/g, "3组").replace(/4组/g, "3组").replace(/3组/g, "2组");
      text = text.replace(/做到力竭|接近力竭/g, "保留 2 次余力");
      return text;
    }

    function getGearForbiddenPattern(gear){
      const normalizedGear = String(gear || "").trim();
      if(normalizedGear === "只有弹力绳"){
        return /哑铃|杠铃|壶铃|单杠|引体向上|离心引体|dumbbell|barbell|kettlebell|pull[\s-]*up|chin[\s-]*up|db/i;
      }
      if(normalizedGear === "只有哑铃"){
        return /弹力绳|弹力带|阻力带|拉力绳|单杠|引体向上|离心引体|band|resistance[\s-]*band|pull[\s-]*up|chin[\s-]*up/i;
      }
      if(normalizedGear === "无器械"){
        return /哑铃|弹力绳|弹力带|阻力带|拉力绳|杠铃|壶铃|单杠|器械|引体向上|离心引体|dumbbell|barbell|kettlebell|band|resistance[\s-]*band|pull[\s-]*up|chin[\s-]*up|db/i;
      }
      return null;
    }

    function hasUnavailableGearForState(item, state = {}){
      const pattern = getGearForbiddenPattern(state.gear);
      return !!(pattern && pattern.test(String(item || "")));
    }

    function fallbackItemForGear(item, state = {}){
      const gear = String(state.gear || "").trim();
      const text = String(item || "");
      if(!gear || gear === "完整") return text;
      if(gear === "只有弹力绳"){
        if(/卧推|俯卧撑|胸推|胸/.test(text)) return "弹力绳胸推 3组 × 12–15次";
        if(/飞鸟|夹胸/.test(text)) return "弹力绳夹胸 3组 × 12–15次";
        if(/肩推|推举/.test(text)) return "弹力绳肩推 3组 × 10–12次";
        if(/侧平举|前平举/.test(text)) return "弹力绳侧平举 3组 × 15次";
        if(/划船|背|引体向上|离心引体|下拉/.test(text)) return "弹力绳划船 4组 × 15次";
        if(/面拉|反向飞鸟|后肩/.test(text)) return "弹力绳面拉 3组 × 15–20次";
        if(/弯举|二头|锤式/.test(text)) return "弹力绳弯举 3组 × 12–15次";
        if(/臂屈伸|三头|下压/.test(text)) return "弹力绳下压 3组 × 12–15次";
        if(/深蹲|腿/.test(text)) return "弹力绳深蹲 3组 × 15次";
        if(/硬拉|罗马尼亚/.test(text)) return "弹力绳罗马尼亚硬拉 3组 × 12次";
        if(/提踵|小腿/.test(text)) return "弹力绳提踵 3组 × 15–20次";
      }
      if(gear === "只有哑铃"){
        if(/下拉|引体向上|离心引体|划船/.test(text)) return "单臂哑铃划船 4组 × 每侧12次";
        if(/面拉|反向飞鸟|后肩/.test(text)) return "俯身反向飞鸟 3组 × 15次";
        if(/弯举|二头|锤式/.test(text)) return "哑铃弯举 3组 × 12次";
        if(/臂屈伸|三头|下压/.test(text)) return "过顶哑铃臂屈伸 3组 × 12–15次";
        if(/胸推|卧推|胸/.test(text)) return "哑铃地板卧推 3组 × 12–15次";
        if(/深蹲|腿/.test(text)) return "哑铃杯式深蹲 3组 × 12–15次";
        if(/硬拉|罗马尼亚/.test(text)) return "哑铃罗马尼亚硬拉 3组 × 12次";
      }
      if(gear === "无器械"){
        if(/卧推|胸推|胸|俯卧撑/.test(text)) return "俯卧撑 3组 × 8–15次（保留 2 次余力）";
        if(/肩推|推举/.test(text)) return "下犬式俯卧撑 3组 × 6–10次";
        if(/划船|背|下拉|引体向上|离心引体/.test(text)) return "俯身 Y-T-W 3组 × 10次";
        if(/侧平举|前平举|飞鸟|面拉|后肩/.test(text)) return "徒手肩部小幅侧平举 2组 × 20次";
        if(/弯举|臂屈伸|二头|三头|锤式/.test(text)) return "窄距俯卧撑 2组 × 8–12次";
        if(/深蹲|腿/.test(text)) return "徒手深蹲 3组 × 15–20次";
        if(/硬拉|罗马尼亚/.test(text)) return "臀桥 3组 × 15次";
        if(/提踵|小腿/.test(text)) return "徒手提踵 3组 × 20次";
      }
      return text;
    }

    function getSafeGearFallbackItems(state = {}, originalItems = []){
      const gear = String(state.gear || "").trim();
      if(gear === "只有弹力绳"){
        return [
          "弹力绳划船 4组 × 15次",
          "弹力绳高位下拉 3组 × 12–15次",
          "弹力绳面拉 3组 × 15–20次",
          "弹力绳弯举 3组 × 12–15次"
        ];
      }
      if(gear === "只有哑铃"){
        return [
          "单臂哑铃划船 4组 × 每侧12次",
          "俯身反向飞鸟 3组 × 15次",
          "哑铃弯举 3组 × 12次",
          "过顶哑铃臂屈伸 3组 × 12–15次"
        ];
      }
      if(gear === "无器械"){
        return [
          "俯身 Y-T-W 3组 × 10次",
          "俯卧背部挺身 3组 × 12–15次",
          "俯卧撑 3组 × 8–15次（保留 2 次余力）",
          "平板支撑 3组 × 45秒"
        ];
      }
      return normalizePlanItemsList(originalItems).slice(0, 4);
    }

    function sanitizeDailyAdjustItemsForGear(items, state = {}, originalItems = []){
      const sourceItems = normalizePlanItemsList(items || []);
      const sanitized = [];
      const addSafe = (candidate) => {
        let next = reduceTrainingVolumeText(adaptItemForGear(candidate, state), state);
        if(hasUnavailableGearForState(next, state)){
          next = reduceTrainingVolumeText(fallbackItemForGear(candidate, state), state);
        }
        if(!next || hasUnavailableGearForState(next, state)) return;
        if(!sanitized.some((item) => item.replace(/\s+/g, "") === next.replace(/\s+/g, ""))){
          sanitized.push(next);
        }
      };
      sourceItems.forEach(addSafe);
      if(!sanitized.length){
        getSafeGearFallbackItems(state, originalItems).forEach(addSafe);
      }
      return normalizePlanItemsList(sanitized);
    }

    function adaptItemForGear(item, state = {}){
      const gear = String(state.gear || "");
      let text = String(item || "");
      if(gear === "完整" || !gear) return text;
      if(gear === "无器械"){
        if(/哑铃地板卧推|哑铃卧推/.test(text)) return "俯卧撑 3组 × 8–15次（保留 2 次余力）";
        if(/哑铃飞鸟/.test(text)) return "宽距俯卧撑 2组 × 10–15次";
        if(/哑铃肩推|肩推/.test(text)) return "下犬式俯卧撑 3组 × 6–10次";
        if(/侧平举|前平举/.test(text)) return "徒手肩部小幅侧平举 2组 × 20次";
        if(/单臂哑铃划船|俯身双哑铃划船|哑铃划船|弹力绳划船|划船/.test(text)) return "俯身 Y-T-W 3组 × 10次";
        if(/弹力绳高位下拉|弹力绳下拉|引体向上|离心引体/.test(text)) return "俯卧背部挺身 3组 × 12–15次";
        if(/弯举|臂屈伸/.test(text)) return "窄距俯卧撑 2组 × 8–12次";
        if(/杯式深蹲|罗马尼亚硬拉/.test(text)) return "徒手深蹲 3组 × 15–20次";
      }
      if(gear === "只有哑铃"){
        if(/弹力绳高位下拉|弹力绳下拉|高位下拉|引体向上|离心引体/.test(text)) return "单臂哑铃划船 4组 × 每侧12次";
        if(/弹力绳划船/.test(text)) return "俯身双哑铃划船 3组 × 12–15次";
        if(/弹力绳面拉/.test(text)) return "俯身反向飞鸟 3组 × 15次";
        if(/引体向上|离心引体/.test(text)) return "单臂哑铃划船 4组 × 每侧12次";
      }
      if(gear === "只有弹力绳"){
        if(/哑铃地板卧推|哑铃卧推/.test(text)) return "弹力绳胸推 4组 × 12–15次";
        if(/哑铃飞鸟/.test(text)) return "弹力绳夹胸 3组 × 12–15次";
        if(/哑铃肩推|肩推/.test(text)) return "弹力绳肩推 3组 × 10–12次";
        if(/侧平举|前平举/.test(text)) return "弹力绳侧平举 3组 × 15次";
        if(/引体向上|离心引体|高位下拉|下拉/.test(text)) return "弹力绳高位下拉 3组 × 12–15次";
        if(/单臂哑铃划船|俯身双哑铃划船|哑铃划船|划船/.test(text)) return "弹力绳划船 4组 × 15次";
        if(/俯身反向飞鸟|反向飞鸟|面拉/.test(text)) return "弹力绳面拉 3组 × 15–20次";
        if(/弯举|锤式/.test(text)) return "弹力绳弯举 3组 × 12–15次";
        if(/臂屈伸/.test(text)) return "弹力绳下压 3组 × 12–15次";
        if(/杯式深蹲/.test(text)) return "弹力绳深蹲 3组 × 15次";
        if(/罗马尼亚硬拉|硬拉/.test(text)) return "弹力绳罗马尼亚硬拉 3组 × 12次";
      }
      return text;
    }

    function buildLocalDailyAdjustment(day, state = {}){
      const original = normalizePlanItemsList(day?.items || []);
      const needsReduction = /20分钟|差|累|明显/.test(`${state.time || ""}${state.sleep || ""}${state.energy || ""}${state.soreness || ""}`);
      const targetCount = String(state.time || "").includes("20")
        ? Math.min(4, original.length)
        : needsReduction
          ? Math.max(3, Math.ceil(original.length * 0.65))
          : Math.max(3, Math.min(original.length, Math.ceil(original.length * 0.8)));
      let adjusted = sanitizeDailyAdjustItemsForGear(original, state, original);
      adjusted = normalizePlanItemsList(adjusted).slice(0, Math.max(1, targetCount));
      if(planItemsSignature(adjusted) === planItemsSignature(original)){
        adjusted = normalizePlanItemsList([
          ...adjusted.slice(0, Math.max(1, adjusted.length - 1)),
          "全身轻拉伸 5–8分钟"
        ]);
      }
      return {
        type:"daily_adjust",
        title:"今日训练调整",
        mode: needsReduction ? "reduced" : "adjusted",
        message: needsReduction ? "今天先降一档，保留主项和动作质量。" : "今天做小幅调整，别照搬原计划硬冲。",
        adjustedItems: adjusted,
        warnings: ["不要做到力竭", "有明显疼痛就停止相关动作"],
        recovery: "训练后补蛋白和主食，今晚尽量早点睡。"
      };
    }

    function normalizeDailyAdjustResponse(data, payload = {}){
      const day = {
        day: payload.dayName || "",
        focus: payload.focus || "",
        items: normalizePlanItemsList(payload.items || [])
      };
      const fallback = buildLocalDailyAdjustment(day, payload.state || {});
      const next = data && typeof data === "object" ? { ...data } : {};
      next.type = "daily_adjust";
      next.title = String(next.title || "今日训练调整");
      next.message = cleanAiDisplayText(next.message || next.coach_message || fallback.message || "");
      next.mode = String(next.mode || fallback.mode || "adjusted");
      const rawAdjustedItems = normalizePlanItemsList(next.adjustedItems || next.items || next.planItems);
      next.adjustedItems = sanitizeDailyAdjustItemsForGear(rawAdjustedItems, payload.state || {}, day.items);
      next.warnings = Array.isArray(next.warnings) ? next.warnings.map((item) => cleanAiDisplayText(normalizePlanItemText(item))).filter(Boolean) : [];
      next.recovery = cleanAiDisplayText(next.recovery || "");
      const removedByGearGuard = rawAdjustedItems.length && next.adjustedItems.length !== rawAdjustedItems.length;
      const stillHasUnavailableGear = next.adjustedItems.some((item) => hasUnavailableGearForState(item, payload.state || {}));

      if(!next.adjustedItems.length || stillHasUnavailableGear || planItemsSignature(next.adjustedItems) === planItemsSignature(day.items)){
        next.adjustedItems = fallback.adjustedItems;
        next.mode = fallback.mode;
        next.message = next.message || fallback.message;
        next.warnings = Array.from(new Set([...(next.warnings || []), ...fallback.warnings]));
        next.recovery = next.recovery || fallback.recovery;
      }
      if(removedByGearGuard || String(payload.state?.gear || "") !== "完整"){
        const gearText = payload.state?.gear ? `已按“${payload.state.gear}”过滤不可用动作。` : "已按器材限制过滤不可用动作。";
        next.warnings = Array.from(new Set([gearText, ...(next.warnings || [])]));
      }
      return next;
    }

    function normalizeAiCoachResponseData(task, data, payload = {}){
      const unwrapped = unwrapAiCoachEnvelope(data);
      if(!unwrapped || typeof unwrapped !== "object") return null;
      if(task === "daily_adjust") return normalizeDailyAdjustResponse(unwrapped, payload);
      return unwrapped;
    }

    async function callAiCoach(task, payload, options = {}){
      const settings = getAiSettings();
      const activeCharacterCard = getActiveCharacterCard();
      const requestPayload = activeCharacterCard
        ? { ...(payload || {}), activeCharacterCard: characterCardPromptPayload(activeCharacterCard) }
        : payload;
      const fallback = getFallbackCoachFeedback(task, requestPayload);
      if(!settings.enabled && !options.force){
        return { ok:false, task, data:fallback, error:"AI 教练未开启" };
      }
      if(settings.apiMode === "direct" && !settings.apiKey){
        return { ok:false, task, data:fallback, error:"未配置 API Key" };
      }
      if(settings.apiMode === "proxy" && !settings.proxyUrl){
        return { ok:false, task, data:fallback, error:"未配置代理 URL" };
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 20000);
      try{
        let res;
        if(settings.apiMode === "proxy"){
          res = await fetch(settings.proxyUrl, {
            method:"POST",
            headers:{ "Content-Type":"application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              task,
              payload: requestPayload,
              settings:{
                model:settings.model,
                temperature:settings.temperature,
                maxTokens:settings.maxTokens,
                coachTone:settings.coachTone,
                feedbackLength:settings.feedbackLength,
                activeCharacterCard: activeCharacterCard ? characterCardPromptPayload(activeCharacterCard) : null,
                characterCardPrompt: characterCardPromptBlock(activeCharacterCard)
              }
            })
          });
        }else{
          res = await fetch(`${settings.apiBaseUrl.replace(/\/$/, "")}/chat/completions`, {
            method:"POST",
            headers:{
              "Content-Type":"application/json",
              "Authorization":`Bearer ${settings.apiKey}`
            },
            signal: controller.signal,
            body: JSON.stringify({
              model: settings.model || "deepseek-v4-flash",
              temperature: settings.temperature ?? 0.7,
              max_tokens: settings.maxTokens ?? 500,
              messages:[
                { role:"system", content:buildAiCoachSystemPrompt(settings, activeCharacterCard) },
                { role:"user", content:buildAiCoachUserPrompt(task, requestPayload, settings) }
              ],
              response_format:{ type:"json_object" }
            })
          });
        }
        if(!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const assistantContent = extractAssistantContentFromApiResponse(json);
        const parsedContent = assistantContent ? extractJsonFromText(assistantContent) : null;
        const data = normalizeAiCoachResponseData(task, parsedContent || json, payload);
        if(!data || typeof data !== "object") throw new Error("AI 返回不是合法 JSON");
        return { ok:true, task, data, raw: assistantContent || JSON.stringify(data) };
      }catch(err){
        console.error("AI 调用失败", err);
        return { ok:false, task, data:fallback, error:err.message || "AI 调用失败" };
      }finally{
        clearTimeout(timeout);
      }
    }

    function getPlanCheckSummaryJson(checks = getPlanChecks(), days = getPlanDays()){
      const totalItems = countTotalPlanItems(days);
      const completedItems = countCheckedItems(checks, days);
      return {
        totalItems,
        completedItems,
        completionRate: totalItems ? Math.round(completedItems / totalItems * 100) + "%" : "0%",
        days: days.map((day, dayIndex) => {
          const completed = (day.items || []).filter((_, itemIndex) => checks[`d${dayIndex}_i${itemIndex}`]);
          const missed = (day.items || []).filter((_, itemIndex) => !checks[`d${dayIndex}_i${itemIndex}`]);
          return {
            day: day.day || `第${dayIndex + 1}天`,
            weekday: inferPlanWeekday(day, dayIndex),
            focus: day.focus || "",
            completedCount: completed.length,
            totalCount: (day.items || []).length,
            completedItems: completed,
            missedItems: missed
          };
        })
      };
    }

    function buildCoachJsonPayload(sourceEntry = null){
      const data = sourceEntry || getForm();
      const weights = [data.weight1,data.weight2,data.weight3,data.weight4,data.weight5,data.weight6,data.weight7].map((v) => v || "");
      const checks = sourceEntry?.planChecksSnapshot || getPlanChecks();
      const days = getPlanDays();
      return {
        type:"weekly_training_feedback",
        version:1,
        weekLabel:data.weekLabel || "",
        body:{
          heightCm:"",
          target:"增肌增重",
          weights,
          averageWeightKg:data.avgWeight || calcAverage(weights) || "",
          averageSleep:data.avgSleep || "",
          latestSleep:data.latestSleep || "",
          trainingDays:data.trainingDays || "",
          pushupBest:data.pushupBest || "",
          pullupBest:data.pullupBest || "",
          pullupTotal:data.pullupTotal || "",
          diet:data.diet || "",
          status:data.status || "",
          notes:data.notes || ""
        },
        planCheckSummary:getPlanCheckSummaryJson(checks, days),
        dailyLogs:Object.values(getDailyLogs()).sort((a,b) => String(a.date || "").localeCompare(String(b.date || ""))),
        aiWeeklySummaryDraft: sourceEntry?.aiWeeklySummaryDraft || getCurrentAiWeeklySummaryDraft(),
        aiWeeklySummaries:getAiWeeklySummaries(),
        generatedAt:new Date().toISOString()
      };
    }

    function normalizeTrainingCountValue(value, options = {}){
      const raw = String(value ?? "").match(/(\d+(?:\.\d+)?)/);
      if(!raw) return "";
      const n = Number(raw[1]);
      const min = Number.isFinite(options.min) ? options.min : 0;
      const max = Number.isFinite(options.max) ? options.max : 999;
      if(!Number.isFinite(n) || n < min || n > max) return "";
      return String(Math.round(n));
    }

    function pickFirstCount(text, patterns, options = {}){
      const source = String(text || "");
      for(const pattern of patterns){
        const match = source.match(pattern);
        if(match){
          const value = normalizeTrainingCountValue(match[1], options);
          if(value) return value;
        }
      }
      return "";
    }

    function extractPullupMetricsFromNaturalText(text){
      const source = String(text || "").replace(/，/g, ",").replace(/。/g, ";").replace(/；/g, ";");
      const clauses = source.split(/[,;\n]+/).map((item) => item.trim()).filter(Boolean);
      const pullupWord = /引体(?:向上)?|pull[-\s]?ups?/i;
      const otherExerciseWord = /俯卧撑|深蹲|卧推|肩推|侧平举|弯举|卷腹|平板|臂屈伸|划船|硬拉|飞鸟|推举|深蹲|跑步|跳绳/;
      const bestWord = /最高一组|单组最高|一组最高|一组最多|最多一组|最好一组|单组|最高|最多/;
      const totalWord = /总量|总共|合计|总计|累计|一共|总数|总次数|共/;
      const result = {};
      let lastExercise = "";
      let pendingBestNoExercise = "";

      clauses.forEach((clause) => {
        const hasPullup = pullupWord.test(clause);
        const hasOtherExercise = otherExerciseWord.test(clause);
        const isPullupContext = hasPullup || (lastExercise === "pullup" && !hasOtherExercise);
        if(!isPullupContext){
          const looseBest = !hasOtherExercise ? pickFirstCount(clause, [
            /(?:最高一组|单组最高|一组最高|一组最多|最多一组|最好一组|单组|最高|最多)\s*(?:是|为|到|有|做了|做)?\s*(\d+(?:\.\d+)?)/,
            /(\d+(?:\.\d+)?)\s*(?:个|次)?\s*(?:最高一组|单组最高|一组最高|一组最多|最多一组|最好一组|单组)/
          ], { min:1, max:80 }) : "";
          if(looseBest) pendingBestNoExercise = looseBest;
          if(hasOtherExercise){
            lastExercise = "other";
            pendingBestNoExercise = "";
          }
          return;
        }

        const best = pickFirstCount(clause, [
          /(?:最高一组|单组最高|一组最高|一组最多|最多一组|最好一组|单组|最高|最多)\s*(?:是|为|到|有|做了|做)?\s*(\d+(?:\.\d+)?)/,
          /(\d+(?:\.\d+)?)\s*(?:个|次)?\s*(?:最高一组|单组最高|一组最高|一组最多|最多一组|最好一组|单组)/
        ], { min:1, max:80 });
        if(best) result.pullupBest = best;
        else if(hasPullup && pendingBestNoExercise && !result.pullupBest){
          result.pullupBest = pendingBestNoExercise;
          pendingBestNoExercise = "";
        }

        const explicitTotal = pickFirstCount(clause, [
          /(?:总量|总共|合计|总计|累计|一共|总数|总次数|共)\s*(?:是|为|到|有|做了|完成)?\s*(\d+(?:\.\d+)?)/,
          /(?:引体(?:向上)?|pull[-\s]?ups?)[^\d]{0,16}(?:总量|总共|合计|总计|累计|一共|总数|总次数|共)[^\d]{0,8}(\d+(?:\.\d+)?)/i
        ], { min:1, max:999 });
        if(explicitTotal){
          result.pullupTotal = explicitTotal;
        }else if(!bestWord.test(clause)){
          const implicitTotal = pickFirstCount(clause, [
            /(?:做了|完成了|做|完成|练了)\s*(\d+(?:\.\d+)?)\s*(?:个|次)?\s*(?:引体(?:向上)?|pull[-\s]?ups?)/i,
            /(\d+(?:\.\d+)?)\s*(?:个|次)?\s*(?:引体(?:向上)?|pull[-\s]?ups?)/i,
            /(?:引体(?:向上)?|pull[-\s]?ups?)\s*(?:做了|完成了|做|完成|练了)?\s*(\d+(?:\.\d+)?)\s*(?:个|次)?/i
          ], { min:1, max:999 });
          if(implicitTotal) result.pullupTotal = implicitTotal;
        }

        if(hasPullup) lastExercise = "pullup";
      });

      if(!result.pullupBest){
        const crossClauseBest = pickFirstCount(source, [
          /(?:引体(?:向上)?|pull[-\s]?ups?)[^。；;\n]{0,48}(?:最高一组|单组最高|一组最高|一组最多|最多一组|最好一组|单组|最高|最多)\s*(?:是|为|到|有|做了|做)?\s*(\d+(?:\.\d+)?)/i
        ], { min:1, max:80 });
        if(crossClauseBest) result.pullupBest = crossClauseBest;
      }
      if(!result.pullupTotal){
        const crossClauseTotal = pickFirstCount(source, [
          /(?:做了|完成了|做|完成|练了)\s*(\d+(?:\.\d+)?)\s*(?:个|次)?\s*(?:引体(?:向上)?|pull[-\s]?ups?)/i,
          /(?:引体(?:向上)?|pull[-\s]?ups?)[^。；;\n]{0,48}(?:总量|总共|合计|总计|累计|一共|总数|总次数|共)\s*(?:是|为|到|有|做了|完成)?\s*(\d+(?:\.\d+)?)/i,
          /(?:总量|总共|合计|总计|累计|一共|总数|总次数|共)\s*(?:是|为|到|有|做了|完成)?\s*(\d+(?:\.\d+)?)[^。；;\n]{0,48}(?:引体(?:向上)?|pull[-\s]?ups?)/i
        ], { min:1, max:999 });
        if(crossClauseTotal) result.pullupTotal = crossClauseTotal;
      }

      const bestNum = Number(result.pullupBest || 0);
      const totalNum = Number(result.pullupTotal || 0);
      if(bestNum && totalNum && bestNum > totalNum){
        const oldBest = result.pullupBest;
        result.pullupBest = result.pullupTotal;
        result.pullupTotal = oldBest;
      }
      return result;
    }

    const WEEKDAY_WEIGHT_LABELS = ["周一","周二","周三","周四","周五","周六","周日"];

    function chineseDayNumberToIndex(value){
      const raw = String(value || "").trim();
      const map = { "一":0, "二":1, "三":2, "四":3, "五":4, "六":5, "七":6, "日":6, "天":6, "1":0, "2":1, "3":2, "4":3, "5":4, "6":5, "7":6 };
      return Object.prototype.hasOwnProperty.call(map, raw) ? map[raw] : -1;
    }

    function extractWeekdayIndexFromText(text){
      const source = String(text || "");
      const weekday = source.match(/(?:周|星期|礼拜)\s*([一二三四五六日天])/);
      if(weekday) return chineseDayNumberToIndex(weekday[1]);
      const numberedDay = source.match(/第\s*([一二三四五六七1234567])\s*天/);
      if(numberedDay) return chineseDayNumberToIndex(numberedDay[1]);
      return -1;
    }

    function removeContinuationPrefix(text){
      return String(text || "").trim().replace(/^(?:然后|接着|之后|后来|当天|那天|这天)\s*/, "");
    }

    function prefixClauseWithWeekdayContext(clause, weekdayIndex){
      const text = String(clause || "").trim();
      if(!text || weekdayIndex < 0 || extractWeekdayIndexFromText(text) >= 0) return text;
      const cleaned = removeContinuationPrefix(text);
      if(/^(?:早上|上午|中午|下午|晚上|夜里|睡前|还|又|也|并且|同时|吃|喝)/.test(cleaned)){
        return `${WEEKDAY_WEIGHT_LABELS[weekdayIndex]}${cleaned}`;
      }
      return text;
    }

    function splitNaturalFeedbackClausesWithContext(text){
      const prepared = String(text || "")
        .replace(/\r\n/g, "\n")
        .replace(/(然后|接着|之后|后来)(?=(?:早上|上午|中午|下午|晚上|夜里|睡前|还|又|也|吃|喝))/g, "，$1");
      const rawClauses = prepared
        .split(/[\n。；;，,]+/)
        .map((item) => item.trim())
        .filter(Boolean);
      let lastWeekdayIndex = -1;
      return rawClauses.map((rawClause) => {
        const explicitIndex = extractWeekdayIndexFromText(rawClause);
        const clause = explicitIndex >= 0
          ? rawClause
          : prefixClauseWithWeekdayContext(rawClause, lastWeekdayIndex);
        const nextIndex = extractWeekdayIndexFromText(clause);
        if(nextIndex >= 0) lastWeekdayIndex = nextIndex;
        return clause;
      }).filter(Boolean);
    }

    function normalizeBodyWeightValue(value){
      const match = String(value || "").match(/(\d+(?:\.\d+)?)/);
      if(!match) return "";
      const numeric = Number(match[1]);
      if(!Number.isFinite(numeric) || numeric < 35 || numeric > 120) return "";
      return match[1];
    }

    function pickBodyWeightFromClause(clause){
      const source = String(clause || "");
      const patterns = [
        /(?:空腹)?体重\s*(?:是|为|到|有|约|大概|差不多|=|：|:)?\s*(\d+(?:\.\d+)?)\s*(?:kg|公斤|斤)?/i,
        /(\d+(?:\.\d+)?)\s*(?:kg|公斤)\s*(?:左右)?(?:的)?(?:空腹)?体重?/i
      ];
      for(const pattern of patterns){
        const match = source.match(pattern);
        const value = normalizeBodyWeightValue(match?.[1]);
        if(value) return value;
      }
      return "";
    }

    function extractBodyWeightFieldsFromNaturalText(text){
      const source = String(text || "");
      const patch = {};
      const clauses = splitNaturalFeedbackClausesWithContext(source);
      clauses.forEach((clause) => {
        const weekdayIndex = extractWeekdayIndexFromText(clause);
        if(weekdayIndex < 0) return;
        if(!/(?:体重|空腹|kg|公斤)/i.test(clause)) return;
        const value = pickBodyWeightFromClause(clause);
        if(value) patch[`weight${weekdayIndex + 1}`] = value;
      });

      if(Object.keys(patch).length) return patch;

      const listMatch = source.match(/(?:本周|这周|7天|七天|空腹)?体重[^\d]{0,12}((?:\d+(?:\.\d+)?\s*(?:kg|公斤)?\s*[、,，/ ]*){2,7})/i);
      if(listMatch){
        const values = (listMatch[1].match(/\d+(?:\.\d+)?/g) || [])
          .map(normalizeBodyWeightValue)
          .filter(Boolean)
          .slice(0, 7);
        values.forEach((value, index) => {
          patch[`weight${index + 1}`] = value;
        });
      }
      return patch;
    }

    function shouldSkipWeeklyFeedbackClause(clause){
      const text = trimWeeklyFeedbackValue(clause);
      if(!text) return true;
      if(/(?:体重|空腹|kg|公斤)/i.test(text) && !/(?:吃|喝|饮食|餐|饭|火锅|烧烤|外卖|加餐|胃口|睡|累|疲劳|休息|没练|器材)/.test(text)){
        return true;
      }
      return false;
    }

    function shouldPreferParsedWeeklyField(currentValue, parsedValue, key){
      const current = trimWeeklyFeedbackValue(currentValue);
      const parsed = trimWeeklyFeedbackValue(parsedValue);
      if(!current || !parsed) return false;
      if(/^(?:然后|接着|之后|后来|当天|那天|这天|早上|上午|中午|下午|晚上|夜里|睡前|还|又|也)/.test(current) && /(?:周|星期|礼拜)[一二三四五六日天]/.test(parsed)){
        return true;
      }
      if(/(?:体重|空腹|kg|公斤)/i.test(current) && !/(?:体重|空腹|kg|公斤)/i.test(parsed)){
        return true;
      }
      if(key === "notes" && /(?:睡不好|没睡好|睡眠差|睡得不好|疲劳|累|酸痛)/.test(current) && !/(?:睡不好|没睡好|睡眠差|睡得不好|疲劳|累|酸痛)/.test(parsed)){
        return true;
      }
      return false;
    }

    function trimWeeklyFeedbackValue(value){
      return String(value || "")
        .replace(/^[\s:：=,，;；。\-—、]+/, "")
        .replace(/^(?:是|为|的话|方面|情况)\s*/i, "")
        .replace(/[\s,，;；。]+$/g, "")
        .trim();
    }

    function appendWeeklyFeedbackValue(target, key, value){
      const cleaned = trimWeeklyFeedbackValue(value);
      if(!cleaned) return;
      const current = target[key] ? String(target[key]).split("；").map((item) => item.trim()).filter(Boolean) : [];
      const duplicated = current.some((item) => item === cleaned || item.includes(cleaned) || cleaned.includes(item));
      if(!duplicated) current.push(cleaned);
      target[key] = current.join("；");
    }

    function weeklyFeedbackLabelToKey(label){
      const raw = String(label || "");
      if(/饮食|吃饭|餐食|摄入|蛋白|碳水|热量/.test(raw)) return "diet";
      if(/本周状态|训练状态|身体状态|恢复状态|状态|疲劳|恢复/.test(raw)) return "status";
      if(/备注|补充|说明|其他|特殊情况|注意事项/.test(raw)) return "notes";
      return "";
    }

    function normalizeWeeklyFeedbackLabeledText(text){
      const source = String(text || "")
        .replace(/\r\n/g, "\n")
        .replace(/[\t ]+/g, " ");
      const result = {};
      const labelPattern = /(饮食执行情况|饮食情况|饮食执行|餐食情况|饮食|吃饭|本周状态|训练状态|身体状态|恢复状态|状态|备注|补充说明|补充|说明|其他|特殊情况|注意事项)\s*([:：=]|是|为)?/g;
      const matches = [];
      let match;
      while((match = labelPattern.exec(source))){
        const key = weeklyFeedbackLabelToKey(match[1]);
        if(!key) continue;
        matches.push({ key, label:match[1], index:match.index, end:labelPattern.lastIndex, strongConnector:!!match[2] });
      }
      matches.forEach((item, index) => {
        const next = matches[index + 1];
        const rawSegment = source.slice(item.end, next ? next.index : source.length);
        const segment = item.strongConnector ? rawSegment : rawSegment.split(/[，,。；;\n]/)[0];
        appendWeeklyFeedbackValue(result, item.key, segment);
      });
      return result;
    }

    function classifyWeeklyFeedbackClause(clause){
      const text = trimWeeklyFeedbackValue(clause);
      if(!text) return "";
      if(/^(?:例如|比如|假设|如果|怎么|如何|为什么)/.test(text)) return "";
      if(shouldSkipWeeklyFeedbackClause(text)) return "";
      const dietPattern = /饮食|吃饭|餐食|蛋白|蛋白粉|主食|碳水|热量|加餐|早餐|午餐|午饭|晚餐|晚饭|宵夜|三顿|牛奶|香蕉|鸡蛋|鸡胸|牛肉|肉|米饭|面|外卖|火锅|烧烤|零食|奶茶|吃|饭|胃口|饿|撑|食欲/;
      const statusPattern = /本周状态|训练状态|身体状态|恢复状态|状态|恢复|疲劳|累|酸|疼|痛|精神|乏力|没力|发力|睡眠不足|睡不好|没睡好|睡眠差|睡得不好|头晕|胸闷|不舒服|状态不好|状态一般|状态不错|状态还行|表现/;
      const notesPattern = /备注|补充|说明|其他|特殊情况|注意事项|器材|无器械|没器材|弹力绳|哑铃|出差|旅行|加班|请假|不在家|健身房|没练|跳过|休息|安排|计划/;
      if(/^(?:饮食|吃饭|餐食)/.test(text) || dietPattern.test(text)) return "diet";
      if(/^(?:本周状态|训练状态|身体状态|恢复状态|状态)/.test(text) || statusPattern.test(text)) return "status";
      if(/^(?:备注|补充|说明|其他)/.test(text) || notesPattern.test(text)) return "notes";
      return "";
    }

    function extractWeeklyFeedbackTextFieldsFromNaturalText(text){
      const source = String(text || "").trim();
      const result = normalizeWeeklyFeedbackLabeledText(source);
      const clauses = splitNaturalFeedbackClausesWithContext(source);
      clauses.forEach((clause) => {
        if(shouldSkipWeeklyFeedbackClause(clause)) return;
        const key = classifyWeeklyFeedbackClause(clause);
        if(!key) return;
        let cleaned = removeContinuationPrefix(clause)
          .replace(/^(饮食执行情况|饮食情况|饮食执行|餐食情况|饮食|吃饭|本周状态|训练状态|身体状态|恢复状态|状态|备注|补充说明|补充|说明|其他|特殊情况|注意事项)\s*(?:[:：=]|是|为)?\s*/g, "");
        appendWeeklyFeedbackValue(result, key, cleaned);
      });
      return result;
    }

    function normalizeNaturalLanguageLogPatch(aiPatch, text, options = {}){
      const patch = {};
      Object.entries(aiPatch || {}).forEach(([key, value]) => {
        if(!formKeys.includes(key)) return;
        const nextValue = String(value ?? "").trim();
        if(nextValue) patch[key] = nextValue;
      });

      const local = parseNaturalLogFallback(text, { includeTextFields:!options.aiSucceeded }).formPatch || {};
      Object.entries(local).forEach(([key, value]) => {
        if(!formKeys.includes(key)) return;
        const nextValue = String(value ?? "").trim();
        if(nextValue && !patch[key]) patch[key] = nextValue;
      });

      const bodyWeightFields = extractBodyWeightFieldsFromNaturalText(text);
      const explicitWeightValues = new Set(Object.values(bodyWeightFields).map((value) => String(value)));
      Object.keys(patch).forEach((key) => {
        if(!/^weight[1-7]$/.test(key)) return;
        const currentValue = String(patch[key] || "");
        if(bodyWeightFields[key] && bodyWeightFields[key] !== currentValue) return;
        if(!bodyWeightFields[key] && explicitWeightValues.has(currentValue)) delete patch[key];
      });
      Object.assign(patch, bodyWeightFields);

      const pullupMetrics = extractPullupMetricsFromNaturalText(text);
      if(pullupMetrics.pullupBest) patch.pullupBest = pullupMetrics.pullupBest;
      if(pullupMetrics.pullupTotal) patch.pullupTotal = pullupMetrics.pullupTotal;

      const weeklyTextFields = extractWeeklyFeedbackTextFieldsFromNaturalText(text);
      ["diet","status","notes"].forEach((key) => {
        if(!weeklyTextFields[key]) return;
        if(!patch[key] || shouldPreferParsedWeeklyField(patch[key], weeklyTextFields[key], key)){
          patch[key] = weeklyTextFields[key];
        }
      });

      const bestNum = Number(normalizeTrainingCountValue(patch.pullupBest, { min:1, max:999 }) || 0);
      const totalNum = Number(normalizeTrainingCountValue(patch.pullupTotal, { min:1, max:999 }) || 0);
      if(bestNum && totalNum && bestNum > totalNum){
        const oldBest = patch.pullupBest;
        patch.pullupBest = patch.pullupTotal;
        patch.pullupTotal = oldBest;
      }
      return patch;
    }

    function parseNaturalLogFallback(text, options = {}){
      const t = String(text || "");
      const patch = {};
      const bodyWeightFields = extractBodyWeightFieldsFromNaturalText(t);
      Object.assign(patch, bodyWeightFields);
      if(!Object.keys(bodyWeightFields).length && /(?:体重|空腹|kg|公斤)/i.test(t)){
        const nums = t.match(/\d+(?:\.\d+)?/g) || [];
        const weightNums = nums.filter((n) => {
          const v = Number(n);
          return v >= 35 && v <= 120;
        }).slice(0, 7);
        weightNums.forEach((v, i) => patch[`weight${i + 1}`] = v);
      }
      Object.assign(patch, extractPullupMetricsFromNaturalText(t));
      if(options.includeTextFields !== false){
        Object.assign(patch, extractWeeklyFeedbackTextFieldsFromNaturalText(t));
      }
      const sleep = t.match(/(?:平均睡眠|睡眠)[^\d]*(\d+(?:\.\d+)?\s*(?:小时|h)?)/i);
      if(sleep) patch.avgSleep = sleep[1];
      return { type:"natural_language_log", formPatch:patch, confidence:"local", missingFields:[], message:"已按字段含义填入能识别的信息；饮食、状态、备注已按栏目分开校验。" };
    }


    function parseCsvRows(text){
      const rows = [];
      const source = String(text || "").replace(/^\ufeff/, "");
      let row = [];
      let cell = "";
      let inQuotes = false;
      for(let i = 0; i < source.length; i += 1){
        const ch = source[i];
        const next = source[i + 1];
        if(ch === '"'){
          if(inQuotes && next === '"'){
            cell += '"';
            i += 1;
          }else{
            inQuotes = !inQuotes;
          }
          continue;
        }
        if(ch === "," && !inQuotes){
          row.push(cell);
          cell = "";
          continue;
        }
        if((ch === "\n" || ch === "\r") && !inQuotes){
          if(ch === "\r" && next === "\n") i += 1;
          row.push(cell);
          const hasContent = row.some((value) => String(value || "").trim() !== "");
          if(hasContent) rows.push(row);
          row = [];
          cell = "";
          continue;
        }
        cell += ch;
      }
      if(cell || row.length){
        row.push(cell);
        const hasContent = row.some((value) => String(value || "").trim() !== "");
        if(hasContent) rows.push(row);
      }
      return rows;
    }

    function findCsvColumn(headers, name, options = {}){
      const matches = [];
      headers.forEach((header, index) => {
        if(String(header || "").trim() === name) matches.push(index);
      });
      if(!matches.length) return -1;
      if(options.after){
        const afterIndex = headers.findIndex((header) => String(header || "").trim() === options.after);
        const afterMatch = matches.find((index) => index > afterIndex);
        if(afterIndex >= 0 && afterMatch != null) return afterMatch;
      }
      if(options.before){
        const beforeIndex = headers.findIndex((header) => String(header || "").trim() === options.before);
        const beforeMatch = [...matches].reverse().find((index) => index < beforeIndex);
        if(beforeIndex >= 0 && beforeMatch != null) return beforeMatch;
      }
      return options.last ? matches[matches.length - 1] : matches[0];
    }

    function parseAutoSleepDateKey(value){
      const text = String(value || "").trim();
      if(!text) return "";
      const iso = text.match(/(20\d{2})[-/年](\d{1,2})[-/月](\d{1,2})/);
      if(iso){
        return `${iso[1]}-${String(iso[2]).padStart(2, "0")}-${String(iso[3]).padStart(2, "0")}`;
      }
      const parsed = new Date(text);
      if(Number.isFinite(parsed.getTime())) return formatDateKey(parsed);
      return "";
    }

    function parseDurationToMinutes(value){
      const text = String(value || "").trim();
      if(!text) return null;
      const hms = text.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
      if(hms){
        return Number(hms[1]) * 60 + Number(hms[2]) + (Number(hms[3] || 0) >= 30 ? 1 : 0);
      }
      const cn = text.match(/(\d+(?:\.\d+)?)\s*(?:小时|h)(?:\s*(\d+)\s*(?:分钟|分|m))?/i);
      if(cn){
        return Math.round(Number(cn[1]) * 60 + Number(cn[2] || 0));
      }
      const min = text.match(/(\d+)\s*(?:分钟|分|m)/i);
      if(min) return Number(min[1]);
      const num = Number(text);
      if(Number.isFinite(num) && num > 0) return Math.round(num * 60);
      return null;
    }

    function formatSleepMinutes(minutes){
      const total = Math.max(0, Math.round(Number(minutes) || 0));
      const h = Math.floor(total / 60);
      const m = total % 60;
      if(!h) return `${m}分钟`;
      return m ? `${h}小时${m}分` : `${h}小时`;
    }

    function parseAutoSleepClock(value){
      const text = String(value || "").trim();
      const match = text.match(/(?:^|\s)(\d{1,2}):(\d{2})(?::\d{2})?$/) || text.match(/T(\d{1,2}):(\d{2})(?::\d{2})?/);
      if(!match) return null;
      const hour = Number(match[1]);
      const minute = Number(match[2]);
      if(!Number.isFinite(hour) || !Number.isFinite(minute) || hour > 23 || minute > 59) return null;
      return { hour, minute, display:`${hour}:${String(minute).padStart(2, "0")}`, sortMinutes:(hour < 12 ? hour + 24 : hour) * 60 + minute };
    }

    function getWeekRangeForSleepCsv(){
      const labelRange = parseTrendWeekRangeFromLabel($("weekLabel")?.value || "");
      if(labelRange?.startDate && labelRange?.endDate){
        return {
          start: formatDateKey(labelRange.startDate),
          end: formatDateKey(labelRange.endDate),
          source:"weekLabel"
        };
      }
      const range = getCurrentWeekRange();
      return { start:range.start, end:range.end, source:"currentWeek" };
    }

    function parseAutoSleepCsvSummary(csvText, options = {}){
      const rows = parseCsvRows(csvText);
      if(rows.length < 2) throw new Error("CSV 没有可读取的数据行");
      const headers = rows[0].map((header) => String(header || "").trim());
      const endDateCol = findCsvColumn(headers, "结束日期");
      const wakeCol = findCsvColumn(headers, "起床时间");
      const isoCol = findCsvColumn(headers, "ISO8601");
      const bedCol = findCsvColumn(headers, "就寝时间");
      const sleepCol = findCsvColumn(headers, "睡眠时间", { after:"时间段", before:"7日平均睡眠时间" });
      const sleepFallbackCol = findCsvColumn(headers, "睡眠时间", { last:true });
      if((sleepCol < 0 && sleepFallbackCol < 0) || bedCol < 0) throw new Error("没有找到 AutoSleep 的睡眠时间或就寝时间列");

      const range = options.range || getWeekRangeForSleepCsv();
      const records = rows.slice(1).map((row) => {
        const dateKey = parseAutoSleepDateKey(row[endDateCol]) || parseAutoSleepDateKey(row[wakeCol]) || parseAutoSleepDateKey(row[isoCol]);
        const sleepMinutes = parseDurationToMinutes(row[sleepCol >= 0 ? sleepCol : sleepFallbackCol]);
        const bedtime = parseAutoSleepClock(row[bedCol]);
        return {
          dateKey,
          sleepMinutes,
          bedtime,
          rawSleep: row[sleepCol >= 0 ? sleepCol : sleepFallbackCol] || "",
          rawBedtime: row[bedCol] || ""
        };
      }).filter((record) => record.dateKey && record.dateKey >= range.start && record.dateKey <= range.end && record.sleepMinutes != null);

      if(!records.length){
        return { range, records:[], avgSleep:"", latestSleep:"", averageMinutes:null, latestBedtime:null };
      }
      const averageMinutes = Math.round(records.reduce((sum, item) => sum + item.sleepMinutes, 0) / records.length);
      const latestBedtime = records
        .map((record) => record.bedtime)
        .filter(Boolean)
        .sort((a, b) => b.sortMinutes - a.sortMinutes)[0] || null;
      return {
        range,
        records,
        averageMinutes,
        avgSleep: formatSleepMinutes(averageMinutes),
        latestBedtime,
        latestSleep: latestBedtime?.display || ""
      };
    }

    function applyAutoSleepCsvSummary(summary){
      const statusEl = $("autoSleepCsvStatus");
      if(!summary || !summary.records?.length){
        if(statusEl){
          const range = summary?.range || getWeekRangeForSleepCsv();
          statusEl.textContent = `没有在 ${range.start} 至 ${range.end} 找到睡眠记录，未改动本周反馈。`;
        }
        return false;
      }
      if($("avgSleep")) $("avgSleep").value = summary.avgSleep;
      if($("latestSleep")) $("latestSleep").value = summary.latestSleep;
      updateSummary();
      queueAutoSync("导入睡眠 CSV");
      if(statusEl){
        const days = summary.records.length;
        const sleepValues = summary.records.map((record) => `${record.dateKey} ${formatSleepMinutes(record.sleepMinutes)}`).join("；");
        statusEl.textContent = `已导入 ${summary.range.start} 至 ${summary.range.end} 的 ${days} 条睡眠记录：平均睡眠 ${summary.avgSleep}，最晚入睡 ${summary.latestSleep}。${sleepValues}`;
      }
      return true;
    }

    function importAutoSleepCsv(file){
      const statusEl = $("autoSleepCsvStatus");
      if(statusEl) statusEl.textContent = "正在读取 CSV……";
      const reader = new FileReader();
      reader.onload = () => {
        try{
          const summary = parseAutoSleepCsvSummary(reader.result || "");
          applyAutoSleepCsvSummary(summary);
        }catch(err){
          if(statusEl) statusEl.textContent = `导入失败：${err.message || "CSV 格式不支持"}`;
        }
      };
      reader.onerror = () => {
        if(statusEl) statusEl.textContent = "导入失败：文件读取失败";
      };
      reader.readAsText(file, "utf-8");
    }

    function renderAiObject(data){
      if(!data) return "暂无内容";
      if(data && typeof data === "object" && Array.isArray(data.choices)){
        const text = normalizeChatReplyText(data);
        return text ? `<div>${escapeHtml(text)}</div>` : `<div>AI 返回格式不稳定，已拦截原始接口内容。请重新生成一次。</div>`;
      }
      const lines = [];
      if(data.title) lines.push(`<b>${escapeHtml(cleanAiDisplayText(data.title))}</b>`);
      if(data.summary) lines.push(`<div style="margin-top:8px;">${escapeHtml(cleanAiDisplayText(data.summary))}</div>`);
      if(data.message) lines.push(`<div style="margin-top:8px;">${escapeHtml(cleanAiDisplayText(data.message))}</div>`);
      if(data.coach_message) lines.push(`<div style="margin-top:8px;"><b>教练话：</b>${escapeHtml(cleanAiDisplayText(data.coach_message))}</div>`);
      ["progress","problems","next_week_advice","changes","observations","risks","suggestions","warnings","adjustedItems"].forEach((key) => {
        if(Array.isArray(data[key]) && data[key].length){
          const labelMap = {progress:"做得好的地方",problems:"需要注意",next_week_advice:"下周建议",changes:"计划变化",observations:"观察",risks:"风险",suggestions:"建议",warnings:"注意事项",adjustedItems:"调整动作"};
          lines.push(`<div class="label">${labelMap[key] || key}</div><ul class="calendar-items">${data[key].map((x) => `<li>${escapeHtml(cleanAiDisplayText(normalizePlanItemText(x)))}</li>`).join("")}</ul>`);
        }
      });
      if(data.reason) lines.push(`<div class="label">修改原因</div><div>${escapeHtml(cleanAiDisplayText(data.reason))}</div>`);
      if(data.plan && Array.isArray(data.plan.days)){
        lines.push(`<div class="label">训练安排</div>`);
        lines.push(data.plan.days.map((d) => `<div class="mini" style="margin-top:8px;"><b>${escapeHtml(d.day || "")}</b> · ${escapeHtml(d.focus || "")}<br>${escapeHtml(normalizePlanItemsList(d.items || []).join("；"))}</div>`).join(""));
      }
      const fallbackText = normalizeChatReplyText(data) || cleanAiDisplayText(data.message || data.summary || data.coach_message || "");
      return lines.join("") || (fallbackText ? `<div>${escapeHtml(fallbackText)}</div>` : `<div>AI 返回格式不稳定，已隐藏原始代码内容。请重新生成一次。</div>`);
    }

    function downloadJson(filename, data){
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 500);
    }

    function getPageBackgroundData(){
      return localStorage.getItem(PAGE_BG_KEY) || "";
    }

    function updateBackgroundStatus(){
      const status = $("bgStatusText");
      if(!status) return;
      status.textContent = getPageBackgroundData() ? "当前背景：已设置" : "当前背景：未设置";
    }

    function applyPageBackground(dataUrl){
      const layer = $("pageBgLayer");
      const value = String(dataUrl || "").trim();
      const bgValue = value ? `url("${value}")` : "none";
      if(layer){
        layer.style.backgroundImage = bgValue;
      }
      document.body.style.backgroundImage = "none";
      if(value){
        localStorage.setItem(PAGE_BG_KEY, value);
        document.body.classList.add("has-custom-bg");
      }else{
        localStorage.removeItem(PAGE_BG_KEY);
        document.body.classList.remove("has-custom-bg");
      }
      updateBackgroundStatus();
    }

    function compressImageFileToDataUrl(file){
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const img = new Image();
          img.onload = () => {
            const maxSide = 1600;
            const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
            const width = Math.max(1, Math.round((img.width || 1) * scale));
            const height = Math.max(1, Math.round((img.height || 1) * scale));
            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            if(!ctx){
              reject(new Error("无法处理图片"));
              return;
            }
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL("image/jpeg", 0.82));
          };
          img.onerror = () => reject(new Error("图片读取失败"));
          img.src = e.target.result;
        };
        reader.onerror = () => reject(new Error("文件读取失败"));
        reader.readAsDataURL(file);
      });
    }

    async function handleBackgroundUpload(file){
      if(!file) return;
      try{
        updateBackgroundStatus();
        const dataUrl = await compressImageFileToDataUrl(file);
        applyPageBackground(dataUrl);
        queueAutoSync("网页背景更新");
        alert("网页背景已更新");
      }catch(err){
        console.error(err);
        alert("背景上传失败：" + (err.message || "未知错误"));
      }
    }

    function clearBackground(){
      if(!getPageBackgroundData()){
        updateBackgroundStatus();
        return;
      }
      applyPageBackground("");
      queueAutoSync("移除网页背景");
      alert("已移除网页背景");
    }

    function getAiPetIconData(){
      return localStorage.getItem(AI_PET_ICON_KEY) || "";
    }

    function updateAiPetIconStatus(){
      const status = $("aiPetIconStatus");
      if(!status) return;
      const card = getActiveCharacterCard();
      if(getAiPetIconData()){
        status.textContent = "当前图标：已手动设置";
      }else if(card && card.avatar){
        status.textContent = `当前图标：跟随角色卡「${card.name}」`;
      }else if(card){
        status.textContent = `当前图标：角色卡「${card.name}」首字`;
      }else{
        status.textContent = "当前图标：默认";
      }
    }

    function updateAiPetAvatar(){
      const face = document.querySelector("#aiCoachAvatar .ai-coach-face");
      if(!face) return;
      const manualIcon = String(getAiPetIconData() || "").trim();
      const card = getActiveCharacterCard();
      const cardAvatar = card && isRenderableAvatar(card.avatar) ? String(card.avatar || "").trim() : "";
      const imageSrc = manualIcon || cardAvatar;
      face.innerHTML = "";
      if(imageSrc){
        face.classList.add("has-image");
        const img = document.createElement("img");
        img.alt = card && !manualIcon ? `${card.name}头像` : "AI教练图标";
        img.src = imageSrc;
        face.appendChild(img);
      }else{
        face.classList.remove("has-image");
        face.textContent = card ? (card.name || "?").slice(0, 1) : "🏋️";
      }
      const avatarBtn = $("aiCoachAvatar");
      if(avatarBtn){
        avatarBtn.setAttribute("aria-label", card ? `AI教练：${card.name}` : "AI教练");
        avatarBtn.title = card ? `AI教练联动角色：${card.name}` : "AI教练";
      }
      updateAiPetIconStatus();
    }

    function applyAiPetIcon(dataUrl){
      const value = String(dataUrl || "").trim();
      if(value){
        localStorage.setItem(AI_PET_ICON_KEY, value);
      }else{
        localStorage.removeItem(AI_PET_ICON_KEY);
      }
      updateAiPetAvatar();
    }

    function compressAiPetIconFileToDataUrl(file){
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const img = new Image();
          img.onload = () => {
            const maxSide = 512;
            const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
            const width = Math.max(1, Math.round((img.width || 1) * scale));
            const height = Math.max(1, Math.round((img.height || 1) * scale));
            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            if(!ctx){
              reject(new Error("无法处理图片"));
              return;
            }
            ctx.clearRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL("image/png"));
          };
          img.onerror = () => reject(new Error("图片读取失败"));
          img.src = e.target.result;
        };
        reader.onerror = () => reject(new Error("文件读取失败"));
        reader.readAsDataURL(file);
      });
    }

    async function handleAiPetIconUpload(file){
      if(!file) return;
      try{
        const dataUrl = await compressAiPetIconFileToDataUrl(file);
        applyAiPetIcon(dataUrl);
        queueAutoSync("AI 教练图标更新");
        alert("AI 教练图标已更新");
      }catch(err){
        console.error(err);
        alert("图标上传失败：" + (err.message || "未知错误"));
      }
    }

    function clearAiPetIcon(){
      if(!getAiPetIconData()){
        updateAiPetAvatar();
        return;
      }
      applyAiPetIcon("");
      queueAutoSync("移除 AI 教练图标");
      alert("已恢复默认 AI 教练图标");
    }

    function setCloudStatus(text){
      if($("cloudStatusText")) $("cloudStatusText").textContent = text;
    }

    function setCloudHint(text){
      if($("cloudSyncHint")) $("cloudSyncHint").textContent = text;
    }

    function getCloudUserLabel(user){
      return (
        user?.email ||
        user?.user_metadata?.user_name ||
        user?.user_metadata?.preferred_username ||
        user?.user_metadata?.full_name ||
        "当前账号"
      );
    }

    function setCloudBusy(isBusy){
      ["cloudLoginBtn","cloudLogoutBtn","cloudSyncBtn","cloudRestoreBtn","cloudAutoSyncBtn","aiSyncKeyBtn"].forEach((id) => {
        const el = $(id);
        if(el) el.disabled = !!isBusy;
      });
    }

    function isAutoSyncEnabled(){
      return localStorage.getItem(CLOUD_AUTO_SYNC_KEY) === "1";
    }

    function setAutoSyncEnabled(enabled){
      localStorage.setItem(CLOUD_AUTO_SYNC_KEY, enabled ? "1" : "0");
      updateAutoSyncUi();
    }

    function updateAutoSyncUi(){
      const btn = $("cloudAutoSyncBtn");
      if(btn){
        const on = isAutoSyncEnabled();
        btn.textContent = `自动同步：${on ? "开启" : "关闭"}`;
        btn.className = on ? "btn" : "btn-outline";
      }
      const hint = $("cloudAutoSyncHint");
      if(hint){
        hint.textContent = isAutoSyncEnabled()
          ? "自动同步已开启：修改训练记录、打卡、模板后，会在已登录状态下自动上传到云端。"
          : "自动同步已关闭：你仍然可以手动点“立即同步到云端”；开启后只会自动上传本机变化，不会自动从云端覆盖本机。";
      }
    }

    let autoSyncTimer = null;
    let autoSyncReason = "";
    let autoSyncInFlight = false;
    let autoSyncQueuedWhileInFlight = false;
    let tabDockPulseTimer = null;
    let suppressAutoSync = false;
    let pendingLocalAutoSyncUpload = false;
    let localAutoSyncRevision = 0;
    let volatileLocalStateMeta = {};

    function parseTimeMs(value){
      const ms = Date.parse(value || "");
      return Number.isFinite(ms) ? ms : 0;
    }

    function getLocalStateMeta(){
      try{
        const stored = JSON.parse(localStorage.getItem(LOCAL_STATE_META_KEY) || "{}");
        return stored && (stored.updated_at || stored.updatedAt)
          ? stored
          : { ...volatileLocalStateMeta, ...stored };
      }catch(e){
        return { ...volatileLocalStateMeta };
      }
    }

    function inferLegacyLocalUpdatedAt(){
      const history = getHistory();
      const historyMs = history.reduce((maxMs, entry) => {
        const ts = typeof entry?.id === "number" ? entry.id : 0;
        return Math.max(maxMs, ts);
      }, 0);
      return historyMs ? new Date(historyMs).toISOString() : "";
    }

    function getLocalUpdatedAt(){
      const meta = getLocalStateMeta();
      return meta.updated_at || inferLocalContentUpdatedAt() || inferLegacyLocalUpdatedAt() || "";
    }

    function setLocalStateMeta(meta){
      volatileLocalStateMeta = { ...(meta || {}) };
      try{
        localStorage.setItem(LOCAL_STATE_META_KEY, JSON.stringify(meta || {}));
        return true;
      }catch(err){
        console.warn("本地状态版本标记保存失败，已保留核心本地数据。", err);
        return false;
      }
    }

    function markLocalStateChanged(reason = "本机数据变化", updatedAt = new Date().toISOString()){
      return setLocalStateMeta({
        updated_at: updatedAt,
        reason: reason || "本机数据变化"
      });
    }

    function queueAutoSync(reason = "本机数据变化"){
      autoSyncReason = reason || autoSyncReason || "本机数据变化";
      if(suppressAutoSync) return;
      markLocalStateChanged(autoSyncReason);
      if(!isAutoSyncEnabled()) return;
      localAutoSyncRevision += 1;
      pendingLocalAutoSyncUpload = true;
      clearTimeout(autoSyncTimer);
      autoSyncTimer = setTimeout(() => {
        runAutoSync().catch((err) => {
          console.error("自动同步失败", err);
        });
      }, 1500);
    }

    function inferLocalContentUpdatedAt(){
      return inferSnapshotContentUpdatedAt({
        localStateMeta:getLocalStateMeta(),
        history:getHistory(),
        dailyLogs:getDailyLogs(),
        planCheckMeta:getPlanCheckMeta(),
        trainingSession:getTrainingSession()
      });
    }

    function chooseAutoSyncDirection(input = {}){
      const localMs = parseTimeMs(input.localUpdatedAt);
      const cloudMs = parseTimeMs(input.cloudUpdatedAt);
      if(input.preferUploadLocalChanges) return "upload";
      if(!cloudMs) return "upload";
      if(cloudMs > localMs + 1000 || !localMs) return "restore";
      if(localMs > cloudMs + 1000) return "upload";
      return "idle";
    }

    function hasLocalPlanCheckProgress(){
      return Object.values(asPlainObject(getPlanChecks(), {})).some(Boolean)
        || Object.keys(asPlainObject(getPlanCheckMeta(), {})).length > 0;
    }

    function shouldPreferLocalAutoSyncUpload(options = {}){
      return options.preferUploadLocalChanges === true
        || pendingLocalAutoSyncUpload
        || hasLocalPlanCheckProgress();
    }

    function getAutoSyncDirectionForCurrentState(cloudUpdatedAt, options = {}){
      return chooseAutoSyncDirection({
        localUpdatedAt:getLocalUpdatedAt(),
        cloudUpdatedAt,
        preferUploadLocalChanges:shouldPreferLocalAutoSyncUpload(options)
      });
    }

    function getCloudErrorMessage(err){
      if(!err) return "未知错误";
      const parts = [err.code, err.message, err.details, err.hint]
        .filter(Boolean)
        .map((x) => String(x).trim())
        .filter(Boolean);
      return parts.length ? parts.join(" · ") : String(err);
    }

    function isMissingColumnError(err){
      const msg = getCloudErrorMessage(err).toLowerCase();
      return /column|schema|42703|pgrst204|does not exist/.test(msg);
    }

    function normalizeCloudSnapshot(row){
      if(!row) return null;
      const rawForm = row.form_json && typeof row.form_json === "object" ? row.form_json : {};
      const history = Array.isArray(row.history_json) ? row.history_json : [];
      const embeddedDailyLogs = rawForm.__dailyLogs && typeof rawForm.__dailyLogs === "object" ? rawForm.__dailyLogs : {};
      const embeddedPlanChecks = rawForm.__planChecks && typeof rawForm.__planChecks === "object" ? rawForm.__planChecks : {};
      const embeddedPlanCheckMeta = rawForm.__planCheckMeta && typeof rawForm.__planCheckMeta === "object" ? rawForm.__planCheckMeta : {};
      const embeddedPlanTemplate = rawForm.__planTemplate && typeof rawForm.__planTemplate === "object" ? rawForm.__planTemplate : DEFAULT_PLAN_TEMPLATE;
      const embeddedTempDailyPlanOverrides = rawForm.__tempDailyPlanOverrides && typeof rawForm.__tempDailyPlanOverrides === "object" ? rawForm.__tempDailyPlanOverrides : {};
      const embeddedAiWeeklySummaries = rawForm.__aiWeeklySummaries && typeof rawForm.__aiWeeklySummaries === "object" ? rawForm.__aiWeeklySummaries : {};
      const embeddedAiSettings = rawForm.__aiSettings && typeof rawForm.__aiSettings === "object" ? rawForm.__aiSettings : null;
      const embeddedAiFeedbackHistory = Array.isArray(rawForm.__aiFeedbackHistory) ? rawForm.__aiFeedbackHistory : [];
      const embeddedAiLastFeedback = rawForm.__aiLastFeedback && typeof rawForm.__aiLastFeedback === "object" ? rawForm.__aiLastFeedback : null;
      const embeddedAiPetState = rawForm.__aiPetState && typeof rawForm.__aiPetState === "object" ? rawForm.__aiPetState : null;
      const embeddedAiMilestones = rawForm.__aiMilestones && typeof rawForm.__aiMilestones === "object" ? rawForm.__aiMilestones : {};
      const embeddedCharacterCards = Array.isArray(rawForm.__characterCards) ? rawForm.__characterCards : [];
      const embeddedActiveCharacterCardId = typeof rawForm.__activeCharacterCardId === "string" ? rawForm.__activeCharacterCardId : "";
      const embeddedCharacterChatHistory = Array.isArray(rawForm.__characterChatHistory) ? rawForm.__characterChatHistory : [];
      const embeddedTrainingSession = rawForm.__trainingSession && typeof rawForm.__trainingSession === "object" ? rawForm.__trainingSession : null;
      return {
        id: row.id || row.uuid || row.row_id || null,
        user_id: row.user_id || "",
        form_json: rawForm,
        history_json: history,
        daily_logs_json: row.daily_logs_json && typeof row.daily_logs_json === "object" ? row.daily_logs_json : embeddedDailyLogs,
        plan_checks_json: row.plan_checks_json && typeof row.plan_checks_json === "object" ? row.plan_checks_json : embeddedPlanChecks,
        plan_check_meta_json: embeddedPlanCheckMeta,
        plan_template_json: row.plan_template_json && typeof row.plan_template_json === "object" ? row.plan_template_json : embeddedPlanTemplate,
        temp_daily_plan_overrides_json: embeddedTempDailyPlanOverrides,
        ai_weekly_summaries_json: embeddedAiWeeklySummaries,
        ai_settings_json: embeddedAiSettings,
        ai_feedback_history_json: embeddedAiFeedbackHistory,
        ai_last_feedback_json: embeddedAiLastFeedback,
        ai_pet_state_json: embeddedAiPetState,
        ai_milestones_json: embeddedAiMilestones,
        character_cards_json: embeddedCharacterCards,
        active_character_card_id: embeddedActiveCharacterCardId,
        character_chat_history_json: embeddedCharacterChatHistory,
        training_session_json: embeddedTrainingSession,
        updated_at: rawForm.__updatedAt || row.updated_at || row.modified_at || row.created_at || ""
      };
    }


    function cloudRecordToAppStateSnapshot(data){
      if(!data) return null;
      if(data.snapshot && typeof data.snapshot === "object" && !Array.isArray(data.snapshot)){
        return data.snapshot;
      }
      return {
        form: data.form_json || {},
        history: Array.isArray(data.history_json) ? data.history_json : [],
        dailyLogs: data.daily_logs_json || {},
        lastCloudSyncAt: data.updated_at || "",
        planChecks: data.plan_checks_json || {},
        planCheckMeta: data.plan_check_meta_json || {},
        planTemplate: data.plan_template_json || DEFAULT_PLAN_TEMPLATE,
        tempDailyPlanOverrides: data.temp_daily_plan_overrides_json || {},
        aiWeeklySummaries: data.ai_weekly_summaries_json || {},
        aiSettings: data.ai_settings_json || undefined,
        aiFeedbackHistory: data.ai_feedback_history_json || [],
        aiLastFeedback: data.ai_last_feedback_json || null,
        aiPetState: data.ai_pet_state_json || null,
        aiMilestones: data.ai_milestones_json || {},
        characterCards: data.character_cards_json || [],
        activeCharacterCardId: data.active_character_card_id || "",
        characterChatHistory: data.character_chat_history_json || [],
        recordProtocols: data.record_protocols_json || undefined,
        activeRecordProtocolId: data.active_record_protocol_id || "",
        recordProtocolDebug: data.record_protocol_debug || false,
        trainingSession: data.training_session_json || null,
        customExerciseLibrary: data.custom_exercise_library_json || undefined,
        exerciseTemplateDrafts: data.exercise_template_drafts_json || undefined,
        updatedAt: data.updated_at || ""
      };
    }

    function createSupabaseRowsFromAppStateSnapshot(userId, snapshot, updatedAt){
      const normalized = normalizeAppStateSnapshot({
        ...snapshot,
        lastCloudSyncAt: updatedAt,
        updatedAt
      });
      const richForm = {
        ...normalized.form,
        __dailyLogs: normalized.dailyLogs,
        __planChecks: normalized.planChecks,
        __planCheckMeta: normalized.planCheckMeta,
        __planTemplate: normalized.planTemplate,
        __tempDailyPlanOverrides: normalized.tempDailyPlanOverrides,
        __pageBackground: normalized.pageBackground,
        __aiWeeklySummaries: normalized.aiWeeklySummaries,
        __aiSettings: normalized.aiSettings,
        __aiFeedbackHistory: normalized.aiFeedbackHistory,
        __aiLastFeedback: normalized.aiLastFeedback,
        __aiPetState: normalized.aiPetState,
        __aiPetIcon: normalized.aiPetIcon,
        __aiMilestones: normalized.aiMilestones,
        __characterCards: normalized.characterCards,
        __activeCharacterCardId: normalized.activeCharacterCardId,
        __characterChatHistory: normalized.characterChatHistory,
        __recordProtocols: normalized.recordProtocols,
        __activeRecordProtocolId: normalized.activeRecordProtocolId,
        __recordProtocolDebug: normalized.recordProtocolDebug,
        __trainingSession: normalized.trainingSession,
        __customExerciseLibrary: normalized.customExerciseLibrary,
        __exerciseTemplateDrafts: normalized.exerciseTemplateDrafts,
        __lastCloudSyncAt: updatedAt,
        __updatedAt: updatedAt
      };

      const rowWithStructuredData = {
        user_id: userId,
        form_json: richForm,
        history_json: normalized.history,
        daily_logs_json: normalized.dailyLogs,
        plan_checks_json: normalized.planChecks,
        plan_template_json: normalized.planTemplate,
        updated_at: updatedAt
      };
      const rowWithDailyLogs = {
        user_id: userId,
        form_json: richForm,
        history_json: normalized.history,
        daily_logs_json: normalized.dailyLogs,
        updated_at: updatedAt
      };
      const rowWithDailyLogsNoUpdatedAt = {
        user_id: userId,
        form_json: richForm,
        history_json: normalized.history,
        daily_logs_json: normalized.dailyLogs
      };
      const rowDailyLogsMinimal = {
        user_id: userId,
        form_json: richForm,
        daily_logs_json: normalized.dailyLogs
      };
      const rowWithHistory = {
        user_id: userId,
        form_json: richForm,
        history_json: normalized.history
      };
      const rowMinimal = {
        user_id: userId,
        form_json: richForm
      };

      return [
        rowWithStructuredData,
        rowWithDailyLogs,
        rowWithDailyLogsNoUpdatedAt,
        rowDailyLogsMinimal,
        rowWithHistory,
        rowMinimal
      ];
    }

    function createSupabaseCloudAdapter(){
      return Object.freeze({
        async pullSnapshot({ userId, signal } = {}){
          return fetchCloudSnapshot(userId, signal);
        },
        async pushSnapshot({ userId, snapshot, updatedAt, previous, signal } = {}){
          const client = await getSupabaseClient();
          const rowAttempts = createSupabaseRowsFromAppStateSnapshot(userId, snapshot, updatedAt);
          async function writeRow(row){
            let query = null;
            if(previous && previous.id){
              query = client.from(SUPABASE_TABLE).update(row).eq("id", previous.id);
            }else if(previous){
              query = client.from(SUPABASE_TABLE).update(row).eq("user_id", userId);
            }else{
              query = client.from(SUPABASE_TABLE).insert(row);
            }
            return await applySupabaseAbortSignal(query, signal);
          }

          let writeRes = null;
          for(const row of rowAttempts){
            writeRes = await writeRow(row);
            if(!writeRes.error || !isMissingColumnError(writeRes.error)) break;
          }
          if(writeRes.error) throw writeRes.error;
          return { ok:true, updatedAt };
        },
        toAppSnapshot(record){
          return cloudRecordToAppStateSnapshot(record);
        }
      });
    }


    function applySupabaseAbortSignal(query, signal){
      return signal && query && typeof query.abortSignal === "function"
        ? query.abortSignal(signal)
        : query;
    }

    async function fetchCloudRows(userId, signal){
      const client = await getSupabaseClient();
      let res = await applySupabaseAbortSignal(client
        .from(SUPABASE_TABLE)
        .select("id,user_id,form_json,history_json,daily_logs_json,plan_checks_json,plan_template_json,updated_at")
        .eq("user_id", userId)
        .limit(20), signal);

      if(res.error && isMissingColumnError(res.error)){
        res = await applySupabaseAbortSignal(client
          .from(SUPABASE_TABLE)
          .select("id,user_id,form_json,history_json,daily_logs_json,updated_at")
          .eq("user_id", userId)
          .limit(20), signal);
      }

      if(res.error && isMissingColumnError(res.error)){
        res = await applySupabaseAbortSignal(client
          .from(SUPABASE_TABLE)
          .select("id,user_id,form_json,history_json,daily_logs_json")
          .eq("user_id", userId)
          .limit(20), signal);
      }

      if(res.error && isMissingColumnError(res.error)){
        res = await applySupabaseAbortSignal(client
          .from(SUPABASE_TABLE)
          .select("user_id,form_json,history_json,daily_logs_json,updated_at")
          .eq("user_id", userId)
          .limit(20), signal);
      }

      if(res.error && isMissingColumnError(res.error)){
        res = await applySupabaseAbortSignal(client
          .from(SUPABASE_TABLE)
          .select("user_id,form_json,history_json,daily_logs_json")
          .eq("user_id", userId)
          .limit(20), signal);
      }

      // 旧 Supabase 表可能没有 daily_logs_json 等列，继续回退到 form_json 内嵌数据。
      if(res.error && isMissingColumnError(res.error)){
        res = await applySupabaseAbortSignal(client
          .from(SUPABASE_TABLE)
          .select("user_id,form_json,history_json")
          .eq("user_id", userId)
          .limit(20), signal);
      }

      if(res.error && isMissingColumnError(res.error)){
        res = await applySupabaseAbortSignal(client
          .from(SUPABASE_TABLE)
          .select("user_id,form_json")
          .eq("user_id", userId)
          .limit(20), signal);
      }

      if(res.error) throw res.error;
      return Array.isArray(res.data) ? res.data : [];
    }

    async function fetchCloudSnapshot(userId, signal){
      const rows = await fetchCloudRows(userId, signal);
      const normalized = rows.map(normalizeCloudSnapshot).filter(Boolean);
      normalized.sort((a, b) => {
        const diff = parseTimeMs(b.updated_at) - parseTimeMs(a.updated_at);
        if(diff) return diff;
        const aLast = Array.isArray(a.history_json) ? Math.max(0, ...a.history_json.map((x) => Number(x && x.id) || 0)) : 0;
        const bLast = Array.isArray(b.history_json) ? Math.max(0, ...b.history_json.map((x) => Number(x && x.id) || 0)) : 0;
        return bLast - aLast;
      });
      return normalized[0] || null;
    }

    async function syncToCloud(showAlert = true, options = {}){
      const { skipVersionCheck = false } = options || {};
      if(!showAlert && !isAutoSyncEnabled() && !options.force){
        return false;
      }
      const user = await getCurrentUser();
      if(!user){
        if(showAlert) alert("请先登录云端，再同步");
        return false;
      }

      setCloudBusy(true);
      setCloudStatus("云端状态：正在上传本机记录...");
      const syncStartRevision = localAutoSyncRevision;
      try{
        const preferLocalPlanChecks = options.preferLocalPlanChecks === true;
        const result = await cloudSync.pushSnapshot({
          userId: user.id,
          reason: options.reason || "手动同步到云端",
          skipVersionCheck,
          preferLocalPlanChecks
        });

        if(result.blocked){
          setCloudStatus("云端状态：检测到云端版本更新");
          setCloudHint("已阻止旧设备把云端较新的进度覆盖掉。请先点“从云端恢复到本机”，再继续编辑。");
          if(showAlert){
            alert("检测到云端版本比当前设备更新。为了避免旧版本覆盖新进度，这次没有上传。请先点“从云端恢复到本机”。");
          }
          return false;
        }

        markLocalStateChanged("已同步到云端", result.updatedAt);
        pendingLocalAutoSyncUpload = result.needsResync === true || syncStartRevision !== localAutoSyncRevision;
        setLastCloudSyncAt(result.updatedAt);
        setCloudStatus(`云端状态：已同步到云端（${getCloudUserLabel(user)}）`);
        setCloudHint(isAutoSyncEnabled() ? "自动同步已开启：训练日历、打卡、模板和历史记录已同步。" : "以后换设备登录同一个 GitHub 账号后，可以点“从云端恢复到本机”。");
        if(showAlert) alert("已同步到 Supabase 云端");
        return true;
      }catch(err){
        console.error(err);
        const msg = getCloudErrorMessage(err);
        setCloudStatus("云端状态：同步失败");
        setCloudHint("同步失败：" + msg);
        if(showAlert) alert("同步失败：" + msg);
        return false;
      }finally{
        setCloudBusy(false);
      }
    }

    async function resolveAutoSyncState(reason = "自动同步检查", options = {}){
      if(autoSyncInFlight){
        autoSyncQueuedWhileInFlight = true;
        return false;
      }
      const user = await getCurrentUser();
      if(!user){
        setCloudHint("自动同步待命中：登录 GitHub 后，会先检查云端版本，再决定上传还是恢复。");
        return false;
      }

      autoSyncInFlight = true;
      setCloudStatus(`云端状态：正在检查版本（${reason}）...`);
      try{
        const cloudResult = await cloudSync.pullSnapshot({
          userId: user.id,
          reason
        });
        const localUpdatedAt = getLocalUpdatedAt();
        const direction = getAutoSyncDirectionForCurrentState(cloudResult.updatedAt, options);

        if(!cloudResult.ok || cloudResult.missing){
          setCloudHint("云端还没有记录，已准备上传当前设备内容。");
          return await syncToCloud(false, {
            skipVersionCheck: true,
            reason,
            preferLocalPlanChecks: shouldPreferLocalAutoSyncUpload(options)
          });
        }

        if(direction === "restore"){
          suppressAutoSync = true;
          try{
            const state = cloudSync.restoreSnapshot(cloudResult.snapshot, {
              source:"自动云端恢复",
              reason
            });
            applyAppStateToUi(state, { reason:"自动云端恢复" });
            markLocalStateChanged("自动恢复较新的云端版本", state.updatedAt || cloudResult.updatedAt || new Date().toISOString());
          }finally{
            suppressAutoSync = false;
          }
          setCloudStatus(`云端状态：已自动恢复较新的云端版本（${getCloudUserLabel(user)}）`);
          setCloudHint("已优先保留云端新版本，避免旧设备登录后把进度回滚。");
          return true;
        }

        if(direction === "upload"){
          const uploaded = await syncToCloud(false, {
            skipVersionCheck: true,
            reason,
            preferLocalPlanChecks: shouldPreferLocalAutoSyncUpload(options)
          });
          if(uploaded){
            setCloudHint(options.preferUploadLocalChanges
              ? "本机刚有修改，已与云端合并并上传。"
              : "当前设备版本更新，已自动上传到云端。");
          }
          return uploaded;
        }

        setCloudStatus(`云端状态：已登录 ${getCloudUserLabel(user)}`.trim());
        setCloudHint("本机与云端版本一致，无需自动同步。");
        return true;
      }catch(err){
        console.error(err);
        setCloudStatus("云端状态：版本检查失败");
        setCloudHint("自动同步已暂停：" + getCloudErrorMessage(err) + "。你仍然可以手动同步或从云端恢复。");
        return false;
      }finally{
        autoSyncInFlight = false;
        if(autoSyncQueuedWhileInFlight){
          autoSyncQueuedWhileInFlight = false;
          clearTimeout(autoSyncTimer);
          autoSyncTimer = setTimeout(() => {
            runAutoSync().catch((err) => {
              console.error("自动补同步失败", err);
            });
          }, 0);
        }
      }
    }

    async function runAutoSync(){
      if(!isAutoSyncEnabled()) return false;
      const preferUploadLocalChanges = pendingLocalAutoSyncUpload;
      const ok = await resolveAutoSyncState(autoSyncReason || "本机数据变化", {
        preferUploadLocalChanges
      });
      return ok;
    }

    async function toggleAutoSync(){
      const next = !isAutoSyncEnabled();
      setAutoSyncEnabled(next);
      if(next){
        setCloudHint("自动同步已开启：以后会先比较本机和云端版本，再决定上传还是恢复。")
        const user = await getCurrentUser();
        if(user){
          resolveAutoSyncState("开启自动同步后检查版本").catch((err) => {
            console.error("开启自动同步后检查失败", err);
          });
        }
      }else{
        clearTimeout(autoSyncTimer);
        setCloudHint("自动同步已关闭：后续请手动点“立即同步到云端”。")
      }
    }

    function getLocalSnapshot(){
      appState.load();
      const snapshot = appState.exportSnapshot();
      return {
        ...snapshot,
        form: {
          ...snapshot.form,
          __pageBackground: snapshot.pageBackground
        },
        aiSettings: getAiSettingsForBackup(),
        updatedAt: getLocalUpdatedAt() || snapshot.updatedAt
      };
    }

    function applyAppStateToUi(state, options = {}){
      const snapshot = state || appState.getState();
      activePlanDay = normalizeAppStateNumber(snapshot.activePlanDay, 0);
      counterValue = normalizeAppStateNumber(snapshot.counterValue, 0);
      timerRemainingMs = normalizeAppStateNumber(snapshot.timerRemainingMs, 60000);
      timerInitialMs = normalizeAppStateNumber(snapshot.timerInitialMs, 60000);
      timerEndAt = normalizeAppStateNumber(snapshot.timerEndAt, 0);
      timerRunning = !!snapshot.timerRunning;
      timerAlarmPending = !!snapshot.timerAlarmPending;

      if(options.stopTimers !== false){
        timerRunning = false;
        timerAlarmPending = false;
        timerAlarmActive = false;
        timerAudioUnlocked = false;
        timerAlarmSession = 0;
        stopTimerInterval();
        stopAlarmLoop();
        appState.patch({
          timerRunning,
          timerAlarmPending,
          timerRemainingMs,
          timerInitialMs,
          timerEndAt
        }, { reason: options.reason || "刷新本地状态到界面" });
      }

      setForm(snapshot.form || defaultForm);
      renderHistory();
      renderCounter();
      syncTimerInputsFromInitial();
      renderTimer();
      renderPlan();
      applyPageBackground(snapshot.pageBackground || "");
      updateAiSettingsUi();
      updateAiPetVisibility();
      renderCharacterCards();
      renderCharacterChat();
      if(typeof renderRecordProtocolUi === "function") renderRecordProtocolUi();
      if(typeof renderExerciseLibrary === "function"){
        exerciseLibraryCache = null;
        renderExerciseLibrary();
      }
      updateRestoreDraftButton();
      updateSummary();
    }

    function applyLocalSnapshot(payload){
      suppressAutoSync = true;
      try{
        const state = appState.importSnapshot(payload || {}, { source:"恢复本地状态" });
        applyAppStateToUi(state, { reason:"恢复本地状态" });
        markLocalStateChanged("从云端恢复到本机", state.updatedAt || new Date().toISOString());
      }finally{
        suppressAutoSync = false;
      }
    }

    async function getCurrentUser(){
      const client = await getSupabaseClient();
      const { data, error } = await client.auth.getUser();
      if(error) return null;
      return data.user || null;
    }

    async function refreshCloudUi(){
      const user = await getCurrentUser();
      if(user){
        setCloudStatus(`云端状态：已登录 ${getCloudUserLabel(user)}`.trim());
        setCloudHint(isAutoSyncEnabled()
          ? "自动同步已开启：本机变化会自动上传；你也可以手动同步或从云端恢复。"
          : "现在可以手动同步到云端，或从云端恢复到本机。");
      }else{
        setCloudStatus("云端状态：未登录");
        setCloudHint(isAutoSyncEnabled()
          ? "自动同步已开启，但当前未登录；请先使用 GitHub 登录。"
          : "首次使用：点“使用 GitHub 登录”，登录成功后再同步。");
      }
      updateAutoSyncUi();
    }

    async function signInWithGitHub(){
      setCloudBusy(true);
      try{
        const client = await getSupabaseClient();
        const { error } = await client.auth.signInWithOAuth({
          provider: "github",
          options: {
            redirectTo: window.location.origin + window.location.pathname
          }
        });
        if(error) throw error;
        setCloudStatus("云端状态：正在跳转 GitHub 登录...");
        setCloudHint("完成 GitHub 授权后，会自动回到当前网页。")
      }catch(err){
        console.error(err);
        alert("GitHub 登录失败：" + (err.message || "未知错误"));
        setCloudStatus("云端状态：登录失败");
      }finally{
        setCloudBusy(false);
      }
    }

    async function signOutCloud(){
      setCloudBusy(true);
      try{
        const client = await getSupabaseClient();
        const { error } = await client.auth.signOut();
        if(error) throw error;
        await refreshCloudUi();
        alert("已退出云端登录");
      }catch(err){
        console.error(err);
        alert("退出登录失败：" + (err.message || "未知错误"));
      }finally{
        setCloudBusy(false);
      }
    }

    async function restoreFromCloud(){
      const user = await getCurrentUser();
      if(!user){
        alert("请先登录云端，再恢复");
        return;
      }
      const ok = confirm("确定用云端记录覆盖当前本机记录吗？建议先导出 JSON 备份。");
      if(!ok) return;

      setCloudBusy(true);
      setCloudStatus("云端状态：正在读取云端记录...");
      try{
        const result = await cloudSync.pullSnapshot({
          userId: user.id,
          reason: "从云端恢复到本机"
        });
        if(!result.ok || result.missing){
          alert("云端还没有记录，请先在当前设备点一次“立即同步到云端”。");
          setCloudStatus("云端状态：当前账号还没有云端记录");
          return;
        }
        suppressAutoSync = true;
        try{
          const state = cloudSync.restoreSnapshot(result.snapshot, {
            source:"云端恢复",
            reason:"从云端恢复到本机"
          });
          applyAppStateToUi(state, { reason:"从云端恢复到本机" });
          markLocalStateChanged("从云端恢复到本机", state.updatedAt || result.updatedAt || new Date().toISOString());
        }finally{
          suppressAutoSync = false;
        }
        setCloudStatus(`云端状态：已从云端恢复（${getCloudUserLabel(user)}）`);
        setCloudHint("本机记录已被云端版本覆盖。")
        alert("已从 Supabase 云端恢复到本机");
      }catch(err){
        console.error(err);
        const msg = getCloudErrorMessage(err);
        setCloudStatus("云端状态：恢复失败");
        setCloudHint("恢复失败：" + msg);
        alert("恢复失败：" + msg);
      }finally{
        setCloudBusy(false);
      }
    }

    const DEFAULT_TRAINING_MODULES = [
      {
        id:"chest_strength",
        name:"胸部主练 + 三头",
        type:"training",
        focus:"胸部厚度、上胸刺激、肱三头力量和俯卧撑动作质量",
        items:[
          "热身：肩绕环1分钟 + 肩胛俯卧撑2组 x 12次",
          "宽距俯卧撑3组 x 12-15次｜下降2秒，底部停1秒｜休息90秒",
          "下斜俯卧撑3组 x 8-12次｜双脚垫高20-30cm｜休息120秒",
          "窄距俯卧撑3组 x 10-15次｜保留1-2次余力｜休息90秒",
          "哑铃地板卧推3组 x 15-20次｜5kg/手，下降3秒",
          "哑铃侧平举3组 x 15-20次｜2.5kg/手，顶端停1秒",
          "胸部与肱三头轻拉伸5分钟",
          "腹部补充：死虫式2组 x 每侧10次｜慢速控制，腰部贴地"
        ],
        protein:"训练后补充1份蛋白粉，并在正餐中保证主食和肉蛋奶。"
      },
      {
        id:"back_strength",
        name:"背部主练 + 二头",
        type:"training",
        focus:"引体向上能力、背阔肌宽度、肩胛后缩和肱二头刺激",
        items:[
          "热身：肩胛引体2组 x 6-8次 + 弹力绳拉开1组 x 20次",
          "引体向上5组 x 6-7次｜目标总次数30-33次｜休息150-180秒",
          "弹力绳坐姿划船4组 x 15-20次｜先后缩肩胛，再拉动手臂",
          "单臂哑铃划船3组 x 每侧15-20次｜5kg，顶端停2秒",
          "弹力绳面拉3组 x 18-20次｜避免耸肩",
          "哑铃弯举3组 x 15-20次｜5kg/手，下降2-3秒",
          "主动悬垂2组 x 25-35秒｜双臂伸直，肩胛轻微下沉",
          "腹部补充：悬垂屈膝举腿2组 x 8-10次｜不摆动身体"
        ],
        protein:"训练后补充1份蛋白粉，晚饭保证肉类、鸡蛋或牛奶。"
      },
      {
        id:"posture_recovery",
        name:"恢复 + 肩胛姿态修正",
        type:"training",
        focus:"缓解含胸和肩部前倾，恢复肩袖、肩胛与核心控制",
        items:[
          "轻松散步15-25分钟",
          "墙面滑手3组 x 10-12次｜腰背贴墙，肋骨不要外翻",
          "弹力绳肩外旋3组 x 每侧15次｜使用轻阻力",
          "肩胛俯卧撑3组 x 12-15次｜手肘保持伸直",
          "死虫式3组 x 每侧10-12次｜腰部贴紧瑜伽垫",
          "胸小肌拉伸2组 x 每侧30-40秒",
          "背阔肌拉伸2组 x 每侧30-40秒",
          "腹部补充：鸟狗2组 x 每侧10次｜保持骨盆稳定"
        ],
        protein:"低强度恢复日不强制蛋白粉，保证正常三餐和充足饮水。"
      },
      {
        id:"legs_core",
        name:"腿部 + 核心",
        type:"training",
        focus:"下肢肌肉、髋部后链、单腿稳定和腹部控制",
        items:[
          "热身：徒手深蹲2组 x 15次 + 髋踝活动2分钟",
          "双哑铃杯式深蹲4组 x 15-20次｜总负重10kg｜休息90-120秒",
          "保加利亚分腿蹲3组 x 每侧10-12次｜先徒手，稳定后持哑铃",
          "双哑铃罗马尼亚硬拉4组 x 15-20次｜5kg/手，髋部向后移动",
          "单腿臀桥3组 x 每侧12-15次｜顶端停2秒",
          "腹部主训练：悬垂屈膝举腿3组 x 8-12次 + 侧平板支撑3组 x 每侧30-45秒"
        ],
        protein:"腿部训练后补充1份蛋白粉，并保证足量米饭、面食或其他碳水。"
      },
      {
        id:"shoulder_focus",
        name:"肩部强化 + 上背稳定",
        type:"training",
        focus:"肩中束、肩后束、肩部推力和肩胸连接处的视觉改善",
        items:[
          "热身：肩绕环1分钟 + 弹力绳肩外旋2组 x 每侧12次",
          "折刀俯卧撑3组 x 8-12次｜髋部抬高，肩部主导｜休息120秒",
          "哑铃肩推3组 x 12-15次｜5kg/手，不要过度后仰",
          "哑铃侧平举4组 x 15-25次｜2.5kg/手，手肘略高于手腕",
          "俯身反向飞鸟3组 x 15-20次｜2.5kg/手",
          "弹力绳面拉3组 x 18-20次｜顶端停1秒",
          "弹力绳拉开2组 x 20-25次｜作为收尾，不做到力竭",
          "腹部补充：平板支撑2组 x 30-45秒｜收紧臀部与腹部"
        ],
        protein:"训练后正常补充蛋白质，避免空腹训练。"
      },
      {
        id:"arms_core",
        name:"手臂 + 腹部补强",
        type:"training",
        focus:"肱二头、肱三头、前臂和腹部训练量补充",
        items:[
          "热身：手腕活动1分钟 + 轻阻力弹力绳弯举1组 x 20次",
          "哑铃交替弯举3组 x 每侧15-18次｜5kg，身体不要借力",
          "哑铃锤式弯举3组 x 15-18次｜5kg/手",
          "双手哑铃过顶臂屈伸3组 x 15-20次｜使用一只5kg哑铃",
          "双杠辅助臂屈伸3组 x 6-10次｜脚尖轻触地面辅助，肩部无痛才做",
          "腹部主训练：卷腹3组 x 20次 + 反向卷腹3组 x 12-15次"
        ],
        protein:"作为辅助训练日，训练后按正常习惯补充蛋白质即可。"
      },
      {
        id:"full_rest",
        name:"完全休息",
        type:"rest",
        focus:"降低累积疲劳，恢复肌肉、关节和训练表现",
        items:[
          "不进行俯卧撑、引体向上或力竭训练",
          "可轻松散步15-25分钟",
          "胸、背、肩、髋轻度拉伸5-8分钟",
          "记录肩、肘、腕和膝关节是否出现疼痛",
          "保证充足睡眠；前一晚睡眠不足6小时，下一训练日总组数减少约三分之一",
          "轻核心恢复：腹式呼吸配合腹部收紧2组 x 5次深呼吸｜不做到疲劳"
        ],
        protein:"不强制蛋白粉，正常三餐和固定加餐不要省。"
      }
    ];


    function getWeeklyTrainingModules(){
      const template=getPlanTemplate();
      const modules=new Map(DEFAULT_TRAINING_MODULES.map(m=>[m.id,{...m,items:m.items.slice()}]));
      for(const module of (template.modules||[]))if(module?.id&&Array.isArray(module.items))modules.set(module.id,{...module,items:module.items.slice()});
      return Array.from(modules.values());
    }

    // Replace plans at fixed dates; performed training stays on the date it happened.
    function applyWeeklyDayOrder(order){
      const before=getPlanDays();
      if(!Array.isArray(order)||order.length!==before.length||new Set(order).size!==before.length||order.some(i=>!Number.isInteger(i)||i<0||i>=before.length))throw new Error('无效的星期顺序');
      return applyWeeklyDayContents(order.map(i=>({...before[i],items:before[i].items.slice()})));
    }

    function applyWeeklyDayContents(contents){
      const before=getPlanDays();
      if(contents.length!==before.length)throw new Error('星期数量不匹配');
      const keys=[PLAN_TEMPLATE_KEY,TEMP_DAILY_PLAN_OVERRIDES_KEY,PLAN_CHECKS_KEY,PLAN_CHECK_META_KEY,DAILY_LOGS_KEY];
      const saved=Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)]));
      try{
        contents.forEach((source,i)=>{
          const target=before[i],next={...source,day:target.day,weekday:target.weekday};
          if(JSON.stringify([target.focus,target.items,target.moduleId])===JSON.stringify([next.focus,next.items,next.moduleId]))return;
          persistVisualPlanDay(i,next,'week',next.items.map(text=>target.items.indexOf(text)),target);
        });
        const template=getPlanTemplate();
        template.modules=getWeeklyTrainingModules();
        template.schedule={weekStart:getCurrentWeekRange().start,moduleOrder:contents.map((d,i)=>d.moduleId||`day-${i}`),updatedAt:new Date().toISOString()};
        localStorage.setItem(PLAN_TEMPLATE_KEY,JSON.stringify(template));appState.load();queueAutoSync('本周训练模块顺序调整');
      }catch(error){Object.entries(saved).forEach(([k,v])=>v===null?localStorage.removeItem(k):localStorage.setItem(k,v));appState.load();throw error;}
      return getPlanDays();
    }

    function changeScheduledTrainingModule(dayIndex,moduleId){
      const module=getWeeklyTrainingModules().find(m=>m.id===moduleId);
      if(!module)throw new Error('未找到训练模块');
      const days=getPlanDays();
      days[dayIndex]={...days[dayIndex],moduleId:module.id,moduleName:module.name,moduleType:module.type,focus:module.focus||module.name,items:module.items.slice(),protein:module.protein||''};
      return applyWeeklyDayContents(days);
    }




    function setPlanTemplate(template, clearChecks = false){
      const normalized = normalizePlanTemplate(template);
      const previousDays=getPlanDays();
      const keys=[PLAN_TEMPLATE_KEY,TEMP_DAILY_PLAN_OVERRIDES_KEY,PLAN_CHECKS_KEY,PLAN_CHECK_META_KEY,DAILY_LOGS_KEY];
      const before=Object.fromEntries(keys.map(key=>[key,localStorage.getItem(key)]));
      if(window.TrainingCore)window.TrainingCore.persistBackup(localStorage,keys,'gain-plan-editor-v1-backup');
      try{
        localStorage.setItem(PLAN_TEMPLATE_KEY, JSON.stringify(normalized));
        // Single-day adjustments are independent of the reusable weekly template.
        normalized.days.forEach((day,i)=>{
          if(previousDays[i] && !isActivePlanOverride(getTempDailyPlanOverrides()[String(i)]) && JSON.stringify(previousDays[i])!==JSON.stringify(day)){
            persistVisualPlanDay(i,day,'base',day.items.map(text=>previousDays[i].items.indexOf(text)),previousDays[i]);
          }
        });
        appState.load();
      }catch(error){
        Object.entries(before).forEach(([key,value])=>value===null?localStorage.removeItem(key):localStorage.setItem(key,value));
        appState.load();throw error;
      }
      queueAutoSync(clearChecks ? "导入或重置训练模板" : "训练模板更新");
    }




    function parseTrainingPlanImport(text){
      const parsed=JSON.parse(String(text).replace(/^\uFEFF/, ""));
      let data=parsed?.plan && !parsed.days ? parsed.plan : parsed;
      if(data && !data.days && Array.isArray(data.modules))data={...data,days:materializeModuleDays(data)};
      if(!data || !Array.isArray(data.days) || !data.days.length || data.days.length>7) throw new Error("days 必须包含 1–7 天训练计划");
      const weekdays=new Set();
      data.days.forEach((day,i)=>{
        if(!day || !Array.isArray(day.items) || day.items.some(x=>typeof x!=="string" && !(x && typeof x==='object' && (x.name||x.title||x.exercise||x.item||x.text)))) throw new Error(`第 ${i+1} 天的 items 必须是动作数组`);
        if(day.items.some(x=>!normalizePlanItemText(x))) throw new Error(`第 ${i+1} 天有空动作`);
        const weekday=inferPlanWeekday(day,i);
        if(weekdays.has(weekday)) throw new Error("训练日期重复，请每个星期只设置一天");
        weekdays.add(weekday);
      });
      return normalizePlanTemplate(data);
    }


    function mergeDailyPlanOverrides(local={},remote={}){
      const result={};
      for(const key of new Set([...Object.keys(local||{}),...Object.keys(remote||{})])){
        const a=local?.[key],b=remote?.[key];
        const rank=v=>`${v?.weekStart||""}|${v?.updatedAt||v?.createdAt||""}|${v?.deletedAt||""}|${JSON.stringify(v||{})}`;
        result[key]=!a?b:!b?a:rank(a)>=rank(b)?a:b;
      }
      return result;
    }

    // Reconcile rows by their prior position, never by the new positional checkbox key.
    function persistVisualPlanDay(dayIndex,day,scope="week",rowOrigins=[],previousDay=null){
      const original=previousDay || getPlanDays()[dayIndex];
      if(!original || !Array.isArray(day.items) || day.items.some(x=>!String(x).trim())) throw new Error("训练项目不能为空");
      const template=getPlanTemplate(),overrides=getTempDailyPlanOverrides();
      const checks=getPlanChecks(),meta=getPlanCheckMeta(),oldChecks={...checks},oldMeta={...meta};
      const now=new Date().toISOString(),weekStart=getCurrentWeekRange().start;
      const date=getDateForPlanDayInCurrentWeek(original.day,dayIndex),logs=getDailyLogs(),prior=logs[date];
      const used=new Set();
      const origins=day.items.map((text,i)=>{
        const explicit=rowOrigins.length ? rowOrigins[i] : original.items.indexOf(text);
        if(!Number.isInteger(explicit)||explicit<0||explicit>=original.items.length||used.has(explicit))return -1;
        used.add(explicit);return explicit;
      });
      Object.keys(checks).filter(k=>k.startsWith(`d${dayIndex}_i`)).forEach(k=>delete checks[k]);
      Object.keys(meta).filter(k=>k.startsWith(`d${dayIndex}_i`)).forEach(k=>delete meta[k]);
      day.items.forEach((text,i)=>{
        const origin=origins[i],oldKey=`d${dayIndex}_i${origin}`,newKey=`d${dayIndex}_i${i}`;
        // A changed dose needs a new completion decision; training facts remain intact.
        if(origin>=0 && JSON.stringify(getPlanItemTargetDose(original.items[origin]))===JSON.stringify(getPlanItemTargetDose(text)) && getExerciseActionForPlanItem(original.items[origin]).exerciseKey===getExerciseActionForPlanItem(text).exerciseKey){
          if(oldChecks[oldKey])checks[newKey]=true;
          if(oldMeta[oldKey])meta[newKey]=oldMeta[oldKey];
        }
      });
      const clean={day:day.day,weekday:original.weekday,focus:day.focus,items:day.items.slice(),protein:day.protein, moduleId:day.moduleId||original.moduleId||"",moduleName:day.moduleName||original.moduleName||"",moduleType:day.moduleType||original.moduleType||""};
      if(scope==='template' || scope==='base'){
        template.days[dayIndex]=clean;
        if(scope==='template' && clean.moduleId && Array.isArray(template.modules)){const module=template.modules.find(m=>m.id===clean.moduleId);if(module)Object.assign(module,{focus:clean.focus,items:clean.items.slice(),protein:clean.protein});}
      }
      if(scope!=='base')overrides[String(dayIndex)]={...clean,source:'visual_plan_editor',message:'网页内编辑',createdAt:overrides[String(dayIndex)]?.createdAt||now,updatedAt:now,weekStart};
      if(prior){
        const idMap=new Map(),oldProgress=prior.planProgressItems||[];
        const progress=day.items.map((text,i)=>{
          const candidate=oldProgress.find(p=>p.sourcePlanItemIndex===origins[i] || p.planCheckKey===`d${dayIndex}_i${origins[i]}`);
          const old=candidate?.exerciseKey===getExerciseActionForPlanItem(text).exerciseKey?candidate:null;
          const next=buildPlanProgressItem(dayIndex,i,text,old?[old]:[],checks);
          if(old && JSON.stringify(getPlanItemTargetDose(old.snapshotItemText))!==JSON.stringify(getPlanItemTargetDose(text))){
            next.completedAmount=0;next.status='active';next.setRecordBaseAmount=0;
          }
          if(old)idMap.set(old.itemId,next.itemId);
          return next;
        });
        const entries=(prior.exerciseEntries||[]).map(e=>{
          if(!e.planItemId)return e;
          if(!idMap.has(e.planItemId))return {...e,previousPlanItemId:e.planItemId,planItemId:null,reconciliationState:'unlinked'};
          const nextId=idMap.get(e.planItemId),old=oldProgress.find(p=>p.itemId===e.planItemId),next=progress.find(p=>p.itemId===nextId);
          const changedDose=JSON.stringify(getPlanItemTargetDose(old.snapshotItemText))!==JSON.stringify(getPlanItemTargetDose(next.snapshotItemText));
          return {...e,planItemId:nextId,...(changedDose?{reconciliationState:'needs_confirmation'}:{})};
        });
        logs[date]={...prior,planDay:clean.day,focus:clean.focus,allItems:clean.items,planProgressItems:progress,exerciseEntries:entries,
          planEditedAt:now,updatedAtIso:now,snapshotVersion:Number(prior.snapshotVersion||1)+1,
          planRevisions:[...(prior.planRevisions||[]),{at:now,allItems:prior.allItems||original.items,planProgressItems:oldProgress}],
          completedItems:clean.items.filter((_,i)=>checks[`d${dayIndex}_i${i}`]),totalItems:clean.items.length,isTemporaryPlan:true};
        logs[date].completedCount=logs[date].completedItems.length;
        if(window.TrainingCore)window.TrainingCore.rebuildSetProgress(logs[date]);
        for(const item of progress)if(item.setRecordManaged){if(item.status==='completed')checks[item.planCheckKey]=true;else delete checks[item.planCheckKey];}
        logs[date].completedItems=clean.items.filter((_,i)=>checks[`d${dayIndex}_i${i}`]);
        logs[date].completedCount=logs[date].completedItems.length;
      }
      const writes={ [PLAN_TEMPLATE_KEY]:template,[TEMP_DAILY_PLAN_OVERRIDES_KEY]:overrides,[PLAN_CHECKS_KEY]:checks,[PLAN_CHECK_META_KEY]:meta,[DAILY_LOGS_KEY]:logs };
      if(window.TrainingCore){
        window.TrainingCore.persistBackup(localStorage,[PLAN_TEMPLATE_KEY,TEMP_DAILY_PLAN_OVERRIDES_KEY,PLAN_CHECKS_KEY,PLAN_CHECK_META_KEY,DAILY_LOGS_KEY],'gain-plan-editor-v1-backup');
        window.TrainingCore.persistTransaction(localStorage,writes);
      }else Object.entries(writes).forEach(([key,value])=>localStorage.setItem(key,JSON.stringify(value)));
      appState.load();queueAutoSync("可视化训练计划编辑");
      return getPlanDays()[dayIndex];
    }




    function setTempDailyPlanOverrides(overrides, options = {}){
      const normalized = normalizeTempDailyPlanOverrides(overrides);
      const before=getPlanDays();
      Object.entries(normalized).forEach(([key,value])=>{
        const i=Number(key),old=before[i];
        if(!old)return;
        const next=isActivePlanOverride(value)?value:getPlanTemplate().days[i];
        if(next && JSON.stringify(old.items)!==JSON.stringify(next.items)){
          persistVisualPlanDay(i,{...old,...next},"week",next.items.map(text=>old.items.indexOf(text)));
        }
      });
      localStorage.setItem(TEMP_DAILY_PLAN_OVERRIDES_KEY, JSON.stringify(normalized));
      if(options.sync !== false) queueAutoSync("AI 临时训练计划更新");
      return normalized;
    }

    function clearTempDailyPlanOverrides(options = {}){
      localStorage.removeItem(TEMP_DAILY_PLAN_OVERRIDES_KEY);
      if(options.sync) queueAutoSync("清空 AI 临时训练计划");
    }

    function clearTempDailyPlanOverride(dayIndex, options = {}){
      const overrides = getTempDailyPlanOverrides();
      overrides[String(dayIndex)] = { ...(overrides[String(dayIndex)] || {}), items:[], deletedAt:new Date().toISOString(), updatedAt:new Date().toISOString(), weekStart:getCurrentWeekRange().start };
      setTempDailyPlanOverrides(overrides, options);
    }



    function setPlanChecks(data){
      domainPersistence.setJson(PLAN_CHECKS_KEY, data || {});
      queueAutoSync("训练打卡更新");
    }

    function countTotalPlanItems(days = getPlanDays()){
      return trainingPlan.countTotalItems(days);
    }

    function countCheckedItems(checks = getPlanChecks(), days = getPlanDays()){
      return trainingPlan.countCheckedItems(checks, days);
    }

    function calcPlanPercent(checks = getPlanChecks(), days = getPlanDays()){
      return trainingPlan.calcPercent(checks, days);
    }

    function buildPlanSummary(checks = getPlanChecks(), days = getPlanDays()){
      return trainingPlan.buildSummary(checks, days);
    }

    function normalizeGuideQuery(text){
      return String(text || "").trim().toLowerCase();
    }

    function findGuideByItem(itemText){
      const text = String(itemText || "");
      const match = EXERCISE_GUIDES
        .flatMap((entry) => (entry.keywords || []).map((keyword) => ({ entry, keyword })))
        .filter((item) => text.includes(item.keyword))
        .sort((a, b) => b.keyword.length - a.keyword.length)[0];
      if(!match) return null;
      return {
        ...match.entry,
        title: match.keyword
      };
    }

    function findGifByItem(itemText){
      const text = String(itemText || "");
      const guide = findGuideByItem(text);
      if(guide){
        const guideKey = uniqueCleanList([guide.displayName, guide.title, guide.keywords])
          .filter((keyword) => text.includes(keyword) && EXERCISE_GIF_MAP[keyword])
          .sort((a, b) => b.length - a.length)[0];
        if(guideKey){
          return {
            keyword: guideKey,
            ...EXERCISE_GIF_MAP[guideKey]
          };
        }
      }
      const matchedKey = Object.keys(EXERCISE_GIF_MAP)
        .filter((keyword) => text.includes(keyword))
        .sort((a, b) => b.length - a.length)[0];
      if(!matchedKey) return null;
      return {
        keyword: matchedKey,
        ...EXERCISE_GIF_MAP[matchedKey]
      };
    }

    function renderGuideMediaCard(media, options = {}){
      const path = media?.path || (media?.gif ? `gifs/${media.gif}` : "");
      if(!path){
        return `<div class="softbox" style="margin-top:14px;">${escapeHtml(options.emptyText || "当前这个动作没有匹配到本地 GIF，先显示文字图解和注意事项。")}</div>`;
      }
      if(window.ExerciseMedia) return window.ExerciseMedia.render(media,options);
      const label = media?.label || options.fallbackLabel || "动作图解";
      const note = media?.note || options.defaultNote || "本地 GIF 动作轨迹演示。";
      const sourceLink = media?.sourceUrl
        ? `<div class="guide-meta" style="margin-top:6px;"><a class="guide-source-link" href="${escapeHtml(media.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(media.sourceLabel || "素材来源")}</a></div>`
        : "";
      return `
        <div style="margin-top:14px;border-radius:18px;overflow:hidden;border:1px solid rgba(148,163,184,.16);background:rgba(255,255,255,.62);">
          <img class="exercise-library-media" src="${escapeHtml(path)}" alt="${escapeHtml(label)} 动图" style="display:block;width:100%;max-height:min(42vh,360px);object-fit:contain;background:#ffffff;padding:8px;margin-top:0;" loading="lazy" decoding="async" />
          <div style="padding:12px 14px;">
            <div style="font-size:14px;font-weight:700;line-height:1.5;">${escapeHtml(label)}</div>
            <div class="guide-meta" style="margin-top:6px;">${escapeHtml(note)}</div>
            ${sourceLink}
          </div>
        </div>
      `;
    }

    function doesGuideMatchQuery(itemText, keyword){
      const query = normalizeGuideQuery(keyword);
      if(!query) return false;
      const item = String(itemText || "").toLowerCase();
      const guide = findGuideByItem(itemText);
      if(item.includes(query)) return true;
      if(!guide) return false;
      return [guide.title, ...(guide.keywords || []), ...(guide.focus || [])]
        .map((v) => String(v || "").toLowerCase())
        .some((v) => v.includes(query));
    }

    function renderPlanGuideModal(){
      const content = $("planGuideModalContent");
      if(!content) return;

      if(!activeGuideItemText){
        content.innerHTML = `
          <div style="font-size:22px;font-weight:800;margin-bottom:10px;">训练动作图解</div>
          <div class="softbox">点一下训练动作后，这里会显示对应图解和注意事项。</div>
        `;
        return;
      }

      if(window.TrainingEnhancements){
        const action = getExerciseActionForPlanItem(activeGuideItemText);
        const canonical = getExerciseLibrary().find(entry => entry.exerciseKey === action?.exerciseKey);
        if(canonical){
          window.TrainingEnhancements.showGuide(canonical);
          const note = document.createElement("div");
          note.className = "softbox";
          note.textContent = `当天计划：${activeGuideItemText}`;
          content.prepend(note);
          return;
        }
      }
      const guide = findGuideByItem(activeGuideItemText);
      const gifInfo = findGifByItem(activeGuideItemText);
      const focus = guide?.focus?.length ? guide.focus.join("、") : "按计划动作执行";
      const cautions = guide?.cautions?.length
        ? guide.cautions.map((item) => `<li>${escapeHtml(item)}</li>`).join("")
        : `<li>先用你能稳定控制的重量和幅度。</li><li>有明显关节疼痛时立即停下。</li>`;
      const gifBlock = renderGuideMediaCard(gifInfo, { fallbackLabel:guide?.title || activeGuideItemText });

      content.innerHTML = `
        <div class="guide-result" style="margin-top:0;background:transparent;border:none;padding:0;">
          <div class="guide-top">
            <div>
              <div class="guide-title">${escapeHtml(guide?.title || activeGuideItemText)}</div>
              <div class="guide-meta">来自：${escapeHtml(activeGuideDayName || "当前训练日")}</div>
              <div class="guide-meta">计划动作：${escapeHtml(activeGuideItemText)}</div>
              <div class="guide-meta">发力重点：${escapeHtml(focus)}</div>
            </div>
          </div>
          ${gifBlock}
          <div class="guide-diagram">${escapeHtml(guide?.diagram || "当前只找到计划中的动作名称，暂时没有内置图解。")}</div>
          <ul class="guide-list">${cautions}</ul>
        </div>
      `;
    }

    function closePlanGuideModal(){
      const modal = $("planGuideModal");
      if(modal) modal.style.display = "none";
    }

    function renderPlanGuideSearchResults(){
      const box = $("planGuideSearchResults");
      if(!box) return;
      if(!box) return;

      const query = normalizeGuideQuery(planGuideQuery);
      if(!query){
        box.className = "softbox";
        box.textContent = "输入关键词后，这里会显示动作图解、发力重点和注意事项。";
        return;
      }

      const days = getPlanDays();
      const groups = new Map();

      days.forEach((day, dayIndex) => {
        (day.items || []).forEach((item, itemIndex) => {
          if(!doesGuideMatchQuery(item, query)) return;
          const guide = findGuideByItem(item);
          const key = guide ? guide.id : `${dayIndex}-${itemIndex}`;
          if(!groups.has(key)){
            groups.set(key, {
              guide,
              title: guide ? guide.title : item,
              items: [],
              days: []
            });
          }
          const target = groups.get(key);
          target.items.push(item);
          target.days.push({ dayIndex, dayName: day.day, item });
        });
      });

      if(!groups.size){
        box.className = "softbox";
        box.textContent = "当前计划里没有搜到这个动作关键词。可以试试更短的词，比如“划船”“飞鸟”“肩推”。";
        return;
      }

      box.className = "";
      box.innerHTML = Array.from(groups.values()).map((entry, index) => {
        const guide = entry.guide;
        const focus = guide?.focus?.length ? guide.focus.join("、") : "按计划动作执行";
        const cautions = guide?.cautions?.length
          ? guide.cautions.map((item) => `<li>${escapeHtml(item)}</li>`).join("")
          : `<li>先用你能稳定控制的重量和幅度。</li><li>有明显关节疼痛时立即停下。</li>`;
        const dayNames = Array.from(new Set(entry.days.map((x) => x.dayName)));
        const jumpButtons = entry.days.map((x, btnIndex) => {
          return `<button class="mini-btn" data-guide-jump="${x.dayIndex}">${escapeHtml(x.dayName)}</button>`;
        }).join("");

        return `
          <div class="guide-result">
            <div class="guide-top">
              <div>
                <div class="guide-title">${escapeHtml(entry.title)}</div>
                <div class="guide-meta">出现于：${escapeHtml(dayNames.join("、"))}</div>
                <div class="guide-meta">发力重点：${escapeHtml(focus)}</div>
              </div>
            </div>
            <div class="guide-diagram">${escapeHtml(guide?.diagram || "当前只找到计划中的动作名称，暂时没有内置图解。")}</div>
            <ul class="guide-list">${cautions}</ul>
            <div class="guide-actions">${jumpButtons}</div>
          </div>
        `;
      }).join("");

      box.querySelectorAll("[data-guide-jump]").forEach((btn) => {
        btn.onclick = () => {
          const dayIndex = Number(btn.getAttribute("data-guide-jump"));
          setActivePlanDay(dayIndex);
          switchTab("plan");
          window.scrollTo({ top: 0, behavior: "smooth" });
        };
      });
    }

    function setPlanGuideQuery(value){
      planGuideQuery = String(value || "");
      renderPlanGuideSearchResults();
      renderPlan();
    }

    function openInlineGuide(dayName, itemText){
      activeGuideDayName = String(dayName || "");
      activeGuideItemText = String(itemText || "");
      renderPlanGuideModal();
      const modal = $("planGuideModal");
      if(modal) modal.style.display = "flex";
      renderPlan();
    }

    let dayDockRepairSerial = 0;
    let dayDockScrollRepairRaf = 0;
    let dayDockScrollRepairTimer = 0;

    function getDayDragExtraScale(){
      const tabsEl = $("dayTabs");
      if(!tabsEl) return dayDockDrag.extraScale;
      return parseFloat(getComputedStyle(tabsEl).getPropertyValue("--day-drag-extra-scale")) || dayDockDrag.extraScale;
    }



    function normalizeInitialActivePlanDayForIos(){
      if(!isIosDayDockMode()) return;
      const days = getPlanDays();
      if(!days.length) return;
      activePlanDay = getTodayPlanDayIndex(days);
      localStorage.setItem(ACTIVE_PLAN_DAY_KEY, String(activePlanDay));
    }

    function getDayLiquidMaxScale(){
      const tabsEl = $("dayTabs");
      if(!tabsEl) return 1.17;
      return parseFloat(getComputedStyle(tabsEl).getPropertyValue("--day-liquid-max-scale")) || 1.17;
    }

    function getDayLiquidDragScale(deltaX){
      if(!isIosDayDockMode()) return 1;
      const maxScale = getDayLiquidMaxScale();
      return Math.min(maxScale, 1 + Math.min(maxScale - 1, Math.abs(deltaX) / 280));
    }

    function clampDayIndicatorVisualLeft(input = {}){
      const left = Number(input.left) || 0;
      const width = Math.max(1, Number(input.width) || 1);
      const containerWidth = Math.max(1, Number(input.containerWidth) || 1);
      const scrollLeft = Math.max(0, Number(input.scrollLeft) || 0);
      const edgeGap = Math.max(0, Number(input.edgeGap) || 0);
      const scaleX = Math.max(1, Number(input.scaleX) || 1);
      const direction = Number(input.direction) || 0;
      const visibleLeft = scrollLeft + edgeGap;
      const visibleRight = scrollLeft + Math.max(edgeGap * 2 + 1, containerWidth) - edgeGap;
      const extra = width * (scaleX - 1);

      let visualOffsetLeft = extra / 2;
      let visualOffsetRight = width + extra / 2;
      if(direction > 0){
        visualOffsetLeft = 0;
        visualOffsetRight = width * scaleX;
      }else if(direction < 0){
        visualOffsetLeft = extra;
        visualOffsetRight = width;
      }

      let next = left;
      const minLeft = visibleLeft + visualOffsetLeft;
      const maxLeft = visibleRight - visualOffsetRight;
      if(maxLeft < minLeft){
        return Math.max(0, visibleLeft + Math.max(0, (containerWidth - width) / 2));
      }
      next = Math.max(minLeft, Math.min(next, maxLeft));
      return next;
    }

    function clampIosDayIndicatorLeftToVisible(left, indicatorWidth, tabsEl, edgeGap, scaleX = 1, direction = 0){
      if(!isIosDayDockMode() || !tabsEl || !indicatorWidth) return left;
      const clientWidth = tabsEl.clientWidth || tabsEl.offsetWidth || 0;
      if(!clientWidth) return left;

      return clampDayIndicatorVisualLeft({
        left,
        width: indicatorWidth,
        containerWidth: clientWidth,
        scrollLeft: tabsEl.scrollLeft || 0,
        edgeGap: Math.max(6, Number(edgeGap) || 0),
        scaleX,
        direction
      });
    }

    function getCenteredDayIndicatorBox(input = {}){
      const center = Number(input.center);
      const visibleLeft = Number(input.visibleLeft);
      const visibleRight = Number(input.visibleRight);
      const desiredWidth = Math.max(1, Number(input.desiredWidth) || 1);
      const minWidth = Math.min(desiredWidth, Math.max(1, Number(input.minWidth) || 1));

      if(!Number.isFinite(center) || !Number.isFinite(visibleLeft) || !Number.isFinite(visibleRight) || visibleRight <= visibleLeft){
        const width = minWidth;
        const left = Number.isFinite(visibleLeft) ? visibleLeft : 0;
        return { left, width, center:left + width / 2 };
      }

      const availableWidth = Math.max(1, visibleRight - visibleLeft);
      const maxCenteredWidth = Math.min(
        desiredWidth,
        availableWidth,
        Math.max(0, (center - visibleLeft) * 2),
        Math.max(0, (visibleRight - center) * 2)
      );

      if(maxCenteredWidth >= minWidth){
        const width = maxCenteredWidth;
        const left = center - width / 2;
        return { left, width, center };
      }

      const width = Math.min(desiredWidth, Math.max(minWidth, Math.min(availableWidth, desiredWidth)));
      const maxLeft = visibleRight - width;
      const left = Math.max(visibleLeft, Math.min(center - width / 2, maxLeft));
      return { left, width, center:left + width / 2 };
    }

    function setDayIndicatorTransform(indicator, left, options = {}){
      if(!indicator) return;
      if(!isIosDayDockMode()){
        indicator.style.transformOrigin = "";
        indicator.style.transform = `translateX(${left}px)`;
        return;
      }

      const direction = Number(options.direction || 0);
      const scaleX = Math.max(1, Math.min(Number(options.scaleX || 1), getDayLiquidMaxScale()));
      const tabsEl = indicator.closest ? indicator.closest("#dayTabs") : $("dayTabs");
      if(tabsEl){
        const styles = getComputedStyle(tabsEl);
        const rawEdgeGap = parseFloat(styles.getPropertyValue("--day-indicator-edge-gap"));
        const edgeGap = Number.isFinite(rawEdgeGap) ? rawEdgeGap : 8;
        const indicatorWidth = parseFloat(indicator.style.width) || indicator.offsetWidth || 0;
        left = clampIosDayIndicatorLeftToVisible(left, indicatorWidth, tabsEl, edgeGap, scaleX, direction);
      }
      indicator.style.transformOrigin = direction < 0 ? "right center" : direction > 0 ? "left center" : "center center";
      indicator.style.transform = scaleX > 1.001 ? `translateX(${left}px) scaleX(${scaleX})` : `translateX(${left}px)`;
    }

    function shouldResetFirstIosDayDock(input = {}){
      return !!(
        input.isIos &&
        Number(input.activeIndex) === 0 &&
        Math.abs(Number(input.scrollLeft) || 0) > 1
      );
    }

    function hideDayDockIndicatorDuringFirstDayReset(tabsEl){
      if(!tabsEl) return;
      tabsEl.classList.add("first-day-resetting");
      tabsEl.classList.remove("ready");
      const indicator = tabsEl.querySelector(".day-tab-indicator");
      if(indicator) indicator.style.opacity = "0";
    }

    function clearFirstDayDockResetState(tabsEl){
      if(!tabsEl) return;
      tabsEl.classList.remove("first-day-resetting");
    }

    function scheduleIosFirstDayDockResetRetry(){
      if(iosFirstDayDockResetTimer) return;
      iosFirstDayDockResetTimer = setTimeout(() => {
        iosFirstDayDockResetTimer = 0;
        if(!isIosDayDockMode() || activePlanDay !== 0) return;
        const tabs = $("dayTabs");
        if(!tabs) return;
        forceIosDayDockLeftEdge({ updateIndicator:false });
        if(shouldResetFirstIosDayDock({ isIos:true, activeIndex:activePlanDay, scrollLeft:tabs.scrollLeft || 0 })){
          hideDayDockIndicatorDuringFirstDayReset(tabs);
          return;
        }
        updateDayTabIndicator({ immediate:true, noForce:true });
      }, 80);
    }

    function getDayTabFallbackWidth(tabsEl, buttons){
      if(!tabsEl) return 72;
      const styles = getComputedStyle(tabsEl);
      const sidePadding = parseFloat(styles.getPropertyValue("--day-tab-side-padding")) || 0;
      const visibleSlots = Math.max(1, Math.min(4, buttons?.length || 4));
      const width = ((tabsEl.clientWidth || tabsEl.offsetWidth || 0) - sidePadding * 2) / visibleSlots;
      return Math.max(68, Number.isFinite(width) ? width : 72);
    }

    function getDayButtonBox(tabsEl, button, index, fallbackWidth){
      const tabsRect = tabsEl.getBoundingClientRect();
      const rect = button.getBoundingClientRect();
      const measuredWidth = rect.width > 1 ? rect.width : (button.offsetWidth || 0);
      const width = measuredWidth > 1 ? measuredWidth : Math.max(fallbackWidth || 0, 68);
      let left = button.offsetLeft;
      const rectLeft = rect.left - tabsRect.left + (tabsEl.scrollLeft || 0);
      if(Number.isFinite(rectLeft) && rect.width > 1){
        left = rectLeft;
      }
      if(!Number.isFinite(left) || (left === 0 && index > 0)){
        const styles = getComputedStyle(tabsEl);
        const sidePadding = parseFloat(styles.getPropertyValue("--day-tab-side-padding")) || 0;
        left = sidePadding + index * width;
      }
      return { left, width, center:left + width / 2 };
    }

    function getDayDockMetrics(extraScale = 0){
      const tabsEl = $("dayTabs");
      const indicator = tabsEl ? tabsEl.querySelector(".day-tab-indicator") : null;
      const buttons = tabsEl ? Array.from(tabsEl.querySelectorAll(".day-tab")) : [];
      const activeTab = tabsEl ? tabsEl.querySelector(".day-tab.active") : null;
      if(!tabsEl || !indicator || !buttons.length || !activeTab) return null;

      const styles = getComputedStyle(tabsEl);
      const scale = (parseFloat(styles.getPropertyValue("--day-indicator-scale")) || 1.13) + extraScale;
      const rawEdgeGap = parseFloat(styles.getPropertyValue("--day-indicator-edge-gap"));
      const edgeGap = Number.isFinite(rawEdgeGap) ? rawEdgeGap : 8;
      const fallbackWidth = getDayTabFallbackWidth(tabsEl, buttons);
      const buttonBoxes = buttons.map((btn, index) => getDayButtonBox(tabsEl, btn, index, fallbackWidth));
      const activeIndex = Math.max(0, buttons.indexOf(activeTab));
      const contentRight = buttonBoxes.reduce((max, box) => Math.max(max, box.left + box.width), 0) + edgeGap;
      const contentWidth = Math.max(tabsEl.scrollWidth || 0, contentRight, tabsEl.clientWidth || 0);
      const minIndicatorWidth = isIosDayDockMode() ? 68 : 1;
      const visibleLeft = isIosDayDockMode() ? (tabsEl.scrollLeft || 0) + edgeGap : edgeGap;
      const visibleRight = isIosDayDockMode()
        ? (tabsEl.scrollLeft || 0) + (tabsEl.clientWidth || tabsEl.offsetWidth || contentWidth) - edgeGap
        : contentWidth - edgeGap;
      const metrics = liquidDock.computeIndicatorMetrics(buttonBoxes, activeIndex, {
        scale,
        edgeGap,
        contentWidth,
        minIndicatorWidth,
        visibleLeft,
        visibleRight,
        snapBy:"itemCenter",
        indicatorBoxForItem: (box) => {
          const desiredWidth = Math.max(minIndicatorWidth, box.width * scale);
          if(isIosDayDockMode()){
            return getCenteredDayIndicatorBox({
              center: box.center,
              desiredWidth,
              minWidth: minIndicatorWidth,
              visibleLeft,
              visibleRight
            });
          }
          const maxLeft = Math.max(edgeGap, contentWidth - desiredWidth - edgeGap);
          const left = Math.max(edgeGap, Math.min(box.center - desiredWidth / 2, maxLeft));
          return { left, width: desiredWidth, center: left + desiredWidth / 2 };
        }
      });

      return {
        tabsEl,
        indicator,
        buttons,
        buttonBoxes,
        indicatorBoxes:metrics.indicatorBoxes,
        contentWidth:metrics.contentWidth,
        width:metrics.width,
        edgeGap:metrics.edgeGap,
        visibleLeft:metrics.visibleLeft,
        visibleRight:metrics.visibleRight,
        maxLeft:metrics.maxLeft,
        activeLeft:metrics.activeLeft,
        snapLefts:metrics.snapLefts,
        snapWidths:metrics.snapWidths,
        snapCenters:metrics.snapCenters,
        __liquidDockModule:metrics.__liquidDockModule
      };
    }

    function clearDayDragActiveTab(){
      document.querySelectorAll(".day-tab.drag-active").forEach((btn) => {
        btn.classList.remove("drag-active");
      });
    }

    function clearDayDockPreviewState(){
      const tabsEl = $("dayTabs");
      const indicator = tabsEl ? tabsEl.querySelector(".day-tab-indicator") : null;
      if(!tabsEl || !indicator) return;
      tabsEl.classList.remove("dragging");
      tabsEl.classList.remove("pressing");
      tabsEl.classList.remove("previewing");
      tabsEl.classList.remove("bump");
      indicator.classList.remove("dragging");
      clearDayDragActiveTab();
    }

    function setDayDockPressed(pressed){
      const tabsEl = $("dayTabs");
      if(!tabsEl) return;
      tabsEl.classList.toggle("pressing", !!pressed);
    }

    function pulseDayDock(){
      const tabsEl = $("dayTabs");
      if(!tabsEl) return;
      tabsEl.classList.remove("bump");
      void tabsEl.offsetWidth;
      tabsEl.classList.add("bump");
      clearTimeout(tabsEl.__dayDockPulseTimer);
      tabsEl.__dayDockPulseTimer = setTimeout(() => {
        tabsEl.classList.remove("bump");
      }, 170);
    }

    function getDayButtonSnapState(button, extraScale = 0){
      const metrics = getDayDockMetrics(extraScale);
      if(!metrics || !button) return null;
      const index = metrics.buttons.indexOf(button);
      if(index < 0) return null;
      return {
        metrics,
        index,
        left: metrics.snapLefts[index],
        width: metrics.snapWidths?.[index] || metrics.width,
        center: metrics.snapCenters?.[index] || (metrics.snapLefts[index] + metrics.width / 2)
      };
    }

    function previewDayIndicatorAtButton(button){
      const extraScale = getDayDragExtraScale();
      const state = getDayButtonSnapState(button, extraScale);
      if(!state) return;
      const { metrics, index, left } = state;
      const isiOS = isIosDayDockMode();
      metrics.tabsEl.classList.add("pressing");
      metrics.tabsEl.classList.toggle("dragging", !isiOS);
      metrics.tabsEl.classList.toggle("previewing", isiOS);
      metrics.indicator.classList.remove("dragging");
      metrics.indicator.style.opacity = "1";
      metrics.indicator.style.width = state.width + "px";
      const previewScale = isiOS ? (parseFloat(getComputedStyle(metrics.tabsEl).getPropertyValue("--day-liquid-preview-scale")) || 1.035) : 1;
      const previewDirection = left <= metrics.visibleLeft + 1 ? 1 : left >= metrics.maxLeft - 1 ? -1 : index - activePlanDay;
      setDayIndicatorTransform(metrics.indicator, left, {
        scaleX: previewScale,
        direction: previewDirection
      });
      clearDayDragActiveTab();
      button.classList.add("drag-active");
    }

    function clearDayDockHoldTimer(){
      clearTimeout(dayDockHold.timer);
      dayDockHold.timer = 0;
    }

    function resetDayDockHold(){
      clearDayDockHoldTimer();
      dayDockHold.active = false;
      dayDockHold.activated = false;
      dayDockHold.targetButton = null;
      dayDockHold.targetIndex = -1;
      dayDockHold.startX = 0;
      dayDockHold.startY = 0;
    }

    function cancelDayDockHold(restoreIndicator = true){
      const wasActivated = dayDockHold.activated;
      resetDayDockHold();
      if(!dayDockDrag.active){
        setDayDockPressed(false);
      }
      if(restoreIndicator && wasActivated && !dayDockDrag.active){
        clearDayDockPreviewState();
        updateDayTabIndicator();
      }
    }

    function activateDayDockHold(){
      if(!dayDockHold.active || dayDockHold.activated || !dayDockHold.targetButton) return;
      dayDockHold.activated = true;
      previewDayIndicatorAtButton(dayDockHold.targetButton);
      triggerBestEffortHaptic(8);
    }

    function updateDayDraggedTabHighlight(indicatorLeft){
      const metrics = getDayDockMetrics(dayDockDrag.extraScale);
      if(!metrics) return;
      const indicatorWidth = parseFloat(metrics.indicator.style.width) || metrics.width;
      const pillStart = indicatorLeft;
      const pillEnd = indicatorLeft + indicatorWidth;
      let bestButton = metrics.buttons[0] || null;
      let bestOverlap = -1;

      metrics.buttons.forEach((btn, index) => {
        const box = metrics.buttonBoxes?.[index] || { left:btn.offsetLeft, width:btn.offsetWidth };
        const btnStart = box.left;
        const btnEnd = btnStart + box.width;
        const overlap = Math.max(0, Math.min(pillEnd, btnEnd) - Math.max(pillStart, btnStart));
        if(overlap > bestOverlap){
          bestOverlap = overlap;
          bestButton = btn;
        }
      });

      clearDayDragActiveTab();
      if(bestButton) bestButton.classList.add("drag-active");
    }

    function startDayDockDrag(clientX, startLeftOverride = null){
      dayDockDrag.extraScale = getDayDragExtraScale();
      const metrics = getDayDockMetrics(dayDockDrag.extraScale);
      if(!metrics) return;
      const dragOverflow = parseFloat(getComputedStyle(metrics.tabsEl).getPropertyValue("--day-drag-overflow")) || 28;
      const boundedDragOverflow = isIosDayDockMode() ? 0 : dragOverflow;
      stopDayDockAutoScroll();
      dayDockDrag.active = true;
      dayDockDrag.moved = false;
      dayDockDrag.startX = clientX;
      dayDockDrag.lastClientX = clientX;
      dayDockDrag.startLeft = typeof startLeftOverride === "number" ? startLeftOverride : metrics.activeLeft;
      dayDockDrag.startScrollLeft = metrics.tabsEl.scrollLeft;
      dayDockDrag.minLeft = metrics.edgeGap - boundedDragOverflow;
      dayDockDrag.maxLeft = metrics.contentWidth - metrics.width - metrics.edgeGap + boundedDragOverflow;
      dayDockDrag.lastLeft = dayDockDrag.startLeft;
      metrics.tabsEl.classList.remove("previewing");
      metrics.tabsEl.classList.add("dragging", "pressing");
      metrics.indicator.classList.add("dragging");
      metrics.indicator.style.opacity = "1";
      metrics.indicator.style.width = metrics.width + "px";
      setDayIndicatorTransform(metrics.indicator, dayDockDrag.startLeft);
      updateDayDraggedTabHighlight(dayDockDrag.startLeft);
      document.body.style.userSelect = "none";
      triggerBestEffortHaptic(8);
    }

    function getDayDockAutoScrollDelta(clientX, tabsEl){
      const rect = tabsEl.getBoundingClientRect();
      const threshold = Math.min(72, rect.width * 0.22);
      let delta = 0;
      if(clientX < rect.left + threshold){
        delta = -Math.min(26, Math.max(2, ((rect.left + threshold) - clientX) * 0.38));
      }else if(clientX > rect.right - threshold){
        delta = Math.min(26, Math.max(2, (clientX - (rect.right - threshold)) * 0.38));
      }
      return delta;
    }

    function stopDayDockAutoScroll(){
      if(dayDockDrag.autoScrollRaf){
        cancelAnimationFrame(dayDockDrag.autoScrollRaf);
        dayDockDrag.autoScrollRaf = 0;
      }
    }

    function syncDayDockDragPosition(clientX){
      const metrics = getDayDockMetrics(dayDockDrag.extraScale);
      if(!metrics) return;
      dayDockDrag.lastClientX = clientX;
      const deltaX = clientX - dayDockDrag.startX;
      if(Math.abs(deltaX) > 4) dayDockDrag.moved = true;
      const scrollDelta = metrics.tabsEl.scrollLeft - dayDockDrag.startScrollLeft;
      const next = Math.max(dayDockDrag.minLeft, Math.min(dayDockDrag.startLeft + deltaX + scrollDelta, dayDockDrag.maxLeft));
      let direction = next - dayDockDrag.lastLeft || deltaX;
      if(next <= metrics.visibleLeft + 1 && direction < 0) direction = 1;
      if(next >= metrics.maxLeft - 1 && direction > 0) direction = -1;
      setDayIndicatorTransform(metrics.indicator, next, {
        scaleX: getDayLiquidDragScale(deltaX),
        direction
      });
      dayDockDrag.lastLeft = next;
      updateDayDraggedTabHighlight(next);
    }

    function stepDayDockAutoScroll(){
      if(!dayDockDrag.active){
        stopDayDockAutoScroll();
        return;
      }
      const metrics = getDayDockMetrics(dayDockDrag.extraScale);
      if(!metrics){
        stopDayDockAutoScroll();
        return;
      }
      const delta = getDayDockAutoScrollDelta(dayDockDrag.lastClientX, metrics.tabsEl);
      if(!delta){
        dayDockDrag.autoScrollRaf = 0;
        return;
      }
      const maxScroll = metrics.tabsEl.scrollWidth - metrics.tabsEl.clientWidth;
      const nextScroll = Math.max(0, Math.min(metrics.tabsEl.scrollLeft + delta, maxScroll));
      if(nextScroll !== metrics.tabsEl.scrollLeft){
        metrics.tabsEl.scrollLeft = nextScroll;
        syncDayDockDragPosition(dayDockDrag.lastClientX);
      }
      dayDockDrag.autoScrollRaf = requestAnimationFrame(stepDayDockAutoScroll);
    }

    function ensureDayDockAutoScroll(){
      if(dayDockDrag.autoScrollRaf) return;
      dayDockDrag.autoScrollRaf = requestAnimationFrame(stepDayDockAutoScroll);
    }

    function moveDayDockDrag(clientX){
      if(!dayDockDrag.active) return;
      syncDayDockDragPosition(clientX);
      const metrics = getDayDockMetrics(dayDockDrag.extraScale);
      if(!metrics) return;
      const autoDelta = getDayDockAutoScrollDelta(clientX, metrics.tabsEl);
      if(autoDelta){
        ensureDayDockAutoScroll();
      }else{
        stopDayDockAutoScroll();
      }
    }

    function snapToNearestDayTab(){
      const metrics = getDayDockMetrics(dayDockDrag.extraScale);
      if(!metrics) return;
      const currentLeft = liquidDock.readTranslateX(metrics.indicator);
      const currentWidth = parseFloat(metrics.indicator.style.width) || metrics.width;
      const target = liquidDock.computeSnapTarget(metrics, {
        left:currentLeft,
        width:currentWidth,
        center:currentLeft + currentWidth / 2
      }, { mode:"center" });
      if(!target) return;
      suppressDayClickUntil = Date.now() + 500;
      suppressDayClickIndex = target.index;
      setActivePlanDay(target.index);
    }

    function endDayDockDrag(){
      if(!dayDockDrag.active) return;
      stopDayDockAutoScroll();
      const metrics = getDayDockMetrics(dayDockDrag.extraScale);
      if(metrics){
        metrics.tabsEl.classList.remove("dragging");
        metrics.tabsEl.classList.remove("pressing");
        metrics.indicator.classList.remove("dragging");
      }
      clearDayDragActiveTab();
      document.body.style.userSelect = "";

      const moved = dayDockDrag.moved;
      dayDockDrag.active = false;
      dayDockDrag.moved = false;
      dayDockDrag.lastClientX = 0;
      dayDockDrag.lastLeft = 0;

      if(moved){
        snapToNearestDayTab();
        triggerBestEffortHaptic(10);
      }else{
        updateDayTabIndicator();
      }
    }

    function updateDayTabIndicator(options = {}){
      const iosMode = isIosDayDockMode();
      const tabs = $("dayTabs");
      if(iosMode && activePlanDay === 0){
        if(!options.noForce || shouldResetFirstIosDayDock({ isIos:iosMode, activeIndex:activePlanDay, scrollLeft:tabs?.scrollLeft || 0 })){
          forceIosDayDockLeftEdge({ updateIndicator:false });
        }
        if(shouldResetFirstIosDayDock({ isIos:iosMode, activeIndex:activePlanDay, scrollLeft:tabs?.scrollLeft || 0 })){
          hideDayDockIndicatorDuringFirstDayReset(tabs);
          scheduleIosFirstDayDockResetRetry();
          return;
        }
        clearFirstDayDockResetState(tabs);
      }
      const metrics = getDayDockMetrics();
      if(!metrics) return;
      const { tabsEl, indicator, width, activeLeft } = metrics;
      const immediate = !!options.immediate;

      if(immediate){
        const oldTransition = indicator.style.transition;
        indicator.style.transition = "none";
        indicator.style.width = width + "px";
        setDayIndicatorTransform(indicator, activeLeft);
        indicator.style.opacity = "1";
        void indicator.offsetWidth;
        indicator.style.transition = oldTransition || "";
      }else{
        indicator.style.width = width + "px";
        setDayIndicatorTransform(indicator, activeLeft);
        indicator.style.opacity = "1";
      }
      tabsEl.classList.add("ready");
    }

    function scrollActiveDayTabIntoView(behavior = "smooth"){
      const tabs = $("dayTabs");
      const active = tabs ? tabs.querySelector(".day-tab.active") : null;
      const safeBehavior = behavior === "auto" || behavior === "smooth" ? behavior : "smooth";
      if(isIosDayDockMode()){
        positionIosDayDockScrollForIndex(activePlanDay);
        requestAnimationFrame(() => updateDayTabIndicator({ immediate: safeBehavior === "auto" }));
        return;
      }
      if(active){
        active.scrollIntoView({ behavior: safeBehavior, inline:"center", block:"nearest" });
      }
    }

    function positionIosDayDockScrollForIndex(dayIndex){
      const tabs = $("dayTabs");
      if(!tabs || !isIosDayDockMode()) return;
      const buttons = Array.from(tabs.querySelectorAll(".day-tab"));
      const button = buttons[dayIndex];
      if(!button) return;

      if(dayIndex === 0){
        forceIosDayDockLeftEdge();
        return;
      }

      const metrics = getDayDockMetrics();
      const maxScroll = Math.max(0, tabs.scrollWidth - tabs.clientWidth);
      const buttonCenter = button.offsetLeft + button.offsetWidth / 2;
      let targetScroll = buttonCenter - tabs.clientWidth / 2;

      if(dayIndex === buttons.length - 1){
        targetScroll = maxScroll;
      }

      if(metrics && metrics.snapLefts[dayIndex] != null){
        const safeGap = Math.max(12, metrics.edgeGap);
        const indicatorLeft = metrics.snapLefts[dayIndex];
        const indicatorRight = indicatorLeft + (metrics.snapWidths?.[dayIndex] || metrics.width);
        const minScrollForIndicator = indicatorRight - tabs.clientWidth + safeGap;
        const maxScrollForIndicator = indicatorLeft - safeGap;
        targetScroll = Math.max(minScrollForIndicator, Math.min(targetScroll, maxScrollForIndicator));
      }

      const clampedScroll = Math.max(0, Math.min(targetScroll, maxScroll));
      const oldScrollBehavior = tabs.style.scrollBehavior;
      tabs.style.scrollBehavior = "auto";
      tabs.scrollLeft = clampedScroll;
      void tabs.offsetWidth;
      tabs.style.scrollBehavior = oldScrollBehavior;
    }

    function forceIosDayDockLeftEdge(options = {}){
      const tabs = $("dayTabs");
      if(!tabs || !isIosDayDockMode()) return;
      const updateIndicator = options.updateIndicator !== false;

      const oldScrollBehavior = tabs.style.scrollBehavior;
      const oldScrollSnapType = tabs.style.scrollSnapType;
      tabs.style.scrollBehavior = "auto";
      tabs.style.scrollSnapType = "none";
      tabs.scrollLeft = 0;
      void tabs.offsetWidth;
      tabs.scrollLeft = 0;

      requestAnimationFrame(() => {
        tabs.scrollLeft = 0;
        requestAnimationFrame(() => {
          tabs.scrollLeft = 0;
          tabs.style.scrollBehavior = oldScrollBehavior;
          tabs.style.scrollSnapType = oldScrollSnapType || "none";
        });
      });
      [60, 180, 360].forEach((delay) => {
        setTimeout(() => {
          if(!isIosDayDockMode()) return;
          tabs.style.scrollBehavior = "auto";
          tabs.style.scrollSnapType = "none";
          tabs.scrollLeft = 0;
          if(activePlanDay === 0 && updateIndicator) updateDayTabIndicator({ immediate:true, noForce:true });
        }, delay);
      });
    }

    function repairIosDayDockLayout(options = {}){
      if(!isIosDayDockMode()) return;
      if(!syncRenderedActivePlanDay(activePlanDay)) return;
      positionIosDayDockScrollForIndex(activePlanDay);
      requestAnimationFrame(() => {
        positionIosDayDockScrollForIndex(activePlanDay);
        updateDayTabIndicator({ immediate: options.immediate !== false });
      });
      [120, 320].forEach((delay) => {
        setTimeout(() => {
          if(!isIosDayDockMode()) return;
          if(activePlanDay === 0) forceIosDayDockLeftEdge();
          positionIosDayDockScrollForIndex(activePlanDay);
          updateDayTabIndicator({ immediate:true, noForce: activePlanDay === 0 });
        }, delay);
      });
    }

    function repairDayDockLayout(options = {}){
      if(dayDockDrag.active || dayDockHold.active) return;
      const immediate = options.immediate !== false;
      if(isIosDayDockMode()){
        repairIosDayDockLayout({ immediate });
        return;
      }
      if(!syncRenderedActivePlanDay(activePlanDay)) return;
      const tabs = $("dayTabs");
      const active = tabs ? tabs.querySelector(".day-tab.active") : null;
      if(active && options.scroll !== false){
        active.scrollIntoView({ behavior:"auto", inline:"center", block:"nearest" });
      }
      updateDayTabIndicator({ immediate });
    }

    function scheduleDayDockPostLayoutRepair(options = {}){
      const serial = ++dayDockRepairSerial;
      const run = () => {
        if(serial !== dayDockRepairSerial) return;
        repairDayDockLayout({
          immediate: options.immediate !== false,
          scroll: options.scroll !== false
        });
      };

      requestAnimationFrame(run);
      if(document.fonts?.status === "loading"){
        document.fonts.ready.then(run).catch(() => {});
      }
    }

    function preserveIosDayIndicatorVisualStart(oldVisualLeft){
      const metrics = getDayDockMetrics();
      if(!metrics || !isIosDayDockMode() || !Number.isFinite(oldVisualLeft)) return;

      const { tabsEl, indicator, width, edgeGap } = metrics;
      const maxVisualLeft = Math.max(edgeGap, tabsEl.clientWidth - width - edgeGap);
      const visualLeft = Math.max(edgeGap, Math.min(oldVisualLeft, maxVisualLeft));
      const oldTransition = indicator.style.transition;
      indicator.style.transition = "none";
      indicator.style.width = width + "px";
      indicator.style.opacity = "1";
      setDayIndicatorTransform(indicator, tabsEl.scrollLeft + visualLeft);
      void indicator.offsetWidth;
      indicator.style.transition = oldTransition || "";
    }

    function syncRenderedActivePlanDay(dayIndex){
      const days = getPlanDays();
      const tabs = $("dayTabs");
      const container = $("planContainer");
      if(!tabs || !container || !days.length) return false;

      const buttons = Array.from(tabs.querySelectorAll("[data-plan-tab]"));
      const panels = Array.from(container.querySelectorAll(".day-panel"));
      if(buttons.length !== days.length || panels.length !== days.length) return false;

      buttons.forEach((btn) => {
        const isActive = Number(btn.getAttribute("data-plan-tab")) === dayIndex;
        btn.classList.toggle("active", isActive);
        btn.classList.remove("drag-active");
        if(isActive){
          btn.setAttribute("aria-current", "page");
        }else{
          btn.removeAttribute("aria-current");
        }
      });

      panels.forEach((panel, index) => {
        panel.classList.toggle("active", index === dayIndex);
      });

      tabs.classList.remove("dragging");
      tabs.classList.remove("pressing");
      tabs.classList.remove("previewing");
      const indicator = tabs.querySelector(".day-tab-indicator");
      if(indicator) indicator.classList.remove("dragging");
      clearDayDragActiveTab();
      return true;
    }

    function repairDayDockIndicatorAfterScroll(options = {}){
      if(dayDockDrag.active || dayDockHold.active) return;
      if(!syncRenderedActivePlanDay(activePlanDay)) return;
      updateDayTabIndicator({
        immediate: options.immediate !== false,
        noForce: options.noForce === true
      });
    }

    function scheduleDayDockScrollRepair(){
      if(dayDockDrag.active || dayDockHold.active) return;
      if(dayDockScrollRepairRaf) cancelAnimationFrame(dayDockScrollRepairRaf);
      dayDockScrollRepairRaf = requestAnimationFrame(() => {
        dayDockScrollRepairRaf = 0;
        repairDayDockIndicatorAfterScroll({ immediate:true });
      });

      clearTimeout(dayDockScrollRepairTimer);
      dayDockScrollRepairTimer = setTimeout(() => {
        repairDayDockIndicatorAfterScroll({ immediate:true });
      }, isIosDayDockMode() ? 120 : 60);
    }

    function bindDayDockScrollRepair(){
      const tabsEl = $("dayTabs");
      if(!tabsEl || tabsEl.dataset.dayDockScrollRepairBound === "1") return;
      tabsEl.dataset.dayDockScrollRepairBound = "1";
      tabsEl.addEventListener("scroll", () => {
        scheduleDayDockScrollRepair();
      }, { passive:true });
    }

    function attachDayDockInteractions(){
      const tabsEl = $("dayTabs");
      if(!tabsEl || tabsEl.dataset.dayDockBound === "1") return;
      tabsEl.dataset.dayDockBound = "1";

      const handleStart = (event) => {
        if(dayDockDrag.active) return;
        const target = event.target;
        if(!(target instanceof Element)) return;
        const button = target.closest(".day-tab");
        if(!button) return;

        resetDayDockHold();
        dayDockHold.active = true;
        dayDockHold.targetButton = button;
        dayDockHold.targetIndex = Number(button.getAttribute("data-plan-tab"));
        dayDockHold.startX = getDragClientX(event);
        dayDockHold.startY = getDragClientY(event);
        setDayDockPressed(true);
        clearDayDockHoldTimer();
        dayDockHold.timer = setTimeout(() => {
          activateDayDockHold();
        }, 140);
      };

      const handleMoveHold = (event) => {
        if(!dayDockHold.active || dayDockDrag.active) return;
        const clientX = getDragClientX(event);
        const clientY = getDragClientY(event);
        const deltaX = clientX - dayDockHold.startX;
        const deltaY = clientY - dayDockHold.startY;
        const absX = Math.abs(deltaX);
        const absY = Math.abs(deltaY);

        if(!dayDockHold.activated){
          if(absX > 6 && absX >= absY){
            const dragStartX = dayDockHold.startX;
            const state = getDayButtonSnapState(dayDockHold.targetButton, getDayDragExtraScale());
            const startLeft = state ? state.left : 0;
            resetDayDockHold();
            startDayDockDrag(dragStartX, startLeft);
            moveDayDockDrag(clientX);
            if(event.cancelable) event.preventDefault();
            return;
          }

          if(absY > 10){
            cancelDayDockHold(false);
          }
          return;
        }

        if(absX > 4){
          const dragStartX = dayDockHold.startX;
          const state = getDayButtonSnapState(dayDockHold.targetButton, getDayDragExtraScale());
          const currentLeft = state ? liquidDock.readTranslateX(state.metrics.indicator) : 0;
          resetDayDockHold();
          startDayDockDrag(dragStartX, currentLeft);
          moveDayDockDrag(clientX);
        }

        if(event.cancelable) event.preventDefault();
      };

      const handleEndHold = () => {
        if(dayDockDrag.active || !dayDockHold.active) return;
        const activated = dayDockHold.activated;
        const targetIndex = dayDockHold.targetIndex;
        resetDayDockHold();
        setDayDockPressed(false);

        if(activated && targetIndex >= 0){
          suppressDayClickUntil = Date.now() + 500;
          suppressDayClickIndex = targetIndex;
          clearDayDockPreviewState();
          pulseDayDock();
          setActivePlanDay(targetIndex);
          triggerBestEffortHaptic(10);
        }
      };

      const handleDragMove = (event) => {
        if(!dayDockDrag.active) return;
        moveDayDockDrag(getDragClientX(event));
        if(event.cancelable) event.preventDefault();
      };

      tabsEl.addEventListener("mousedown", handleStart);
      tabsEl.addEventListener("touchstart", handleStart, { passive:true });
      window.addEventListener("mousemove", handleMoveHold);
      window.addEventListener("touchmove", handleMoveHold, { passive:false });
      window.addEventListener("mouseup", handleEndHold);
      window.addEventListener("touchend", handleEndHold);
      window.addEventListener("touchcancel", () => cancelDayDockHold(true));
      window.addEventListener("scroll", () => cancelDayDockHold(true), { passive:true });

      window.addEventListener("mousemove", handleDragMove);
      window.addEventListener("touchmove", handleDragMove, { passive:false });
      window.addEventListener("mouseup", endDayDockDrag);
      window.addEventListener("touchend", endDayDockDrag);
      window.addEventListener("touchcancel", endDayDockDrag);
    }

    function setActivePlanDay(dayIndex){
      const days = getPlanDays();
      const iosTabsEl = isIosDayDockMode() ? $("dayTabs") : null;
      const iosIndicator = iosTabsEl ? iosTabsEl.querySelector(".day-tab-indicator") : null;
      const oldIosIndicatorVisualLeft = iosTabsEl && iosIndicator ? liquidDock.readTranslateX(iosIndicator) - iosTabsEl.scrollLeft : NaN;

      if(!days.length){
        activePlanDay = 0;
      }else{
        activePlanDay = Math.min(Math.max(dayIndex, 0), days.length - 1);
      }
      localStorage.setItem(ACTIVE_PLAN_DAY_KEY, String(activePlanDay));

      if(isIosDayDockMode() && syncRenderedActivePlanDay(activePlanDay)){
        fillPlanEditorFromActiveDay();
        window.TrainingEnhancements?.refreshPlan();
        positionIosDayDockScrollForIndex(activePlanDay);
        if(activePlanDay === 0){
          updateDayTabIndicator({ immediate:true, noForce:true });
        }else{
          preserveIosDayIndicatorVisualStart(oldIosIndicatorVisualLeft);
        }
        requestAnimationFrame(() => {
          if(activePlanDay === 0) forceIosDayDockLeftEdge();
          updateDayTabIndicator({ immediate: activePlanDay === 0, noForce: activePlanDay === 0 });
          if(activePlanDay === 0){
            setTimeout(() => updateDayTabIndicator({ immediate:true, noForce:true }), 80);
          }
        });
        return;
      }

      renderPlan();
      requestAnimationFrame(() => {
        updateDayTabIndicator();
        scrollActiveDayTabIntoView("smooth");
      });
    }

    function switchPlanDayByOffset(offset){
      const days = getPlanDays();
      if(!days.length) return;
      const next = Math.max(0, Math.min(days.length - 1, activePlanDay + offset));
      if(next === activePlanDay) return;
      const container = $("planContainer");
      if(container){
        container.classList.add("plan-switching");
        setTimeout(() => {
          setActivePlanDay(next);
          container.classList.remove("plan-switching");
        }, 90);
      }else{
        setActivePlanDay(next);
      }
    }

    function onPlanSwipeStart(e){
      const touch = e.changedTouches && e.changedTouches[0];
      if(!touch) return;
      planSwipeStartX = touch.clientX;
      planSwipeStartY = touch.clientY;
      planSwipeTracking = true;
    }

    function onPlanSwipeEnd(e){
      if(!planSwipeTracking) return;
      const touch = e.changedTouches && e.changedTouches[0];
      if(!touch) return;
      const dx = touch.clientX - planSwipeStartX;
      const dy = touch.clientY - planSwipeStartY;
      planSwipeTracking = false;
      if(Math.abs(dx) < 45) return;
      if(Math.abs(dx) < Math.abs(dy) * 1.2) return;
      switchPlanDayByOffset(dx < 0 ? 1 : -1);
    }

    function bindPlanSwipeNavigation(){
      const container = $("planContainer");
      if(!container || container.dataset.swipeBound === "1") return;
      container.dataset.swipeBound = "1";
      container.addEventListener("touchstart", onPlanSwipeStart, { passive:true });
      container.addEventListener("touchend", onPlanSwipeEnd, { passive:true });
      container.addEventListener("touchcancel", () => { planSwipeTracking = false; }, { passive:true });
    }

    function fillPlanEditorFromActiveDay(){
      if(window.PlanEditor) return window.PlanEditor.refresh();
      const days = getPlanDays();
      const day = days[activePlanDay] || days[0];
      if(!day) return;
      $("editorDayLabel").textContent = day.day || "周一";
      $("planDayNameEdit").value = day.day || "";
      $("planFocusEdit").value = day.focus || "";
      $("planItemsEdit").value = (day.items || []).join("\n");
      $("planProteinEdit").value = day.protein || "";
    }

    function parsePlanCheckKey(key){
      const m = String(key || "").match(/^d(\d+)_i(\d+)$/);
      if(!m) return null;
      return { dayIndex:Number(m[1]), itemIndex:Number(m[2]) };
    }

    function getRecentHistoryBrief(limit = 3){
      return getHistory().slice(0, limit).map((entry) => ({
        weekLabel: entry.weekLabel || "",
        avgWeight: entry.avgWeight || "",
        completionPercent: entry.completionPercent || "",
        trainingDays: entry.trainingDays || "",
        pullupBest: entry.pullupBest || "",
        pullupTotal: entry.pullupTotal || ""
      }));
    }

    function getWeeklyFormWeights(form = getForm()){
      return [form.weight1, form.weight2, form.weight3, form.weight4, form.weight5, form.weight6, form.weight7]
        .map((value) => String(value || "").trim());
    }

    function getCounterSnapshotValue(){
      const current = Number(counterValue);
      if(Number.isFinite(current)) return current;
      const stored = Number(localStorage.getItem(COUNTER_KEY) || "0");
      return Number.isFinite(stored) ? stored : 0;
    }

    function buildAiCoachEncouragementContext(dayIndex = activePlanDay, options = {}){
      const baseDate = options.baseDate || new Date();
      const days = getPlanDays();
      const safeDayIndex = days.length
        ? Math.max(0, Math.min(Number(dayIndex) || 0, days.length - 1))
        : 0;
      const day = days[safeDayIndex] || null;
      const checks = getPlanChecks();
      const form = getForm();
      const weights = getWeeklyFormWeights(form);
      const weekday = day ? inferPlanWeekday(day, safeDayIndex) : ((baseDate.getDay() + 6) % 7) + 1;
      const date = day
        ? getDateForPlanDayInCurrentWeek(day.day, safeDayIndex, baseDate)
        : formatDateKey(baseDate);
      const dailyLogs = getDailyLogs();
      const log = dailyLogs[date] || {};
      const dailyWeight = String(log.weight || "").trim();
      const dailySleep = String(log.sleep || "").trim();
      const weeklyWeight = weights[Math.max(0, Math.min(6, weekday - 1))] || "";
      const weeklyAverageSleep = String(form.avgSleep || "").trim();
      const latestSleep = String(form.latestSleep || "").trim();

      return {
        version: 1,
        counter: {
          value: getCounterSnapshotValue(),
          source: "portableCounter"
        },
        today: {
          date,
          dayIndex: safeDayIndex,
          dayName: day?.day || "",
          weekday,
          focus: day?.focus || "",
          weight: dailyWeight || weeklyWeight,
          weightSource: dailyWeight ? "dailyLog" : (weeklyWeight ? "weeklyForm" : ""),
          sleep: dailySleep || weeklyAverageSleep,
          sleepSource: dailySleep ? "dailyLog" : (weeklyAverageSleep ? "weeklyAverage" : ""),
          latestSleep,
          note: String(log.note || "").trim(),
          calendarLogExists: !!dailyLogs[date]
        },
        weeklyBody: {
          weights,
          averageWeightKg: calcAverage(weights) || "",
          averageSleep: weeklyAverageSleep,
          latestSleep,
          trainingDays: String(form.trainingDays || "").trim(),
          status: String(form.status || "").trim(),
          notes: String(form.notes || "").trim()
        },
        planDay: day ? getDayProgressContext(safeDayIndex, days, checks) : null,
        recentDailyLogs: getRecentDailyLogsBrief(7),
        recentHistoryBrief: getRecentHistoryBrief(3)
      };
    }

    function buildAiExerciseCompletedPayload(parsed, day, item, checks = getPlanChecks(), options = {}){
      if(!parsed || !day || !item) return null;
      const dayIndex = Number(parsed.dayIndex) || 0;
      const completedItems = (day.items || []).filter((_, index) => checks[`d${dayIndex}_i${index}`]);
      const totalCount = (day.items || []).length;
      const completedCount = completedItems.length;
      const progressPercent = totalCount ? Math.round(completedCount / totalCount * 100) : 0;
      return {
        currentDayIndex: dayIndex,
        currentDayName: day.day || "",
        focus: day.focus || "",
        completedExercise: item,
        completedCount,
        totalCount,
        progressPercent,
        completedItems,
        allItems: day.items || [],
        weeklyForm: getForm(),
        encouragementContext: buildAiCoachEncouragementContext(dayIndex, options),
        recentHistoryBrief: getRecentHistoryBrief()
      };
    }

    function buildAiDayCompletePayload(dayIndex, day, checks = getPlanChecks(), options = {}){
      if(!day) return null;
      const safeDayIndex = Number(dayIndex) || 0;
      const completedItems = (day.items || []).filter((_, index) => checks[`d${safeDayIndex}_i${index}`]);
      return {
        dayName: day.day,
        focus: day.focus,
        completedItems,
        totalCount: (day.items || []).length,
        weeklyForm: getForm(),
        sleep: $("avgSleep")?.value || "",
        latestSleep: $("latestSleep")?.value || "",
        notes: $("notes")?.value || "",
        encouragementContext: buildAiCoachEncouragementContext(safeDayIndex, options)
      };
    }

    function getAiMilestones(){
      return safeJsonParse(localStorage.getItem(AI_MILESTONE_KEY) || "{}", {});
    }

    function setAiMilestones(value){
      localStorage.setItem(AI_MILESTONE_KEY, JSON.stringify(value || {}));
    }

    async function handleAiExerciseCompleted(key){
      const settings = getAiSettings();
      if(!settings.enabled || !settings.autoFeedbackOnCheck) return;
      const parsed = parsePlanCheckKey(key);
      if(!parsed) return;
      const days = getPlanDays();
      const day = days[parsed.dayIndex];
      const item = day?.items?.[parsed.itemIndex];
      if(!day || !item) return;
      const checks = getPlanChecks();
      const payload = buildAiExerciseCompletedPayload(parsed, day, item, checks);
      if(!payload) return;
      const progressPercent = payload.progressPercent;
      const res = await callAiCoach("exercise_completed", payload, { timeoutMs:12000 });
      const feedback = res.data || getFallbackCoachFeedback("exercise_completed", payload);
      saveAiFeedback(feedback, { day: day.day, exercise:item });
      showCoachBubble(feedback.message, feedback.priority || "normal", feedback.durationMs || 3000);
      handleAiMilestone(parsed.dayIndex, progressPercent, day).catch((err) => console.error("AI 里程碑失败", err));
      if(progressPercent >= 100){
        handleAiDayComplete(parsed.dayIndex, { source:"last_item_checked" }).catch((err) => console.error("AI 完成反馈失败", err));
      }
    }

    async function handleAiMilestone(dayIndex, progressPercent, day){
      const settings = getAiSettings();
      if(!settings.enabled || !settings.autoFeedbackOnCheck) return;
      const thresholds = [50, 80, 100];
      const matched = thresholds.filter((value) => progressPercent >= value).pop();
      if(!matched) return;
      const todayKey = formatDateKey(new Date());
      const key = `${todayKey}:day-${dayIndex}:${matched}`;
      const milestones = getAiMilestones();
      if(milestones[key]) return;
      milestones[key] = true;
      setAiMilestones(milestones);
      const text = matched === 50
        ? "训练已经过半，后面别赶，动作质量放第一。"
        : matched === 80
          ? "已经接近收尾了，别在最后乱冲。稳稳完成更重要。"
          : "今天训练闭环了。接下来吃和睡要跟上。";
      const feedback = { type:"milestone", title:"训练进度", message:text, priority: matched === 100 ? "high" : "normal", durationMs: matched === 100 ? 5000 : 4000 };
      saveAiFeedback(feedback, { day: day?.day || "", milestone: matched });
      showCoachBubble(text, feedback.priority, feedback.durationMs);
    }

    async function handleAiDayComplete(dayIndex, meta = {}){
      const settings = getAiSettings();
      if(!settings.enabled || !settings.autoFeedbackOnDayComplete) return;
      const days = getPlanDays();
      const day = days[dayIndex];
      if(!day) return;
      const checks = getPlanChecks();
      const payload = buildAiDayCompletePayload(dayIndex, day, checks);
      if(!payload) return;
      const res = await callAiCoach("day_complete", payload, { timeoutMs:16000 });
      const feedback = res.data || getFallbackCoachFeedback("day_complete", payload);
      saveAiFeedback(feedback, { day: day.day, ...meta });
      showCoachBubble(feedback.message, "high", feedback.durationMs || 5000);
    }

    async function generateAiWeeklyAnalysis(options = {}){
      const btn = $("aiWeeklyBtn");
      if(btn) btn.disabled = true;
      try{
        const payload = {
          current: buildCoachJsonPayload(),
          calendarDailyLogs: Object.values(getDailyLogs()).sort((a, b) => String(a.date || "").localeCompare(String(b.date || ""))),
          aiWeeklySummaryDraft: generateAiWeeklySummaryDraft(),
          recentHistory: getHistory().slice(0, 3),
          planTemplate: getPlanTemplate(),
          planCheckSummary: getPlanCheckSummaryJson()
        };
        const res = await callAiCoach("weekly_analysis", payload, { timeoutMs:25000, force:options.force });
        latestAiWeeklyResult = res.data || getFallbackCoachFeedback("weekly_analysis", payload);
        const card = $("aiWeeklyFeedbackCard");
        const content = $("aiWeeklyFeedbackContent");
        if(card) card.style.display = "block";
        if(content) content.innerHTML = renderAiObject(latestAiWeeklyResult);
        saveAiFeedback({
          ...latestAiWeeklyResult,
          type:"weekly_analysis",
          title:latestAiWeeklyResult.title || "本周教练反馈",
          message:latestAiWeeklyResult.coach_message || latestAiWeeklyResult.summary || latestAiWeeklyResult.message || "本周反馈已生成。"
        }, { weekLabel: $("weekLabel")?.value || "" });
        showCoachBubble(latestAiWeeklyResult.coach_message || latestAiWeeklyResult.summary || "本周教练反馈已生成。", "high", 5000);
      }finally{
        if(btn) btn.disabled = false;
      }
    }

    async function generateAiNextWeekPlan(){
      const btn = $("aiNextPlanBtn");
      if(btn) btn.disabled = true;
      try{
        const payload = {
          current: buildCoachJsonPayload(),
          recentHistory: getHistory().slice(0, 3),
          currentPlan: getPlanTemplate(),
          currentWeekLabel: $("weekLabel")?.value || formatCurrentWeekLabel()
        };
        const res = await callAiCoach("next_week_plan", payload, { timeoutMs:30000, force:true });
        latestAiPlanResult = res.data || getFallbackCoachFeedback("next_week_plan", payload);
        const card = $("aiNextPlanCard");
        const content = $("aiNextPlanContent");
        if(card) card.style.display = "block";
        if(content) content.innerHTML = renderAiObject(latestAiPlanResult);
        appendAiCoachOutputToCharacterChat({
          ...latestAiPlanResult,
          type:"next_week_plan",
          title:latestAiPlanResult.title || "下周训练计划",
          message:latestAiPlanResult.coach_message || latestAiPlanResult.message || latestAiPlanResult.reason || "下周计划已生成。"
        }, { weekLabel:$("weekLabel")?.value || formatCurrentWeekLabel() });
        showCoachBubble("下周计划已生成，先看预览，确认后再采用。", "high", 4500);
      }finally{
        if(btn) btn.disabled = false;
      }
    }

    function adoptAiPlan(){
      const plan = latestAiPlanResult && latestAiPlanResult.plan;
      if(!plan || !Array.isArray(plan.days)){
        alert("当前没有可采用的 AI 计划");
        return;
      }
      const ok = confirm("采用 AI 计划会覆盖当前训练模板，并清空旧打卡。确定继续吗？");
      if(!ok) return;
      setPlanTemplate(plan, true);
      activePlanDay = 0;
      localStorage.setItem(ACTIVE_PLAN_DAY_KEY, "0");
      renderPlan();
      updateSummary();
      $("aiNextPlanCard").style.display = "none";
      alert("已采用 AI 下周计划，并清空旧打卡。");
      syncToCloud(false).catch(() => {});
    }

    function applyFormPatchWithoutOverwriting(patch){
      const data = getForm();
      const conflicts = [];
      Object.entries(patch || {}).forEach(([key, value]) => {
        if(!formKeys.includes(key)) return;
        const nextValue = String(value || "").trim();
        if(!nextValue) return;
        if(data[key] && data[key] !== nextValue){
          conflicts.push({ key, current:data[key], next:nextValue });
        }else if(!data[key]){
          data[key] = nextValue;
        }
      });
      if(conflicts.length){
        const ok = confirm(`AI 识别到 ${conflicts.length} 个字段与当前内容不同，是否覆盖这些字段？`);
        if(ok){
          conflicts.forEach((item) => { data[item.key] = item.next; });
        }
      }
      setForm(data);
      queueAutoSync("AI 解析训练记录");
      return conflicts.length;
    }

    async function parseNaturalLogWithAi(){
      const text = $("aiNaturalLogInput")?.value || "";
      const status = $("aiNaturalLogStatus");
      if(!text.trim()){
        if(status) status.textContent = "请先输入本周记录内容。";
        return;
      }
      if(status) status.textContent = "AI 正在解析...";
      const res = await callAiCoach("natural_language_log", { text, existingForm:getForm() }, { timeoutMs:22000, force:true });
      const data = res.data || parseNaturalLogFallback(text);
      data.formPatch = normalizeNaturalLanguageLogPatch(data.formPatch || {}, text, { aiSucceeded:res.ok });
      applyFormPatchWithoutOverwriting(data.formPatch || {});
      if(status) status.textContent = data.message || "已填入能识别的信息；总量和最高一组已自动校验。";
      appendAiCoachOutputToCharacterChat({
        ...data,
        type:"natural_language_log",
        title:data.title || "自然记录解析",
        message:data.message || "已帮你填入能识别的信息。"
      }, { source:"natural_language_log" });
      showCoachBubble(data.message || "已帮你填入能识别的信息。", "normal", 3500);
    }

    function clearPlanChecksForDay(dayIndex){
      const checks = getPlanChecks();
      const meta = getPlanCheckMeta();
      Object.keys(checks).forEach((key) => {
        if(key.startsWith(`d${dayIndex}_i`)){
          delete checks[key];
          delete meta[key];
        }
      });
      setPlanCheckMeta(meta);
      setPlanChecks(checks);
    }

    function applyDailyAdjustToTempPlan(adjust, options = {}){
      const dayIndex = Number.isInteger(Number(adjust?.dayIndex)) ? Number(adjust.dayIndex) : activePlanDay;
      const baseDay = getPlanTemplate().days[dayIndex] || getPlanDays()[dayIndex];
      if(!baseDay) return "";
      const adjustedItems = normalizePlanItemsList(adjust?.adjustedItems || []);
      const applied = trainingPlan.applyAction(getTrainingPlanStateFromStorage(), {
        type:"applyTemporaryAdjustment",
        dayIndex,
        adjustedItems,
        weekday:inferPlanWeekday(baseDay, dayIndex),
        focus:adjust.focus || baseDay.focus,
        protein:adjust.protein || baseDay.protein,
        message:adjust.message || adjust.coach_message || "AI 临时调整",
        source:"ai_daily_adjust",
        now:new Date().toISOString()
      });
      if(applied.result.status !== "temporary_adjustment_applied"){
        alert("AI 调整里没有可用动作，暂时不能应用。");
        return "";
      }
      persistTrainingPlanStatePatch(applied.state, applied.changedFields);
      renderPlan();
      updateSummary();
      syncToCloud(false).catch(() => {});
      if(options.record){
        const dateKey = recordPlanDayToToday(dayIndex, { silent:true });
        alert(`已临时替换 ${baseDay.day} 的训练计划，并记录到日历：${dateKey}`);
        return dateKey;
      }
      alert(`已临时替换 ${baseDay.day} 的训练计划，打卡、日历和本周记录都会使用这份调整。`);
      return "";
    }

    async function generateDailyAdjust(){
      const day = getPlanDays()[activePlanDay] || { items:[] };
      const payload = {
        dayIndex: activePlanDay,
        dayName: day.day || "",
        focus: day.focus || "",
        items: day.items || [],
        state: {
          sleep: $("aiDailySleep")?.value || "",
          soreness: $("aiDailySoreness")?.value || "",
          time: $("aiDailyTime")?.value || "",
          gear: $("aiDailyGear")?.value || "",
          energy: $("aiDailyEnergy")?.value || "",
          notes: $("aiDailyNotes")?.value || ""
        }
      };
      const res = await callAiCoach("daily_adjust", payload, { timeoutMs:22000, force:true });
      latestAiDailyAdjust = normalizeDailyAdjustResponse(res.data || getFallbackCoachFeedback("daily_adjust", payload), payload);
      latestAiDailyAdjust.dayIndex = activePlanDay;
      latestAiDailyAdjust.dayName = day.day || "";
      const box = $("aiDailyAdjustResult");
      if(box){
        box.style.display = "block";
        box.innerHTML = renderAiObject(latestAiDailyAdjust) + `<div class="btns daily-adjust-actions"><button class="btn-outline" id="copyDailyAdjustBtn" type="button">复制建议</button><button class="btn" id="useDailyAdjustBtn" type="button">临时使用此计划</button><button class="btn-outline" id="recordDailyAdjustBtn" type="button">使用并记到日历</button></div>`;
        const copyBtn = $("copyDailyAdjustBtn");
        if(copyBtn) copyBtn.onclick = () => copyText(JSON.stringify(latestAiDailyAdjust, null, 2), "已复制今日调整建议");
        const useBtn = $("useDailyAdjustBtn");
        if(useBtn) useBtn.onclick = () => applyDailyAdjustToTempPlan(latestAiDailyAdjust);
        const recordBtn = $("recordDailyAdjustBtn");
        if(recordBtn) recordBtn.onclick = () => applyDailyAdjustToTempPlan(latestAiDailyAdjust, { record:true });
      }
      appendAiCoachOutputToCharacterChat({
        ...latestAiDailyAdjust,
        type:"daily_adjust",
        title:latestAiDailyAdjust.title || "今日训练调整",
        message:latestAiDailyAdjust.message || latestAiDailyAdjust.coach_message || "今日训练调整已生成。"
      }, { day:latestAiDailyAdjust.dayName || day.day || "", dayIndex:activePlanDay });
      showCoachBubble(latestAiDailyAdjust.message || "今日训练调整已生成。", "high", 5000);
    }

    async function generateTrendAnalysis(){
      const now = new Date();
      const calendarDailyLogs = getRecentCalendarLogsForTrend(3, now, getDailyLogs());
      const currentForm = getForm();
      const recentHistory = getRecentWeeklyHistoryForTrend(3, now, getHistory());
      const planCheckSummary = getPlanCheckSummaryJson();
      const trendContext = buildTrendAnalysisContext({
        now,
        calendarLogs: calendarDailyLogs,
        history: recentHistory,
        currentForm,
        planCheckSummary
      });
      const payload = {
        analysisWindow:"calendar_and_weekly_records_last_3_months",
        trendContext,
        calendarDailyLogs,
        recentHistory,
        recentWeeklyRecords: recentHistory,
        planCheckSummary,
        currentForm
      };
      const res = await callAiCoach("trend_analysis", payload, { timeoutMs:25000, force:true });
      latestAiTrendResult = res.data || getFallbackCoachFeedback("trend_analysis", payload);
      const box = $("aiTrendResult");
      if(box){
        box.style.display = "block";
        box.innerHTML = renderAiObject(latestAiTrendResult);
      }
      appendAiCoachOutputToCharacterChat({
        ...latestAiTrendResult,
        type:"trend_analysis",
        title:latestAiTrendResult.title || "AI 趋势观察",
        message:latestAiTrendResult.coach_message || latestAiTrendResult.message || latestAiTrendResult.summary || "趋势观察已生成。"
      }, { source:"trend_analysis" });
      showCoachBubble(latestAiTrendResult.coach_message || "趋势观察已生成。", "high", 5000);
    }

    function getTrainingPlanStateFromStorage(){
      return {
        planTemplate:getPlanTemplate(),
        tempDailyPlanOverrides:getTempDailyPlanOverrides(),
        planChecks:getPlanChecks(),
        planCheckMeta:getPlanCheckMeta(),
        dailyLogs:getDailyLogs(),
        activePlanDay
      };
    }

    function persistTrainingPlanStatePatch(nextState, changedFields = []){
      if(changedFields.includes("planCheckMeta")) setPlanCheckMeta(nextState.planCheckMeta || {});
      if(changedFields.includes("planChecks")) setPlanChecks(nextState.planChecks || {});
      if(changedFields.includes("tempDailyPlanOverrides")) setTempDailyPlanOverrides(nextState.tempDailyPlanOverrides || {}, { sync:true });
      if(changedFields.includes("dailyLogs")) setDailyLogs(nextState.dailyLogs || {}, { syncToCloud:true });
      if(changedFields.includes("activePlanDay")){
        activePlanDay = Number(nextState.activePlanDay || 0);
        localStorage.setItem(ACTIVE_PLAN_DAY_KEY, String(activePlanDay));
      }
    }

    function togglePlanCheck(key){
      if(window.TrainingEnhancements?.togglePlanCheck)return window.TrainingEnhancements.togglePlanCheck(key);
      const beforeDone = !!getPlanChecks()[key];
      const applied = trainingPlan.applyAction(getTrainingPlanStateFromStorage(), {
        type:"togglePlanCheck",
        key,
        source:"manual",
        now:new Date().toISOString()
      });
      persistTrainingPlanStatePatch(applied.state, applied.changedFields);
      const afterDone = !!applied.state.planChecks[key];
      renderPlan({ scrollDayDock:false, preserveDayDockScroll:true });
      updateSummary();
      if(!beforeDone && afterDone){
        handleAiExerciseCompleted(key).catch((err) => console.error("AI 动作反馈失败", err));
        const parsed = parsePlanCheckKey(key);
        if(parsed) maybePromptTrainingSessionClose(parsed.dayIndex);
      }
    }

    function completeDay(dayIndex){
      if(window.TrainingEnhancements?.completeDay)return window.TrainingEnhancements.completeDay(dayIndex);
      const applied = trainingPlan.applyAction(getTrainingPlanStateFromStorage(), {
        type:"completeDay",
        dayIndex,
        source:"manual",
        now:new Date().toISOString()
      });
      if(applied.result.status !== "completed_day") return;
      persistTrainingPlanStatePatch(applied.state, applied.changedFields);
      renderPlan({ scrollDayDock:false, preserveDayDockScroll:true });
      updateSummary();
      maybePromptTrainingSessionClose(dayIndex);
      handleAiDayComplete(dayIndex, { source:"complete_day_button" }).catch((err) => console.error("AI 完成反馈失败", err));
    }

    function resetPlanChecks(){
      domainPersistence.remove(PLAN_CHECKS_KEY);
      domainPersistence.remove(PLAN_CHECK_META_KEY);
      queueAutoSync("清空训练打卡");
      renderPlan();
      updateSummary();
      alert("已清空全部训练打卡");
    }

    function renderPlan(options = {}){
      const days = getPlanDays();
      const checks = getPlanChecks();
      const tabs = $("dayTabs");
      const container = $("planContainer");
      const shouldScrollDayDock = options.scrollDayDock !== false;
      const preserveDayDockScroll = options.preserveDayDockScroll === true;
      const previousDayDockScrollLeft = tabs && preserveDayDockScroll ? tabs.scrollLeft : 0;

      if(!days.length){
        tabs.innerHTML = "";
        container.innerHTML = "";
        return;
      }

      if(activePlanDay < 0 || activePlanDay >= days.length){
        activePlanDay = 0;
        localStorage.setItem(ACTIVE_PLAN_DAY_KEY, "0");
      }

      tabs.innerHTML = renderPlanTabs(days, activePlanDay);
      if(preserveDayDockScroll){
        const oldScrollBehavior = tabs.style.scrollBehavior;
        tabs.style.scrollBehavior = "auto";
        tabs.scrollLeft = previousDayDockScrollLeft;
        void tabs.offsetWidth;
        tabs.style.scrollBehavior = oldScrollBehavior;
      }

      const week = getCurrentWeekRange();
      const logs = getDailyLogs();
      const openSession = getTrainingSession();
      container.innerHTML = days.map((day, index) => renderPlanDay(day, index, {
        activeDay:activePlanDay,
        checks,
        openSession,
        progressItems:getPlanDayProgressItems(day, index, week, logs),
        guideQuery:planGuideQuery,
        guideItem:activeGuideItemText,
        guideDay:activeGuideDayName
      })).join("");

      tabs.querySelectorAll("[data-plan-tab]").forEach((btn) => {
        btn.onclick = () => {
          const index = Number(btn.getAttribute("data-plan-tab"));
          if(Date.now() < suppressDayClickUntil && suppressDayClickIndex === index) return;
          pulseDayDock();
          setActivePlanDay(index);
        };
      });
      tabs.classList.remove("ready");
      bindDayDockScrollRepair();
      const indicator = tabs.querySelector(".day-tab-indicator");
      if(indicator){
        indicator.style.opacity = "0";
      }
      requestAnimationFrame(() => {
        scheduleDayDockPostLayoutRepair({ immediate:true, scroll: shouldScrollDayDock });
      });

      container.querySelectorAll("[data-check]").forEach((btn) => {
        btn.onclick = (e) => {
          e.stopPropagation();
          togglePlanCheck(btn.getAttribute("data-check"));
        };
      });

      container.querySelectorAll("[data-guide-open]").forEach((row) => {
        row.onclick = (e) => {
          if(e.target.closest(".check-btn")) return;
          openInlineGuide(row.getAttribute("data-guide-day"), row.getAttribute("data-guide-item"));
        };
      });

      container.querySelectorAll("[data-day-complete]").forEach((btn) => {
        btn.onclick = () => completeDay(Number(btn.getAttribute("data-day-complete")));
      });

      container.querySelectorAll("[data-start-training-session]").forEach((btn) => {
        btn.onclick = () => startTrainingSession(Number(btn.getAttribute("data-start-training-session")));
      });

      container.querySelectorAll("[data-continue-training-session]").forEach((btn) => {
        btn.onclick = () => continueTrainingSession();
      });

      container.querySelectorAll("[data-finish-training-session]").forEach((btn) => {
        btn.onclick = () => finishTrainingSession({ save:true });
      });

      container.querySelectorAll("[data-discard-training-session]").forEach((btn) => {
        btn.onclick = () => finishTrainingSession({ save:false });
      });

      container.querySelectorAll("[data-record-daily-log]").forEach((btn) => {
        btn.onclick = () => recordPlanDayToToday(Number(btn.getAttribute("data-record-daily-log")));
      });

      container.querySelectorAll("[data-clear-temp-plan]").forEach((btn) => {
        btn.onclick = () => {
          const dayIndex = Number(btn.getAttribute("data-clear-temp-plan"));
          const applied = trainingPlan.applyAction(getTrainingPlanStateFromStorage(), {
            type:"clearTemporaryAdjustment",
            dayIndex,
            now:new Date().toISOString()
          });
          persistTrainingPlanStatePatch(applied.state, applied.changedFields);
          renderPlan();
          updateSummary();
          alert("已恢复这一天的原计划，并清空该天临时打卡。");
        };
      });

      fillPlanEditorFromActiveDay();
      if(planGuideQuery) renderPlanGuideSearchResults();
      window.TrainingEnhancements?.refreshPlan();
    }

    function saveCurrentPlanDay(){
      if(window.PlanEditor) return window.PlanEditor.save();
      const template = getPlanTemplate();
      const days = template.days;
      if(!days[activePlanDay]) return;

      const dayName = $("planDayNameEdit").value.trim() || `第${activePlanDay + 1}天`;
      const focus = $("planFocusEdit").value.trim();
      const items = $("planItemsEdit").value.split(/\n+/).map((x) => x.trim()).filter(Boolean);
      const protein = $("planProteinEdit").value.trim();

      if(!items.length){
        alert("训练项目至少保留一项");
        return;
      }

      days[activePlanDay] = {
        day: dayName,
        weekday: inferPlanWeekday({ day: dayName, weekday: days[activePlanDay]?.weekday }, activePlanDay),
        focus,
        items,
        protein
      };

      setPlanTemplate(template, true);
      renderPlan();
      updateSummary();
      alert("已保存当前天设置，并清空旧打卡");
      syncToCloud(false).catch(() => {});
    }

    function resetPlanTemplate(){
      const ok = confirm("确定恢复默认训练计划模板吗？这会清空现有训练打卡。");
      if(!ok) return;
      const now=new Date().toISOString();
      const removed=Object.fromEntries(Object.entries(getTempDailyPlanOverrides()).map(([key,value])=>[key,{...value,items:[],updatedAt:now,deletedAt:now}]));
      setTempDailyPlanOverrides(removed,{sync:false});
      setPlanTemplate(DEFAULT_PLAN_TEMPLATE, true);
      domainPersistence.remove(PLAN_CHECKS_KEY);
      domainPersistence.remove(PLAN_CHECK_META_KEY);
      domainPersistence.remove(AI_MILESTONE_KEY);
      activePlanDay = 0;
      localStorage.setItem(ACTIVE_PLAN_DAY_KEY, "0");
      renderPlan();
      updateSummary();
      alert("已恢复默认训练计划模板");
      syncToCloud(false).catch(() => {});
    }

    function exportPlanTemplate(){
      downloadJson("训练计划模板.json", {...getPlanTemplate(), days:getPlanDays().map(({baseItems,baseFocus,isTemporary,temporaryMessage,...day})=>day)});
    }

    function importPlanTemplate(file){
      const reader = new FileReader();
      reader.onload = (e) => {
        try{
          const payload = parseTrainingPlanImport(e.target.result);
          setPlanTemplate(payload, true);
          ensureWeekLabelAfterPlanImport(payload);
          activePlanDay = 0;
          localStorage.setItem(ACTIVE_PLAN_DAY_KEY, "0");
          renderPlan();
          updateSummary();
          alert("训练计划模板导入成功");
          syncToCloud(false).catch(() => {});
        }catch(err){
          alert("导入失败：" + (err.message || "文件格式不对"));
        }
      };
      reader.onerror = () => alert("导入失败：无法读取文件，请重新选择。");
      reader.readAsText(file);
    }

    function getForm(){
      const data = {};
      formKeys.forEach((key) => {
        data[key] = $(key).value.trim();
      });
      return data;
    }

    function setForm(data){
      formKeys.forEach((key) => {
        $(key).value = data && data[key] ? data[key] : "";
      });
      updateSummary();
    }

    function calcAverage(arr){
      const nums = arr.map((v) => parseFloat(v)).filter((v) => !isNaN(v));
      if(!nums.length) return "";
      return (nums.reduce((a,b) => a + b, 0) / nums.length).toFixed(2);
    }

    function buildCurrentSummary(){
      const data = getForm();
      const weights = [
        data.weight1,data.weight2,data.weight3,data.weight4,data.weight5,data.weight6,data.weight7
      ];
      const avg = calcAverage(weights);
      const planSummary = buildPlanSummary(getPlanChecks(), getPlanDays());

      return [
        `每周反馈：${data.weekLabel || "未填写周次"}`,
        `7天空腹体重：${weights.map((v) => v || "-").join(" / ")}`,
        `周平均体重：${avg || "-"} kg`,
        `平均睡眠：${data.avgSleep || "-"}`,
        `最晚入睡时间：${data.latestSleep || "-"}`,
        `本周训练完成：${data.trainingDays || "-"} 天`,
        `俯卧撑最高一组：${data.pushupBest || "-"}`,
        `引体向上最高一组：${data.pullupBest || "-"}`,
        `本周引体总量：${data.pullupTotal || "-"}`,
        `饮食情况：${data.diet || "-"}`,
        `本周状态：${data.status || "-"}`,
        `备注：${data.notes || "-"}`,
        "",
        planSummary
      ].join("\n");
    }

    function updateSummary(){
      const data = getForm();
      const weights = [
        data.weight1,data.weight2,data.weight3,data.weight4,data.weight5,data.weight6,data.weight7
      ];
      const avg = calcAverage(weights);
      $("autoAvg").textContent = avg || "未填写";
      $("summaryPreview").textContent = buildCurrentSummary();
      appState.patch({ form:data }, { reason:"表单内容更新" });
      renderAiWeeklySummaryDraftCard();
    }

    function getCurrentAiWeeklySummaryDraft(date = new Date(), options = {}){
      const range = getCurrentWeekRange(date);
      const summaries = getAiWeeklySummaries();
      if(!options.force && summaries[range.start]) return summaries[range.start];
      return generateAiWeeklySummaryDraft(date);
    }

    function getStoredAiWeeklySummaryDraft(date = new Date()){
      const range = getCurrentWeekRange(date);
      return getAiWeeklySummaries()[range.start] || null;
    }

    function getAiWeeklySummaryDraftDisplayText(summary){
      if(!summary) return "还没有生成草稿。";
      return summary.suggestedText || summary.text || "还没有生成草稿。";
    }

    function renderAiWeeklySummaryDraftCard(date = new Date()){
      const content = $("aiWeeklySummaryDraftContent");
      const meta = $("aiWeeklySummaryDraftMeta");
      if(!content && !meta) return null;
      const range = getCurrentWeekRange(date);
      const summary = getStoredAiWeeklySummaryDraft(date);
      const text = getAiWeeklySummaryDraftDisplayText(summary);
      if(content) content.textContent = text;
      if(meta){
        const dayCount = Number(summary?.factDayCount || 0);
        const completed = Number(summary?.completedItemCount || 0);
        const captured = Number(summary?.autoRecordCount || 0);
        const pieces = [`范围：${summary?.weekStart || range.start} 至 ${summary?.weekEnd || range.end}`];
        if(dayCount) pieces.push(`${dayCount} 天事实`);
        if(completed) pieces.push(`${completed} 项计划完成`);
        if(captured) pieces.push(`${captured} 条 AI 捕捉`);
        if(summary?.stale && summary?.suggestedText) pieces.push("已保留你的手动版本，当前显示最新建议");
        if(!summary) pieces.push("完成训练或点击刷新后生成");
        meta.textContent = pieces.filter(Boolean).join(" · ");
      }
      return summary;
    }

    function refreshCurrentAiWeeklySummaryDraft(){
      const summary = generateAiWeeklySummaryDraft(new Date());
      renderAiWeeklySummaryDraftCard(new Date());
      return summary;
    }

    function copyCurrentAiWeeklySummaryDraft(){
      const summary = renderAiWeeklySummaryDraftCard();
      return copyText(getAiWeeklySummaryDraftDisplayText(summary), "已复制 AI 周总结草稿");
    }


    function parseDateKey(key){
      const parts = String(key || "").split("-").map((x) => parseInt(x, 10));
      if(parts.length !== 3 || parts.some((x) => !Number.isFinite(x))) return null;
      return new Date(parts[0], parts[1] - 1, parts[2]);
    }



    function formatCurrentWeekLabel(date = new Date()){
      const range = getCurrentWeekRange(date);
      return `${range.start} 至 ${range.end}`;
    }




    function createTrainingPlan(){
      const PLAN_ITEM_KEY_PREFIX = "d";

      function clone(value){
        if(value === undefined) return undefined;
        return JSON.parse(JSON.stringify(value));
      }

      function asPlainObject(value, fallback = {}){
        return value && typeof value === "object" && !Array.isArray(value) ? value : fallback;
      }

      function asArray(value){
        return Array.isArray(value) ? value : [];
      }

      function normalizeItems(items){
        return asArray(items)
          .map((item) => String(item || "").trim())
          .filter(Boolean);
      }

      function normalizeDays(state){
        const template = asPlainObject(state?.planTemplate, {});
        const baseDays = asArray(template.days);
        const overrides = asPlainObject(state?.tempDailyPlanOverrides, {});
        return baseDays.map((day, index) => {
          const base = asPlainObject(day, {});
          const candidate = asPlainObject(overrides[String(index)], null);
          const override = isActivePlanOverride(candidate) ? candidate : null;
          const source = override || base;
          const items = normalizeItems(source.items || base.items);
          return {
            ...base,
            ...source,
            day: source.day || base.day || `第${index + 1}天`,
            weekday: source.weekday || base.weekday || "",
            focus: source.focus || base.focus || "",
            protein: source.protein || base.protein || "",
            items,
            isTemporary: !!override,
            baseItems: normalizeItems(base.items),
            baseFocus: base.focus || "",
            temporaryMessage: override ? (override.message || override.coach_message || "") : ""
          };
        });
      }

      function makeCheckKey(dayIndex, itemIndex){
        return `${PLAN_ITEM_KEY_PREFIX}${dayIndex}_i${itemIndex}`;
      }

      function countTotal(days){
        return normalizeDays({ planTemplate:{ days } }).reduce((sum, day) => sum + day.items.length, 0);
      }

      function countCompleted(checks, days){
        const map = asPlainObject(checks, {});
        return normalizeDays({ planTemplate:{ days } }).reduce((sum, day, dayIndex) => {
          return sum + day.items.filter((_, itemIndex) => !!map[makeCheckKey(dayIndex, itemIndex)]).length;
        }, 0);
      }

      function percent(done, total){
        if(!total) return "0.0%";
        return ((done / total) * 100).toFixed(1) + "%";
      }

      function deriveView(state = {}, options = {}){
        const days = normalizeDays(state);
        const checks = asPlainObject(state.planChecks, {});
        const logs = asPlainObject(state.dailyLogs, {});
        const requestedActiveDay = Number.isInteger(Number(options.activeDay)) ? Number(options.activeDay) : Number(state.activePlanDay || 0);
        const activeDay = days.length ? Math.max(0, Math.min(days.length - 1, requestedActiveDay)) : 0;
        let completedCount = 0;
        let totalItems = 0;

        const viewDays = days.map((day, dayIndex) => {
          let dayCompleted = 0;
          const items = day.items.map((text, itemIndex) => {
            const key = makeCheckKey(dayIndex, itemIndex);
            const done = !!checks[key];
            if(done) dayCompleted += 1;
            const progress = Object.values(logs)
              .flatMap((log) => asArray(log?.planProgressItems))
              .find((item) => item?.planCheckKey === key || item?.snapshotItemText === text) || null;
            return {
              key,
              text,
              itemIndex,
              done,
              progress,
              progressStatus: progress?.status || (done ? "completed" : "active")
            };
          });
          completedCount += dayCompleted;
          totalItems += items.length;
          return {
            ...day,
            dayIndex,
            active: dayIndex === activeDay,
            items,
            completedCount: dayCompleted,
            totalItems: items.length,
            percent: percent(dayCompleted, items.length)
          };
        });

        const summaryLines = ["本周计划打卡："];
        let anyDone = false;
        viewDays.forEach((day) => {
          const doneItems = day.items.filter((item) => item.done).map((item) => item.text);
          if(doneItems.length){
            anyDone = true;
            summaryLines.push(`${day.day}：完成 ${doneItems.length}/${day.totalItems} 项`);
            summaryLines.push(`已完成：${doneItems.join("；")}`);
          }else{
            summaryLines.push(`${day.day}：未打卡`);
          }
        });
        summaryLines.push(`总打卡统计：${completedCount}/${totalItems}`);
        summaryLines.push(`本周训练完成百分比：${percent(completedCount, totalItems)}`);

        return {
          activeDay,
          days:viewDays,
          checks:clone(checks),
          completedCount,
          totalItems,
          percent:percent(completedCount, totalItems),
          summaryText:anyDone
            ? summaryLines.join("\n")
            : `本周计划打卡：暂无打卡记录\n总打卡统计：0/${totalItems}\n本周训练完成百分比：0.0%`
        };
      }

      function clearChecksForDay(state, dayIndex){
        const next = clone(state || {});
        next.planChecks = asPlainObject(next.planChecks, {});
        next.planCheckMeta = asPlainObject(next.planCheckMeta, {});
        Object.keys(next.planChecks).forEach((key) => {
          if(key.startsWith(`${PLAN_ITEM_KEY_PREFIX}${dayIndex}_i`)){
            delete next.planChecks[key];
            delete next.planCheckMeta[key];
          }
        });
        return next;
      }

      function applyAction(state = {}, action = {}){
        const now = action.now || new Date().toISOString();
        let next = clone(state || {});
        next.planChecks = asPlainObject(next.planChecks, {});
        next.planCheckMeta = asPlainObject(next.planCheckMeta, {});
        next.tempDailyPlanOverrides = asPlainObject(next.tempDailyPlanOverrides, {});
        next.dailyLogs = asPlainObject(next.dailyLogs, {});

        if(action.type === "togglePlanCheck" || action.type === "setPlanCheck"){
          const key = String(action.key || "");
          if(!key) return { state:next, changedFields:[], result:{ status:"ignored", reason:"missing_key" } };
          const previousDone = !!next.planChecks[key];
          const done = action.type === "setPlanCheck" ? !!action.done : !previousDone;
          if(done){
            next.planChecks[key] = true;
            next.planCheckMeta[key] = {
              ...(next.planCheckMeta[key] || {}),
              source:action.source || "manual",
              recordId:action.recordId || next.planCheckMeta[key]?.recordId || "",
              updatedAt:now
            };
          }else{
            delete next.planChecks[key];
            delete next.planCheckMeta[key];
          }
          return { state:next, changedFields:["planChecks","planCheckMeta"], result:{ status:"updated", key, previousDone, done } };
        }

        if(action.type === "completeDay"){
          const dayIndex = Number(action.dayIndex);
          const day = normalizeDays(next)[dayIndex];
          if(!day) return { state:next, changedFields:[], result:{ status:"ignored", reason:"missing_day" } };
          day.items.forEach((_, itemIndex) => {
            const key = makeCheckKey(dayIndex, itemIndex);
            next.planChecks[key] = true;
            next.planCheckMeta[key] = {
              ...(next.planCheckMeta[key] || {}),
              source:action.source || "manual_complete_day",
              updatedAt:now
            };
          });
          return { state:next, changedFields:["planChecks","planCheckMeta"], result:{ status:"completed_day", dayIndex } };
        }

        if(action.type === "clearDayChecks"){
          next = clearChecksForDay(next, Number(action.dayIndex));
          return { state:next, changedFields:["planChecks","planCheckMeta"], result:{ status:"cleared_day", dayIndex:Number(action.dayIndex) } };
        }

        if(action.type === "applyTemporaryAdjustment"){
          const dayIndex = Number(action.dayIndex);
          const baseDay = normalizeDays({ planTemplate:next.planTemplate, tempDailyPlanOverrides:{} })[dayIndex];
          const adjustedItems = normalizeItems(action.adjustedItems);
          if(!baseDay || !adjustedItems.length){
            return { state:next, changedFields:[], result:{ status:"ignored", reason:!baseDay ? "missing_day" : "empty_items" } };
          }
          next.tempDailyPlanOverrides[String(dayIndex)] = {
            day: baseDay.day,
            weekday: action.weekday || baseDay.weekday || "",
            focus: action.focus || baseDay.focus || "",
            items: adjustedItems,
            protein: action.protein || baseDay.protein || "",
            source: action.source || "ai_daily_adjust",
            message: action.message || action.coach_message || "AI 临时调整",
            createdAt:now, updatedAt:now, weekStart:getCurrentWeekRange(new Date(now)).start
          };
          next = clearChecksForDay(next, dayIndex);
          next.activePlanDay = dayIndex;
          return { state:next, changedFields:["tempDailyPlanOverrides","planChecks","planCheckMeta","activePlanDay"], result:{ status:"temporary_adjustment_applied", dayIndex } };
        }

        if(action.type === "clearTemporaryAdjustment"){
          const dayIndex = Number(action.dayIndex);
          next.tempDailyPlanOverrides[String(dayIndex)] = { ...(next.tempDailyPlanOverrides[String(dayIndex)] || {}), items:[], deletedAt:now, updatedAt:now, weekStart:getCurrentWeekRange(new Date(now)).start };
          next = clearChecksForDay(next, dayIndex);
          return { state:next, changedFields:["tempDailyPlanOverrides","planChecks","planCheckMeta"], result:{ status:"temporary_adjustment_cleared", dayIndex } };
        }

        if(action.type === "recordDaySnapshot"){
          const dayIndex = Number(action.dayIndex);
          const day = normalizeDays(next)[dayIndex];
          if(!day || !action.date){
            return { state:next, changedFields:[], result:{ status:"ignored", reason:!day ? "missing_day" : "missing_date" } };
          }
          const completedItems = day.items.filter((_, itemIndex) => next.planChecks[makeCheckKey(dayIndex, itemIndex)]);
          const previous = asPlainObject(next.dailyLogs[action.date], {});
          next.dailyLogs[action.date] = {
            ...previous,
            schemaVersion: previous.schemaVersion || 2,
            date:action.date,
            planDay:day.day,
            focus:day.focus,
            allItems:day.items.map((item) => item.text || item),
            baseItems:day.baseItems || [],
            isTemporaryPlan:!!day.isTemporary,
            aiAdjustMessage:day.temporaryMessage || "",
            completedItems,
            completedCount:completedItems.length,
            totalItems:day.items.length,
            updatedAtIso:now
          };
          return { state:next, changedFields:["dailyLogs"], result:{ status:"recorded_day_snapshot", date:action.date, dayIndex } };
        }

        return { state:next, changedFields:[], result:{ status:"ignored", reason:"unknown_action" } };
      }

      return Object.freeze({
        deriveView,
        applyAction,
        makeCheckKey,
        countTotalItems: (stateOrDays) => Array.isArray(stateOrDays) ? countTotal(stateOrDays) : deriveView(stateOrDays || {}).totalItems,
        countCheckedItems: (stateOrChecks, maybeDays) => Array.isArray(maybeDays) ? countCompleted(stateOrChecks, maybeDays) : deriveView(stateOrChecks || {}).completedCount,
        calcPercent: (stateOrChecks, maybeDays) => {
          if(Array.isArray(maybeDays)){
            const total = countTotal(maybeDays);
            return percent(countCompleted(stateOrChecks, maybeDays), total);
          }
          return deriveView(stateOrChecks || {}).percent;
        },
        buildSummary: (stateOrChecks, maybeDays) => {
          if(Array.isArray(maybeDays)){
            return deriveView({ planTemplate:{ days:maybeDays }, planChecks:stateOrChecks || {} }).summaryText;
          }
          return deriveView(stateOrChecks || {}).summaryText;
        }
      });
    }

    function createTrainingCapture(options = {}){
      const trainingPlanPort = options.trainingPlan || createTrainingPlan();

      function clone(value){
        if(value === undefined) return undefined;
        return JSON.parse(JSON.stringify(value));
      }

      function asPlainObject(value, fallback = {}){
        return value && typeof value === "object" && !Array.isArray(value) ? value : fallback;
      }

      function asArray(value){
        return Array.isArray(value) ? value : [];
      }

      function normalizeText(value){
        return String(value || "").trim();
      }

      function makeRecordId(now, prefix = "capture"){
        return `${prefix}_${String(now || new Date().toISOString()).replace(/[^0-9]/g, "").slice(0, 14)}_${Math.random().toString(36).slice(2, 8)}`;
      }

      function parseAmount(value = {}, progressItem = {}){
        const explicitAmount = Number(value.amount || value.completedAmount || 0);
        if(Number.isFinite(explicitAmount) && explicitAmount > 0){
          return { amount:explicitAmount, unit:value.unit || progressItem.unit || "项" };
        }
        const sets = Number(value.sets || 0);
        if(Number.isFinite(sets) && sets > 0) return { amount:sets, unit:"组" };
        const duration = Number(value.duration || 0);
        if(Number.isFinite(duration) && duration > 0) return { amount:duration, unit:value.durationUnit || progressItem.unit || "分钟" };
        const reps = Number(value.reps || value.bestSetReps || 0);
        if(Number.isFinite(reps) && reps > 0) return { amount:reps, unit:value.unit || progressItem.unit || "次" };
        const target = Number(progressItem.targetAmount || 0);
        if(target > 0 && (value.completedExplicit || value.doneExplicit)) return { amount:target, unit:progressItem.unit || "项" };
        return { amount:1, unit:progressItem.unit || "项" };
      }

      function normalizeCandidate(candidate = {}, meta = {}){
        const value = asPlainObject(candidate.currentValue || candidate.value, {});
        const candidateType = candidate.candidateType || (
          candidate.recordType === "training_fact" ? "plan_progress" :
          candidate.recordType === "safety_feedback" || candidate.recordType === "technical_feedback" ? "feedback" :
          candidate.recordType === "body_metric" ? "body_state" :
          candidate.recordType || "plan_progress"
        );
        return {
          ...candidate,
          candidateType,
          date:candidate.date || meta.date || "",
          rawText:normalizeText(candidate.rawText || candidate.originalText || value.text || ""),
          currentValue:value,
          sourceType:candidate.sourceType || meta.source || "character_chat",
          needsConfirmation:!!candidate.needsConfirmation
        };
      }

      function normalizeState(state = {}){
        return {
          ...clone(state || {}),
          dailyLogs:asPlainObject(clone(state.dailyLogs), {}),
          planChecks:asPlainObject(clone(state.planChecks), {}),
          planCheckMeta:asPlainObject(clone(state.planCheckMeta), {}),
          planTemplate:asPlainObject(clone(state.planTemplate), { days:[] }),
          tempDailyPlanOverrides:asPlainObject(clone(state.tempDailyPlanOverrides), {})
        };
      }

      function getPlanView(state){
        return trainingPlanPort.deriveView(state, { activeDay:state.activePlanDay || 0 });
      }

      function findPlanItem(state, log, candidate){
        const ref = asPlainObject(candidate.exerciseRef, {});
        const view = getPlanView(state);
        const allItems = view.days.flatMap((day) => day.items.map((item) => ({ ...item, dayIndex:day.dayIndex, dayName:day.day })));
        if(ref.planCheckKey) return allItems.find((item) => item.key === ref.planCheckKey) || null;
        if(ref.exerciseKey) return asArray(log.planProgressItems).find((item) => item.exerciseKey === ref.exerciseKey) || null;
        const wanted = normalizeText(ref.displayName || candidate.currentValue?.exercise || candidate.rawText).toLowerCase();
        if(!wanted) return null;
        return allItems.find((item) => {
          const text = normalizeText(item.text).toLowerCase();
          return text === wanted || text.includes(wanted) || wanted.includes(text);
        }) || null;
      }

      function getExerciseName(candidate, progressItem = null){
        return normalizeText(candidate.currentValue?.exercise || candidate.exerciseRef?.displayName || progressItem?.text || progressItem?.snapshotDisplayName || candidate.rawText || "训练事实");
      }

      function ensureLog(state, date, candidate = {}){
        const next = normalizeState(state);
        const view = getPlanView(next);
        const dayIndex = Number.isInteger(Number(candidate.dayIndex)) ? Number(candidate.dayIndex) : Number(next.activePlanDay || view.activeDay || 0);
        const day = view.days[dayIndex] || view.days[0] || { day:"", focus:"", items:[] };
        const log = {
          ...(next.dailyLogs[date] || {}),
          schemaVersion: (next.dailyLogs[date] && next.dailyLogs[date].schemaVersion) || 2,
          date,
          dayType: candidate.dayType || next.dailyLogs[date]?.dayType || "training",
          planDay: next.dailyLogs[date]?.planDay || day.day || "",
          focus: next.dailyLogs[date]?.focus || day.focus || "",
          allItems: next.dailyLogs[date]?.allItems || day.items.map((item) => item.text || item),
          completedItems: next.dailyLogs[date]?.completedItems || [],
          completedCount: Number(next.dailyLogs[date]?.completedCount || 0),
          totalItems: Number(next.dailyLogs[date]?.totalItems || day.items.length || 0),
          planProgressItems: asArray(next.dailyLogs[date]?.planProgressItems),
          extraTrainingEvents: asArray(next.dailyLogs[date]?.extraTrainingEvents),
          feedbackEvents: asArray(next.dailyLogs[date]?.feedbackEvents),
          bodyState: asPlainObject(next.dailyLogs[date]?.bodyState, {}),
          note: next.dailyLogs[date]?.note || "",
          aiCaptureRecords: asArray(next.dailyLogs[date]?.aiCaptureRecords)
        };

        if(!log.planProgressItems.length){
          log.planProgressItems = day.items.map((item) => {
            const itemText = item.text || item;
            const targetFromText = /(\d+(?:\.\d+)?)\s*(组|分钟|min|次|个|下|秒|s)/i.exec(itemText);
            const targetAmount = targetFromText ? Number(targetFromText[1]) : 1;
            const unit = targetFromText ? (targetFromText[2].toLowerCase() === "min" ? "分钟" : targetFromText[2]) : "项";
            return {
              itemId:`${item.key}_${itemText}`,
              planCheckKey:item.key,
              snapshotItemText:itemText,
              snapshotDisplayName:itemText.replace(/[（(].*?[）)]/g, "").trim() || itemText,
              exerciseKey:item.key,
              completedAmount: next.planChecks[item.key] ? targetAmount : 0,
              targetAmount,
              unit,
              status: next.planChecks[item.key] ? "completed" : "active"
            };
          });
        }

        next.dailyLogs[date] = log;
        return { state:next, log };
      }

      function duplicateSignature(candidate){
        const value = asPlainObject(candidate.currentValue, {});
        return [
          candidate.candidateType,
          normalizeText(value.exercise || candidate.exerciseRef?.displayName),
          normalizeText(value.text || candidate.rawText),
          value.sets || "",
          value.reps || "",
          value.duration || "",
          candidate.date || ""
        ].join("|");
      }

      function findDuplicate(log, candidate){
        const signature = duplicateSignature(candidate);
        return asArray(log.aiCaptureRecords).find((record) => !record.revoked && record.signature === signature) || null;
      }

      function summarizeRecord(record = {}){
        const value = asPlainObject(record.currentValue, {});
        const exercise = normalizeText(value.exercise || record.exercise || record.snapshotDisplayName || "");
        if(record.recordType === "safety_feedback" || record.feedbackType === "safety"){
          return `${exercise ? `${exercise}：` : ""}${value.text || record.text || "安全反馈"}`;
        }
        if(record.recordType === "technical_feedback" || record.feedbackType === "technical"){
          return `${exercise ? `${exercise}：` : ""}${value.text || record.text || "训练反馈"}`;
        }
        if(record.recordType === "body_metric" || record.candidateType === "body_state"){
          const parts = [];
          if(value.weightKg || value.weight) parts.push(`体重 ${value.weightKg || value.weight}kg`);
          if(value.sleep) parts.push(`睡眠 ${value.sleep}`);
          if(value.fatigueScore) parts.push(`主观疲劳 ${value.fatigueScore}分`);
          return parts.join("，") || value.text || "身体指标";
        }
        const pieces = [];
        if(exercise) pieces.push(exercise);
        if(value.sets) pieces.push(`${value.sets}组`);
        if(value.plannedRepsText) pieces.push(value.plannedRepsText);
        if(value.repsPerSet) pieces.push(`每组${value.repsPerSet}次`);
        if(value.reps && !value.repsPerSet) pieces.push(`${value.reps}次`);
        if(value.bestSetReps) pieces.push(`最高一组${value.bestSetReps}次`);
        if(value.duration) pieces.push(`${value.duration}${value.durationUnit || "分钟"}`);
        if(value.weightKg) pieces.push(`${value.weightKg}kg`);
        return pieces.join(" ") || value.text || record.rawText || "训练事实";
      }

      function syncLogCompletionFromChecks(state, log){
        const progressItems = asArray(log.planProgressItems).map((item) => {
          const checked = !!state.planChecks[item.planCheckKey];
          const completedAmount = item.setRecordManaged ? Number(item.completedAmount || 0) : checked ? Number(item.targetAmount || item.completedAmount || 1) : Number(item.completedAmount || 0);
          return {
            ...item,
            completedAmount,
            status: completedAmount >= Number(item.targetAmount || 0) && Number(item.targetAmount || 0) > 0 ? "completed" : "active"
          };
        });
        log.planProgressItems = progressItems;
        log.completedItems = progressItems.filter((item) => item.status === "completed").map((item) => item.snapshotItemText);
        log.completedCount = log.completedItems.length;
        log.totalItems = progressItems.length || Number(log.totalItems || 0);
        return log;
      }

      function applyCandidate(state = {}, rawCandidate = {}, meta = {}){
        const now = meta.now || new Date().toISOString();
        const candidate = normalizeCandidate(rawCandidate, meta);
        if(candidate.needsConfirmation){
          return {
            status:"pending_confirmation",
            prompt:candidate.reason || "需要用户确认",
            state:normalizeState(state),
            changedFields:[]
          };
        }
        const date = candidate.date || meta.date || (typeof formatDateKey === "function" ? formatDateKey(new Date()) : now.slice(0, 10));
        if(window.TrainingEnhancements && ["plan_progress","extra_training","training_fact"].includes(candidate.candidateType)){
          const detailDuplicate = window.TrainingEnhancements.guardIntent({action:"write", recordType:"training_fact", date, currentValue:candidate.currentValue, originalText:candidate.rawText, completedExplicit:candidate.completedExplicit});
          if(detailDuplicate) return {...detailDuplicate, state:normalizeState(state), changedFields:[]};
        }
        let { state:next, log } = ensureLog(state, date, candidate);
        const duplicate = findDuplicate(log, candidate);
        if(duplicate){
          return { status:"duplicate", date, recordId:duplicate.id, record:clone(duplicate), state:next, changedFields:[] };
        }

        const recordId = rawCandidate.recordId || meta.recordId || makeRecordId(now);
        const record = {
          id:recordId,
          date,
          capturedAt:now,
          sourceType:candidate.sourceType,
          recordType:candidate.recordType || (
            candidate.candidateType === "feedback"
              ? (candidate.feedbackType === "safety" ? "safety_feedback" : "technical_feedback")
              : candidate.candidateType === "body_state" ? "body_metric" : "training_fact"
          ),
          candidateType:candidate.candidateType,
          currentValue:clone(candidate.currentValue),
          originalText:candidate.rawText,
          confidence:candidate.confidence || "medium",
          revoked:false,
          signature:duplicateSignature({ ...candidate, date }),
          structuredWrite:null,
          localUpdatedAt:now
        };

        let status = "recorded";
        const progressItem = findPlanItem(next, log, candidate);

        if(candidate.candidateType === "plan_progress" || candidate.candidateType === "training_fact"){
          const value = asPlainObject(candidate.currentValue, {});
          const amountInfo = parseAmount({ ...value, completedExplicit:candidate.completedExplicit }, progressItem || {});
          if(progressItem){
            const logProgress = asArray(log.planProgressItems).find((item) => item.planCheckKey === progressItem.key || item.planCheckKey === progressItem.planCheckKey);
            const target = Number(logProgress?.targetAmount || progressItem.targetAmount || amountInfo.amount || 1);
            const previousAmount = Number(logProgress?.completedAmount || 0);
            const nextAmount = Math.min(target, previousAmount + Number(amountInfo.amount || 0));
            const itemToUpdate = logProgress || {
              itemId:`${progressItem.key}_${progressItem.text}`,
              planCheckKey:progressItem.key,
              snapshotItemText:progressItem.text,
              snapshotDisplayName:progressItem.text,
              exerciseKey:progressItem.key,
              targetAmount:target,
              completedAmount:0,
              unit:amountInfo.unit || "项",
              status:"active"
            };
            itemToUpdate.completedAmount = nextAmount;
            itemToUpdate.status = nextAmount >= target ? "completed" : "active";
            if(!logProgress) log.planProgressItems.push(itemToUpdate);
            record.currentValue.exercise = record.currentValue.exercise || progressItem.text || itemToUpdate.snapshotDisplayName;
            record.structuredWrite = {
              status:"plan_progress",
              itemId:itemToUpdate.itemId,
              planCheckKey:itemToUpdate.planCheckKey,
              previousAmount,
              completedAmount:nextAmount,
              targetAmount:target,
              amount:amountInfo.amount,
              unit:amountInfo.unit
            };
            if(nextAmount >= target && itemToUpdate.planCheckKey){
              next.planChecks[itemToUpdate.planCheckKey] = true;
              next.planCheckMeta[itemToUpdate.planCheckKey] = {
                source:meta.source || "training_capture",
                recordId,
                updatedAt:now
              };
            }
            status = "plan_progress";
          }else{
            const event = {
              id:`extra_${recordId}`,
              sourceMessageId:recordId,
              exerciseKey:"",
              snapshotDisplayName:getExerciseName(candidate),
              amount:amountInfo.amount,
              unit:amountInfo.unit,
              countsTowardTraining:true,
              createdAt:now,
              revoked:false
            };
            log.extraTrainingEvents.push(event);
            record.structuredWrite = { status:"extra_training", eventId:event.id, amount:amountInfo.amount, unit:amountInfo.unit };
            status = "extra_training";
          }
        }else if(candidate.candidateType === "extra_training"){
          const amountInfo = parseAmount(candidate.currentValue || {}, progressItem || {});
          const event = {
            id:`extra_${recordId}`,
            sourceMessageId:recordId,
            exerciseKey:progressItem?.exerciseKey || "",
            snapshotDisplayName:getExerciseName(candidate, progressItem),
            amount:amountInfo.amount,
            unit:amountInfo.unit,
            countsTowardTraining:true,
            createdAt:now,
            revoked:false
          };
          log.extraTrainingEvents.push(event);
          record.structuredWrite = { status:"extra_training", eventId:event.id, amount:amountInfo.amount, unit:amountInfo.unit };
          status = "extra_training";
        }else if(candidate.candidateType === "feedback"){
          const text = normalizeText(candidate.text || candidate.rawText || candidate.currentValue?.text);
          const feedbackType = candidate.feedbackType || (/疼|痛|不舒服|膝盖|肩|腰/.test(text) ? "safety" : "technical");
          const event = {
            id:`feedback_${recordId}`,
            sourceMessageId:recordId,
            feedbackType,
            exerciseKey:progressItem?.exerciseKey || "",
            snapshotDisplayName:getExerciseName(candidate, progressItem),
            text,
            countsTowardTraining:false,
            createdAt:now,
            revoked:false
          };
          log.feedbackEvents.push(event);
          record.recordType = feedbackType === "safety" ? "safety_feedback" : "technical_feedback";
          record.currentValue.text = record.currentValue.text || text;
          record.structuredWrite = { status:feedbackType, eventId:event.id };
          status = "feedback";
        }else if(candidate.candidateType === "body_state"){
          const previousBodyState = clone(log.bodyState || {});
          const previousWeight = log.weight || "";
          const previousSleep = log.sleep || "";
          const body = asPlainObject(candidate.bodyState || candidate.currentValue, {});
          if(body.weight || body.weightKg) log.weight = String(body.weight || body.weightKg);
          if(body.sleep) log.sleep = String(body.sleep);
          log.bodyState = {
            ...(log.bodyState || {}),
            weight: body.weight || body.weightKg ? String(body.weight || body.weightKg) : (log.bodyState?.weight || log.weight || ""),
            sleep: body.sleep ? String(body.sleep) : (log.bodyState?.sleep || log.sleep || ""),
            fatigueScore: body.fatigueScore ? String(body.fatigueScore) : (log.bodyState?.fatigueScore || "")
          };
          record.structuredWrite = { status:"body_state", previousBodyState, previousWeight, previousSleep };
          status = "body_state";
        }else if(candidate.candidateType === "note"){
          const previousNote = log.note || "";
          const text = normalizeText(candidate.note || candidate.text || candidate.rawText);
          if(text) log.note = [previousNote, text].filter(Boolean).join("\n");
          record.recordType = "note";
          record.currentValue.text = text;
          record.structuredWrite = { status:"note", previousNote };
          status = "note";
        }else{
          return { status:"ignored", reason:"reserved_candidate_type", state:next, changedFields:[] };
        }

        log.aiCaptureRecords = [...asArray(log.aiCaptureRecords), record];
        log.updatedAtIso = now;
        syncLogCompletionFromChecks(next, log);
        next.dailyLogs[date] = log;

        return {
          status,
          date,
          recordId,
          record:clone(record),
          state:next,
          changedFields:["dailyLogs","planChecks","planCheckMeta"]
        };
      }

      function undo(state = {}, recordId, meta = {}){
        const now = meta.now || new Date().toISOString();
        const next = normalizeState(state);
        let found = null;
        Object.entries(next.dailyLogs).some(([date, log]) => {
          const records = asArray(log.aiCaptureRecords);
          const index = records.findIndex((record) => record.id === recordId);
          if(index >= 0){
            found = { date, log, records, record:records[index], index };
            return true;
          }
          return false;
        });
        if(!found) return { status:"not_found", state:next, changedFields:[] };
        if(found.record.revoked) return { status:"already_revoked", state:next, changedFields:[] };

        const structured = asPlainObject(found.record.structuredWrite, {});
        if(structured.status === "plan_progress"){
          const item = asArray(found.log.planProgressItems).find((progress) => progress.itemId === structured.itemId || progress.planCheckKey === structured.planCheckKey);
          if(item){
            item.completedAmount = Number(structured.previousAmount || 0);
            item.status = item.completedAmount >= Number(item.targetAmount || 0) && Number(item.targetAmount || 0) > 0 ? "completed" : "active";
            if(item.status !== "completed" && item.planCheckKey){
              delete next.planChecks[item.planCheckKey];
              delete next.planCheckMeta[item.planCheckKey];
            }
          }
        }
        if(structured.status === "extra_training"){
          asArray(found.log.extraTrainingEvents).forEach((event) => {
            if(event.id === structured.eventId || event.sourceMessageId === recordId){
              event.revoked = true;
              event.revokedAt = now;
            }
          });
        }
        if(structured.status === "safety" || structured.status === "technical"){
          asArray(found.log.feedbackEvents).forEach((event) => {
            if(event.id === structured.eventId || event.sourceMessageId === recordId){
              event.revoked = true;
              event.revokedAt = now;
            }
          });
        }
        if(structured.status === "body_state"){
          found.log.bodyState = clone(structured.previousBodyState || {});
          found.log.weight = structured.previousWeight || "";
          found.log.sleep = structured.previousSleep || "";
        }
        if(structured.status === "note"){
          found.log.note = structured.previousNote || "";
        }

        found.records[found.index] = {
          ...found.record,
          revoked:true,
          localUpdatedAt:now
        };
        found.log.aiCaptureRecords = found.records;
        found.log.updatedAtIso = now;
        syncLogCompletionFromChecks(next, found.log);
        next.dailyLogs[found.date] = found.log;
        return { status:"undone", recordId, state:next, changedFields:["dailyLogs","planChecks","planCheckMeta"] };
      }

      function collectDailyFacts(stateOrLog = {}, date){
        const log = date ? asPlainObject(stateOrLog.dailyLogs, {})[date] : stateOrLog;
        const activeRecords = asArray(log?.aiCaptureRecords).filter((record) => !record.revoked);
        const planProgress = asArray(log?.planProgressItems)
          .filter((item) => Number(item.completedAmount || 0) > 0)
          .map((item) => ({
            itemId:item.itemId,
            exerciseKey:item.exerciseKey,
            displayName:item.snapshotDisplayName,
            completedAmount:Number(item.completedAmount || 0),
            targetAmount:Number(item.targetAmount || 0),
            unit:item.unit || "项",
            status:item.status || "active",
            countsTowardTraining:log?.dayType === "training"
          }));
        const extraTraining = asArray(log?.extraTrainingEvents)
          .filter((event) => !event.revoked)
          .map((event) => ({
            id:event.id,
            exerciseKey:event.exerciseKey,
            displayName:event.snapshotDisplayName,
            amount:Number(event.amount || 0),
            unit:event.unit || "项",
            countsTowardTraining:log?.dayType === "training"
          }));
        const feedback = asArray(log?.feedbackEvents).filter((event) => !event.revoked);
        return {
          date:log?.date || "",
          dayType:log?.dayType || "training",
          planProgress,
          extraTraining,
          safetyFeedback:feedback.filter((event) => event.feedbackType === "safety").map((event) => ({ ...event, countsTowardTraining:false })),
          technicalFeedback:feedback.filter((event) => event.feedbackType !== "safety").map((event) => ({ ...event, countsTowardTraining:false })),
          bodyState:{
            ...(log?.bodyState || {}),
            weight:log?.bodyState?.weight || log?.weight || "",
            sleep:log?.bodyState?.sleep || log?.sleep || ""
          },
          dietNotes:[],
          notes:log?.note ? [String(log.note)] : [],
          legacyCaptureRecords:activeRecords
            .filter((record) => !record.structuredWrite || !["plan_progress","extra_training","body_state","safety","technical","note"].includes(record.structuredWrite.status))
            .map((record) => summarizeRecord(record))
        };
      }

      function processCandidates(state = {}, candidates = [], context = {}){
        let next = normalizeState(state);
        const result = { writes:[], pending:[], ignored:[], state:next, assistantFollowUp:"" };
        asArray(candidates).forEach((candidate) => {
          const processed = applyCandidate(next, candidate, context);
          next = processed.state;
          result.state = next;
          if(processed.status === "pending_confirmation"){
            result.pending.push({ candidate, ...processed, state:undefined });
            if(!result.assistantFollowUp) result.assistantFollowUp = processed.prompt || "需要用户确认";
          }else if(["plan_progress","extra_training","feedback","body_state","note"].includes(processed.status)){
            result.writes.push({ candidate, ...processed, state:undefined });
          }else{
            result.ignored.push({ candidate, ...processed, state:undefined });
          }
        });
        return result;
      }

      return Object.freeze({
        applyCandidate,
        processCandidates,
        undo,
        collectDailyFacts,
        summarizeRecord
      });
    }


    const appState = createAppState({ storage: localStorage });
    const trainingPlan = createTrainingPlan();
    const trainingCapture = createTrainingCapture({ trainingPlan });
    const cloudSync = createCloudSync({
      appState,
      cloudAdapter: createSupabaseCloudAdapter(),
      now: () => new Date()
    });

    function getDateForPlanDayInCurrentWeek(planDayName, dayIndex = 0, baseDate = new Date()){
      const days = getPlanDays();
      const day = days[dayIndex] || { day: planDayName };
      const weekday = inferPlanWeekday(day, dayIndex);
      const range = getCurrentWeekRange(baseDate);
      return range.dates[Math.max(0, Math.min(6, weekday - 1))];
    }

    function ensureWeekLabelAfterPlanImport(template){
      const desired = String(template?.meta?.weekLabel || formatCurrentWeekLabel()).trim();
      const el = $("weekLabel");
      if(!el) return;
      if(!el.value.trim()){
        el.value = desired;
        updateSummary();
        return;
      }
      if(el.value.trim() !== desired){
        const ok = confirm(`导入模板中包含周次：${desired}\n是否覆盖当前周次？`);
        if(ok){
          el.value = desired;
          updateSummary();
        }
      }
    }

    function formatMonthLabel(date){
      return `${date.getFullYear()}年${date.getMonth() + 1}月`;
    }


    function setDailyLogs(logs, options = {}){
      domainPersistence.setJson(DAILY_LOGS_KEY, logs || {});
      if($("history")?.classList.contains("active")) renderHistory();
      queueAutoSync("日历日志更新");
      if(options.syncToCloud){
        syncToCloud(false).catch((err) => {
          console.error("日历日志静默同步失败", err);
        });
      }
    }

    function getLastCloudSyncAt(){
      return localStorage.getItem(LAST_CLOUD_SYNC_AT_KEY) || "";
    }

    function setLastCloudSyncAt(value){
      if(value){
        localStorage.setItem(LAST_CLOUD_SYNC_AT_KEY, value);
      }else{
        localStorage.removeItem(LAST_CLOUD_SYNC_AT_KEY);
      }
    }

    function getDayTypeLabel(focus){
      const text = String(focus || "");
      if(text.includes("恢复")) return "恢复";
      if(text.includes("休息")) return "休息";
      if(text.includes("下肢") || text.includes("腿")) return "腿";
      if(text.includes("背")) return "背";
      if(text.includes("胸")) return "胸";
      if(text.includes("肩")) return "肩";
      if(text.includes("核心")) return "核心";
      return "训练";
    }

    function getDailyLogCloudStatus(log){
      const lastSync = Date.parse(getLastCloudSyncAt() || "");
      const updated = Date.parse(log?.updatedAtIso || "");
      if(lastSync && updated && lastSync >= updated){
        return `已同步（${new Date(lastSync).toLocaleString("zh-CN")}）`;
      }
      return "未确认同步";
    }

    function renderCalendar(){
      const grid = $("calendarGrid");
      const monthLabel = $("calendarMonthLabel");
      if(!grid || !monthLabel) return;

      const logs = getDailyLogs();
      const year = calendarCursor.getFullYear();
      const month = calendarCursor.getMonth();
      monthLabel.textContent = formatMonthLabel(calendarCursor);

      const firstDay = new Date(year, month, 1);
      const firstWeekday = (firstDay.getDay() + 6) % 7;
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const todayKey = formatDateKey(new Date());

      const cells = [];
      for(let i = 0; i < firstWeekday; i += 1){
        cells.push(`<div class="calendar-cell empty"></div>`);
      }

      for(let day = 1; day <= daysInMonth; day += 1){
        const date = new Date(year, month, day);
        const key = formatDateKey(date);
        const log = logs[key];
        const label = log ? getDayTypeLabel(log.focus || log.planDay || "") : "";
        const completedText = log ? `${log.completedCount || 0}/${log.totalItems || 0}` : "";
        cells.push(`
          <div class="calendar-cell ${log ? "has-log" : ""} ${key === selectedCalendarDate ? "selected" : ""} ${key === todayKey ? "today" : ""}" data-calendar-date="${key}">
            <div class="calendar-day-num">${day}</div>
            ${label ? `<div class="calendar-day-tag">${escapeHtml(label)}</div>` : ``}
            ${completedText ? `<div class="calendar-day-sub">完成 ${escapeHtml(completedText)}</div>` : ``}
          </div>
        `);
      }

      grid.innerHTML = cells.join("");
      grid.querySelectorAll("[data-calendar-date]").forEach((cell) => {
        cell.onclick = () => {
          selectedCalendarDate = cell.getAttribute("data-calendar-date");
          renderCalendar();
          renderCalendarDetail();
        };
      });
    }

    function formatCalendarProgressAmount(value, unit = "项"){
      const amount = Number(value || 0);
      const safe = Number.isInteger(amount) ? String(amount) : amount.toFixed(1).replace(/\.0$/, "");
      const suffix = unit == null ? "项" : String(unit);
      return `${safe}${suffix}`;
    }

    function getCalendarPlanProgressItems(log){
      const items = Array.isArray(log?.planProgressItems) ? log.planProgressItems : [];
      if(items.length) return items;
      const allItems = Array.isArray(log?.allItems) ? log.allItems : [];
      const completedItems = new Set(Array.isArray(log?.completedItems) ? log.completedItems : []);
      return allItems.map((item, index) => ({
        itemId:`legacy_${index}`,
        snapshotDisplayName:getPlanItemExerciseName(item) || item,
        snapshotItemText:item,
        targetAmount:1,
        completedAmount:completedItems.has(item) ? 1 : 0,
        unit:"项",
        status:completedItems.has(item) ? "completed" : "active"
      }));
    }

    function getCalendarProgressSummary(progressItems = []){
      const totalItems = progressItems.length;
      const completedItems = progressItems.filter((item) => {
        const completed = Number(item.completedAmount || 0);
        const target = Number(item.targetAmount || 0);
        return target > 0 && completed >= target;
      }).length;
      const byUnit = new Map();
      progressItems.forEach((item) => {
        const unit = item.unit || "项";
        const current = byUnit.get(unit) || { completed:0, target:0 };
        current.completed += Number(item.completedAmount || 0);
        current.target += Number(item.targetAmount || 0);
        byUnit.set(unit, current);
      });
      const amountText = Array.from(byUnit.entries())
        .filter(([, value]) => value.target > 0)
        .map(([unit, value]) => `${formatCalendarProgressAmount(value.completed, "")}/${formatCalendarProgressAmount(value.target, unit)}`)
        .join("，");
      return { totalItems, completedItems, amountText };
    }

    function renderCalendarPlanProgressList(log){
      const progressItems = getCalendarPlanProgressItems(log);
      if(!progressItems.length) return "<li>暂无记录</li>";
      return progressItems.map((item) => {
        const unit = item.unit || "项";
        const target = Math.max(0, Number(item.targetAmount || 0));
        const completed = Math.min(Math.max(0, Number(item.completedAmount || 0)), target || Number(item.completedAmount || 0));
        const remaining = Math.max(0, target - completed);
        const isCompleted = target > 0 && completed >= target;
        const plannedText = [item.plannedRepsText, item.plannedDurationText].filter(Boolean).join(" · ");
        return `
          <li class="calendar-progress-item ${isCompleted ? "completed" : ""}">
            <div class="calendar-progress-name">${escapeHtml(item.snapshotDisplayName || item.snapshotItemText || "训练动作")}</div>
            <div class="calendar-progress-meta">${escapeHtml(item.snapshotItemText || "")}${plannedText ? ` · ${escapeHtml(plannedText)}` : ""}</div>
            <div class="calendar-progress-badges">
              <span class="calendar-progress-badge ${isCompleted ? "done" : ""}">已完成 ${escapeHtml(`${formatCalendarProgressAmount(completed, "")}/${formatCalendarProgressAmount(target, unit)}`)}</span>
              <span class="calendar-progress-badge ${remaining ? "todo" : "done"}">未完成 ${escapeHtml(formatCalendarProgressAmount(remaining, unit))}</span>
            </div>
          </li>
        `;
      }).join("");
    }

    function renderCalendarDetail(){
      const box = $("calendarDetail");
      if(!box) return;
      const logs = getDailyLogs();
      const log = logs[selectedCalendarDate];

      if(!log){
        box.innerHTML = `
          <div style="font-weight:800;font-size:18px;">${escapeHtml(selectedCalendarDate)}</div>
          <div class="help" style="margin-top:8px;">这一天还没有训练日志。先去“计划”页点“记录到本周对应日期”，再回来这里补体重、睡眠和备注。</div>
        `;
        return;
      }

      const progressItems = getCalendarPlanProgressItems(log);
      const progressSummary = getCalendarProgressSummary(progressItems);
      const aiCaptureRecords = (Array.isArray(log.aiCaptureRecords) ? log.aiCaptureRecords : []);
      const activeAiCaptureRecords = aiCaptureRecords
        .filter((record) => !record.revoked)
        .filter((record) => record.structuredWrite?.status !== "plan_progress");
      const revokedAiCaptureRecords = aiCaptureRecords.filter((record) => record.revoked);
      const protocolCaptureRecords = buildRecordProtocolCalendarRecords(log);
      const activeCaptureRecordItemsHtml = [
        ...activeAiCaptureRecords.map((record) => `
          <li>
            ${escapeHtml(summarizeTrainingCaptureRecord(record))}
            <div class="help">自动捕捉${record.capturedRoleName ? ` · 来源角色：${escapeHtml(record.capturedRoleName)}` : ""}${record.userModified ? " · 用户已修改" : ""}</div>
          </li>
        `),
        ...protocolCaptureRecords.map((record) => `
          <li>
            ${escapeHtml(record.summary)}
            <div class="help">AI 协议记录</div>
          </li>
        `)
      ].join("") || "<li>暂无自动捕捉记录</li>";
      const aiDailySummary = log.aiDailySummary || generateAiDailySummaryForLog(log);

      box.innerHTML = `
        <div style="font-weight:800;font-size:18px;">${escapeHtml(selectedCalendarDate)} · ${escapeHtml(log.planDay || "")}</div>
        <div class="help" style="margin-top:6px;">训练重点：${escapeHtml(log.focus || "-")}</div>
        ${log.isTemporaryPlan ? `<div class="softbox" style="margin-top:10px;">这一天记录的是单日调整计划。${escapeHtml(log.aiAdjustMessage || "")}</div>` : ""}
        <div class="mini-grid" style="margin-top:12px;">
          <div class="mini">完成项：${escapeHtml(String(progressSummary.completedItems))}/${escapeHtml(String(progressSummary.totalItems || log.totalItems || 0))}</div>
          <div class="mini">完成量：${escapeHtml(progressSummary.amountText || "-")}</div>
          <div class="mini">云端：${escapeHtml(getDailyLogCloudStatus(log))}</div>
        </div>

        <div class="label">当天计划进度</div>
        <ul class="calendar-items calendar-progress-list">${renderCalendarPlanProgressList(log)}</ul>

        <div class="label">自动捕捉记录</div>
        <ul class="calendar-items">
          ${activeCaptureRecordItemsHtml}
        </ul>
        ${revokedAiCaptureRecords.length ? `<div class="help">已撤回 ${revokedAiCaptureRecords.length} 条自动捕捉记录，不进入 AI 总结。</div>` : ""}

        <div class="label">AI 日总结</div>
        <div class="softbox">${escapeHtml(aiDailySummary.text || "AI 日总结：暂无有效自动捕捉记录。")}</div>

        <div class="grid2" style="margin-top:12px;">
          <div>
            <label class="label">体重（kg）</label>
            <input id="calendarWeightInput" value="${escapeHtml(log.weight || "")}" placeholder="例如：53.8" />
          </div>
          <div>
            <label class="label">睡眠</label>
            <input id="calendarSleepInput" value="${escapeHtml(log.sleep || "")}" placeholder="例如：7小时20分" />
          </div>
        </div>

        <label class="label">备注</label>
        <textarea id="calendarNoteInput" placeholder="记录这一天的状态、动作感受、饮食等">${escapeHtml(log.note || "")}</textarea>

        <div class="calendar-detail-actions">
          <button class="btn" id="saveCalendarDetailBtn">保存当天日志</button>
          <button class="btn-danger" id="deleteCalendarDetailBtn">删除当天日志</button>
        </div>
      `;

      $("saveCalendarDetailBtn").onclick = () => {
        const nextLogs = getDailyLogs();
        const current = nextLogs[selectedCalendarDate];
        if(!current) return;
        current.weight = $("calendarWeightInput").value.trim();
        current.sleep = $("calendarSleepInput").value.trim();
        current.note = $("calendarNoteInput").value.trim();
        current.updatedAtIso = new Date().toISOString();
        current.updatedAt = new Date().toLocaleString("zh-CN");
        nextLogs[selectedCalendarDate] = current;
        setDailyLogs(nextLogs, { syncToCloud: true });
        refreshAiWeeklySummaryDraftForDate(selectedCalendarDate);
      };

      $("deleteCalendarDetailBtn").onclick = () => {
        const ok = confirm("确定删除这一天的训练日志吗？");
        if(!ok) return;
        const deletedDate = selectedCalendarDate;
        const nextLogs = getDailyLogs();
        delete nextLogs[deletedDate];
        setDailyLogs(nextLogs, { syncToCloud: true });
        refreshAiWeeklySummaryDraftForDate(deletedDate);
      };
    }

    function recordPlanDayToToday(dayIndex, options = {}){
      const days = getPlanDays();
      const day = days[dayIndex];
      if(!day) return;
      const dateKey = getDateForPlanDayInCurrentWeek(day.day, dayIndex);
      const applied = trainingPlan.applyAction(getTrainingPlanStateFromStorage(), {
        type:"recordDaySnapshot",
        dayIndex,
        date:dateKey,
        now:new Date().toISOString()
      });
      if(applied.result.status !== "recorded_day_snapshot") return;
      const logs = applied.state.dailyLogs || {};
      const shell = buildDailyLogShell(dateKey, logs[dateKey] || {});
      shell.completedItems = logs[dateKey].completedItems || [];
      shell.completedCount = logs[dateKey].completedCount || 0;
      shell.totalItems = logs[dateKey].totalItems || (day.items || []).length;
      shell.aiDailySummary = generateAiDailySummaryForLog(shell);
      logs[dateKey] = shell;

      selectedCalendarDate = dateKey;
      setDailyLogs(logs, { syncToCloud: true });
      refreshAiWeeklySummaryDraftForDate(dateKey);
      if(!options.silent){
        switchTab("history");
        window.scrollTo({ top: 0, behavior: "smooth" });
        alert(`已保存到本周对应日期：${dateKey}`);
      }
      return dateKey;
    }

    function getHistory(){
      try{
        return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      }catch(e){
        return [];
      }
    }

    function setHistory(list){
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
      renderHistory();
      queueAutoSync("历史记录更新");
    }

    function saveWeek(){
      const data = getForm();
      const days = getPlanDays();
      const checks = getPlanChecks();
      const weights = [
        data.weight1,data.weight2,data.weight3,data.weight4,data.weight5,data.weight6,data.weight7
      ];
      const avgWeight = calcAverage(weights);
      const completedCount = countCheckedItems(checks, days);
      const totalPlanItems = countTotalPlanItems(days);
      const completionPercent = calcPlanPercent(checks, days);
      const planSummary = buildPlanSummary(checks, days);
      const aiWeeklySummaryDraft = generateAiWeeklySummaryDraft();

      const entry = {
        id: Date.now(),
        createdAt: new Date().toLocaleString("zh-CN"),
        ...data,
        avgWeight,
        completedCount,
        totalPlanItems,
        completionPercent,
        planSummary,
        aiWeeklySummaryDraft,
        planChecksSnapshot: checks,
        tempDailyPlanOverridesSnapshot: getTempDailyPlanOverrides()
      };

      const list = getHistory();
      list.unshift(entry);
      setHistory(list);
      $("summaryPreview").textContent = [
        `每周反馈：${entry.weekLabel || "未填写周次"}`,
        `7天空腹体重：${weights.map((v) => v || "-").join(" / ")}`,
        `周平均体重：${avgWeight || "-"} kg`,
        `平均睡眠：${entry.avgSleep || "-"}`,
        `最晚入睡时间：${entry.latestSleep || "-"}`,
        `本周训练完成：${entry.trainingDays || "-"} 天`,
        `俯卧撑最高一组：${entry.pushupBest || "-"}`,
        `引体向上最高一组：${entry.pullupBest || "-"}`,
        `本周引体总量：${entry.pullupTotal || "-"}`,
        `饮食情况：${entry.diet || "-"}`,
        `本周状态：${entry.status || "-"}`,
        `备注：${entry.notes || "-"}`,
        `AI 周总结草稿：${entry.aiWeeklySummaryDraft?.text || "-"}`,
        "",
        entry.planSummary
      ].join("\n");
      alert("已保存本周记录，并附带训练打卡摘要");
      if(getAiSettings().enabled && getAiSettings().autoWeeklyAnalysis){
        generateAiWeeklyAnalysis().catch((err) => console.error("AI 周反馈失败", err));
      }
      syncToCloud(false).catch(() => {});
    }

    function clearForm(){
      setForm(defaultForm);
    }

    function hasUnsavedCurrentForm(){
      const data = getForm();
      return formKeys.some((key) => String(data[key] || "").trim());
    }

    function backupCurrentDraft(reason = "before_load_history_record"){
      const backup = {
        form: getForm(),
        planChecks: getPlanChecks(),
        tempDailyPlanOverrides: getTempDailyPlanOverrides(),
        dailyLogs: getDailyLogs(),
        createdAt: new Date().toISOString(),
        reason
      };
      localStorage.setItem(FORM_DRAFT_BACKUP_KEY, JSON.stringify(backup));
      updateRestoreDraftButton();
      return backup;
    }

    function updateRestoreDraftButton(){
      const btn = $("restoreDraftBackupBtn");
      if(btn) btn.style.display = localStorage.getItem(FORM_DRAFT_BACKUP_KEY) ? "block" : "none";
    }

    function restoreDraftBackup(){
      const backup = safeJsonParse(localStorage.getItem(FORM_DRAFT_BACKUP_KEY) || "null", null);
      if(!backup){
        alert("没有可恢复的草稿备份");
        updateRestoreDraftButton();
        return;
      }
      const ok = confirm("确定恢复上次被覆盖前的草稿吗？当前填写内容会被替换。");
      if(!ok) return;
      setForm(backup.form || {});
      domainPersistence.setJson(PLAN_CHECKS_KEY, backup.planChecks || {});
      setTempDailyPlanOverrides(backup.tempDailyPlanOverrides || {}, { sync:false });
      domainPersistence.setJson(DAILY_LOGS_KEY, backup.dailyLogs || {});
      renderPlan();
      renderHistory();
      updateSummary();
      queueAutoSync("恢复草稿备份");
      alert("已恢复草稿备份");
    }

    function entryToSummaryText(entry){
      return [
        `每周反馈：${entry.weekLabel || "未填写周次"}`,
        `7天空腹体重：${[entry.weight1,entry.weight2,entry.weight3,entry.weight4,entry.weight5,entry.weight6,entry.weight7].map((v) => v || "-").join(" / ")}`,
        `周平均体重：${entry.avgWeight || "-"} kg`,
        `平均睡眠：${entry.avgSleep || "-"}`,
        `最晚入睡时间：${entry.latestSleep || "-"}`,
        `本周训练完成：${entry.trainingDays || "-"} 天`,
        `俯卧撑最高一组：${entry.pushupBest || "-"}`,
        `引体向上最高一组：${entry.pullupBest || "-"}`,
        `本周引体总量：${entry.pullupTotal || "-"}`,
        `饮食情况：${entry.diet || "-"}`,
        `本周状态：${entry.status || "-"}`,
        `备注：${entry.notes || "-"}`,
        `AI 周总结草稿：${entry.aiWeeklySummaryDraft?.text || "-"}`,
        "",
        entry.planSummary || "本周计划打卡：暂无打卡记录"
      ].join("\n");
    }

    function openHistoryRecordModal(entry){
      if(!entry) return;
      activeHistoryRecordId = entry.id;
      const modal = $("historyRecordModal");
      const content = $("historyRecordModalContent");
      if(content){
        content.innerHTML = `
          <div style="font-size:22px;font-weight:800;margin-bottom:10px;">${escapeHtml(entry.weekLabel || "未命名周次")}</div>
          <div class="help">保存于 ${escapeHtml(entry.createdAt || "")}</div>
          <div class="softbox"><pre>${escapeHtml(entryToSummaryText(entry))}</pre></div>
        `;
      }
      if(modal) modal.style.display = "flex";
    }

    function closeHistoryRecordModal(){
      const modal = $("historyRecordModal");
      if(modal) modal.style.display = "none";
    }

    function getActiveHistoryEntry(){
      return getHistory().find((x) => Number(x.id) === Number(activeHistoryRecordId));
    }

    function loadHistoryEntryToCurrentForm(){
      const entry = getActiveHistoryEntry();
      if(!entry) return;
      if(hasUnsavedCurrentForm()){
        const ok = confirm("当前正在填写的本周记录会被覆盖。建议先保存或导出。确定继续吗？");
        if(!ok) return;
      }
      backupCurrentDraft("before_load_history_record");
      setForm(entry);
      if(entry.planChecksSnapshot){
        setPlanChecks(entry.planChecksSnapshot);
      }
      if(entry.tempDailyPlanOverridesSnapshot){
        setTempDailyPlanOverrides(entry.tempDailyPlanOverridesSnapshot, { sync:false });
      }else{
        clearTempDailyPlanOverrides();
      }
      renderPlan();
      updateSummary();
      closeHistoryRecordModal();
      switchTab("record");
      window.scrollTo({ top:0, behavior:"smooth" });
    }

    function deleteActiveHistoryEntry(){
      const entry = getActiveHistoryEntry();
      if(!entry) return;
      const ok = confirm("确定删除这条历史周记录吗？不会影响当前正在填写的记录。");
      if(!ok) return;
      setHistory(getHistory().filter((x) => Number(x.id) !== Number(entry.id)));
      closeHistoryRecordModal();
    }

    function renderHistory(){
      renderCalendar();
      renderCalendarDetail();
      window.TrainingEnhancements?.refreshHistory();

      const list = getHistory();
      const box = $("historyList");

      if(!list.length){
        box.className = "muted";
        box.textContent = "还没有保存记录。先去“记录”页填完并保存。";
        return;
      }

      box.className = "";
      box.innerHTML = "";

      list.forEach((entry) => {
        const completedCount = entry.completedCount ?? 0;
        const totalPlanItems = entry.totalPlanItems ?? 0;
        const completionPercent = entry.completionPercent || "0.0%";

        const div = document.createElement("div");
        div.className = "history-card";
        div.innerHTML = `
          <div class="history-top">
            <div>
              <div style="font-weight:700">${escapeHtml(entry.weekLabel || "未命名周次")}</div>
              <div class="history-meta">保存于 ${escapeHtml(entry.createdAt || "")}</div>
            </div>
            <div class="badge">${escapeHtml(entry.avgWeight || "-")} kg</div>
          </div>
          <div class="mini-grid">
            <div class="mini">睡眠：${escapeHtml(entry.avgSleep || "-")}</div>
            <div class="mini">训练：${escapeHtml(entry.trainingDays || "-")} 天</div>
            <div class="mini">总打卡：${completedCount}/${totalPlanItems}</div>
            <div class="mini">完成率：${escapeHtml(completionPercent)}</div>
          </div>
          <div class="btns">
            <button class="btn-outline" data-load="${entry.id}">查看详情</button>
            <button class="btn-danger" data-del="${entry.id}">删除</button>
          </div>
        `;
        box.appendChild(div);
      });

      box.querySelectorAll("[data-load]").forEach((btn) => {
        btn.onclick = () => {
          const id = Number(btn.getAttribute("data-load"));
          const entry = list.find((x) => x.id === id);
          openHistoryRecordModal(entry);
        };
      });

      box.querySelectorAll("[data-del]").forEach((btn) => {
        btn.onclick = () => {
          const id = Number(btn.getAttribute("data-del"));
          setHistory(list.filter((x) => x.id !== id));
        };
      });
    }



    const dayDockDrag = {
      active:false,
      moved:false,
      startX:0,
      startLeft:0,
      startScrollLeft:0,
      lastClientX:0,
      lastLeft:0,
      minLeft:0,
      maxLeft:0,
      targetIndex:-1,
      extraScale:0.18,
      autoScrollRaf:0
    };

    const dayDockHold = {
      active:false,
      activated:false,
      targetButton:null,
      targetIndex:-1,
      startX:0,
      startY:0,
      timer:0
    };

    let suppressDayClickUntil = 0;
    let suppressDayClickIndex = -1;
    let iosFirstDayDockResetTimer = 0;

    const tabDrag = {
      active:false,
      moved:false,
      startX:0,
      startLeft:0,
      minLeft:0,
      maxLeft:0,
      extraScale:0.18
    };

    const tabHold = {
      active:false,
      activated:false,
      targetButton:null,
      targetName:"",
      startX:0,
      startY:0,
      timer:0
    };

    let suppressTabClickUntil = 0;
    let suppressTabClickName = "";

    const liquidDock = createLiquidDock();

    function getCenteredTabIndicatorBox(input = {}){
      return getCenteredDayIndicatorBox({
        center:input.center,
        desiredWidth:input.desiredWidth,
        minWidth:input.minWidth,
        visibleLeft:input.visibleLeft,
        visibleRight:input.visibleRight
      });
    }

    function getTabMetrics(extraScale = 0){
      const tabsEl = document.querySelector(".tabs");
      const indicator = tabsEl ? tabsEl.querySelector(".tab-indicator") : null;
      const buttons = tabsEl ? Array.from(tabsEl.querySelectorAll(".tab")) : [];
      const activeTab = tabsEl ? tabsEl.querySelector(".tab.active") : null;
      if(!tabsEl || !indicator || !buttons.length || !activeTab) return null;

      const tabsRect = tabsEl.getBoundingClientRect();
      const containerWidth = tabsEl.clientWidth;
      const styles = getComputedStyle(tabsEl);
      const scale = (parseFloat(styles.getPropertyValue("--indicator-scale")) || 1.44) + extraScale;
      const edgeGap = parseFloat(styles.getPropertyValue("--indicator-edge-gap")) || 0;
      const activeIndex = Math.max(0, buttons.indexOf(activeTab));
      const buttonBoxes = buttons.map((btn) => ({
        left:btn.offsetLeft,
        width:btn.offsetWidth,
        center:btn.offsetLeft + btn.offsetWidth / 2
      }));
      const desiredIndicatorWidth = (buttonBoxes[activeIndex]?.width || activeTab.offsetWidth) * scale;
      const metrics = liquidDock.computeIndicatorMetrics(buttonBoxes, activeIndex, {
        containerWidth,
        contentWidth:containerWidth,
        scale,
        edgeGap,
        visibleLeft:edgeGap,
        visibleRight:containerWidth - edgeGap,
        fixedIndicatorWidth:true,
        indicatorBoxForItem:(box) => getCenteredTabIndicatorBox({
          center:box.center,
          desiredWidth:desiredIndicatorWidth,
          minWidth:Math.min(desiredIndicatorWidth, Math.max(1, box.width)),
          visibleLeft:edgeGap,
          visibleRight:containerWidth - edgeGap
        })
      });

      return {
        tabsEl,
        indicator,
        buttons,
        tabsRect,
        containerWidth,
        width:metrics.width,
        edgeGap:metrics.edgeGap,
        maxLeft:metrics.maxLeft,
        activeLeft:metrics.activeLeft,
        snapLefts:metrics.snapLefts,
        snapWidths:metrics.snapWidths,
        snapCenters:metrics.snapCenters,
        __liquidDockModule:metrics.__liquidDockModule
      };
    }

    function clearTabPreviewState(){
      const tabsEl = document.querySelector(".tabs");
      const indicator = tabsEl ? tabsEl.querySelector(".tab-indicator") : null;
      if(!tabsEl || !indicator) return;
      tabsEl.classList.remove("dragging");
      tabsEl.classList.remove("pressing");
      indicator.classList.remove("dragging");
      clearDragActiveTab();
    }

    function getButtonSnapState(button, extraScale = 0){
      const metrics = getTabMetrics(extraScale);
      if(!metrics || !button) return null;
      const index = metrics.buttons.indexOf(button);
      if(index < 0) return null;
      return {
        metrics,
        button,
        index,
        left: metrics.snapLefts[index]
      };
    }


    function clearTabHoldTimer(){
      clearTimeout(tabHold.timer);
      tabHold.timer = 0;
    }

    function resetTabHold(){
      clearTabHoldTimer();
      tabHold.active = false;
      tabHold.activated = false;
      tabHold.targetButton = null;
      tabHold.targetName = "";
      tabHold.startX = 0;
      tabHold.startY = 0;
    }

    function cancelTabHold(restoreIndicator = true){
      const wasActivated = tabHold.activated;
      resetTabHold();
      if(!tabDrag.active){
        setTabsPressed(false);
      }
      if(restoreIndicator && wasActivated && !tabDrag.active){
        clearTabPreviewState();
        updateTabIndicator();
      }
    }

    function activateTabHold(){
      if(!tabHold.active || tabHold.activated || !tabHold.targetButton) return;
      tabHold.activated = true;
      previewIndicatorAtButton(tabHold.targetButton);
      triggerBestEffortHaptic(8);
    }

    function setIndicatorLeft(left){
      const metrics = getTabMetrics(tabDrag.active ? tabDrag.extraScale : 0);
      if(!metrics) return;
      const clamped = Math.max(metrics.edgeGap, Math.min(left, metrics.maxLeft));
      metrics.indicator.style.transform = `translateX(${clamped}px)`;
    }

    function clearDragActiveTab(){
      document.querySelectorAll(".tab.drag-active").forEach((btn) => {
        btn.classList.remove("drag-active");
      });
    }

    function updateDraggedTabHighlight(indicatorLeft){
      const metrics = getTabMetrics(tabDrag.extraScale);
      if(!metrics) return;

      const pillStart = indicatorLeft;
      const pillEnd = indicatorLeft + metrics.width;
      let bestButton = metrics.buttons[0] || null;
      let bestOverlap = -1;

      metrics.buttons.forEach((btn) => {
        const btnStart = btn.offsetLeft;
        const btnEnd = btnStart + btn.offsetWidth;
        const overlap = Math.max(0, Math.min(pillEnd, btnEnd) - Math.max(pillStart, btnStart));
        if(overlap > bestOverlap){
          bestOverlap = overlap;
          bestButton = btn;
        }
      });

      clearDragActiveTab();
      if(bestButton){
        bestButton.classList.add("drag-active");
      }
    }

    function snapToNearestTab(){
      const metrics = getTabMetrics(tabDrag.extraScale);
      if(!metrics) return;
      const currentLeft = liquidDock.readTranslateX(metrics.indicator);
      const target = liquidDock.computeSnapTarget(metrics, { left:currentLeft }, { mode:"left" });
      if(!target) return;
      switchTab(metrics.buttons[target.index].dataset.tab);
    }

    function triggerBestEffortHaptic(duration = 8){
      try{
        if(typeof navigator !== "undefined" && typeof navigator.vibrate === "function"){
          navigator.vibrate(duration);
        }
      }catch(err){}
    }


    function getDragExtraScale(){
      const tabsEl = document.querySelector(".tabs");
      if(!tabsEl) return tabDrag.extraScale;
      return parseFloat(getComputedStyle(tabsEl).getPropertyValue("--drag-extra-scale")) || tabDrag.extraScale;
    }

    function getDragClientX(event){
      if(event.touches && event.touches[0]) return event.touches[0].clientX;
      if(event.changedTouches && event.changedTouches[0]) return event.changedTouches[0].clientX;
      return event.clientX || 0;
    }

    function getDragClientY(event){
      if(event.touches && event.touches[0]) return event.touches[0].clientY;
      if(event.changedTouches && event.changedTouches[0]) return event.changedTouches[0].clientY;
      return event.clientY || 0;
    }

    function isEditableTarget(target){
      const el = target instanceof Element ? target : null;
      return !!(el && el.closest("input, textarea, select, [contenteditable='true']"));
    }

    function isButtonLikeTarget(target){
      const el = target instanceof Element ? target : null;
      return !!(el && el.closest("button, [role='button'], .btn, .btn-outline, .btn-danger, .mini-btn, .check-btn, .tab, .day-tab, .timer-adjust-btn"));
    }

    function bindIosInteractionGuards(){
      const root = document.documentElement;
      if(root.dataset.iosInteractionGuardsBound === "1") return;
      root.dataset.iosInteractionGuardsBound = "1";

      let lastTapAt = 0;
      let lastTapX = 0;
      let lastTapY = 0;

      document.addEventListener("touchend", (event) => {
        const touch = event.changedTouches && event.changedTouches[0];
        if(!touch || isEditableTarget(event.target)) return;
        const now = Date.now();
        const dx = touch.clientX - lastTapX;
        const dy = touch.clientY - lastTapY;
        const isDoubleTap = now - lastTapAt < 340 && Math.hypot(dx, dy) < 26;
        if(isDoubleTap && event.cancelable){
          event.preventDefault();
        }
        lastTapAt = now;
        lastTapX = touch.clientX;
        lastTapY = touch.clientY;
      }, { passive:false, capture:true });

      document.addEventListener("dblclick", (event) => {
        if(!isEditableTarget(event.target)){
          event.preventDefault();
        }
      }, true);

      ["contextmenu", "selectstart", "dragstart"].forEach((type) => {
        document.addEventListener(type, (event) => {
          if(isButtonLikeTarget(event.target)){
            event.preventDefault();
          }
        }, true);
      });
    }





    function setTabsPressed(pressed){
      const tabsEl = document.querySelector(".tabs");
      if(!tabsEl) return;
      tabsEl.classList.toggle("pressing", !!pressed);
    }

    function pulseTabsDock(){
      const tabsEl = document.querySelector(".tabs");
      if(!tabsEl) return;
      tabsEl.classList.remove("bump");
      void tabsEl.offsetWidth;
      tabsEl.classList.add("bump");
      tabsEl.classList.remove("pressing");
      clearTimeout(tabDockPulseTimer);
      tabDockPulseTimer = setTimeout(() => {
        tabsEl.classList.remove("bump");
      }, 170);
    }




    window.addEventListener("resize", () => {
      scheduleDayDockPostLayoutRepair({ immediate:true });
      updateTabIndicator();
    });

    function switchTab(name, shouldPulse = true){
      clearTabPreviewState();
      if(shouldPulse) pulseTabsDock();
      document.querySelectorAll(".tab").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.tab === name);
      });

      document.querySelectorAll(".section").forEach((sec) => {
        sec.classList.toggle("active", sec.id === name);
      });

      if(name === "history") renderHistory();
      if(name === "record") window.TrainingEnhancements?.refreshSession();
      updateTabIndicator();
    }

    function copyText(text, successMessage = "已复制"){
      if(!navigator.clipboard){
        alert("当前环境不支持一键复制，请手动复制");
        return Promise.resolve(false);
      }
      return navigator.clipboard.writeText(String(text || "")).then(() => {
        alert(successMessage);
        return true;
      }).catch(() => {
        alert("复制失败，请手动长按复制");
        return false;
      });
    }

    function copySummary(){
      const text = JSON.stringify(buildCoachJsonPayload(), null, 2);
      copyText(text, "已复制 JSON 格式训练反馈。");
    }

    function exportData(){
      updateSummary();
      appState.load();
      const payload = appState.exportSnapshot();
      payload.aiSettings = getAiSettingsForBackup();
      const ok = confirm("导出的备份可能包含 AI API Key，请不要发送给他人。继续导出吗？");
      if(!ok) return;
      const date = new Date().toISOString().slice(0, 10);
      downloadJson(`增肌记录备份_${date}.json`, payload);
    }

    function importData(file){
      const reader = new FileReader();
      reader.onload = (e) => {
        try{
          const payload = JSON.parse(e.target.result);
          suppressAutoSync = true;
          try{
            const state = appState.importSnapshot(payload, { source:"导入本地备份" });
            applyAppStateToUi(state, { reason:"导入本地备份" });
            markLocalStateChanged("导入本地备份", state.updatedAt || new Date().toISOString());
          }finally{
            suppressAutoSync = false;
          }
          alert(payload.aiSettings ? "导入成功。AI 设置已导入，如包含 API Key，请确认这是你自己的备份文件。" : "导入成功");
          syncToCloud(false).catch(() => {});
        }catch(err){
          console.error("导入失败", err);
          alert("导入失败：" + (err.message || "文件格式不对"));
        }
      };
      reader.readAsText(file);
    }

    function resetAll(){
      const ok = confirm("确定清空全部本地记录吗？这个操作不可恢复。");
      if(!ok) return;

      suppressAutoSync = true;
      try{
        const state = appState.clearLocalData({ reason:"清空本地记录" });
        applyAppStateToUi(state, { reason:"清空本地记录" });
      }finally{
        suppressAutoSync = false;
      }

      queueAutoSync("清空本地记录");
      alert("已清空全部本地记录");
    }

    function renderCounter(){
      $("counterValue").textContent = String(counterValue);
      localStorage.setItem(COUNTER_KEY, String(counterValue));
    }

    function counterAdd(){
      counterValue += 1;
      renderCounter();
    }

    function counterReset(){
      counterValue = 0;
      renderCounter();
    }

    function pad2(n){
      return String(n).padStart(2, "0");
    }

    function formatMs(ms){
      const totalSec = Math.max(0, Math.ceil(ms / 1000));
      const mm = Math.floor(totalSec / 60);
      const ss = totalSec % 60;
      return `${pad2(mm)}:${pad2(ss)}`;
    }

    function persistTimer(){
      localStorage.setItem(TIMER_REMAINING_KEY, String(timerRemainingMs));
      localStorage.setItem(TIMER_INITIAL_KEY, String(timerInitialMs));
      localStorage.setItem(TIMER_END_AT_KEY, String(timerEndAt));
      localStorage.setItem(TIMER_RUNNING_KEY, timerRunning ? "1" : "0");
      localStorage.setItem(TIMER_ALARM_PENDING_KEY, timerAlarmPending ? "1" : "0");
    }

    function syncTimerInputsFromInitial(){
      const totalSec = Math.max(0, Math.round(timerInitialMs / 1000));
      $("timerMinutes").value = Math.floor(totalSec / 60);
      $("timerSeconds").value = totalSec % 60;
    }

    function renderTimer(){
      $("timerDisplay").textContent = formatMs(timerRemainingMs);
      persistTimer();
    }

    function stopTimerInterval(){
      if(timerInterval){
        clearInterval(timerInterval);
        timerInterval = null;
      }
    }

    function ensureTimerAudioContext(){
      if(!AudioContextClass) return null;
      try{
        if(!timerAudioCtx || timerAudioCtx.state === "closed"){
          timerAudioCtx = new AudioContextClass();
        }
      }catch(e){
        return null;
      }
      return timerAudioCtx;
    }

    function createTimerAlarmAudioUrl(){
      if(timerAlarmAudioUrl) return timerAlarmAudioUrl;

      const sampleRate = 11025;
      const durationSec = 1.05;
      const totalSamples = Math.floor(sampleRate * durationSec);
      const pcm = new Int16Array(totalSamples);

      function writeTone(startSec, endSec, freq, amplitude = 0.35){
        const start = Math.max(0, Math.floor(startSec * sampleRate));
        const end = Math.min(totalSamples, Math.floor(endSec * sampleRate));

        for(let i = start; i < end; i += 1){
          const t = i / sampleRate;
          const fadeIn = Math.min(1, (i - start) / (sampleRate * 0.01));
          const fadeOut = Math.min(1, (end - i) / (sampleRate * 0.03));
          const env = Math.max(0.0001, Math.min(fadeIn, fadeOut));
          pcm[i] = Math.round(Math.sin(2 * Math.PI * freq * t) * 32767 * amplitude * env);
        }
      }

      writeTone(0.00, 0.16, 880);
      writeTone(0.30, 0.46, 1046);
      writeTone(0.60, 0.80, 1318);

      const buffer = new ArrayBuffer(44 + pcm.length * 2);
      const view = new DataView(buffer);
      let offset = 0;

      const writeString = (text) => {
        for(let i = 0; i < text.length; i += 1){
          view.setUint8(offset, text.charCodeAt(i));
          offset += 1;
        }
      };

      writeString("RIFF");
      view.setUint32(offset, 36 + pcm.length * 2, true); offset += 4;
      writeString("WAVE");
      writeString("fmt ");
      view.setUint32(offset, 16, true); offset += 4;
      view.setUint16(offset, 1, true); offset += 2;
      view.setUint16(offset, 1, true); offset += 2;
      view.setUint32(offset, sampleRate, true); offset += 4;
      view.setUint32(offset, sampleRate * 2, true); offset += 4;
      view.setUint16(offset, 2, true); offset += 2;
      view.setUint16(offset, 16, true); offset += 2;
      writeString("data");
      view.setUint32(offset, pcm.length * 2, true); offset += 4;

      for(let i = 0; i < pcm.length; i += 1){
        view.setInt16(offset, pcm[i], true);
        offset += 2;
      }

      timerAlarmAudioUrl = URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
      return timerAlarmAudioUrl;
    }

    function getOrCreateTimerAlarmAudio(){
      if(!timerAlarmAudio){
        timerAlarmAudio = new Audio(createTimerAlarmAudioUrl());
        timerAlarmAudio.preload = "auto";
        timerAlarmAudio.loop = true;
        timerAlarmAudio.volume = 1;
        timerAlarmAudio.playsInline = true;
        timerAlarmAudio.muted = true;
        timerAlarmAudio.setAttribute("playsinline", "");
        timerAlarmAudio.setAttribute("webkit-playsinline", "");
      }
      return timerAlarmAudio;
    }

    function stopHtmlAlarm(){
      if(!timerAlarmAudio) return;
      try{
        timerAlarmAudio.pause();
        timerAlarmAudio.currentTime = 0;
        timerAlarmAudio.muted = true;
      }catch(e){}
    }

    function resumeTimerAudioContext(){
      const ctx = ensureTimerAudioContext();
      if(!ctx) return Promise.resolve(false);

      const task = typeof ctx.resume === "function"
        ? ctx.resume()
        : Promise.resolve();

      return Promise.resolve(task)
        .then(() => ctx.state === "running")
        .catch(() => false);
    }

    function primeTimerAlarmAudio(){
      const audio = getOrCreateTimerAlarmAudio();
      audio.load();

      const lastMuted = audio.muted;
      audio.muted = true;

      return Promise.resolve(audio.play()).then(() => {
        audio.pause();
        try{ audio.currentTime = 0; }catch(e){}
        audio.muted = lastMuted;
        return true;
      }).catch(() => {
        audio.muted = lastMuted;
        return false;
      });
    }

    function unlockTimerAudio(){
      return Promise.all([
        resumeTimerAudioContext(),
        primeTimerAlarmAudio()
      ]).then((results) => {
        const ok = results.some(Boolean);
        if(ok){
          timerAudioUnlocked = true;
        }
        return ok;
      }).catch(() => false);
    }

    function bindTimerAudioWarmup(){
      const targets = [
        $("timerStartBtn"),
        $("timerPauseBtn"),
        $("timerResetBtn"),
        $("timerMinutes"),
        $("timerSeconds"),
        $("timerMinus10Btn"),
        $("timerPlus10Btn"),
        ...Array.from(document.querySelectorAll("[data-timer-preset]"))
      ].filter(Boolean);

      const warmup = () => {
        if(timerAudioUnlocked) return;
        unlockTimerAudio();
      };

      targets.forEach((node) => {
        node.addEventListener("pointerdown", warmup, { passive: true });
        node.addEventListener("touchstart", warmup, { passive: true });
        node.addEventListener("click", warmup, { passive: true });
      });
    }

    function playTimerBeepSequence(){
      const ctx = ensureTimerAudioContext();
      if(!ctx || ctx.state !== "running") return;

      const startAt = ctx.currentTime + 0.02;

      [
        { at: 0.00, freq: 880 },
        { at: 0.22, freq: 1174 },
        { at: 0.44, freq: 1318 }
      ].forEach(({ at, freq }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const t = startAt + at;

        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.2);
      });
    }

    function stopFallbackBeepLoop(){
      if(timerFallbackBeepLoop){
        clearInterval(timerFallbackBeepLoop);
        timerFallbackBeepLoop = null;
      }
    }

    function startFallbackBeepLoop(sessionId = timerAlarmSession){
      if(timerFallbackBeepLoop) return;

      const playOnce = () => {
        if(sessionId !== timerAlarmSession) return;
        if(!(timerAlarmActive || timerAlarmPending)) return;
        playTimerBeepSequence();
      };

      playOnce();
      timerFallbackBeepLoop = setInterval(playOnce, 1200);
    }

    function ensureAlarmPlayback(sessionId = timerAlarmSession){
      if(sessionId !== timerAlarmSession) return Promise.resolve(false);
      if(!(timerAlarmActive || timerAlarmPending)) return Promise.resolve(false);

      const audio = getOrCreateTimerAlarmAudio();

      const htmlAudioTask = audio.paused
        ? (() => {
            audio.muted = false;
            try{ audio.currentTime = 0; }catch(e){}

            return Promise.resolve(audio.play()).then(() => {
              if(sessionId !== timerAlarmSession || !(timerAlarmActive || timerAlarmPending)){
                try{
                  audio.pause();
                  audio.currentTime = 0;
                  audio.muted = true;
                }catch(e){}
                return false;
              }
              return true;
            }).catch(() => false);
          })()
        : Promise.resolve(
            sessionId === timerAlarmSession && (timerAlarmActive || timerAlarmPending)
          );

      const audioContextTask = resumeTimerAudioContext()
        .then((ok) => {
          if(!ok) return false;
          return sessionId === timerAlarmSession && (timerAlarmActive || timerAlarmPending);
        })
        .catch(() => false);

      if(navigator.vibrate && sessionId === timerAlarmSession && (timerAlarmActive || timerAlarmPending)){
        navigator.vibrate([180, 100, 180]);
      }

      return Promise.all([htmlAudioTask, audioContextTask]).then(([htmlOk, ctxOk]) => {
        if(sessionId !== timerAlarmSession || !(timerAlarmActive || timerAlarmPending)){
          stopFallbackBeepLoop();
          stopHtmlAlarm();
          return false;
        }

        if(htmlOk){
          stopFallbackBeepLoop();
        }else if(ctxOk){
          startFallbackBeepLoop(sessionId);
        }

        const ok = htmlOk || ctxOk;
        if(ok){
          timerAlarmPending = false;
          persistTimer();
        }
        return ok;
      }).catch(() => false);
    }

    function showTimerDoneModal(){
      const modal = $("timerDoneModal");
      if(modal){
        modal.style.display = "flex";
      }
    }

    function hideTimerDoneModal(){
      const modal = $("timerDoneModal");
      if(modal){
        modal.style.display = "none";
      }
    }

    function stopAlarmLoop(){
      timerAlarmSession += 1;
      timerAlarmActive = false;
      timerAlarmPending = false;

      if(timerAlarmLoop){
        clearInterval(timerAlarmLoop);
        timerAlarmLoop = null;
      }

      stopFallbackBeepLoop();
      stopHtmlAlarm();

      if(navigator.vibrate){
        navigator.vibrate(0);
      }

      hideTimerDoneModal();
      persistTimer();
    }

    function startAlarmLoop(){
      if(timerAlarmLoop){
        clearInterval(timerAlarmLoop);
        timerAlarmLoop = null;
      }

      stopFallbackBeepLoop();
      stopHtmlAlarm();

      timerAlarmSession += 1;
      const sessionId = timerAlarmSession;

      timerAlarmActive = true;
      timerAlarmPending = true;
      showTimerDoneModal();
      persistTimer();

      const playOnce = () => {
        if(sessionId !== timerAlarmSession) return;
        if(!(timerAlarmActive || timerAlarmPending)) return;
        ensureAlarmPlayback(sessionId);
      };

      playOnce();
      timerAlarmLoop = setInterval(playOnce, 1200);
    }

    function finishTimerAndAlarm(){
      timerRemainingMs = 0;
      timerRunning = false;
      timerEndAt = 0;
      stopTimerInterval();
      renderTimer();
      startAlarmLoop();
    }

    function tickTimer(){
      if(!timerRunning) return;

      timerRemainingMs = Math.max(0, timerEndAt - Date.now());
      renderTimer();

      if(timerRemainingMs <= 0){
        finishTimerAndAlarm();
      }
    }

    function readTimerInputs(){
      const mins = Math.max(0, parseInt($("timerMinutes").value || "0", 10));
      const secs = Math.max(0, parseInt($("timerSeconds").value || "0", 10));
      return (mins * 60 + secs) * 1000;
    }

    function applyTimerPreset(totalSeconds){
      stopAlarmLoop();
      stopTimerInterval();

      timerRunning = false;
      timerEndAt = 0;
      timerAlarmPending = false;

      const safeSeconds = Math.max(0, parseInt(totalSeconds || "0", 10));
      const mins = Math.floor(safeSeconds / 60);
      const secs = safeSeconds % 60;

      $("timerMinutes").value = mins;
      $("timerSeconds").value = secs;

      timerInitialMs = safeSeconds * 1000;
      if(timerInitialMs <= 0) timerInitialMs = 60000;

      timerRemainingMs = timerInitialMs;
      renderTimer();
    }

    function handleTimerWakeCheck(){
      if(timerRunning && timerEndAt > 0){
        timerRemainingMs = Math.max(0, timerEndAt - Date.now());

        if(timerRemainingMs <= 0){
          finishTimerAndAlarm();
          return;
        }

        renderTimer();

        if(!timerInterval){
          timerInterval = setInterval(tickTimer, 250);
        }
        return;
      }

      if(timerAlarmPending && !timerAlarmActive){
        startAlarmLoop();
        return;
      }

      if(timerAlarmActive){
        showTimerDoneModal();
        ensureAlarmPlayback(timerAlarmSession);
      }
    }

    function timerStart(){
      stopAlarmLoop();
      unlockTimerAudio();

      if(!timerRunning){
        if(timerRemainingMs <= 0){
          timerRemainingMs = readTimerInputs();
          timerInitialMs = timerRemainingMs;
        }

        if(timerRemainingMs <= 0){
          timerRemainingMs = 60000;
          timerInitialMs = 60000;
          syncTimerInputsFromInitial();
        }

        timerAlarmPending = false;
        timerEndAt = Date.now() + timerRemainingMs;
        timerRunning = true;

        stopTimerInterval();
        timerInterval = setInterval(tickTimer, 250);
        renderTimer();
      }
    }

    function timerPause(){
      stopAlarmLoop();

      if(timerRunning){
        timerRemainingMs = Math.max(0, timerEndAt - Date.now());
        timerRunning = false;
        timerEndAt = 0;
        stopTimerInterval();
        renderTimer();
      }
    }

    function timerReset(){
      stopAlarmLoop();
      stopTimerInterval();

      timerRunning = false;
      timerEndAt = 0;
      timerAlarmPending = false;

      timerInitialMs = readTimerInputs();
      if(timerInitialMs <= 0) timerInitialMs = 60000;

      timerRemainingMs = timerInitialMs;
      renderTimer();
    }

    function adjustTimerBySeconds(deltaSeconds){
      const deltaMs = Number(deltaSeconds || 0) * 1000;
      const maxMs = (99 * 60 + 59) * 1000;
      stopAlarmLoop();
      if(timerRunning){
        timerRemainingMs = Math.max(0, Math.min(maxMs, timerEndAt - Date.now() + deltaMs));
        if(timerRemainingMs <= 0){
          finishTimerAndAlarm();
          return;
        }
        timerEndAt = Date.now() + timerRemainingMs;
        timerInitialMs = Math.max(timerInitialMs, timerRemainingMs);
      }else{
        timerRemainingMs = Math.max(0, Math.min(maxMs, timerRemainingMs + deltaMs));
        timerInitialMs = timerRemainingMs || 0;
        if(timerInitialMs > 0) syncTimerInputsFromInitial();
      }
      renderTimer();
    }

    function stopTimerHoldAdjust(){
      clearTimeout(timerHoldDelay);
      clearInterval(timerHoldInterval);
      timerHoldDelay = 0;
      timerHoldInterval = 0;
    }

    function bindHoldButton(button, onTick){
      if(!button || button.dataset.holdBound === "1") return;
      button.dataset.holdBound = "1";
      const start = (e) => {
        if(e.cancelable) e.preventDefault();
        stopTimerHoldAdjust();
        onTick();
        timerHoldDelay = setTimeout(() => {
          timerHoldInterval = setInterval(onTick, 120);
        }, 400);
      };
      const stop = () => stopTimerHoldAdjust();
      button.addEventListener("pointerdown", start);
      button.addEventListener("pointerup", stop);
      button.addEventListener("pointerleave", stop);
      button.addEventListener("pointercancel", stop);
      button.addEventListener("touchend", stop, { passive:true });
    }

    function initPortableTools(){
      renderCounter();

      if(timerRunning && timerEndAt > 0){
        timerRemainingMs = Math.max(0, timerEndAt - Date.now());
        if(timerRemainingMs <= 0){
          timerRemainingMs = 0;
          timerRunning = false;
          timerEndAt = 0;
          timerAlarmPending = true;
        }
      }

      if(timerInitialMs <= 0) timerInitialMs = 60000;
      if(timerRemainingMs <= 0 && !timerRunning && !timerAlarmPending){
        timerRemainingMs = timerInitialMs;
      }

      syncTimerInputsFromInitial();
      renderTimer();
      bindTimerAudioWarmup();

      $("counterAddBtn").onclick = counterAdd;
      $("counterResetBtn").onclick = counterReset;

      $("timerStartBtn").onclick = timerStart;
      $("timerPauseBtn").onclick = timerPause;
      $("timerResetBtn").onclick = timerReset;
      bindHoldButton($("timerMinus10Btn"), () => adjustTimerBySeconds(-10));
      bindHoldButton($("timerPlus10Btn"), () => adjustTimerBySeconds(10));

      document.querySelectorAll("[data-timer-preset]").forEach((btn) => {
        btn.onclick = () => {
          applyTimerPreset(Number(btn.getAttribute("data-timer-preset")));
        };
      });

      $("timerMinutes").oninput = () => {
        if(!timerRunning){
          timerInitialMs = readTimerInputs() || 60000;
          timerRemainingMs = timerInitialMs;
          timerAlarmPending = false;
          renderTimer();
        }
      };

      $("timerSeconds").oninput = () => {
        if(!timerRunning){
          timerInitialMs = readTimerInputs() || 60000;
          timerRemainingMs = timerInitialMs;
          timerAlarmPending = false;
          renderTimer();
        }
      };

      if(timerRunning){
        stopTimerInterval();
        timerInterval = setInterval(tickTimer, 250);
      }

      if(timerAlarmPending){
        showTimerDoneModal();
      }

      handleTimerWakeCheck();
    }

    function openAiCoachPanel(showHistory = false, options = {}){
      const modal = $("aiCoachPanelModal");
      const content = $("aiCoachPanelContent");
      if(!modal || !content) return;
      const panelCard = modal.querySelector ? modal.querySelector(".ai-coach-panel-card") : null;
      if(panelCard){
        panelCard.classList.toggle("history-mode", !!showHistory);
        panelCard.classList.toggle("chat-mode", !showHistory);
      }
      const history = getAiFeedbackHistory();
      const activeCharacterCard = getActiveCharacterCard();
      const chatBox = $("aiCoachChatBox");
      const composer = $("aiCoachChatComposer");
      if(showHistory){
        content.innerHTML = `
          <div style="font-size:22px;font-weight:800;margin-bottom:10px;">AI 教练反馈历史</div>
          ${history.length ? history.map((item) => `
            <div class="softbox">
              <b>${escapeHtml(item.title || "AI 教练")}</b>
              <div style="margin-top:6px;">${escapeHtml(item.message || "")}</div>
              <div class="help">${escapeHtml(new Date(item.createdAt || Date.now()).toLocaleString("zh-CN"))}</div>
            </div>
          `).join("") : `<div class="softbox">还没有 AI 反馈。</div>`}
        `;
        if(chatBox) chatBox.style.display = "none";
        if(composer) composer.style.display = "none";
      }else{
        content.innerHTML = `
          <div style="font-size:22px;font-weight:800;margin-bottom:10px;">AI 教练${activeCharacterCard ? ` · ${escapeHtml(activeCharacterCard.name)}` : ""}</div>
        `;
        renderTrainingCaptureCards();
        if(chatBox){
          chatBox.style.display = "flex";
          renderCharacterChat();
        }
        if(composer) composer.style.display = "block";
      }
      const chatBtn = $("aiPanelChatBtn");
      if(chatBtn) chatBtn.className = showHistory ? "btn-outline" : "btn";
      const historyBtn = $("aiPanelHistoryBtn");
      if(historyBtn) historyBtn.className = showHistory ? "btn" : "btn-outline";
      modal.style.display = "flex";
      if(!showHistory){
        scrollCharacterChatToLatest();
      }
      if(options.focusChat){
        setTimeout(() => $("characterChatInput")?.focus(), 60);
      }
    }

    function closeAiCoachPanel(){
      const modal = $("aiCoachPanelModal");
      if(modal) modal.style.display = "none";
    }

    async function testAiConnection(){
      const status = $("aiSettingsStatus");
      if(status) status.textContent = "AI 状态：正在测试连接...";
      saveAiSettings(collectAiSettingsFromUi());
      const res = await callAiCoach("test_connection", { prompt:"请只返回一句中文：AI 教练连接成功。" }, { timeoutMs:15000, force:true });
      if(res.ok){
        const msg = res.data?.message || "AI 教练连接成功。";
        if(status) status.textContent = "AI 状态：连接成功";
        appendAiCoachOutputToCharacterChat({ type:"test_connection", title:"连接测试", message:msg }, { source:"test_connection" });
        showCoachBubble(msg, "high", 3500, { force:true });
      }else{
        if(status) status.textContent = `AI 状态：连接失败 · ${res.error || "请检查配置"}`;
        alert("连接失败，请检查 API Key、Base URL 或代理接口。");
      }
    }

    function bindAiSettingsControls(){
      const toggle = (field) => {
        const settings = collectAiSettingsFromUi();
        settings[field] = !settings[field];
        saveAiSettings(settings);
      };
      if($("aiEnabledBtn")) $("aiEnabledBtn").onclick = () => toggle("enabled");
      if($("aiPetEnabledBtn")) $("aiPetEnabledBtn").onclick = () => toggle("deskPetEnabled");
      if($("aiBubbleEnabledBtn")) $("aiBubbleEnabledBtn").onclick = () => toggle("bubbleEnabled");
      if($("aiQuietModeBtn")) $("aiQuietModeBtn").onclick = () => toggle("quietMode");
      if($("aiAutoTrainingCaptureBtn")) $("aiAutoTrainingCaptureBtn").onclick = () => toggle("autoTrainingCapture");
      if($("aiTrainingIntentTriggerBtn")) $("aiTrainingIntentTriggerBtn").onclick = () => toggle("trainingIntentTrigger");
      if($("aiSettingsCollapseBtn")) $("aiSettingsCollapseBtn").onclick = () => setAiSettingsCollapsed(!isAiSettingsCollapsed());
      if($("aiSyncKeyBtn")) $("aiSyncKeyBtn").onclick = () => toggle("syncApiKeyToCloud");
      if($("aiSaveSettingsBtn")) $("aiSaveSettingsBtn").onclick = () => saveAiSettings(collectAiSettingsFromUi(), { bubble:true });
      if($("aiTestBtn")) $("aiTestBtn").onclick = () => testAiConnection().catch((err) => {
        console.error(err);
        alert("连接失败，请检查 API Key、Base URL 或代理接口。");
      });
      if($("aiClearKeyBtn")) $("aiClearKeyBtn").onclick = () => {
        const settings = collectAiSettingsFromUi();
        settings.apiKey = "";
        saveAiSettings(settings);
        updateAiSettingsUi();
        syncToCloud(false).catch(() => {});
      };
      if($("aiToggleKeyBtn")) $("aiToggleKeyBtn").onclick = () => {
        const input = $("aiApiKey");
        if(!input) return;
        input.type = input.type === "password" ? "text" : "password";
        $("aiToggleKeyBtn").textContent = input.type === "password" ? "显示" : "隐藏";
      };
      ["aiApiMode","aiApiBaseUrl","aiProxyUrl","aiApiKey","aiModel","aiFeedbackLength","aiCoachTone"].forEach((id) => {
        const el = $(id);
        if(el){
          el.addEventListener("change", () => saveAiSettings(collectAiSettingsFromUi()));
          el.addEventListener("input", () => {
            if(id === "aiApiMode") saveAiSettings(collectAiSettingsFromUi());
          });
        }
      });
      const pet = $("aiCoachAvatar");
      if(pet) pet.onclick = () => openAiCoachPanel(false, { focusChat:true });
      const bubble = $("aiCoachBubble");
      if(bubble) bubble.onclick = (event) => {
        event.preventDefault();
        event.stopPropagation();
        openAiCoachPanel(false, { focusChat:true });
      };
      if($("closeAiCoachPanelBtn")) $("closeAiCoachPanelBtn").onclick = closeAiCoachPanel;
      if($("aiPanelChatBtn")) $("aiPanelChatBtn").onclick = () => openAiCoachPanel(false, { focusChat:true });
      if($("aiPanelHistoryBtn")) $("aiPanelHistoryBtn").onclick = () => openAiCoachPanel(true);
      const modal = $("aiCoachPanelModal");
      if(modal) modal.onclick = (e) => { if(e.target === modal) closeAiCoachPanel(); };
    }

    function bindCharacterCardControls(){
      if($("importCharacterCardBtn")){
        $("importCharacterCardBtn").onclick = () => $("characterCardFileInput")?.click();
      }
      if($("characterCardFileInput")){
        $("characterCardFileInput").addEventListener("change", (event) => {
          const file = event.target.files && event.target.files[0];
          if(file) importCharacterCard(file);
          event.target.value = "";
        });
      }
      if($("clearActiveCharacterCardBtn")){
        $("clearActiveCharacterCardBtn").onclick = () => setActiveCharacterCardId("");
      }
      if($("sendCharacterChatBtn")){
        $("sendCharacterChatBtn").onclick = () => sendCharacterChat();
      }
      if($("clearCharacterChatSettingsBtn")){
        $("clearCharacterChatSettingsBtn").onclick = () => {
          if(confirm("清空当前角色聊天记录吗？")){
            setCharacterChatHistory([], { sync:true });
          }
        };
      }
      if($("importRecordProtocolBtn")){
        $("importRecordProtocolBtn").onclick = () => $("recordProtocolFileInput")?.click();
      }
      if($("recordProtocolFileInput")){
        $("recordProtocolFileInput").addEventListener("change", (event) => {
          const file = event.target.files && event.target.files[0];
          if(file) importRecordProtocol(file);
          event.target.value = "";
        });
      }
      if($("recordProtocolEnabledBtn")){
        $("recordProtocolEnabledBtn").onclick = () => setRecordProtocolEnabled(!isRecordProtocolEnabled());
      }
      if($("recordProtocolDebugBtn")){
        $("recordProtocolDebugBtn").onclick = () => setRecordProtocolDebugEnabled(!isRecordProtocolDebugEnabled());
      }
      if($("exportRecordProtocolBtn")){
        $("exportRecordProtocolBtn").onclick = exportActiveRecordProtocol;
      }
      if($("restoreDefaultRecordProtocolBtn")){
        $("restoreDefaultRecordProtocolBtn").onclick = restoreDefaultRecordProtocol;
      }
      if($("characterChatInput")){
        $("characterChatInput").addEventListener("keydown", (event) => {
          if((event.ctrlKey || event.metaKey) && event.key === "Enter"){
            event.preventDefault();
            sendCharacterChat();
          }
        });
      }
    }

    function bindAiFeatureButtons(){
      if($("aiWeeklyBtn")) $("aiWeeklyBtn").onclick = () => generateAiWeeklyAnalysis({ force:true }).catch((err) => alert("AI 反馈生成失败：" + (err.message || "未知错误")));
      if($("aiNextPlanBtn")) $("aiNextPlanBtn").onclick = () => generateAiNextWeekPlan().catch((err) => alert("AI 计划生成失败：" + (err.message || "未知错误")));
      if($("refreshAiWeeklyDraftBtn")) $("refreshAiWeeklyDraftBtn").onclick = () => {
        refreshCurrentAiWeeklySummaryDraft();
        alert("AI 周总结草稿已刷新");
      };
      if($("copyAiWeeklyDraftBtn")) $("copyAiWeeklyDraftBtn").onclick = copyCurrentAiWeeklySummaryDraft;
      if($("regenerateAiPlanBtn")) $("regenerateAiPlanBtn").onclick = () => generateAiNextWeekPlan();
      if($("adoptAiPlanBtn")) $("adoptAiPlanBtn").onclick = adoptAiPlan;
      if($("copyAiPlanBtn")) $("copyAiPlanBtn").onclick = () => copyText(JSON.stringify(latestAiPlanResult || {}, null, 2), "已复制 AI 计划");
      if($("cancelAiPlanBtn")) $("cancelAiPlanBtn").onclick = () => { if($("aiNextPlanCard")) $("aiNextPlanCard").style.display = "none"; };
      if($("copyAiWeeklyBtn")) $("copyAiWeeklyBtn").onclick = () => copyText(JSON.stringify(latestAiWeeklyResult || {}, null, 2), "已复制 AI 反馈");
      if($("saveAiWeeklyBtn")) $("saveAiWeeklyBtn").onclick = () => {
        if(!latestAiWeeklyResult){ alert("还没有 AI 反馈"); return; }
        const list = getHistory();
        const top = list[0];
        if(top){
          top.aiWeeklyFeedback = latestAiWeeklyResult;
          setHistory(list);
          alert("已保存到最近一条历史记录");
        }else{
          alert("请先保存本周记录，再保存 AI 反馈");
        }
      };
      if($("aiParseLogBtn")) $("aiParseLogBtn").onclick = () => parseNaturalLogWithAi().catch((err) => alert("AI 解析失败：" + (err.message || "未知错误")));
      if($("autoSleepCsvImportBtn")) $("autoSleepCsvImportBtn").onclick = () => $("autoSleepCsvFile")?.click();
      if($("autoSleepCsvFile")) $("autoSleepCsvFile").onchange = (event) => {
        const file = event.target.files && event.target.files[0];
        if(file) importAutoSleepCsv(file);
        event.target.value = "";
      };
      if($("aiTrendBtn")) $("aiTrendBtn").onclick = () => generateTrendAnalysis().catch((err) => alert("趋势分析失败：" + (err.message || "未知错误")));
      if($("restoreDraftBackupBtn")) $("restoreDraftBackupBtn").onclick = restoreDraftBackup;
    }

    function bindHistoryModalControls(){
      if($("closeHistoryRecordModalBtn")) $("closeHistoryRecordModalBtn").onclick = closeHistoryRecordModal;
      if($("copyHistoryJsonBtn")) $("copyHistoryJsonBtn").onclick = () => {
        const entry = getActiveHistoryEntry();
        if(entry) copyText(JSON.stringify(buildCoachJsonPayload(entry), null, 2), "已复制历史记录 JSON");
      };
      if($("loadHistoryToFormBtn")) $("loadHistoryToFormBtn").onclick = loadHistoryEntryToCurrentForm;
      if($("deleteHistoryFromModalBtn")) $("deleteHistoryFromModalBtn").onclick = deleteActiveHistoryEntry;
      const modal = $("historyRecordModal");
      if(modal) modal.onclick = (e) => { if(e.target === modal) closeHistoryRecordModal(); };
    }

    function isStandaloneMode(){
      return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    }

    document.querySelectorAll(".tab").forEach((btn) => {
      btn.addEventListener("click", (event) => {
        if(Date.now() < suppressTabClickUntil && suppressTabClickName === btn.dataset.tab){
          event.preventDefault();
          event.stopImmediatePropagation();
          return;
        }
        switchTab(btn.dataset.tab);
      });
    });

    window.addEventListener("resize", () => {
      updateTabIndicator();
      scheduleDayDockPostLayoutRepair({ immediate:true });
      attachTabPress();
      attachTabHold();
      attachTabDrag();
    });

    formKeys.forEach((key) => {
      $(key).addEventListener("input", () => {
        updateSummary();
        queueAutoSync("表单内容更新");
      });
    });

    $("saveBtn").onclick = saveWeek;
    $("copyBtn").onclick = copySummary;
    $("clearBtn").onclick = clearForm;

    $("exportBtn").onclick = exportData;
    $("importBtn").onclick = () => $("importFile").click();
    $("importFile").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if(file) importData(file);
      e.target.value = "";
    });

    $("resetPlanCheckBtn").onclick = resetPlanChecks;
    $("weeklyResetBtn").onclick = resetPlanChecks;
    $("resetAllBtn").onclick = resetAll;

    $("savePlanDayBtn").onclick = saveCurrentPlanDay;
    $("resetPlanTemplateBtn").onclick = resetPlanTemplate;
    $("exportPlanTemplateBtn").onclick = exportPlanTemplate;
    $("importPlanTemplateBtn").onclick = () => $("planTemplateFile").click();
    $("planTemplateFile").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if(file) importPlanTemplate(file);
      e.target.value = "";
    });

    $("stopAlarmBtn").onclick = stopAlarmLoop;

    $("calendarPrevBtn").onclick = () => {
      calendarCursor = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth() - 1, 1);
      renderHistory();
    };
    $("calendarNextBtn").onclick = () => {
      calendarCursor = new Date(calendarCursor.getFullYear(), calendarCursor.getMonth() + 1, 1);
      renderHistory();
    };

    const planGuideModal = $("planGuideModal");
    const closePlanGuideModalBtn = $("closePlanGuideModalBtn");
    if(closePlanGuideModalBtn){
      closePlanGuideModalBtn.onclick = closePlanGuideModal;
    }
    if(planGuideModal){
      planGuideModal.onclick = (e) => {
        if(e.target === planGuideModal){
          closePlanGuideModal();
        }
      };
    }

    const planGuideSearchInput = $("planGuideSearchInput");
    const clearPlanGuideSearchBtn = $("clearPlanGuideSearchBtn");
    if(planGuideSearchInput){
      planGuideSearchInput.addEventListener("input", (e) => {
        setPlanGuideQuery(e.target.value || "");
      });
    }
    if(clearPlanGuideSearchBtn && planGuideSearchInput){
      clearPlanGuideSearchBtn.onclick = () => {
        planGuideSearchInput.value = "";
        setPlanGuideQuery("");
      };
    }

    $("uploadBgBtn").onclick = () => $("bgFileInput").click();
    $("clearBgBtn").onclick = clearBackground;
    $("bgFileInput").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if(file) handleBackgroundUpload(file);
      e.target.value = "";
    });
    if($("uploadAiPetIconBtn")) $("uploadAiPetIconBtn").onclick = () => $("aiPetIconFileInput").click();
    if($("clearAiPetIconBtn")) $("clearAiPetIconBtn").onclick = clearAiPetIcon;
    if($("aiPetIconFileInput")) $("aiPetIconFileInput").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if(file) handleAiPetIconUpload(file);
      e.target.value = "";
    });

    $("cloudLoginBtn").onclick = signInWithGitHub;
    $("cloudLogoutBtn").onclick = signOutCloud;
    $("cloudSyncBtn").onclick = () => syncToCloud(true);
    $("cloudRestoreBtn").onclick = restoreFromCloud;
    $("cloudAutoSyncBtn").onclick = toggleAutoSync;


    /* --- Patch v92: centered liquid-glass controls + bottom dock liquid drag --- */
    function getTabLiquidMaxScale(){
      const tabsEl = document.querySelector(".tabs");
      if(!tabsEl) return 1.18;
      const value = parseFloat(getComputedStyle(tabsEl).getPropertyValue("--liquid-tab-max-scale"));
      return Number.isFinite(value) ? Math.max(1, value) : 1.18;
    }

    function getTabLiquidDragScale(deltaX){
      const maxScale = getTabLiquidMaxScale();
      return Math.min(maxScale, 1 + Math.min(maxScale - 1, Math.abs(deltaX) / 260));
    }

    function setTabIndicatorTransform(indicator, left, options = {}){
      if(!indicator) return;
      const tabsEl = indicator.closest ? indicator.closest(".tabs") : document.querySelector(".tabs");
      const direction = Number(options.direction || 0);
      const requestedScale = Math.max(1, Number(options.scaleX || 1));
      const scaleX = Math.min(requestedScale, getTabLiquidMaxScale());
      if(tabsEl){
        const metrics = getTabMetrics(tabDrag && tabDrag.active ? tabDrag.extraScale : 0);
        const width = parseFloat(indicator.style.width) || indicator.offsetWidth || (metrics ? metrics.width : 0);
        const edgeGap = metrics ? metrics.edgeGap : 0;
        const containerWidth = metrics ? metrics.containerWidth : (tabsEl.clientWidth || tabsEl.offsetWidth || 0);
        const extra = Math.max(0, width * (scaleX - 1));
        let minLeft = edgeGap + extra / 2;
        let maxLeft = Math.max(minLeft, containerWidth - width - edgeGap - extra / 2);
        if(direction > 0){
          minLeft = edgeGap;
          maxLeft = Math.max(minLeft, containerWidth - width * scaleX - edgeGap);
        }else if(direction < 0){
          minLeft = edgeGap + extra;
          maxLeft = Math.max(minLeft, containerWidth - width - edgeGap);
        }
        if(Number.isFinite(left)) left = Math.max(minLeft, Math.min(left, maxLeft));
      }
      indicator.style.transformOrigin = direction < 0 ? "right center" : direction > 0 ? "left center" : "center center";
      indicator.style.transform = scaleX > 1.001 ? `translateX(${left}px) scaleX(${scaleX})` : `translateX(${left}px)`;
    }

    function updateTabIndicator(){
      const tabsEl = document.querySelector(".tabs");
      const indicator = tabsEl ? tabsEl.querySelector(".tab-indicator") : null;
      const activeTab = tabsEl ? tabsEl.querySelector(".tab.active") : null;
      if(!tabsEl || !indicator || !activeTab) return;

      const styles = getComputedStyle(tabsEl);
      const containerWidth = tabsEl.clientWidth;
      const scale = parseFloat(styles.getPropertyValue("--indicator-scale")) || 1.13;
      const edgeGap = parseFloat(styles.getPropertyValue("--indicator-edge-gap")) || 0;
      const center = activeTab.offsetLeft + activeTab.offsetWidth / 2;
      const desiredWidth = activeTab.offsetWidth * scale;
      const box = getCenteredTabIndicatorBox({
        center,
        desiredWidth,
        minWidth:Math.min(desiredWidth, Math.max(1, activeTab.offsetWidth)),
        visibleLeft:edgeGap,
        visibleRight:containerWidth - edgeGap
      });

      indicator.style.width = box.width + "px";
      setTabIndicatorTransform(indicator, box.left);
    }

    function previewIndicatorAtButton(button){
      const extraScale = getDragExtraScale();
      const state = getButtonSnapState(button, extraScale);
      if(!state) return;
      const { metrics, index, left } = state;
      metrics.tabsEl.classList.add("pressing", "dragging");
      metrics.indicator.classList.remove("dragging");
      metrics.indicator.style.width = metrics.width + "px";
      const previewDirection = left <= metrics.edgeGap + 1 ? 1 : left >= metrics.maxLeft - 1 ? -1 : index - metrics.buttons.indexOf(metrics.tabsEl.querySelector(".tab.active"));
      setTabIndicatorTransform(metrics.indicator, left, {
        scaleX: Math.min(getTabLiquidMaxScale(), 1.045),
        direction: previewDirection
      });
      clearDragActiveTab();
      button.classList.add("drag-active");
    }

    function startTabDrag(clientX, startLeftOverride = null){
      tabDrag.extraScale = getDragExtraScale();
      const metrics = getTabMetrics(tabDrag.extraScale);
      if(!metrics) return;
      const dragOverflow = parseFloat(getComputedStyle(metrics.tabsEl).getPropertyValue("--drag-overflow")) || 16;
      tabDrag.active = true;
      tabDrag.moved = false;
      tabDrag.startX = clientX;
      tabDrag.lastClientX = clientX;
      tabDrag.startLeft = typeof startLeftOverride === "number" ? startLeftOverride : metrics.activeLeft;
      tabDrag.minLeft = -dragOverflow;
      tabDrag.maxLeft = metrics.containerWidth - metrics.width + dragOverflow;
      tabDrag.lastLeft = tabDrag.startLeft;
      metrics.tabsEl.classList.add("dragging", "pressing");
      metrics.indicator.classList.add("dragging");
      metrics.indicator.style.width = metrics.width + "px";
      setTabIndicatorTransform(metrics.indicator, tabDrag.startLeft);
      updateDraggedTabHighlight(tabDrag.startLeft);
      document.body.style.userSelect = "none";
      triggerBestEffortHaptic(8);
    }

    function moveTabDrag(clientX){
      if(!tabDrag.active) return;
      const deltaX = clientX - tabDrag.startX;
      if(Math.abs(deltaX) > 4) tabDrag.moved = true;
      const next = Math.max(tabDrag.minLeft, Math.min(tabDrag.startLeft + deltaX, tabDrag.maxLeft));
      const metrics = getTabMetrics(tabDrag.extraScale);
      if(metrics){
        let direction = next - (tabDrag.lastLeft || tabDrag.startLeft) || deltaX;
        if(next <= metrics.edgeGap + 1 && direction < 0) direction = 1;
        if(next >= metrics.maxLeft - 1 && direction > 0) direction = -1;
        setTabIndicatorTransform(metrics.indicator, next, {
          scaleX: getTabLiquidDragScale(deltaX),
          direction
        });
        updateDraggedTabHighlight(next);
      }
      tabDrag.lastLeft = next;
      tabDrag.lastClientX = clientX;
    }

    function endTabDrag(){
      if(!tabDrag.active) return;
      const metrics = getTabMetrics(tabDrag.extraScale);
      if(metrics){
        metrics.tabsEl.classList.remove("dragging", "pressing");
        metrics.indicator.classList.remove("dragging");
      }
      clearDragActiveTab();
      document.body.style.userSelect = "";

      const moved = tabDrag.moved;
      tabDrag.active = false;
      tabDrag.moved = false;
      tabDrag.lastClientX = 0;
      tabDrag.lastLeft = 0;

      if(moved){
        snapToNearestTab();
        triggerBestEffortHaptic(10);
      }else{
        updateTabIndicator();
      }
    }

    function attachLiquidGlassControls(){
      if(document.documentElement.dataset.liquidGlassBound === "1") return;
      document.documentElement.dataset.liquidGlassBound = "1";
      const selector = ".btn,.btn-outline,.btn-danger,.mini-btn,.check-btn,.day-tab,.tab,.timer-adjust-btn,.character-chat-send-btn,.ai-coach-avatar";
      let activeControl = null;
      let activePointerId = null;

      const setPressPoint = (target, event) => {
        const rect = target.getBoundingClientRect();
        if(!rect.width || !rect.height) return;
        const x = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
        const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
        target.style.setProperty("--press-x", `${x}%`);
        target.style.setProperty("--press-y", `${y}%`);
      };

      const releaseControl = () => {
        if(activeControl){
          activeControl.classList.remove("glass-pressing");
          activeControl = null;
          activePointerId = null;
        }
      };

      document.addEventListener("pointerdown", (event) => {
        const target = event.target instanceof Element ? event.target.closest(selector) : null;
        if(!target || target.disabled) return;
        activeControl = target;
        activePointerId = event.pointerId;
        setPressPoint(target, event);
        target.classList.add("glass-pressing");
        if(target.setPointerCapture && !target.closest(".tab, .day-tab")){
          try{ target.setPointerCapture(event.pointerId); }catch(err){}
        }
      }, { passive:true });

      document.addEventListener("pointermove", (event) => {
        if(!activeControl || (activePointerId !== null && event.pointerId !== activePointerId)) return;
        setPressPoint(activeControl, event);
      }, { passive:true });

      document.addEventListener("pointerup", releaseControl, { passive:true });
      document.addEventListener("pointercancel", releaseControl, { passive:true });
      document.addEventListener("lostpointercapture", releaseControl, { passive:true });
      window.addEventListener("blur", releaseControl);
    }


    /* --- Patch v94: bottom dock pointer tap switches directly; click is fallback only --- */
    /* --- Patch v93: restore bottom navigation long-press drag with Pointer Events --- */
    function attachTabHold(){
      const tabsEl = document.querySelector(".tabs");
      if(!tabsEl || tabsEl.dataset.pointerDockBound === "1") return;
      tabsEl.dataset.pointerDockBound = "1";

      const HOLD_DELAY = 150;
      const START_DRAG_X = 6;
      const HELD_DRAG_X = 4;
      const CANCEL_Y = 12;
      let pointerState = null;
      let dockTouchChainLocked = false;
      let previousBodyTouchAction = "";

      const suppressUpcomingTabClick = (tabName = "", duration = 700) => {
        const until = Date.now() + duration;
        window.__bottomDockSuppressClickUntil = until;
        window.__bottomDockSuppressClickName = tabName || "";
        suppressTabClickUntil = until;
        suppressTabClickName = tabName || "";
      };

      const clearPointerTimer = () => {
        if(pointerState && pointerState.timer){
          clearTimeout(pointerState.timer);
          pointerState.timer = 0;
        }
      };

      const releaseDockPointer = () => {
        if(pointerState && tabsEl.releasePointerCapture){
          try{ tabsEl.releasePointerCapture(pointerState.pointerId); }catch(err){}
        }
      };

      const lockDockTouchChain = () => {
        if(dockTouchChainLocked) return;
        dockTouchChainLocked = true;
        previousBodyTouchAction = document.body.style.touchAction || "";
        document.body.style.touchAction = "none";
      };

      const clearDockTouchChainLock = () => {
        if(!dockTouchChainLocked) return;
        document.body.style.touchAction = previousBodyTouchAction;
        previousBodyTouchAction = "";
        dockTouchChainLocked = false;
      };

      const resetPointerState = ({ restoreIndicator = false } = {}) => {
        clearPointerTimer();
        releaseDockPointer();
        pointerState = null;
        resetTabHold();
        setTabsPressed(false);
        clearDockTouchChainLock();
        if(!tabDrag.active){
          clearTabPreviewState();
          if(restoreIndicator) updateTabIndicator();
        }
      };

      const activatePointerHold = () => {
        if(!pointerState || pointerState.activated || pointerState.dragging || !pointerState.button) return;
        pointerState.activated = true;
        tabHold.active = true;
        tabHold.activated = true;
        tabHold.targetButton = pointerState.button;
        tabHold.targetName = pointerState.name;
        tabHold.startX = pointerState.startX;
        tabHold.startY = pointerState.startY;
        previewIndicatorAtButton(pointerState.button);
        triggerBestEffortHaptic(8);
      };

      const beginPointerDrag = (clientX) => {
        if(!pointerState || pointerState.dragging) return;
        clearPointerTimer();
        lockDockTouchChain();
        const state = getButtonSnapState(pointerState.button, getDragExtraScale());
        const startLeft = pointerState.activated && state
          ? liquidDock.readTranslateX(state.metrics.indicator)
          : (state ? state.left : 0);
        pointerState.dragging = true;
        resetTabHold();
        startTabDrag(pointerState.startX, startLeft);
        moveTabDrag(clientX);
      };

      const handlePointerDown = (event) => {
        if(event.pointerType === "mouse" && event.button !== 0) return;
        if(event.isPrimary === false) return;
        if(tabDrag.active) return;

        const target = event.target;
        if(!(target instanceof Element)) return;
        const button = target.closest(".tab");
        if(!button || !tabsEl.contains(button)) return;

        if(event.cancelable) event.preventDefault();
        resetPointerState({ restoreIndicator:false });
        lockDockTouchChain();
        const startX = Number(event.clientX || 0);
        const startY = Number(event.clientY || 0);
        pointerState = {
          pointerId:event.pointerId,
          button,
          name:button.dataset.tab || "",
          startX,
          startY,
          activated:false,
          dragging:false,
          timer:0
        };

        tabHold.active = true;
        tabHold.activated = false;
        tabHold.targetButton = button;
        tabHold.targetName = pointerState.name;
        tabHold.startX = startX;
        tabHold.startY = startY;
        setTabsPressed(true);

        if(tabsEl.setPointerCapture){
          try{ tabsEl.setPointerCapture(event.pointerId); }catch(err){}
        }

        pointerState.timer = setTimeout(activatePointerHold, HOLD_DELAY);
      };

      const advancePointerDrag = (clientX, clientY, event) => {
        if(!pointerState) return;
        const deltaX = clientX - pointerState.startX;
        const deltaY = clientY - pointerState.startY;
        const absX = Math.abs(deltaX);
        const absY = Math.abs(deltaY);

        if(pointerState.dragging || tabDrag.active){
          moveTabDrag(clientX);
          if(event && event.cancelable) event.preventDefault();
          return;
        }

        if(!pointerState.activated){
          if(absX > START_DRAG_X && absX >= absY){
            beginPointerDrag(clientX);
            if(event && event.cancelable) event.preventDefault();
            return;
          }
          if(absY > CANCEL_Y && absY > absX){
            resetPointerState({ restoreIndicator:true });
          }
          return;
        }

        if(absX > HELD_DRAG_X){
          beginPointerDrag(clientX);
        }
        if(event && event.cancelable) event.preventDefault();
      };

      const handlePointerMove = (event) => {
        if(!pointerState || event.pointerId !== pointerState.pointerId) return;
        advancePointerDrag(Number(event.clientX || 0), Number(event.clientY || 0), event);
      };

      const getTouchPoint = (event) => {
        if(event.touches && event.touches.length) return event.touches[0];
        if(event.changedTouches && event.changedTouches.length) return event.changedTouches[0];
        return null;
      };

      const handleTouchMove = (event) => {
        if(!pointerState) return;
        const touch = getTouchPoint(event);
        if(!touch) return;
        advancePointerDrag(Number(touch.clientX || 0), Number(touch.clientY || 0), event);
      };

      const finishPointerInteraction = (event) => {
        if(!pointerState || (event && event.pointerId !== pointerState.pointerId)) return;
        const wasDragging = pointerState.dragging || tabDrag.active;
        const wasActivated = pointerState.activated;
        const originalName = pointerState.name;

        clearPointerTimer();
        releaseDockPointer();

        if(wasDragging){
          suppressUpcomingTabClick(originalName);
          endTabDrag();
        }else if(originalName){
          // Pointer capture can retarget the native click to the dock container on iOS/Chromium.
          // Therefore the tap path must switch cards here instead of depending on button.click.
          suppressUpcomingTabClick(originalName, wasActivated ? 700 : 360);
          clearTabPreviewState();
          switchTab(originalName);
          if(wasActivated) triggerBestEffortHaptic(10);
        }

        pointerState = null;
        resetTabHold();
        setTabsPressed(false);
        clearDockTouchChainLock();
      };

      const cancelPointerInteraction = (event) => {
        if(!pointerState || (event && event.pointerId !== pointerState.pointerId)) return;
        if(tabDrag.active){
          const metrics = getTabMetrics(tabDrag.extraScale);
          if(metrics){
            metrics.tabsEl.classList.remove("dragging", "pressing");
            metrics.indicator.classList.remove("dragging");
          }
          tabDrag.active = false;
          tabDrag.moved = false;
          tabDrag.lastClientX = 0;
          tabDrag.lastLeft = 0;
          document.body.style.userSelect = "";
        }
        resetPointerState({ restoreIndicator:true });
      };

      const handleTouchEnd = (event) => {
        if(!pointerState) return;
        if(event && event.cancelable) event.preventDefault();
        finishPointerInteraction();
      };

      const handleTouchCancel = () => {
        if(!pointerState) return;
        cancelPointerInteraction();
      };

      const handleLostPointerCapture = (event) => {
        if(!pointerState || (event && event.pointerId !== pointerState.pointerId)) return;
        if(tabsEl.setPointerCapture){
          try{ tabsEl.setPointerCapture(pointerState.pointerId); }catch(err){}
        }
      };

      tabsEl.addEventListener("click", (event) => {
        const suppressedUntil = window.__bottomDockSuppressClickUntil || 0;
        if(Date.now() >= suppressedUntil) return;
        const clickedTab = event.target instanceof Element ? event.target.closest(".tab") : null;
        const suppressedName = window.__bottomDockSuppressClickName || "";
        if(!suppressedName || (clickedTab && clickedTab.dataset.tab === suppressedName)){
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      }, true);

      tabsEl.addEventListener("pointerdown", handlePointerDown, { passive:false });
      document.addEventListener("pointermove", handlePointerMove, { passive:false, capture:true });
      document.addEventListener("pointerup", finishPointerInteraction, { passive:true, capture:true });
      document.addEventListener("pointercancel", cancelPointerInteraction, { passive:true, capture:true });
      document.addEventListener("lostpointercapture", handleLostPointerCapture, { passive:true, capture:true });
      document.addEventListener("touchmove", handleTouchMove, { passive:false, capture:true });
      document.addEventListener("touchend", handleTouchEnd, { passive:false, capture:true });
      document.addEventListener("touchcancel", handleTouchCancel, { passive:true, capture:true });
      window.addEventListener("blur", () => cancelPointerInteraction());
      window.addEventListener("scroll", () => {
        if(pointerState && !pointerState.dragging) cancelPointerInteraction();
      }, { passive:true });
    }


    async function startTrainingApp(libraryRequest){
      const preview = window.TrainingPlanPreview;
      if(preview) activePlanDay = preview.getActiveDay();
      else normalizeInitialActivePlanDayForIos();
      const libraryReady = loadExerciseLibraryFromFiles(libraryRequest);

      bindAiSettingsControls();
      bindCharacterCardControls();
      bindAiFeatureButtons();
      bindHistoryModalControls();
      bindDefaultCollapsedCards();
      bindIosInteractionGuards();

      applyPageBackground(appState.getState().pageBackground || getPageBackgroundData());
      updateAiSettingsUi();
      updateAiPetVisibility();
      startLateNightSleepReminderWatcher();
      renderCharacterCards();
      updateRestoreDraftButton();
      bindExerciseLibraryControls();
      setForm(appState.getState().form || defaultForm);
      initPortableTools();
      if($("appVersionText")){
        $("appVersionText").textContent = `当前版本：${APP_VERSION}`;
      }

      if(isStandaloneMode()){
        document.body.classList.add("standalone");
      }

      // Day snapshots and queued record actions use the same catalogue as later actions.
      await libraryReady;
      repairFalseGuideAliasTrainingRecords();
      ensureTodayDailyLogSnapshot(new Date());
      if(preview){
        activePlanDay = preview.getActiveDay();
        if(isIosDayDockMode()) localStorage.setItem(ACTIVE_PLAN_DAY_KEY, String(activePlanDay));
      }
      renderPlan();
      bindPlanSwipeNavigation();
      attachDayDockInteractions();
      bindDayDockScrollRepair();
      attachTabHold();
      attachLiquidGlassControls();
      preview?.finish();
      document.body.removeAttribute("data-training-starting");
      updateTabIndicator();
      scheduleCloudStartupCheck();
      if(isSmokeTestMode()){
        await loadExternalScript("./training-smoke.js");
      }else if("serviceWorker" in navigator){
        runWhenIdle(() => navigator.serviceWorker.register("./sw.js")
          .catch(error => console.error("Service Worker 注册失败", error)));
      }
    }

    window.addEventListener("pagehide", () => {
      updateSummary();
    });

    document.addEventListener("visibilitychange", () => {
      if(document.visibilityState === "hidden"){
        updateSummary();
      }else{
        handleTimerWakeCheck();
        maybeTriggerLateNightSleepReminder().catch((err) => console.error("深夜睡觉提醒检查失败", err));
        scheduleDayDockPostLayoutRepair({ immediate:true });
      }
    });

    window.addEventListener("pageshow", () => {
      handleTimerWakeCheck();
      maybeTriggerLateNightSleepReminder().catch((err) => console.error("深夜睡觉提醒检查失败", err));
      scheduleDayDockPostLayoutRepair({ immediate:true });
    });
    window.addEventListener("focus", () => {
      handleTimerWakeCheck();
      maybeTriggerLateNightSleepReminder().catch((err) => console.error("深夜睡觉提醒检查失败", err));
      scheduleDayDockPostLayoutRepair({ immediate:true });
    });

    function isSmokeTestMode(){
      if(window.__TRAINING_TRACKER_SMOKE__ === true) return true;
      try{
        return new URLSearchParams(window.location.search).has("smoke");
      }catch(err){
        return false;
      }
    }

    function buildRecordProtocolLiveScenarioPlan(options = {}){
      const count = Math.max(1, Number(options.count || 100));
      const exercises = [
        { name:"平板支撑", alt:"短平板支撑", unitLabel:"秒", unit:"second", quantities:[45,60,75], sets:[2,3,4] },
        { name:"深蹲", alt:"杯式深蹲", unitLabel:"次", unit:"rep", quantities:[10,12,15], sets:[3,4,5] },
        { name:"俯卧撑", alt:"窄距俯卧撑", unitLabel:"次", unit:"rep", quantities:[8,12,15], sets:[2,3,4] },
        { name:"单臂哑铃划船", alt:"弹力绳划船", unitLabel:"次", unit:"rep", quantities:[10,12,14], sets:[3,4,5] },
        { name:"拉伸", alt:"胸背拉伸", unitLabel:"分钟", unit:"minute", quantities:[5,8,10], sets:[1,2,3] },
        { name:"俄罗斯转体", alt:"卷腹", unitLabel:"个", unit:"rep", quantities:[16,20,24], sets:[2,3,4] },
        { name:"哑铃弯举", alt:"锤式弯举", unitLabel:"次", unit:"rep", quantities:[10,12,15], sets:[3,4,5] },
        { name:"散步", alt:"快走", unitLabel:"分钟", unit:"minute", quantities:[20,25,30], sets:[1,1,1] }
      ];
      const dateTexts = ["今天","昨天","前天","周一","周二","周三","周四","周五","周六","周日"];
      const trainingTimes = ["早上7点", "中午12点半", "下午4点", "晚上8点", "睡前", "训练用了18分钟", "训练用了25分钟", "大概练了半小时"];
      const cases = [];
      for(let index = 0; cases.length < count; index += 1){
        const exercise = exercises[index % exercises.length];
        const dateText = dateTexts[index % dateTexts.length];
        const sets = exercise.sets[index % exercise.sets.length];
        const quantity = exercise.quantities[index % exercise.quantities.length];
        const nextQuantity = exercise.quantities[(index + 1) % exercise.quantities.length];
        const timeText = trainingTimes[index % trainingTimes.length];
        const sessionId = `live-session-${index + 1}`;
        cases.push({
          id:`${sessionId}-add`,
          sessionId,
          category:"add",
          userText:`${dateText}${exercise.name}加练${sets}组，每组${quantity}${exercise.unitLabel}，${timeText}`,
          expected:{
            mode:"write",
            exerciseName:exercise.name,
            dateText,
            minAmount:sets,
            unit:"set",
            perSetUnit:exercise.unit
          }
        });
        if(cases.length >= count) break;
        cases.push({
          id:`${sessionId}-context-add`,
          sessionId,
          category:"context_add",
          userText:`刚才那个又补了一组，每组${nextQuantity}${exercise.unitLabel}`,
          expected:{
            mode:"write_or_pending",
            exerciseName:exercise.name,
            dateText,
            minAmount:1,
            unit:"set",
            contextDependent:true
          }
        });
        if(cases.length >= count) break;
        cases.push({
          id:`${sessionId}-modify`,
          sessionId,
          category:"modify",
          userText:`把刚才${exercise.name}那条改成${sets + 1}组，每组${nextQuantity}${exercise.unitLabel}，名称改成${exercise.alt}`,
          expected:{
            mode:"pending_mutation",
            exerciseName:exercise.alt,
            previousExerciseName:exercise.name,
            dateText,
            mutation:"modify"
          }
        });
        if(cases.length >= count) break;
        cases.push({
          id:`${sessionId}-delete`,
          sessionId,
          category:"delete",
          userText:`删除刚才那条${exercise.alt}记录，不要记了`,
          expected:{
            mode:"pending_mutation",
            exerciseName:exercise.alt,
            dateText,
            mutation:"delete"
          }
        });
      }
      return cases.slice(0, count).map((item, index) => ({ ...item, index:index + 1 }));
    }

    function resolveRecordProtocolLiveScenarioDate(dateText = "", todayIso = formatDateKey(new Date()), visibleWeekDates = getRecordProtocolVisibleWeekDates(new Date())){
      const text = String(dateText || "").trim();
      const shiftIso = (days) => {
        if(!/^\d{4}-\d{2}-\d{2}$/.test(todayIso)) return "";
        const [year, month, day] = todayIso.split("-").map((part) => Number(part));
        const date = new Date(Date.UTC(year, month - 1, day + days));
        return date.toISOString().slice(0, 10);
      };
      if(["今天","today"].includes(text)) return todayIso;
      if(["昨天","yesterday"].includes(text)) return shiftIso(-1);
      if(text === "前天") return shiftIso(-2);
      const weekday = (Array.isArray(visibleWeekDates) ? visibleWeekDates : []).find((day) => String(day.weekday || "") === text);
      return weekday?.iso || todayIso;
    }

    function getRecordProtocolLiveDiagnostics(){
      if(!diagnosticsLoading){
        diagnosticsLoading = loadExternalScript("./training-diagnostics.js").then(() => window.TrainingRecordDiagnostics)
          .catch(error => { diagnosticsLoading = null; throw error; });
      }
      return diagnosticsLoading;
    }

    let diagnosticsLoading;
    window.RecordProtocolLiveDiagnostics = Object.freeze({
      buildScenarioPlan:buildRecordProtocolLiveScenarioPlan,
      async run(options){
        return (await getRecordProtocolLiveDiagnostics()).run(options);
      },
      getLastReport(){
        return safeJsonParse(localStorage.getItem("gain-record-protocol-live-test-report") || "null", null);
      }
    });

