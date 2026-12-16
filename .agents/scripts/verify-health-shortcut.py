"""Exercise the published shortcut's import-to-header path with synthetic data (pip install lzfse)."""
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
post, = [p for name, p in actions if name == "downloadurl"]
headers = {i["WFKey"]["Value"]["string"]: i["WFValue"]["Value"]
           for i in post["WFHTTPHeaders"]["Value"]["WFDictionaryFieldValueItems"]}
site = (root / "training-app.js").read_text(encoding="utf8")
key = re.search(r'const SUPABASE_PUBLISHABLE_KEY = "(sb_publishable_[\w-]+)"', site)[1]
assert headers["apikey"] == {"string": key}
assert post["WFURL"] == "https://bzzbdchqrvwdaenydoqm.supabase.co/rest/v1/rpc/health_ingest"
assert post["WFHTTPMethod"] == "POST"
assert len(post["WFJSONValues"]["Value"]["WFDictionaryFieldValueItems"]) == 14


def source(token_string):
    assert token_string["string"] == "\ufffc"
    return token_string["attachmentsByRange"]["{0, 1}"]["OutputUUID"]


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
print("PASS signed file and ZIP, setup question, token and legacy inputs, rejected inputs, fixed upload and 13 metrics")
