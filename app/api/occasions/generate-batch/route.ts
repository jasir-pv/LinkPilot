import { NextResponse } from "next/server";
import { mockProvider } from "@/lib/ai/mockProvider";
import { getBrandBrain, createPost, upcomingOccasions } from "@/lib/store";
import type { Post, PostFormat } from "@/lib/types";

export const dynamic = "force-dynamic";

interface BatchBody {
  count?: number;
  format?: PostFormat;
}

/**
 * Generate draft posts for the next N upcoming occasions in one shot.
 * Each becomes a `draft` in the queue for the user to review.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as BatchBody;
  const count = Math.min(Math.max(body.count ?? 3, 1), 8);
  const format: PostFormat = body.format ?? "image_text";

  const brain = getBrandBrain();
  const occasions = upcomingOccasions(count);

  const created: Post[] = [];
  for (const occ of occasions) {
    const draft = await mockProvider.generatePost({
      source: "text",
      rawInput: "",
      tone: brain.tone,
      format,
      occasion: { name: occ.name, blurb: occ.blurb },
      topics: brain.expertiseTopics,
    });
    created.push(
      createPost({
        source: "text",
        rawInput: occ.name,
        text: draft.text,
        hashtags: draft.hashtags,
        visual: draft.visual,
        format: draft.format,
        videoDurationSec: draft.videoDurationSec,
        occasion: occ.name,
        status: "draft",
      })
    );
  }

  return NextResponse.json({ created, count: created.length }, { status: 201 });
}
