# Stakeholder Day · floor-5 tour film

Frame-by-frame recorder for the 3D site `stakeholder.html` (this repo). It films the live scene — the same
models, people, mascots (พี่ยอดน้ำ & น้องสายน้ำ) and booth graphics visitors see — with cinematic camera moves,
Thai titles and a score arranged from the site's own music, then assembles a 1080p30 MP4.

## How it works
- `rec/vt.js` — virtual clock: after the page loads, time, animation frames, timers and CSS animations only
  advance when the recorder steps them, so every frame is exact no matter how slow rendering is.
- `rec/engine.js` — opens the site from a local server, serves the Google Fonts locally (`@fontsource`), enters floor 5.
- `rec/director.js` — the shot list (13 scenes, cut on the music's bars at 104 BPM): camera rigs (key-framed
  Catmull-Rom moves, a gimbal "follow the guides" rig that cranes up when the guides crowd the lens), lower thirds,
  title and end cards. Uses the site's `st.dirCam` hook.
- `rec/rec.js` — records one scene to H.264 (graded: light contrast/saturation S-curve).
- `music/score.js` — renders the score offline (OfflineAudioContext) bar-aligned to `rec/scenes.json`.
- `assemble.sh` — joins scenes (stream copy) and lays the loudness-normalised score (−16 LUFS).

## Run
```bash
npm install                                   # fonts
(cd .. && python3 -m http.server 8811 &)      # serve the site (this folder lives inside FRCfirebase)
cd rec && ./render.sh open aerial arrive reg award corridor partner pcrane north workshop aud map end
cd .. && ./assemble.sh out/Stakeholder_Day_Tour.mp4
```
Preview stills without a full render: `node rec/rec.js corridor /tmp/st --stills 60,300`.
A full render is ~3.4 s per frame on a 2-core CPU-only machine (software WebGL), ~5 h for the whole film.
