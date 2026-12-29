// More original quick games: Chicken, Safe Cracker, Steady Hands, Dirty Money, Herd, Last Man Standing, Mutiny.
// Uses Stage, Big, Copy and PlayerPicker from partygames.jsx.
const { useState: useQ, useRef: useQR, useEffect: useQE } = React;

// ─── SHARED ───────────────────────────────────────────────────
// Adds up { playerIdx: sips } tallies into the list onClose expects
function tallyToDrinks(...tallies) {
  const sum = {};
  tallies.forEach(t => Object.entries(t).forEach(([idx, n]) => { sum[idx] = (sum[idx] || 0) + n; }));
  return Object.entries(sum).filter(([, n]) => n > 0).map(([idx, n]) => ({ idx: Number(idx), n }));
}

// Lets a winner spread `count` sips round the table. onDone gets { playerIdx: sips }.
function HandOut({ players, from, count, title, doneLabel = 'Drink up', maxEach = Infinity, onDone }) {
  const [given, setGiven] = useQ({});
  const used = Object.values(given).reduce((a, b) => a + b, 0);
  const left = count - used;
  return (
    <Stage footer={
      <>
        {used > 0 && <StencilButton kind="ghost" onClick={() => setGiven({})}>Start again</StencilButton>}
        <StencilButton kind="danger" disabled={left > 0} onClick={() => onDone(given)}>
          {left > 0 ? `${left} left to hand out` : doneLabel}
        </StencilButton>
      </>
    }>
      <Big color={players[from].color}>{players[from].name}</Big>
      <Copy>{title} Hand out {count} sips. Tap a name for each one.</Copy>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 18 }}>
        {players.map((p, i) => i === from ? null : (
          <button key={i} disabled={left === 0 || (given[i] || 0) >= maxEach} onClick={() => setGiven({ ...given, [i]: (given[i] || 0) + 1 })} style={{
            minHeight: 48, padding: '8px 14px', borderRadius: 3, cursor: 'pointer',
            background: given[i] ? p.color : C.surface2, color: given[i] ? '#0a0a0a' : p.color,
            border: `1px solid ${p.color}`, fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 20,
          }}>{p.name}{given[i] ? ` ${given[i]}` : ''}</button>
        ))}
      </div>
    </Stage>
  );
}

// Passes the phone round for a private choice. onDone gets { playerIdx: value }.
// `question` can be a function of the player; `skip` leaves one player out.
function SecretPick({ players, starter, skip, question, options, onDone }) {
  const [step, setStep] = useQ(0);
  const [open, setOpen] = useQ(false);
  const [picks, setPicks] = useQ({});
  const order = players.map((_, i) => (starter + i) % players.length).filter(i => i !== skip);
  const idx = order[step];
  const player = players[idx];

  const pick = (value) => {
    const next = { ...picks, [idx]: value };
    if (step + 1 >= order.length) { onDone(next); return; }
    setPicks(next); setOpen(false); setStep(step + 1);
  };

  if (!open) {
    return (
      <Stage footer={<StencilButton onClick={() => setOpen(true)}>I'm {player.name}</StencilButton>}>
        <div style={{ fontFamily: FONT_MONO, fontSize: 14, marginBottom: 6 }}>Pass the phone to</div>
        <Big color={player.color}>{player.name}</Big>
        <Copy>Don't let anyone see what you pick. {step + 1} of {order.length}.</Copy>
      </Stage>
    );
  }
  return (
    <Stage footer={null}>
      <Big size={36}>{typeof question === 'function' ? question(idx) : question}</Big>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 22 }}>
        {options.map(o => (
          <button key={o.value} onClick={() => pick(o.value)} style={{
            width: '100%', minHeight: o.tall ? 130 : 68, padding: '12px 16px', cursor: 'pointer',
            background: C.surface2, border: `2px solid ${player.color}`, borderRadius: 4, color: C.fg,
            fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 25, lineHeight: 1.1,
          }}>{o.label}</button>
        ))}
      </div>
    </Stage>
  );
}

const ResultRow = ({ player, children, lost }) => (
  <div style={{
    display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10,
    padding: '8px 0', borderBottom: `1px solid ${C.line}`,
  }}>
    <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 900, fontSize: 24, color: player.color }}>{player.name}</span>
    <span style={{ fontFamily: FONT_MONO, fontSize: 14, textAlign: 'right', color: lost ? C.danger : C.fg }}>{children}</span>
  </div>
);

