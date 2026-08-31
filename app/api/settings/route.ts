import { NextResponse } from "next/server";
import { getSettings, setSettings } from "@/lib/store";
import { aiAvailability } from "@/lib/ai";
import type { Settings, SettingsResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Stored settings plus which providers actually have credentials here. */
function withAvailability(settings: Settings): SettingsResponse {
  return { ...settings, aiAvailability: aiAvailability() };
}

export async function GET() {
  return NextResponse.json(withAvailability(getSettings()));
}

export async function PUT(req: Request) {
  const patch = (await req.json()) as Partial<Settings>;
  return NextResponse.json(withAvailability(setSettings(patch)));
}
