import { NextResponse } from "next/server";
import { getPost, updatePost, transition, TransitionError } from "@/lib/store";
import type { Post, PostStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const post = getPost(id);
  if (!post) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(post);
}

interface PatchBody {
  /** When set, run a validated status transition. */
  status?: PostStatus;
  scheduledAt?: string | null;
  /** Direct field edits (text/hashtags/visual). */
  text?: string;
  hashtags?: string[];
  visual?: Post["visual"];
}

export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  const body = (await req.json()) as PatchBody;

  if (body.status) {
    try {
      const post = transition(id, body.status, body.scheduledAt);
      return NextResponse.json(post);
    } catch (e) {
      if (e instanceof TransitionError) {
        return NextResponse.json({ error: e.message }, { status: 409 });
      }
      throw e;
    }
  }

  const patch: Partial<Post> = {};
  if (body.text !== undefined) patch.text = body.text;
  if (body.hashtags !== undefined) patch.hashtags = body.hashtags;
  if (body.visual !== undefined) patch.visual = body.visual;
  if (body.scheduledAt !== undefined) patch.scheduledAt = body.scheduledAt;

  const post = updatePost(id, patch);
  if (!post) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(post);
}
