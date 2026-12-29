// MINEFIELD — drinking game prototype
const { useState, useEffect, useRef, useMemo } = React;

// ─── DESIGN TOKENS ────────────────────────────────────────────
const C = {
  bg:        '#0b0a08',
  bgDeep:    '#050504',
  surface:   '#161410',
  surface2:  '#1f1c16',
  line:      '#2a261d',
  hazard:    '#f5d000',
  hazardDim: '#8a7600',
  danger:    '#ff3a2d',
  dangerDim: '#7a1a14',
  olive:     '#7d8a4a',
  fg:        '#f4ede0',
  mute:      '#a8a18c', // readable secondary text
  dim:       '#6b6657',
  dim2:      '#3d3a32',
};

const FONT_DISPLAY = '"Big Shoulders Stencil Display", "Big Shoulders Display", Impact, sans-serif';
const FONT_MONO    = '"Space Mono", "JetBrains Mono", ui-monospace, monospace';

// Player colors — vivid, distinct, tactical
const PLAYER_COLORS = [
  '#f5d000', // hazard yellow
  '#ff3a2d', // danger red
  '#3da9ff', // tactical blue
  '#7dd956', // toxic green
  '#c77dff', // purple
  '#ff8d2a', // orange
  '#ff6fa3', // pink
  '#e8e3d4', // off-white
  '#1fd1b2', // teal
  '#6a6cff', // indigo
  '#b0764c', // brown
  '#8fa3b5', // steel
];
const MAX_PLAYERS = PLAYER_COLORS.length;

// ─── DRINKS ───────────────────────────────────────────────────
// Games report drinks as (count, playerIdx) or ({ drinks: [{ idx, n }] })
function toDrinkList(count, playerIdx) {
  if (count && Array.isArray(count.drinks)) return count.drinks;
  return typeof count === 'number' && count > 0 ? [{ idx: playerIdx, n: count }] : [];
}
// `drinks` is this Minefield game, `total` is the whole night
function addDrinks(players, list) {
  return players.map((p, idx) => {
    const hit = list.find(d => d.idx === idx);
    return hit ? { ...p, drinks: (p.drinks || 0) + hit.n, total: (p.total || 0) + hit.n } : p;
  });
}

// ─── TILE GENERATION ──────────────────────────────────────────
// Tile types: prompt-drink, prompt-dare, prompt-hotseat, prompt-rule, prompt-safe, mine, roulette
function generateBoard(length, seed) {
  // Weighted distribution. Always START at 0, FINISH at length-1.
  // Sprinkle: ~35% mine, ~18% roulette, ~47% prompts/safe
  const weights = [
    ['drink',     18],
    ['dare',      8],
    ['minigame',  8],
    ['hotseat',   6],
    ['rule',      4],
    ['safe',      3],
    ['mine',      35],
    ['roulette',  18],
  ];
  const bag = [];
  weights.forEach(([k, w]) => { for (let i = 0; i < w; i++) bag.push(k); });

  // simple seeded RNG
  let s = seed;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 0xffffffff; };

  const tiles = [{ kind: 'start' }];
  // ensure not too many mines in a row
  let mineStreak = 0;
  for (let i = 1; i < length - 1; i++) {
    let pick;
    for (let tries = 0; tries < 6; tries++) {
      pick = bag[Math.floor(rand() * bag.length)];
      if (pick === 'mine' && mineStreak >= 2) continue;
      break;
    }
    mineStreak = pick === 'mine' ? mineStreak + 1 : 0;
    tiles.push({ kind: pick, revealed: false });
  }
  tiles.push({ kind: 'finish' });
  return tiles;
}

// ─── SNAKE PATH LAYOUT ────────────────────────────────────────
// Returns {col, row} for each tile index, going right→down→left→down…
function snakeCoord(i, cols) {
  const row = Math.floor(i / cols);
  const inRow = i % cols;
  const col = row % 2 === 0 ? inRow : (cols - 1 - inRow);
  return { col, row };
}

