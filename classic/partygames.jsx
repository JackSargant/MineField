// Original quick games: Bottle It, Dead On, Wrong 'Un.
// Each takes { players, starter, onClose, onDraw } and reports drinks through onClose.
const { useState: useP, useRef: usePR } = React;

// ─── SHARED LAYOUT ────────────────────────────────────────────
function Stage({ children, footer }) {
  return (
    <div style={{
      position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
      padding: '24px 22px calc(env(safe-area-inset-bottom, 0px) + 20px)',
    }}>
      <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>{children}</div>
      <div style={{ paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>{footer}</div>
    </div>
  );
}

const Big = ({ children, color = C.fg, size = 52 }) => (
  <h2 style={{
    fontFamily: FONT_DISPLAY, fontWeight: 900, fontSize: size, lineHeight: 0.95, margin: 0,
    color, overflowWrap: 'anywhere',
  }}>{children}</h2>
);

const Copy = ({ children }) => (
  <p style={{ fontFamily: FONT_MONO, fontSize: 15, lineHeight: 1.6, color: C.fg, margin: '16px 0 0' }}>{children}</p>
);

function PlayerPicker({ players, exclude, selected, onPick }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 18 }}>
      {players.map((p, i) => i === exclude ? null : (
        <button key={i} onClick={() => onPick(i)} aria-pressed={selected === i} style={{
          minHeight: 44, padding: '8px 14px', borderRadius: 3, cursor: 'pointer',
          background: selected === i ? p.color : C.surface2, color: selected === i ? '#0a0a0a' : p.color,
          border: `1px solid ${p.color}`, fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 18,
        }}>{p.name}</button>
      ))}
    </div>
  );
}

// Passes the phone to every player in turn. The secret only shows while held.
// Everyone gets the same screens, so nobody can tell who was given something different.
function SecretPass({ players, starter, secretFor, onDone }) {
  const [step, setStep] = useP(0);
  const [holding, setHolding] = useP(false);
  const [seen, setSeen] = useP(false);
  const idx = (starter + step) % players.length;
  const player = players[idx];

  const show = () => { setHolding(true); setSeen(true); };
  const hide = () => setHolding(false);
  const next = () => {
    if (step + 1 >= players.length) { onDone(); return; }
    setHolding(false); setSeen(false); setStep(step + 1);
  };
  const isKey = (e) => e.key === ' ' || e.key === 'Enter';

  return (
    <Stage footer={
      <StencilButton disabled={!seen || holding} onClick={next}>
        {step + 1 >= players.length ? "Everyone's seen it" : 'Hide and pass on'}
      </StencilButton>
    }>
      <div style={{ fontFamily: FONT_MONO, fontSize: 14, marginBottom: 6 }}>Pass the phone to</div>
      <Big color={player.color}>{player.name}</Big>
      <button
        onPointerDown={show} onPointerUp={hide} onPointerLeave={hide} onPointerCancel={hide} onBlur={hide}
        onKeyDown={(e) => isKey(e) && show()} onKeyUp={(e) => isKey(e) && hide()}
        onContextMenu={(e) => e.preventDefault()}
        style={{
          width: '100%', height: 260, marginTop: 20, padding: 20, cursor: 'pointer',
          background: holding ? C.fg : C.surface2, color: holding ? '#0a0a0a' : C.fg,
          border: `2px solid ${player.color}`, borderRadius: 4,
          fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 28, lineHeight: 1.15,
          touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none',
        }}>{holding ? secretFor(idx) : 'Hold to peek'}</button>
      <Copy>Keep it to yourself. It hides when you let go.</Copy>
    </Stage>
  );
}

// ─── BOTTLE IT ────────────────────────────────────────────────
// A hidden fuse is set in taps. One tap is compulsory; three in a go wins the
// right to choose who gets the bottle next.
const POT_MAX = 5;
const BRAVE_TAPS = 3;

