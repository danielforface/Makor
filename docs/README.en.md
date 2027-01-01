[עברית](../README.md) · [Architecture](ARCHITECTURE.md) · [Security and privacy](../SECURITY.md)

# Makor | Hebrew request triage and policy search

Makor helps school staff decide where a request belongs and find the passage in an approved procedure that answers a question. The interface is in Hebrew, with a right-to-left layout. Staff can inspect each extracted detail in its original sentence, change the suggested destination and record why. Recording a decision does not send a message or create an external ticket.

## Try the offline demo

[Download the project](https://github.com/danielforface/Makor/archive/refs/heads/main.zip), extract it and open `Makor-Demo-HE.html` in a modern browser. The demo has six fictional requests and four example procedures. It keeps changes in memory until you reload the page. The demo needs no key, server or network access.

1. Select the projector issue. Click **בחדר 204** to highlight the room number in context.
2. Open **בדיקה ואישור** to confirm the destination or record an override.
3. Go to **שאלות על נהלים**, choose an example and run a search. The link below a passage opens the exact section of the approved version.

## Run the full application

Use Node.js 24. Application runtime dependencies come from Node's standard library.

```sh
git clone https://github.com/danielforface/Makor.git
cd Makor
node server.mjs --open
```

Open [the local desk](http://127.0.0.1:4783), set an administrator password of at least 12 characters and choose whether to load the examples. Start with synthetic content. The server listens on loopback and stores data under `data/` by default. The Windows and Unix launchers use per-user locations. Set `MAKOR_DATA` to use the same private directory across startup methods.

The full application adds persistent reviews, a shared staff login, editable routing destinations, procedure approval and versioning, and optional Gemini analysis. The system administrator can enter a key and run synthetic checks under **ניהול המערכת**. Each cloud operation requires a separate choice. Staff should read the context even when a quotation matches word for word.

## Validation and scope

Run `npm run check` to execute the unit, API and regression suites. Cloud tests use a simulated transport. The two fixture sets cover 56 requests and 16 policy questions, including ambiguous cases and abstentions. Developers used these examples to refine the rules. They cannot establish real-world accuracy.

This is a single-workstation prototype using synthetic examples. It has no official municipal integration and must not be used for emergency triage or confidential records. Review [the security boundaries](../SECURITY.md) and [the pilot protocol in Hebrew](../PILOT.md) before planning a staff evaluation.
