"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PublicProblem } from "@/lib/problems";

type Mode = "battle" | "rush" | "survival";
type Screen = "home" | "loading" | "matching" | "game" | "result";

type PlayerState = {
  id: string;
  name: string;
  score: number;
  mistakes: number;
  streak: number;
  skipped: number;
  problemIndex: number;
  division: number;
  connected: boolean;
};

type Feedback = {
  correct: boolean;
  answer: string;
  explanation: string;
};

type ResultState = {
  outcome?: "win" | "loss" | "draw";
  reason: string;
  score: number;
  mistakes: number;
  skipped: number;
  bestStreak: number;
  opponent?: PlayerState;
};

type BattleMessage = {
  type: string;
  [key: string]: unknown;
};

const KEYWORDS = new Set([
  "and", "as", "break", "class", "continue", "def", "elif", "else", "False",
  "finally", "for", "from", "if", "in", "is", "lambda", "None", "nonlocal",
  "not", "or", "pass", "raise", "return", "True", "try", "while", "with", "yield",
]);

const MODE_COPY: Record<Mode, { label: string; duration: string }> = {
  battle: { label: "Battle", duration: "3 min" },
  rush: { label: "5-Minute Rush", duration: "5 min" },
  survival: { label: "Survival", duration: "No clock" },
};

