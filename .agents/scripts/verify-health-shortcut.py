"""Exercise both POSTs of the published shortcut with synthetic data (pip install lzfse)."""
import json
import plistlib
import re
import zipfile
from pathlib import Path

import lzfse

root = Path(__file__).resolve().parents[2]
data = (root / "TrainingHealth.shortcut").read_bytes()
with zipfile.ZipFile(root / "TrainingHealth.zip") as archive:
    assert archive.namelist() == ["TrainingHealth.shortcut"]
    assert archive.read("TrainingHealth.shortcut") == data
assert data.startswith(b"AEA1")
payload = lzfse.decompress(data[re.search(b"bvx[12n-]", data).start():])
workflow = plistlib.loads(payload[payload.index(b"bplist00"):])
question, = workflow["WFWorkflowImportQuestions"]
assert question["ActionIndex"] == 0 and question["ParameterKey"] == "WFTextActionText"
assert not question["DefaultValue"]
actions = [(a["WFWorkflowActionIdentifier"].split("actions.")[1], a["WFWorkflowActionParameters"])
           for a in workflow["WFWorkflowActions"]]
assert actions[0][0] == "gettext" and not actions[0][1]["WFTextActionText"]
weight_post, post = [p for name, p in actions if name == "downloadurl"]
for key in ("WFHTTPHeaders","WFURL","WFHTTPBodyType","WFHTTPMethod"):
    assert weight_post[key] == post[key]
headers = {i["WFKey"]["Value"]["string"]: i["WFValue"]["Value"]
           for i in post["WFHTTPHeaders"]["Value"]["WFDictionaryFieldValueItems"]}
site = (root / "training-app.js").read_text(encoding="utf8")
key = re.search(r'const SUPABASE_PUBLISHABLE_KEY = "(sb_publishable_[\w-]+)"', site)[1]
assert headers["apikey"] == {"string": key}
assert post["WFURL"] == "https://bzzbdchqrvwdaenydoqm.supabase.co/rest/v1/rpc/health_ingest"
assert post["WFHTTPMethod"] == "POST"
assert post["WFHTTPBodyType"] == "File" and headers["Content-Type"] == {"string":"application/json"}
assert set(headers) == {"apikey","x-health-token","Content-Type"}
assert all(key not in str(workflow) for key in ("Body Fat Percentage", "body_fat_pct", "体脂率", "Exercise Minutes", "exercise_min", "锻炼时间"))


def source(token_string):
    assert token_string["string"] == "\ufffc"
    return token_string["attachmentsByRange"]["{0, 1}"]["OutputUUID"]


by_id = {p["UUID"]:(name,p) for name,p in actions if "UUID" in p}


def request_body(request):
    assert "WFJSONValues" not in request and not request["WFFormValues"]["Value"]["WFDictionaryFieldValueItems"]
    assert request["WFRequestVariable"]["WFSerializationType"] == "WFTextTokenAttachment"
    uuid = request["WFRequestVariable"]["Value"]["OutputUUID"]
    name, body = by_id[uuid]
    assert name == "gettext"
    # Check that the string passed to the network action itself was tested.
    check = actions[actions.index((name,body))+1]
    assert check[0]=="text.match" and source(check[1]["text"]["Value"])==uuid
    cond = actions[actions.index(check)+1][1]
    assert cond["WFInput"]["Variable"]["Value"]["OutputUUID"]==check[1]["UUID"]
    first,last = [i for i,(_,p) in enumerate(actions) if p.get("GroupingIdentifier")==cond["GroupingIdentifier"]]
    send = actions.index(("downloadurl",request))
    if request is weight_post:
        assert cond["WFCondition"] == 100 and first < send < last
    else:
        assert cond["WFCondition"] == 101 and actions[last-1][0]=="exit" and last < send
    return body["WFTextActionText"]["Value"], re.compile(check[1]["WFMatchTextPattern"])


def references(template):
    return [template["attachmentsByRange"]["{%d, 1}"%i]["OutputUUID"]
            for i,ch in enumerate(template["string"]) if ch=="\ufffc"]


previous, valid_weight = request_body(weight_post)
assert previous["string"]=='{"day":"\ufffc","weight_kg":"\ufffc"}'
weight_data = dict(zip(("day","weight_kg"), references(previous), strict=True))
template, valid_day = request_body(post)
assert template["string"] == "{\ufffc}"
combine, joined = by_id[references(template)[0]]
assert combine == "text.combine" and joined["WFTextSeparator"]=="Custom" and joined["WFTextCustomSeparator"]==","
fields_var = joined["text"]["Value"]["VariableName"]
daily = {}
for name,p in actions:
    if name not in ("setvariable","appendvariable") or p["WFVariableName"]!=fields_var:
        continue
    kind,fragment = by_id[p["WFInput"]["Value"]["OutputUUID"]]
    assert kind=="gettext"
    pair = fragment["WFTextActionText"]["Value"]
    k,v = next(iter(json.loads("{"+pair["string"]+"}").items()))
    assert k not in daily and v=="\ufffc" and (name=="setvariable") == (k=="day")
    daily[k], = references(pair)
    assert by_id[daily[k]][0] in ("format.date","text.replace","text.combine")
