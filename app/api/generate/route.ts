import { NextResponse } from "next/server";
import { mockProvider } from "@/lib/ai/mockProvider";
import { getBrandBrain } from "@/lib/store";
import type { GenerateRequest } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json()) as Partial<GenerateRequest>;
  const hasIdea = Boolean(body.rawInput && body.rawInput.trim());
  if (!hasIdea && !body.occasion) {
    return NextResponse.json(
      { error: "Provide an idea or an occasion to generate from" },
      { status: 400 }
    );
  }
  const brain = getBrandBrain();
  const tone = body.tone ?? brain.tone;
  const draft = await mockProvider.generatePost({
    source: body.source ?? "text",
    rawInput: body.rawInput ?? "",
    rewrite: body.rewrite,
    tone,
    format: body.format,
    occasion: body.occasion ?? null,
    topics: body.topics ?? brain.expertiseTopics,
  });
  return NextResponse.json(draft);
}
