import { NextResponse } from "next/server";
import {
  checkDocumentParseJob,
  createTelemetry,
  getSarvamApiKey,
  submitDocumentParseJob,
} from "@/lib/sarvam";
import type { LanguageCode } from "@/lib/types";

export async function POST(req: Request) {
  const startedAt = performance.now();
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const language = (formData.get("language") as LanguageCode) || "en-IN";

    if (!(file instanceof Blob)) {
      return NextResponse.json({ error: "No document file provided." }, { status: 400 });
    }

    const fileName = file instanceof File ? file.name : "document.pdf";

    if (!getSarvamApiKey()) {
      const lower = fileName.toLowerCase();
      const isTextLike =
        lower.endsWith(".txt") || lower.endsWith(".md") || file.type.startsWith("text/");
      const extractedText = isTextLike
        ? await file.text()
        : `## Extracted via Document AI Demo Mode (${fileName})\n\nAdd your SARVAM_API_KEY in .env.local to parse scanned PDFs, handwritten notes, and regional-language pages using Sarvam Vision (/doc-ai/v1/job/parse).\n\nFor instant testing right now, you can paste chapter text directly or switch between the 3 pre-loaded chapters in the library.`;

      return NextResponse.json({
        status: "completed",
        markdown: extractedText,
        pageCount: 1,
        telemetry: createTelemetry("Document AI Parse", "sarvam-vision", startedAt, 0, "demo"),
      });
    }

    // If user uploaded a plain .txt / .md file, read directly without burning Document AI credits
    const lower = fileName.toLowerCase();
    if (lower.endsWith(".txt") || lower.endsWith(".md")) {
      const text = await file.text();
      return NextResponse.json({
        status: "completed",
        markdown: text,
        pageCount: 1,
        telemetry: createTelemetry("Text Import", "local-text", startedAt, 0, "live"),
      });
    }

    const submitted = await submitDocumentParseJob(file, fileName, language);
    return NextResponse.json({
      jobId: submitted.jobId,
      status: submitted.status,
      telemetry: createTelemetry("Document AI Submit", "sarvam-vision", startedAt, 0, "live"),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to submit document";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(req: Request) {
  const startedAt = performance.now();
  try {
    const { searchParams } = new URL(req.url);
    const jobId = searchParams.get("jobId")?.trim();
    if (!jobId) {
      return NextResponse.json({ error: "Missing jobId query parameter." }, { status: 400 });
    }

    const result = await checkDocumentParseJob(jobId);
    if (result.errorMessage) {
      return NextResponse.json({ error: result.errorMessage, status: result.status }, { status: 500 });
    }

    const isDone = result.status === "completed" || result.status === "partially_completed";
    const estCost = isDone ? (result.pageCount ?? 1) * 0.08 : 0;

    return NextResponse.json({
      ...result,
      telemetry: isDone
        ? createTelemetry("Document AI Parse", "sarvam-vision", startedAt, estCost, "live")
        : undefined,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to check document status";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