export function PyTraceArena() {
  const [screen, setScreen] = useState<Screen>("home");
  const [mode, setMode] = useState<Mode>("rush");
  const [playerName, setPlayerName] = useState("Pythonista");
  const [problems, setProblems] = useState<PublicProblem[]>([]);
  const [problemIndex, setProblemIndex] = useState(0);
  const [problem, setProblem] = useState<PublicProblem | null>(null);
  const [player, setPlayer] = useState<PlayerState | null>(null);
  const [opponent, setOpponent] = useState<PlayerState | null>(null);
  const [score, setScore] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [skipped, setSkipped] = useState(0);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [locked, setLocked] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [matchingStatus, setMatchingStatus] = useState("Finding a worthy rival…");
  const [connectionStatus, setConnectionStatus] = useState<"online" | "reconnecting" | "offline">("online");
  const [result, setResult] = useState<ResultState | null>(null);

  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTokenRef = useRef("");
  const reconnectAttemptsRef = useRef(0);
  const intentionalCloseRef = useRef(false);
  const screenRef = useRef<Screen>(screen);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    const stored = window.localStorage.getItem("pytrace-player-name");
    if (stored) setPlayerName(stored.slice(0, 24));
  }, []);

  useEffect(() => {
    window.localStorage.setItem("pytrace-player-name", playerName);
  }, [playerName]);

  useEffect(() => {
    if (screen !== "game") return;
    const timer = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, [screen]);

  const currentScore = mode === "battle" ? player?.score ?? 0 : score;
  const currentMistakes = mode === "battle" ? player?.mistakes ?? 0 : mistakes;
  const currentStreak = mode === "battle" ? player?.streak ?? 0 : streak;
  const currentSkipped = mode === "battle" ? player?.skipped ?? 0 : skipped;
  const currentDivision = problem?.division ?? 1;
  const hasStarted = startedAt === null || now >= startedAt;
  const remainingMs = endsAt === null ? null : Math.max(0, endsAt - now);

  const finishSolo = useCallback((reason: string, finalMistakes = mistakes) => {
    if (screenRef.current !== "game") return;
    setResult({ reason, score, mistakes: finalMistakes, skipped, bestStreak });
    setScreen("result");
  }, [bestStreak, mistakes, score, skipped]);

  useEffect(() => {
    if (screen === "game" && mode === "rush" && endsAt !== null && now >= endsAt) {
      finishSolo("time");
    }
  }, [endsAt, finishSolo, mode, now, screen]);

  useEffect(() => {
    if (screen !== "game" || mode !== "battle") return;
    const heartbeat = window.setInterval(() => {
      if (socketRef.current?.readyState === WebSocket.OPEN) {
        socketRef.current.send(JSON.stringify({ type: "ping", sentAt: Date.now() }));
      }
    }, 8_000);
    return () => window.clearInterval(heartbeat);
  }, [mode, screen]);

  useEffect(() => () => {
    intentionalCloseRef.current = true;
    socketRef.current?.close(1000, "Page closed");
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
  }, []);

  const resetRound = useCallback(() => {
    setProblemIndex(0);
    setProblem(null);
    setPlayer(null);
    setOpponent(null);
    setScore(0);
    setMistakes(0);
    setStreak(0);
    setBestStreak(0);
    setSkipped(0);
    setAnswer("");
    setFeedback(null);
    setLocked(false);
    setStartedAt(null);
    setEndsAt(null);
    setResult(null);
    setConnectionStatus("online");
  }, []);

  const startSolo = useCallback(async (selectedMode: "rush" | "survival") => {
    resetRound();
    setMode(selectedMode);
    setScreen("loading");
    try {
      const response = await fetch("/api/problems", { cache: "no-store" });
      if (!response.ok) throw new Error("Could not load problems");
      const payload = (await response.json()) as { problems: PublicProblem[] };
      setProblems(payload.problems);
      setProblem(payload.problems[0] ?? null);
      setStartedAt(Date.now() + 850);
      setEndsAt(selectedMode === "rush" ? Date.now() + 850 + 5 * 60_000 : null);
      setNow(Date.now());
      setScreen("game");
    } catch {
      setResult({ reason: "load_error", score: 0, mistakes: 0, skipped: 0, bestStreak: 0 });
      setScreen("result");
    }
  }, [resetRound]);

  const handleBattleMessage = useCallback((message: BattleMessage) => {
    if (message.type === "queued") {
      reconnectTokenRef.current = String(message.reconnectToken ?? "");
      setMatchingStatus("Waiting for another Pythonista…");
      return;
    }

    if (message.type === "matched") {
      reconnectTokenRef.current = String(message.reconnectToken ?? reconnectTokenRef.current);
      reconnectAttemptsRef.current = 0;
      setConnectionStatus("online");
      setPlayer(message.player as PlayerState);
      setOpponent(message.opponent as PlayerState);
      setProblem((message.problem as PublicProblem | null) ?? null);
      setStartedAt(Number(message.startedAt));
      setEndsAt(Number(message.endsAt));
      setNow(Date.now());
      setLocked(false);
      setFeedback(null);
      setScreen("game");
      return;
    }

    if (message.type === "opponent_update") {
      setOpponent(message.opponent as PlayerState);
      return;
    }

    if (message.type === "answer_result") {
      const nextPlayer = message.player as PlayerState;
      setPlayer(nextPlayer);
      setBestStreak((value) => Math.max(value, nextPlayer.streak));
      setFeedback({
        correct: Boolean(message.correct),
        answer: String(message.answer ?? ""),
        explanation: String(message.explanation ?? ""),
      });
      advanceTimerRef.current = setTimeout(() => {
        setProblem((message.nextProblem as PublicProblem | null) ?? null);
        setAnswer("");
        setFeedback(null);
        setLocked(false);
      }, message.correct ? 430 : 900);
      return;
    }

    if (message.type === "skipped") {
      const nextPlayer = message.player as PlayerState;
      setPlayer(nextPlayer);
      setProblem((message.nextProblem as PublicProblem | null) ?? null);
      setAnswer("");
      setFeedback(null);
      setLocked(false);
      return;
    }

    if (message.type === "sync") {
      setPlayer(message.player as PlayerState);
      setProblem((message.problem as PublicProblem | null) ?? null);
      setAnswer("");
      setFeedback(null);
      setLocked(false);
      return;
    }

    if (message.type === "game_over") {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      const finalPlayer = message.player as PlayerState;
      const finalOpponent = message.opponent as PlayerState;
      setPlayer(finalPlayer);
      setOpponent(finalOpponent);
      setResult({
        outcome: message.result as "win" | "loss" | "draw",
        reason: String(message.reason ?? "finished"),
        score: finalPlayer.score,
        mistakes: finalPlayer.mistakes,
        skipped: finalPlayer.skipped,
        bestStreak: Math.max(bestStreak, finalPlayer.streak),
        opponent: finalOpponent,
      });
      setScreen("result");
      return;
    }

    if (message.type === "session_lost") {
      reconnectTokenRef.current = "";
      setResult({ reason: "session_lost", score: player?.score ?? 0, mistakes: player?.mistakes ?? 0, skipped: player?.skipped ?? 0, bestStreak });
      setScreen("result");
      return;
    }

    if (message.type === "error") {
      setMatchingStatus(String(message.message ?? "The arena rejected that action."));
      setLocked(false);
    }
  }, [bestStreak, player]);

  const openBattleSocket = useCallback(function connectBattle(reconnectToken = "") {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const socket = new WebSocket(`${protocol}//${window.location.host}/ws`);
    socketRef.current = socket;

    socket.addEventListener("open", () => {
      setConnectionStatus("online");
      socket.send(JSON.stringify({
        type: "join",
        name: playerName.trim() || "Pythonista",
        reconnectToken: reconnectToken || undefined,
      }));
    });

    socket.addEventListener("message", (event) => {
      try {
        handleBattleMessage(JSON.parse(String(event.data)) as BattleMessage);
      } catch {
        setMatchingStatus("Received an unreadable arena update.");
      }
    });

    socket.addEventListener("close", (event) => {
      if (intentionalCloseRef.current || event.code === 1000 || screenRef.current === "home" || screenRef.current === "result") return;
      const token = reconnectTokenRef.current;
      if (!token || reconnectAttemptsRef.current >= 5) {
        setConnectionStatus("offline");
        setResult({ reason: "connection_lost", score: player?.score ?? 0, mistakes: player?.mistakes ?? 0, skipped: player?.skipped ?? 0, bestStreak });
        setScreen("result");
        return;
      }

      reconnectAttemptsRef.current += 1;
      setConnectionStatus("reconnecting");
      const delay = Math.min(500 * 2 ** (reconnectAttemptsRef.current - 1), 4_000);
      window.setTimeout(() => connectBattle(token), delay);
    });

    socket.addEventListener("error", () => {
      setConnectionStatus("reconnecting");
    });
  }, [bestStreak, handleBattleMessage, player, playerName]);

  const startBattle = useCallback(() => {
    resetRound();
    setMode("battle");
    setScreen("matching");
    setMatchingStatus("Finding a worthy rival…");
    reconnectTokenRef.current = "";
    reconnectAttemptsRef.current = 0;
    intentionalCloseRef.current = false;
    openBattleSocket();
  }, [openBattleSocket, resetRound]);

  const advanceSolo = useCallback((nextIndex: number) => {
    const nextProblem = problems[nextIndex] ?? null;
    if (!nextProblem) {
      finishSolo("completed");
      return;
    }
    setProblemIndex(nextIndex);
    setProblem(nextProblem);
    setAnswer("");
    setFeedback(null);
    setLocked(false);
  }, [finishSolo, problems]);

  const submitAnswer = useCallback(async (chosenAnswer?: string) => {
    if (!problem || locked || !hasStarted) return;
    const submitted = chosenAnswer ?? answer;
    if (!submitted.trim()) return;
    setLocked(true);

    if (mode === "battle") {
      const socket = socketRef.current;
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        setLocked(false);
        setConnectionStatus("reconnecting");
        return;
      }
      socket.send(JSON.stringify({
        type: "answer",
        answerId: crypto.randomUUID(),
        problemId: problem.id,
        answer: submitted,
      }));
      return;
    }

    try {
      const response = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ problemId: problem.id, answer: submitted }),
      });
      if (!response.ok) throw new Error("Answer check failed");
      const checked = (await response.json()) as Feedback;
      setFeedback(checked);

      const nextScore = checked.correct ? score + 1 : score;
      const nextMistakes = checked.correct ? mistakes : mistakes + 1;
      const nextStreak = checked.correct ? streak + 1 : 0;
      setScore(nextScore);
      setMistakes(nextMistakes);
      setStreak(nextStreak);
      setBestStreak((value) => Math.max(value, nextStreak));

      advanceTimerRef.current = setTimeout(() => {
        if (nextMistakes >= 3) {
          setResult({ reason: "mistakes", score: nextScore, mistakes: nextMistakes, skipped, bestStreak: Math.max(bestStreak, nextStreak) });
          setScreen("result");
        } else {
          advanceSolo(problemIndex + 1);
        }
      }, checked.correct ? 430 : 900);
    } catch {
      setLocked(false);
      setConnectionStatus("offline");
    }
  }, [advanceSolo, answer, bestStreak, hasStarted, locked, mistakes, mode, problem, problemIndex, score, skipped, streak]);

  const skipProblem = useCallback(() => {
    if (!problem || locked || !hasStarted) return;
    setLocked(true);
    if (mode === "battle") {
      socketRef.current?.send(JSON.stringify({ type: "skip", problemId: problem.id }));
      return;
    }
    setSkipped((value) => value + 1);
    setStreak(0);
    advanceSolo(problemIndex + 1);
  }, [advanceSolo, hasStarted, locked, mode, problem, problemIndex]);

  const goHome = useCallback(() => {
    intentionalCloseRef.current = true;
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: "leave" }));
    }
    socketRef.current?.close(1000, "Left arena");
    socketRef.current = null;
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    resetRound();
    setScreen("home");
  }, [resetRound]);

  const playAgain = useCallback(() => {
    if (mode === "battle") startBattle();
    else startSolo(mode);
  }, [mode, startBattle, startSolo]);

  if (screen === "home") {
    return (
      <HomeScreen
        name={playerName}
        onNameChange={setPlayerName}
        onBattle={startBattle}
        onRush={() => startSolo("rush")}
        onSurvival={() => startSolo("survival")}
      />
    );
  }

  if (screen === "loading") {
    return <WaitingScreen label="Shuffling your Python run…" onCancel={goHome} />;
  }

  if (screen === "matching") {
    return <WaitingScreen label={matchingStatus} detail="Matches last 3 minutes. Highest score wins." onCancel={goHome} pulse />;
  }

  if (screen === "result" && result) {
    return <ResultScreen mode={mode} result={result} onAgain={playAgain} onHome={goHome} />;
  }

  return (
    <main className="arena-shell">
      <ArenaHeader
        mode={mode}
        time={remainingMs}
        division={currentDivision}
        score={currentScore}
        mistakes={currentMistakes}
        player={player}
        opponent={opponent}
        connectionStatus={connectionStatus}
        onExit={goHome}
      />

      <section className="arena-grid" aria-live="polite">
        <CodePanel problem={problem} />
        <AnswerPanel
          problem={problem}
          answer={answer}
          onAnswerChange={setAnswer}
          onSubmit={submitAnswer}
          onSkip={skipProblem}
          feedback={feedback}
          locked={locked || !hasStarted}
          score={currentScore}
          streak={currentStreak}
          skipped={currentSkipped}
        />
      </section>

      {!hasStarted && <Countdown startedAt={startedAt ?? now} now={now} />}
      {connectionStatus === "reconnecting" && (
        <div className="connection-banner" role="status">Connection paused — restoring your match…</div>
      )}
    </main>
  );
}

