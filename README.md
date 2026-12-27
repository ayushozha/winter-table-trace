# Table Trace

Compare two CSV headers, catch row-width errors and export a reviewable migration manifest without sending data off the device.

[Open Table Trace](https://winterlabs.srv1165436.hstgr.cloud/table-trace/) · [Watch the 29-second film](https://winterlabs.srv1165436.hstgr.cloud/table-trace/watch.html) · [Read the project notes](projects/table-trace/README.md)

[![Table Trace film poster](projects/table-trace/poster.jpg)](https://winterlabs.srv1165436.hstgr.cloud/table-trace/watch.html)

Built for [MoonBit Online Open Source Hackathon 2026–27](https://moonbitlang.github.io/Hackathon2026/). OpenAI Codex developed the project and tests at Ayush Ojha’s request. See the [full credits and limitations](projects/table-trace/README.md) for the methods, data and tools used.

## Run locally

Use Node.js 22 or newer and Python 3.12 from the repository root. The browser build uses Node's built-in modules.

```sh
npm test
npm run build
npm start
```

Open [the local app](http://127.0.0.1:8090/table-trace/). The server binds to loopback. The film streams from Winter Labs.

## Browser checks

In a Python virtual environment, run these commands after the build. The test starts its own server for desktop and mobile checks.

```sh
python -m pip install -r test/requirements.txt
python -m playwright install chromium
python test/flows.py table-trace
```

To test the hosted app and film playback, run `python test/flows.py table-trace --url https://winterlabs.srv1165436.hstgr.cloud --video`.

## Source and film

The [application source](projects/table-trace/) matches the [deployed project snapshot](https://github.com/ayushozha/winter-labs-2026/tree/6d59c5ad22a8490eae3e2682dff18a3dbb163e30/projects/table-trace/) byte for byte. The per-project build and test runner are adapted for this repository.

The [Motion Studio composition](https://github.com/ayushozha/winter-labs-2026/tree/6d59c5ad22a8490eae3e2682dff18a3dbb163e30/motion/table-trace) includes the creative brief and render checks. [Download the MP4](https://winterlabs.srv1165436.hstgr.cloud/films/table-trace.mp4). The film’s SHA-256 digest is `71a7db79f5abaf7b8bf4f16e1171c3ae5c6be787a94daaab6cbe9e9848213cd7`.
