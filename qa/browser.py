"""Browser walkthrough for a temporary empty instance, using only synthetic data."""

import os, tempfile, subprocess, socket, secrets, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = Path.cwd()
with tempfile.TemporaryDirectory() as temp:
    pwd = secrets.token_urlsafe(16)
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    url = f"http://127.0.0.1:{port}"
    proc = subprocess.Popen(
        ["node", "server.mjs"],
        cwd=BASE,
        env=dict(os.environ, MAKOR_DATA=temp, PORT=str(port)),
    )
    try:
        for _ in range(35):
            try:
                with urllib.request.urlopen(url, timeout=1):
                    break
            except Exception:
                time.sleep(0.1)
        with sync_playwright() as pw:
            b = pw.chromium.launch(
                **(
                    {"executable_path": os.environ["BROWSER"]}
                    if "BROWSER" in os.environ
                    else {}
                )
            )
            errors = []
            for full in (True, False):
                p = b.new_page(viewport={"width": 1340 if full else 390, "height": 900})
                p.on("pageerror", lambda err: errors.append(str(err)))
                p.on("dialog", lambda d: d.accept())
                p.set_default_timeout(10000)

                def field(form, name):
                    return p.locator("#" + form + ' [name="' + name + '"]')

                def act(a, id=None):
                    p.locator(
                        'button[data-act="'
                        + a
                        + '"]'
                        + ('[data-id="' + str(id) + '"]' if id != None else "")
                    ).first.click()

                def submit(form):
                    p.locator("#" + form + " [type=submit]").click()

                def shot(name):
                    if "SHOT" in os.environ:
                        p.screenshot(
                            path=str(
                                Path(os.environ["SHOT"]) / (name + str(full) + ".png")
                            ),
                            full_page=True,
                        )

                def check():
                    assert p.evaluate("document.body.scrollWidth<=window.innerWidth"), (
                        p.url
                    )
                    assert not errors, errors

                if full:
                    p.goto(url)
                    field("access", "password").fill(pwd)
                    field("access", "repeat").fill(pwd)
                    submit("access")
                else:
                    p.goto((BASE / "Makor-Demo-HE.html").as_uri())
                p.locator(".caseRow").first.wait_for()
                check()
                assert p.locator(".caseRow").count() == 6
                p.locator(".fact").filter(has_text="בחדר 204").click()
                p.locator("#citation .hit").wait_for()
                assert p.locator("#citation mark").inner_text() == "בחדר 204"
                act("clearQuote")
                act("quote", 0)
                assert p.locator("#citation").inner_text().strip()
                act("new")
                field("new", "text").fill(
                    "בבית ספר שקד המקרן תקין. בחדר 345 המקרן לא עובד מאז הבוקר."
                )
                submit("new")
                p.locator(".caseTitle").filter(has_text="שקד").wait_for()
                source = p.locator("#originalText").inner_html()
                assert "המקרן תקין." in source and "<mark>המקרן</mark> לא עובד" in source
                if full:
                    # Previously saved records contain text and quotes without offsets.
                    def legacy_state(route):
                        response = route.fetch()
                        payload = response.json()
                        for case in payload["state"]["cases"]:
                            for fact in case["analysis"]["facts"]:
                                fact.pop("start", None)
                                fact.pop("quoteStart", None)
                        route.fulfill(response=response, json=payload)

                    p.route("**/api/state", legacy_state, times=1)
                    p.reload()
                    p.locator("#originalText").filter(has_text="345").wait_for()
                    assert "<mark>המקרן</mark> לא עובד" in p.locator("#originalText").inner_html()
                p.locator(".fact").filter(has_text="המקרן").first.click()
                assert p.locator("#originalText mark").inner_text().startswith("בחדר 345")
                act("decide")
                field("decision", "routeId").select_option("facilities")
                field("decision", "note").fill("נדרש טיפול במחבר בקיר")
                field("decision", "reviewed").check()
                submit("decision")
                p.locator(".decision").filter(has_text="במחבר").wait_for()
                act("reopen")
                p.locator('[data-act="wait"]').wait_for()
                act("wait")
                field("decision", "note").fill("האם יש מקרן חלופי?")
                field("decision", "reviewed").check()
                submit("decision")
                p.locator(".decision").filter(has_text="חלופי").wait_for()
                act("append")
                field("append", "text").fill("יש מקרן חלופי בחדר המורים.")
                submit("append")
                p.locator("#originalText").filter(has_text="המורים").wait_for()
                act("page", "book")
                if full:
                    # Hold one real local answer until the user changes the question.
                    pending = []
                    p.route("**/api/ask", lambda route: pending.append(route), times=1)
                    act("example")
                    submit("ask")
                    p.locator("#busy").wait_for()
                    field("ask", "question").fill("שאלה אחרת")
                    pending.pop().continue_()
                    p.locator("#busy").wait_for(state="hidden")
                    assert field("ask", "question").input_value() == "שאלה אחרת"
                    assert p.locator("#results").inner_text() == ""
                p.locator('[data-act="example"]').nth(1).click()
                submit("ask")
                p.locator(".evidence").filter(has_text="ההסעות").wait_for()
                field("ask", "question").fill("שאלה חדשה")
                assert p.locator("#results").inner_text() == ""
                p.locator('[data-act="example"]').nth(1).click()
                submit("ask")
                p.locator(".evidence").wait_for()
                act("example")
                assert p.locator("#results").inner_text() == ""
                submit("ask")
                p.locator(".evidence").wait_for()
                shot("book")
                check()
                act("doc")
                p.locator("dialog .hit").filter(has_text="כיתת מחשבים").wait_for()
                act("close")
                act("rate", "yes")
                field("feedback", "baseline").fill("120")
                submit("feedback")
                p.locator("#results .teal").wait_for()
                field("ask", "question").fill("איפה מוצאים את לוח חיסוני החורף?")
                submit("ask")
                p.get_by_text("לא נמצאה תשובה מבוססת", exact=True).wait_for()
                assert p.locator(".evidence").count() == 0
                act("page", "chart")
                p.get_by_text("בחיפוש ידני", exact=False).wait_for()
                check()
                with p.expect_download() as ev:
                    act("csv")
                assert ev.value.suggested_filename == "Makor-metrics.csv"
                act("page", "files")
                act("addDoc")
                field("addDoc", "title").fill("השאלת ציוד מוזיקלי")
                field("addDoc", "body").fill(
                    "להשאלת פסנתר חשמלי יש לפנות לרכזת המוזיקה עד יום ראשון.\n\nאין להוציא ציוד ללא אישור."
                )
                submit("addDoc")
                p.locator("#modalTitle").filter(has_text="השאלת").wait_for()
                act("approveDoc")
                p.locator("#modal").wait_for(state="hidden")
                act("page", "book")
                field("ask", "question").fill("למי פונים להשאלת פסנתר חשמלי?")
                submit("ask")
                p.locator(".evidence").filter(has_text="המוזיקה").wait_for()
                act("page", "settings")
                check()
                shot("admin")
                if full:
                    fake = secrets.token_urlsafe(28)
                    field("key", "key").fill(fake)
                    field("key", "cloud").check()
                    submit("key")
                    p.get_by_text("זמין", exact=True).wait_for()
                    assert fake not in p.content()
                    act("staff")
                    field("staff", "current").fill(pwd)
                    st = secrets.token_urlsafe(16)
                    field("staff", "password").fill(st)
                    field("staff", "repeat").fill(st)
                    submit("staff")
                    p.locator("#modal").wait_for(state="hidden")
                    act("page", "files")
                    act("docFilter", "draft")
                    assert p.locator(".docRow").count() == 0
                    act("logout")
                    field("access", "role").select_option("staff")
                    field("access", "password").fill(st)
                    submit("access")
                    p.locator(".caseRow").first.wait_for()
                    assert p.locator('button[data-id="settings"]').count() == 0
                    act("page", "files")
                    assert p.locator('[data-act="docFilter"].on').get_attribute("data-id") == "approved"
                    assert p.locator(".docRow").count() == 5
                    act("page", "inbox")
                    act("new")
                    assert not field("new", "cloud").is_checked()
                    act("close")
                    act("select", "1006")
                    act("more")
                    assert p.locator('[data-id="gemini"]').count() >= 1
                    act("close")
                check()
                print("PASS", "server, desktop" if full else "standalone, mobile")
                p.close()
            b.close()
    finally:
        proc.terminate()
        proc.wait()