// ─── CHICKEN ──────────────────────────────────────────────────
// Two thumbs, one hidden fuse. In bigger groups it's a duel between neighbours.
function ChickenGame({ players, starter, onClose }) {
  const pair = [starter, (starter + 1) % players.length];
  const [held, setHeld] = useQ([false, false]);
  const [phase, setPhase] = useQ('wait'); // wait | burning | done
  const [secs, setSecs] = useQ(0);
  const [result, setResult] = useQ(null); // { blown } | { chicken, spare }
  // Pointer events can land between renders, so the live state is kept in a ref
  const live = useQR({ held: [false, false], phase: 'wait', startedAt: 0, fuse: 0, timer: null });
  useQE(() => () => clearInterval(live.current.timer), []);

  const end = (res) => {
    const L = live.current;
    clearInterval(L.timer);
    L.phase = 'done';
    setResult(res); setPhase('done');
    if (res.blown && navigator.vibrate) navigator.vibrate([80, 40, 300]);
  };
  const press = (k, e) => {
    const L = live.current;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
    L.held[k] = true;
    setHeld([...L.held]);
    if (L.phase !== 'wait' || !L.held[0] || !L.held[1]) return;
    L.phase = 'burning';
    L.startedAt = performance.now();
    L.fuse = 3000 + Math.random() * 9000;
    setPhase('burning');
    L.timer = setInterval(() => {
      const t = performance.now() - L.startedAt;
      setSecs(Math.floor(t / 1000));
      if (t >= L.fuse) end({ blown: true });
    }, 50);
  };
  const release = (k) => {
    const L = live.current;
    if (!L.held[k]) return;
    L.held[k] = false;
    setHeld([...L.held]);
    if (L.phase === 'burning') {
      end({ chicken: k, spare: Math.max(0, L.fuse - (performance.now() - L.startedAt)) / 1000 });
    }
  };

  if (phase === 'done') {
    const drinks = result.blown ? pair.map(idx => ({ idx, n: 3 })) : [{ idx: pair[result.chicken], n: 2 }];
    const loser = result.blown ? null : players[pair[result.chicken]];
    return (
      <Stage footer={
        <StencilButton kind="danger" onClick={() => onClose({ drinks })}>
          {result.blown ? 'Both drank 3' : `${loser.name} drank 2`}
        </StencilButton>
      }>
        <Big color={C.danger} size={84}>{result.blown ? 'BOOM.' : 'CHICKEN!'}</Big>
        <Copy>
          {result.blown
            ? 'Neither of you let go. Brave, stupid, and 3 sips each.'
            : <><b style={{ color: loser.color }}>{loser.name}</b> let go with {result.spare.toFixed(1)} seconds left on the fuse. 2 sips.</>}
        </Copy>
      </Stage>
    );
  }

  const pad = (k) => {
    const p = players[pair[k]];
    return (
      <button key={k} aria-label={`${p.name}'s thumb pad`}
        onPointerDown={(e) => press(k, e)} onPointerUp={() => release(k)}
        onPointerCancel={() => release(k)} onLostPointerCapture={() => release(k)}
        onContextMenu={(e) => e.preventDefault()}
        style={{
          flex: 1, width: '100%', border: 'none', cursor: 'pointer', padding: 20,
          transform: k === 1 ? 'rotate(180deg)' : 'none',
          background: held[k] ? p.color : C.surface2, color: held[k] ? '#0a0a0a' : p.color,
          fontFamily: FONT_DISPLAY, fontWeight: 900, fontSize: 44, lineHeight: 1,
          touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none',
        }}>
        {p.name}
        <span style={{ display: 'block', fontFamily: FONT_MONO, fontWeight: 400, fontSize: 15, marginTop: 10 }}>
          {held[k] ? "Don't let go" : 'Hold your thumb here'}
        </span>
      </button>
    );
  };
  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>
      {pad(1)}
      <div style={{
        height: 84, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: phase === 'burning' ? C.danger : C.bg, color: C.fg,
        fontFamily: FONT_DISPLAY, fontWeight: 900, fontSize: phase === 'burning' ? 56 : 22,
      }}>{phase === 'burning' ? secs : 'The fuse lights when you both hold'}</div>
      {pad(0)}
    </div>
  );
}

