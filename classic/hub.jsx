// Home screen, game list, and the screen that runs the quick games on their own
const { useState: useH } = React;

const APP_NAME = ['LAST', 'ORDERS.']; // working title, one entry per line

// To add a game: list it here, then give it a component in QUICK_GAMES below.
const GAMES = [
  { id: 'minefield', name: 'MINEFIELD', min: 2, max: MAX_PLAYERS, color: C.hazard,
    tag: 'Cross the board. Mind the mines.' },
  { id: 'bottle', name: 'BOTTLE IT', min: 2, max: MAX_PLAYERS, color: '#ff6fa3',
    tag: 'Push your luck before it blows.',
    how: 'Every tap adds a sip to the pot, up to 5. Tap at least once, then pass it on or push your luck. Survive three taps in one go and you choose who gets it next. If it blows, you drink the pot.' },
  { id: 'wrongun', name: "WRONG 'UN", min: 4, max: MAX_PLAYERS, color: '#c77dff',
    tag: 'One of you got a different question.',
    how: "Everyone secretly gets the same question, except one of you. Answer out loud, then work out who the wrong 'un is. Catch them and they drink 3. Blame the wrong person and everyone else drinks 1." },
  { id: 'deadon', name: 'DEAD ON', min: 2, max: MAX_PLAYERS, color: '#1fd1b2',
    tag: 'Stop the clock at 7 seconds.',
    how: 'Take turns to stop a hidden timer at exactly 7 seconds. No counting out loud. Furthest out drinks 2.' },
  { id: 'chicken', name: 'CHICKEN', min: 2, max: MAX_PLAYERS, color: '#ff8d2a',
    tag: 'Two thumbs. One fuse. Who bottles it?',
    how: 'Two players each hold a thumb on the screen while a hidden fuse burns. Let go first and you drink 2. If it blows while you are both holding, you both drink 3.' },
  { id: 'herd', name: 'HERD', min: 4, max: MAX_PLAYERS, color: '#7dd956',
    tag: 'Rude would you rathers. Follow the crowd.',
    how: 'Everyone secretly answers the same would you rather. The smaller side drinks 2. If it is a dead heat, everyone drinks 1.' },
  { id: 'dirty', name: 'DIRTY MONEY', min: 4, max: MAX_PLAYERS, color: '#f5d000',
    tag: 'Make a deal. Break it.',
    how: 'Everyone secretly puts 0 to 3 sips in the pot, and drinks what they put in. Whoever puts in the least drinks the pot instead, up to 5. If you all put in the same, nobody drinks.' },
  { id: 'mutiny', name: 'MUTINY', min: 5, max: MAX_PLAYERS, color: '#ff6fa3',
    tag: 'Keep half the table happy, or walk the plank.',
    how: 'The captain shares out one sip per player, however they like. Then everyone else votes in secret. Overthrow the captain and they drink the lot, up to 5, and anyone loyal drinks 1. If the captain survives, you drink what you were given and rebels drink 2 extra. A tie saves the captain.' },
  { id: 'lastman', name: 'LAST MAN STANDING', min: 5, max: MAX_PLAYERS, color: C.danger,
    tag: 'Quick-fire knockouts.',
    how: 'Phone in the middle. Do what it says, fast. The slowest is out and drinks 1. Last one left hands out 5.' },
  { id: 'safe', name: 'SAFE CRACKER', min: 2, max: MAX_PLAYERS, color: '#3da9ff',
    tag: 'Warmer. Colder. Tick tock.',
    how: 'Find the number from 1 to 100. Take turns to try one, and it tells you if you are warmer or colder than the last try. You get 8 seconds each. Too slow and you drink 1. Crack it and hand out 3.' },
  { id: 'steady', name: 'STEADY HANDS', min: 2, max: MAX_PLAYERS, color: '#c77dff',
    tag: 'Trace the line. It gets thinner.',
    how: 'Trace the line to the bottom without coming off. The more sips you have had tonight, the thinner it gets. Whoever gets the least far drinks 2. If you all finish, the slowest drinks.' },
  { id: 'higher', name: 'HIGHER OR LOWER', min: 2, max: MAX_PLAYERS, color: '#ff8d2a',
    tag: 'Beat the deck and hand out sips.',
    how: 'Call whether the next card is higher or lower. Get three in a row and hand out 3 sips. Get one wrong and you drink. The deck wins ties.' },
  { id: 'bomb', name: 'NUMBER BOMB', min: 3, max: MAX_PLAYERS, color: C.danger,
    tag: 'Pick a tile. Avoid the bomb.',
    how: 'Pass the phone round. Everyone secretly picks a tile, and one of them is the bomb. Whoever picked it drinks 3.' },
  { id: 'flip', name: 'FLIP & BET', min: 2, max: MAX_PLAYERS, color: '#3da9ff',
    tag: 'Call it wrong and drink.',
    how: 'Pass the phone round. Everyone secretly picks heads or tails, then the coin flips. Wrong side drinks 1.' },
  { id: 'wheel', name: 'WHEEL OF MISFORTUNE', min: 2, max: MAX_PLAYERS, color: '#7dd956',
    tag: 'Spin to see who drinks.',
    how: 'Spin the wheel. Whoever it lands on drinks 2.' },
];

