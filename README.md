# Chai Lover — Daily Chai Counter, Streak & Health Tracker

**Chai Lover is a free daily chai counter and tea tracker for chai lovers in India.** Count every cup of cutting, ginger, cardamom or masala chai with one tap, keep your chai streak, and use the built-in caffeine tracker to see what your daily chai is doing to your body — all in your browser, with no login and nothing uploaded.

**Live demo:** https://riteshmallcodes.github.io/ChaiLover/

![Chai Lover — daily chai counter with a steaming kulhad, 15-cup daily limit and health view](public/og-image.png)

## Features

- **One-tap counter with a 15-cup daily limit** — a big `+1 Chai` button, four chai types counted separately, and a hard stop at 15 cups so the fun never turns into a sleepless night
- **Daily titles and goal** — from *Just Started* to *Chai Legend*, with a progress bar towards your own daily goal
- **Health view** — estimated caffeine, sugar and calories for today based on your cup size and sugar choice, plus what 1–2, 3–4, 5–7 and 8+ cups generally do to sleep, stomach, heart and hydration, with a "You are here" marker
- **Shareable receipt image** — a clean thermal-style receipt PNG (1080px wide) with your name, cups, total, title and streak; share it straight to WhatsApp or Instagram, or download it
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

## Free chai claim (₹10)

A limited number of new users can claim ₹10 for a free chai; the cap
and remaining count are not shown publicly. A first-time visitor
sees a transparent glass card with the mobile/UPI form and a close (×)
button; closing snoozes it for 7 days, claiming removes it for good on
that device. Tapping a form field first shows "Explore the full
website, then claim": a green % ring at the side tracks real exploring
(scroll depth + main sections seen + at least 25s with the tab visible,
so a fast scroll alone cannot finish), and at 100% the claim card
returns with the form unlocked. The explore gate is client-side — its
job is making people see the website; the server layers below are what
stop duplicate claims. Once the cap is reached the card, ring and form
all disappear and the site runs as normal.

One claim per person, enforced atomically in the database so a sixth claim
can never slip in. Anti-repeat layers, all server-side: unique mobile
number, unique UPI id, unique hashed device fingerprint (canvas/WebGL/
screen/timezone signals, so a new browser, incognito or cleared data on
the same device is still recognised), unique hashed IP, honeypot +
minimum fill time against bots, and a rate limit of 10 attempts per hour
per IP/fingerprint. Fingerprint and IP are stored only as SHA-256 hashes.
Claimed markers also live in localStorage, a cookie and IndexedDB.

Honest limit: without an account or KYC, no system can prove that a
brand-new phone with a new number and new UPI is the same human — that
looks like a new person to any website. These layers make repeat claiming
impractical for an ordinary person, which is the right level for a ₹10,
5-spot offer. Note the IP rule is strict: a second genuine person on the
same shared hostel/NAT IP will be blocked.

Setup (one time):

1. Run `supabase/chai_claims.sql` in the Supabase SQL editor.
2. Copy `.env.example` to `.env` and fill `VITE_SUPABASE_ANON_KEY`
   (the public anon key; row level security blocks all direct table
   access, only the claim functions are callable).
3. `npm run build` and publish `docs/` as usual.

Paying claims (manual, no gateway): open the Supabase dashboard →
Table Editor → `chai_claims`. Rows with `status = pending` are waiting.
Check the mobile/UPI look genuine, send ₹10 to the `upi_id` from any UPI
app, then set `status = paid` and `paid_at = now()`. Claim details are
never readable from the public website.

Note: there is no OTP check in this version, so verify each claim by eye
before paying. A payment gateway only makes sense if this grows far
beyond a handful of claims.

## Tech stack

React 18, Vite, Tailwind CSS, Canvas 2D, WebAudio, Supabase (claim RPC only).

## License

MIT

---

*Topics: chai counter · chai tracker · daily chai · tea counter · chai streak · caffeine tracker · localStorage · React · Vite · India · fun*