// ─── SAFE CRACKER ─────────────────────────────────────────────
const SAFE_SECONDS = 8;
const SAFE_MARGIN = 2; // this close counts as cracked

function SafeCrackerGame({ players, starter, onClose }) {
  const [code] = useQ(() => 1 + Math.floor(Math.random() * 100));
  const [step, setStep] = useQ(0);
  const [phase, setPhase] = useQ('ready'); // ready | dial | cracked
  const [dial, setDial] = useQ(50);
  const [left, setLeft] = useQ(SAFE_SECONDS);
  const [tries, setTries] = useQ([]); // { idx, value, verdict }
  const [slow, setSlow] = useQ({});   // playerIdx -> sips for running out of time
  const [note, setNote] = useQ('');
  const idx = (starter + step) % players.length;
  const player = players[idx];

  useQE(() => {
    if (phase !== 'dial') return;
    const deadline = performance.now() + SAFE_SECONDS * 1000;
    setLeft(SAFE_SECONDS);
    const timer = setInterval(() => {
      const ms = deadline - performance.now();
      setLeft(Math.max(0, Math.ceil(ms / 1000)));
      if (ms > 0) return;
      clearInterval(timer);
      setSlow(s => ({ ...s, [idx]: (s[idx] || 0) + 1 }));
      setNote(`${player.name} ran out of time and drinks 1.`);
      setStep(step + 1);
      setPhase('ready');
    }, 100);
    return () => clearInterval(timer);
  }, [phase, step]);

  const attempt = () => {
    const gap = Math.abs(dial - code);
    if (gap <= SAFE_MARGIN) { setPhase('cracked'); return; }
    const last = tries[tries.length - 1];
    const lastGap = last ? Math.abs(last.value - code) : null;
    const verdict = lastGap === null ? 'First try' : gap < lastGap ? 'Warmer' : gap > lastGap ? 'Colder' : 'Same';
    setTries([...tries, { idx, value: dial, verdict }]);
    setNote('');
    setStep(step + 1);
    setPhase('ready');
  };

  if (phase === 'cracked') {
    return <HandOut players={players} from={idx} count={3} title={`Cracked it. The code was ${code}.`}
      onDone={(given) => onClose({ drinks: tallyToDrinks(slow, given) })} />;
  }

  if (phase === 'ready') {
    return (
      <Stage footer={<StencilButton onClick={() => setPhase('dial')}>Start the clock</StencilButton>}>
        <div style={{ fontFamily: FONT_MONO, fontSize: 14, marginBottom: 6 }}>Phone to</div>
        <Big color={player.color}>{player.name}</Big>
        <Copy>
          {note && <b style={{ color: C.danger }}>{note} </b>}
          Find the number from 1 to 100. You get one try and {SAFE_SECONDS} seconds.
        </Copy>
        <div style={{ marginTop: 18 }}>
          {[...tries].reverse().slice(0, 6).map((t, i) => (
            <div key={tries.length - i} style={{
              display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: `1px solid ${C.line}`,
              fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 24,
            }}>
              <span style={{ color: players[t.idx].color }}>{players[t.idx].name}</span>
              <span>{t.value} <span style={{
                color: t.verdict === 'Warmer' ? C.danger : t.verdict === 'Colder' ? '#3da9ff' : C.mute,
              }}>{t.verdict}</span></span>
            </div>
          ))}
        </div>
      </Stage>
    );
  }

  const last = tries[tries.length - 1];
  return (
    <Stage footer={<StencilButton onClick={attempt}>Try {dial}</StencilButton>}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Big color={player.color} size={40}>{player.name}</Big>
        <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 900, fontSize: 48, color: left <= 3 ? C.danger : C.fg }}>{left}</span>
      </div>
      <div style={{ fontFamily: FONT_DISPLAY, fontWeight: 900, fontSize: 150, lineHeight: 1, textAlign: 'center', marginTop: 30 }}>{dial}</div>
      <input type="range" min={1} max={100} value={dial} aria-label="Safe dial"
        onChange={(e) => setDial(Number(e.target.value))}
        style={{ width: '100%', height: 48, accentColor: C.hazard, marginTop: 20 }} />
      <Copy>{last ? `Last try was ${last.value}. ${last.verdict}.` : 'Nobody has tried yet.'}</Copy>
    </Stage>
  );
}

