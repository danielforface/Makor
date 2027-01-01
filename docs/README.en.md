[עברית](../README.md) · [Architecture and development](ARCHITECTURE.md) · [Security and privacy](../SECURITY.md) · [CI builds](https://github.com/danielforface/Makor/actions/workflows/ci.yml?query=branch%3Amain)

# Makor | Hebrew request triage and policy search

Makor helps municipal education teams decide where a request belongs and find the passage in an approved procedure that answers a question. The Hebrew interface shows each extracted detail in context. Staff review the recommendation, correct the destination if necessary and record their decision. Saving a review only updates the local workstation.

## Try the offline demo

[Download the standalone demo](https://github.com/danielforface/Makor/raw/refs/heads/main/Makor-Demo-HE.html) and open it in a modern browser. You can also choose **Download raw file** on [the file page](../Makor-Demo-HE.html). All six requests and four procedures are fictional. The demo works offline without a server, account or API key. Reloading the page resets the examples.

| Review a request | Check an approved procedure |
| --- | --- |
| [![Room 204 highlighted in the original projector report](triage.png)](triage.png) | [![An answer linked to section 1 of the fictional transport procedure](policy.png)](policy.png) |
| Inspect the original sentence before accepting the proposed destination. | Open the cited section to check conditions and exceptions. |

1. Select the projector issue. Click **בחדר 204** to see where the room number came from. Choose **בדיקה ואישור** to confirm the destination or record an override.
2. Open **שאלות על נהלים**, pick the second example about changing a bus stop and click **חיפוש תשובה**. Follow the citation. Section 1 explains how to apply. Section 2 adds a requirement for written approval before the change.
3. Try **איפה מוצאים את לוח חיסוני החורף?**. The demo library has no winter vaccination schedule, so the interface reports that it found no supported answer.

## Run the full application

**Portable Windows x64.** Sign in to GitHub and open a [successful main-branch run](https://github.com/danielforface/Makor/actions/workflows/ci.yml?query=branch%3Amain) that includes **Verify portable Windows package**. Download **Makor-bundles** under **Artifacts** while the build is retained. Extract the download, then extract the inner `*-Windows-x64.zip` in full. Launch `Start-Makor.cmd` with the `runtime` folder beside it.

**From source.** Install Node.js 24. The [source ZIP](https://github.com/danielforface/Makor/archive/refs/heads/main.zip) requires a local Node installation. The application uses only built-in Node modules, so you can skip `npm install`. If you already extracted the ZIP, run the last command in the directory containing `server.mjs`.

```sh
git clone https://github.com/danielforface/Makor.git
cd Makor
node server.mjs --open
```

Open [the local desk](http://127.0.0.1:4783), set an administrator password of at least 12 characters and choose whether to load the examples. The server listens on loopback and stores data under `data/` by default. The Windows and Unix launchers use per-user locations. Choose one startup method or set `MAKOR_DATA` to use the same private directory. Sign out and stop the server with `Ctrl+C` when finished.

## Optional Gemini analysis

The administrator can configure an API key and a model that supports structured output under **ניהול המערכת**. Run the connection and scenario checks using built-in examples, then enable cloud analysis and save. Each cloud operation requires a separate choice. Requests and relevant excerpts may be sent to Google. Automatic redaction is partial. Use synthetic data only.

The local engine extracts details and ranks approved passages. The application checks that every displayed quotation exists in its cited source. Staff still need to read surrounding clauses. See the [data flow and source map](ARCHITECTURE.md) for validation rules and fallback behavior.

## Validation and scope

Run `npm run check` for the unit, API and regression suites. Cloud tests use a simulated transport. The fixtures cover 56 requests and 16 policy questions, including ambiguous cases and questions outside the library. The extra 24 requests initially produced 22 matches. Vocabulary changes brought that set to 24 matches. These examples now serve as regression tests. Accuracy and time savings in municipal work remain unmeasured.

This single-workstation prototype has a shared staff account and no municipal integration. Use fictional examples only. Review [the security boundaries](../SECURITY.md) and [the pilot protocol in Hebrew](../PILOT.md) before planning a staff evaluation.
