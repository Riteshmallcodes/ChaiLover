# Chai Lover — Chai Counter, Streak Flame, Badges & Leaderboard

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
- **Snapchat-style streak flame** — a big flickering flame with your streak days; it dims in the evening with an hours-left warning if today's chai is still pending, one freeze per week auto-saves a missed day, milestones at 3/7/15/30/100 days celebrate with confetti, and your best streak is always remembered
- **Chai badges** — 14 clay-medal achievements (streaks, big days, ginger/masala devotion, morning and night chai, 50/100 kulhad clubs) on a badge shelf; unlocking one pops a celebration after the pour, and badges are shareable
- **Kulhad tap game** — 10 seconds of tapping the kulhad while chai splashes and the level rises; best score is saved, and a challenge link lets a friend try to beat your score
- **Streaks and stats** — today, last 7 days, this month and all-time totals, plus a 7-day bar graph
- **Kulhad design, dark and light** — one clay design language across the whole site: terracotta, cream and chai-amber, grain-textured kulhad cards with rounded rims, in both themes; follows your system preference
- **Chai Leaderboard** — a podium for today's top three, streak flames and your own highlighted row. Share your score link (WhatsApp / copy / system share) and a friend who opens it lands on your board, and you on theirs; ranking is by today's cups, and yesterday's score sinks greyed-out below so it never poses as today's. Only real friends, no fake users
- **Global leaderboard, GitHub as the server** — scores live in a separate data repo (`Riteshmallcodes/ChaiLover-data`): the site writes each player's one score file to its `scores` branch with a fine-grained token limited to that repo only, a GitHub Action sanitizes the files (count clamped 0–15, names cleaned, stale dates zeroed, top 200) into a clean `leaderboard.json` on `main`, and the site reads that. The token lives in `src/lib/leaderboardConfig.js` and is public by design — its only power is writing score files in the data repo, never the website code. Until the token is filled in, reading and the share-link board keep working; scores can take a few minutes to appear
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