// ─── STEADY HANDS ─────────────────────────────────────────────
const TRACK = { w: 320, h: 420, top: 24, bottom: 396 };

function SteadyHandsGame({ players, starter, onClose }) {
  // One track per round, so everyone traces the same line
  const [wave] = useQ(() => ({ a: Math.random() * 6.28, b: Math.random() * 6.28 }));
  const [step, setStep] = useQ(0);
  const [runs, setRuns] = useQ({});       // playerIdx -> { reach: 0–1, ms }
  const [reachY, setReachY] = useQ(TRACK.top);
  const [active, setActive] = useQ(false);
  const drag = useQR(null);               // { x, y, max, startedAt } while tracing
  const idx = (starter + step) % players.length;
  const lineX = (y) => 160 + 65 * Math.sin(y * 0.0187 + wave.a) + 15 * Math.sin(y * 0.0449 + wave.b);

  if (step >= players.length) {
    const ranked = players.map((_, i) => i).sort((a, b) => runs[b].reach - runs[a].reach || runs[a].ms - runs[b].ms);
    const loser = ranked[ranked.length - 1];
    return (
      <Stage footer={
        <StencilButton kind="danger" onClick={() => onClose(2, loser)}>{players[loser].name} drank 2</StencilButton>
      }>
        <Big>Shakiest hands</Big>
        <div style={{ marginTop: 18 }}>
          {ranked.map(i => (
            <ResultRow key={i} player={players[i]} lost={i === loser}>
              {runs[i].reach === 1 ? `Done in ${(runs[i].ms / 1000).toFixed(1)}s` : `${Math.floor(runs[i].reach * 100)}% of the way`}
              {i === loser ? ', drinks 2' : ''}
            </ResultRow>
          ))}
        </div>
      </Stage>
    );
  }

  const player = players[idx];
  const run = runs[idx];
  const half = Math.max(14, 26 - (player.total || 0) * 0.4); // thinner the more you've had

  const locate = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * TRACK.w, y: (e.clientY - r.top) / r.height * TRACK.h };
  };
  const finish = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const reach = Math.min(1, Math.max(0, (d.max - TRACK.top) / (TRACK.bottom - TRACK.top)));
    setActive(false);
    setRuns(r => ({ ...r, [idx]: { reach, ms: performance.now() - d.startedAt } }));
  };
  const down = (e) => {
    if (run || drag.current) return;
    const p = locate(e);
    if (Math.abs(p.y - TRACK.top) > 30 || Math.abs(p.x - lineX(TRACK.top)) > 36) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
    drag.current = { ...p, max: TRACK.top, startedAt: performance.now() };
    setActive(true);
  };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    const p = locate(e);
    // Check along the whole stroke, so a fast swipe can't jump across a bend
    const n = Math.max(1, Math.ceil(Math.hypot(p.x - d.x, p.y - d.y) / 3));
    for (let i = 1; i <= n; i++) {
      const x = d.x + (p.x - d.x) * i / n, y = d.y + (p.y - d.y) * i / n;
      const off = Math.abs(x - lineX(y)) > half;
      // Nothing counts as off for the first bit, so an off-centre first touch isn't an instant loss
      if (y > TRACK.top + 30 && off) { finish(); return; }
      d.max = Math.max(d.max, y);
      if (d.max >= TRACK.bottom) { finish(); return; }
    }
    d.x = p.x; d.y = p.y;
    setReachY(d.max);
  };

  const ys = Array.from({ length: 94 }, (_, i) => TRACK.top + i * 4);
  const band = `M ${ys.map(y => `${lineX(y) - half} ${y}`).join(' L ')} L ${[...ys].reverse().map(y => `${lineX(y) + half} ${y}`).join(' L ')} Z`;
  const done = !!run;

  return (
    <Stage footer={done && (
      <StencilButton onClick={() => { setReachY(TRACK.top); setStep(step + 1); }}>
        {step + 1 >= players.length ? 'See the results' : 'Pass it on'}
      </StencilButton>
    )}>
      <Big color={player.color} size={40}>{player.name}</Big>
      {/* Fixed height: if this changed mid-trace, the track would shift under the finger */}
      <div style={{ fontFamily: FONT_MONO, fontSize: 14, lineHeight: '20px', margin: '8px 0 12px', height: 40 }}>
        {done ? (run.reach === 1 ? `Made it in ${(run.ms / 1000).toFixed(1)}s.` : `Off the line at ${Math.floor(run.reach * 100)}%.`)
          : active ? 'Stay on the line.' : 'Start on the circle. Trace it to the bottom.'}
      </div>
      <svg viewBox={`0 0 ${TRACK.w} ${TRACK.h}`} role="img" aria-label="Line to trace"
        onPointerDown={down} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish}
        onContextMenu={(e) => e.preventDefault()}
        style={{
          display: 'block', width: 'min(100%, 45vh)', aspectRatio: `${TRACK.w} / ${TRACK.h}`, margin: '0 auto',
          background: C.surface, border: `1px solid ${C.line}`, borderRadius: 4,
          touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none',
        }}>
        <defs><clipPath id="traced"><rect x="0" y="0" width={TRACK.w} height={reachY} /></clipPath></defs>
        <path d={band} fill={C.dim2} />
        <path d={band} fill={player.color} clipPath="url(#traced)" />
        <circle cx={lineX(TRACK.top)} cy={TRACK.top} r="20" fill={player.color} stroke="#0a0a0a" strokeWidth="3" />
        <rect x={lineX(TRACK.bottom) - half - 8} y={TRACK.bottom - 4} width={half * 2 + 16} height="8" fill={C.fg} />
      </svg>
    </Stage>
  );
}

