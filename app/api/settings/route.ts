import { NextResponse } from "next/server";
import { getSettings, setSettings } from "@/lib/store";
import type { Settings } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(getSettings());
}

export async function PUT(req: Request) {
  const patch = (await req.json()) as Partial<Settings>;
  return NextResponse.json(setSettings(patch));
}
