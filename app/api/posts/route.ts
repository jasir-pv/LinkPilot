import { NextResponse } from "next/server";
import { listPosts, createPost, type CreatePostInput } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(listPosts());
}

export async function POST(req: Request) {
  const body = (await req.json()) as Partial<CreatePostInput>;
  if (!body.text || !body.visual) {
    return NextResponse.json(
      { error: "text and visual are required" },
      { status: 400 }
    );
  }
  const post = createPost({
    source: body.source ?? "text",
    rawInput: body.rawInput ?? "",
    text: body.text,
    hashtags: body.hashtags ?? [],
    visual: body.visual,
    format: body.format ?? "image_text",
    videoDurationSec: body.videoDurationSec ?? null,
    occasion: body.occasion ?? null,
    status: body.status ?? "draft",
    scheduledAt: body.scheduledAt ?? null,
  });
  return NextResponse.json(post, { status: 201 });
}