function BottleItGame({ players, starter, onClose }) {
  const [fuse] = useP(() => 2 + Math.floor(Math.random() * 8)); // blows on tap 2–9
  const [taps, setTaps] = useP(0);
  const [mine, setMine] = useP(0); // taps by the current player this go
  const [holder, setHolder] = useP(starter);
  const player = players[holder];
  const pot = Math.min(POT_MAX, taps);
  const blown = taps >= fuse;
  const brave = mine >= BRAVE_TAPS;

  const tap = () => {
    if (blown || brave) return;
    if (taps + 1 >= fuse && navigator.vibrate) navigator.vibrate([80, 40, 300]);
    setTaps(taps + 1);
    setMine(mine + 1);
  };
  const passTo = (i) => { setHolder(i); setMine(0); };

  if (blown) {
    return (
      <Stage footer={<StencilButton kind="danger" onClick={() => onClose(pot, holder)}>{player.name} drank {pot}</StencilButton>}>
        <Big color={C.danger} size={92}>POP!</Big>
        <Copy>It went off in <b style={{ color: player.color }}>{player.name}</b>'s hands. They drink the pot: <b>{pot} sips</b>.</Copy>
      </Stage>
    );
  }

  if (brave) {
    return (
      <Stage footer={null}>
        <Big color={player.color}>{player.name}</Big>
        <Copy>Three taps and still standing. Choose who gets the bottle next. The pot's at {pot}.</Copy>
        <PlayerPicker players={players} exclude={holder} onPick={passTo} />
      </Stage>
    );
  }

  const nextIdx = (holder + 1) % players.length;
  return (
    <Stage footer={
      <StencilButton kind="ghost" disabled={mine === 0} onClick={() => passTo(nextIdx)}>
        {mine === 0 ? 'Tap at least once' : `Bottle it, pass to ${players[nextIdx].name}`}
      </StencilButton>
    }>
      <Big color={player.color}>{player.name}</Big>
      <button onClick={tap} aria-label={`Tap the bottle. Pot is ${pot}`} style={{
        display: 'block', width: 240, height: 240, margin: '28px auto 0', borderRadius: '50%', cursor: 'pointer',
        background: ['#f5d000', '#f5d000', '#f9b010', '#fc8c1c', '#fe6425', '#ff3a2d'][pot],
        border: '6px solid #0a0a0a', boxShadow: `0 0 0 3px ${C.line}`, color: '#0a0a0a',
        fontFamily: FONT_DISPLAY, fontWeight: 900, touchAction: 'manipulation',
      }}>
        <span key={taps} style={{ display: 'block', fontSize: 110, lineHeight: 0.9, animation: 'mfPop 160ms ease-out' }}>{pot}</span>
        <span style={{ fontSize: 22 }}>{pot === POT_MAX ? 'IN THE POT, MAX' : 'IN THE POT'}</span>
      </button>
      <Copy>
        {mine === 0 ? 'Tap the bottle to add a sip.' : `${BRAVE_TAPS - mine} more and you choose who's next. Or bottle it.`}
      </Copy>
    </Stage>
  );
}

// ─── DEAD ON ──────────────────────────────────────────────────
const TARGET_SECONDS = 7;

function DeadOnGame({ players, starter, onClose }) {
  const [step, setStep] = useP(0);
  const [running, setRunning] = useP(false);
  const [times, setTimes] = useP({}); // playerIdx -> seconds, to 2 decimal places
  const startedAt = usePR(0);
  const idx = (starter + step) % players.length;

  if (step >= players.length) {
    const off = (i) => Math.round(Math.abs(times[i] - TARGET_SECONDS) * 100);
    const ranked = players.map((_, i) => i).sort((a, b) => off(a) - off(b));
    const worst = off(ranked[ranked.length - 1]);
    const losers = ranked.filter(i => off(i) === worst);
    return (
      <Stage footer={
        <StencilButton kind="danger" onClick={() => onClose({ drinks: losers.map(i => ({ idx: i, n: 2 })) })}>
          {losers.map(i => players[i].name).join(' and ')} drank 2
        </StencilButton>
      }>
        <Big>Who was dead on?</Big>
        <div style={{ marginTop: 18 }}>
          {ranked.map(i => {
            const lost = losers.includes(i);
            return (
              <div key={i} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
                padding: '8px 0', borderBottom: `1px solid ${C.line}`,
              }}>
                <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 900, fontSize: 24, color: players[i].color }}>{players[i].name}</span>
                <span style={{ fontFamily: FONT_MONO, fontSize: 15, color: lost ? C.danger : C.fg }}>
                  {times[i].toFixed(2)}s{lost ? ', drinks 2' : ''}
                </span>
              </div>
            );
          })}
        </div>
      </Stage>
    );
  }

  const start = () => { startedAt.current = performance.now(); setRunning(true); };
  const stop = () => {
    const secs = Math.round((performance.now() - startedAt.current) / 10) / 100;
    setTimes({ ...times, [idx]: secs });
    setRunning(false);
    setStep(step + 1);
  };

  return (
    <Stage footer={
      <StencilButton key={running ? 'stop' : 'start'} kind={running ? 'danger' : 'primary'}
        onClick={running ? stop : start} style={{ padding: '44px 22px', fontSize: 40 }}>
        {running ? 'Stop' : 'Start'}
      </StencilButton>
    }>
      <div style={{ fontFamily: FONT_MONO, fontSize: 14, marginBottom: 6 }}>{step + 1} of {players.length}</div>
      <Big color={players[idx].color}>{players[idx].name}</Big>
      <Copy>
        {running
          ? `Counting. Hit stop at exactly ${TARGET_SECONDS} seconds.`
          : `Hit start, count in your head, then stop at exactly ${TARGET_SECONDS} seconds. Times are revealed at the end.`}
      </Copy>
    </Stage>
  );
}

