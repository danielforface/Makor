from pathlib import Path
from html import escape
import re


def inline(s):
    s = escape(s)
    s = re.sub(
        r"\[([^\]]+)\]\((https://[^)]+)\)", r'<a rel="noreferrer" href="\2">\1</a>', s
    )
    s = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"`([^`]+)`", r'<code dir="ltr">\1</code>', s)
    return s


def section(f):
    out = []
    block = None
    in_table = False
    pre = False
    for line in Path(f).read_text(encoding="utf-8").splitlines() + [""]:
        if line.startswith("```"):
            out.append("</pre>" if pre else '<pre dir="ltr">')
            pre = not pre
            continue
        if pre:
            out.append(escape(line))
            continue
        item = re.match(r"^(\d+\. |\- )(.*)", line)
        if item:
            tag = "ul" if line.startswith("-") else "ol"
            if not block:
                out.append("<" + tag + ">")
                block = tag
            out.append("<li>" + inline(item[2]) + "</li>")
            continue
        if block:
            out.append("</" + block + ">")
            block = None
        if line.startswith("|") and line.endswith("|"):
            cells = [v.strip() for v in line[1:-1].split("|")]
            if all(re.fullmatch(r":?-{3,}:?", v) for v in cells):
                continue
            if not in_table:
                out.append("<table><thead><tr>")
                out.extend(f'<th scope="col">{inline(v)}</th>' for v in cells)
                out.append("</tr></thead><tbody>")
                in_table = True
            else:
                out.append("<tr>")
                out.extend(f"<td>{inline(v)}</td>" for v in cells)
                out.append("</tr>")
            continue
        if in_table:
            out.append("</tbody></table>")
            in_table = False
        if not line.strip():
            continue
        tag = "h1" if line.startswith("# ") else "h2" if line.startswith("## ") else "p"
        out.append("<" + tag + ">" + inline(line.lstrip("# ")) + "</" + tag + ">")
    return "\n".join(out)


guide = (
    """<!doctype html><html dir="rtl" lang="he"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>מקור · התחלה מהירה ומדריך הפעלה</title><style>
table{border-collapse:collapse;width:100%;margin:1em 0;break-inside:avoid}th,td{border:1px solid #cee1e1;padding:.4em .6em;text-align:start}th{background:#e6fbf3;color:#055c51}tbody tr:nth-child(even){background:#f4f8f8}pre{overflow:auto}
*{box-sizing:border-box}body{background:#f2f7f8;color:#203d49;font:17px/1.9 "Noto Sans Hebrew",Arial,sans-serif;margin:0}main{max-width:880px;margin:36px auto;padding:0 20px}article,header{padding:34px 42px;margin-bottom:24px;background:#fff;border:1px solid #d9e6e5;border-radius:20px}header{background:#103740;color:#fff}header strong{display:block;color:#80f5d7;font-size:18px}header h1{font-size:38px;line-height:1.2;color:white}nav{display:flex;gap:12px;flex-wrap:wrap}nav a{background:#e6fbf3;color:#055c51;font-size:15px;text-decoration:none;font-weight:bold;border-radius:10px;padding:8px 14px}h1,h2{line-height:1.5;letter-spacing:-.5px}h2{color:#047263;font-size:1.28em;border-top:1px solid #dfebed;padding-top:28px;margin-top:28px}li{margin:10px 0;padding-inline-start:5px}p,li{overflow-wrap:anywhere}code,pre{font-size:.92em;background:#edf6f6;border-radius:5px;padding:2px 5px;unicode-bidi:isolate}pre{padding:16px}a{color:#00695c}h1:first-child{margin-top:0}ol,ul{padding-inline-start:25px}li::marker{font-weight:bold;color:#027764}@media(max-width:570px){body{font-size:15px}article,header{padding:22px}header h1{font-size:29px}main{padding:0 10px;margin:12px auto}}@media print{body{background:white;font-size:11pt}header{display:none}article{border:none;padding:0}h1,h2{break-after:avoid}li{break-inside:avoid}}
</style><main><header><strong>מקור &nbsp; / &nbsp; מדריך הפעלה</strong><h1>מהפנייה אל המקור</h1><p>ב־Windows חלצו את החבילה, הפעילו את <bdi>Start-Makor.cmd</bdi> ובחרו סיסמת מנהל. בחבילה הניידת כלולה סביבת ההרצה. להפעלה מקוד המקור התקינו תחילה Node.js 24. להתרשמות מהירה אפשר לפתוח את ההדגמה בדפדפן.</p><nav><a href="Makor-Demo-HE.html">פתיחת הדגמה מקומית ←</a><a href="#guide">הגדרת המערכת</a><a href="#pilot">ניסוי עם צוותים</a></nav></header><article id="guide">"""
    + section("docs/OPERATIONS.md")
    + '</article><article id="pilot">'
    + section("PILOT.md")
    + "</article></main></html>"
)
Path("START-HERE-HE.html").write_text(guide, encoding="utf-8", newline="\n")
