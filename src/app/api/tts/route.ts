import { NextResponse } from "next/server";
import {
  createTelemetry,
  getSarvamApiKey,
  isInsufficientCreditsError,
  synthesizeWithBulbul,
} from "@/lib/sarvam";
import type { LanguageCode } from "@/lib/types";

export async function POST(req: Request) {
  const startedAt = performance.now();
  try {
    const body = (await req.json()) as {
      text?: string;
      targetLanguageCode?: LanguageCode;
      speaker?: string;
      pace?: number;
    };

    const text = (body.text ?? "").trim();
    const targetLanguageCode = body.targetLanguageCode ?? "en-IN";

    if (!text) {
      return NextResponse.json({ error: "No text provided for TTS." }, { status: 400 });
    }

    if (!getSarvamApiKey()) {
      return NextResponse.json({
        audioBase64: null,
        useBrowserSpeech: true,
        telemetry: createTelemetry("Text-to-Speech", "bulbul:v4-flash", startedAt, 0, "demo"),
      });
    }

    const ttsResult = await synthesizeWithBulbul({
      text,
      targetLanguageCode,
      speaker: body.speaker,
      pace: body.pace,
    }).catch((err) => {
      if (isInsufficientCreditsError(err)) return null;
      throw err;
    });

    if (!ttsResult) {
      return NextResponse.json({
        audioBase64: null,
        useBrowserSpeech: true,
        telemetry: createTelemetry("TTS (402 fallback)", "bulbul:v4-flash", startedAt, 0, "demo"),
      });
    }

    const { audioBase64 } = ttsResult;

    const estCost = (text.length / 1000) * 0.015;
    return NextResponse.json({
      audioBase64,
      useBrowserSpeech: false,
      telemetry: createTelemetry("Text-to-Speech", "bulbul:v4-flash", startedAt, estCost, "live"),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Bulbul TTS failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