// ─── DIRTY MONEY ──────────────────────────────────────────────
// You drink what you put in, unless you put in the least: then you drink the pot.
// Everyone matching means nobody drinks, so there's a deal to be made and broken.
function dirtyMoneyResult(puts, count) {
  const list = Array.from({ length: count }, (_, i) => puts[i]);
  const least = Math.min(...list);
  const pot = Math.min(5, list.reduce((a, b) => a + b, 0));
  const tight = list.map((_, i) => i).filter(i => list[i] === least);
  if (tight.length === count) return { pot, tight: [], sips: {} };
  const share = Math.ceil(pot / tight.length);
  const sips = {};
  list.forEach((n, i) => { sips[i] = n === least ? share : n; });
  return { pot, tight, sips };
}

function DirtyMoneyGame({ players, starter, onClose }) {
  const [phase, setPhase] = useQ('talk'); // talk | pick | result
  const [puts, setPuts] = useQ(null);

  if (phase === 'talk') {
    return (
      <Stage footer={<StencilButton onClick={() => setPhase('pick')}>Enough talk</StencilButton>}>
        <Big>Make a deal</Big>
        <Copy>If you all put in the same, nobody drinks. Agree a number between 0 and 3.</Copy>
        <Copy>Then pass the phone round and see who's lying.</Copy>
      </Stage>
    );
  }
  if (phase === 'pick') {
    return <SecretPick players={players} starter={starter} question="How many sips are you putting in?"
      options={[0, 1, 2, 3].map(n => ({ value: n, label: String(n) }))}
      onDone={(picks) => { setPuts(picks); setPhase('result'); }} />;
  }
  const { pot, tight, sips } = dirtyMoneyResult(puts, players.length);
  const order = players.map((_, i) => i).sort((a, b) => puts[a] - puts[b]);
  return (
    <Stage footer={
      <StencilButton kind="danger" onClick={() => onClose({ drinks: tallyToDrinks(sips) })}>
        {tight.length ? 'Everyone drank' : 'Nobody drinks'}
      </StencilButton>
    }>
      <Big>{tight.length ? 'Tight gits' : 'Honour among thieves'}</Big>
      <Copy>
        {!tight.length ? 'You all put in the same. Nobody drinks.'
          : `The pot was ${pot}. ${tight.length > 1 ? 'The tightest split it.' : `${players[tight[0]].name} drinks the lot.`} Everyone else drinks what they put in.`}
      </Copy>
      <div style={{ marginTop: 14 }}>
        {order.map(i => (
          <ResultRow key={i} player={players[i]} lost={tight.includes(i)}>
            put in {puts[i]}{tight.length ? `, drinks ${sips[i]}` : ''}
          </ResultRow>
        ))}
      </div>
    </Stage>
  );
}