function HomeScreen({
  name,
  onNameChange,
  onBattle,
  onRush,
  onSurvival,
}: {
  name: string;
  onNameChange: (name: string) => void;
  onBattle: () => void;
  onRush: () => void;
  onSurvival: () => void;
}) {
  return (
    <main className="home-shell">
      <header className="home-header">
        <a className="brand" href="#" onClick={(event) => event.preventDefault()} aria-label="PyTrace home">
          <span className="brand-mark">&gt;_</span>
          <span>PyTrace</span>
        </a>
        <div className="bank-note"><span className="status-dot" /> 100 verified challenges · 5 divisions</div>
      </header>

      <section className="hero-copy">
        <p className="eyebrow">Python, under pressure</p>
        <h1>Run the code<br /><em>in your head.</em></h1>
        <p>Read the snippet. Predict its exact output. Build the instinct that separates typing code from understanding it.</p>
      </section>

      <section className="mode-grid" aria-label="Choose a game mode">
        <button className="mode-card mode-card-featured" onClick={onBattle}>
          <span className="mode-topline"><span className="mode-icon">⚡</span><span className="live-pill"><i /> LIVE</span></span>
          <span className="mode-title">Battle</span>
          <span className="mode-description">Race another player through the same climb.</span>
          <span className="mode-meta"><b>3:00</b><span>3 mistakes</span><span>Quick match</span></span>
          <span className="mode-action">Find a rival <b>→</b></span>
        </button>

        <button className="mode-card" onClick={onRush}>
          <span className="mode-topline"><span className="mode-icon">05</span></span>
          <span className="mode-title">5-Minute Rush</span>
          <span className="mode-description">Solve as many as possible before the clock wins.</span>
          <span className="mode-meta"><b>5:00</b><span>3 mistakes</span><span>Solo</span></span>
          <span className="mode-action">Start the clock <b>→</b></span>
        </button>

        <button className="mode-card" onClick={onSurvival}>
          <span className="mode-topline"><span className="mode-icon">∞</span></span>
          <span className="mode-title">Survival</span>
          <span className="mode-description">No clock. Go as deep as your Python knowledge takes you.</span>
          <span className="mode-meta"><b>∞</b><span>3 mistakes</span><span>Solo</span></span>
          <span className="mode-action">Begin the climb <b>→</b></span>
        </button>
      </section>

      <footer className="home-footer">
        <label>
          <span>PLAYING AS</span>
          <input value={name} maxLength={24} onChange={(event) => onNameChange(event.target.value)} aria-label="Player name" />
        </label>
        <p>Exact output counts · Skips are free · Difficulty rises every 20 problems</p>
      </footer>
    </main>
  );
}

