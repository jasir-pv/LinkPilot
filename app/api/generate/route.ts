import { NextResponse } from "next/server";
import { mockProvider } from "@/lib/ai/mockProvider";
import { getBrandBrain } from "@/lib/store";
import type { GenerateRequest } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json()) as Partial<GenerateRequest>;
  if (!body.rawInput || !body.rawInput.trim()) {
    return NextResponse.json(
      { error: "rawInput is required" },
      { status: 400 }
    );
  }
  const tone = body.tone ?? getBrandBrain().tone;
  const draft = await mockProvider.generatePost({
    source: body.source ?? "text",
    rawInput: body.rawInput,
    rewrite: body.rewrite,
    tone,
  });
  return NextResponse.json(draft);
}
