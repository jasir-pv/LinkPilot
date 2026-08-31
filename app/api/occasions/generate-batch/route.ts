import { NextResponse } from "next/server";
import { getProvider } from "@/lib/ai";
import { getBrandBrain, getSettings, createPost, upcomingOccasions } from "@/lib/store";
import type { BrandGrounding, Post, PostFormat } from "@/lib/types";

export const dynamic = "force-dynamic";
/** Up to 8 posts, each a text + image round trip. Generous but bounded. */
export const maxDuration = 300;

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
  const grounding: BrandGrounding = {
    name: brain.name,
    headline: brain.headline,
    company: brain.company,
    bio: brain.bio,
    assetSummaries: brain.assets.map((a) => a.summary),
  };
  const occasions = upcomingOccasions(count);
  const settings = getSettings();
  const provider = getProvider({
    text: settings.textProvider,
    image: settings.imageProvider,
  });

  // Generated in parallel: wall-clock is the slowest post, not the sum.
  const drafts = await Promise.all(
    occasions.map((occ) =>
      provider.generatePost({
        source: "text",
        rawInput: "",
        tone: brain.tone,
        format,
        occasion: { name: occ.name, blurb: occ.blurb },
        topics: brain.expertiseTopics,
        grounding,
      })
    )
  );

  // Written to the store in occasion order, after all generation settles.
  const created: Post[] = drafts.map((draft, i) =>
    createPost({
      source: "text",
      rawInput: occasions[i].name,
      text: draft.text,
      hashtags: draft.hashtags,
      visual: draft.visual,
      format: draft.format,
      videoDurationSec: draft.videoDurationSec,
      occasion: occasions[i].name,
      status: "draft",
    })
  );

  return NextResponse.json({ created, count: created.length }, { status: 201 });
}
