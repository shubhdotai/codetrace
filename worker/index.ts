/** Cloudflare Worker entry point plus the realtime CodeTrace battle service. */
import {
  DEFAULT_DEVICE_SIZES,
  DEFAULT_IMAGE_SIZES,
  handleImageOptimization,
} from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";
import {
  createProblemOrder,
  getProblem,
  isCorrectAnswer,
  isLanguage,
  publicProblem,
  type Language,
} from "../lib/problems";

interface Env {
  ASSETS: Fetcher;
  ARENA: DurableObjectNamespace;
  IMAGES: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: {
          format: string;
          quality: number;
        }): Promise<{ response(): Response }>;
      };
    };
  };
}

type ServerSocket = WebSocket & { accept(): void };

declare const WebSocketPair: {
  new (): { 0: WebSocket; 1: ServerSocket };
};

type Player = {
  id: string;
  token: string;
  name: string;
  language: Language;
  socket: ServerSocket | null;
  connected: boolean;
  roomId: string | null;
  score: number;
  mistakes: number;
  streak: number;
  bestStreak: number;
  skipped: number;
  problemIndex: number;
  recentMessageIds: Set<string>;
  messageTimes: number[];
  reconnectTimer: ReturnType<typeof setTimeout> | null;
  reviews: Review[];
};

type Review = {
  id: string;
  title: string;
  code: string;
  tags: string[];
  given: string;
  answer: string;
};

type Room = {
  id: string;
  players: [Player, Player];
  order: string[];
  startedAt: number;
  endsAt: number;
  finished: boolean;
};

const MATCH_DURATION_MS = 3 * 60 * 1_000;
const RECONNECT_GRACE_MS = 20_000;
const MAX_MESSAGES_PER_WINDOW = 30;
const MESSAGE_WINDOW_MS = 10_000;
const waitingPlayers: Player[] = [];
const playersByToken = new Map<string, Player>();
const rooms = new Map<string, Room>();
const socketPlayers = new WeakMap<ServerSocket, Player>();
const presenceSockets = new Map<ServerSocket, Language>();

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

// Image security config. SVG sources with .svg extension auto-skip the
// optimization endpoint on the client side (served directly, no proxy).
// To route SVGs through the optimizer (with security headers), set
// dangerouslyAllowSVG: true in next.config.js and uncomment below:
// const imageConfig: ImageConfig = { dangerouslyAllowSVG: true };

const worker = {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/ws" || url.pathname === "/api/presence") {
      const arenaId = env.ARENA.idFromName("codetrace-global-arena");
      return env.ARENA.get(arenaId).fetch(request);
    }

    if (url.pathname === "/_vinext/image") {
      const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
      return handleImageOptimization(
        request,
        {
          fetchAsset: (path) =>
            env.ASSETS.fetch(new Request(new URL(path, request.url))),
          transformImage: async (body, { width, format, quality }) => {
            const result = await env.IMAGES.input(body)
              .transform(width > 0 ? { width } : {})
              .output({ format, quality });
            return result.response();
          },
        },
        allowedWidths,
      );
    }

    return handler.fetch(request, env, ctx);
  },
};

export default worker;

