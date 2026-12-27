import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import TapriCanvas from './components/TapriCanvas.jsx';
import { BadgeShelf, Celebration, StreakCard, TapGame } from './components/GameSections.jsx';

// Lazy so the photorealistic kettle/kulhad cutouts stay off the first paint;
// preloaded when the page is idle so the first tap plays instantly.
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
  titleFor,
  totals,
  undoChai,
} from './lib/chaiStore.js';
import {
  buildScoreUrl,
  normalizeBoard,
  parseScoreHash,
  rankBoard,
  rankEntries,
  removeEntry,
  upsertEntry,
} from './lib/leaderboard.js';
import { isGlobalLeaderboardConfigured } from './lib/leaderboardConfig.js';
import { fetchGlobalBoard, getPlayerId, pushGlobalScore } from './lib/globalLeaderboard.js';
import {
  BADGES,
  buildTapUrl,
  emptyGameMeta,
  milestoneToCelebrate,
  newlyEarnedBadges,
  normalizeGameMeta,
  parseTapHash,
  reconcileFreeze,
  recordBadges,
  streakInfo,
} from './lib/game.js';
import { loadPourSong, playCelebrate, playClink, setMusicVolume, startMusic, stopMusic } from './lib/sound.js';
import { downloadReceiptImage, shareReceiptImage } from './lib/receiptImage.js';

