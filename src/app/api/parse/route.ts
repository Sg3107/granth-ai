import { NextResponse } from "next/server";
import { PDFDocument } from "pdf-lib";
import { extractText } from "unpdf";
import {
  checkDocumentParseJob,
  createTelemetry,
  getSarvamApiKey,
  isInsufficientCreditsError,
  submitDocumentParseJob,
} from "@/lib/sarvam";
import type { LanguageCode } from "@/lib/types";

const MAX_DOC_AI_PAGES = 3;

export async function POST(req: Request) {
  const startedAt = performance.now();
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const language = (formData.get("language") as LanguageCode) || "en-IN";
    const startPageRaw = formData.get("startPage");
    const endPageRaw = formData.get("endPage");
    const fullBook = formData.get("fullBook") === "true";
    const ocrMode = (formData.get("ocrMode") as string) || "auto"; // "auto" | "force-ocr"

    if (!(file instanceof Blob)) {
      return NextResponse.json({ error: "No document file provided." }, { status: 400 });
    }

    const fileName = file instanceof File ? file.name : "document.pdf";
    const lower = fileName.toLowerCase();

    // Plain text / Markdown always free locally
    if (lower.endsWith(".txt") || lower.endsWith(".md") || file.type.startsWith("text/")) {
      const text = await file.text();
      return NextResponse.json({
        status: "completed",
        markdown: text,
        pages: [text],
        pageCount: 1,
        totalPagesInFile: 1,
        telemetry: createTelemetry("Local Text Import", "local-text", startedAt, 0, "live"),
      });
    }

    const isPdf = lower.endsWith(".pdf") || file.type === "application/pdf";

    if (isPdf) {
      const arrayBuf = await file.arrayBuffer();
      const rawBytes = new Uint8Array(arrayBuf);
      const pdfDoc = await PDFDocument.load(rawBytes, { ignoreEncryption: true });
      const totalPagesInFile = pdfDoc.getPageCount();

      const safeStart = fullBook
        ? 1
        : Math.max(1, Math.min(totalPagesInFile, Number(startPageRaw ?? 1) || 1));
      const requestedEnd = fullBook
        ? totalPagesInFile
        : Math.max(
            safeStart,
            Math.min(
              totalPagesInFile,
              Number(endPageRaw ?? totalPagesInFile) || totalPagesInFile
            )
          );

      // 1. Free local digital PDF extraction across ALL requested pages (₹0.00!)
      if (ocrMode !== "force-ocr") {
        const localPages: number[] = [];
        for (let p = safeStart; p <= requestedEnd; p++) localPages.push(p);

        try {
          const localResult = await extractText(new Uint8Array(rawBytes), {
            pages: localPages,
            mergePages: false,
          });
          const rawPages = Array.isArray(localResult.text)
            ? localResult.text.map((p, i) => {
                const trimmed = p.trim();
                return trimmed || `[Page ${safeStart + i} contains no selectable text]`;
              })
            : [];
          const nonEmptyCount = Array.isArray(localResult.text)
            ? localResult.text.filter((p) => p.trim().length > 15).length
            : 0;
          const extracted = rawPages.join("\n\n");

          // If at least some real text was extracted locally, return ALL pages for ₹0
          if (nonEmptyCount > 0 && extracted.length >= 40) {
            return NextResponse.json({
              status: "completed",
              markdown: extracted,
              pages: rawPages,
              pageCount: rawPages.length,
              totalPagesInFile,
              pagesParsedRange: `${safeStart}-${requestedEnd}`,
              telemetry: createTelemetry(
                `Full Local PDF (${safeStart}-${requestedEnd}/${totalPagesInFile}p)`,
                "local-pdf-₹0",
                startedAt,
                0,
                "live"
              ),
            });
          }
        } catch {
          // Fall through to scanned-PDF Document AI handling
        }
      }

      // 2. Scanned/image-only PDF or forced OCR: enforce strict MAX_DOC_AI_PAGES cap (<= 3 pages)
      const ocrSpan = requestedEnd - safeStart + 1;
      if (ocrSpan > MAX_DOC_AI_PAGES) {
        return NextResponse.json(
          {
            error: `Scanned PDF Guardrail: This ${totalPagesInFile}-page PDF appears to be scanned images (no selectable text), and Document AI OCR bills ~₹0.49/page. Select a range of at most ${MAX_DOC_AI_PAGES} pages (e.g. 1–${Math.min(MAX_DOC_AI_PAGES, totalPagesInFile)}) to OCR those pages safely.`,
          },
          { status: 400 }
        );
      }

      if (!getSarvamApiKey()) {
        return NextResponse.json({
          status: "completed",
          markdown: `## Scanned PDF Demo Preview (${fileName}, pages ${safeStart}–${requestedEnd} of ${totalPagesInFile})\n\nNo selectable digital text was found on those pages. Add a SARVAM_API_KEY with credits in .env.local to OCR up to ${MAX_DOC_AI_PAGES} scanned pages per upload with Sarvam Document AI.`,
          pages: [
            `Scanned PDF Demo Preview (${fileName}, pages ${safeStart}–${requestedEnd} of ${totalPagesInFile}).`,
          ],
          pageCount: ocrSpan,
          totalPagesInFile,
          telemetry: createTelemetry("Document AI Demo", "sarvam-vision", startedAt, 0, "demo"),
        });
      }

      // Slice ONLY the <= 3 selected pages into a tiny PDF
      const slicedDoc = await PDFDocument.create();
      const zeroBasedIndices: number[] = [];
      for (let p = safeStart; p <= requestedEnd; p++) zeroBasedIndices.push(p - 1);
      const copiedPages = await slicedDoc.copyPages(pdfDoc, zeroBasedIndices);
      for (const page of copiedPages) slicedDoc.addPage(page);
      const slicedBytes = await slicedDoc.save();
      const slicedBlob = new Blob([Uint8Array.from(slicedBytes)], { type: "application/pdf" });

      try {
        const submitted = await submitDocumentParseJob(
          slicedBlob,
          `slice-p${safeStart}-${requestedEnd}-${fileName}`,
          language
        );
        return NextResponse.json({
          jobId: submitted.jobId,
          status: submitted.status,
          totalPagesInFile,
          pagesParsedRange: `${safeStart}-${requestedEnd}`,
          telemetry: createTelemetry(
            `Document AI Submit (${ocrSpan}p)`,
            "sarvam-vision",
            startedAt,
            0,
            "live"
          ),
        });
      } catch (err) {
        if (isInsufficientCreditsError(err)) {
          return NextResponse.json(
            {
              error:
                "Sarvam Document AI credits are exhausted (402). Digital PDFs extract all pages for ₹0; for scanned images, top up Sarvam credits or paste text.",
            },
            { status: 402 }
          );
        }
        throw err;
      }
    }

    // Image upload (1 page on Document AI)
    if (!getSarvamApiKey()) {
      return NextResponse.json({
        status: "completed",
        markdown: `## Extracted via Document AI Demo Mode (${fileName})\n\nAdd your SARVAM_API_KEY in .env.local to parse handwritten notes and textbook photos with Sarvam Vision.`,
        pageCount: 1,
        totalPagesInFile: 1,
        telemetry: createTelemetry("Document AI Parse", "sarvam-vision", startedAt, 0, "demo"),
      });
    }

    try {
      const submitted = await submitDocumentParseJob(file, fileName, language);
      return NextResponse.json({
        jobId: submitted.jobId,
        status: submitted.status,
        totalPagesInFile: 1,
        telemetry: createTelemetry("Document AI Submit (1p)", "sarvam-vision", startedAt, 0, "live"),
      });
    } catch (err) {
      if (isInsufficientCreditsError(err)) {
        return NextResponse.json(
          {
            error:
              "Sarvam Document AI credits are exhausted (402). Top up credits at dashboard.sarvam.ai or paste chapter text.",
          },
          { status: 402 }
        );
      }
      throw err;
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to parse document";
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
    const estCost = isDone ? (result.pageCount ?? 1) * 0.49 : 0;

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