// ─── HERD ─────────────────────────────────────────────────────
const HERD_QUESTIONS = [
  ["Fart loudly every time you sit down", "Burp every time you say hello"],
  ["Your nan reads out your search history at Christmas", "Your boss reads out your group chat at work"],
  ["Walk in on your parents", "Have your parents walk in on you"],
  ["Drink a pint from the drip tray", "Lick the pub toilet door handle"],
  ["Sweat gravy", "Cry vinegar"],
  ["Nipples the size of dinner plates", "A belly button that whistles"],
  ["Poo yourself on a first date", "Poo yourself on your first day at work"],
  ["Your ex's name tattooed on your arse", "Your best mate's face tattooed on your thigh"],
  ["Send a nude to the family group chat", "Send a nude to the work group chat"],
  ["Only ever use pub toilets", "Only ever use festival portaloos"],
  ["Your mum writes your dating profile", "Your mates send all your messages"],
  ["Moan out loud every time you eat", "Shout your own name every time you sneeze"],
  ["Get caught naked by your neighbours", "Get caught naked by your boss"],
  ["Toenails for teeth", "Teeth for toenails"],
  ["Never use loo roll again", "Never brush your teeth again"],
  ["Shave off your eyebrows", "Wax your entire arse"],
  ["Smell faintly of wee forever", "Think everyone else smells of wee forever"],
  ["Your sex noises are your ringtone", "Your ringtone is your sex noise"],
  ["Wear your dad's used pants for a day", "Wear your mate's used pants for a day"],
  ["Suck a stranger's toe", "Have a stranger suck your toe"],
  ["Be famous for having a weird arse", "Go viral for crying in a kebab shop"],
  ["Sleep in a bed of pork scratchings", "Bathe in warm lager"],
  ["Live commentary on every poo", "Live commentary every time you have sex"],
  ["Get dumped over the pub speakers", "Get dumped by your ex's mum"],
  ["Hiccup whenever you're turned on", "Fart whenever you tell a lie"],
  ["Do the big shop in a gimp suit", "Do a wedding speech in a mankini"],
  ["A permanent wedgie", "Permanent trapped wind"],
  ["Hands for feet", "Feet for hands"],
  ["Fart in a packed lift", "Fart in a job interview"],
  ["Your camera roll on the pub telly", "Your messages on the pub telly"],
  ["Pubes for eyebrows", "Eyebrows for pubes"],
  ["Clog the toilet at your partner's parents'", "Break the bed at your partner's parents'"],
  ["Call your boss \"daddy\" by accident", "Call your partner \"mum\" by accident"],
  ["Hairy tongue", "Hairy eyeballs"],
].map(([title, body]) => ({ title, body }));

function herdResult(picks, count) {
  const sides = { A: [], B: [] };
  for (let i = 0; i < count; i++) sides[picks[i]].push(i);
  const { A, B } = sides;
  if (!A.length || !B.length) return { sides, losers: [], n: 0 };
  if (A.length === B.length) return { sides, losers: [...A, ...B], n: 1 };
  return { sides, losers: A.length < B.length ? A : B, n: 2 };
}

function HerdGame({ players, starter, onClose, onDraw }) {
  const [q] = useQ(() => onDraw('herd', HERD_QUESTIONS));
  const [picks, setPicks] = useQ(null);

  if (!picks) {
    return <SecretPick players={players} starter={starter} question="Would you rather…"
      options={[{ value: 'A', label: q.title, tall: true }, { value: 'B', label: q.body, tall: true }]}
      onDone={setPicks} />;
  }
  const { sides, losers, n } = herdResult(picks, players.length);
  const side = (key, text) => (
    <div style={{ marginTop: 20 }}>
      <Big size={26} color={C.hazard}>{text}</Big>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', marginTop: 8 }}>
        {sides[key].length === 0 && <span style={{ fontFamily: FONT_MONO, fontSize: 14, color: C.mute }}>Nobody</span>}
        {sides[key].map(i => (
          <span key={i} style={{ fontFamily: FONT_DISPLAY, fontWeight: 900, fontSize: 24, color: players[i].color }}>{players[i].name}</span>
        ))}
      </div>
    </div>
  );
  return (
    <Stage footer={
      <StencilButton kind="danger" onClick={() => onClose({ drinks: losers.map(idx => ({ idx, n })) })}>
        {!n ? 'Nobody drinks' : n === 1 ? 'Everyone drank 1' : `${losers.map(i => players[i].name).join(', ')} drank 2`}
      </StencilButton>
    }>
      <Big>{!n ? "You're all as bad" : n === 1 ? 'Dead heat' : 'Black sheep drink'}</Big>
      {side('A', q.title)}
      {side('B', q.body)}
      <Copy>{!n ? 'Everyone picked the same, so nobody drinks.' : n === 1 ? 'Split down the middle. Everyone takes 1.' : 'The smaller side takes 2 sips each. Explain yourselves.'}</Copy>
    </Stage>
  );
}

