# Project status — 25 September 2026

The project now implements an evidence-based offline analysis workflow, persistent policy settings, scoped cryptographic findings, packet evidence, configuration comparison, genuine PDF/JSON reports, bounded live-capture controls, and an evaluated model-training pipeline.

Random cryptographic profiles, fabricated packet references, synthetic fallbacks after parser failure and fake XGBoost/confidence claims have been removed from the active analysis path. Legacy records remain available but are explicitly unverified until reanalysis.

Verified: production build, TypeScript, lint, rule tests, parser tests, model-training/export parity tests, API upload-to-report flow, browser settings persistence and baseline drift display, PDF rendering.

External prerequisites remain:
- A real, labelled, independently grouped dataset is required to train and evaluate a production model. No such dataset was present.
- Npcap/libpcap is required for physical live capture. The current machine lacks a working provider.

Deliberate scope limits: unknown encrypted CHILD_SA settings, no IKEv1 payload decoding, no fragment reassembly, no automatic IKE/ESP/rekey correlation, no continuous rolling analysis, and no SHAP/XGBoost/PyTorch model. The initial training pipeline uses Random Forest and Isolation Forest on directional ESP flows. These are documented limitations, not completed features.

See README.md for setup, testing, training and capture instructions.