// ─── PROMPT DRAWING ───────────────────────────────────────────
// Draws like a shuffled deck: no card repeats until its category runs out.
// `seen` maps kind → keys already drawn, and is updated in place.
function drawPrompt(kind, pools, seen) {
  const has = (k) => Array.isArray(pools[k]) && pools[k].length > 0;
  // Armory can empty a category, so borrow from another one
  const from = has(kind) ? kind : ['drink', 'dare', 'minigame', 'hotseat', 'rule', 'safe'].find(has);
  if (!from) {
    return { kind: 'safe', prompt: { title: 'ALL CLEAR', body: 'The Armory is empty. Nothing happens.' } };
  }
  const key = (p) => `${p.title}|${p.body}`;
  const pool = pools[from];
  let drawn = seen[from] || [];
  let left = pool.filter(p => !drawn.includes(key(p)));
  if (left.length === 0) {
    // reshuffle, keeping the last card out so it can't come up twice in a row
    drawn = drawn.slice(-1);
    left = pool.filter(p => !drawn.includes(key(p)));
    if (left.length === 0) left = pool;
  }
  const prompt = left[Math.floor(Math.random() * left.length)];
  seen[from] = [...drawn, key(prompt)];
  return { kind: from, prompt };
}

// ─── SESSION SAVE ─────────────────────────────────────────────
// Keeps the roster and any game in progress across a page refresh.
const SESSION_KEY = 'minefield.session.v1';

// First visit: bring over the names already added in the new version
function groupFromNewApp() {
  try {
    const names = JSON.parse(localStorage.getItem('last-orders-v1')).names.slice(0, 12);
    if (names.length < 2) return null;
    return { screen: 'home', players: names.map((n, i) => ({ name: n.toUpperCase(), color: PLAYER_COLORS[i], pos: 0, drinks: 0, total: 0 })) };
  } catch (e) { return null; }
}

function loadSession() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY));
    if (!s || !Array.isArray(s.players) || s.players.length === 0) return groupFromNewApp();
    s.players = s.players.map(p => ({ ...p, total: p.total || 0 }));
    const playable = Array.isArray(s.board) && s.board.length > 1 && !!s.players[s.turn];
    if (s.screen === 'game' && !playable) s.screen = 'home';
    if (s.screen === 'win' && !s.winner) s.screen = 'home';
    if (s.screen === 'play' && !GAMES.some(g => g.id === s.gameId)) s.screen = 'home';
    if (!['game', 'win', 'play'].includes(s.screen)) s.screen = 'home';
    return s;
  } catch (e) { return null; }
}

function saveSession(session) {
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) {}
}

