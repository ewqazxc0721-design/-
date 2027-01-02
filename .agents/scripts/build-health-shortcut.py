"""Build the iPhone template with the site's public endpoint and publishable key only."""
import plistlib
import re
import sys
import uuid
from pathlib import Path

actions = []
def unique():
    return str(uuid.uuid4()).upper()

def add(kind, out="", **params):
    ident = "is.workflow.actions." + kind
    if out:
        params["UUID"] = unique()
    actions.append(dict(WFWorkflowActionIdentifier=ident, WFWorkflowActionParameters=params))
    if out:
        return dict(Type="ActionOutput", OutputName=out, OutputUUID=params["UUID"])

def serialized(t, v):
    return dict(WFSerializationType=t, Value=v)

def attach(v):
    return serialized("WFTextTokenAttachment",v)

def var(name):
    return dict(Type="Variable",VariableName=name)

def string(*parts):
    s, refs = "", {}
    for p in parts:
        if isinstance(p, str):
            s += p
        else:
            refs["{%d, 1}" % (len(s.encode("utf-16-le"))//2)] = p
            s += "\ufffc"
    d = dict(string=s)
    if refs:
        d["attachmentsByRange"] = refs
    return serialized("WFTextTokenString",d)

def fields(data):
    items=[dict(WFItemType=0, WFKey=string(k), WFValue=string(v)) for k,v in data.items()]
    return serialized("WFDictionaryFieldValue",dict(WFDictionaryFieldValueItems=items))

def text(*parts):
    return add("gettext","Text",WFTextActionText=string(*parts))

def fmt(v,pattern):
    return add("format.date","Formatted Date",WFDate=string(v),WFDateFormatStyle="Custom",
               WFDateFormat=pattern,WFDateFormatString=pattern,WFTimeFormatStyle="None")

def cond(v,op=100,value=None):
    extra={}
    if value is not None:
        extra["WFNumberValue" if op in (0,1,2,3) else "WFConditionalActionString"]=string(value) if isinstance(value,dict) else str(value)
    g=unique()
    add("conditional",WFControlFlowMode=0,GroupingIdentifier=g,
        WFInput={"Type":"Variable","Variable":attach(v)},WFCondition=op,**extra)
    return g

def end(g):
    add("conditional","If Result",GroupingIdentifier=g,WFControlFlowMode=2)

def each(v):
    g=unique()
    add("repeat.each","Repeat Item",WFInput=attach(v),WFControlFlowMode=0,GroupingIdentifier=g)
    return g

def done(g):
    add("repeat.each","Repeat Results",WFControlFlowMode=2,GroupingIdentifier=g)

def append(name,v):
    add("appendvariable",WFVariableName=name,WFInput=attach(v))

def assign(name,v):
    add("setvariable",WFVariableName=name,WFInput=attach(v))

def join(name,separator):
    return add("text.combine","Combined Text",text=attach(var(name)),
               WFTextSeparator="Custom",WFTextCustomSeparator=separator)

def notice(msg):
    add("notification",WFNotificationActionTitle="训练记录 · 苹果健康 v7",WFNotificationActionBody=msg,
        WFNotificationActionSound=False)

def match(v,pattern):
    return add("text.match","Matches",text=string(v),WFMatchTextPattern=pattern,WFMatchTextCaseSensitive=False)

def replace(v,pattern,replacement=""):
    return add("text.replace","Updated Text",WFInput=string(v),WFReplaceTextFind=pattern,
               WFReplaceTextReplace=replacement,WFReplaceTextRegularExpression=True,
               WFReplaceTextCaseSensitive=True)

def find(label, window=None, latest=False):
    rows=[dict(Bounded=True,Property="Type",Operator=4,Removable=False,
               Values=dict(Enumeration=serialized("WFStringSubstitutableState",label)))]
    if window:
        values=dict(Date=attach(window[0]),AnotherDate=attach(window[1]))
    else:
        values=dict(Number="7",Unit=16)
    rows.append(dict(Bounded=True,Property="Start Date",Operator=1003 if window else 1002,
                     Removable=False,Values=values))
    filters=serialized("WFContentPredicateTableTemplate",
        dict(WFActionParameterFilterPrefix=1,WFContentPredicateBoundedDate=False,
             WFActionParameterFilterTemplates=rows))
    params=dict(WFContentItemFilter=filters)
    if latest:
        params.update(WFContentItemSortProperty="Start Date",WFContentItemSortOrder="Latest First",
                      WFContentItemLimitEnabled=True,WFContentItemLimitNumber=1)
    add("nothing")
    return add("filter.health.quantity","Health Samples",**params)

def prop(sample,key="Value"):
    return add("properties.health.quantity","Details of Health Samples",
               WFContentItemPropertyName=key,WFInput=attach(sample))

def op(v,symbol,n):
    return add("math","Calculation Result",WFInput=attach(v),WFMathOperation=symbol,WFMathOperand=str(n))

def stat(v,fn):
    return add("statistics","Statistics",WFInput=attach(v),WFStatisticsOperation=fn)

def amount(v,integer=False):
    value=add("round","Rounded Number",WFInput=attach(v),
              WFRoundMode="Normal",WFRoundTo="Integer" if integer else "Hundredths")
    # Rounded values have at most two decimal places. A group of three digits
    # after a separator is therefore a thousands group, not a decimal fraction.
    compact=replace(value,r"[\s\u00a0\u202f]|(?<=[0-9])[.,，](?=[0-9]{3}(?:\D|$))")
    return replace(compact,r"[,，]",".")

def offset(v,hrs):
    return add("adjustdate","Adjusted Date",WFDate=string(v),WFAdjustOperation="Subtract" if hrs<0 else "Add",
               WFDuration=serialized("WFQuantityFieldValue",dict(Unit="hr",Magnitude=str(abs(hrs)))))

def seconds(a,b):
    return add("gettimebetweendates","Time Between Dates",WFInput=string(b),
               WFTimeUntilFromDate=string(a),WFTimeUntilUnit="Seconds")

def comment(s):
    add("comment",WFCommentActionText=s)

DAY=r"[0-9]{4}-[0-9]{2}-[0-9]{2}"
NUMBER=r"[0-9]{1,6}(?:\.[0-9]{1,2})?"
MINUTE=DAY+r" [0-9]{2}:[0-9]{2}"
SPAN=MINUTE+r"\|"+MINUTE
RANGES=SPAN+r"(?:\\n"+SPAN+r")*"
daily_fields="今日上传字段"
metrics={}

def metric(name,value,pattern=NUMBER):
    # Keep a field while its actual value is in scope. Never use an End If
    # output in the request, or turn a missing sample into a numeric zero.
    metrics[name]=pattern
    valid=cond(match(value,"^"+pattern+"$"))
    append(daily_fields,text('"'+name+'":"',value,'"'))
    end(valid)

def checked_body(payload,spec):
    # The same UTF-8 JSON text is validated and sent. Only dates, numbers and
    # sleep intervals separated by literal JSON \n escapes can enter it.
    field="|".join('"'+k+'":"'+v+'"' for k,v in spec.items())
    return match(payload,r'^\{"day":"'+DAY+r'"(?:,(?:'+field+r'))+\}$')

def upload(payload, stage):
    # File mode sends the supplied text as the raw request body. Nothing is
    # written to Files or iCloud. Avoid re-expanding optional JSON form fields.
    resp=add("downloadurl","Contents of URL",WFURL=url,WFHTTPMethod="POST",WFHTTPBodyType="File",
             WFHTTPHeaders=fields({"apikey":api,"x-health-token":token,"Content-Type":"application/json"}),
             WFFormValues=fields({}),WFRequestVariable=attach(payload))
    # iOS can drop the comparison operand for a generic Dictionary Value.
    # Check presence of a text match instead, including on the error path.
    reply=text(resp)
    success=match(reply,r'"ok"\s*:\s*(?:true|1)(?=\s*[,}])')
    failure=cond(success,101)
    denied=cond(match(reply,r'"message"\s*:\s*"Invalid device token"'))
    notice("服务器拒绝了上传令牌（42501）。请核对第一项是否为当前有效的 64 位上传令牌。")
    add("exit")
    end(denied)
    # Only display known diagnostics, never a raw response, token or measurement.
    no_values=cond(match(reply,r'\bNo\s*health\s*values\b'))
    notice(stage+"未保存。服务器未收到有效指标。请确认自动化运行的是 v7，解锁后核对健康读取权限和样本。无需重置令牌。")
    add("exit")
    end(no_values)
    reason=match(reply,r'\b(?:Use yyyy-MM-dd|Date out of range|Invalid sleep (?:range|duration)|Payload too large|(?:Invalid number|Out of range) for (?:weight_kg|sleep_min|deep_min|rest_bpm|hrv_ms|steps|active_kcal|rest_kcal|workout_min|workout_kcal|workout_bpm))\b')
    known=cond(reason)
    notice(string(stage+"未成功，接口提示 ",reason,"。请对照设置教程检查。"))
    add("conditional",GroupingIdentifier=known,WFControlFlowMode=1)
    code=match(reply,r'"code"\s*:\s*"(?:PGRST[0-9]{3}|[0-9A-Z]{5})"')
    has_code=cond(code)
    notice(string(stage+"未成功，接口返回 ",code,"。请检查服务和设置教程。"))
    add("conditional",GroupingIdentifier=has_code,WFControlFlowMode=1)
    notice(stage+"未收到成功确认。请检查网络和快捷指令的联网权限，在网站刷新核对。")
    end(has_code)
    end(known)
    end(failure)
    return success

# Never take the destination from pasted text. Only the upload token is private.
site=Path(__file__).resolve().parents[2].joinpath("training-app.js").read_text(encoding="utf-8")
origin="https://bzzbdchqrvwdaenydoqm.supabase.co"
if f'const SUPABASE_URL = "{origin}"' not in site:
    raise ValueError("Unexpected Supabase project")
url=origin+"/rest/v1/rpc/health_ingest"
api=re.search(r'const SUPABASE_PUBLISHABLE_KEY = "(sb_publishable_[A-Za-z0-9_-]+)"',site)[1]
config=add("gettext","Text",WFTextActionText="")
clean=replace(config,r"[\s\u200B-\u200D\uFEFF]+")
missing=cond(clean,101)
notice("未填入令牌。请编辑第一项「文本」，粘贴网站复制的 64 位上传令牌。")
add("exit")
end(missing)
# The previous site copied JSON. Accept its token even with iOS smart quotes.
raw=replace(clean,r'^\{[^{}]*["“”]token["“”][:：]["“”]([0-9a-f]{64})["“”]\}$',"$1")
token=replace(raw,r"^(?![0-9a-f]{64}$).+$")
invalid=cond(token,101)
notice("上传令牌格式有误。请从「工具 → 苹果健康」复制 64 位上传令牌，替换第一项的全部文字。")
add("exit")
end(invalid)
comment("训练健康同步 v7。请勿分享填好令牌的指令。普通运行同步当天，传入文字「开始」或「结束」标记训练边界。")

now=add("date","Date",WFDateActionMode="Current Date")
day=fmt(now,"yyyy-MM-dd")
stamp=fmt(now,"yyyy-MM-dd HH:mm:ss")
mode=text(dict(Type="ExtensionInput"))
filename=string("TrainingHealth-",day,".txt")
for cmd,mark in (("开始","S"),("结束","E")):
    branch=cond(mode,4,cmd)
    entry=text(mark,stamp,"\n")
    add("file.append",WFInput=attach(entry),WFFilePath=filename,WFAppendFileWriteMode="Append",
        WFAppendFileAddNewLine=True,WFFileStorageService="iCloud Drive")
    if cmd=="开始":
        notice("已标记训练开始。结束时请运行结束自动化。")
        add("exit")
    end(branch)

comment("每项只在读到有效值后加入请求。读取近 30 天最近一次称重，往日体重按实际称重日期单独上传。")
assign(daily_fields,text('"day":"',day,'"'))
weight=find("Weight",(offset(now,-30*24),now),latest=True)
has_weight=cond(weight)
weighed_on=fmt(prop(weight,"Start Date"),"yyyy-MM-dd")
weight_value=prop(weight)
has_value=cond(weight_value)
weight_unit=prop(weight,"Unit")
lbs=cond(match(weight_unit,r"(?i)^\s*(lbs?\.?|pounds?|磅|英磅)\s*$"))
assign("千克数",op(weight_value,"×","0.45359237"))
add("conditional",GroupingIdentifier=lbs,WFControlFlowMode=1)
jin=cond(match(weight_unit,r"^\s*(市斤|斤)\s*$"))
assign("千克数",op(weight_value,"÷",2))
add("conditional",GroupingIdentifier=jin,WFControlFlowMode=1)
assign("千克数",weight_value)
end(jin)
end(lbs)
weight_kg=amount(var("千克数"))
today=cond(weighed_on,4,day)
metric("weight_kg",weight_kg)
add("conditional",GroupingIdentifier=today,WFControlFlowMode=1)
previous=text('{"day":"',weighed_on,'","weight_kg":"',weight_kg,'"}')
valid_previous=cond(checked_body(previous,{"weight_kg":NUMBER}))
saved_ok=upload(previous,"往日体重补传")
assign("体重补传结果",saved_ok)
end(valid_previous)
end(today)
end(has_value)
end(has_weight)

comment("当天的健康样本。能量按千卡、HRV 按毫秒。没有样本就留空，避免覆盖旧值。")
for name,label,fn in [
    ("rest_bpm","Resting Heart Rate","latest"),("hrv_ms","Heart Rate Variability","Average"),
    ("steps","Steps","Sum"),("active_kcal","Active Calories","Sum"),
    ("rest_kcal","Resting Calories","Sum")]:
    samples=find(label,latest=fn=="latest")
    present=cond(samples)
    value=prop(samples)
    has_value=cond(value)
    if fn!="latest":
        value=stat(value,fn)
    metric(name,amount(value,name=="steps"),r"[0-9]{1,6}" if name=="steps" else NUMBER)
    end(has_value)
    end(present)

comment("按醒来日统计睡眠。仅上传睡着阶段的时间区间，服务端合并重复片段。深睡由所选样本的时长合计。")
midnight=add("adjustdate","Adjusted Date",WFDate=string(now),WFAdjustOperation="Get Start of Day")
sleep_end=offset(midnight,18)
sleep_limit=fmt(sleep_end,"yyyy-MM-dd HH:mm")
sleep=find("Sleep",(offset(midnight,-6),sleep_end))
loop=each(sleep)
item=var("Repeat Item")
stage=prop(item)
asleep=cond(match(stage,r"(?i)(asleep|core|deep|REM\b|睡着|睡眠中|入睡|已睡|核心|深度|深睡|快速眼动|快速动眼|熟睡|睡眠（|睡眠\(|^睡眠$|^[1345]$)"))
start=prop(item,"Start Date")
finish=prop(item,"End Date")
a=fmt(start,"yyyy-MM-dd HH:mm")
b=fmt(finish,"yyyy-MM-dd HH:mm")
# SQL counts whole minutes in a half-open window. A sub-minute interval
# whose formatted endpoints coincide cannot be the only submitted value.
different=cond(a,5,b)
inside=cond(a,5,sleep_limit)
append("睡眠区间",text(a,"|",b))
end(inside)
end(different)
deep=cond(match(stage,r"(?i)(deep|深度|深睡|熟睡|^4$)"))
append("深睡秒数",seconds(start,finish))
end(deep)
end(asleep)
done(loop)
has_sleep=cond(var("睡眠区间"))
metric("sleep_ranges",join("睡眠区间",r"\n"),RANGES)
end(has_sleep)
has_deep=cond(var("深睡秒数"))
metric("deep_min",amount(op(stat(var("深睡秒数"),"Sum"),"÷",60)))
end(has_deep)

comment("当天训练起止记录位于快捷指令文件夹，仅保留时间。按成对时段查询活动能量和心率，不用全天数值代替。")
log=add("documentpicker.open","File",WFGetFilePath=filename,WFFileErrorIfNotFound=False,
        WFShowFilePicker=False,WFFileStorageService="iCloud Drive")
has_log=cond(log)
content=add("detect.text","Text",WFInput=attach(log))
datepart=r"(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})"
pairs=match(content,"S"+datepart+r"\s*E"+datepart)
workouts=each(pairs)
def bound(n):
    raw=add("text.match.getgroup","Group",matches=attach(item),WFGetGroupType="Group At Index",WFGroupIndex=n)
    return add("date","Date",WFDateActionMode="Specified Date",WFDateActionDate=string(raw))
start,finish=bound(1),bound(2)
append("训练秒数",seconds(start,finish))
for name,label in (("训练能量","Active Calories"),("训练心率","Heart Rate")):
    vals=find(label,(start,finish))
    has=cond(vals)
    result=prop(vals)
    has_result=cond(result)
    append(name,result)
    end(has_result)
    end(has)
done(workouts)
end(has_log)
for target,name,fn in (("workout_min","训练秒数","Sum"),("workout_kcal","训练能量","Sum"),("workout_bpm","训练心率","Average")):
    has=cond(var(name))
    val=stat(var(name),fn)
    metric(target,amount(op(val,"÷",60) if target=="workout_min" else val))
    end(has)

comment("检查即将发送的 JSON。仅有日期时停止，不会发送空请求。重复运行按日期更新。")
payload=text("{",join(daily_fields,","),"}")
empty_day=cond(checked_body(payload,metrics),101)
bad_format=cond(match(payload,r'^\{"day":"'+DAY+r'"\}$'),101)
notice("健康数据格式异常，已停止今天的上传。请确认使用公历日期和未修改的 v7 快捷指令。")
add("exit")
end(bad_format)
only_weight=cond(var("体重补传结果"))
notice("最近一次体重已按称重日期同步。今天没有其他可上传的健康数据。")
add("conditional",GroupingIdentifier=only_weight,WFControlFlowMode=1)
notice("今天没有可上传的指标，已跳过。请解锁 iPhone，确认「健康」今天有步数等样本，并允许「快捷指令」读取后再运行。")
end(only_weight)
add("exit")
end(empty_day)
ok=cond(upload(payload,"今日健康数据同步"))
notice("今天的健康数据已同步。可在「记录」查看最近体重，在「历史」查看每日数据。")
end(ok)
workflow=dict(WFWorkflowName="训练健康同步",WFWorkflowClientVersion="2700.0.4",
    WFWorkflowMinimumClientVersion=900,WFWorkflowMinimumClientVersionString="900",
    WFWorkflowIcon=dict(WFWorkflowIconGlyphNumber=59511,WFWorkflowIconStartColor=4282601983),
    WFWorkflowInputContentItemClasses=["WFStringContentItem"],WFWorkflowOutputContentItemClasses=[],
    WFWorkflowHasShortcutInputVariables=True,WFWorkflowHasOutputFallback=False,WFWorkflowTypes=[],
    WFWorkflowImportQuestions=[dict(ActionIndex=0,Category="Parameter",ParameterKey="WFTextActionText",
        Text="粘贴「训练网站 → 工具 → 苹果健康 → 复制上传令牌」的 64 位令牌。无需填写网址或 API Key。",DefaultValue="")],
    WFWorkflowActions=actions)
if __name__=="__main__":
    xml=plistlib.dumps(workflow,sort_keys=False)
    Path(sys.argv[1]).write_bytes(re.sub(rb">\s+<",b"><",xml))
    print(len(actions),"actions,",len(metrics),"health metrics")