// ─── LAST MAN STANDING ────────────────────────────────────────
const LAST_IS_OUT = 'Last one to do it is out.';
const KNOCKOUTS = [
  ['Touch your nose', LAST_IS_OUT],
  ['Hands on your head', LAST_IS_OUT],
  ['Thumb on the table', LAST_IS_OUT],
  ['Stick your tongue out', LAST_IS_OUT],
  ['Stand up', LAST_IS_OUT],
  ['Cross your arms', LAST_IS_OUT],
  ['Salute', LAST_IS_OUT],
  ['Cover your ears', LAST_IS_OUT],
  ['Hold up three fingers', LAST_IS_OUT],
  ['Point at the bar', LAST_IS_OUT],
  ['Point at the tallest person', LAST_IS_OUT],
  ['Hands behind your back', LAST_IS_OUT],
  ['Shut your eyes', LAST_IS_OUT],
  ["Don't move", 'First one to move is out.'],
  ["Don't smile", 'First one to smile is out.'],
  ["Don't speak", 'First one to make a noise is out.'],
  ['Point at someone', 'Most fingers is out.'],
].map(([title, body]) => ({ title, body }));

function LastManGame({ players, onClose, onDraw }) {
  const [out, setOut] = useQ([]);
  const [phase, setPhase] = useQ('ready'); // ready | wait | go
  const [task, setTask] = useQ(null);
  const [picked, setPicked] = useQ(null);
  const standing = players.map((_, i) => i).filter(i => !out.includes(i));

  useQE(() => {
    if (phase !== 'wait') return;
    const timer = setTimeout(() => {
      setTask(onDraw('lastman', KNOCKOUTS));
      setPhase('go');
      if (navigator.vibrate) navigator.vibrate(200);
    }, 1500 + Math.random() * 3500);
    return () => clearTimeout(timer);
  }, [phase]);

  if (standing.length === 1) {
    return <HandOut players={players} from={standing[0]} count={5} title="Last man standing."
      onDone={(given) => onClose({ drinks: tallyToDrinks(Object.fromEntries(out.map(i => [i, 1])), given) })} />;
  }

  if (phase === 'wait') {
    return (
      <div style={{
        position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: C.bgDeep,
      }}><Big size={64}>Wait for it…</Big></div>
    );
  }

  if (phase === 'go') {
    return (
      <Stage footer={
        <>
          <StencilButton kind="ghost" onClick={() => { setPicked(null); setPhase('ready'); }}>Too close, go again</StencilButton>
          <StencilButton kind="danger" disabled={picked === null}
            onClick={() => { setOut([...out, picked]); setPicked(null); setPhase('ready'); }}>
            {picked === null ? 'Tap who is out' : `${players[picked].name} is out`}
          </StencilButton>
        </>
      }>
        <div style={{ background: C.hazard, padding: '26px 18px', borderRadius: 4 }}>
          <Big color="#0a0a0a" size={68}>{task.title}</Big>
        </div>
        <Copy>{task.body}</Copy>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
          {standing.map(i => (
            <button key={i} aria-pressed={picked === i} onClick={() => setPicked(i)} style={{
              minHeight: 44, padding: '8px 14px', borderRadius: 3, cursor: 'pointer',
              background: picked === i ? players[i].color : C.surface2, color: picked === i ? '#0a0a0a' : players[i].color,
              border: `1px solid ${players[i].color}`, fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 18,
            }}>{players[i].name}</button>
          ))}
        </div>
      </Stage>
    );
  }

  const justOut = out.length ? players[out[out.length - 1]] : null;
  return (
    <Stage footer={<StencilButton onClick={() => setPhase('wait')}>{out.length ? 'Next knockout' : "Everyone's ready"}</StencilButton>}>
      <Big>{standing.length} still in</Big>
      <Copy>
        {justOut
          ? <><b style={{ color: justOut.color }}>{justOut.name}</b> is out and takes 1 sip.</>
          : 'Put the phone in the middle, face up. Glasses down.'}
      </Copy>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', marginTop: 18 }}>
        {players.map((p, i) => (
          <span key={i} style={{
            fontFamily: FONT_DISPLAY, fontWeight: 900, fontSize: 28,
            color: out.includes(i) ? C.dim : p.color, textDecoration: out.includes(i) ? 'line-through' : 'none',
          }}>{p.name}</span>
        ))}
      </div>
    </Stage>
  );
}