// ═════════════════════════════════════════════════════════════
// ROOT APP
// ═════════════════════════════════════════════════════════════
function App() {
  const tweakDefaults = /*EDITMODE-BEGIN*/{
    "boardLength": 28,
    "boardCols": 4,
    "intensity": "spicy",
    "mineFlash": true
  }/*EDITMODE-END*/;
  const [saved] = useState(loadSession);
  const [t, setTweak] = useTweaks({ ...tweakDefaults, ...(saved?.config || {}) });

  const [screen, setScreen] = useState(saved?.screen || 'home'); // home | group | play | intro | setup | armory | game | win
  const [gameId, setGameId] = useState(saved?.gameId || null); // quick game being played, or waiting on the group
  const [players, setPlayers] = useState(saved?.players || []);
  const [board, setBoard] = useState(() => saved?.board || generateBoard(28, 42));
  const [turn, setTurn] = useState(saved?.turn || 0);
  const [winner, setWinner] = useState(saved?.winner || null);
  const seenPrompts = useRef(saved?.seen || {});
  const resumeReveal = useRef(saved?.reveal || null); // card that was open before a refresh
  const [prompts, setPromptsState] = useState(() => {
    const loaded = loadPrompts();
    window.MINEFIELD_PROMPTS = loaded; // ensure live pool ready before first game
    return loaded;
  });
  const setPrompts = (p) => { savePrompts(p); setPromptsState(p); };

  const persist = (extra) => saveSession({
    players, seen: seenPrompts.current,
    config: { boardLength: t.boardLength, boardCols: t.boardCols },
    ...extra,
  });
  // GameScreen saves games itself, between moves
  useEffect(() => {
    if (screen === 'game') return;
    persist(screen === 'win' ? { screen, winner } : screen === 'play' ? { screen, gameId } : { screen: 'home' });
  }, [screen, gameId, players, winner, t.boardLength, t.boardCols]);

  const openGame = (id) => {
    setGameId(id);
    const game = GAMES.find(g => g.id === id);
    if (!gameFits(game, players.length)) setScreen('group');
    else setScreen(id === 'minefield' ? 'intro' : 'play');
  };
  const saveGroup = (group) => {
    setPlayers(group);
    const game = GAMES.find(g => g.id === gameId); // set if they tapped a game before adding names
    if (!game || !gameFits(game, group.length)) setScreen('home');
    else setScreen(gameId === 'minefield' ? 'intro' : 'play');
  };

  const startGame = (newPlayers) => {
    setPlayers(newPlayers.map(p => ({ ...p, pos: 0, drinks: 0 })));
    setBoard(generateBoard(t.boardLength, Math.floor(Math.random() * 999999)));
    setTurn(Math.floor(Math.random() * newPlayers.length)); // going first is a big edge, so draw for it
    setWinner(null);
    resumeReveal.current = null;
    setScreen('game');
  };

  return (
    <>
    <div style={{
      position: 'fixed', inset: 0, background: C.bg,
      color: C.fg, fontFamily: FONT_MONO, overflow: 'hidden',
      display: 'flex', justifyContent: 'center',
    }}>
      <div style={{ position: 'relative', width: '100%', maxWidth: 480, height: '100%', overflow: 'hidden' }}>
        {screen === 'home' && (
          <HubScreen players={players} onPlay={openGame}
            onEditGroup={() => { setGameId(null); setScreen('group'); }} />
        )}
        {screen === 'group' && (
          <SetupScreen initial={players} onBack={() => setScreen('home')} onStart={saveGroup} />
        )}
        {screen === 'play' && (
          <PlayScreen gameId={gameId} players={players} setPlayers={setPlayers}
            onDraw={(kind, pool) => drawPrompt(kind, { [kind]: pool }, seenPrompts.current).prompt}
            onExit={() => setScreen('home')} />
        )}
        {screen === 'intro' && <IntroScreen onHome={() => setScreen('home')} onStart={() => setScreen('setup')} onArmory={() => setScreen('armory')} />}
        {screen === 'armory' && (
          <ArmoryScreen prompts={prompts} setPrompts={setPrompts} onBack={() => setScreen('intro')} />
        )}
        {screen === 'setup' && (
          <SetupScreen board
            initial={players}
            tweaks={t}
            setTweak={setTweak}
            onBack={() => setScreen('intro')}
            onStart={startGame}
          />
        )}
        {screen === 'game' && (
          <GameScreen
            players={players} setPlayers={setPlayers}
            board={board} setBoard={setBoard}
            turn={turn} setTurn={setTurn}
            cols={t.boardCols}
            mineFlash={t.mineFlash}
            initialReveal={resumeReveal.current}
            onDraw={(kind) => drawPrompt(kind, window.MINEFIELD_PROMPTS, seenPrompts.current)}
            onSettled={(reveal) => persist({ screen: 'game', board, turn, reveal })}
            onWin={(p) => { setWinner(p); setScreen('win'); }}
            onQuit={() => setScreen('home')}
          />
        )}
        {screen === 'win' && (
          <WinScreen winner={winner} players={players}
            onAgain={() => setScreen('setup')}
            onHome={() => setScreen('home')} />
        )}
      </div>
    </div>

    <TweaksPanel title="Tweaks">
      <TweakSection label="Board" />
      <TweakSlider label="Path length" value={t.boardLength} min={16} max={40} step={2}
        onChange={(v) => setTweak('boardLength', v)} />
      <TweakSlider label="Columns" value={t.boardCols} min={3} max={5} step={1}
        onChange={(v) => setTweak('boardCols', v)} />
      <TweakSection label="Atmosphere" />
      <TweakRadio label="Intensity" value={t.intensity}
        options={[{value:'mild',label:'MILD'},{value:'spicy',label:'SPICY'},{value:'wild',label:'WILD'}]}
        onChange={(v) => setTweak('intensity', v)} />
      <TweakToggle label="Mine flash" value={t.mineFlash}
        onChange={(v) => setTweak('mineFlash', v)} />
    </TweaksPanel>
    </>
  );
}