assert set(daily) == set("day weight_kg sleep_ranges deep_min rest_bpm hrv_ms steps active_kcal rest_kcal workout_min workout_kcal workout_bpm".split())
assert daily["day"] != weight_data["day"] and daily["weight_kg"] == weight_data["weight_kg"]
date_format, measured = by_id[weight_data["day"]]
assert date_format == "format.date" and measured["WFDateFormatString"] == "yyyy-MM-dd"
detail, start = by_id[source(measured["WFDate"]["Value"])]
assert detail == "properties.health.quantity" and start["WFContentItemPropertyName"] == "Start Date"
kind, query = by_id[start["WFInput"]["Value"]["OutputUUID"]]
assert kind == "filter.health.quantity"
assert query["WFContentItemSortProperty"] == "Start Date" and query["WFContentItemSortOrder"] == "Latest First"
assert query["WFContentItemLimitEnabled"] and query["WFContentItemLimitNumber"] == 1
metric, window = query["WFContentItemFilter"]["Value"]["WFActionParameterFilterTemplates"]
assert metric["Values"]["Enumeration"]["Value"] == "Weight" and window["Operator"] == 1003
lower = by_id[window["Values"]["Date"]["Value"]["OutputUUID"]][1]
assert lower["WFAdjustOperation"] == "Subtract" and lower["WFDuration"]["Value"] == {"Unit":"hr","Magnitude":"720"}
assert window["Values"]["AnotherDate"]["Value"]["OutputUUID"] == source(by_id[daily["day"]][1]["WFDate"]["Value"])
guard, = [p for name,p in actions if name == "conditional" and p.get("WFConditionalActionString") and
          p["WFInput"]["Variable"]["Value"].get("OutputUUID") == weight_data["day"]]
assert guard["WFCondition"] == 4 and source(guard["WFConditionalActionString"]["Value"]) == daily["day"]
branch = [i for i,(_,p) in enumerate(actions) if p.get("GroupingIdentifier") == guard["GroupingIdentifier"]]
assert branch[1] < actions.index(("downloadurl",weight_post)) < branch[2]
assert branch[0] < next(i for i,(n,p) in enumerate(actions) if n=="appendvariable" and p["WFVariableName"]==fields_var) < branch[1]

# Never accept just the day or an empty value. Check the signed patterns,
# including both delimiters of a multi-interval JSON string.
def encoded(**values):
    return json.dumps(dict(day="2026-12-16",**values),separators=(",",":"))


for invalid in [encoded(),encoded(steps=""),encoded(weight_kg=" "),encoded(sleep_ranges=""),
                encoded(steps="1,200"),encoded(steps="12.5"),encoded(unknown="1")]:
    assert not valid_day.search(invalid) and not valid_weight.search(invalid)
assert valid_weight.search(encoded(weight_kg="65.25")) and not valid_weight.search(encoded(steps="123"))
sleep = "2026-12-15 22:00|2026-12-16 01:00\n2026-12-16 01:15|2026-12-16 06:00"
assert by_id[daily["sleep_ranges"]][1]["WFTextCustomSeparator"]==r"\n"
for k in list(daily)[1:]:
    assert valid_day.search(encoded(**{k:sleep if k=="sleep_ranges" else "60"})),k
assert valid_day.search(encoded(steps="0",sleep_ranges=sleep,deep_min="30.5"))

for metric_name in set(daily)-{"day","sleep_ranges"}:
    # Exercise the actual replacements from the signed file, including mixed
    # thousands/decimal separators and real zeroes.
    decimal = by_id[daily[metric_name]][1]
    grouping = by_id[source(decimal["WFInput"]["Value"])][1]
    rounding = by_id[source(grouping["WFInput"]["Value"])][1]
    assert rounding["WFRoundTo"]==("Integer" if metric_name=="steps" else "Hundredths")
    for value,expected in [("",""),("0","0"),("1,234","1234"),("1.234,56","1234.56"),
                           ("1,234.56","1234.56"),("1\u202f234,5","1234.5")]:
        for action in [grouping,decimal]:
            value = re.sub(action["WFReplaceTextFind"],action["WFReplaceTextReplace"],value)
        assert value==expected
print("PASS exact POST body guards, no date-only uploads, partial days, zero and sleep intervals")

# A generic Dictionary Value compared with a literal imported as an incomplete If on iPhone.
assert not any(name in {"getvalueforkey","openapp","openurl","ask","choosefrommenu","choosefromlist"}
               for name,_ in actions)
