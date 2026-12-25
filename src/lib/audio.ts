import type { LanguageCode, TelemetryEntry } from "./types";

let activeAudio: HTMLAudioElement | null = null;

export function stopAllAudio(): void {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export async function speakTextWithBulbul(params: {
  text: string;
  targetLanguageCode: LanguageCode;
  pace?: number;
  onTelemetry?: (entry: TelemetryEntry) => void;
}): Promise<void> {
  stopAllAudio();

  const res = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: params.text,
      targetLanguageCode: params.targetLanguageCode,
      pace: params.pace ?? 1.0,
    }),
  });

  const data = (await res.json()) as {
    audioBase64?: string | null;
    useBrowserSpeech?: boolean;
    telemetry?: TelemetryEntry;
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error || "Failed to synthesize speech");
  }

  if (data.telemetry && params.onTelemetry) {
    params.onTelemetry(data.telemetry);
  }

  if (data.audioBase64) {
    const src = `data:audio/wav;base64,${data.audioBase64}`;
    const audio = new Audio(src);
    activeAudio = audio;
    await new Promise<void>((resolve, reject) => {
      audio.onended = () => {
        if (activeAudio === audio) activeAudio = null;
        resolve();
      };
      audio.onerror = () => {
        if (activeAudio === audio) activeAudio = null;
        reject(new Error("Audio playback failed"));
      };
      audio.play().catch(reject);
    });
    return;
  }

  // Browser Web Speech fallback in Demo Mode (when SARVAM_API_KEY is not yet configured)
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    await new Promise<void>((resolve) => {
      const utter = new SpeechSynthesisUtterance(params.text);
      utter.lang = params.targetLanguageCode;
      utter.rate = params.pace ?? 1.0;
      utter.onend = () => resolve();
      utter.onerror = () => resolve();
      window.speechSynthesis.speak(utter);
    });
  }
}
