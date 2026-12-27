# Chai Lover — Daily Chai Counter, Streak & Health Tracker

**Chai Lover is a free daily chai counter and tea tracker for chai lovers in India.** Count every cup of cutting, ginger, cardamom or masala chai with one tap, keep your chai streak, and use the built-in caffeine tracker to see what your daily chai is doing to your body — all in your browser, with no login and nothing uploaded.

**Live demo:** https://riteshmallcodes.github.io/ChaiLover/

![Chai Lover — daily chai counter with a steaming kulhad, 15-cup daily limit and health view](public/og-image.png)

## Features

- **One-tap counter with a 15-cup daily limit** — a big `+1 Chai` button, four chai types counted separately, and a hard stop at 15 cups so the fun never turns into a sleepless night
- **Ten-second kulhad pour** — every counted chai plays a transparent full-screen animation with sound: the brass kettle tilts and streams chai into a mitti ka kulhad, the kettle leaves, and the full steaming kulhad bobs down out of the screen towards you. Touches do nothing while it plays; after ten seconds the page is normal again. "Baad mein chai thandi ho jati hai" plays over the pour, time-fitted from its ~11 seconds to exactly ten with pitch preserved, while the background music ducks underneath
- **Daily titles and goal** — from *Just Started* to *Chai Legend*, with a progress bar towards your own daily goal
- **Health view** — estimated caffeine, sugar and calories for today based on your cup size and sugar choice, plus what 1–2, 3–4, 5–7 and 8+ cups generally do to sleep, stomach, heart and hydration, with a "You are here" marker
- **Shareable receipt image** — a clean thermal-style receipt PNG (1080px wide) with your name, cups, total, title and streak; share it straight to WhatsApp or Instagram, or download it
- **Customize** — your name, daily goal, price per chai, sugar level, cup size, tap sounds, theme, and background music
- **Background music** — "Meri Chai Ki Tapri Pe" on loop (the default), plus Silent and four synthesized ambience scenes (Rainy Tapri, Morning Raga, Lo-fi Evening, Street Sounds), with volume control; it only plays when you ask
- **Animated tapri scene** — brass kettle on a blue flame, steaming clay kulhad, string lights, rain and evening modes, drawn on canvas at 60fps with no image assets
- **Streaks and stats** — today, last 7 days, this month and all-time totals, plus a 7-day bar graph
- **Dark and light themes** — slate surfaces, chai amber accent, hairline borders; follows your system preference
- **Chai Leaderboard** — a podium for today's top three, streak flames and your own highlighted row. Share your score link (WhatsApp / copy / system share) and a friend who opens it lands on your board, and you on theirs; ranking is by today's cups, and yesterday's score sinks greyed-out below so it never poses as today's. Only real friends, no fake users
- **Global leaderboard ready** — point `src/lib/leaderboardConfig.js` at a free Supabase project and run `supabase/leaderboard.sql` there, and the same board becomes a true global leaderboard: one anonymous row per browser, public reads, writes only through a validating RPC (count capped at 15, nobody can edit anyone else's row). Until then the share-link board runs as the fallback
- **Private by design** — counts are saved in `localStorage` on your device. No login, no tracking; the only thing that ever leaves the browser is the leaderboard score you choose to share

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
npm test        # unit tests for the limit, streaks, totals, health, settings and leaderboard
npm run build   # production build into docs/ for GitHub Pages
```

## Tech stack

React 18, Vite, Tailwind CSS, Canvas 2D, WebAudio. No backend and no external assets.

## License

MIT

---

*Topics: chai counter · chai tracker · daily chai · tea counter · chai streak · caffeine tracker · localStorage · React · Vite · India · fun*
