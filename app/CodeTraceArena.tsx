"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isLanguage, type Language, type PublicProblem } from "@/lib/problems";

type Mode = "battle" | "rush" | "survival";
type Screen = "home" | "waiting" | "game" | "result";
type Profile = { name: string; language: Language };
type Stats = {
  score: number;
  mistakes: number;
  streak: number;
  bestStreak: number;
  skipped: number;
};
type Player = Stats & {
  id: string;
  name: string;
  problemIndex: number;
  level: number;
  connected: boolean;
};
type Feedback = { correct: boolean; answer: string; explanation: string };
type Review = {
  id: string;
  title: string;
  code: string;
  tags: string[];
  given: string;
  answer: string;
};
type Result = Stats & {
  reason: string;
  outcome?: "win" | "loss" | "draw";
  opponent?: Player;
  reviews: Review[];
};

const languageNames: Record<Language, string> = {
  python: "Python",
  javascript: "JavaScript",
  cpp: "C++",
};
const emptyStats: Stats = {
  score: 0,
  mistakes: 0,
  streak: 0,
  bestStreak: 0,
  skipped: 0,
};

export function CodeTraceArena() {
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [screen, setScreen] = useState<Screen>("home");
  const [mode, setMode] = useState<Mode>("rush");
  const [problem, setProblem] = useState<PublicProblem | null>(null);
  const [problems, setProblems] = useState<PublicProblem[]>([]);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [stats, setStats] = useState<Stats>(emptyStats);
  const [player, setPlayer] = useState<Player | null>(null);
  const [opponent, setOpponent] = useState<Player | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [locked, setLocked] = useState(false);
  const [status, setStatus] = useState("Finding someone at your level…");
  const [live, setLive] = useState({ live: 0, waiting: 0 });

  const socket = useRef<WebSocket | null>(null);
  const presenceSocket = useRef<WebSocket | null>(null);
  const token = useRef("");
  const reconnects = useRef(0);
  const intentionalClose = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const screenRef = useRef(screen);
  const statsRef = useRef(stats);
  const reviewsRef = useRef(reviews);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);
  useEffect(() => {
    statsRef.current = stats;
  }, [stats]);
  useEffect(() => {
    reviewsRef.current = reviews;
  }, [reviews]);

  useEffect(() => {
    const stored = localStorage.getItem("codetrace-profile");
    if (stored) {
      try {
        const saved = JSON.parse(stored) as Partial<Profile>;
        if (typeof saved.name === "string" && isLanguage(saved.language))
          setProfile({ name: saved.name, language: saved.language });
        else localStorage.removeItem("codetrace-profile");
      } catch {
        localStorage.removeItem("codetrace-profile");
      }
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!profile || screen !== "home") return;
    let stopped = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let heartbeat: ReturnType<typeof setInterval> | undefined;

    const connect = () => {
      const protocol = location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${protocol}//${location.host}/ws`);
      presenceSocket.current = ws;
      ws.onopen = () => {
        ws.send(JSON.stringify({ type: "presence", ...profile }));
        heartbeat = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN)
            ws.send(JSON.stringify({ type: "ping" }));
        }, 15_000);
      };
      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(String(event.data)) as Record<
            string,
            unknown
          >;
          if (message.type === "presence") {
            setLive({
              live: Number(message.live ?? 0),
              waiting: Number(message.waiting ?? 0),
            });
          }
        } catch {}
      };
      ws.onclose = () => {
        if (heartbeat) clearInterval(heartbeat);
        if (!stopped) retry = setTimeout(connect, 2_000);
      };
    };

    connect();
    return () => {
      stopped = true;
      if (retry) clearTimeout(retry);
      if (heartbeat) clearInterval(heartbeat);
      presenceSocket.current?.close(1000);
      presenceSocket.current = null;
    };
  }, [profile, screen]);

  useEffect(() => {
    if (screen !== "game") return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [screen]);

  useEffect(() => {
    if (screen === "game" && mode === "rush" && endsAt && now >= endsAt)
      finishSolo("time");
  }, [endsAt, mode, now, screen]);

  useEffect(() => {
    if (screen !== "game" || mode !== "battle") return;
    const id = setInterval(() => {
      if (socket.current?.readyState === WebSocket.OPEN)
        socket.current.send(JSON.stringify({ type: "ping" }));
    }, 5_000);
    return () => clearInterval(id);
  }, [mode, screen]);

  useEffect(
    () => () => {
      intentionalClose.current = true;
      socket.current?.close();
      presenceSocket.current?.close();
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const reset = () => {
    setProblem(null);
    setProblems([]);
    setIndex(0);
    setAnswer("");
    setFeedback(null);
    setStats(emptyStats);
    setPlayer(null);
    setOpponent(null);
    setReviews([]);
    setResult(null);
    setEndsAt(null);
    setLocked(false);
  };

  const saveProfile = (next: Profile) => {
    localStorage.setItem("codetrace-profile", JSON.stringify(next));
    setProfile(next);
  };

  const startSolo = async (selected: "rush" | "survival") => {
    if (!profile) return;
    reset();
    setMode(selected);
    setScreen("waiting");
    setStatus("Preparing your question run…");
    try {
      const response = await fetch(
        `/api/problems?language=${profile.language}`,
        { cache: "no-store" },
      );
      const data = (await response.json()) as { problems: PublicProblem[] };
      if (!response.ok || !data.problems?.length) throw new Error();
      setProblems(data.problems);
      setProblem(data.problems[0]);
      setNow(Date.now());
      setEndsAt(selected === "rush" ? Date.now() + 5 * 60_000 : null);
      setScreen("game");
    } catch {
      setResult({ ...emptyStats, reason: "load", reviews: [] });
      setScreen("result");
    }
  };

  const startBattle = () => {
    if (!profile) return;
    presenceSocket.current?.close(1000);
    presenceSocket.current = null;
    reset();
    setMode("battle");
    setScreen("waiting");
    setStatus("Finding someone at your level…");
    token.current = "";
    reconnects.current = 0;
    intentionalClose.current = false;
    openBattle(profile);
  };

  const openBattle = useCallback(
    (activeProfile: Profile, reconnectToken = "") => {
      const protocol = location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${protocol}//${location.host}/ws`);
      socket.current = ws;
      ws.onopen = () =>
        ws.send(
          JSON.stringify({
            type: "join",
            ...activeProfile,
            reconnectToken: reconnectToken || undefined,
          }),
        );
      ws.onmessage = (event) => {
        let message: Record<string, unknown>;
        try {
          message = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }

        if (message.type === "queued") {
          token.current = String(message.reconnectToken ?? "");
          setLive({
            live: Number(message.live ?? 0),
            waiting: Number(message.waiting ?? 0),
          });
          setStatus(
            `${Number(message.waiting ?? 1)} ${languageNames[activeProfile.language]} player${Number(message.waiting ?? 1) === 1 ? "" : "s"} waiting…`,
          );
        }
        if (message.type === "matched") {
          token.current = String(message.reconnectToken ?? token.current);
          reconnects.current = 0;
          setPlayer(message.player as Player);
          setOpponent(message.opponent as Player);
          setProblem(message.problem as PublicProblem);
          setEndsAt(Number(message.endsAt));
          setNow(Date.now());
          setFeedback(null);
          setLocked(false);
          setScreen("game");
        }
        if (message.type === "opponent_update")
          setOpponent(message.opponent as Player);
        if (message.type === "answer_result") {
          const next = message.player as Player;
          setPlayer(next);
          setFeedback({
            correct: Boolean(message.correct),
            answer: String(message.answer),
            explanation: String(message.explanation),
          });
          timer.current = setTimeout(
            () => {
              setProblem(message.nextProblem as PublicProblem);
              setAnswer("");
              setFeedback(null);
              setLocked(false);
            },
            message.correct ? 350 : 800,
          );
        }
        if (message.type === "skipped" || message.type === "sync") {
          setPlayer(message.player as Player);
          setProblem((message.nextProblem ?? message.problem) as PublicProblem);
          setAnswer("");
          setFeedback(null);
          setLocked(false);
        }
        if (message.type === "game_over") {
          if (timer.current) clearTimeout(timer.current);
          const finalPlayer = message.player as Player;
          setResult({
            ...finalPlayer,
            reason: String(message.reason),
            outcome: message.result as Result["outcome"],
            opponent: message.opponent as Player,
            reviews: (message.reviews as Review[]) ?? [],
          });
          setScreen("result");
        }
        if (message.type === "session_lost") {
          setResult({ ...emptyStats, reason: "connection", reviews: [] });
          setScreen("result");
        }
        if (message.type === "error") {
          setStatus(String(message.message ?? "Could not join the arena."));
          setLocked(false);
        }
      };
      ws.onclose = (event) => {
        if (
          intentionalClose.current ||
          event.code === 1000 ||
          screenRef.current === "home" ||
          screenRef.current === "result"
        )
          return;
        if (reconnects.current >= 5) {
          setResult({
            ...statsRef.current,
            reason: "connection",
            reviews: reviewsRef.current,
          });
          setScreen("result");
          return;
        }
        reconnects.current += 1;
        setStatus("Restoring your place…");
        setTimeout(
          () => openBattle(activeProfile, token.current),
          Math.min(500 * 2 ** reconnects.current, 4_000),
        );
      };
    },
    [],
  );

  const finishSolo = (
    reason: string,
    finalStats = statsRef.current,
    finalReviews = reviewsRef.current,
  ) => {
    if (screenRef.current !== "game") return;
    setResult({ ...finalStats, reason, reviews: finalReviews });
    setScreen("result");
  };

  const advance = (nextIndex: number) => {
    const next = problems[nextIndex];
    if (!next) {
      finishSolo("complete");
      return;
    }
    setIndex(nextIndex);
    setProblem(next);
    setAnswer("");
    setFeedback(null);
    setLocked(false);
  };

  const submit = async (choice?: string) => {
    const given = choice ?? answer;
    if (!problem || locked || !given.trim()) return;
    setLocked(true);
    if (mode === "battle") {
      if (socket.current?.readyState !== WebSocket.OPEN) {
        setLocked(false);
        setStatus("Restoring your match…");
        return;
      }
      socket.current.send(
        JSON.stringify({
          type: "answer",
          answerId: crypto.randomUUID(),
          problemId: problem.id,
          answer: given,
        }),
      );
      return;
    }

    try {
      const response = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ problemId: problem.id, answer: given }),
      });
      const checked = (await response.json()) as Feedback;
      if (!response.ok) throw new Error();
      setFeedback(checked);
      const nextStats = checked.correct
        ? {
            ...stats,
            score: stats.score + 1,
            streak: stats.streak + 1,
            bestStreak: Math.max(stats.bestStreak, stats.streak + 1),
          }
        : { ...stats, mistakes: stats.mistakes + 1, streak: 0 };
      const nextReviews = checked.correct
        ? reviews
        : [
            ...reviews,
            {
              id: problem.id,
              title: problem.title,
              code: problem.code,
              tags: problem.tags,
              given,
              answer: checked.answer,
            },
          ];
      setStats(nextStats);
      setReviews(nextReviews);
      timer.current = setTimeout(
        () =>
          nextStats.mistakes >= 3
            ? finishSolo("mistakes", nextStats, nextReviews)
            : advance(index + 1),
        checked.correct ? 350 : 800,
      );
    } catch {
      setLocked(false);
    }
  };

  const skip = () => {
    if (!problem || locked) return;
    if (mode === "battle")
      socket.current?.send(
        JSON.stringify({ type: "skip", problemId: problem.id }),
      );
    else {
      setStats({ ...stats, skipped: stats.skipped + 1, streak: 0 });
      advance(index + 1);
    }
  };

  const goHome = () => {
    intentionalClose.current = true;
    if (socket.current?.readyState === WebSocket.OPEN)
      socket.current.send(JSON.stringify({ type: "leave" }));
    socket.current?.close(1000);
    socket.current = null;
    reset();
    setScreen("home");
  };

  if (!ready) return null;
  if (!profile) return <Onboarding onContinue={saveProfile} />;
  if (screen === "home")
    return (
      <Home
        profile={profile}
        live={live}
        onChange={() => {
          localStorage.removeItem("codetrace-profile");
          setProfile(null);
        }}
        onBattle={startBattle}
        onRush={() => startSolo("rush")}
        onSurvival={() => startSolo("survival")}
      />
    );
  if (screen === "waiting")
    return <Waiting status={status} live={live} onCancel={goHome} />;
  if (screen === "result" && result)
    return (
      <Results
        mode={mode}
        result={result}
        onAgain={() => (mode === "battle" ? startBattle() : startSolo(mode))}
        onHome={goHome}
      />
    );

  const current = mode === "battle" ? (player ?? emptyStats) : stats;
  return (
    <Game
      mode={mode}
      problem={problem}
      player={player}
      opponent={opponent}
      stats={current}
      answer={answer}
      feedback={feedback}
      locked={locked}
      remaining={endsAt ? Math.max(0, endsAt - now) : null}
      onAnswer={setAnswer}
      onSubmit={submit}
      onSkip={skip}
      onExit={goHome}
    />
  );
}