function WaitingScreen({ label, detail, onCancel, pulse = false }: { label: string; detail?: string; onCancel: () => void; pulse?: boolean }) {
  return (
    <main className="waiting-shell">
      <div className={`waiting-orbit ${pulse ? "is-pulsing" : ""}`}><span>&gt;_</span></div>
      <p className="eyebrow">PyTrace arena</p>
      <h1>{label}</h1>
      {detail && <p>{detail}</p>}
      <button className="text-button" onClick={onCancel}>Cancel</button>
    </main>
  );
}

function ArenaHeader({ mode, time, division, score, mistakes, player, opponent, connectionStatus, onExit }: {
  mode: Mode;
  time: number | null;
  division: number;
  score: number;
  mistakes: number;
  player: PlayerState | null;
  opponent: PlayerState | null;
  connectionStatus: string;
  onExit: () => void;
}) {
  return (
    <header className="arena-header">
      <button className="exit-button" onClick={onExit} aria-label="Exit game">×</button>
      <div className="arena-mode">
        <span>{MODE_COPY[mode].label}</span>
        <small>Division {division}</small>
      </div>

      {mode === "battle" ? (
        <div className="versus-score">
          <PlayerBadge player={player} fallback="You" side="self" />
          <div className="score-cluster"><strong>{player?.score ?? 0}</strong><span>—</span><strong>{opponent?.score ?? 0}</strong></div>
          <PlayerBadge player={opponent} fallback="Rival" side="rival" />
        </div>
      ) : (
        <div className="solo-score"><small>SOLVED</small><strong>{score}</strong></div>
      )}

      <div className="arena-vitals">
        <Lives mistakes={mistakes} />
        <span className={`connection-light ${connectionStatus}`} title={connectionStatus} />
        <time>{time === null ? "∞" : formatTime(time)}</time>
      </div>
    </header>
  );
}

