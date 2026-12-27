# Chai Lover

Count your daily chai, keep a streak, and have a little fun. One tap for every cup — cutting, adrak, elaichi or masala — with a living tea-stall scene that reacts when you add a chai.

**Live demo:** https://riteshmallcodes.github.io/ChaiLover/

## Features

- **One-tap counter** — a big `+1 Chai` button with four chai types, each counted separately
- **Daily titles** — from *Just Started* to *Tapri Regular* to *Chai Pagal* as your count grows
- **Streaks and stats** — today, last 7 days, this month and all-time totals, plus a 7-day bar graph
- **Daily receipt** — an itemised slip with an editable price per chai, ready to share or copy
- **Animated tapri scene** — brass kettle on a blue flame, steaming kulhad, string lights, rain and evening modes, drawn on canvas at 60fps with no image assets
- **Synthesized sound** — kettle whistle, cup clink and coin sounds made with WebAudio, no audio files, with a mute toggle
- **Dark and light themes** — slate surfaces, chai amber accent, hairline borders; follows your system preference
- **Private by design** — everything is saved in `localStorage` on your device. No login, no backend, no tracking

## How it works

Your counts are stored per calendar day in `localStorage`. At midnight a new day starts at zero while yesterday moves into the graph. Undo removes the most recent cup, and reset clears the history after asking first.

## Run locally

```bash
npm install
npm run dev
```

## Test and build

```bash
npm test        # unit tests for counting, streaks, totals, undo and reset
npm run build   # production build into docs/ for GitHub Pages
```

## Tech stack

React 18, Vite, Tailwind CSS, Canvas 2D, WebAudio. No backend and no external assets.

## License

MIT
