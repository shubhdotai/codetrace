import problemData from "../data/problems.json";

export type AnswerType = "choice" | "text";

export type Problem = {
  id: string;
  division: number;
  topic: string;
  title: string;
  code: string;
  input: string;
  prompt: string;
  answerType: AnswerType;
  options: string[];
  answer: string;
  explanation: string;
};

export type PublicProblem = Omit<Problem, "answer" | "explanation">;

const problems = problemData as Problem[];
const byId = new Map(problems.map((problem) => [problem.id, problem]));

export function getProblem(problemId: string): Problem | undefined {
  return byId.get(problemId);
}

export function publicProblem(problem: Problem): PublicProblem {
  const { answer: _answer, explanation: _explanation, ...safe } = problem;
  return safe;
}

export function normalizeAnswer(value: string): string {
  return value.replace(/\r\n/g, "\n").trim();
}

export function isCorrectAnswer(problem: Problem, answer: string): boolean {
  return normalizeAnswer(answer) === normalizeAnswer(problem.answer);
}

export function createProblemOrder(seed = Date.now()): string[] {
  const random = mulberry32(seed >>> 0);
  const order: string[] = [];

  for (let division = 1; division <= 5; division += 1) {
    const ids = problems
      .filter((problem) => problem.division === division)
      .map((problem) => problem.id);

    for (let index = ids.length - 1; index > 0; index -= 1) {
      const target = Math.floor(random() * (index + 1));
      [ids[index], ids[target]] = [ids[target], ids[index]];
    }

    order.push(...ids);
  }

  return order;
}

export function createPublicSequence(seed = Date.now()): PublicProblem[] {
  return createProblemOrder(seed)
    .map((id) => getProblem(id))
    .filter((problem): problem is Problem => Boolean(problem))
    .map(publicProblem);
}

function mulberry32(seed: number) {
  return () => {
    let value = (seed += 0x6d2b79f5);
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