function PlayerBadge({ player, fallback, side }: { player: PlayerState | null; fallback: string; side: string }) {
  return (
    <div className={`player-badge ${side}`}>
      <span className="avatar">{(player?.name ?? fallback).slice(0, 1).toUpperCase()}</span>
      <span><b>{player?.name ?? fallback}</b><small>{player?.connected === false ? "reconnecting" : `${3 - (player?.mistakes ?? 0)} lives`}</small></span>
    </div>
  );
}

function Lives({ mistakes }: { mistakes: number }) {
  return (
    <div className="lives" aria-label={`${Math.max(0, 3 - mistakes)} lives remaining`}>
      {[0, 1, 2].map((index) => <span key={index} className={index < mistakes ? "lost" : ""}>♥</span>)}
    </div>
  );
}

function CodePanel({ problem }: { problem: PublicProblem | null }) {
  const lines = useMemo(() => problem?.code.split("\n") ?? [], [problem]);
  return (
    <article className="code-panel">
      <header className="panel-heading">
        <div><span className="window-dot red" /><span className="window-dot amber" /><span className="window-dot green" /></div>
        <span>{problem?.id ?? "loading"}.py</span>
        <small>Python 3</small>
      </header>
      <pre className="code-view" aria-label="Python code">
        {lines.map((line, index) => (
          <span className="code-line" key={`${index}-${line}`}>
            <span className="line-number">{index + 1}</span>
            <code>{highlightLine(line)}</code>
          </span>
        ))}
      </pre>
      <footer className="code-footer"><span>Read only</span><span>Run mentally</span></footer>
    </article>
  );
}

