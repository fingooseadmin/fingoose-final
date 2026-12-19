"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { questions } from "./questions";
import {
  GOLDEN_EGG_CHANCE,
  WRONG_PENALTY,
  cheers,
  dares,
  goldenEggs,
  gooseArt,
  groans,
  pick,
  playerColors,
  shuffle
} from "./cards";
import { duckMusic, playSound, startMusic, stopMusic } from "./sounds";
import { LoadingScreen, RulesPanel, TitleScreen, useFullscreen } from "./IntroScreens";

const MAX_PLAYERS = 6;
const MIN_PLAYERS = 2;
const LETTERS = ["A", "B", "C", "D"];

/* ------------------------------------------------------------------ */
/* Game rules live in one reducer so every transition is easy to test. */
/* ------------------------------------------------------------------ */

const initialState = {
  phase: "setup",
  players: [],
  settings: { winningScore: 100, maxRounds: 20 },
  turn: 0,
  round: 1,
  deck: [],
  discard: 0,
  card: null,
  streak: 0,
  pop: null,
  reaction: null,
  banner: null,
  confetti: 0,
  log: ""
};

const unbanked = (player) => Math.max(0, player.score - player.banked);
let eventId = 0;
const nextId = () => ++eventId;

function newPlayer(name) {
  return { name, score: 0, banked: 0, double: false, shield: false, skip: false, correct: 0 };
}

function advanceTurn(state, players) {
  const { winningScore, maxRounds } = state.settings;
  if (players.some((p) => p.score >= winningScore)) {
    return { ...state, players, card: null, phase: "victory", confetti: nextId(), log: "We have a champion!" };
  }

  let turn = state.turn;
  let round = state.round;
  let list = players;
  const skipped = [];
  // Walk forward, consuming any "skip" flags. At most one lap so it always ends.
  for (let step = 0; step < list.length; step += 1) {
    turn = (turn + 1) % list.length;
    if (turn === 0) round += 1;
    if (!list[turn].skip) break;
    skipped.push(list[turn].name);
    list = list.map((p, i) => (i === turn ? { ...p, skip: false } : p));
  }

  if (round > maxRounds) {
    return { ...state, players: list, card: null, phase: "victory", round: maxRounds, confetti: nextId(), log: "Last round finished!" };
  }

  const skipNote = skipped.length ? `${skipped.join(" and ")} got goosed and skipped a turn. ` : "";
  return {
    ...state,
    players: list,
    turn,
    round,
    card: null,
    phase: "table",
    banner: { id: nextId(), name: list[turn].name, note: skipNote.trim() },
    log: `${skipNote}It's ${list[turn].name}'s turn.`
  };
}