const gameFits = (g, count) => count >= g.min && count <= g.max;

function HubScreen({ players, onPlay, onEditGroup }) {
  const count = players.length;
  const hasGroup = count >= 2;
  const fits = hasGroup ? GAMES.filter(g => gameFits(g, count)) : GAMES;
  const hidden = GAMES.length - fits.length;

  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', background: C.bg }}>
      <div style={{ paddingTop: 'env(safe-area-inset-top, 0px)', background: C.bg }}>
        <HazardStripes height={10} />
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '24px 22px calc(env(safe-area-inset-bottom, 0px) + 24px)' }}>
        <a href="../" style={{ display: 'inline-block', padding: '10px 0', marginBottom: 14, color: C.hazard, fontFamily: FONT_MONO, fontSize: 14 }}>‹ Back to the new games</a>
        <h1 style={{
          fontFamily: FONT_DISPLAY, fontWeight: 900, fontSize: 76, lineHeight: 0.85, letterSpacing: -1,
          margin: 0, color: C.fg, textShadow: `4px 4px 0 ${C.danger}`,
        }}>{APP_NAME.map(line => <div key={line}>{line}</div>)}</h1>

        {/* Group and tally */}
        <button onClick={onEditGroup} style={{
          width: '100%', marginTop: 24, padding: 14, textAlign: 'left', cursor: 'pointer',
          background: C.surface, border: `1px solid ${C.line}`, borderRadius: 4, color: C.fg,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: FONT_MONO, fontSize: 13 }}>
            <span>{hasGroup ? `${count} players · sips tonight` : "Who's playing?"}</span>
            <span style={{ color: C.hazard }}>{hasGroup ? 'Edit' : 'Add names'}</span>
          </div>
          {hasGroup && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', marginTop: 10 }}>
              {players.map((p, i) => (
                <span key={i} style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 18, color: p.color }}>
                  {p.name} <span style={{ color: C.fg }}>{p.total || 0}</span>
                </span>
              ))}
            </div>
          )}
        </button>

        <StencilButton style={{ marginTop: 14 }}
          onClick={() => onPlay(fits[Math.floor(Math.random() * fits.length)].id)}>
          Pick for us
        </StencilButton>

        {/* Games */}
        <div style={{ marginTop: 22, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {fits.map(g => (
            <button key={g.id} onClick={() => onPlay(g.id)} style={{
              width: '100%', padding: '14px 16px', textAlign: 'left', cursor: 'pointer',
              background: C.surface, border: `1px solid ${C.line}`, borderRadius: 4, color: C.fg,
            }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 900, fontSize: 28, lineHeight: 1, color: g.color }}>{g.name}</span>
                <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: C.mute, whiteSpace: 'nowrap' }}>{g.min}–{g.max}</span>
              </div>
              <div style={{ fontFamily: FONT_MONO, fontSize: 13, color: C.mute, marginTop: 6 }}>{g.tag}</div>
            </button>
          ))}
        </div>
        {hidden > 0 && (
          <div style={{ fontFamily: FONT_MONO, fontSize: 12, color: C.mute, marginTop: 12, lineHeight: 1.5 }}>
            {hidden} more {hidden === 1 ? 'game needs' : 'games need'} a different number of players.
          </div>
        )}
        <div style={{ fontFamily: FONT_MONO, fontSize: 12, color: C.mute, marginTop: 24, textAlign: 'center' }}>
          Drink responsibly. Soft drinks count.
        </div>
      </div>
    </div>
  );
}

