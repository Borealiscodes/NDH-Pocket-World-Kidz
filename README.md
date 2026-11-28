# 🏮🌿 NDH-Pocket-World-Kidz

**Altitude `A0–A1` Expressive Play Layer (NDH-External) • Zero-Dependency Soft Calculus Playground**

A calm, neurodivergent-friendly, offline-first interactive pocket world (`480×272` CLUT8 software framebuffer + `<= 780 Hz` low-pass WebAudio sanctuary) where children and curious learners explore **Soft Calculus** through direct touch, lantern light, and gentle sound—without timers, scores, or academic gatekeeping.

---

## 🧭 Architectural Lineage & Crosswalk

This repository implements the **Frontend Play Layer (`Altitude A0–A1`)** of the Deterministic Pocket World ecosystem while strictly honoring the **NDH-External Boundary**:

* **Governance & Trauma-Informed Safety:** [`serenity-spectral-playground/CHARTER_v1_0.md`](https://github.com) & [`Trauma-Informed-Systems-Design`](https://github.com)
* **Backend Safety Architecture & Compiled LaTeX Proofs (Appendices A–D):** [`Borealiscodes/omnispherepop/Tinkering`](https://github.com)
* **Acoustic Sanctuary Design (`<= 780 Hz` Low-Pass Filter):** [`Zen-Parable-Embodied-Voice-Edition`](https://github.com)

---

## 🧸 What's Inside This Micro-Sandbox

1. **Pip Comfort Presence (`A0` Anchor):** Appears first with a gentle breathing pulse, zero timers, zero "game over" states, and an optional `<= 780 Hz` low-pass filtered WebAudio tone that shifts softly with terrain slope.
2. **Lantern Slope Relief (*Soft Derivative* — *"How does this slope feel right here?"*):** Move Evelyn's oil lantern across weathered brick and cobblestone hills. Steep edges catch warm CLUT8 amber highlights (`Bank 1: 64..127`) while flat surfaces stay cool night slate (`Bank 0: 0..63`).
3. **Grain Zoom Slider (*Epistemic Honesty*):** Drag the step-width slider ($h \in \{1, 2, 4, 8, 16\}\text{ px}$) to see how a "smooth" hill is built out of discrete steps—and watch approximation error shrink as $h \to 1$.
4. **Peek Under the Hood (`A0` ↔ `A7` Experience Parallel):** Toggle between cozy play language (`A0`) and live `Q16.16` integer gradient telemetry (`A7`) backed by [Appendix B](https://github.com).

---

## 🚀 Zero-Dependency Quickstart

No build tools, bundlers, or external packages required:

```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

Open **`http://127.0.0.1:8080`** in any browser (desktop, tablet, or ARM64/Termux).
