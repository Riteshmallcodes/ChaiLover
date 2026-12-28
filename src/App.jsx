import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import TapriCanvas from './components/TapriCanvas.jsx';

const ChaiPourAnimation = lazy(() => import('./components/ChaiPourAnimation.jsx'));
import {
  CHAI_TYPES,
  CUP_SIZES,
  DAILY_LIMIT,
  HEALTH_ZONES,
  MUSIC_OPTIONS,
  SUGAR_LEVELS,
  addChai,
  canAddChai,
  dateKey,
  dayTotal,
  emptyDay,
  healthFor,
  lastSevenDays,
  moodFor,
  normalizeSettings,
  normalizeState,
  randomLine,
  remainingToday,
  resetState,
  streak,
  titleFor,
  totals,
  undoChai,
} from './lib/chaiStore.js';
import { playChaiAdded, playClink, setMusicVolume, startMusic, stopMusic } from './lib/sound.js';
import { createReceiptImage, downloadReceiptImage, shareReceiptImage } from './lib/receiptImage.js';
import { pickRandomDesign } from './lib/receiptDesigns.js';
import ChaiCamera from './components/ChaiCamera.jsx';
import ReceiptPreview from './components/ReceiptPreview.jsx';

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
  const [settings, setSettings] = useState(() => normalizeSettings(loadJson(SETTINGS_KEY, {})));
  const [today, setToday] = useState(() => dateKey());
  const [burstKey, setBurstKey] = useState(0);
  const [pouring, setPouring] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [receiptUrl, setReceiptUrl] = useState(null);
  const [receiptPhoto, setReceiptPhoto] = useState(null);
  // One of twenty built-in designs for no-photo receipts, chosen at random
  // for every new receipt. With a photo the receipt is always the Cinema
  // Gradient design. The user never has to pick or customise anything.
  const [receiptDesign, setReceiptDesign] = useState(() => pickRandomDesign());
  const receiptUrlRef = useRef(null);
  const [toast, setToast] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [line] = useState(() => randomLine());
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  );
  const toastTimer = useRef(null);

  const theme = settings.theme || systemTheme();

  useEffect(() => {
    const idle = window.requestIdleCallback || ((fn) => window.setTimeout(fn, 1200));
    const id = idle(() => { import('./components/ChaiPourAnimation.jsx').catch(() => {}); });
    return () => { if (window.cancelIdleCallback) window.cancelIdleCallback(id); };
  }, []);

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

  // Sections rise in as they scroll into view.
  useEffect(() => {
    const els = document.querySelectorAll('.reveal');
    if (reducedMotion || !('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('in'));
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [reducedMotion]);

  // Never leave ambience running after the page goes away.
  useEffect(() => () => stopMusic(), []);

  const showToast = useCallback((message) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2800);
  }, []);

  const day = state.days[today] || emptyDay();
  const todayCount = dayTotal(day);
  const stats = useMemo(() => totals(state, today), [state, today]);
  const week = useMemo(() => lastSevenDays(state, today), [state, today]);
  const streakDays = useMemo(() => streak(state, today), [state, today]);
  const title = titleFor(todayCount);
  const health = useMemo(
    () => healthFor(todayCount, { cupSize: settings.cupSize, sugar: settings.sugar }),
    [todayCount, settings.cupSize, settings.sugar],
  );
  const atLimit = !canAddChai(state, today);
  const remaining = remainingToday(state, today);
  const goalReached = todayCount >= settings.goal;
  const maxBar = Math.max(DAILY_LIMIT, ...week.map((d) => d.total));

  const setSetting = (patch) => setSettings((prev) => normalizeSettings({ ...prev, ...patch }));

  const handleAdd = () => {
    if (atLimit || pouring) return;
    setPouring(true);
    setState((prev) => addChai(prev, settings.type, dateKey()));
    setToday(dateKey());
    setBurstKey((k) => k + 1);
    playChaiAdded(settings.muted);
    if (todayCount + 1 === DAILY_LIMIT) {
      showToast('That is 15 cups — today\'s limit is complete. See you tomorrow.');
    } else if (todayCount + 1 === settings.goal) {
      showToast(`Daily goal of ${settings.goal} cups reached.`);
    }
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

  const receiptData = (photo = receiptPhoto, design = receiptDesign) => ({
    name: settings.name,
    dateLabel: today,
    rows: CHAI_TYPES.map((t) => ({
      label: t.label,
      count: day[t.id],
      amount: day[t.id] * settings.price,
    })),
    total: todayCount,
    totalAmount: todayCount * settings.price,
    title: title.title,
    mood: moodFor(todayCount),
    streakDays,
    goal: settings.goal,
    photo,
    design,
  });

  // After the pour animation the little camera opens. A photo goes on the
  // receipt card; closing the camera makes the same card without a photo.
  const handlePourDone = () => {
    setPouring(false);
    setReceiptDesign((prev) => pickRandomDesign(prev.id));
    setCameraOpen(true);
  };

  const showReceiptCard = async (photo, design) => {
    try {
      const blob = await createReceiptImage(receiptData(photo, design));
      if (receiptUrlRef.current) URL.revokeObjectURL(receiptUrlRef.current);
      const url = URL.createObjectURL(blob);
      receiptUrlRef.current = url;
      setReceiptUrl(url);
    } catch {
      showToast('Could not create the receipt image in this browser.');
    }
  };

  const handleCameraPhoto = (photo) => {
    setReceiptPhoto(photo);
    setCameraOpen(false);
    showReceiptCard(photo, receiptDesign);
  };

  const handleCameraClose = () => {
    setReceiptPhoto(null);
    setCameraOpen(false);
    showReceiptCard(null, receiptDesign);
  };

  const handleShareReceipt = async () => {
    try {
      const result = await shareReceiptImage(receiptData());
      if (result === 'downloaded') showToast('Receipt image downloaded. Send it anywhere.');
      if (result === 'shared') showToast('Receipt shared.');
    } catch {
      showToast('Could not create the receipt image in this browser.');
    }
  };

  const handleDownloadReceipt = async () => {
    try {
      await downloadReceiptImage(receiptData());
      showToast('Receipt image downloaded.');
    } catch {
      showToast('Could not create the receipt image in this browser.');
    }
  };

  const handleMusicChoice = (id) => {
    setSetting({ music: id });
    if (id === 'silent') {
      stopMusic();
      setMusicPlaying(false);
      return;
    }
    // Picking a scene is a user gesture, so it can start right away.
    setMusicPlaying(startMusic(id, settings.musicVolume));
  };

  const handleMusicToggle = () => {
    if (musicPlaying) {
      stopMusic();
      setMusicPlaying(false);
    } else if (settings.music !== 'silent') {
      setMusicPlaying(startMusic(settings.music, settings.musicVolume));
    }
  };

  // Hero shortcut so the music is easy to find without scrolling to
  // Customize. If no scene is chosen yet, start with Lo-fi Evening and
  // save that choice so Customize shows the same thing.
  const handleHeroMusicToggle = () => {
    if (musicPlaying) {
      stopMusic();
      setMusicPlaying(false);
      return;
    }
    const id = settings.music === 'silent' ? 'meri-chai-ki-tapri' : settings.music;
    if (id !== settings.music) setSetting({ music: id });
    setMusicPlaying(startMusic(id, settings.musicVolume));
  };

  const handleVolume = (value) => {
    setSetting({ musicVolume: value });
    setMusicVolume(value);
  };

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
              today,{' '}
              <span style={{ color: 'var(--accent)' }}>{settings.name || 'Chai Lover'}?</span>
            </h1>
            <p className="mt-4 max-w-md text-base leading-relaxed" style={{ color: 'var(--muted)' }}>
              Tap once for every cup, keep your streak, and see what your chai
              is doing to your body. Everything is saved in your browser — no account.
            </p>
            <p className="mt-4 text-sm italic" style={{ color: 'var(--muted)' }}>
              “{line}”
            </p>
            <a href="#counter" className="btn-primary mt-6 inline-flex min-h-[48px] items-center px-6 text-base">
              Count my chai
            </a>
            <p className="tabular mt-6 text-sm" style={{ color: 'var(--muted)' }}>
              Today <strong style={{ color: 'var(--text)' }}>{stats.today}</strong>
              {'  ·  '}Streak <strong style={{ color: 'var(--text)' }}>{streakDays} day{streakDays === 1 ? '' : 's'}</strong>
              {'  ·  '}All time <strong style={{ color: 'var(--text)' }}>{stats.all}</strong>
            </p>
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
              <Toggle label="Rain" pressed={settings.rain} onClick={() => setSetting({ rain: !settings.rain })} />
              <Toggle label="Evening" pressed={settings.evening} onClick={() => setSetting({ evening: !settings.evening })} />
              <Toggle
                label={musicPlaying ? 'Music on' : 'Music'}
                pressed={musicPlaying}
                onClick={handleHeroMusicToggle}
              />
              <span className="ml-auto hidden text-xs sm:block" style={{ color: 'var(--muted)' }}>
                The stall reacts when you add a chai.
              </span>
            </div>
          </div>
        </section>

        {/* Counter + receipt */}
        <section id="counter" className="reveal scroll-mt-24 pt-12">
          <p className="eyebrow">Today&apos;s counter</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight">One tap per cup</h2>

          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            <div className="card p-5 sm:p-6 lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium" style={{ color: 'var(--muted)' }}>
                    Chai today · limit {DAILY_LIMIT} cups
                  </p>
                  <p className="font-display text-7xl font-extrabold leading-none" aria-live="polite" aria-label={`${todayCount} of ${DAILY_LIMIT} chai today`}>
                    <span key={todayCount} className="count-pop tabular">{todayCount}</span>
                    <span className="tabular text-3xl font-bold" style={{ color: 'var(--muted)' }}> / {DAILY_LIMIT}</span>
                  </p>
                </div>
                <div
                  key={title.title}
                  className="receipt-card w-full rounded-2xl border px-4 py-3 text-left sm:w-auto sm:text-right"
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

              {/* Goal progress */}
              <div className="mt-6">
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-semibold">
                    {goalReached ? 'Daily goal reached' : `Goal: ${settings.goal} cups`}
                  </span>
                  <span className="tabular" style={{ color: 'var(--muted)' }}>
                    {Math.min(todayCount, settings.goal)} / {settings.goal}
                  </span>
                </div>
                <div
                  className="mt-2 h-2.5 overflow-hidden rounded-full"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                  role="progressbar"
                  aria-valuenow={Math.min(todayCount, settings.goal)}
                  aria-valuemin={0}
                  aria-valuemax={settings.goal}
                  aria-label="Progress to your daily chai goal"
                >
                  <div
                    className="bar-fill h-full rounded-full"
                    style={{
                      width: `${Math.min(100, (todayCount / settings.goal) * 100)}%`,
                      background: goalReached ? 'var(--green)' : 'var(--accent)',
                    }}
                  />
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
                  disabled={atLimit}
                  className="btn-primary min-h-[60px] flex-1 px-8 font-display text-xl sm:flex-none sm:px-12"
                >
                  {atLimit ? 'Limit complete' : '+1 Chai'}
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
                  {atLimit
                    ? 'No more chai today.'
                    : `${remaining} cup${remaining === 1 ? '' : 's'} left within today's limit.`}
                </p>
              </div>

              {atLimit && (
                <p
                  className="limit-note mt-4 rounded-xl border px-4 py-3 text-sm font-medium"
                  style={{ borderColor: 'var(--terracotta)', background: 'var(--accent-soft)' }}
                  role="status"
                >
                  You have reached the 15-cup daily limit. That is plenty of caffeine for one
                  day — drink some water, and the counter opens again tomorrow. Undo still works
                  if a tap was a mistake.
                </p>
              )}
            </div>

            {/* Receipt */}
            <div className="card p-5 sm:p-6">
              <p className="eyebrow">Daily receipt</p>
              <div
                key={`${todayCount}-${settings.name}`}
                className="receipt receipt-card mt-4 rounded-xl p-4 font-mono text-[13px] leading-relaxed"
              >
                <p className="text-center font-bold tracking-wide">CHAI LOVER</p>
                {settings.name && <p className="text-center">{settings.name}</p>}
                <p className="text-center" style={{ color: 'var(--muted)' }}>{today}</p>
                <div className="my-3 border-t border-dashed" style={{ borderColor: 'var(--border)' }} />
                {CHAI_TYPES.filter((t) => day[t.id] > 0).map((t) => (
                  <p key={t.id} className="flex justify-between">
                    <span>{t.label} × {day[t.id]}</span>
                    <span className="tabular">₹{day[t.id] * settings.price}</span>
                  </p>
                ))}
                {todayCount === 0 && <p style={{ color: 'var(--muted)' }}>No chai yet today</p>}
                <div className="my-3 border-t border-dashed" style={{ borderColor: 'var(--border)' }} />
                <p className="flex justify-between font-bold">
                  <span>Total · {todayCount} chai</span>
                  <span className="tabular">₹{todayCount * settings.price}</span>
                </p>
                <p className="mt-1 flex justify-between gap-3">
                  <span>Title</span>
                  <span className="whitespace-nowrap">{title.title}</span>
                </p>
                <p className="flex justify-between gap-3">
                  <span>Mood</span>
                  <span className="whitespace-nowrap">{moodFor(todayCount)}</span>
                </p>
                <p className="flex justify-between gap-3">
                  <span>Streak</span>
                  <span className="tabular whitespace-nowrap">{streakDays} day{streakDays === 1 ? '' : 's'}</span>
                </p>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <button type="button" onClick={handleShareReceipt} className="btn-primary min-h-[48px] px-4">
                  Share image
                </button>
                <button type="button" onClick={handleDownloadReceipt} className="btn-ghost min-h-[48px] px-4">
                  Download PNG
                </button>
              </div>
              <p className="mt-3 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                A clean receipt image, ready for WhatsApp or Instagram.
              </p>
            </div>
          </div>

          {/* Week graph */}
          <div className="card mt-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-lg font-bold">Last 7 days</h3>
              <p className="tabular text-sm" style={{ color: 'var(--muted)' }}>
                Week {stats.week} · Month {stats.month} · All time {stats.all}
              </p>
            </div>
            <div
              className="mt-5 flex h-36 items-end gap-2 sm:gap-3"
              role="img"
              aria-label={`Chai per day for the last 7 days: ${week.map((d) => `${d.label} ${d.total}`).join(', ')}`}
            >
              {week.map((d, i) => (
                <div key={d.key} className="flex flex-1 flex-col items-center gap-2">
                  <span className="tabular text-xs font-bold">{d.total || ''}</span>
                  <div
                    className="flex w-full items-end rounded-t-lg"
                    style={{ height: '96px', background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                  >
                    <div
                      className="graph-bar w-full rounded-t-lg"
                      style={{
                        height: `${Math.max(d.total ? 8 : 0, (d.total / maxBar) * 100)}%`,
                        background: d.isToday ? 'var(--accent)' : 'var(--terracotta)',
                        opacity: d.isToday ? 1 : 0.75,
                        animationDelay: `${i * 70}ms`,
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
        </section>

        {/* Health */}
        <section id="health" className="reveal scroll-mt-24 pt-14">
          <p className="eyebrow">Chai and your body</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight">
            What {todayCount === 0 ? 'your chai' : `${todayCount} cup${todayCount === 1 ? '' : 's'}`} means today
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
            Estimates use your cup size and sugar choice from Customize below.
            A cup of chai carries roughly 30–50 mg of caffeine; up to about 400 mg a day
            is the commonly cited reference for most healthy adults.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="card p-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                Caffeine today
              </p>
              <p className="tabular mt-1 font-display text-3xl font-extrabold">
                {health.caffeineMg} <span className="text-base font-bold" style={{ color: 'var(--muted)' }}>mg</span>
              </p>
              <div
                className="mt-3 h-2 overflow-hidden rounded-full"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
                role="progressbar"
                aria-valuenow={health.caffeineShare}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Caffeine is ${health.caffeineShare} percent of the 400 milligram daily reference`}
              >
                <div
                  className="bar-fill h-full rounded-full"
                  style={{
                    width: `${health.caffeineShare}%`,
                    background: health.overCaffeineReference ? 'var(--terracotta)' : 'var(--accent)',
                  }}
                />
              </div>
              <p className="mt-2 text-xs" style={{ color: health.overCaffeineReference ? 'var(--terracotta)' : 'var(--muted)' }}>
                {health.overCaffeineReference
                  ? 'Above the 400 mg daily reference. Time to switch to water.'
                  : `${health.caffeineShare}% of the 400 mg daily reference · about ${health.caffeinePerCup} mg per cup`}
              </p>
            </div>
            <div className="card p-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                Sugar today
              </p>
              <p className="tabular mt-1 font-display text-3xl font-extrabold">
                {health.sugarGrams} <span className="text-base font-bold" style={{ color: 'var(--muted)' }}>g</span>
              </p>
              <p className="mt-3 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                {health.teaspoons === 0
                  ? 'No sugar in your chai. Your teeth and waistline approve.'
                  : `${health.teaspoons} teaspoon${health.teaspoons === 1 ? '' : 's'} of sugar across today's cups. For reference, keeping free sugar under about 50 g a day is a common guideline.`}
              </p>
            </div>
            <div className="card p-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                Calories today
              </p>
              <p className="tabular mt-1 font-display text-3xl font-extrabold">
                {health.calories} <span className="text-base font-bold" style={{ color: 'var(--muted)' }}>kcal</span>
              </p>
              <p className="mt-3 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                From milk and sugar in your cups. Chai still counts as fluid,
                but caffeine makes you pass urine a little more — keep water nearby.
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HEALTH_ZONES.map((zone) => {
              const here = health.zone?.id === zone.id;
              return (
                <article
                  key={zone.id}
                  className="card p-5"
                  style={here ? { borderColor: 'var(--accent)', boxShadow: 'inset 0 0 0 1px var(--accent), var(--shadow)' } : undefined}
                  aria-current={here ? 'true' : undefined}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="tabular text-sm font-extrabold" style={{ color: 'var(--accent-strong)' }}>
                      {zone.range}
                    </p>
                    {here && (
                      <span
                        className="rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide"
                        style={{ background: 'var(--accent)', color: '#1d1305' }}
                      >
                        You are here
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 font-display text-base font-bold">{zone.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                    {zone.summary}
                  </p>
                  <ul className="mt-3 space-y-2 text-[13px] leading-relaxed" style={{ color: 'var(--muted)' }}>
                    {zone.points.map((point) => (
                      <li key={point} className="flex gap-2">
                        <span aria-hidden="true" style={{ color: 'var(--green)' }}>•</span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>

          <p className="mt-4 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
            General information only, not medical advice. If you are pregnant, have a heart
            condition, anxiety, reflux, or take regular medicine, ask your doctor how much
            caffeine is right for you.
          </p>
        </section>

        {/* Customize */}
        <section id="customize" className="reveal scroll-mt-24 pt-14">
          <p className="eyebrow">Make it yours</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight">Customize</h2>

          <div className="card mt-6 grid gap-x-8 gap-y-6 p-5 sm:p-6 lg:grid-cols-2 [&>*]:min-w-0">
            <div>
              <label htmlFor="chai-name" className="text-sm font-semibold">Your name</label>
              <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>Shown on your receipt and greeting.</p>
              <input
                id="chai-name"
                type="text"
                value={settings.name}
                maxLength={24}
                placeholder="e.g. Ritesh"
                autoComplete="name"
                onChange={(e) => setSetting({ name: e.target.value })}
                className="field mt-2 w-full"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="chai-goal" className="text-sm font-semibold">Daily goal</label>
                <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>Cups you aim for.</p>
                <select
                  id="chai-goal"
                  value={settings.goal}
                  onChange={(e) => setSetting({ goal: e.target.value })}
                  className="field tabular mt-2 w-full"
                >
                  {Array.from({ length: DAILY_LIMIT }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>{n} cup{n === 1 ? '' : 's'}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="chai-price" className="text-sm font-semibold">Price per chai (₹)</label>
                <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>For the receipt total.</p>
                <input
                  id="chai-price"
                  type="number"
                  min="0"
                  max="1000"
                  step="1"
                  inputMode="numeric"
                  value={settings.price}
                  onChange={(e) => setSetting({ price: e.target.value })}
                  className="field tabular mt-2 w-full"
                />
              </div>
            </div>

            <fieldset>
              <legend className="text-sm font-semibold">Sugar in your chai</legend>
              <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>Changes the sugar and calorie estimate.</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {SUGAR_LEVELS.map((level) => (
                  <button
                    key={level.id}
                    type="button"
                    className="chip min-h-[48px] px-2 text-sm font-semibold"
                    aria-pressed={settings.sugar === level.id}
                    onClick={() => setSetting({ sugar: level.id })}
                  >
                    {level.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-sm font-semibold">Your cup size</legend>
              <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>Changes the caffeine estimate.</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {CUP_SIZES.map((size) => (
                  <button
                    key={size.id}
                    type="button"
                    className="chip min-h-[48px] px-2 py-1.5"
                    aria-pressed={settings.cupSize === size.id}
                    onClick={() => setSetting({ cupSize: size.id })}
                  >
                    <span className="block text-sm font-semibold">{size.label}</span>
                    <span className="block text-[11px]" style={{ color: 'var(--muted)' }}>{size.detail}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="chai-music" className="text-sm font-semibold">Background music</label>
              <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                Meri Chai Ki Tapri Pe on loop, or gentle stall ambience. It only plays when you ask.
              </p>
              <div className="mt-2 flex gap-2">
                <select
                  id="chai-music"
                  value={settings.music}
                  onChange={(e) => handleMusicChoice(e.target.value)}
                  className="field min-w-0 flex-1"
                >
                  {MUSIC_OPTIONS.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label} — {option.detail}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleMusicToggle}
                  disabled={settings.music === 'silent'}
                  className="btn-ghost min-h-[48px] shrink-0 px-5"
                  aria-label={musicPlaying ? 'Pause background music' : 'Play background music'}
                >
                  {musicPlaying ? 'Pause' : 'Play'}
                </button>
              </div>
              <label className="mt-1 flex items-center gap-3 text-sm">
                <span className="shrink-0 font-medium" style={{ color: 'var(--muted)' }}>Volume</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={settings.musicVolume}
                  onChange={(e) => handleVolume(e.target.value)}
                  className="w-full"
                  aria-label="Background music volume"
                />
                <span className="tabular w-10 shrink-0 text-right" style={{ color: 'var(--muted)' }}>
                  {settings.musicVolume}%
                </span>
              </label>
            </div>

            <div>
              <p className="text-sm font-semibold">Tap sounds</p>
              <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>
                Cup clink, coin and kettle whistle when you add a chai.
              </p>
              <button
                type="button"
                className="chip mt-2 min-h-[48px] px-5 text-sm font-semibold"
                aria-pressed={!settings.muted}
                onClick={() => setSetting({ muted: !settings.muted })}
              >
                {settings.muted ? 'Sounds off' : 'Sounds on'}
              </button>
              <p className="mt-3 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                Theme is in the top bar. Every choice here is saved on this device.
              </p>
            </div>
          </div>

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
              Your counts live only in this browser. Nothing is uploaded.
            </span>
          </div>
        </section>

        {/* FAQ */}
        <section className="reveal pt-14">
          <p className="eyebrow">Questions</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight">Good to know</h2>
          <div className="card mt-6 divide-y" style={{ borderColor: 'var(--border)' }}>
            <Faq
              q="Why is there a 15-cup limit?"
              a="Fifteen cups is far beyond what most bodies handle well — at a regular cup size that is roughly 675 mg of caffeine. The counter stops there so the fun never turns into a sleepless night. Undo still works if you tapped by mistake, and a fresh count starts at midnight."
            />
            <Faq
              q="Where is my chai data saved?"
              a="Only in your browser's local storage on this device — counts, streak, graph and every Customize choice. Close the tab, come back tomorrow, and it is all still here. Nothing is sent to a server, and there is no account."
            />
            <Faq
              q="How are caffeine, sugar and calories estimated?"
              a="From your cup size and sugar choice: a small cutting glass is counted as about 30 mg of caffeine, a regular cup 45 mg and a large mug 70 mg. One teaspoon of sugar is about 4 g and 16 kcal. Real chai varies with strength and recipe, so treat the numbers as a guide, not a measurement."
            />
            <Faq
              q="How do I send my receipt to someone?"
              a="Tap Share image. On a phone it opens your share sheet so you can send the receipt picture straight to WhatsApp or Instagram. Where sharing is not supported, the same button downloads the PNG instead — Download PNG always saves it to your device."
            />
            <Faq
              q="What happens to my photo?"
              a="After each chai, a small camera opens so you can put your photo on the receipt card — the photo fills the whole card behind the receipt. It is processed only in your browser and never uploaded anywhere. Close the camera and the receipt is made without a photo, in one of twenty designs chosen at random."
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

      {pouring && (
        <Suspense fallback={null}>
          <ChaiPourAnimation muted={settings.muted} onDone={handlePourDone} />
        </Suspense>
      )}

      {cameraOpen && (
        <ChaiCamera onPhoto={handleCameraPhoto} onClose={handleCameraClose} />
      )}

      {receiptUrl && (
        <ReceiptPreview
          imageUrl={receiptUrl}
          onShare={handleShareReceipt}
          onDownload={handleDownloadReceipt}
          onClose={() => setReceiptUrl(null)}
        />
      )}

      {toast && (
        <div
          role="status"
          className="toast fixed bottom-5 left-1/2 z-50 w-max max-w-[92vw] -translate-x-1/2 rounded-full border px-5 py-3 text-center text-sm font-semibold shadow-lg"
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
