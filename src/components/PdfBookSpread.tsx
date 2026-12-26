"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Sparkles } from "lucide-react";
import type { PDFDocumentProxy } from "unpdf/pdfjs";

interface PdfBookSpreadProps {
  pdfBlob: Blob;
  bookTitle: string;
  subject: string;
  spreadIndex: number;
  onSpreadChange: (nextSpread: number) => void;
  onStudySpread?: () => void;
  compact?: boolean;
  lighting?: "parchment" | "sepia" | "evening";
}

export function PdfBookSpread({
  pdfBlob,
  bookTitle,
  subject,
  spreadIndex,
  onSpreadChange,
  onStudySpread,
  compact = false,
  lighting = "parchment",
}: PdfBookSpreadProps) {
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [loadingDoc, setLoadingDoc] = useState(true);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [pageImages, setPageImages] = useState<Record<number, string>>({});
  const [flipDirection, setFlipDirection] = useState<"next" | "prev" | null>(null);

  const cacheRef = useRef<Map<number, string>>(new Map());
  const renderingRef = useRef<Set<number>>(new Set());
  const flipTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load PDFDocumentProxy client-side using unpdf/pdfjs (no external worker CDN needed)
  useEffect(() => {
    let cancelled = false;
    let loadedDoc: PDFDocumentProxy | null = null;
    cacheRef.current.clear();
    renderingRef.current.clear();
    setPageImages({});
    setLoadingDoc(true);
    setRenderError(null);

    (async () => {
      try {
        const pdfjs = await import("unpdf/pdfjs");
        const bytes = new Uint8Array(await pdfBlob.arrayBuffer());
        const task = pdfjs.getDocument({
          data: bytes,
          useSystemFonts: true,
        });
        const doc = await task.promise;
        if (cancelled) {
          void doc.cleanup();
          return;
        }
        loadedDoc = doc;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
      } catch (err) {
        if (!cancelled) {
          setRenderError(err instanceof Error ? err.message : "Could not load PDF renderer");
        }
      } finally {
        if (!cancelled) setLoadingDoc(false);
      }
    })();

    return () => {
      cancelled = true;
      if (loadedDoc) {
        void loadedDoc.cleanup();
      }
    };
  }, [pdfBlob]);

  const renderPageToDataUrl = useCallback(
    async (pageNumber: number) => {
      if (!pdfDoc || pageNumber < 1 || pageNumber > pdfDoc.numPages) return;
      if (cacheRef.current.has(pageNumber) || renderingRef.current.has(pageNumber)) return;

      renderingRef.current.add(pageNumber);
      try {
        const page = await pdfDoc.getPage(pageNumber);
        const viewport = page.getViewport({ scale: compact ? 1.25 : 1.55 });
        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        await page.render({ canvas, viewport }).promise;
        const dataUrl = canvas.toDataURL("image/png");
        cacheRef.current.set(pageNumber, dataUrl);
        setPageImages((prev) => ({ ...prev, [pageNumber]: dataUrl }));
      } catch {
        // ignore cancelled page renders
      } finally {
        renderingRef.current.delete(pageNumber);
      }
    },
    [pdfDoc, compact]
  );

  const totalSpreads = Math.max(1, Math.ceil(numPages / (compact ? 1 : 2)));
  const safeSpread = Math.min(spreadIndex, totalSpreads - 1);
  const leftPageNum = compact ? safeSpread + 1 : safeSpread * 2 + 1;
  const rightPageNum = compact ? 0 : safeSpread * 2 + 2;

  // Render visible pages + prefetch next spread immediately
  useEffect(() => {
    if (!pdfDoc) return;
    void renderPageToDataUrl(leftPageNum);
    if (rightPageNum > 0 && rightPageNum <= numPages) {
      void renderPageToDataUrl(rightPageNum);
    }
    const nextLeft = compact ? leftPageNum + 1 : rightPageNum + 1;
    const nextRight = compact ? 0 : rightPageNum + 2;
    if (nextLeft <= numPages) void renderPageToDataUrl(nextLeft);
    if (nextRight > 0 && nextRight <= numPages) void renderPageToDataUrl(nextRight);
  }, [pdfDoc, leftPageNum, rightPageNum, numPages, compact, renderPageToDataUrl]);

  const triggerTurn = useCallback(
    (dir: "next" | "prev") => {
      if (flipDirection) return;
      if (dir === "next" && safeSpread >= totalSpreads - 1) return;
      if (dir === "prev" && safeSpread <= 0) return;

      setFlipDirection(dir);
      if (flipTimeoutRef.current) clearTimeout(flipTimeoutRef.current);
      flipTimeoutRef.current = setTimeout(() => {
        onSpreadChange(dir === "next" ? safeSpread + 1 : safeSpread - 1);
        setFlipDirection(null);
      }, 540);
    },
    [flipDirection, safeSpread, totalSpreads, onSpreadChange]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === "INPUT") return;
      if (e.key === "ArrowRight") triggerTurn("next");
      if (e.key === "ArrowLeft") triggerTurn("prev");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [triggerTurn]);

  useEffect(() => {
    return () => {
      if (flipTimeoutRef.current) clearTimeout(flipTimeoutRef.current);
    };
  }, []);

  if (loadingDoc) {
    return (
      <div className="flex h-[520px] flex-col items-center justify-center rounded-3xl border border-[#e4dcd0] bg-[#faf7f2] text-sm text-[#665e56]">
        <Loader2 className="mb-2 h-6 w-6 animate-spin text-[#e05a1f]" />
        Preparing 3D PDF Book pages...
      </div>
    );
  }

  if (renderError) {
    return (
      <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-center text-xs text-red-700">
        Could not render PDF pages: {renderError}
      </div>
    );
  }

  const leftImg = pageImages[leftPageNum];
  const rightImg = rightPageNum > 0 && rightPageNum <= numPages ? pageImages[rightPageNum] : undefined;
  const progressPct = Math.min(100, Math.round(((rightPageNum > 0 && rightPageNum <= numPages ? rightPageNum : leftPageNum) / Math.max(1, numPages)) * 100));

  const paperTone =
    lighting === "sepia"
      ? "bg-[#f4ebd8] border-[#d8c7ab]"
      : lighting === "evening"
        ? "bg-[#16172c] border-[#2f3054] text-[#e6e7f7]"
        : "bg-[#fffefb] border-[#dedbef]";

  return (
    <div className="book-perspective animate-book-bloom relative mx-auto max-w-[1160px]">
      <div className="relative rounded-[30px] bg-gradient-to-b from-[#1a1b38] via-[#13142b] to-[#0c0d1c] p-3.5 shadow-[0_28px_65px_-14px_rgba(17,18,38,0.52)] ring-1 ring-white/15 sm:p-5">
        {/* Stacked Page Edges Left & Right */}
        <div className="book-pages-edge pointer-events-none absolute inset-y-6 left-2 hidden w-2 rounded-l-md opacity-85 sm:block" />
        <div className="book-pages-edge pointer-events-none absolute inset-y-6 right-2 hidden w-2 rounded-r-md opacity-85 sm:block" />

        {/* Satin Bookmark Ribbon */}
        {!compact && (
          <div
            className="animate-ribbon-sway pointer-events-none absolute top-0 left-1/2 z-30 hidden -translate-x-1/2 md:flex flex-col items-center"
            title={`${progressPct}% read`}
          >
            <div className="h-10 w-4 rounded-b-sm bg-gradient-to-b from-[#ff5a2f] via-[#e13f18] to-[#b91c1c] shadow-md ring-1 ring-white/35" />
            <div className="h-0 w-0 border-x-[8px] border-t-[6px] border-x-transparent border-t-[#b91c1c]" />
          </div>
        )}

        <div className={`relative overflow-hidden rounded-2xl border shadow-inner transition-colors duration-300 ${paperTone}`}>
          <div className={`grid min-h-[540px] ${compact ? "grid-cols-1" : "md:grid-cols-2"}`}>
            {/* LEFT PDF PAGE */}
            <div
              className={`${lighting === "evening" ? "book-gutter-left-dark" : "book-gutter-left"} relative flex flex-col justify-between p-4 sm:p-6 ${
                compact
                  ? ""
                  : lighting === "evening"
                    ? "border-b border-[#3a2f26] md:border-r md:border-b-0"
                    : "border-b border-[#e8dfd2] md:border-r md:border-b-0"
              }`}
            >
              <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-[#94897c]">
                <span className="truncate">{bookTitle}</span>
                <span className="font-mono">PDF p.{leftPageNum}</span>
              </div>

              <div className="flex flex-1 items-center justify-center overflow-hidden rounded-xl bg-white p-1 shadow-xs ring-1 ring-[#ebe3d6]">
                {leftImg ? (
                  <img
                    src={leftImg}
                    alt={`PDF Page ${leftPageNum}`}
                    className={`max-h-[560px] w-auto object-contain select-none transition duration-300 ${
                      lighting === "sepia"
                        ? "sepia-[0.22] contrast-[0.98]"
                        : lighting === "evening"
                          ? "brightness-[0.92] contrast-[1.02]"
                          : ""
                    }`}
                  />
                ) : (
                  <div className="flex h-96 items-center justify-center text-xs text-[#8a7f73]">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#e05a1f]" />
                    Rendering page {leftPageNum}...
                  </div>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between text-xs text-[#8a7f73]">
                <button
                  type="button"
                  disabled={safeSpread === 0 || Boolean(flipDirection)}
                  onClick={() => triggerTurn("prev")}
                  className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-semibold transition disabled:opacity-30 ${
                    lighting === "evening"
                      ? "text-[#dfd4c5] hover:bg-white/10"
                      : "text-[#524a42] hover:bg-[#f2ece3]"
                  }`}
                >
                  <ChevronLeft className="h-4 w-4" /> Prev Page
                </button>
                {compact ? (
                  <button
                    type="button"
                    disabled={safeSpread >= totalSpreads - 1 || Boolean(flipDirection)}
                    onClick={() => triggerTurn("next")}
                    className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-semibold transition disabled:opacity-30 ${
                      lighting === "evening"
                        ? "text-[#dfd4c5] hover:bg-white/10"
                        : "text-[#524a42] hover:bg-[#f2ece3]"
                    }`}
                  >
                    Next Page <ChevronRight className="h-4 w-4" />
                  </button>
                ) : (
                  <span className="font-mono text-[11px]">
                    Page {leftPageNum} / {numPages}
                  </span>
                )}
              </div>
            </div>

            {/* RIGHT PDF PAGE (Desktop 2-Page Spread) */}
            {!compact && (
              <div className={`${lighting === "evening" ? "book-gutter-right-dark" : "book-gutter-right"} relative flex flex-col justify-between p-4 sm:p-6`}>
                <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-[#94897c]">
                  <span>{subject}</span>
                  {rightPageNum <= numPages && <span className="font-mono">PDF p.{rightPageNum}</span>}
                </div>

                {rightPageNum <= numPages ? (
                  <div className="flex flex-1 items-center justify-center overflow-hidden rounded-xl bg-white p-1 shadow-xs ring-1 ring-[#ebe3d6]">
                    {rightImg ? (
                      <img
                        src={rightImg}
                        alt={`PDF Page ${rightPageNum}`}
                        className={`max-h-[560px] w-auto object-contain select-none transition duration-300 ${
                          lighting === "sepia"
                            ? "sepia-[0.22] contrast-[0.98]"
                            : lighting === "evening"
                              ? "brightness-[0.92] contrast-[1.02]"
                              : ""
                        }`}
                      />
                    ) : (
                      <div className="flex h-96 items-center justify-center text-xs text-[#8a7f73]">
                        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#e05a1f]" />
                        Rendering page {rightPageNum}...
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#e4dcd0] bg-[#faf7f2] p-6 text-center">
                    <Sparkles className="mb-2 h-6 w-6 text-[#e05a1f]" />
                    <p className="font-serif text-base font-bold text-[#171412]">End of PDF</p>
                    <p className="mt-1 text-xs text-[#665e56]">
                      Ready to generate cards, key takeaways, and voice recall?
                    </p>
                    {onStudySpread && (
                      <button
                        type="button"
                        onClick={onStudySpread}
                        className="mt-3 rounded-xl bg-[#e05a1f] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#c84d17]"
                      >
                        Launch Study Studio →
                      </button>
                    )}
                  </div>
                )}

                <div className="mt-3 flex items-center justify-between text-xs text-[#8a7f73]">
                  <span className="font-mono text-[11px]">
                    {rightPageNum <= numPages ? `Page ${rightPageNum} / ${numPages}` : ""}
                  </span>
                  <button
                    type="button"
                    disabled={safeSpread >= totalSpreads - 1 || Boolean(flipDirection)}
                    onClick={() => triggerTurn("next")}
                    className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-semibold transition disabled:opacity-30 ${
                      lighting === "evening"
                        ? "text-[#dfd4c5] hover:bg-white/10"
                        : "text-[#524a42] hover:bg-[#f2ece3]"
                    }`}
                  >
                    Next Page <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {!compact && (
            <div className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-px -translate-x-1/2 bg-[#d6cbbd] shadow-[0_0_20px_rgba(23,20,18,0.28)] md:block" />
          )}

          {/* 3D Animated Turning PDF Leaf */}
          {!compact && flipDirection === "next" && (
            <div className="animate-page-next pointer-events-none absolute inset-y-0 right-0 z-20 hidden w-1/2 items-center justify-center border-l border-[#dfd5c7] bg-[#fdfaf3] p-6 md:flex">
              {rightImg && (
                <img
                  src={rightImg}
                  alt="Turning PDF page"
                  className="backface-hidden max-h-[540px] w-auto rounded-lg object-contain"
                />
              )}
              <div className="backface-hidden rotate-y-180 absolute inset-0 bg-[#f6f0e4]" />
            </div>
          )}

          {!compact && flipDirection === "prev" && (
            <div className="animate-page-prev pointer-events-none absolute inset-y-0 left-0 z-20 hidden w-1/2 items-center justify-center border-r border-[#dfd5c7] bg-[#fdfaf3] p-6 md:flex">
              {leftImg && (
                <img
                  src={leftImg}
                  alt="Turning PDF page back"
                  className="backface-hidden max-h-[540px] w-auto rounded-lg object-contain"
                />
              )}
              <div className="backface-hidden rotate-y-180 absolute inset-0 bg-[#f6f0e4]" />
            </div>
          )}
        </div>
      </div>

      {/* Scrubber Slider */}
      {totalSpreads > 1 && (
        <div className="mt-3 flex items-center gap-3 rounded-2xl border border-[#e3e0f0] bg-[#fffdf9] px-4 py-2.5 shadow-2xs dark:border-[#2a2c4f] dark:bg-[#121428]">
          <span className="font-mono text-[11px] font-semibold text-[#5d5f78] dark:text-[#9fa2c4]">p.1</span>
          <input
            type="range"
            min={0}
            max={totalSpreads - 1}
            value={safeSpread}
            onChange={(e) => onSpreadChange(Number(e.target.value))}
            className="flex-1 accent-[#5b4bff]"
          />
          <span className="rounded-full bg-[#fff0e6] px-2 py-0.5 font-mono text-[10px] font-bold text-[#c24514] dark:bg-[#2a1a28] dark:text-[#ff9c70]">
            {progressPct}%
          </span>
          <span className="font-mono text-[11px] font-semibold text-[#5d5f78] dark:text-[#9fa2c4]">p.{numPages}</span>
        </div>
      )}
    </div>
  );
}
