# Rakshasetu

A local, evidence-based IPsec capture analysis workbench built with Next.js, SQLite and Scapy.

## Run on Windows

Requires Node.js 24+, Python 3.11+ and npm.

```powershell
npm ci
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
npm run build
npm start
```

Open http://127.0.0.1:3000. Development: `npm run dev`.
The app binds to localhost. It is a single-user desktop workbench, not a public multi-user service.
Python uses `.venv/Scripts/python.exe` on Windows when available, otherwise `python`; override with `RAKSHASETU_PYTHON`.
`RAKSHASETU_DATA_DIR` selects an alternate directory for SQLite and uploaded files (useful for tests).
No remote fonts or cloud AI services are required. Uploaded traffic stays local.

## What works

- PCAP/PCAPNG upload, magic validation, configurable size limits, SHA-256 checksums and persisted processing errors.
- Streaming IPv4/IPv6 IKE, ESP and AH metadata parsing; UDP-encapsulated ESP and NAT keepalives are distinguished from IKE.
- IKE flows are grouped by endpoint pair and initiator SPI. ESP/AH flows use directional endpoints and SPI; no unsupported tunnel correlation is invented.
- IKEv2 SA_INIT response transform decoding with actual packet references. Offered proposals are not treated as selected algorithms.
- Deterministic checks for observed encryption, key length, integrity, PRF, DH group and IKEv1. Settings are a configurable local policy, not a claim of standards certification.
- Visible scope, unknown fields, truncated analysis, parser warnings and preserved policy snapshots.
- Baseline comparison of selected IKE transform sets for matching endpoint pairs.
- Packet evidence, capture/IP/SPI/finding search, genuine PDF summaries and JSON evidence bundles.
- Persistent settings, synthetic parser fixtures, and a hypothetical configuration simulator.
- Bounded local live capture with interface selection, stop control and progress polling. Captured packets are analysed when the bounded capture ends.
- Separate Random Forest traffic classifier and Isolation Forest anomaly detector training pipeline, held-out evaluation and safe JSON inference. No fabricated confidence or pretrained production model.

## Honest limitations

Full-tunnel security scores remain **unknown**. Observable IKE settings do not reveal encrypted CHILD_SA configuration, authentication method, PFS, configured lifetime or tunnel mode. Missing observations are never interpreted as a failure or a pass. IKEv1 payloads and fragmented packet reassembly are not implemented. ESP flows are not automatically correlated with IKE tunnels or rekeys.

The parser defaults to 1,000,000 packets and 10,000 flows, keeps bounded evidence samples, and reports truncation. Entropy is measured on up to 2,048 payload bytes per packet. Out-of-order timestamps are excluded from inter-arrival statistics. Flows are whole-capture groups, not idle-timeout sessions.

Synthetic lab PCAPs contain constructed IKE proposals and random ESP bytes. They test software behaviour; they are not encrypted live VPN sessions, trustworthy training data or evidence of model accuracy.

Existing database rows from the old engine are retained but marked **legacy/unverified**. Their old findings are hidden until reanalysis. Upload the original file if it is unavailable. Original files are not replaced. The database schema migration is additive.

## Live capture prerequisites

On Windows, install [Npcap](https://npcap.com/) from its official source with the capture permissions appropriate for your machine. Linux requires libpcap and capture permissions. The current machine did not have a working libpcap provider during verification, so physical network capture remains unverified here.

The Lab page requires an explicit interface and authorization acknowledgement. Each job is limited to 1-60 seconds, 100,000 packets and 50 MB. A 512-packet application queue bounds buffering; its dropped-packet count is shown. Kernel drops are reported as unavailable (never as zero). Only one live job runs per application process. Progress is polled; this is bounded capture followed by analysis, not rolling-window continuous monitoring. Run one local server process. Restarting it interrupts active jobs.

## Train real models

Collect independent labelled VPN scenarios in your controlled lab. Keep the VPN configuration and traffic-generator logs alongside each PCAP. Labels must come from that known configuration/generator, not guesses based on encrypted packets.

Copy `ml/manifest.example.json` and list your captures, scenario groups, traffic labels, `normal` flags and `labelSource`. Avoid near-duplicate scenarios across groups. At least six groups are required; more independent normal and anomalous scenarios are needed for credible evaluation. Every traffic class must be represented in the training split.

```powershell
.venv\Scripts\python.exe ml/export_dataset.py datasets/manifest.json datasets/features.csv
.venv\Scripts\python.exe ml/train.py datasets/features.csv ml/model.json --version lab-v1
```

The initial ML model operates on **directional ESP flow behaviour**, not encrypted content or cryptographic correctness. IKE retransmission/failure measurements are available in telemetry, but a separate negotiation model and cross-flow rekey correlation remain future work. Source IPs and absolute timestamps are excluded from the feature schema.

Training splits scenario groups into training, validation and test sets. Isolation Forest trains only on known-normal training rows; its threshold is calibrated on normal validation rows. Test metrics include macro F1, per-class precision/recall, confusion matrix, anomaly false-positive rate and inference time. Small or unrepresentative datasets do not establish production accuracy.

The model stores version, schema, feature order, classes, training date and metrics. JSON avoids executable pickle deserialization. Exported inference is checked against scikit-learn before a model is written. Review `ml/model.metrics.json` before using it. The app loads `ml/model.json` on new analysis; reanalyse existing captures to apply it. Classifier vote shares are uncalibrated, and top feature deviations are descriptive explanations, not SHAP or causal attributions. ML never replaces the cryptographic rule engine.

The same guarded workflow is available in **Lab & Models**. Select 6–100 completed non-demo captures, provide a unique independent scenario and known traffic class for each, identify known-normal scenarios, and record the label provenance. The app rejects demo data, duplicate scenario names, missing provenance and single-class datasets before invoking the grouped training and held-out validation pipeline.

No production model is bundled. The synthetic regression data is created in temporary directories and is not deployed.

## Local operations

The Settings page shows capture storage, recent audit activity and the number of local backups. **Create backup** writes a timestamped SQLite snapshot under `<data directory>/backups`. Create a backup before upgrades or bulk capture removal, and copy important backups to storage managed outside the application directory. The app does not automatically delete evidence; retention remains an explicit operator decision.

The HTTP surface is restricted to localhost, rejects cross-origin API requests, disables unnecessary browser capabilities and emits frame/content-type/referrer protections. If the application is ever exposed beyond one local operator, put it behind HTTPS and an authenticated reverse proxy, define analyst/viewer roles, move backups off-host, and add infrastructure-level request limits and monitoring.

## Verify

```powershell
npm run lint
npm test
.venv\Scripts\python.exe -m unittest discover -s tests -p 'test_*.py'
npm run build
```

For the API smoke test, start a separate instance with an empty test database:

```powershell
$env:RAKSHASETU_DATA_DIR = "$PWD\test-output\runtime"
npm start -- --port 3100
# In another terminal:
node tests/api-smoke.mjs
```

The smoke test creates synthetic captures only in that test instance and writes `test-output/assessment.pdf`. It checks uploads, invalid input, deterministic reanalysis, evidence, saved settings, JSON/PDF export, search, deletion and cross-origin request rejection. Never point it at production data.

Protocol references: [RFC 7296](https://www.rfc-editor.org/rfc/rfc7296.html) and [RFC 3948](https://www.rfc-editor.org/rfc/rfc3948.html).
