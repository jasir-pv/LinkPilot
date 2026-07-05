import { NextResponse } from "next/server";
import { completeOnboarding, isOnboarded } from "@/lib/store";
import type { BrandBrain } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ onboarded: isOnboarded() });
}

export async function POST(req: Request) {
  const brain = (await req.json()) as Partial<BrandBrain>;
  const result = completeOnboarding(brain);
  return NextResponse.json(result, { status: 201 });
}