for kind,p in actions:
    if kind == "format.date":
        assert p["WFDateFormatString"] == p["WFDateFormat"] != "Custom"
    if kind == "conditional" and p["WFControlFlowMode"] == 0:
        if p["WFCondition"] in (4,5):
            assert p["WFConditionalActionString"]
            assert by_id[p["WFInput"]["Variable"]["Value"]["OutputUUID"]][0] in {"gettext","format.date"}
        elif p["WFCondition"] in (0,1,2,3):
            assert p["WFNumberValue"]
        else:
            assert p["WFCondition"] in (100,101)


def response_notices(request, reply):
    """Run the signed response branch with a synthetic HTTP response, without calling Supabase."""
    start = actions.index(("downloadurl",request))
    values = {request["UUID"]:reply}
    active, stack, notices = True, [], []
    for name,p in actions[start+1:]:
        if name == "conditional":
            if p["WFControlFlowMode"] == 0:
                stack.append(active)
                assert p["WFCondition"] in (100,101)
                if active:
                    present = bool(values[p["WFInput"]["Variable"]["Value"]["OutputUUID"]])
                    active = present == (p["WFCondition"] == 100)
            elif p["WFControlFlowMode"] == 1:
                active = stack[-1] and not active
            else:
                active = stack.pop()
        elif not active:
            continue
        elif name == "gettext":
            values[p["UUID"]] = values[source(p["WFTextActionText"]["Value"])]
        elif name == "text.match":
            result = re.search(p["WFMatchTextPattern"],values[source(p["text"]["Value"])],re.I)
            values[p["UUID"]] = result[0] if result else ""
        elif name == "notification":
            body = p["WFNotificationActionBody"]
            if isinstance(body,dict):
                value = body["Value"]
                ref, = value["attachmentsByRange"].values()
                body = value["string"].replace("\ufffc",values[ref["OutputUUID"]])
            notices.append(body)
        elif name in ("exit","setvariable"):
            break
        else:
            raise AssertionError(name)
    return notices


for request in (weight_post,post):
    for reply in ['{"ok":true,"day":"2026-12-16"}','{\n "ok" : true\n}', '{"ok":1}']:
        notices = response_notices(request,reply)
        assert not notices if request is weight_post else len(notices)==1 and "已同步" in notices[0]
    for reply,expected in [
        ('{"code":"42501","details":null,"hint":null,"message":"Invalid device token"}',"拒绝"),
        ('{"code":"42501","message":"permission denied"}',"42501"),
        ('{"code":"P0001","message":"No health values"}',"未收到有效指标"),
        ('{"message":"noHealthValues"}',"未收到有效指标"),
        ('{"code":"P0001","message":"Use yyyy-MM-dd"}',"Use yyyy-MM-dd"),
        ('{"code":"P0001","message":"Invalid number for steps"}',"Invalid number for steps"),
        ('{"message":"Invalid sleep range"}',"Invalid sleep range"),
        ('{"code":"PGRST202","details":"private"}',"PGRST202"),
        ('{"ok":false,"message":"private"}',"未收到成功确认"),
        ("<html>private</html>","未收到成功确认"), ("","未收到成功确认")
    ]:
        notices = response_notices(request,reply)
        assert len(notices)==1 and expected in notices[0] and "private" not in notices[0], notices
print("PASS both upload response branches: success, invalid token, permissions, date, metrics, sleep and unknown errors")


def simulate(paste):
    values = {actions[0][1]["UUID"]: paste}
    for i, (name, p) in enumerate(actions[1:], 1):
        if name == "date":
            return values[source(headers["x-health-token"])]
        if name == "text.replace":
            assert p["WFReplaceTextRegularExpression"] and p["WFReplaceTextCaseSensitive"]
            replacement = p["WFReplaceTextReplace"].replace("$1", r"\g<1>")
            values[p["UUID"]] = re.sub(p["WFReplaceTextFind"], replacement,
                                       values[source(p["WFInput"]["Value"])])
        elif name == "conditional" and p["WFControlFlowMode"] == 0:
            assert p["WFCondition"] == 101
            if not values[p["WFInput"]["Variable"]["Value"]["OutputUUID"]]:
                assert actions[i+1][0] == "notification" and actions[i+2][0] == "exit"
                return None
    raise AssertionError("Missing collection stage")


token = "0123456789abcdef" * 4
legacy = json.dumps(dict(url=post["WFURL"], apikey=key, token=token), separators=(",", ":"))
for sample in [token, " \n" + token + "\r", token[:32] + "\u200b" + token[32:],
               legacy, legacy.replace('"', '”'), legacy.replace(post["WFURL"], "https://test.invalid")]:
    assert simulate(sample) == token
for sample in ["", " \n", "{}", key, token[:-1], token+"a", token[:-1]+"z", token+token, legacy+legacy]:
    assert simulate(sample) is None
print("PASS signed file and ZIP, setup question, token and legacy inputs, rejected inputs, fixed upload and 11 metrics")