function reducer(state, action) {
  switch (action.type) {
    case "start": {
      const players = action.names.map(newPlayer);
      return {
        ...initialState,
        settings: action.settings,
        players,
        phase: "table",
        deck: shuffle(questions.map((q) => q.id)),
        banner: { id: nextId(), name: players[0].name, note: "" },
        log: `Game on! ${players[0].name} goes first.`
      };
    }

    case "draw": {
      if (state.phase !== "table") return state;
      if (Math.random() < GOLDEN_EGG_CHANCE) {
        return {
          ...state,
          phase: "card",
          card: { id: nextId(), kind: "egg", egg: pick(goldenEggs), art: pick(gooseArt), target: null },
          log: "Wild Golden Egg!"
        };
      }
      let deck = state.deck.length ? state.deck : shuffle(questions.map((q) => q.id));
      const [qid, ...rest] = deck;
      deck = rest;
      const q = questions.find((item) => item.id === qid);
      return {
        ...state,
        deck,
        phase: "card",
        card: {
          id: nextId(),
          kind: "question",
          q,
          options: shuffle([q.answer, ...q.wrong]),
          art: pick(gooseArt),
          picked: null
        },
        log: `Question: ${q.question}`
      };
    }

    case "answer": {
      const card = state.card;
      if (!card || card.kind !== "question" || card.picked) return state;
      const right = action.option === card.q.answer;
      const player = state.players[state.turn];
      const base = card.q.points || 10;
      const delta = right ? (player.double ? base * 2 : base) : -Math.min(WRONG_PENALTY, unbanked(player));
      const players = state.players.map((p, i) =>
        i === state.turn
          ? { ...p, score: p.score + delta, double: right ? false : p.double, correct: p.correct + (right ? 1 : 0) }
          : p
      );
      return {
        ...state,
        players,
        streak: right ? state.streak + 1 : 0,
        card: { ...card, picked: action.option, right, delta },
        pop: { id: nextId(), points: delta, player: state.turn },
        reaction: { id: nextId(), good: right, ...(right ? pick(cheers) : pick(groans)) },
        confetti: right ? nextId() : state.confetti,
        log: right
          ? `Correct! ${player.name} earns ${delta} points.`
          : `Not quite. The answer was: ${card.q.answer}. ${player.name} loses ${-delta} points.`
      };
    }

    case "finishQuestion": {
      const card = state.card;
      if (!card || card.kind !== "question" || !card.picked) return state;
      const discard = state.discard + 1;
      if (card.right) return advanceTurn({ ...state, discard }, state.players);
      const player = state.players[state.turn];
      if (player.shield) {
        const players = state.players.map((p, i) => (i === state.turn ? { ...p, shield: false } : p));
        return { ...advanceTurn({ ...state, discard }, players), log: `${player.name}'s Golden Shield blocked the Silly Goose dare!` };
      }
      return {
        ...state,
        discard,
        card: { id: nextId(), kind: "dare", dare: pick(dares), art: pick(gooseArt) },
        log: `Silly Goose! ${player.name} has to do a dare.`
      };
    }

    case "finishDare":
      if (!state.card || state.card.kind !== "dare") return state;
      return advanceTurn({ ...state, discard: state.discard + 1 }, state.players);

    case "target":
      if (!state.card || state.card.kind !== "egg") return state;
      return { ...state, card: { ...state.card, target: action.index } };

    case "claimEgg": {
      const card = state.card;
      if (!card || card.kind !== "egg") return state;
      const { egg, target } = card;
      if (egg.target && target == null) return state;
      const me = state.turn;
      let players = state.players;
      let pop = null;
      let log = "";
      const name = players[me].name;

      switch (egg.id) {
        case "bonus":
        case "parade":
          players = players.map((p, i) => (i === me ? { ...p, score: p.score + egg.points } : p));
          pop = egg.points;
          log = `${name} gains ${egg.points} points.`;
          break;
        case "nest":
          players = players.map((p, i) => (i === me ? { ...p, score: p.score + egg.points, banked: p.banked + egg.points } : p));
          pop = egg.points;
          log = `${name} banks ${egg.points} safe points.`;
          break;
        case "steal": {
          const amount = Math.min(egg.points, unbanked(players[target]));
          players = players.map((p, i) => {
            if (i === me) return { ...p, score: p.score + amount };
            if (i === target) return { ...p, score: p.score - amount };
            return p;
          });
          pop = amount;
          log = amount
            ? `${name} steals ${amount} points from ${state.players[target].name}!`
            : `${state.players[target].name}'s points are all banked. Nothing to steal!`;
          break;
        }
        case "double":
          players = players.map((p, i) => (i === me ? { ...p, double: true } : p));
          log = `${name}'s next correct answer is worth double.`;
          break;
        case "skip":
          players = players.map((p, i) => (i === target ? { ...p, skip: true } : p));
          log = `${state.players[target].name} will skip their next turn.`;
          break;
        case "shield":
          players = players.map((p, i) => (i === me ? { ...p, shield: true } : p));
          log = `${name} is shielded from the next Silly Goose dare.`;
          break;
        case "rotten":
          players = players.map((p) => ({ ...p, score: p.score - Math.min(5, unbanked(p)) }));
          pop = -5;
          log = "Rotten egg! Everyone loses 5 unbanked points.";
          break;
        default:
          break;
      }

      const next = advanceTurn(
        { ...state, discard: state.discard + 1, pop: pop ? { id: nextId(), points: pop, player: me } : state.pop },
        players
      );
      return { ...next, log: `${log} ${next.log}` };
    }

    case "rematch":
      return reducer(state, {
        type: "start",
        names: state.players.map((p) => p.name),
        settings: state.settings
      });

    case "reset":
      return { ...initialState, settings: state.settings, players: state.players };

    default:
      return state;
  }
}

/* ------------------------------------------------------------------ */
/* Small presentational pieces                                         */
/* ------------------------------------------------------------------ */

// Overlays render into <body> so page transforms can't trap position: fixed.
function Confetti({ burst }) {
  const [pieces, setPieces] = useState([]);
  const [fall, setFall] = useState(600);
  const boxRef = useRef(null);
  useEffect(() => {
    if (!burst) return undefined;
    setFall((boxRef.current?.parentElement?.clientHeight || 600) + 40);
    const colors = ["#ffb200", "#ff8209", "#3c4cba", "#bdc9ff", "#1f9d6b", "#ffffff"];
    setPieces(
      Array.from({ length: 70 }, (_, i) => ({
        id: `${burst}-${i}`,
        left: Math.random() * 100,
        delay: Math.random() * 0.35,
        duration: 1.8 + Math.random() * 1.4,
        drift: (Math.random() - 0.5) * 220,
        spin: 360 + Math.random() * 720,
        size: 6 + Math.random() * 8,
        round: Math.random() > 0.55,
        color: colors[i % colors.length]
      }))
    );
    const timer = setTimeout(() => setPieces([]), 3400);
    return () => clearTimeout(timer);
  }, [burst]);

  return (
    <div className="ge-confetti" aria-hidden="true" ref={boxRef} style={{ "--fall": `${fall}px` }}>
      {pieces.map((p) => (
        <span
          key={p.id}
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.round ? p.size : p.size * 0.5,
            borderRadius: p.round ? "50%" : 2,
            background: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            "--drift": `${p.drift}px`,
            "--spin": `${p.spin}deg`
          }}
        />
      ))}
    </div>
  );
}