function AnswerPanel({ problem, answer, onAnswerChange, onSubmit, onSkip, feedback, locked, score, streak, skipped }: {
  problem: PublicProblem | null;
  answer: string;
  onAnswerChange: (value: string) => void;
  onSubmit: (answer?: string) => void;
  onSkip: () => void;
  feedback: Feedback | null;
  locked: boolean;
  score: number;
  streak: number;
  skipped: number;
}) {
  return (
    <article className="answer-panel">
      <div className="question-meta">
        <span>DIV {problem?.division ?? 1}</span>
        <span>{problem?.topic ?? "Loading"}</span>
        <button onClick={onSkip} disabled={locked}>Skip <b>→</b></button>
      </div>
      <div className="question-copy">
        <p>Predict the exact output</p>
        <h2>{problem?.title ?? "Preparing challenge…"}</h2>
        <span>What does this program print?</span>
      </div>

      <div className="answer-zone">
        {problem?.answerType === "choice" ? (
          <div className="choice-grid">
            {problem.options.map((option, index) => {
              const isCorrect = feedback && option === feedback.answer;
              return (
                <button
                  key={option}
                  className={isCorrect ? "revealed-correct" : ""}
                  onClick={() => onSubmit(option)}
                  disabled={locked}
                >
                  <span>{String.fromCharCode(65 + index)}</span>
                  <code>{option}</code>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="text-answer">
            <label htmlFor="answer-input">OUTPUT</label>
            <textarea
              id="answer-input"
              value={answer}
              onChange={(event) => onAnswerChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  onSubmit();
                }
              }}
              placeholder="Type the exact output…"
              autoFocus
              spellCheck={false}
              disabled={locked}
            />
            <button onClick={() => onSubmit()} disabled={locked || !answer.trim()}>Submit <span>↵</span></button>
            <small>Shift + Enter for a new line</small>
          </div>
        )}
      </div>

      <div className={`feedback-strip ${feedback ? (feedback.correct ? "correct" : "wrong") : ""}`}>
        {feedback ? (
          <><strong>{feedback.correct ? "Correct" : `Answer: ${feedback.answer}`}</strong><span>{feedback.explanation}</span></>
        ) : (
          <><strong>{streak > 1 ? `${streak} streak` : "Stay precise"}</strong><span>Whitespace around your answer is ignored.</span></>
        )}
      </div>

      <footer className="answer-stats">
        <span><small>SOLVED</small><b>{score}</b></span>
        <span><small>STREAK</small><b>{streak}</b></span>
        <span><small>SKIPPED</small><b>{skipped}</b></span>
      </footer>
    </article>
  );
}

function Countdown({ startedAt, now }: { startedAt: number; now: number }) {
  const count = Math.max(1, Math.ceil((startedAt - now) / 1_000));
  return <div className="countdown" aria-live="assertive"><span>{count}</span><small>Trace first. Answer fast.</small></div>;
}

function ResultScreen({ mode, result, onAgain, onHome }: { mode: Mode; result: ResultState; onAgain: () => void; onHome: () => void }) {
  const headline = result.outcome === "win" ? "You won the trace." : result.outcome === "loss" ? "The rival got there first." : result.outcome === "draw" ? "Dead even." : result.reason === "mistakes" ? "Three strikes." : result.reason === "time" ? "Time." : result.reason === "completed" ? "Bank cleared." : result.reason === "load_error" ? "The problems hid." : result.reason.includes("connection") || result.reason === "session_lost" ? "Connection lost." : "Run complete.";
  const detail = result.reason === "mistakes" ? "Accuracy ended this run. Slow down just enough to see the trap." : result.reason === "time" ? "The clock stopped, but the pattern recognition stays." : result.reason === "load_error" ? "The challenge bank could not load. Try once more." : result.reason.includes("connection") || result.reason === "session_lost" ? "Your live room could not be restored. Solo modes are still ready." : "Every trace makes the next one faster.";
  return (
    <main className="result-shell">
      <a className="brand" href="#" onClick={(event) => event.preventDefault()}><span className="brand-mark">&gt;_</span><span>PyTrace</span></a>
      <section className="result-card">
        <p className="eyebrow">{MODE_COPY[mode].label} complete</p>
        <h1>{headline}</h1>
        <p>{detail}</p>
        {mode === "battle" && result.opponent && (
          <div className="final-score"><strong>{result.score}</strong><span>—</span><strong>{result.opponent.score}</strong></div>
        )}
        <div className="result-stats">
          <span><small>CORRECT</small><b>{result.score}</b></span>
          <span><small>ACCURACY</small><b>{accuracy(result.score, result.mistakes)}%</b></span>
          <span><small>BEST STREAK</small><b>{result.bestStreak}</b></span>
          <span><small>SKIPPED</small><b>{result.skipped}</b></span>
        </div>
        <div className="result-actions">
          <button onClick={onAgain}>Play again <b>→</b></button>
          <button className="secondary" onClick={onHome}>Choose mode</button>
        </div>
      </section>
    </main>
  );
}

function formatTime(milliseconds: number) {
  const totalSeconds = Math.ceil(milliseconds / 1_000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function accuracy(correct: number, mistakes: number) {
  const attempts = correct + mistakes;
  return attempts ? Math.round((correct / attempts) * 100) : 0;
}

function highlightLine(line: string) {
  const tokenPattern = /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|#[^\n]*|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b)/g;
  const result: React.ReactNode[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenPattern.exec(line)) !== null) {
    if (match.index > cursor) result.push(line.slice(cursor, match.index));
    const token = match[0];
    let className = "token-name";
    if (token.startsWith("\"") || token.startsWith("'")) className = "token-string";
    else if (token.startsWith("#")) className = "token-comment";
    else if (/^\d/.test(token)) className = "token-number";
    else if (KEYWORDS.has(token)) className = "token-keyword";
    result.push(<span className={className} key={`${match.index}-${token}`}>{token}</span>);
    cursor = match.index + token.length;
  }
  if (cursor < line.length) result.push(line.slice(cursor));
  return result;
}
