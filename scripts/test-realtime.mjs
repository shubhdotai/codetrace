import { readFile } from "node:fs/promises";

const bank = JSON.parse(await readFile(new URL("../data/problems.json", import.meta.url), "utf8"));
const answers = new Map(bank.map((problem) => [problem.id, problem.answer]));

function connect(name) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket("ws://localhost:3000/ws");
    const messages = [];
    const waiters = [];

    const client = {
      socket,
      messages,
      send(payload) {
        socket.send(JSON.stringify(payload));
      },
      next(type, timeout = 5_000) {
        const existing = messages.find((message) => message.type === type && !message.__used);
        if (existing) {
          existing.__used = true;
          return Promise.resolve(existing);
        }
        return new Promise((waitResolve, waitReject) => {
          const timer = setTimeout(() => waitReject(new Error(`${name} timed out waiting for ${type}; saw ${messages.map((message) => message.type).join(", ")}`)), timeout);
          waiters.push({ type, resolve: (message) => { clearTimeout(timer); waitResolve(message); } });
        });
      },
    };

    socket.addEventListener("open", () => {
      client.send({ type: "join", name });
      resolve(client);
    });
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data));
      messages.push(message);
      const index = waiters.findIndex((waiter) => waiter.type === message.type);
      if (index >= 0) {
        const [waiter] = waiters.splice(index, 1);
        message.__used = true;
        waiter.resolve(message);
      }
    });
    socket.addEventListener("error", () => reject(new Error(`${name} websocket failed`)));
  });
}

const first = await connect("Ada");
await first.next("queued");
const second = await connect("Guido");
const [firstMatch, secondMatch] = await Promise.all([first.next("matched"), second.next("matched")]);

if (firstMatch.gameId !== secondMatch.gameId) throw new Error("Players joined different rooms");
if (firstMatch.problem.id !== secondMatch.problem.id) throw new Error("Players did not receive the same opening problem");

const waitMs = Math.max(0, Number(firstMatch.startedAt) - Date.now() + 40);
await new Promise((resolve) => setTimeout(resolve, waitMs));

const answerId = crypto.randomUUID();
first.send({
  type: "answer",
  answerId,
  problemId: firstMatch.problem.id,
  answer: answers.get(firstMatch.problem.id),
});

const [answerResult, opponentUpdate] = await Promise.all([
  first.next("answer_result"),
  second.next("opponent_update"),
]);
if (!answerResult.correct || answerResult.player.score !== 1) throw new Error("Correct answer was not scored");
if (opponentUpdate.opponent.score !== 1) throw new Error("Opponent score was not synchronized");

first.send({
  type: "answer",
  answerId,
  problemId: firstMatch.problem.id,
  answer: answers.get(firstMatch.problem.id),
});
await first.next("duplicate");

second.send({ type: "skip", problemId: secondMatch.problem.id });
const skipped = await second.next("skipped");
if (skipped.player.skipped !== 1) throw new Error("Skip was not recorded");

first.send({ type: "leave" });
first.socket.close();
second.socket.close();
console.log("Realtime matchmaking, scoring, duplicate protection, synchronization, and skipping pass.");
