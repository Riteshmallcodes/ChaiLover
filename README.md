# Chai Lover — Daily Chai Counter, Streak & Health Tracker

**Chai Lover is a free daily chai counter and tea tracker for chai lovers in India.** Count every cup of cutting, ginger, cardamom or masala chai with one tap, keep your chai streak, and use the built-in caffeine tracker to see what your daily chai is doing to your body — all in your browser, with no login and nothing uploaded.

**Live demo:** https://riteshmallcodes.github.io/ChaiLover/

![Chai Lover — daily chai counter with a steaming kulhad, 15-cup daily limit and health view](public/og-image.png)

## Features

- **One-tap counter with a 15-cup daily limit** — a big `+1 Chai` button, four chai types counted separately, and a hard stop at 15 cups so the fun never turns into a sleepless night
- **Daily titles and goal** — from *Just Started* to *Chai Legend*, with a progress bar towards your own daily goal
- **Health view** — estimated caffeine, sugar and calories for today based on your cup size and sugar choice, plus what 1–2, 3–4, 5–7 and 8+ cups generally do to sleep, stomach, heart and hydration, with a "You are here" marker
- **Shareable receipt image** — a clean receipt-card PNG (1080px wide) with your name, cups, total, title and streak; share it straight to WhatsApp or Instagram, or download it. Receipts without a photo take one of twenty built-in designs at random
- **Photo on your receipt** — after each chai a small camera opens; take a photo with your chai or pick one from the gallery, and it fills the whole receipt card behind a cinema-style gradient, all in your browser. The photo is never uploaded, and closing the camera makes the receipt without a photo
- **Customize** — your name, daily goal, price per chai, sugar level, cup size, tap sounds, theme, and background music
- **Background ambience** — five options (Silent, Rainy Tapri, Morning Raga, Lo-fi Evening, Street Sounds) synthesized with WebAudio, no audio files, with volume control; it only plays when you ask
- **Animated tapri scene** — brass kettle on a blue flame, steaming clay kulhad, string lights, rain and evening modes, drawn on canvas at 60fps with no image assets
- **Streaks and stats** — today, last 7 days, this month and all-time totals, plus a 7-day bar graph
- **Dark and light themes** — slate surfaces, chai amber accent, hairline borders; follows your system preference
- **Private by design** — everything is saved in `localStorage` on your device. No login, no backend, no tracking

## How it works

Your counts are stored per calendar day in `localStorage`. At midnight a new day starts at zero while yesterday moves into the graph. The counter stops at 15 cups a day; older data above the limit is capped to 15. Undo removes the most recent cup, and reset clears the history after asking first.

Health numbers are estimates: a small cutting glass counts as about 30 mg of caffeine, a regular cup 45 mg and a large mug 70 mg; one teaspoon of sugar is about 4 g. General information only, not medical advice.

## Run locally

```bash
npm install
npm run dev
```

## Test and build

```bash
npm test        # unit tests for the limit, streaks, totals, health and settings
npm run build   # production build into docs/ for GitHub Pages
```

## Tech stack

React 18, Vite, Tailwind CSS, Canvas 2D, WebAudio. No backend and no external assets.

## License

MIT

---

*Topics: chai counter · chai tracker · daily chai · tea counter · chai streak · caffeine tracker · localStorage · React · Vite · India · fun*
