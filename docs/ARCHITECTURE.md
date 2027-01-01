[מדריך בעברית](../README.md) · [English overview](README.en.md) · [Security](../SECURITY.md)

# Architecture and development

Makor has two execution modes. The local server and the standalone HTML demo share the same request and retrieval logic. The demo replaces persistence and authentication with an in-memory, synthetic workspace. It contains no Gemini client.

```mermaid
flowchart TD
    UI["Hebrew UI"] --> Mode{"Execution mode"}
    Mode -->|Demo| Temp["In-memory examples"]
    Mode -->|Local server| Session["Session, role and request checks"]
    Session --> Data["Encrypted SQLite snapshot"]
    Session --> Review["Request and document operations"]
    Temp --> Review
    Review --> Local["Local triage or approved-section retrieval"]
    Local -->|Local result| Staff["Staff review"]
    Local -->|Server, enabled and confirmed| AI["Gemini structured output"]
    AI --> Verify["Check destination and literal evidence"]
    Verify --> Staff
```

## Data flow

| Area | Entry point | Invariant |
| --- | --- | --- |
| Request analysis | [engine.mjs](../engine.mjs) | Normalization helps locate words. Extracted values refer back to the original text. |
| Procedure retrieval | [policy.mjs](../policy.mjs) | Only approved versions are eligible. Source IDs and paragraph numbers stay attached to each result. |
| State transitions | [common.mjs](../common.mjs) | The suggestion stays separate from the employee's decision. Review operations check the request revision. |
| Optional model | [gemini.mjs](../gemini.mjs) | The server submits bounded, structured tasks. Model output cannot directly change a record or contact anyone. |
| Server and storage | [server.mjs](../server.mjs) | The HTTP listener binds to loopback. Writes check the snapshot revision to reject stale updates. |
| Browser | [public/app.js](../public/app.js) | Staff can inspect, amend and approve. The server enforces roles independently of displayed controls. |

### A request from intake to review

The server checks the input, suppresses exact duplicates after whitespace normalization and runs local analysis. Competing topics can produce several candidate destinations. Urgent and multi-topic findings receive conservative treatment when model and local results are combined.

If the employee requests Gemini, the application checks the requested destination against the configured list. A returned fact must have a literal quote from the request and its value must occur in that quote. This checks provenance only. An invalid remote result leaves a new request with a labeled local analysis. Failed reanalysis preserves the previous result.

A reviewer can record a destination, ask for clarification or reopen an earlier decision. Additional text preserves the original request, records the previous decision and starts a local review. Rerouting requires an explanation. No action in this flow delivers a message to a third party.

### A question about approved procedures

[sectionsOf](../policy.mjs) splits a document on blank lines and limits long paragraphs to 1,200 characters. Always preserve official clause numbers in the imported text. The displayed section number identifies an imported passage. An approval replaces the current approved version with exactly the same title.

The local matcher considers Hebrew variants, synonyms, heading and paragraph overlap, numbers and negation. It returns up to six sections. A local search displays the leading passage. With an enabled model, Gemini selects up to three quotations. The application checks section references, literal matching and sentence boundaries. Missing evidence produces an abstention or marked local matches for review. A valid quotation can still omit a relevant exception elsewhere in the document.

## Developer workflow

Use Node.js 24. Rebuild the standalone file after editing the browser, shared logic, routing or retrieval code. Edit [the operations manual](OPERATIONS.md) and [the pilot protocol](../PILOT.md) before regenerating the offline guide. Run commands from the repository root.

```sh
npm run check
node build-demo.mjs
python3 scripts/build_guide.py
git diff --exit-code -- Makor-Demo-HE.html START-HERE-HE.html
```

The last command detects changed generated files. When editing, inspect the resulting diff and commit the updated outputs with their sources. Python 3.10+ is needed for the guide and packaging. Use `python` if that is the command on your platform.

- `node --test` runs local unit and API tests with isolated temporary databases and simulated Gemini responses.
- `node evaluation.mjs --strict` checks 32 synthetic requests and 16 questions. Add `--json` to inspect individual fixture results.
- `node holdout.mjs --strict` shows the earlier vocabulary as a baseline and fails on regressions in the current dictionary. The 24 examples became regression cases after the first run.
- `python3 qa/browser.py` uses Python Playwright with Chromium. It launches an ephemeral local server, exercises administration and staff views, and checks the standalone layout on a mobile viewport. The script uses synthetic data and random credentials. An optional `BROWSER` environment variable selects a Chromium executable.

To set up the optional browser check in a Python virtual environment, run the following commands.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 qa/browser.py
```

## Distribution

```sh
python3 scripts/package.py
python3 scripts/package.py --runtime /path/to/node-runtime
```

The first command creates a source archive and checksum file in `dist/`. The second also builds the Windows x64 bundle. The runtime directory must contain `node.exe` from the [official Node.js 24.24.0 x64 distribution](https://nodejs.org/dist/v24.24.0/win-x64/node.exe) and its [LICENSE.txt](https://github.com/nodejs/node/blob/v24.24.0/LICENSE). The packager verifies the binary against the published [SHA-256 manifest](https://nodejs.org/dist/v24.24.0/SHASUMS256.txt). The repository omits the executable.

Packaging uses an explicit file list. Add new source paths to [scripts/package.py](../scripts/package.py) when needed. Review the output before sharing it. Never bundle a workspace database, key, log or exported report.