// ═════════════════════════════════════════════════════════════
// SHARED ATOMS
// ═════════════════════════════════════════════════════════════
function HazardStripes({ height = 12, opacity = 1, style = {} }) {
  return (
    <div style={{
      height, width: '100%', opacity,
      backgroundImage: `repeating-linear-gradient(135deg, ${C.hazard} 0 14px, #0b0a08 14px 28px)`,
      ...style,
    }} />
  );
}

function StencilButton({ children, onClick, kind = 'primary', disabled, style = {} }) {
  const base = {
    primary: { bg: C.hazard, fg: '#0a0a0a', border: C.hazard },
    danger:  { bg: C.danger, fg: '#fff',    border: C.danger },
    ghost:   { bg: 'transparent', fg: C.fg, border: C.line },
  }[kind];
  return (
    <button onClick={onClick} disabled={disabled} style={{
      fontFamily: FONT_DISPLAY, fontWeight: 900,
      fontSize: 22, letterSpacing: 1.2,
      padding: '16px 22px',
      background: base.bg, color: base.fg,
      border: `2px solid ${base.border}`,
      borderRadius: 4,
      cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? 0.4 : 1,
      width: '100%',
      textTransform: 'uppercase',
      transition: 'transform 80ms',
      ...style,
    }}
    onMouseDown={(e) => !disabled && (e.currentTarget.style.transform = 'translateY(1px)')}
    onMouseUp={(e) => (e.currentTarget.style.transform = '')}
    onMouseLeave={(e) => (e.currentTarget.style.transform = '')}
    >{children}</button>
  );
}

function Tag({ children, color = C.hazard, style = {} }) {
  return (
    <span style={{
      fontFamily: FONT_MONO, fontSize: 10, letterSpacing: 1.5,
      color, border: `1px solid ${color}`,
      padding: '3px 7px 2px', borderRadius: 2,
      textTransform: 'uppercase', ...style,
    }}>{children}</span>
  );
}

function Crosshair({ size = 14, color = C.hazard }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" style={{ display: 'block' }}>
      <circle cx="7" cy="7" r="5" stroke={color} strokeWidth="1" fill="none" />
      <line x1="7" y1="0" x2="7" y2="3" stroke={color} strokeWidth="1" />
      <line x1="7" y1="11" x2="7" y2="14" stroke={color} strokeWidth="1" />
      <line x1="0" y1="7" x2="3" y2="7" stroke={color} strokeWidth="1" />
      <line x1="11" y1="7" x2="14" y2="7" stroke={color} strokeWidth="1" />
      <circle cx="7" cy="7" r="1" fill={color} />
    </svg>
  );
}

// Export to window for sibling scripts
Object.assign(window, {
  App, C, FONT_DISPLAY, FONT_MONO, PLAYER_COLORS, MAX_PLAYERS, toDrinkList, addDrinks,
  HazardStripes, StencilButton, Tag, Crosshair,
  generateBoard, snakeCoord,
});
