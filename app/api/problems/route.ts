import { createPublicSequence } from "@/lib/problems";

export async function GET() {
  return Response.json(
    { problems: createPublicSequence(Date.now() ^ Math.floor(Math.random() * 1_000_000)) },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