const DATA_KEY = 'chai-lover:data:v1';
const SETTINGS_KEY = 'chai-lover:settings:v1';
const BOARD_KEY = 'chai-lover:leaderboard:v1';
const GAME_KEY = 'chai-lover:game:v1';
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
  // Friends' scores, received through share links. Your own row is derived
  // live from your counter, so it is never stored here.
  const [board, setBoard] = useState(() => normalizeBoard(loadJson(BOARD_KEY, [])));
  // Global board (GitHub data repo) rows once loaded; null = unreachable,
  // case the share-link board above is what shows.
  const [globalRows, setGlobalRows] = useState(null);
  const [globalLoading, setGlobalLoading] = useState(() => isGlobalLeaderboardConfigured());
  const [playerId] = useState(() => getPlayerId());
  const [today, setToday] = useState(() => dateKey());
  const [now, setNow] = useState(() => new Date());
  // Streak freeze, badges, tap best — game meta, history ke saath rehta hai.
  const [meta, setMeta] = useState(() => normalizeGameMeta(loadJson(GAME_KEY, null)));
  const [challenge, setChallenge] = useState(null);
  const [celebrationQueue, setCelebrationQueue] = useState([]);
  const [sharingBadgeId, setSharingBadgeId] = useState(null);
  const [flamePopKey, setFlamePopKey] = useState(0);
  const badgeInitRef = useRef(false);
  const [burstKey, setBurstKey] = useState(0);
  const [pouring, setPouring] = useState(false);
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
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => saveJson(DATA_KEY, state), [state]);
  useEffect(() => saveJson(SETTINGS_KEY, settings), [settings]);
  useEffect(() => saveJson(BOARD_KEY, board), [board]);
  useEffect(() => saveJson(GAME_KEY, meta), [meta]);

  // A new day should start a fresh count without a reload.
  useEffect(() => {
    const check = () => {
      setToday((prev) => (prev === dateKey() ? prev : dateKey()));
      setNow(new Date());
    };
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

  // Warm up the pour animation chunk while the page is idle.
  useEffect(() => {
    const load = () => {
      import('./components/ChaiPourAnimation.jsx').catch(() => {});
      loadPourSong();
    };
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(load, { timeout: 4000 });
      return () => window.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(load, 2500);
    return () => window.clearTimeout(id);
  }, []);

  const showToast = useCallback((message) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2800);
  }, []);

  // A friend\'s score link (#score=...) adds their entry to this browser's
  // leaderboard. The hash is cleared afterwards so a refresh stays quiet;
  // opening the same link again just refreshes that person's row.
  useEffect(() => {
    const receiveScore = () => {
      const entry = parseScoreHash(window.location.hash);
      if (!entry) return;
      setBoard((prev) => upsertEntry(prev, entry));
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      showToast(
        entry.date === dateKey()
          ? `${entry.name} has joined your leaderboard — ${entry.count} chai today.`
          : `${entry.name}'s earlier score (${entry.date}) has joined. Ask them for today's link.`,
      );
      window.setTimeout(() => {
        document.getElementById('leaderboard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 350);
    };
    const receiveChallenge = () => {
      const incoming = parseTapHash(window.location.hash);
      if (!incoming) return;
      setChallenge(incoming);
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      showToast(`${incoming.name} has challenged you — beat ${incoming.score} taps.`);
      window.setTimeout(() => {
        document.getElementById('tap-game')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 350);
    };
    receiveScore();
    receiveChallenge();
    const onHash = () => { receiveScore(); receiveChallenge(); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [showToast]);

  const day = state.days[today] || emptyDay();
  const todayCount = dayTotal(day);
  const stats = useMemo(() => totals(state, today), [state, today]);
  const week = useMemo(() => lastSevenDays(state, today), [state, today]);
  const streak = useMemo(() => streakInfo(state, meta, today, now), [state, meta, today, now]);
  const streakDays = streak.current;
  const title = titleFor(todayCount);
  const health = useMemo(
    () => healthFor(todayCount, { cupSize: settings.cupSize, sugar: settings.sugar }),
    [todayCount, settings.cupSize, settings.sugar],
  );
  const atLimit = !canAddChai(state, today);
  const remaining = remainingToday(state, today);
  const goalReached = todayCount >= settings.goal;
  const maxBar = Math.max(DAILY_LIMIT, ...week.map((d) => d.total));

  // Leaderboard rows. Global (GitHub data repo) merged with share-link
  // otherwise the share-link board: friends' entries + your live score.
  const myEntry = settings.name
    ? { name: settings.name, count: todayCount, streak: streakDays, total: stats.all, date: today }
    : null;
  const globalLive = globalRows !== null;
  const boardRows = globalLive
    ? rankEntries(
        [
          ...globalRows.filter((row) => row.id !== playerId),
          // Share-link wale dost bhi saath dikhein, agar global par na hon.
          ...board.filter((row) => !globalRows.some(
            (g) => g.name.toLowerCase() === row.name.toLowerCase(),
          )),
          ...(myEntry && playerId ? [{ ...myEntry, id: playerId }] : []),
        ],
        today,
      ).map((row) => ({ ...row, isMe: Boolean(playerId) && row.id === playerId }))
    : rankBoard(myEntry ? upsertEntry(board, myEntry) : board, today).map((row) => ({
        ...row,
        isMe: Boolean(settings.name) && row.name.toLowerCase() === settings.name.toLowerCase(),
      }));
  const friendCount = boardRows.filter((row) => !row.isMe).length;
  // Podium: aaj ke top 3. Baaki sab elegant list me, rank podium ke baad se.
  const podiumRows = boardRows.filter((row) => row.isToday).slice(0, 3)
    .map((row, i) => ({ ...row, rank: i + 1 }));
  const podiumOrder = [podiumRows[1], podiumRows[0], podiumRows[2]].filter(Boolean);
  const listRows = boardRows.slice(podiumRows.length);

  const refreshGlobalBoard = useCallback(async () => {
    if (!isGlobalLeaderboardConfigured()) return;
    try {
      setGlobalRows(await fetchGlobalBoard(dateKey()));
    } catch {
      setGlobalRows(null); // server unreachable: share-link board takes over
    } finally {
      setGlobalLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshGlobalBoard();
  }, [refreshGlobalBoard]);

  // Keep your one global row fresh as your count, streak or name changes.
  const myName = settings.name;
  useEffect(() => {
    if (!isGlobalLeaderboardConfigured() || !playerId || !myName) return undefined;
    const timer = window.setTimeout(() => {
      pushGlobalScore(playerId, {
        name: myName,
        count: todayCount,
        streak: streakDays,
        total: stats.all,
        date: today,
      })
        .then(() => refreshGlobalBoard())
        .catch(() => {});
    }, 4000); // debounce: har chai par nahi, kuch second ruk kar
    return () => window.clearTimeout(timer);
  }, [playerId, myName, todayCount, streakDays, stats.all, today, refreshGlobalBoard]);

  // Kal choot gaya ho aur is hafte ka freeze bacha ho to streak auto-bach
  // jati hai; best streak kabhi chhota nahi hota.
  useEffect(() => {
    const { meta: next, frozeDay } = reconcileFreeze(state, meta, today);
    const best = Math.max(next.bestStreak, streakInfo(state, next, today).best);
    if (frozeDay || best !== meta.bestStreak) {
      setMeta({ ...next, bestStreak: best });
      if (frozeDay) {
        showToast('Yesterday slipped by, but your freeze saved the streak.');
      }
    }
  }, [state, meta, today, showToast]);

  // Naye badges: pehli baar purani history ke badges chup-chaap record ho
  // jate hain (10 popup ek saath nahi); uske baad jo badge mile, uska
  // celebration pour animation khatam hone ke baad aata hai.
  useEffect(() => {
    const fresh = newlyEarnedBadges(state, meta, today);
    if (!badgeInitRef.current) {
      badgeInitRef.current = true;
      if (fresh.length) setMeta((prev) => recordBadges(prev, fresh, today));
      return;
    }
    if (!fresh.length || pouring || celebrationQueue.length > 0) return;
    const id = fresh[0];
    setMeta((prev) => recordBadges(prev, [id], today));
    setCelebrationQueue((prev) => [...prev, { kind: 'badge', badgeId: id }]);
  }, [state, meta, today, pouring, celebrationQueue.length]);

  const currentCelebration = !pouring && celebrationQueue.length ? celebrationQueue[0] : null;
  useEffect(() => {
    if (currentCelebration) playCelebrate(settings.muted);
    // Sirf jab naya celebration saamne aaye, tabhi awaaz.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCelebration]);

  const setSetting = (patch) => setSettings((prev) => normalizeSettings({ ...prev, ...patch }));

  const handleAdd = () => {
    // While the ten-second pour is playing, touches do nothing at all.
    if (atLimit || pouring) return;
    const key = dateKey();
    const nextState = addChai(state, settings.type, key);
    const firstToday = todayCount === 0;
    setState(nextState);
    setToday(key);
    setNow(new Date());
    if (firstToday) setFlamePopKey((k) => k + 1);
    // Subah/raat ki chai ke badge flags + streak milestone celebration.
    const hour = new Date().getHours();
    setMeta((prev) => {
      let next = prev;
      if (hour >= 4 && hour < 8 && !next.earlyBird) next = { ...next, earlyBird: true };
      if ((hour >= 22 || hour < 4) && !next.nightOwl) next = { ...next, nightOwl: true };
      if (firstToday) {
        const hit = milestoneToCelebrate(nextState, next, key);
        if (hit) {
          next = { ...next, milestones: { ...next.milestones, [hit.key]: true } };
          setCelebrationQueue((q) => [...q, { kind: 'milestone', milestone: hit.milestone }]);
        }
      }
      return next;
    });
    setBurstKey((k) => k + 1);
    setPouring(true);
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
    setMeta(emptyGameMeta());
    setCelebrationQueue([]);
    setChallenge(null);
    setConfirmReset(false);
    showToast('All chai history cleared. Fresh kettle, fresh start.');
  };

  const receiptData = () => ({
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
  });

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

  const scoreLink = () => (myEntry ? buildScoreUrl(window.location.href, myEntry) : '');
  const scoreMessage = () =>
    `My chai today: ${todayCount} cups, streak ${streakDays} days. ` +
    'See my score on the leaderboard and send yours back — let us find today\'s Chai Champion:';

  const requireName = () => {
    if (settings.name) return true;
    showToast('Add your name first, then your score can travel.');
    document.getElementById('leaderboard-name')?.focus();
    return false;
  };

  const handleShareScore = async () => {
    if (!requireName()) return;
    const url = scoreLink();
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Chai Lover Leaderboard', text: scoreMessage(), url });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return; // user closed the share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(`${scoreMessage()} ${url}`);
      showToast('Score link copied — send it to a friend.');
    } catch {
      showToast('Copy did not work here. Try the WhatsApp button.');
    }
  };

  const handleWhatsAppScore = () => {
    if (!requireName()) return;
    const text = encodeURIComponent(`${scoreMessage()} ${scoreLink()}`);
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const handleCopyScore = async () => {
    if (!requireName()) return;
    try {
      await navigator.clipboard.writeText(scoreLink());
      showToast('Score link copied — send it to a friend.');
    } catch {
      showToast('Copy is not available in this browser.');
    }
  };

  const shareText = async (title, text, url) => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url ? `${text} ${url}` : text);
      showToast('Link copied — send it to a friend.');
    } catch {
      showToast('Sharing is not available in this browser.');
    }
  };

  const siteUrl = (hash) => `${window.location.href.split('#')[0]}${hash}`;

  // Badge share = ek khoobsurat honour-card image, website link ke saath.
  // Image banane wala code lazy-load hota hai, pehle share par hi aata hai.
  const handleShareBadge = async (badge) => {
    if (!badge || sharingBadgeId) return;
    setSharingBadgeId(badge.id);
    try {
      const { shareBadgeImage } = await import('./lib/badgeImage.js');
      const result = await shareBadgeImage({
        badge,
        name: settings.name,
        earnedOn: meta.badges[badge.id] || today,
        streakDays,
        totalChai: stats.all,
        badgesEarned: BADGES.filter((b) => meta.badges[b.id]).length,
        badgesTotal: BADGES.length,
      });
      if (result === 'shared') showToast('Badge image shared. Let the honour travel.');
      if (result === 'downloaded-copied') {
        showToast('Badge image downloaded and link copied — send both anywhere.');
      }
      if (result === 'downloaded') showToast('Badge image downloaded. Send it anywhere.');
    } catch {
      showToast('Could not create the badge image in this browser.');
    } finally {
      setSharingBadgeId(null);
    }
  };

  const handleShareCelebration = async (item) => {
    if (item.kind === 'badge') {
      const badge = item.badge;
      if (badge) await handleShareBadge(badge);
    } else {
      shareText(
        'Chai Streak',
        `My chai streak just reached ${item.milestone} days. The flame is alive — how long is yours?`,
        siteUrl('#counter'),
      );
    }
    setCelebrationQueue((q) => q.slice(1));
  };

  const handleShareChallenge = (score) => {
    const name = settings.name || 'Chai Lover';
    shareText(
      'Kulhad Tap Challenge',
      `I tapped the kulhad ${score} times in 10 seconds. Think you can beat it? The challenge is yours:`,
      buildTapUrl(window.location.href, { name, score }),
    );
  };

  const handleTapFinish = (score) => {
    setMeta((prev) => (score > prev.tapBest ? { ...prev, tapBest: score } : prev));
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
  // Customize. If no scene is chosen yet, start with the tapri song and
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

      <main className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
        {/* Hero */}
        <section className="grid items-center gap-6 pt-8 lg:grid-cols-[1fr_1.15fr] lg:pt-12">
          <div>
            <p className="eyebrow">Your daily chai counter</p>
            <h1 className="mt-3 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
              How much chai
              <br />
              today,{' '}
              <span style={{ color: 'var(--accent)' }}>{settings.name || 'Chai Lover'}?</span>
            </h1>
            <p className="mt-4 max-w-md text-base leading-relaxed" style={{ color: 'var(--muted)' }}>
              One tap for every cup, a flame for every day, and a gentle eye on
              what your chai does to your body. Saved in your browser — no account, ever.
            </p>
            <p className="mt-4 text-sm italic" style={{ color: 'var(--muted)' }}>
              “{line}”
            </p>
            <a href="#counter" className="btn-primary mt-6 inline-flex min-h-[48px] items-center px-6 text-base">
              Count my chai
            </a>
            <p className="tabular mt-6 text-sm" style={{ color: 'var(--muted)' }}>
              Today <strong style={{ color: 'var(--text)' }}>{stats.today}</strong>
              {'  ·  '}All time <strong style={{ color: 'var(--text)' }}>{stats.all}</strong>
            </p>
            <StreakCard info={streak} popKey={flamePopKey} />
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
                The stall glows a little brighter with every cup.
              </span>
            </div>
          </div>
        </section>

        {/* Counter + receipt */}
        <section id="counter" className="reveal scroll-mt-24 pt-14 sm:pt-16">
          <p className="eyebrow">Today&apos;s counter</p>
          <h2 className="section-title">One tap per cup</h2>

          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            <div className="card counter-card p-5 pt-6 sm:p-7 sm:pt-8 lg:col-span-2">
              <div className="grid grid-cols-[1fr_auto] items-center gap-3 sm:gap-6">
                <div className="min-w-0">
                  <p className="eyebrow">Chai today</p>
                  <p className="mt-2 font-display text-7xl font-extrabold leading-none sm:text-8xl" aria-live="polite" aria-label={`${todayCount} of ${DAILY_LIMIT} chai today`}>
                    <span key={todayCount} className="count-pop counter-count tabular">{todayCount}</span>
                    <span className="tabular text-3xl font-bold sm:text-4xl" style={{ color: 'var(--muted)' }}> / {DAILY_LIMIT}</span>
                  </p>
                  <p className="mt-3 max-w-[240px] text-sm italic leading-relaxed" style={{ color: 'var(--muted)' }}>
                    Every cup fills today&apos;s kulhad a little more.
                  </p>
                </div>
                <div className="kulhad-stage px-3 pb-2 pt-1 sm:px-5">
                  <CounterKulhad count={todayCount} limit={DAILY_LIMIT} />
                  <p className="font-display -mt-1 pb-1 text-center text-sm font-bold italic" style={{ color: 'var(--accent-strong)' }}>
                    Today&apos;s kulhad
                  </p>
                </div>
              </div>

              <div
                key={title.title}
                className="receipt-card title-badge mt-5 flex flex-wrap items-center justify-between gap-x-5 gap-y-1 rounded-2xl border px-4 py-3"
              >
                <p className="font-display text-lg font-bold" style={{ color: 'var(--accent-strong)' }}>
                  {title.title}
                </p>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                  {title.line}
                </p>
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
                  className="goal-track mt-2 h-3 overflow-hidden rounded-full"
                  role="progressbar"
                  aria-valuenow={Math.min(todayCount, settings.goal)}
                  aria-valuemin={0}
                  aria-valuemax={settings.goal}
                  aria-label="Progress to your daily chai goal"
                >
                  <div
                    className={`bar-fill h-full rounded-full ${goalReached ? 'goal-fill-done' : 'goal-fill'}`}
                    style={{ width: `${Math.min(100, (todayCount / settings.goal) * 100)}%` }}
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
                  className="btn-primary add-chai-btn flex min-h-[64px] flex-1 items-center justify-center gap-3 px-8 font-display text-[22px] sm:flex-none sm:px-12"
                >
                  <MiniKulhadIcon />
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
                <p className="remaining-pill text-sm font-medium" style={{ color: 'var(--muted)' }} aria-live="polite">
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

        {/* Leaderboard — global (GitHub data repo) + doston wala share-link,
            wala share-link board. Dono me sirf asli entries. */}
        <section id="leaderboard" className="reveal scroll-mt-24 pt-14 sm:pt-16">
          <p className="eyebrow">The friendly contest</p>
          <h2 className="section-title">Chai Leaderboard</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
            {globalLive
              ? 'The true global leaderboard — every counted cup, visible to all. Add your name, sip your chai, and climb. New scores may take a few minutes to appear.'
              : 'Send your score link to a friend. When they open it, you appear on their board; when they send theirs back, they appear on yours. Real friends only — never a fake name.'}
          </p>

          <div className="card lb-card mt-6 overflow-hidden">
            <div
              className="flex flex-wrap items-center gap-3 border-b px-5 py-4 sm:px-6"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="min-w-0">
                <p className="font-display text-base font-bold">Who is today's Chai Champion?</p>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  {globalLoading
                    ? 'Pouring the leaderboard…'
                    : friendCount === 0
                      ? 'Only you on the board so far. Invite a friend and let the contest begin.'
                      : globalLive
                        ? `${boardRows.length} chai lovers on the board — ranked by today\'s cups.`
                        : `${friendCount} ${friendCount === 1 ? 'friend' : 'friends'} on the board — ranked by today\'s cups.`}
                </p>
              </div>
              <div className="ml-auto flex items-center gap-2">
                {globalLive && (
                  <button
                    type="button"
                    onClick={refreshGlobalBoard}
                    className="btn-ghost min-h-[40px] px-3.5 text-xs font-semibold"
                  >
                    Refresh
                  </button>
                )}
                <span
                  className="tabular rounded-full border px-3 py-1.5 text-xs font-bold"
                  style={{ borderColor: 'var(--border)', background: 'var(--accent-soft)', color: 'var(--accent-strong)' }}
                >
                  {today}
                </span>
              </div>
            </div>

            {globalLoading ? (
              <div className="space-y-3 px-5 py-6 sm:px-6" aria-label="Loading the leaderboard">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="lb-skeleton h-11 w-11 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <div className="lb-skeleton h-3.5 w-2/5 rounded-full" />
                      <div className="lb-skeleton h-3 w-3/5 rounded-full" />
                    </div>
                    <div className="lb-skeleton h-7 w-16 shrink-0 rounded-full" />
                  </div>
                ))}
              </div>
            ) : boardRows.length > 0 ? (
              <>
                {podiumRows.length > 0 && (
                  <div
                    className="grid grid-cols-3 items-end gap-2 px-4 pb-2 pt-7 sm:gap-4 sm:px-8"
                    aria-label="Today's top three chai lovers"
                  >
                    {podiumOrder.map((row) => (
                      <PodiumSpot key={row.id || row.name.toLowerCase()} row={row} />
                    ))}
                  </div>
                )}
                {listRows.length > 0 && (
                  <ol className="divide-y" style={{ borderColor: 'var(--border)' }}>
                    {listRows.map((row, i) => {
                      const rank = podiumRows.length + i + 1;
                      return (
                        <li
                          key={row.id || row.name.toLowerCase()}
                          className={`lb-row flex items-center gap-3 px-5 py-3.5 sm:gap-4 sm:px-6 ${row.isMe ? 'lb-row-me' : ''}`}
                          style={{
                            borderColor: 'var(--border)',
                            opacity: row.isToday ? 1 : 0.55,
                            animationDelay: `${Math.min(i, 10) * 55}ms`,
                          }}
                          aria-current={row.isMe ? 'true' : undefined}
                        >
                          <span
                            className="tabular w-7 shrink-0 text-center font-display text-base font-extrabold"
                            style={{ color: 'var(--muted)' }}
                          >
                            {rank}
                          </span>
                          <Avatar name={row.name} size={44} />
                          <div className="min-w-0 flex-1">
                            <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-display text-base font-bold leading-tight">
                              <span className="max-w-full truncate">{row.name}</span>
                              {row.isMe && <YouTag />}
                            </p>
                            <p className="tabular mt-0.5 flex flex-wrap items-center gap-x-2 text-xs" style={{ color: 'var(--muted)' }}>
                              <span className="inline-flex items-center gap-1">
                                <FlameIcon /> {row.streak}-day streak
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>All time {row.total}</span>
                              {!row.isToday && (
                                <span>· score from {formatBoardDate(row.date)} — ask for today's link</span>
                              )}
                            </p>
                          </div>
                          <CountPill row={row} />
                          {!row.isMe && !globalLive && (
                            <button
                              type="button"
                              onClick={() => {
                                setBoard((prev) => removeEntry(prev, row.name));
                                showToast(`${row.name} removed from your leaderboard.`);
                              }}
                              className="btn-ghost grid h-10 w-10 shrink-0 place-items-center rounded-full text-base"
                              aria-label={`Remove ${row.name} from the leaderboard`}
                              title="Hatao"
                            >
                              ×
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </>
            ) : (
              <div className="px-5 py-10 text-center sm:px-6">
                <EmptyKulhad />
                <p className="mt-4 font-display text-lg font-bold">An empty kulhad, an empty board</p>
                <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
                  Add your name below and send your score link to a friend. The moment
                  they open it, you both land on each other\'s leaderboard —
                  then may the finest chai lover win.
                </p>
                <button
                  type="button"
                  onClick={handleShareScore}
                  className="btn-primary mt-5 min-h-[48px] px-6"
                >
                  Share my score
                </button>
              </div>
            )}

            <div
              className="border-t px-5 py-5 sm:px-6"
              style={{ borderColor: 'var(--border)', background: 'var(--surface-2)' }}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="sm:w-56">
                  <label htmlFor="leaderboard-name" className="text-sm font-semibold">
                    Your name
                  </label>
                  <input
                    id="leaderboard-name"
                    type="text"
                    value={settings.name}
                    maxLength={24}
                    placeholder="e.g. Pawan"
                    autoComplete="name"
                    onChange={(e) => setSetting({ name: e.target.value })}
                    className="field mt-1.5 w-full"
                  />
                </div>
                <div className="grid flex-1 grid-cols-1 gap-2 min-[420px]:grid-cols-3">
                  <button type="button" onClick={handleShareScore} className="btn-primary min-h-[48px] px-4">
                    Share my score
                  </button>
                  <button type="button" onClick={handleWhatsAppScore} className="btn-ghost min-h-[48px] px-4 font-semibold">
                    Send on WhatsApp
                  </button>
                  <button type="button" onClick={handleCopyScore} className="btn-ghost min-h-[48px] px-4 font-semibold">
                    Copy link
                  </button>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                {globalLive
                  ? 'Add your name and count your chai — your score joins the global board, and may take a few minutes to appear. Send the link so a friend can join too.'
                  : 'The link carries only your name, today\'s cups, streak and total — nothing else. Send a fresh link as your chai grows, and your score updates on their board.'}
              </p>
            </div>
          </div>
        </section>

        {/* Badges — mitti ke medal, shelf me sajte hain */}
        <section id="badges" className="reveal scroll-mt-24 pt-14 sm:pt-16">
          <p className="eyebrow">Honours, earned in clay</p>
          <h2 className="section-title">Chai Badges</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
            Har badge ek kahani hai — streak ki aag, adrak ka shauk, subah ki
            pehli chai. Jo badge milega wo chamak ke saath aayega aur yahan
            shelf me saj jayega. Band badge par uski shart likhi hai.
          </p>
          <BadgeShelf earnedDates={meta.badges} onShareBadge={handleShareBadge} sharingBadgeId={sharingBadgeId} />
        </section>

        {/* Tap game — 10 second kulhad challenge */}
        <section id="tap-game" className="reveal scroll-mt-24 pt-14 sm:pt-16">
          <p className="eyebrow">A ten-second duel</p>
          <h2 className="section-title">Kulhad Tap Game</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
            Dus second me kulhad par jitne tap, utna score. Apna score dost ko
            challenge link me bhejo — dost link kholega to use tumhara score
            todna hoga.
          </p>
          <div className="mt-6">
            <TapGame
              best={meta.tapBest}
              muted={settings.muted}
              challenge={challenge}
              onFinish={handleTapFinish}
              onShareChallenge={handleShareChallenge}
            />
          </div>
        </section>

        {/* Health */}
        <section id="health" className="reveal scroll-mt-24 pt-14 sm:pt-16">
          <p className="eyebrow">Chai and your body</p>
          <h2 className="section-title">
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
                  : `${health.teaspoons} teaspoon${health.teaspoons === 1 ? '' : 's'} of sugar across today\'s cups. For reference, keeping free sugar under about 50 g a day is a common guideline.`}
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
        <section id="customize" className="reveal scroll-mt-24 pt-14 sm:pt-16">
          <p className="eyebrow">Make it yours</p>
          <h2 className="section-title">Customize</h2>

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
        <section className="reveal pt-14 sm:pt-16">
          <p className="eyebrow">Questions</p>
          <h2 className="section-title">Good to know</h2>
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
              q="How does the leaderboard work?"
              a="Add your name and share your score link. A friend who opens it sees you on their board, and their link puts them on yours; the global board gathers everyone who counts chai here. Ranking follows today\'s cups, and an older score rests in grey so yesterday never poses as today. Real people only — never a fake name."
            />
            <Faq
              q="How do the streak flame and freeze work?"
              a="Count at least one chai a day and the flame keeps burning, one day richer. By evening, if no chai has been counted, the flame dims and shows the hours left. One freeze arrives each week: miss a day and it quietly saves your streak, then a fresh freeze comes next week. Milestones at 3, 7, 15, 30 and 100 days are celebrated, and your best streak is remembered forever."
            />
            <Faq
              q="What are the badges and the tap game?"
              a="Badges are honours your chai earns — long streaks, grand days, a devotion to ginger or masala, dawn or midnight cups. Each one arrives with a celebration, takes its place on your shelf, and can be shared. In the tap game you tap the kulhad for ten seconds to set a score, then send the challenge link and dare a friend to beat it."
            />
            <Faq
              q="How do I send my receipt to someone?"
              a="Tap Share image. On a phone it opens your share sheet so you can send the receipt picture straight to WhatsApp or Instagram. Where sharing is not supported, the same button downloads the PNG instead — Download PNG always saves it to your device."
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
          <ChaiPourAnimation muted={settings.muted} onDone={() => setPouring(false)} />
        </Suspense>
      )}

      {currentCelebration && (
        <Celebration
          item={
            currentCelebration.kind === 'badge'
              ? { kind: 'badge', badge: badgeForCelebration(currentCelebration.badgeId) }
              : currentCelebration
          }
          onClose={() => setCelebrationQueue((q) => q.slice(1))}
          onShare={handleShareCelebration}
          sharing={Boolean(sharingBadgeId)}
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

function badgeForCelebration(id) {
  return BADGES.find((b) => b.id === id) || BADGES[0];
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
            href="#leaderboard"
            className="btn-ghost hidden min-h-[44px] items-center px-4 text-sm sm:inline-flex"
          >
            Leaderboard
          </a>
          <a
            href="#badges"
            className="btn-ghost hidden min-h-[44px] items-center px-4 text-sm lg:inline-flex"
          >
            Badges
          </a>
          <a
            href="#tap-game"
            className="btn-ghost hidden min-h-[44px] items-center px-4 text-sm lg:inline-flex"
          >
            Tap Game
          </a>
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


// ---- Leaderboard presentation helpers ----

const AVATAR_TONES = [
  ['#c97b12', '#8a4d08'],
  ['#b4552d', '#7c3315'],
  ['#3f8a4f', '#256b34'],
  ['#a86408', '#6f3f04'],
  ['#9c5a2e', '#63350f'],
  ['#7a6a2f', '#4f4318'],
  ['#b03a2e', '#75231b'],
  ['#5d7a3a', '#3c5222'],
];

function avatarTone(name) {
  let hash = 0;
  for (const ch of String(name)) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

function initialsOf(name) {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = [...parts[0]][0] || '';
  const second = parts.length > 1 ? [...parts[1]][0] || '' : '';
  return (first + second).toUpperCase();
}

function Avatar({ name, size = 44, ring = null }) {
  const [from, to] = avatarTone(name);
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 select-none place-items-center rounded-full font-display font-extrabold text-white"
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.38),
        background: `linear-gradient(145deg, ${from}, ${to})`,
        boxShadow: ring
          ? `0 0 0 2px var(--surface), 0 0 0 4px ${ring}, 0 6px 16px -6px ${ring}`
          : 'inset 0 1px 0 rgba(255,255,255,0.35), 0 4px 12px -6px rgba(60,40,15,0.55)',
        textShadow: '0 1px 2px rgba(0,0,0,0.35)',
      }}
    >
      {initialsOf(name)}
    </span>
  );
}

function YouTag() {
  return (
    <span
      className="rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide"
      style={{ background: 'var(--accent)', color: '#1d1305' }}
    >
      You
    </span>
  );
}

function FlameIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="var(--terracotta)" aria-hidden="true" className="shrink-0">
      <path d="M12 2c1 3.2-1.2 4.9-2.6 6.4C8.1 9.8 7 11.2 7 13.2A5 5 0 0 0 17 13.2c0-1.6-.7-2.9-1.6-4.2-.4 1-1 1.7-1.9 2.2C13.9 8.4 13.4 4.8 12 2Zm0 20a7 7 0 0 1-7-7c0-2.8 1.5-4.9 3-6.6C9.6 6.5 11.4 4.6 11.2 1c3.4 1.9 5.3 5 5.5 8.2.7-.6 1.3-1.4 1.7-2.4C20 8.4 19 10 19 12.6A7 7 0 0 1 12 22Z" transform="scale(0.92) translate(1 0)" />
    </svg>
  );
}

function CountPill({ row }) {
  return (
    <span
      className="tabular shrink-0 rounded-full border px-3 py-1.5 text-center"
      style={{
        borderColor: row.isToday ? 'color-mix(in srgb, var(--accent) 45%, var(--border))' : 'var(--border)',
        background: row.isToday ? 'var(--accent-soft)' : 'var(--surface-2)',
      }}
      aria-label={row.isToday ? `${row.count} chai today` : `Earlier score, ${row.count} chai`}
    >
      <span className="font-display text-base font-extrabold leading-none" style={{ color: 'var(--accent-strong)' }}>
        {row.isToday ? row.count : '—'}
      </span>
      <span className="ml-1 text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
        {row.isToday ? 'cups today' : `${row.count} earlier`}
      </span>
    </span>
  );
}

const MEDALS = {
  1: { label: 'Champion', ring: '#e8b53a', pedestal: 'linear-gradient(180deg, #f3cd6b, #d9a521)', height: 64 },
  2: { label: '2nd', ring: '#b9c0c9', pedestal: 'linear-gradient(180deg, #d7dde5, #aab4c0)', height: 44 },
  3: { label: '3rd', ring: '#cd8a52', pedestal: 'linear-gradient(180deg, #e0a878, #b96f38)', height: 32 },
};

function CrownIcon() {
  return (
    <svg width="30" height="22" viewBox="0 0 30 22" aria-hidden="true" className="lb-crown">
      <path d="M3 19 1.5 6.5 9 11l6-8 6 8 7.5-4.5L27 19Z" fill="#e8b53a" stroke="#b9821a" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="15" cy="14.5" r="1.8" fill="#b4552d" />
      <circle cx="7.5" cy="15.5" r="1.3" fill="#3f8a4f" />
      <circle cx="22.5" cy="15.5" r="1.3" fill="#3f8a4f" />
    </svg>
  );
}

function PodiumSpot({ row }) {
  const medal = MEDALS[row.rank];
  const champion = row.rank === 1;
  return (
    <div
      className="lb-podium flex min-w-0 flex-col items-center text-center"
      style={{ animationDelay: `${(3 - row.rank) * 90}ms` }}
      aria-current={row.isMe ? 'true' : undefined}
    >
      <div className="flex h-7 items-end">{champion && <CrownIcon />}</div>
      <div className={champion ? 'rounded-full lb-champion-glow' : undefined}>
        <Avatar name={row.name} size={champion ? 68 : 54} ring={medal.ring} />
      </div>
      <p className="mt-2.5 flex max-w-full flex-wrap items-center justify-center gap-x-1.5 font-display text-sm font-bold leading-tight sm:text-base">
        <span className="max-w-full truncate">{row.name}</span>
        {row.isMe && <YouTag />}
      </p>
      <p className="tabular mt-1 inline-flex items-center gap-1 text-xs" style={{ color: 'var(--muted)' }}>
        <FlameIcon /> {row.streak}-day streak
      </p>
      <p className="tabular mt-1.5 font-display text-xl font-extrabold leading-none sm:text-2xl" style={{ color: 'var(--accent-strong)' }}>
        {row.count}
        <span className="ml-1 text-[11px] font-bold uppercase tracking-wide" style={{ color: 'var(--muted)' }}>
          chai aaj
        </span>
      </p>
      <div
        className="mt-3 grid w-full place-items-center rounded-t-xl font-display text-lg font-extrabold"
        style={{
          height: medal.height,
          background: medal.pedestal,
          color: 'rgba(50,32,4,0.75)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.55), inset 0 -10px 18px -12px rgba(60,40,5,0.6)',
          outline: row.isMe ? '2px solid var(--accent)' : undefined,
          outlineOffset: row.isMe ? 2 : undefined,
        }}
        aria-label={`Rank ${row.rank}`}
      >
        {row.rank}
      </div>
    </div>
  );
}

// Screenshot wala kulhad (Kulhad Tap Game jaisa): paki mitti ka tapered
// kulhad, upar malai-cream kinari, andar amber chai. Counter me chai ka
// level aaj ke count ke saath upar chadhta hai.
function CounterKulhad({ count, limit }) {
  const fill = limit > 0 ? Math.min(1, count / limit) : 0;
  const surfaceY = 124 - fill * 46;
  return (
    <svg
      className="kulhad-float h-auto w-[132px] sm:w-[172px]"
      viewBox="0 0 190 190"
      role="img"
      aria-label={`Today's kulhad, ${count} of ${limit} cups counted`}
    >
      <defs>
        <linearGradient id="counter-clay" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#cf7434" />
          <stop offset="55%" stopColor="#a44a1e" />
          <stop offset="100%" stopColor="#7c3315" />
        </linearGradient>
        <linearGradient id="counter-chai" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f0b04a" />
          <stop offset="45%" stopColor="#e8a33d" />
          <stop offset="100%" stopColor="#9c5c07" />
        </linearGradient>
        <linearGradient id="counter-shade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#3d1c05" stopOpacity="0.42" />
          <stop offset="22%" stopColor="#3d1c05" stopOpacity="0" />
          <stop offset="52%" stopColor="#fff3d6" stopOpacity="0.16" />
          <stop offset="80%" stopColor="#3d1c05" stopOpacity="0" />
          <stop offset="100%" stopColor="#3d1c05" stopOpacity="0.46" />
        </linearGradient>
        <radialGradient id="counter-surface" cx="0.42" cy="0.4" r="0.85">
          <stop offset="0%" stopColor="#f6c66b" />
          <stop offset="55%" stopColor="#e8a33d" />
          <stop offset="100%" stopColor="#a8640a" />
        </radialGradient>
        <clipPath id="counter-clip">
          <path d="M38 62h114l-11 88a16 16 0 0 1-16 13H65a16 16 0 0 1-16-13Z" />
        </clipPath>
      </defs>
      <ellipse cx="95" cy="172" rx="54" ry="9" fill="rgba(60,32,8,0.30)" />
      <path className="lb-steam" d="M74 44c0-7 5-8 5-15" fill="none" stroke="var(--muted)" strokeWidth="4" strokeLinecap="round" opacity="0.75" />
      <path className="lb-steam" style={{ animationDelay: '0.6s' }} d="M96 44c0-7 5-8 5-15" fill="none" stroke="var(--muted)" strokeWidth="4" strokeLinecap="round" opacity="0.75" />
      <path className="lb-steam" style={{ animationDelay: '1.1s' }} d="M117 44c0-7 5-8 5-15" fill="none" stroke="var(--muted)" strokeWidth="4" strokeLinecap="round" opacity="0.75" />
      <path d="M38 62h114l-11 88a16 16 0 0 1-16 13H65a16 16 0 0 1-16-13Z" fill="url(#counter-clay)" />
      <g clipPath="url(#counter-clip)">
        <rect
          x="30"
          y={surfaceY}
          width="130"
          height="120"
          fill="url(#counter-chai)"
          opacity="0.94"
          style={{ transition: 'y 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
        <path d="M34 96c18 8 40 11 61 11s43-3 61-11" fill="none" stroke="#fff3d6" strokeWidth="4" strokeLinecap="round" opacity="0.4" />
        <path d="M42 126c16 7 34 10 53 10s37-3 53-10" fill="none" stroke="#5d2c0c" strokeWidth="4" strokeLinecap="round" opacity="0.35" />
        <rect x="30" y="52" width="130" height="16" fill="#000" opacity="0.16" />
        <rect x="30" y="52" width="130" height="118" fill="url(#counter-shade)" />
        <path d="M54 76c-2 26 0 52 4 74" fill="none" stroke="#fff3d6" strokeWidth="5" strokeLinecap="round" opacity="0.28" />
      </g>
      <ellipse cx="95" cy="62" rx="57" ry="10" fill="#f3d9ae" stroke="#93420f" strokeWidth="4" />
      <ellipse cx="95" cy="62" rx="46" ry="7" fill="url(#counter-surface)" />
      <ellipse cx="78" cy="60" rx="16" ry="3" fill="#fff3d6" opacity="0.65" />
      <path d="M84 63c7 2.4 15 2.4 22 0" fill="none" stroke="#fff3d6" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
    </svg>
  );
}

function MiniKulhadIcon() {
  return (
    <svg width="26" height="24" viewBox="0 0 190 190" aria-hidden="true" className="shrink-0">
      <path d="M38 62h114l-11 88a16 16 0 0 1-16 13H65a16 16 0 0 1-16-13Z" fill="#a44a1e" />
      <path d="M43 104h104l-6 46a16 16 0 0 1-16 13H65a16 16 0 0 1-16-13Z" fill="#e8a33d" opacity="0.95" />
      <ellipse cx="95" cy="62" rx="57" ry="12" fill="#f3d9ae" stroke="#93420f" strokeWidth="7" />
      <ellipse cx="95" cy="62" rx="44" ry="8" fill="#e8a33d" />
    </svg>
  );
}

function EmptyKulhad() {
  return (
    <svg width="96" height="84" viewBox="0 0 96 84" className="mx-auto" role="img" aria-label="Khaali kulhad">
      <path className="lb-steam" d="M38 26c0-4 3-5 3-9" fill="none" stroke="var(--muted)" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
      <path className="lb-steam" style={{ animationDelay: '0.7s' }} d="M50 26c0-4 3-5 3-9" fill="none" stroke="var(--muted)" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
      <path d="M24 34h48l-5.5 34a8 8 0 0 1-8 6.5h-21a8 8 0 0 1-8-6.5Z" fill="var(--terracotta)" opacity="0.9" />
      <path d="M24 34h48l-1.6 10H25.6Z" fill="#000" opacity="0.14" />
      <ellipse cx="48" cy="34" rx="24" ry="4.5" fill="var(--accent-soft)" stroke="var(--terracotta)" strokeWidth="2" />
      <path d="M31 52c5 3 11 4.5 17 4.5S60 55 65 52" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity="0.45" />
    </svg>
  );
}

function formatBoardDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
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
