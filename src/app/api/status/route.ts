import { NextResponse } from "next/server";
import { getSarvamApiKey } from "@/lib/sarvam";

export async function GET() {
  return NextResponse.json({
    configured: Boolean(getSarvamApiKey()),
  });
}