function Onboarding({
  onContinue,
}: {
  onContinue: (profile: Profile) => void;
}) {
  const [name, setName] = useState("");
  const [language, setLanguage] = useState<Language>("python");
  return (
    <main className="welcome">
      <section>
        <div className="brand">
          <i>&gt;_</i> CodeTrace
        </div>
        <p className="eyebrow">READ · TRACE · ANSWER</p>
        <h1>
          Understand code.
          <br />
          Under pressure.
        </h1>
        <p>
          Choose your language and build real programming intuition, one output
          at a time.
        </p>
        <label>
          Your name
          <input
            autoFocus
            maxLength={24}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ada"
          />
        </label>
        <div className="language-grid">
          {(["python", "javascript", "cpp"] as Language[]).map((item) => (
            <button
              key={item}
              className={language === item ? "selected" : ""}
              onClick={() => setLanguage(item)}
            >
              <b>
                {item === "python"
                  ? "Py"
                  : item === "javascript"
                    ? "JS"
                    : "C++"}
              </b>
              <span>{languageNames[item]}</span>
            </button>
          ))}
        </div>
        <button
          className="primary"
          disabled={!name.trim()}
          onClick={() => onContinue({ name: name.trim(), language })}
        >
          Enter arena →
        </button>
      </section>
    </main>
  );
}

