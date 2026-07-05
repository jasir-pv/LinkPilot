import { NextResponse } from "next/server";
import { getBrandBrain, setBrandBrain } from "@/lib/store";
import type { BrandBrain } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(getBrandBrain());
}

export async function PUT(req: Request) {
  const patch = (await req.json()) as Partial<BrandBrain>;
  return NextResponse.json(setBrandBrain(patch));
}