const QUICK_GAMES = {
  bottle: BottleItGame, wrongun: WrongUnGame, deadon: DeadOnGame,
  chicken: ChickenGame, safe: SafeCrackerGame, steady: SteadyHandsGame,
  dirty: DirtyMoneyGame, herd: HerdGame, lastman: LastManGame, mutiny: MutinyGame,
  higher: HigherLowerGame, flip: FlipGame, wheel: WheelGame,
  bomb: (props) => <RouletteReveal {...props} skipIntro />,
};

// Runs a quick game round after round, moving the starting player along each time
function PlayScreen({ gameId, players, setPlayers, onDraw, onExit }) {
  const game = GAMES.find(g => g.id === gameId);
  const QuickGame = QUICK_GAMES[gameId];
  const [starter, setStarter] = useH(() => Math.floor(Math.random() * players.length));
  const [phase, setPhase] = useH('ready'); // ready | playing | done
  const [result, setResult] = useH([]);    // [{ idx, n }]

  const finish = (count, victimIdx) => {
    const drinks = toDrinkList(count, victimIdx);
    setPlayers(ps => addDrinks(ps, drinks));
    setResult(drinks);
    // A game can name who starts next, such as Mutiny's captain
    setStarter(count && count.next !== undefined ? count.next : (starter + 1) % players.length);
    setPhase('done');
  };

  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', background: C.bg }}>
      <div style={{
        padding: 'calc(env(safe-area-inset-top, 0px) + 6px) 18px 6px',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <button onClick={onExit} style={{
          background: 'none', border: 'none', color: C.fg, fontFamily: FONT_MONO, fontSize: 13,
          padding: '10px 10px 10px 0', cursor: 'pointer',
        }}>◂ All games</button>
        <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 16, color: game.color }}>{game.name}</span>
      </div>
      <HazardStripes height={6} />

      <div style={{ flex: 1, position: 'relative', minHeight: 0 }}>
        {phase === 'playing' ? (
          <QuickGame players={players} starter={starter} onDraw={onDraw} onClose={finish} />
        ) : (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', padding: '28px 22px calc(env(safe-area-inset-bottom, 0px) + 20px)' }}>
            <div style={{ flex: 1, overflowY: 'auto' }}>
              {phase === 'ready' ? (
                <>
                  <h2 style={{ fontFamily: FONT_DISPLAY, fontWeight: 900, fontSize: 60, lineHeight: 0.9, margin: 0, color: game.color }}>{game.name}</h2>
                  <p style={{ fontFamily: FONT_MONO, fontSize: 15, lineHeight: 1.6, color: C.fg, marginTop: 20 }}>{game.how}</p>
                </>
              ) : (
                <>
                  <h2 style={{ fontFamily: FONT_DISPLAY, fontWeight: 900, fontSize: 44, lineHeight: 0.9, margin: '0 0 18px' }}>
                    {result.length ? 'DRINK UP.' : 'NOBODY DRINKS.'}
                  </h2>
                  {result.map(({ idx, n }) => (
                    <div key={idx} style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'baseline',
                      padding: '10px 0', borderBottom: `1px solid ${C.line}`,
                    }}>
                      <span style={{ fontFamily: FONT_DISPLAY, fontWeight: 900, fontSize: 28, color: players[idx].color }}>{players[idx].name}</span>
                      <span style={{ fontFamily: FONT_MONO, fontSize: 14 }}>{n} {n === 1 ? 'sip' : 'sips'} · {players[idx].total} tonight</span>
                    </div>
                  ))}
                </>
              )}
            </div>
            <div style={{ fontFamily: FONT_MONO, fontSize: 14, margin: '14px 0' }}>
              Phone to <span style={{ color: players[starter].color }}>{players[starter].name}</span>
            </div>
            <StencilButton onClick={() => setPhase('playing')}>{phase === 'ready' ? 'Start' : 'Next round'}</StencilButton>
          </div>
        )}
      </div>
    </div>
  );
}

Object.assign(window, { GAMES, HubScreen, PlayScreen });