function Home({
  profile,
  live,
  onChange,
  onBattle,
  onRush,
  onSurvival,
}: {
  profile: Profile;
  live: { live: number; waiting: number };
  onChange: () => void;
  onBattle: () => void;
  onRush: () => void;
  onSurvival: () => void;
}) {
  return (
    <main className="home">
      <header>
        <div className="brand">
          <i>&gt;_</i> CodeTrace
        </div>
        <button onClick={onChange}>
          {profile.name} · {languageNames[profile.language]} ⌄
        </button>
      </header>
      <section className="intro">
        <p className="eyebrow">600 QUESTIONS · 3 LANGUAGES</p>
        <h1>
          Run the code
          <br />
          <em>in your head.</em>
        </h1>
        <p>Three lives. Difficulty rises every five questions.</p>
      </section>
      <section className="modes">
        <ModeCard
          title="Live Battle"
          meta="3 MIN · 3 LIVES"
          detail="Race a live opponent in your language."
          live={`${live.live} online · ${live.waiting} waiting`}
          onClick={onBattle}
        />
        <ModeCard
          title="5-Minute Rush"
          meta="5 MIN · 3 LIVES"
          detail="Solve as many as you can before time runs out."
          onClick={onRush}
        />
        <ModeCard
          title="Survival"
          meta="NO CLOCK · 3 LIVES"
          detail="Keep tracing until your third mistake."
          onClick={onSurvival}
        />
      </section>
    </main>
  );
}

