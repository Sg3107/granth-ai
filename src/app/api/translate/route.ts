import { NextResponse } from "next/server";
import {
  createTelemetry,
  estimateTokenCount,
  getSarvamApiKey,
  isInsufficientCreditsError,
  translateWithSarvam,
} from "@/lib/sarvam";
import type { LanguageCode, TranslationStyle } from "@/lib/types";

export async function POST(req: Request) {
  const startedAt = performance.now();
  try {
    const body = (await req.json()) as {
      input?: string;
      sourceLanguageCode?: LanguageCode;
      targetLanguageCode?: LanguageCode;
      style?: TranslationStyle;
    };

    const input = (body.input ?? "").trim();
    const sourceLanguageCode = body.sourceLanguageCode ?? "en-IN";
    const targetLanguageCode = body.targetLanguageCode ?? "hi-IN";
    const style: TranslationStyle = body.style ?? "code-mixed";

    if (!input) {
      return NextResponse.json({ error: "No text provided for translation." }, { status: 400 });
    }

    if (sourceLanguageCode === targetLanguageCode) {
      return NextResponse.json({
        translatedText: input,
        modelUsed: "passthrough",
        telemetry: createTelemetry("Translate", "passthrough", startedAt, 0, "live"),
      });
    }

    if (!getSarvamApiKey()) {
      const modelName = style === "formal" ? "sarvam-translate:v1" : "mayura:v1";
      return NextResponse.json({
        translatedText: `[Demo Preview · ${modelName} (${style}) → ${targetLanguageCode}]\n\n${input}\n\n(Add SARVAM_API_KEY in .env.local for live Mayura code-mixed / Sarvam Translate output.)`,
        modelUsed: modelName,
        telemetry: createTelemetry("Translate", modelName, startedAt, 0, "demo"),
      });
    }

    const res = await translateWithSarvam({
      input,
      sourceLanguageCode,
      targetLanguageCode,
      style,
    }).catch((err) => {
      if (isInsufficientCreditsError(err)) return null;
      throw err;
    });

    if (!res) {
      const modelName = style === "formal" ? "sarvam-translate:v1" : "mayura:v1";
      return NextResponse.json({
        translatedText: `[Demo Fallback · Sarvam credits exhausted (402) · ${modelName} (${style}) → ${targetLanguageCode}]\n\n${input}`,
        modelUsed: modelName,
        telemetry: createTelemetry("Translate (402 fallback)", modelName, startedAt, 0, "demo"),
      });
    }

    const tokens = estimateTokenCount(input);
    const estCost = (tokens * 20) / 1_000_000;

    return NextResponse.json({
      translatedText: res.translatedText,
      modelUsed: res.modelUsed,
      telemetry: createTelemetry("Translate", res.modelUsed, startedAt, estCost, "live"),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Translation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
