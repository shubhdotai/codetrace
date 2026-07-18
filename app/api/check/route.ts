import { getProblem, isCorrectAnswer } from "@/lib/problems";

export async function POST(request: Request) {
  let payload: { problemId?: unknown; answer?: unknown };

  try {
    payload = (await request.json()) as typeof payload;
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (typeof payload.problemId !== "string" || typeof payload.answer !== "string") {
    return Response.json({ error: "problemId and answer are required." }, { status: 400 });
  }

  if (payload.answer.length > 2_000) {
    return Response.json({ error: "Answer is too long." }, { status: 400 });
  }

  const problem = getProblem(payload.problemId);
  if (!problem) {
    return Response.json({ error: "Problem not found." }, { status: 404 });
  }

  return Response.json({
    correct: isCorrectAnswer(problem, payload.answer),
    answer: problem.answer,
    explanation: problem.explanation,
  });
}
