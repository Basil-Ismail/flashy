# PROTON ATLAS

> An interactive 3D Keplerian Developer Star Atlas that turns any GitHub username into a living orbital star system — complete with audio-reactive GLSL stellar shaders, AI-authored cosmic cartography, expressive single- and multi-speaker voice narration, and a one-click **Cinema Tour** camera director.

**Live Observatory:** [https://proton-atlas.cloud.run](https://proton-atlas.cloud.run) *(also active at [flashy-25rip66kqq-nw.a.run.app](https://flashy-25rip66kqq-nw.a.run.app))*  
**Default Sector:** [`?user=Basil-Ismail`](https://proton-atlas.cloud.run/?user=Basil-Ismail) (`PROTON CORE EXPANSE`)

---

## Highlights

- **Any GitHub Profile → 3D Star System** — Enter any handle (or click featured star systems `Basil-Ismail`, `torvalds`, `karpathy`, `yyx990803`) to warp across a hyperdrive starfield into a bespoke Keplerian galaxy.
- **Audio-Reactive GLSL Plasma Sun** — Custom 3D fractal noise vertex and fragment shaders with an additive Fresnel corona that breathes and flares in real time with the narrator's Web Audio FFT energy.
- **Language-Driven Planetary Archetypes** — Procedural offscreen-canvas textures transform repositories into **Forge Worlds** (`C`, `C++`, `Rust`), **Ionized Oceans** (`TypeScript`, `JavaScript`), **Bio-Terrestrial Worlds** (`Python`, `Jupyter`), **Cryo-Crystalline Worlds** (`Go`, `Shell`), **Solar Terracotta** (`HTML`, `CSS`, `Vue`), and **Amber Gas Giants** (`Docs & Notes`).
- **Gemini 3.8 Flash TTS Voice Logs** — Pre-baked high-fidelity studio recordings for featured galaxies, including **Dual-Host Comms** (`Nova` + `Orion`) tailored to Basil Ismail's Proton bio, 42 School C/C++ forge worlds, `NasaSpaceApp`, and `system-design-notes`.
- **One-Click Cinema Tour (`C`)** — Choreographs a widescreen `2.35:1`-style letterbox camera sequence synced to the voice log duration, gliding across the orbital plane and sweeping past the top three flagship planets.
- **Dynamic Constellation Filaments & Deep Links** — Toggle live orbital links between flagship and same-language worlds, click any planet to lock orbit and inspect telemetry, and share direct `?user=<handle>` links.

---

## Architecture

```mermaid
flowchart LR
    GH["GitHub REST API"] --> ENG["shared/cosmic-engine.js\nKeplerian Orbital Mapper"]
    ENG --> UI["Three.js + GLSL Shaders\nPost-Processing Bloom & Cinema Tour"]
    PRE["scripts/pregenerate-featured.mjs"] --> HELIUM["Gemini Helium\nStructured Cosmic Briefings"]
    PRE --> TTS["Gemini 3.8 Flash TTS\nSolo & Multi-Speaker WAVs"]
    HELIUM --> FEAT["public/featured/*.json"]
    TTS --> FEAT
    FEAT --> SRV["server.js (Express)\nCloud Run Service"]
    UI <--> SRV
    UI --> WA["Web Audio API\nFFT Visualizer + Ambient Drone"]
```

---

## Local Development

```bash
# Install dependencies
npm install

# Optional: regenerate featured Gemini briefings & TTS WAV tracks
export GEMINI_STUDIO_KEY="your-gemini-api-key"
npm run pregenerate

# Build production bundle
npm run build

# Start Express server on http://localhost:8080
npm start
```

> **Note:** On keyless public deployments, featured star systems (`Basil-Ismail`, `torvalds`, `karpathy`, `yyx990803`) play their pre-generated studio WAV logs instantaneously. For any custom GitHub username, visitors can either use the built-in voice fallback or supply an optional session-only key inside the **Observatory Audio Log** gear menu (kept strictly in browser memory).

---

## Built with Google Antigravity

This project was designed, built, verified, and shipped end-to-end with **Google Antigravity**:

1. **Orchestrated Plan & Execution** — Decomposed the 3D shader engine, isomorphic orbital math, pre-generation pipeline, Express server, and Cloud Run deployment into a tight execution plan.
2. **MCP-Grounded Gemini 3.8 SDK** — Verified current `@google/genai` Interactions API schemas (`gemini-helium` structured JSON output + `gemini-3.8-flash-tts` single/multi-speaker `speech_metadata`) directly against live documentation.
3. **Autonomous Browser QA** — Inspected rendered WebGL output, flagship callout clipping, planet close-ups, Dual-Host Comms switching, and Cinema Tour framing before shipping.
4. **Zero-Config Cloud Run Deploy** — Packaged and shipped directly to Google Cloud Run (`europe-west2`) with `--no-build` source upload and zero exposed API keys.

---

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `C` | Start / Exit Cinema Tour |
| `Space` | Play / Pause Observatory Audio Log |
| `Esc` | Exit Cinema Tour or close key popover |