// ─── WRONG 'UN ────────────────────────────────────────────────
// Pairs of questions whose answers could pass for each other. `title` and
// `body` match the prompt shape, so drawPrompt can keep them from repeating.
const WRONG_UN_QUESTIONS = [
  ["How many pints makes a good night?", "How many pints before you text an ex?"],
  ["How old were you when you had your first pint?", "How old were you when you had your first kiss?"],
  ["How many press-ups could you do right now?", "How many chicken nuggets could you eat in one go?"],
  ["What's the most you'd pay for a haircut?", "What's the most you'd pay for a takeaway for one?"],
  ["How many minutes do you spend in the shower?", "How many minutes late are you, usually?"],
  ["Rate your dancing out of 10.", "Rate your cooking out of 10."],
  ["How many hours could you go without your phone?", "How many hours do you last on a night out?"],
  ["How many times a week do you exercise?", "How many times a week do you get food delivered?"],
  ["How much would it take for you to shave your head?", "How much would it take for you to delete every photo on your phone?"],
  ["Who here would you want next to you in a fight?", "Who here would last longest in a zombie apocalypse?"],
  ["Who here would get arrested on holiday?", "Who here would miss the flight?"],
  ["Who here takes longest to get ready?", "Who here spends the most on clothes?"],
  ["Who here gives the best advice?", "Who here is the best liar?"],
  ["Name a celebrity you'd have a pint with.", "Name a celebrity you'd hate to be stuck in a lift with."],
  ["Name a good place for a stag do.", "Name a place you'd never go back to."],
  ["Name something you'd find in a glovebox.", "Name something you'd find in a messy kitchen drawer."],
  ["Name a film you could watch again tonight.", "Name a film that's overrated."],
  ["Name a food you could eat every day.", "Name the best hangover food."],
  ["Name an animal you reckon you could beat in a fight.", "Name an animal you'd keep as a pet."],
  ["Name a song that gets you dancing.", "Name your karaoke song."],
  ["Name a job you'd be terrible at.", "Name a job you'd do for free."],
  ["Name a crisp flavour you love.", "Name a crisp flavour that should be banned."],
  ["Name a sport you'd be decent at.", "Name a sport that's boring to watch."],
  ["Name something you'd never lend a mate.", "Name something you always lose."],
  ["Describe your driving in one word.", "Describe your last holiday in one word."],
  ["Name the best thing to eat at 3am.", "Name the worst thing to eat on a train."],
].map(([title, body]) => ({ title, body }));

function WrongUnGame({ players, starter, onClose, onDraw }) {
  const [round] = useP(() => {
    const { title, body } = onDraw('wrongun', WRONG_UN_QUESTIONS);
    const flip = Math.random() < 0.5;
    return {
      question: flip ? body : title, odd: flip ? title : body,
      wrongUn: Math.floor(Math.random() * players.length),
    };
  });
  const [phase, setPhase] = useP('pass'); // pass | answer | argue | result
  const [accused, setAccused] = useP(null);
  const culprit = players[round.wrongUn];

  if (phase === 'pass') {
    return <SecretPass players={players} starter={starter} onDone={() => setPhase('answer')}
      secretFor={(i) => i === round.wrongUn ? round.odd : round.question} />;
  }

  if (phase === 'answer') {
    return (
      <Stage footer={<StencilButton onClick={() => setPhase('argue')}>Show the question</StencilButton>}>
        <Big>Answer out loud</Big>
        <Copy>
          Go round the table, starting with <b style={{ color: players[starter].color }}>{players[starter].name}</b>.
          Just your answer. Don't say what your question was.
        </Copy>
        <Copy>One of you had a different question, and might not know it yet.</Copy>
      </Stage>
    );
  }

  if (phase === 'argue') {
    return (
      <Stage footer={
        <StencilButton disabled={accused === null} onClick={() => setPhase('result')}>
          {accused === null ? 'Pick who the table blames' : `Blame ${players[accused].name}`}
        </StencilButton>
      }>
        <div style={{ fontFamily: FONT_MONO, fontSize: 14, marginBottom: 8 }}>The question was</div>
        <Big color={C.hazard} size={36}>{round.question}</Big>
        <Copy>Someone answered a different one. Argue it out, then point on three. Who got the most fingers?</Copy>
        <PlayerPicker players={players} selected={accused} onPick={setAccused} />
      </Stage>
    );
  }

  const caught = accused === round.wrongUn;
  const drinks = caught
    ? [{ idx: round.wrongUn, n: 3 }]
    : players.map((_, i) => ({ idx: i, n: 1 })).filter(d => d.idx !== round.wrongUn);
  return (
    <Stage footer={
      <StencilButton kind="danger" onClick={() => onClose({ drinks })}>
        {caught ? `${culprit.name} drank 3` : 'Everyone else drank 1'}
      </StencilButton>
    }>
      <Big color={caught ? C.hazard : C.danger}>{caught ? 'Got them.' : 'Wrong person.'}</Big>
      <Copy>The wrong 'un was <b style={{ color: culprit.color }}>{culprit.name}</b>. Their question was:</Copy>
      <div style={{ marginTop: 12 }}><Big size={30}>{round.odd}</Big></div>
      <Copy>{caught ? `${culprit.name} takes 3 sips.` : `Everyone except ${culprit.name} takes 1 sip.`}</Copy>
    </Stage>
  );
}

Object.assign(window, { Stage, Big, Copy, PlayerPicker, SecretPass, BottleItGame, DeadOnGame, WrongUnGame });