function ModeCard({
  title,
  meta,
  detail,
  live,
  onClick,
}: {
  title: string;
  meta: string;
  detail: string;
  live?: string;
  onClick: () => void;
}) {
  return (
    <button className="mode-card" onClick={onClick}>
      {live && (
        <span className="live">
          <i />
          {live}
        </span>
      )}
      <small>{meta}</small>
      <h2>{title}</h2>
      <p>{detail}</p>
      <b>Start →</b>
    </button>
  );
}

function Waiting({
  status,
  live,
  onCancel,
}: {
  status: string;
  live: { live: number; waiting: number };
  onCancel: () => void;
}) {
  return (
    <main className="waiting">
      <div className="loader">&gt;_</div>
      <p className="eyebrow">LIVE MATCHMAKING</p>
      <h1>{status}</h1>
      <p>{live.live} players connected right now</p>
      <button onClick={onCancel}>Cancel</button>
    </main>
  );
}

function Game({
  mode,
  problem,
  player,
  opponent,
  stats,
  answer,
  feedback,
  locked,
  remaining,
  onAnswer,
  onSubmit,
  onSkip,
  onExit,
}: {
  mode: Mode;
  problem: PublicProblem | null;
  player: Player | null;
  opponent: Player | null;
  stats: Stats;
  answer: string;
  feedback: Feedback | null;
  locked: boolean;
  remaining: number | null;
  onAnswer: (value: string) => void;
  onSubmit: (value?: string) => void;
  onSkip: () => void;
  onExit: () => void;
}) {
  return (
    <main className="game">
      <header>
        <button onClick={onExit}>×</button>
        <div>
          <b>
            {mode === "battle"
              ? `${player?.name ?? "You"} ${player?.score ?? 0} : ${opponent?.score ?? 0} ${opponent?.name ?? "Rival"}`
              : `${stats.score} solved`}
          </b>
          <small>
            Level {problem?.level ?? 1} · Division {problem?.division ?? 1}
          </small>
        </div>
        <div className="vitals">
          <span>
            {[0, 1, 2].map((life) => (
              <i key={life} className={life < stats.mistakes ? "lost" : ""}>
                ♥
              </i>
            ))}
          </span>
          <time>{remaining === null ? "∞" : formatTime(remaining)}</time>
        </div>
      </header>
      <section className="play">
        <article className="code">
          <div>
            <span>{problem?.id}</span>
            <small>{problem && languageNames[problem.language]}</small>
          </div>
          <pre>{problem?.code}</pre>
          <footer>
            {problem?.tags.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </footer>
        </article>
        <article className="answer">
          <div className="question">
            <small>PREDICT THE OUTPUT</small>
            <h1>{problem?.title}</h1>
            <p>{problem?.prompt}</p>
          </div>
          {problem?.answerType === "choice" ? (
            <div className="choices">
              {problem.options.map((option, number) => (
                <button
                  key={option}
                  disabled={locked}
                  className={feedback?.answer === option ? "correct" : ""}
                  onClick={() => onSubmit(option)}
                >
                  <span>{String.fromCharCode(65 + number)}</span>
                  <code>{option}</code>
                </button>
              ))}
            </div>
          ) : (
            <div className="fill">
              <textarea
                autoFocus
                spellCheck={false}
                disabled={locked}
                value={answer}
                onChange={(event) => onAnswer(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    onSubmit();
                  }
                }}
                placeholder="Exact output…"
              />
              <button
                disabled={locked || !answer.trim()}
                onClick={() => onSubmit()}
              >
                Submit ↵
              </button>
            </div>
          )}
          <div
            className={`feedback ${feedback ? (feedback.correct ? "good" : "bad") : ""}`}
          >
            {feedback ? (
              <>
                <b>
                  {feedback.correct ? "Correct" : `Answer: ${feedback.answer}`}
                </b>
                <span>{feedback.explanation}</span>
              </>
            ) : (
              <>
                <b>
                  {stats.streak > 1
                    ? `${stats.streak} answer streak`
                    : "Trace carefully"}
                </b>
                <span>Exact output only. Outer whitespace is ignored.</span>
              </>
            )}
          </div>
          <footer>
            <span>{stats.score} correct</span>
            <span>{stats.skipped} skipped</span>
            <button onClick={onSkip} disabled={locked}>
              Skip →
            </button>
          </footer>
        </article>
      </section>
    </main>
  );
}

