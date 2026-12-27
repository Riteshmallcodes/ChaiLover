import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import TapriCanvas from './components/TapriCanvas.jsx';
import {
  CHAI_TYPES,
  addChai,
  dateKey,
  dayTotal,
  emptyDay,
  lastSevenDays,
  moodFor,
  normalizeState,
  randomLine,
  receiptText,
  resetState,
  streak,
  titleFor,
  totals,
  undoChai,
} from './lib/chaiStore.js';
import { playChaiAdded, playClink } from './lib/sound.js';

const DATA_KEY = 'chai-lover:data:v1';
const SETTINGS_KEY = 'chai-lover:settings:v1';
const GITHUB_URL = 'https://github.com/Riteshmallcodes/ChaiLover';

function loadJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or full storage: the counter still works for this visit.
  }
}

function systemTheme() {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export default function App() {
  const [state, setState] = useState(() => normalizeState(loadJson(DATA_KEY, null)));
  const [settings, setSettings] = useState(() => ({
    theme: null, // null = follow system
    muted: false,
    rain: false,
    evening: false,
    price: 20,
    type: 'adrak',
    ...loadJson(SETTINGS_KEY, {}),
  }));
  const [today, setToday] = useState(() => dateKey());
  const [burstKey, setBurstKey] = useState(0);
  const [toast, setToast] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [line] = useState(() => randomLine());
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  );
  const toastTimer = useRef(null);

  const theme = settings.theme || systemTheme();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => saveJson(DATA_KEY, state), [state]);
  useEffect(() => saveJson(SETTINGS_KEY, settings), [settings]);

  // A new day should start a fresh count without a reload.
  useEffect(() => {
    const check = () => setToday((prev) => (prev === dateKey() ? prev : dateKey()));
    const id = window.setInterval(check, 30000);
    window.addEventListener('focus', check);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', check);
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const showToast = useCallback((message) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2600);
  }, []);

  const day = state.days[today] || emptyDay();
  const todayCount = dayTotal(day);
  const stats = useMemo(() => totals(state, today), [state, today]);
  const week = useMemo(() => lastSevenDays(state, today), [state, today]);
  const streakDays = useMemo(() => streak(state, today), [state, today]);
  const title = titleFor(todayCount);
  const price = Math.max(0, Math.round(Number(settings.price) || 0));
  const maxBar = Math.max(1, ...week.map((d) => d.total));

  const handleAdd = () => {
    setState((prev) => addChai(prev, settings.type, dateKey()));
    setToday(dateKey());
    setBurstKey((k) => k + 1);
    playChaiAdded(settings.muted);
  };

  const handleUndo = () => {
    setState((prev) => undoChai(prev));
    playClink(settings.muted);
    showToast('Last chai removed.');
  };

  const handleReset = () => {
    setState(resetState());
    setConfirmReset(false);
    showToast('All chai history cleared. Fresh kettle, fresh start.');
  };

  const shareReceipt = async () => {
    const text = receiptText(state, price, today);
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Chai Lover receipt', text });
        return;
      }
      throw new Error('no share');
    } catch (err) {
      if (err?.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(text);
        showToast('Receipt copied. Paste it anywhere.');
      } catch {
        showToast('Copy failed in this browser.');
      }
    }
  };

  const setSetting = (patch) => setSettings((prev) => ({ ...prev, ...patch }));

  return (
    <div className="min-h-screen">
      <Header
        theme={theme}
        onToggleTheme={() => setSetting({ theme: theme === 'dark' ? 'light' : 'dark' })}
      />

      <main className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
        {/* Hero */}
        <section className="grid items-center gap-6 pt-8 lg:grid-cols-[1fr_1.15fr] lg:pt-12">
          <div>
            <p className="eyebrow">Your daily chai counter</p>
            <h1 className="mt-3 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
              How many chai
              <br />
              today, <span style={{ color: 'var(--accent)' }}>Chai Lover?</span>
            </h1>
            <p className="mt-4 max-w-md text-base leading-relaxed" style={{ color: 'var(--muted)' }}>
              Tap once for every cup. Keep your streak alive, watch the week fill up,
              and take home a little receipt. No account, no fuss — it all lives in your browser.
            </p>
            <p className="mt-4 text-sm italic" style={{ color: 'var(--muted)' }}>
              “{line}”
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="#counter" className="btn-primary inline-flex min-h-[48px] items-center px-6 text-base">
                Count my chai
              </a>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noreferrer"
                className="btn-ghost inline-flex min-h-[48px] items-center px-6 text-base"
              >
                View source
              </a>
            </div>
            <dl className="mt-8 grid max-w-md grid-cols-3 gap-3 text-center">
              <div className="card px-2 py-3">
                <dt className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>Today</dt>
                <dd className="tabular font-display text-2xl font-bold">{stats.today}</dd>
              </div>
              <div className="card px-2 py-3">
                <dt className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>Streak</dt>
                <dd className="tabular font-display text-2xl font-bold">{streakDays}d</dd>
              </div>
              <div className="card px-2 py-3">
                <dt className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>All time</dt>
                <dd className="tabular font-display text-2xl font-bold">{stats.all}</dd>
              </div>
            </dl>
          </div>

          <div className="card overflow-hidden">
            <TapriCanvas
              rain={settings.rain}
              evening={settings.evening}
              burstKey={burstKey}
              reducedMotion={reducedMotion}
            />
            <div
              className="flex flex-wrap items-center gap-2 border-t px-4 py-3"
              style={{ borderColor: 'var(--border)' }}
            >
              <Toggle
                label="Rain"
                pressed={settings.rain}
                onClick={() => setSetting({ rain: !settings.rain })}
              />
              <Toggle
                label="Evening"
                pressed={settings.evening}
                onClick={() => setSetting({ evening: !settings.evening })}
              />
              <Toggle
                label={settings.muted ? 'Sound off' : 'Sound on'}
                pressed={!settings.muted}
                onClick={() => setSetting({ muted: !settings.muted })}
              />
              <span className="ml-auto hidden text-xs sm:block" style={{ color: 'var(--muted)' }}>
                The tapri reacts when you add a chai.
              </span>
            </div>
          </div>
        </section>

        {/* Counter */}
        <section id="counter" className="scroll-mt-24 pt-12">
          <p className="eyebrow">Today&apos;s counter</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight">One tap per cup</h2>

          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            <div className="card p-5 sm:p-6 lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>
                    Chai today
                  </p>
                  <p
                    key={todayCount}
                    className="pop tabular font-display text-7xl font-extrabold leading-none"
                    aria-live="polite"
                    aria-label={`${todayCount} chai today`}
                  >
                    {todayCount}
                  </p>
                </div>
                <div
                  className="w-full rounded-2xl border px-4 py-3 text-left sm:w-auto sm:text-right"
                  style={{ borderColor: 'var(--border)', background: 'var(--accent-soft)' }}
                >
                  <p className="font-display text-lg font-bold" style={{ color: 'var(--accent-strong)' }}>
                    {title.title}
                  </p>
                  <p className="max-w-[260px] text-xs leading-relaxed sm:ml-auto" style={{ color: 'var(--muted)' }}>
                    {title.line}
                  </p>
                </div>
              </div>

              <fieldset className="mt-6">
                <legend className="text-sm font-semibold">Which chai?</legend>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {CHAI_TYPES.map((type) => (
                    <button
                      key={type.id}
                      type="button"
                      className="chip min-h-[56px] px-3 py-2 text-left"
                      aria-pressed={settings.type === type.id}
                      onClick={() => setSetting({ type: type.id })}
                    >
                      <span className="block text-sm font-bold">
                        {type.label}
                        <span className="tabular ml-2 font-semibold" style={{ color: 'var(--accent-strong)' }}>
                          × {day[type.id]}
                        </span>
                      </span>
                      <span className="block text-[11px]" style={{ color: 'var(--muted)' }}>
                        {type.hint}
                      </span>
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleAdd}
                  className="btn-primary min-h-[60px] flex-1 px-8 font-display text-xl sm:flex-none sm:px-12"
                >
                  +1 Chai
                </button>
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={state.log.length === 0}
                  className="btn-ghost min-h-[48px] px-5"
                >
                  Undo
                </button>
                <p className="text-sm" style={{ color: 'var(--muted)' }} aria-live="polite">
                  {streakDays > 0
                    ? `${streakDays} day${streakDays === 1 ? '' : 's'} of chai in a row. Keep it brewing.`
                    : 'Add a chai to start your streak.'}
                </p>
              </div>

              <div className="mt-7 border-t pt-5" style={{ borderColor: 'var(--border)' }}>
                <p className="text-sm font-semibold">Today by type</p>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {CHAI_TYPES.map((type) => (
                    <div key={type.id} className="flex items-center gap-3 text-sm">
                      <span className="w-16 shrink-0 font-medium">{type.label}</span>
                      <span
                        className="h-2 flex-1 overflow-hidden rounded-full"
                        style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                      >
                        <span
                          className="bar-fill block h-full rounded-full"
                          style={{
                            width: `${todayCount ? (day[type.id] / todayCount) * 100 : 0}%`,
                            background: type.id === 'elaichi' ? 'var(--green)' : 'var(--accent)',
                          }}
                        />
                      </span>
                      <span className="tabular w-6 text-right font-bold">{day[type.id]}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Receipt */}
            <div className="card p-5 sm:p-6">
              <p className="eyebrow">Daily receipt</p>
              <div className="receipt mt-4 rounded-xl p-4 font-mono text-[13px] leading-relaxed">
                <p className="text-center font-bold tracking-wide">CHAI LOVER</p>
                <p className="text-center" style={{ color: 'var(--muted)' }}>{today}</p>
                <div className="my-3 border-t border-dashed" style={{ borderColor: 'var(--border)' }} />
                {CHAI_TYPES.filter((t) => day[t.id] > 0).map((t) => (
                  <p key={t.id} className="flex justify-between">
                    <span>{t.label} × {day[t.id]}</span>
                    <span className="tabular">₹{day[t.id] * price}</span>
                  </p>
                ))}
                {todayCount === 0 && <p style={{ color: 'var(--muted)' }}>No chai yet today</p>}
                <div className="my-3 border-t border-dashed" style={{ borderColor: 'var(--border)' }} />
                <p className="flex justify-between font-bold">
                  <span>Total · {todayCount} chai</span>
                  <span className="tabular">₹{todayCount * price}</span>
                </p>
                <p className="mt-1 flex justify-between gap-3">
                  <span>Title</span>
                  <span className="whitespace-nowrap">{title.title}</span>
                </p>
                <p className="flex justify-between gap-3">
                  <span>Mood</span>
                  <span className="whitespace-nowrap">{moodFor(todayCount)}</span>
                </p>
              </div>

              <label className="mt-4 flex items-center justify-between gap-3 text-sm font-medium">
                Price per chai (₹)
                <input
                  type="number"
                  min="0"
                  max="1000"
                  step="1"
                  inputMode="numeric"
                  value={settings.price}
                  onChange={(e) => setSetting({ price: e.target.value })}
                  className="tabular min-h-[44px] w-24 rounded-lg border bg-transparent px-3 text-right"
                  style={{ borderColor: 'var(--border)' }}
                />
              </label>

              <button type="button" onClick={shareReceipt} className="btn-ghost mt-4 min-h-[48px] w-full px-5">
                Share receipt
              </button>
            </div>
          </div>

          {/* Stats + week graph */}
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            <div className="grid grid-cols-2 gap-4 lg:col-span-1">
              <StatCard label="Today" value={stats.today} />
              <StatCard label="Last 7 days" value={stats.week} />
              <StatCard label="This month" value={stats.month} />
              <StatCard label="All time" value={stats.all} />
            </div>

            <div className="card p-5 sm:p-6 lg:col-span-2">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-display text-lg font-bold">Last 7 days</h3>
                <p className="text-sm" style={{ color: 'var(--muted)' }}>
                  Streak: <strong className="tabular" style={{ color: 'var(--green)' }}>{streakDays} day{streakDays === 1 ? '' : 's'}</strong>
                </p>
              </div>
              <div
                className="mt-5 flex h-36 items-end gap-2 sm:gap-3"
                role="img"
                aria-label={`Chai per day for the last 7 days: ${week.map((d) => `${d.label} ${d.total}`).join(', ')}`}
              >
                {week.map((d) => (
                  <div key={d.key} className="flex flex-1 flex-col items-center gap-2">
                    <span className="tabular text-xs font-bold">{d.total || ''}</span>
                    <div
                      className="flex w-full items-end rounded-t-lg"
                      style={{ height: '96px', background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                    >
                      <div
                        className="bar-fill w-full rounded-t-lg"
                        style={{
                          height: `${Math.max(d.total ? 10 : 0, (d.total / maxBar) * 100)}%`,
                          background: d.isToday ? 'var(--accent)' : 'var(--terracotta)',
                          opacity: d.isToday ? 1 : 0.75,
                        }}
                      />
                    </div>
                    <span
                      className="text-[11px] font-semibold uppercase tracking-wide"
                      style={{ color: d.isToday ? 'var(--accent-strong)' : 'var(--muted)' }}
                    >
                      {d.isToday ? 'Today' : d.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Reset */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="btn-ghost min-h-[44px] px-4 text-sm"
              >
                Reset all history
              </button>
            ) : (
              <>
                <span className="text-sm font-medium">Delete every chai you have counted?</span>
                <button
                  type="button"
                  onClick={handleReset}
                  className="min-h-[44px] rounded-xl border px-4 text-sm font-bold text-white"
                  style={{ background: 'var(--terracotta)', borderColor: 'var(--terracotta)' }}
                >
                  Yes, reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="btn-ghost min-h-[44px] px-4 text-sm"
                >
                  Keep my chai
                </button>
              </>
            )}
            <span className="text-xs" style={{ color: 'var(--muted)' }}>
              Your counts are saved only in this browser (localStorage). Nothing is uploaded.
            </span>
          </div>
        </section>

        {/* Features */}
        <section className="pt-14">
          <p className="eyebrow">Why Chai Lover</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight">Small ritual, honest count</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Feature
              title="One tap per cup"
              text="Pick cutting, adrak, elaichi or masala and tap +1. Undo if your thumb got excited."
            />
            <Feature
              title="Streaks and titles"
              text="From Just Started to Chai Pagal, your daily count earns a title and keeps the streak warm."
            />
            <Feature
              title="A living tapri"
              text="Kettle steam, blue flame, string lights, rain and evening modes — the stall reacts to every cup."
            />
            <Feature
              title="Private by design"
              text="Everything stays in localStorage on your device. No login, no backend, no tracking."
            />
          </div>
        </section>

        {/* FAQ */}
        <section className="pt-14">
          <p className="eyebrow">Questions</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight">Before your next cup</h2>
          <div className="card mt-6 divide-y" style={{ borderColor: 'var(--border)' }}>
            <Faq
              q="Where is my chai data saved?"
              a="Only in your browser's localStorage on this device. Close the tab, come back tomorrow, and your counts, streak and graph are still here. Nothing is sent to a server."
            />
            <Faq
              q="What happens at midnight?"
              a="A new day starts with a fresh count of zero. Yesterday moves into the 7-day graph and your streak keeps counting as long as you have chai every day."
            />
            <Faq
              q="I tapped +1 by mistake. Now what?"
              a="Hit Undo and the last chai comes off, even if you logged it yesterday. Reset clears the whole history, and it always asks first."
            />
            <Faq
              q="How is the money on the receipt calculated?"
              a="Today's cups multiplied by your price per chai, which starts at ₹20. Change the rate on the receipt card and the total updates instantly."
            />
            <Faq
              q="Does it work offline?"
              a="Yes. After the first load the counter, graph and receipt all work without a connection, because there is no backend at all."
            />
          </div>
        </section>
      </main>

      <footer className="border-t" style={{ borderColor: 'var(--border)' }}>
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-3 px-4 py-6 text-sm sm:px-6" style={{ color: 'var(--muted)' }}>
          <span className="font-display font-bold" style={{ color: 'var(--text)' }}>Chai Lover</span>
          <span>Count the chai. Enjoy the break.</span>
          <span className="ml-auto flex items-center gap-4">
            <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="font-semibold underline-offset-4 hover:underline">
              GitHub
            </a>
            <span>MIT License</span>
          </span>
        </div>
      </footer>

      {toast && (
        <div
          role="status"
          className="toast fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border px-5 py-3 text-sm font-semibold shadow-lg"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

function Header({ theme, onToggleTheme }) {
  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-md"
      style={{ background: 'var(--header)', borderColor: 'var(--border)' }}
    >
      <div className="mx-auto flex min-h-[60px] w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
        <a href="#" className="flex items-center gap-2.5" aria-label="Chai Lover home">
          <span
            className="grid h-9 w-9 place-items-center rounded-[10px] border"
            style={{ background: 'var(--accent-soft)', borderColor: 'var(--border)' }}
            aria-hidden="true"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent-strong)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 10h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5v-5Z" />
              <path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16" />
              <path d="M8.5 6.5c0-1 .8-1.2.8-2.2M12 6.5c0-1 .8-1.2.8-2.2" />
            </svg>
          </span>
          <span className="font-display text-lg font-extrabold tracking-tight">Chai Lover</span>
        </a>
        <span
          className="hidden rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider sm:inline-block"
          style={{ borderColor: 'var(--border)', color: 'var(--green)', background: 'var(--green-soft)' }}
        >
          Live demo
        </span>
        <nav className="ml-auto flex items-center gap-2">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="btn-ghost inline-flex min-h-[44px] items-center px-4 text-sm"
          >
            GitHub
          </a>
          <button
            type="button"
            onClick={onToggleTheme}
            className="btn-ghost inline-flex min-h-[44px] items-center px-4 text-sm"
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
        </nav>
      </div>
    </header>
  );
}

function Toggle({ label, pressed, onClick }) {
  return (
    <button
      type="button"
      className="chip min-h-[44px] px-4 text-sm font-semibold"
      aria-pressed={pressed}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="card p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
        {label}
      </p>
      <p className="tabular mt-1 font-display text-3xl font-extrabold">{value}</p>
    </div>
  );
}

function Feature({ title, text }) {
  return (
    <article className="card p-5">
      <h3 className="font-display text-base font-bold">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
        {text}
      </p>
    </article>
  );
}

function Faq({ q, a }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ borderColor: 'var(--border)' }}>
      <button
        type="button"
        className="flex min-h-[56px] w-full items-center justify-between gap-4 px-5 py-3 text-left font-semibold"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {q}
        <span aria-hidden="true" className="text-lg" style={{ color: 'var(--accent)' }}>
          {open ? '−' : '+'}
        </span>
      </button>
      {open && (
        <p className="px-5 pb-5 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
          {a}
        </p>
      )}
    </div>
  );
}
