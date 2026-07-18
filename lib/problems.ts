import problemData from "../data/problems.json";

export const languages = ["python", "javascript", "cpp"] as const;
export type Language = (typeof languages)[number];
export type AnswerType = "choice" | "text";

export type Problem = {
  id: string;
  language: Language;
  level: number;
  title: string;
  tags: string[];
  code: string;
  prompt: string;
  answerType: AnswerType;
  options: string[];
  answer: string;
  explanation: string;
};

export type PublicProblem = Omit<Problem, "answer" | "explanation">;

const problems = problemData as Problem[];
const byId = new Map(problems.map((problem) => [problem.id, problem]));

export function isLanguage(value: unknown): value is Language {
  return languages.includes(value as Language);
}

export function getProblem(id: string) {
  return byId.get(id);
}

export function publicProblem(problem: Problem): PublicProblem {
  const { answer: _answer, explanation: _explanation, ...safe } = problem;
  return safe;
}

export function isCorrectAnswer(problem: Problem, answer: string) {
  return answer.replace(/\r\n/g, "\n").trim() === problem.answer.replace(/\r\n/g, "\n").trim();
}

export function createProblemOrder(language: Language, seed = Date.now()) {
  const random = mulberry32(seed >>> 0);
  const order: string[] = [];
  const questionCounts = [5, 6, 7, 8, Infinity];

  for (let level = 1; level <= 5; level += 1) {
    const ids = problems.filter((problem) => problem.language === language && problem.level === level).map((problem) => problem.id);
    for (let index = ids.length - 1; index > 0; index -= 1) {
      const target = Math.floor(random() * (index + 1));
      [ids[index], ids[target]] = [ids[target], ids[index]];
    }
    order.push(...ids.slice(0, questionCounts[level - 1]));
  }
  return order;
}

export function createPublicSequence(language: Language, seed = Date.now()) {
  return createProblemOrder(language, seed).map((id) => publicProblem(byId.get(id)!));
}

function mulberry32(seed: number) {
  return () => {
    let value = (seed += 0x6d2b79f5);
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