function Reaction({ reaction }) {
  const [shown, setShown] = useState(null);
  useEffect(() => {
    if (!reaction) return undefined;
    setShown(reaction);
    const timer = setTimeout(() => setShown(null), 1300);
    return () => clearTimeout(timer);
  }, [reaction]);
  if (!shown) return null;
  return (
    <div className={`ge-reaction ${shown.good ? "is-good" : "is-bad"}`} key={shown.id} aria-hidden="true">
      <div className="ge-reaction-bubble">
        <span>{shown.emoji}</span> {shown.text}
      </div>
      <img src="/assets/card-game/goose-strut.webp" alt="" width={160} height={160} />
    </div>
  );
}

function TurnBanner({ banner }) {
  const [shown, setShown] = useState(null);
  useEffect(() => {
    if (!banner) return undefined;
    setShown(banner);
    const timer = setTimeout(() => setShown(null), 1500);
    return () => clearTimeout(timer);
  }, [banner]);
  if (!shown) return null;
  return (
    <div className="ge-turn-banner" key={shown.id} aria-hidden="true">
      {shown.note ? <small>{shown.note}</small> : null}
      <strong>{shown.name}&rsquo;s turn</strong>
    </div>
  );
}

function Scoreboard({ players, turn, goal, pop }) {
  return (
    <ol className="ge-scoreboard" aria-label="Scores">
      {players.map((p, i) => {
        const pct = Math.min(100, (p.score / goal) * 100);
        const bankedPct = Math.min(100, (p.banked / goal) * 100);
        return (
          <li
            key={p.name + i}
            className={i === turn ? "is-active" : ""}
            style={{ "--player": playerColors[i % playerColors.length] }}
          >
            <div className="ge-score-head">
              <span className="ge-score-name">{p.name}</span>
              <span className="ge-score-value" key={p.score}>{p.score}</span>
              {pop && pop.player === i ? (
                <span key={pop.id} className={`ge-pop ${pop.points >= 0 ? "is-up" : "is-down"}`} aria-hidden="true">
                  {pop.points > 0 ? `+${pop.points}` : pop.points}
                </span>
              ) : null}
            </div>
            <div className="ge-score-track" aria-hidden="true">
              <span className="ge-score-fill" style={{ width: `${pct}%` }} />
              {p.banked ? <span className="ge-score-bank" style={{ width: `${bankedPct}%` }} /> : null}
              <img className="ge-score-goose" style={{ left: `${pct}%` }} src="/assets/card-game/goose-strut.webp" alt="" width={36} height={36} />
            </div>
            <div className="ge-badges">
              {p.double ? <span title="Next correct answer is doubled">2× next</span> : null}
              {p.shield ? <span title="Immune to the next dare">🛡️ shield</span> : null}
              {p.banked ? <span title="Points that can't be stolen">🪺 {p.banked} banked</span> : null}
              {p.skip ? <span className="is-bad" title="Skips next turn">💨 skipping</span> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/* The face-up card in the middle of the screen                        */
/* ------------------------------------------------------------------ */

function CardStage({ state, dispatch, geo, sound }) {
  const { card, players, turn } = state;
  const [flipped, setFlipped] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const dialogRef = useRef(null);
  const leaveRef = useRef(null);

  useEffect(() => {
    setFlipped(false);
    setLeaving(false);
    const timer = setTimeout(() => {
      setFlipped(true);
      sound(card.kind === "egg" ? "egg" : card.kind === "dare" ? "honk" : "flip");
    }, 420);
    return () => clearTimeout(timer);
  }, [card.id, card.kind, sound]);

  useEffect(() => {
    if (flipped) dialogRef.current?.focus({ preventScroll: true });
  }, [flipped, card.id]);

  useEffect(() => () => clearTimeout(leaveRef.current), []);

  const leave = useCallback(
    (action) => {
      if (leaving) return;
      setLeaving(true);
      sound("draw");
      leaveRef.current = setTimeout(() => dispatch(action), 380);
    },
    [dispatch, leaving, sound]
  );

  const onKeyDown = (event) => {
    if (card.kind === "question" && !card.picked && flipped) {
      const key = event.key.toUpperCase();
      const index = ["1", "2", "3", "4"].indexOf(key) >= 0 ? Number(key) - 1 : LETTERS.indexOf(key);
      if (index >= 0 && card.options[index]) {
        event.preventDefault();
        dispatch({ type: "answer", option: card.options[index] });
      }
    }
  };

  const player = players[turn];
  const tone = card.kind === "egg" ? "egg" : card.kind === "dare" ? "dare" : "question";

  return (
    <div className="ge-stage" role="presentation">
      <div className="ge-stage-backdrop" />
      <div
        ref={dialogRef}
        className={`ge-play-card ge-tone-${tone}${flipped ? " is-flipped" : ""}${leaving ? " is-leaving" : ""}${
          card.picked && !card.right ? " is-wrong" : ""
        }${card.picked && card.right ? " is-right" : ""}`}
        style={{
          left: geo.cx,
          top: geo.cy,
          width: geo.w,
          height: geo.h,
          marginLeft: -geo.w / 2,
          marginTop: -geo.h / 2,
          "--from-x": `${geo.fromX}px`,
          "--from-y": `${geo.fromY}px`,
          "--card-scale": Math.min(1, geo.w / 400)
        }}
        role="dialog"
        aria-modal="true"
        aria-label={card.kind === "question" ? "Question card" : card.kind === "egg" ? "Golden Egg card" : "Silly Goose dare"}
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        <div className="ge-card-inner">
          <div className="ge-card-back" aria-hidden="true">
            <img src="/assets/card-game/card-back.webp" alt="" width={480} height={736} />
          </div>
          <div className="ge-card-face">
            {card.kind === "question" && (
              <QuestionFace card={card} player={player} dispatch={dispatch} onDone={() => leave({ type: "finishQuestion" })} />
            )}
            {card.kind === "egg" && (
              <EggFace card={card} players={players} turn={turn} dispatch={dispatch} onDone={() => leave({ type: "claimEgg" })} />
            )}
            {card.kind === "dare" && <DareFace card={card} player={player} onDone={() => leave({ type: "finishDare" })} />}
          </div>
        </div>
        {card.picked && card.right ? (
          <div className="ge-burst" aria-hidden="true">
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i} style={{ "--a": `${i * 30}deg` }} />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function QuestionFace({ card, player, dispatch, onDone }) {
  const { q, options, picked, right, delta } = card;
  const nextRef = useRef(null);
  useEffect(() => {
    if (picked) nextRef.current?.focus({ preventScroll: true });
  }, [picked]);
  return (
    <div className="ge-face ge-face-question">
      <div className="ge-face-top">
        <span className="ge-chip">{q.category}</span>
        <span className={`ge-chip ge-diff-${q.difficulty}`}>{q.difficulty}</span>
        <span className="ge-chip ge-chip-points">{player.double ? `${q.points * 2} pts · 2×` : `${q.points} pts`}</span>
      </div>
      {!picked ? (
        <>
          <img className="ge-face-art" src={card.art} alt="" width={120} height={120} />
          <h3 className="ge-question">{q.question}</h3>
          <div className="ge-options">
            {options.map((option, i) => (
              <button key={option} type="button" className="ge-option" onClick={() => dispatch({ type: "answer", option })}>
                <span className="ge-option-letter">{LETTERS[i]}</span>
                <span>{option}</span>
              </button>
            ))}
          </div>
          <p className="ge-hint">Tip: press 1–4 or A–D</p>
        </>
      ) : (
        <div className="ge-result" aria-live="polite">
          <div className={`ge-result-stamp ${right ? "is-right" : "is-wrong"}`}>{right ? "🥚 Golden answer!" : "🪿 Silly goose!"}</div>
          <div className="ge-result-scroll">
          <div className="ge-options is-answered">
            {options.map((option, i) => (
              <div
                key={option}
                className={`ge-option${option === q.answer ? " is-answer" : ""}${option === picked && !right ? " is-picked-wrong" : ""}`}
              >
                <span className="ge-option-letter">{LETTERS[i]}</span>
                <span>{option}</span>
              </div>
            ))}
          </div>
          <p className="ge-explain">
            <strong>Why:</strong> {q.explanation}
          </p>
          </div>
          <div className="ge-result-foot">
            <span className={`ge-delta ${right ? "is-up" : "is-down"}`}>
              {right ? `+${delta}` : delta ? `−${Math.abs(delta)}` : "0"} points
            </span>
            <button type="button" className="ge-btn ge-btn-primary" onClick={onDone} ref={nextRef}>
              {right ? "Next turn" : "Face the goose"} →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function EggFace({ card, players, turn, dispatch, onDone }) {
  const { egg, target } = card;
  const choices = players.map((p, i) => ({ ...p, i })).filter((p) => p.i !== turn);
  return (
    <div className="ge-face ge-face-egg">
      <div className="ge-face-kicker">Wild Golden Egg</div>
      <div className="ge-egg-emoji" aria-hidden="true">{egg.emoji}</div>
      <h3>{egg.title}</h3>
      <p>{egg.description}</p>
      {egg.points ? (
        <div className={`ge-delta ${egg.points > 0 ? "is-up" : "is-down"}`}>
          {egg.points > 0 ? `+${egg.points}` : egg.points} points
        </div>
      ) : null}
      {egg.target ? (
        <fieldset className="ge-targets">
          <legend>Choose a player</legend>
          {choices.map((p) => (
            <button
              key={p.i}
              type="button"
              aria-pressed={target === p.i}
              className={`ge-target${target === p.i ? " is-on" : ""}`}
              style={{ "--player": playerColors[p.i % playerColors.length] }}
              onClick={() => dispatch({ type: "target", index: p.i })}
            >
              {p.name} <small>{p.score}</small>
            </button>
          ))}
        </fieldset>
      ) : null}
      <button type="button" className="ge-btn ge-btn-gold" disabled={egg.target && target == null} onClick={onDone}>
        Claim your egg ✨
      </button>
    </div>
  );
}

function DareFace({ card, player, onDone }) {
  return (
    <div className="ge-face ge-face-dare">
      <div className="ge-face-kicker">Silly Goose!</div>
      <img className="ge-face-art ge-wobble" src={card.art} alt="" width={140} height={140} />
      <p className="ge-dare-for">{player.name}, you must…</p>
      <h3>{card.dare.text}</h3>
      <div className="ge-egg-emoji" aria-hidden="true">{card.dare.emoji}</div>
      <button type="button" className="ge-btn ge-btn-dare" onClick={onDone}>
        I did it! 🪿
      </button>
      <p className="ge-hint">No points change, just pure goose chaos.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Screens                                                             */
/* ------------------------------------------------------------------ */

function Setup({ initialNames, initialSettings, onStart }) {
  const [names, setNames] = useState(initialNames.length ? initialNames : ["", ""]);
  const [settings, setSettings] = useState(initialSettings);
  const rename = (index, value) => setNames((list) => list.map((n, i) => (i === index ? value : n)));

  const submit = (event) => {
    event.preventDefault();
    const final = names.map((n, i) => n.trim().slice(0, 16) || `Player ${i + 1}`);
    onStart(final, settings);
  };

  return (
    <form className="ge-setup" onSubmit={submit}>
      <div className="ge-setup-head">
        <img src="/assets/card-game/card-back.webp" alt="" width={96} height={149} className="ge-setup-card" />
        <div>
          <h3>Who&rsquo;s playing?</h3>
          <p>Pass one device around, or put it on the board for the whole class.</p>
        </div>
      </div>

      <ol className="ge-player-list">
        {names.map((name, i) => (
          <li key={i} style={{ "--player": playerColors[i % playerColors.length] }}>
            <span className="ge-player-dot">{i + 1}</span>
            <label className="sr-only" htmlFor={`ge-player-${i}`}>Player {i + 1} name</label>
            <input
              id={`ge-player-${i}`}
              value={name}
              maxLength={16}
              placeholder={`Player ${i + 1}`}
              autoComplete="off"
              onChange={(e) => rename(i, e.target.value)}
            />
            {names.length > MIN_PLAYERS ? (
              <button type="button" className="ge-icon-btn" aria-label={`Remove player ${i + 1}`} onClick={() => setNames((list) => list.filter((_, j) => j !== i))}>
                ×
              </button>
            ) : null}
          </li>
        ))}
      </ol>
      {names.length < MAX_PLAYERS ? (
        <button type="button" className="ge-btn ge-btn-ghost" onClick={() => setNames((list) => [...list, ""])}>
          + Add player ({names.length}/{MAX_PLAYERS})
        </button>
      ) : null}

      <div className="ge-settings">
        <label>
          <span>First to</span>
          <select value={settings.winningScore} onChange={(e) => setSettings((s) => ({ ...s, winningScore: Number(e.target.value) }))}>
            {[50, 75, 100, 150, 200].map((v) => (
              <option key={v} value={v}>{v} points</option>
            ))}
          </select>
        </label>
        <label>
          <span>Round limit</span>
          <select value={settings.maxRounds} onChange={(e) => setSettings((s) => ({ ...s, maxRounds: Number(e.target.value) }))}>
            {[5, 10, 15, 20, 30, 50].map((v) => (
              <option key={v} value={v}>{v} rounds</option>
            ))}
          </select>
        </label>
      </div>

      <button type="submit" className="ge-btn ge-btn-primary ge-btn-big">Deal me in 🃏</button>
    </form>
  );
}

function Victory({ players, onRematch, onReset }) {
  const ranked = players.map((p, i) => ({ ...p, i })).sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const tied = ranked.filter((p) => p.score === top.score);
  return (
    <div className="ge-victory">
      <div className="ge-crown" aria-hidden="true">👑</div>
      <img className="ge-victory-goose" src="/assets/card-game/goose-strut.webp" alt="" width={180} height={180} />
      <h3>{tied.length > 1 ? "It's a tie!" : "Golden Goose Champion!"}</h3>
      <p className="ge-victory-name">{tied.map((p) => p.name).join(" & ")} · {top.score} points</p>
      <ol className="ge-ranking">
        {ranked.map((p, rank) => (
          <li key={p.i} style={{ "--player": playerColors[p.i % playerColors.length] }}>
            <span className="ge-rank">{["🥇", "🥈", "🥉"][rank] || rank + 1}</span>
            <span className="ge-rank-name">{p.name}</span>
            <span className="ge-rank-meta">{p.correct} correct</span>
            <strong>{p.score}</strong>
          </li>
        ))}
      </ol>
      <div className="ge-victory-actions">
        <button type="button" className="ge-btn ge-btn-primary" onClick={onRematch}>Rematch</button>
        <button type="button" className="ge-btn ge-btn-ghost" onClick={onReset}>Change players</button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */

export default function GoldenEggGame() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [muted, setMuted] = useState(false);
  const [geo, setGeo] = useState({ cx: 0, cy: 0, w: 360, h: 552, fromX: 0, fromY: 0 });
  const [shake, setShake] = useState(0);
  const deckRef = useRef(null);
  const mutedRef = useRef(false);
  const rootRef = useRef(null);
  const [screen, setScreen] = useState("loading");
  const [rulesOpen, setRulesOpen] = useState(false);
  const fullscreen = useFullscreen(rootRef);
  const fullscreenModeRef = useRef(null);
  fullscreenModeRef.current = fullscreen.mode;
  const finishLoading = useCallback(() => setScreen("title"), []);

  // Load and persist the mute preference.
  useEffect(() => {
    const saved = window.localStorage.getItem("fg-card-game-muted") === "1";
    setMuted(saved);
  }, []);
  useEffect(() => {
    mutedRef.current = muted;
    window.localStorage.setItem("fg-card-game-muted", muted ? "1" : "0");
  }, [muted]);

  const sound = useCallback((name) => {
    if (mutedRef.current) return;
    if (name.startsWith("honk") || name === "win" || name === "wrong") duckMusic(name === "win" ? 1.6 : 0.9);
    playSound(name);
  }, []);

  // Background music: on by default, but browsers only allow audio after
  // the player has clicked or pressed something on the page.
  const [musicOn, setMusicOn] = useState(true);
  const [interacted, setInteracted] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  useEffect(() => {
    setMusicOn(window.localStorage.getItem("fg-card-game-music") !== "0");
    const onVisibility = () => setPageVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      stopMusic();
    };
  }, []);
  useEffect(() => {
    window.localStorage.setItem("fg-card-game-music", musicOn ? "1" : "0");
  }, [musicOn]);
  useEffect(() => {
    if (musicOn && !muted && interacted && pageVisible && screen !== "loading") startMusic();
    else stopMusic();
  }, [musicOn, muted, interacted, pageVisible, screen]);
  const markInteracted = () => { if (!interacted) setInteracted(true); };

  // React to game events with sound and table shake.
  const last = useRef({});
  useEffect(() => {
    const prev = last.current;
    if (state.reaction && state.reaction.id !== prev.reaction) {
      sound(state.reaction.good ? "correct" : "honkSad");
      if (!state.reaction.good) setShake((n) => n + 1);
    }
    if (state.banner && state.banner.id !== prev.banner) sound("turn");
    if (state.phase === "victory" && prev.phase !== "victory") {
      sound("win");
      setTimeout(() => sound("honkParty"), 900);
    }
    last.current = { reaction: state.reaction?.id, banner: state.banner?.id, phase: state.phase };
  }, [state.reaction, state.banner, state.phase, sound]);

  // Where the face-up card sits: centred in the visible part of the game box
  // (or the screen, in fullscreen), sized to fit, dealt from the deck.
  const headerHeight = () =>
    parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--fg-fixed-header-height")) || 0;

  // Outside fullscreen, bring the game box into view (below the site header).
  const bringIntoView = useCallback(() => {
    const root = rootRef.current;
    if (!root || fullscreenModeRef.current) return;
    const box = root.getBoundingClientRect();
    const top = headerHeight() + 8;
    if (box.top < top - 1 || box.bottom > window.innerHeight + 1) {
      const fits = box.height <= window.innerHeight - top;
      const delta = fits && box.top >= top ? box.bottom - window.innerHeight + 8 : box.top - top;
      window.scrollBy({ top: delta, behavior: "instant" });
    }
  }, []);

  const measure = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    const box = root.getBoundingClientRect();
    const full = Boolean(fullscreenModeRef.current);
    const area = full ? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight } : box;
    const pad = area.width < 480 ? 12 : 20;
    const usableHeight = full ? area.height : Math.min(box.height, window.innerHeight - headerHeight());
    // Card keeps its playing-card shape when there's room; on short screens it
    // stays wide and gets shorter, so the text still fits.
    const w = Math.round(Math.min(400, area.width - pad * 2));
    const h = Math.round(Math.min(w * (736 / 480), usableHeight - pad * 2));
    let cy = area.height / 2;
    if (!full) {
      const visTop = Math.max(box.top, headerHeight());
      const visBottom = Math.min(box.bottom, window.innerHeight);
      if (visBottom > visTop) cy = (visTop + visBottom) / 2 - box.top;
      cy = Math.min(Math.max(cy, h / 2 + pad), box.height - h / 2 - pad);
    }
    const cx = area.width / 2;
    const deck = deckRef.current?.getBoundingClientRect();
    const fromX = deck ? deck.left + deck.width / 2 - area.left - cx : 0;
    const fromY = deck ? deck.top + deck.height / 2 - area.top - cy : 0;
    setGeo({ cx, cy, w, h, fromX, fromY });
  }, []);

  const draw = useCallback(() => {
    if (state.phase !== "table") return;
    bringIntoView();
    measure();
    sound("draw");
    dispatch({ type: "draw" });
  }, [state.phase, sound, measure, bringIntoView]);

  // When a game starts or ends, line the box up so the turn banner is visible.
  const prevPhase = useRef(state.phase);
  useEffect(() => {
    const before = prevPhase.current;
    prevPhase.current = state.phase;
    if ((before === "setup" && state.phase === "table") || (before !== "victory" && state.phase === "victory")) {
      requestAnimationFrame(bringIntoView);
    }
  }, [state.phase, bringIntoView]);

  // Keep the card fitted if the window or fullscreen state changes mid-card.
  useEffect(() => {
    if (state.phase !== "card") return undefined;
    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [state.phase, measure]);

  // Space / Enter on the table draws a card.
  useEffect(() => {
    if (state.phase !== "table") return undefined;
    const onKey = (event) => {
      if (event.target.closest("input, select, textarea, button, a")) return;
      if (!rootRef.current?.contains(document.activeElement) && document.activeElement !== document.body) return;
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        draw();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state.phase, draw]);

  const inGame = screen === "game";
  const playing = inGame && (state.phase === "table" || state.phase === "card");
  const goToMenu = () => {
    dispatch({ type: "reset" });
    setScreen("title");
  };
  const fullscreenButton = (
    <button
      type="button"
      className="ge-icon-btn"
      aria-pressed={fullscreen.isFullscreen}
      aria-label={fullscreen.isFullscreen ? "Exit fullscreen" : "Go fullscreen"}
      title={fullscreen.isFullscreen ? "Exit fullscreen" : "Fullscreen"}
      onClick={fullscreen.toggle}
    >
      {fullscreen.isFullscreen ? "🗗" : "⛶"}
    </button>
  );
  const current = state.players[state.turn];

  const tree = (
    <div
      className={`ge-root${muted ? " is-muted" : ""}${fullscreen.isFullscreen ? " is-fullscreen" : ""}${fullscreen.mode === "fake" ? " is-fake-fullscreen" : ""}`}
      ref={rootRef}
      data-phase={state.phase}
      data-screen={screen}
      onPointerDown={markInteracted}
      onKeyDown={markInteracted}
    >
      {screen === "loading" && <LoadingScreen onDone={finishLoading} />}
      {screen === "title" && (
        <TitleScreen
          onPlay={() => { setInteracted(true); sound("honk"); setScreen("game"); }}
          onHonk={() => { setInteracted(true); sound("honk1"); }}
          musicOn={musicOn}
          onMusic={() => { setInteracted(true); setMusicOn((m) => !m); }}
          onRules={() => setRulesOpen(true)}
          onFullscreen={fullscreen.toggle}
          isFullscreen={fullscreen.isFullscreen}
          muted={muted}
          onMute={() => setMuted((m) => !m)}
        />
      )}
      {rulesOpen && <RulesPanel onClose={() => setRulesOpen(false)} />}

      {inGame && (
      <div className="ge-topbar">
        <div className="ge-title">
          <button type="button" className="ge-goose-btn" aria-label="Honk!" onClick={() => sound("honk1")}>
            <img src="/assets/card-game/goose-strut.webp" alt="" width={44} height={44} />
          </button>
          <div>
            <strong>Golden Egg Showdown</strong>
            {playing ? (
              <span>Round {state.round} of {state.settings.maxRounds} · first to {state.settings.winningScore}</span>
            ) : (
              <span>A FinGoose card game · 2–6 players</span>
            )}
          </div>
        </div>
        <div className="ge-topbar-actions">
          <button type="button" className="ge-icon-btn" aria-pressed={!muted} aria-label={muted ? "Turn sound on" : "Turn sound off"} onClick={() => setMuted((m) => !m)}>
            {muted ? "🔇" : "🔊"}
          </button>
          <button type="button" className="ge-icon-btn" aria-pressed={musicOn} aria-label={musicOn ? "Turn music off" : "Turn music on"} title="Music" onClick={() => setMusicOn((m) => !m)}>
            <span className={musicOn ? "" : "ge-strike"}>🎵</span>
          </button>
          {fullscreenButton}
          <button type="button" className="ge-icon-btn" aria-label="How to play" title="How to play" onClick={() => setRulesOpen(true)}>
            ?
          </button>
          <button type="button" className="ge-btn ge-btn-ghost ge-btn-small" onClick={goToMenu}>
            Menu
          </button>
        </div>
      </div>
      )}

      {inGame && state.phase === "setup" && (
        <Setup
          initialNames={state.players.map((p) => p.name)}
          initialSettings={state.settings}
          onStart={(names, settings) => dispatch({ type: "start", names, settings })}
        />
      )}

      {playing && (
        <div className="ge-board">
          <Scoreboard players={state.players} turn={state.turn} goal={state.settings.winningScore} pop={state.pop} />

          <div className="ge-table" key={shake} data-shake={shake ? "true" : undefined}>
            <img className="ge-table-wood" src="/assets/card-game/table.webp" alt="" width={900} height={900} />
            <div className="ge-table-felt">
              <div className="ge-pile">
                <button
                  ref={deckRef}
                  type="button"
                  className="ge-deck"
                  disabled={state.phase !== "table"}
                  onClick={draw}
                  aria-label={`Draw a card for ${current?.name}`}
                >
                  <img src="/assets/card-game/card-back.webp" alt="" width={480} height={736} />
                  <img src="/assets/card-game/card-back.webp" alt="" width={480} height={736} />
                  <img src="/assets/card-game/card-back.webp" alt="" width={480} height={736} />
                  <span className="ge-deck-cta">Draw</span>
                </button>
                <span className="ge-pile-label">Deck · {state.deck.length || questions.length}</span>
              </div>
              <div className="ge-pile">
                <div className="ge-discard" aria-hidden="true">
                  {Array.from({ length: Math.min(state.discard, 4) }, (_, i) => (
                    <img key={i} src="/assets/card-game/card-back.webp" alt="" width={480} height={736} style={{ "--tilt": `${(i * 37) % 13 - 6}deg` }} />
                  ))}
                </div>
                <span className="ge-pile-label">Discard · {state.discard}</span>
              </div>
            </div>
            {state.phase === "table" && current ? (
              <p className="ge-table-prompt">
                <strong style={{ color: playerColors[state.turn % playerColors.length] }}>{current.name}</strong>, tap the deck to draw.
              </p>
            ) : null}
          </div>

          <div className="ge-streak" aria-label={`Correct answer streak: ${state.streak}`}>
            <span>Streak</span>
            <strong key={state.streak}>{state.streak}🔥</strong>
          </div>
        </div>
      )}

      {inGame && state.phase === "victory" && (
        <Victory players={state.players} onRematch={() => dispatch({ type: "rematch" })} onReset={() => dispatch({ type: "reset" })} />
      )}

      {/* Pop-ups live inside the game box, so they never spill onto the page. */}
      <div className="ge-layer">
        {state.phase === "card" && state.card ? <CardStage state={state} dispatch={dispatch} geo={geo} sound={sound} /> : null}
        <TurnBanner banner={state.phase === "table" ? state.banner : null} />
        <Reaction reaction={state.reaction} />
        <Confetti burst={state.confetti} />
      </div>
      <p className="sr-only" aria-live="polite">{state.log}</p>
    </div>
  );

  // iPhone Safari can't fullscreen an element, so the CSS fallback lifts the
  // whole game out of the page (page sections can trap position: fixed).
  return fullscreen.mode === "fake" ? createPortal(tree, document.body) : tree;
}