// ─── MUTINY ───────────────────────────────────────────────────
// The captain openly shares out sips, then everyone else votes in secret.
// Backing the wrong side costs you, so the captain only has to keep half happy.
const MUTINY_CAP = 5; // most a beaten captain drinks, and most they can give one player

function mutinyResult(given, votes, captain) {
  const voters = Object.keys(votes).map(Number);
  const rebels = voters.filter(i => votes[i] === 'mutiny');
  const loyal = voters.filter(i => votes[i] === 'loyal');
  const won = rebels.length > loyal.length; // a tie saves the captain
  const sips = {};
  if (won) {
    const pot = Object.values(given).reduce((a, b) => a + b, 0);
    sips[captain] = Math.min(MUTINY_CAP, pot);
    loyal.forEach(i => { sips[i] = 1; });
  } else {
    voters.forEach(i => { sips[i] = (given[i] || 0) + (votes[i] === 'mutiny' ? 2 : 0); });
  }
  return { won, rebels, loyal, sips };
}

function MutinyGame({ players, starter: captain, onClose }) {
  const [given, setGiven] = useQ(null);
  const [result, setResult] = useQ(null);
  const boss = players[captain];

  if (!given) {
    return <HandOut players={players} from={captain} count={players.length} doneLabel="Put it to the vote" maxEach={MUTINY_CAP}
      title="You're the captain. Do this out loud, and keep half of them sweet. No more than 5 each." onDone={setGiven} />;
  }
  if (!result) {
    return <SecretPick players={players} starter={captain} skip={captain}
      question={(i) => given[i] ? `${boss.name} gave you ${given[i]}. Loyal or mutiny?` : `${boss.name} let you off. Loyal or mutiny?`}
      options={[{ value: 'loyal', label: 'Stay loyal', tall: true }, { value: 'mutiny', label: 'Mutiny', tall: true }]}
      onDone={(votes) => {
        const r = mutinyResult(given, votes, captain);
        setResult({ ...r, next: r.won ? r.rebels[Math.floor(Math.random() * r.rebels.length)] : captain });
      }} />;
  }

  const { won, rebels, loyal, sips, next } = result;
  const row = (i, role) => (
    <ResultRow key={i} player={players[i]} lost={sips[i] > 0}>{role}, {sips[i] ? `drinks ${sips[i]}` : 'safe'}</ResultRow>
  );
  return (
    <Stage footer={
      <StencilButton kind="danger" onClick={() => onClose({ drinks: tallyToDrinks(sips), next })}>Drink up</StencilButton>
    }>
      <Big color={won ? C.danger : C.hazard}>{won ? 'Overthrown!' : 'The captain holds'}</Big>
      <Copy>
        {rebels.length} for mutiny, {loyal.length} loyal.{' '}
        {won
          ? <><b style={{ color: players[next].color }}>{players[next].name}</b> is the new captain.</>
          : <><b style={{ color: boss.color }}>{boss.name}</b> stays in charge. Rebels drink 2 extra.</>}
      </Copy>
      <div style={{ marginTop: 14 }}>
        {won && row(captain, 'Captain')}
        {rebels.map(i => row(i, 'Rebel'))}
        {loyal.map(i => row(i, 'Loyal'))}
      </div>
    </Stage>
  );
}

Object.assign(window, {
  MutinyGame, mutinyResult,
  ChickenGame, SafeCrackerGame, SteadyHandsGame, DirtyMoneyGame, HerdGame, LastManGame,
  dirtyMoneyResult, herdResult, tallyToDrinks,
});