export class ArenaCoordinator {
  fetch(request: Request): Response {
    const url = new URL(request.url);
    if (url.pathname === "/api/presence") {
      const language = url.searchParams.get("language");
      return Response.json(
        presence(isLanguage(language) ? language : undefined),
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    return handleWebSocket(request);
  }
}

function handleWebSocket(request: Request): Response {
  if (
    request.method !== "GET" ||
    request.headers.get("Upgrade")?.toLowerCase() !== "websocket"
  ) {
    return new Response("WebSocket upgrade required.", { status: 426 });
  }

  const origin = request.headers.get("Origin");
  if (origin) {
    try {
      if (new URL(origin).host !== new URL(request.url).host) {
        return new Response("Origin not allowed.", { status: 403 });
      }
    } catch {
      return new Response("Invalid origin.", { status: 403 });
    }
  }

  const pair = new WebSocketPair();
  const client = pair[0];
  const server = pair[1];
  server.accept();

  server.addEventListener("message", (event) =>
    handleSocketMessage(server, event),
  );
  server.addEventListener("close", () => handleSocketClose(server));
  server.addEventListener("error", () => handleSocketClose(server));

  safeSend(server, { type: "connected", serverTime: Date.now() });

  return new Response(null, {
    status: 101,
    webSocket: client,
  } as ResponseInit & { webSocket: WebSocket });
}

function handleSocketMessage(socket: ServerSocket, event: MessageEvent) {
  if (typeof event.data !== "string" || event.data.length > 8_000) {
    safeSend(socket, {
      type: "error",
      code: "invalid_message",
      message: "Message must be short JSON text.",
    });
    return;
  }

  let message: Record<string, unknown>;
  try {
    message = JSON.parse(event.data) as Record<string, unknown>;
  } catch {
    safeSend(socket, {
      type: "error",
      code: "invalid_json",
      message: "Could not read that message.",
    });
    return;
  }

  if (message.type === "join") {
    handleJoin(socket, message);
    return;
  }

  if (message.type === "presence") {
    handlePresence(socket, message);
    return;
  }

  if (presenceSockets.has(socket) && message.type === "ping") {
    safeSend(socket, {
      type: "presence",
      ...presence(presenceSockets.get(socket)),
    });
    return;
  }

  const player = socketPlayers.get(socket);
  if (!player || player.socket !== socket) {
    safeSend(socket, {
      type: "error",
      code: "join_required",
      message: "Join a match first.",
    });
    return;
  }

  if (!withinRateLimit(player)) {
    safeSend(socket, {
      type: "error",
      code: "rate_limited",
      message: "Too many messages. Slow down.",
    });
    socket.close(1008, "Rate limit exceeded");
    return;
  }

  if (message.type === "ping") {
    const room = player.roomId ? rooms.get(player.roomId) : undefined;
    if (room && !room.finished && Date.now() >= room.endsAt) {
      finishRoom(room, "time");
      return;
    }
    safeSend(socket, { type: "pong", serverTime: Date.now() });
    return;
  }

  if (message.type === "leave") {
    handleLeave(player);
    socket.close(1000, "Player left");
    return;
  }

  if (message.type === "answer") {
    handleAnswer(player, message);
    return;
  }

  if (message.type === "skip") {
    handleSkip(player, message);
    return;
  }

  safeSend(socket, {
    type: "error",
    code: "unknown_message",
    message: "Unknown message type.",
  });
}

function handleJoin(socket: ServerSocket, message: Record<string, unknown>) {
  if (socketPlayers.has(socket)) {
    safeSend(socket, {
      type: "error",
      code: "already_joined",
      message: "This connection already joined.",
    });
    return;
  }

  const reconnectToken =
    typeof message.reconnectToken === "string" ? message.reconnectToken : "";
  presenceSockets.delete(socket);
  if (reconnectToken) {
    const existing = playersByToken.get(reconnectToken);
    const room = existing?.roomId ? rooms.get(existing.roomId) : undefined;
    const queued = existing && waitingPlayers.includes(existing);
    if (!existing || (!queued && (!room || room.finished))) {
      safeSend(socket, {
        type: "session_lost",
        message: "That match can no longer be restored.",
      });
      return;
    }

    if (existing.socket && existing.socket !== socket && existing.connected) {
      existing.socket.close(4001, "Reconnected elsewhere");
    }

    if (existing.reconnectTimer) {
      clearTimeout(existing.reconnectTimer);
      existing.reconnectTimer = null;
    }

    existing.socket = socket;
    existing.connected = true;
    socketPlayers.set(socket, existing);
    if (queued) {
      safeSend(socket, {
        type: "queued",
        playerId: existing.id,
        reconnectToken: existing.token,
        ...presence(existing.language),
      });
    } else if (room) {
      sendMatchState(existing, room, true);
      notifyOpponent(existing, room);
    }
    broadcastPresence();
    return;
  }

  const language = isLanguage(message.language) ? message.language : null;
  if (!language) {
    safeSend(socket, {
      type: "error",
      code: "invalid_language",
      message: "Choose a supported language.",
    });
    return;
  }

  const player: Player = {
    id: crypto.randomUUID(),
    token: `${crypto.randomUUID()}-${crypto.randomUUID()}`,
    name: sanitizeName(message.name),
    language,
    socket,
    connected: true,
    roomId: null,
    score: 0,
    mistakes: 0,
    streak: 0,
    bestStreak: 0,
    skipped: 0,
    problemIndex: 0,
    recentMessageIds: new Set(),
    messageTimes: [],
    reconnectTimer: null,
    reviews: [],
  };

  playersByToken.set(player.token, player);
  socketPlayers.set(socket, player);

  for (let index = waitingPlayers.length - 1; index >= 0; index -= 1) {
    const waiting = waitingPlayers[index];
    if (!waiting.connected || !waiting.socket || waiting.roomId) {
      waitingPlayers.splice(index, 1);
    }
  }

  const opponentIndex = waitingPlayers.findIndex(
    (waiting) =>
      waiting.language === player.language &&
      waiting.connected &&
      waiting.socket,
  );
  const opponent =
    opponentIndex >= 0 ? waitingPlayers.splice(opponentIndex, 1)[0] : undefined;
  if (opponent && opponent.socket) {
    createRoom(opponent, player);
  } else {
    waitingPlayers.push(player);
    safeSend(socket, {
      type: "queued",
      playerId: player.id,
      reconnectToken: player.token,
      position: waitingPlayers.length,
      ...presence(player.language),
    });
  }
  broadcastPresence();
}

function handlePresence(
  socket: ServerSocket,
  message: Record<string, unknown>,
) {
  if (socketPlayers.has(socket)) return;
  const language = isLanguage(message.language) ? message.language : null;
  if (!language) {
    safeSend(socket, {
      type: "error",
      code: "invalid_language",
      message: "Choose a supported language.",
    });
    return;
  }
  presenceSockets.set(socket, language);
  broadcastPresence();
}

function createRoom(first: Player, second: Player) {
  const now = Date.now();
  const room: Room = {
    id: crypto.randomUUID(),
    players: [first, second],
    order: createProblemOrder(
      first.language,
      now ^ Math.floor(Math.random() * 1_000_000),
    ),
    startedAt: now + 1_500,
    endsAt: now + 1_500 + MATCH_DURATION_MS,
    finished: false,
  };

  for (const player of room.players) {
    player.roomId = room.id;
  }
  rooms.set(room.id, room);

  sendMatchState(first, room, false);
  sendMatchState(second, room, false);
}

function sendMatchState(player: Player, room: Room, resumed: boolean) {
  const opponent = otherPlayer(player, room);
  safeSend(player.socket, {
    type: "matched",
    resumed,
    gameId: room.id,
    reconnectToken: player.token,
    player: playerState(player, room),
    opponent: playerState(opponent, room),
    problem: currentPublicProblem(player, room),
    startedAt: room.startedAt,
    endsAt: room.endsAt,
    serverTime: Date.now(),
  });
}

function handleAnswer(player: Player, message: Record<string, unknown>) {
  const room = player.roomId ? rooms.get(player.roomId) : undefined;
  if (!room || room.finished) {
    safeSend(player.socket, {
      type: "error",
      code: "match_inactive",
      message: "This match is no longer active.",
    });
    return;
  }

  if (Date.now() < room.startedAt) {
    safeSend(player.socket, {
      type: "error",
      code: "not_started",
      message: "The match has not started yet.",
    });
    return;
  }

  if (Date.now() >= room.endsAt) {
    finishRoom(room, "time");
    return;
  }

  const answerId =
    typeof message.answerId === "string" ? message.answerId.slice(0, 80) : "";
  const problemId =
    typeof message.problemId === "string" ? message.problemId : "";
  const answer = typeof message.answer === "string" ? message.answer : "";
  if (!answerId || answer.length > 2_000) {
    safeSend(player.socket, {
      type: "error",
      code: "invalid_answer",
      message: "Answer payload is invalid.",
    });
    return;
  }

  if (player.recentMessageIds.has(answerId)) {
    safeSend(player.socket, { type: "duplicate", answerId });
    return;
  }
  rememberMessageId(player, answerId);

  const expectedId = room.order[player.problemIndex];
  const problem = getProblem(expectedId);
  if (!problem || problemId !== expectedId) {
    safeSend(player.socket, {
      type: "sync",
      player: playerState(player, room),
      problem: currentPublicProblem(player, room),
      serverTime: Date.now(),
    });
    return;
  }

  const correct = isCorrectAnswer(problem, answer);
  if (correct) {
    player.score += 1;
    player.streak += 1;
    player.bestStreak = Math.max(player.bestStreak, player.streak);
  } else {
    player.mistakes += 1;
    player.streak = 0;
    player.reviews.push({
      id: problem.id,
      title: problem.title,
      code: problem.code,
      tags: problem.tags,
      given: answer,
      answer: problem.answer,
    });
  }
  player.problemIndex += 1;

  safeSend(player.socket, {
    type: "answer_result",
    answerId,
    correct,
    answer: problem.answer,
    explanation: problem.explanation,
    player: playerState(player, room),
    nextProblem: currentPublicProblem(player, room),
    serverTime: Date.now(),
  });
  notifyOpponent(player, room);

  if (player.mistakes >= 3) {
    finishRoom(room, "mistakes", otherPlayer(player, room).id);
  } else if (player.problemIndex >= room.order.length) {
    finishRoom(room, "completed");
  }
}

function handleSkip(player: Player, message: Record<string, unknown>) {
  const room = player.roomId ? rooms.get(player.roomId) : undefined;
  if (!room || room.finished || Date.now() < room.startedAt) return;
  if (Date.now() >= room.endsAt) {
    finishRoom(room, "time");
    return;
  }

  const problemId =
    typeof message.problemId === "string" ? message.problemId : "";
  if (room.order[player.problemIndex] !== problemId) {
    safeSend(player.socket, {
      type: "sync",
      player: playerState(player, room),
      problem: currentPublicProblem(player, room),
      serverTime: Date.now(),
    });
    return;
  }

  player.problemIndex += 1;
  player.skipped += 1;
  player.streak = 0;
  safeSend(player.socket, {
    type: "skipped",
    player: playerState(player, room),
    nextProblem: currentPublicProblem(player, room),
    serverTime: Date.now(),
  });
  notifyOpponent(player, room);

  if (player.problemIndex >= room.order.length) {
    finishRoom(room, "completed");
  }
}

function handleSocketClose(socket: ServerSocket) {
  if (presenceSockets.delete(socket)) broadcastPresence();
  const player = socketPlayers.get(socket);
  if (!player || player.socket !== socket) return;

  player.connected = false;
  player.socket = null;
  broadcastPresence();

  const queueIndex = waitingPlayers.indexOf(player);
  if (queueIndex >= 0) {
    if (player.reconnectTimer) clearTimeout(player.reconnectTimer);
    player.reconnectTimer = setTimeout(() => {
      if (player.connected) return;
      const currentIndex = waitingPlayers.indexOf(player);
      if (currentIndex >= 0) waitingPlayers.splice(currentIndex, 1);
      playersByToken.delete(player.token);
    }, RECONNECT_GRACE_MS);
    return;
  }

  const room = player.roomId ? rooms.get(player.roomId) : undefined;
  if (!room || room.finished) return;
  notifyOpponent(player, room);

  if (player.reconnectTimer) clearTimeout(player.reconnectTimer);
  player.reconnectTimer = setTimeout(() => {
    if (!player.connected && !room.finished) {
      finishRoom(room, "disconnect", otherPlayer(player, room).id);
    }
  }, RECONNECT_GRACE_MS);
}

function handleLeave(player: Player) {
  const queueIndex = waitingPlayers.indexOf(player);
  if (queueIndex >= 0) waitingPlayers.splice(queueIndex, 1);

  const room = player.roomId ? rooms.get(player.roomId) : undefined;
  if (room && !room.finished) {
    finishRoom(room, "forfeit", otherPlayer(player, room).id);
  }
}

function finishRoom(room: Room, reason: string, forcedWinnerId?: string) {
  if (room.finished) return;
  room.finished = true;

  const [first, second] = room.players;
  let winnerId: string | null = forcedWinnerId ?? null;
  if (!winnerId) {
    if (first.score !== second.score) {
      winnerId = first.score > second.score ? first.id : second.id;
    } else if (first.mistakes !== second.mistakes) {
      winnerId = first.mistakes < second.mistakes ? first.id : second.id;
    }
  }

  for (const player of room.players) {
    if (player.reconnectTimer) clearTimeout(player.reconnectTimer);
    const opponent = otherPlayer(player, room);
    safeSend(player.socket, {
      type: "game_over",
      reason,
      result:
        winnerId === null ? "draw" : winnerId === player.id ? "win" : "loss",
      winnerId,
      player: playerState(player, room),
      opponent: playerState(opponent, room),
      reviews: player.reviews,
      serverTime: Date.now(),
    });
    player.socket?.close(1000, "Match complete");
    playersByToken.delete(player.token);
  }
  rooms.delete(room.id);
  broadcastPresence();
}

function notifyOpponent(player: Player, room: Room) {
  const opponent = otherPlayer(player, room);
  safeSend(opponent.socket, {
    type: "opponent_update",
    opponent: playerState(player, room),
    serverTime: Date.now(),
  });
}

function playerState(player: Player, room: Room) {
  const problem = getProblem(room.order[player.problemIndex]);
  return {
    id: player.id,
    name: player.name,
    score: player.score,
    mistakes: player.mistakes,
    streak: player.streak,
    bestStreak: player.bestStreak,
    skipped: player.skipped,
    problemIndex: player.problemIndex,
    level: problem?.level ?? 40,
    connected: player.connected,
  };
}

function currentPublicProblem(player: Player, room: Room) {
  const problem = getProblem(room.order[player.problemIndex]);
  return problem ? publicProblem(problem) : null;
}

function otherPlayer(player: Player, room: Room) {
  return room.players[0].id === player.id ? room.players[1] : room.players[0];
}

function safeSend(socket: ServerSocket | null, payload: unknown) {
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  try {
    socket.send(JSON.stringify(payload));
  } catch {
    // A close can race a send. The close handler owns recovery and forfeits.
  }
}

function sanitizeName(value: unknown) {
  if (typeof value !== "string") return "Coder";
  const clean = value
    .replace(/[<>\u0000-\u001f]/g, "")
    .trim()
    .slice(0, 24);
  return clean || "Coder";
}

function presence(language?: Language) {
  const connected = [...playersByToken.values()].filter(
    (player) => player.connected && (!language || player.language === language),
  );
  const browsing = [...presenceSockets.values()].filter(
    (value) => !language || value === language,
  ).length;
  return {
    live: connected.length + browsing,
    waiting: waitingPlayers.filter(
      (player) =>
        player.connected && (!language || player.language === language),
    ).length,
  };
}

function broadcastPresence() {
  for (const [socket, language] of presenceSockets) {
    safeSend(socket, { type: "presence", ...presence(language) });
  }
}

function withinRateLimit(player: Player) {
  const now = Date.now();
  player.messageTimes = player.messageTimes.filter(
    (time) => now - time < MESSAGE_WINDOW_MS,
  );
  player.messageTimes.push(now);
  return player.messageTimes.length <= MAX_MESSAGES_PER_WINDOW;
}

function rememberMessageId(player: Player, id: string) {
  player.recentMessageIds.add(id);
  if (player.recentMessageIds.size > 100) {
    const oldest = player.recentMessageIds.values().next().value;
    if (oldest) player.recentMessageIds.delete(oldest);
  }
}
