import { NextResponse } from "next/server";
import {
  createTelemetry,
  getSarvamApiKey,
  isInsufficientCreditsError,
  transcribeWithSaaras,
} from "@/lib/sarvam";

export async function POST(req: Request) {
  const startedAt = performance.now();
  try {
    const formData = await req.formData();
    const audio = formData.get("file");
    const mode = (formData.get("mode") as "codemix" | "transcribe" | "translate") || "codemix";
    const languageCode = (formData.get("languageCode") as string) || undefined;

    if (!(audio instanceof Blob)) {
      return NextResponse.json({ error: "No audio clip uploaded." }, { status: 400 });
    }

    if (!getSarvamApiKey()) {
      return NextResponse.json({
        transcript:
          "Basically photosynthesis mein plant sunlight use karke water ko split karta hai aur oxygen release hoti hai. Phir ATP aur NADPH banne ke baad Calvin cycle stroma mein CO2 ko glucose mein convert karta hai.",
        detectedLanguage: "hi-IN",
        telemetry: createTelemetry("Speech-to-Text", "saaras:v4", startedAt, 0, "demo"),
      });
    }

    const fileName = audio instanceof File ? audio.name : "recall.webm";
    const stt = await transcribeWithSaaras({
      file: audio,
      fileName,
      mode,
      languageCode,
    }).catch((err) => {
      if (isInsufficientCreditsError(err)) return null;
      throw err;
    });

    if (!stt) {
      return NextResponse.json({
        transcript:
          "Basically photosynthesis mein plant sunlight use karke water ko split karta hai aur oxygen release hoti hai. Phir ATP aur NADPH banne ke baad Calvin cycle stroma mein CO2 ko glucose mein convert karta hai.",
        detectedLanguage: "hi-IN",
        telemetry: createTelemetry("Speech-to-Text (402 fallback)", "saaras:v4", startedAt, 0, "demo"),
      });
    }

    return NextResponse.json({
      transcript: stt.transcript,
      detectedLanguage: stt.languageCode ?? languageCode ?? "auto",
      telemetry: createTelemetry("Speech-to-Text", "saaras:v4", startedAt, 0.015, "live"),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Transcription failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
