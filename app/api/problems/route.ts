import { createPublicSequence, isLanguage } from "@/lib/problems";

export async function GET(request: Request) {
  const language = new URL(request.url).searchParams.get("language");
  if (!isLanguage(language)) return Response.json({ error: "Choose a valid language." }, { status: 400 });

  return Response.json(
    { problems: createPublicSequence(language, Date.now() ^ Math.floor(Math.random() * 1_000_000)) },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