function Results({
  mode,
  result,
  onAgain,
  onHome,
}: {
  mode: Mode;
  result: Result;
  onAgain: () => void;
  onHome: () => void;
}) {
  const title =
    result.outcome === "win"
      ? "You won."
      : result.outcome === "loss"
        ? "Good fight."
        : result.outcome === "draw"
          ? "Perfect tie."
          : result.reason === "mistakes"
            ? "Three mistakes."
            : result.reason === "time"
              ? "Time is up."
              : result.reason === "load"
                ? "Could not load."
                : result.reason === "connection"
                  ? "Connection lost."
                  : "Run complete.";
  return (
    <main className="results">
      <section>
        <p className="eyebrow">{mode.toUpperCase()} COMPLETE</p>
        <h1>{title}</h1>
        <div className="score-row">
          <span>
            <b>{result.score}</b>
            <small>CORRECT</small>
          </span>
          <span>
            <b>{accuracy(result.score, result.mistakes)}%</b>
            <small>ACCURACY</small>
          </span>
          <span>
            <b>{result.bestStreak}</b>
            <small>BEST STREAK</small>
          </span>
        </div>
        <div className="result-actions">
          <button className="primary" onClick={onAgain}>
            Play again →
          </button>
          <button onClick={onHome}>Choose mode</button>
        </div>
        {result.reviews.length > 0 && (
          <div className="review">
            <h2>Review your mistakes</h2>
            {result.reviews.map((item, index) => (
              <details key={`${item.id}-${index}`}>
                <summary>
                  <span>
                    {index + 1}. {item.title}
                  </span>
                  <b>{item.tags.join(" · ")}</b>
                </summary>
                <pre>{item.code}</pre>
                <p>
                  Your answer <code>{item.given || "(blank)"}</code>
                </p>
                <p>
                  Correct answer <code>{item.answer}</code>
                </p>
              </details>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function formatTime(milliseconds: number) {
  const seconds = Math.ceil(milliseconds / 1_000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function accuracy(correct: number, mistakes: number) {
  return correct + mistakes
    ? Math.round((correct / (correct + mistakes)) * 100)
    : 0;
}
