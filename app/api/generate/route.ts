import { NextResponse } from "next/server";
import { getProvider } from "@/lib/ai";
import { getBrandBrain, getSettings } from "@/lib/store";
import type { BrandGrounding, GenerateRequest } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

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
  const grounding: BrandGrounding = {
    name: brain.name,
    headline: brain.headline,
    company: brain.company,
    bio: brain.bio,
    assetSummaries: brain.assets.map((a) => a.summary),
  };
  const settings = getSettings();
  const draft = await getProvider({
    text: settings.textProvider,
    image: settings.imageProvider,
  }).generatePost({
    source: body.source ?? "text",
    rawInput: body.rawInput ?? "",
    rewrite: body.rewrite,
    tone: body.tone ?? brain.tone,
    format: body.format,
    occasion: body.occasion ?? null,
    topics: body.topics ?? brain.expertiseTopics,
    grounding,
  });
  return NextResponse.json(draft);
}
