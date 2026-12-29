export type LanguageCode =
  | "en-IN"
  | "hi-IN"
  | "te-IN"
  | "ta-IN"
  | "kn-IN"
  | "ml-IN"
  | "bn-IN"
  | "mr-IN"
  | "gu-IN"
  | "pa-IN";

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  bulbulSupported: boolean;
  mayuraSupported: boolean;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: "en-IN", name: "English (India)", nativeName: "English", bulbulSupported: true, mayuraSupported: true },
  { code: "hi-IN", name: "Hindi", nativeName: "हिन्दी", bulbulSupported: true, mayuraSupported: true },
  { code: "te-IN", name: "Telugu", nativeName: "తెలుగు", bulbulSupported: true, mayuraSupported: true },
  { code: "ta-IN", name: "Tamil", nativeName: "தமிழ்", bulbulSupported: true, mayuraSupported: true },
  { code: "kn-IN", name: "Kannada", nativeName: "ಕನ್ನಡ", bulbulSupported: true, mayuraSupported: true },
  { code: "ml-IN", name: "Malayalam", nativeName: "മലയാളം", bulbulSupported: true, mayuraSupported: true },
  { code: "bn-IN", name: "Bengali", nativeName: "বাংলা", bulbulSupported: true, mayuraSupported: true },
  { code: "mr-IN", name: "Marathi", nativeName: "मराठी", bulbulSupported: true, mayuraSupported: true },
  { code: "gu-IN", name: "Gujarati", nativeName: "ગુજરાતી", bulbulSupported: true, mayuraSupported: true },
  { code: "pa-IN", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ", bulbulSupported: true, mayuraSupported: true },
];

export type TranslationStyle = "code-mixed" | "modern-colloquial" | "formal";

export interface ConceptNode {
  id: string;
  title: string;
  summary: string;
  analogy?: string;
  keyTerms: string[];
}

export interface KeyTakeaway {
  id: string;
  point: string;
  whyItMatters: string;
  rememberCue: string;
  sourcePages?: string;
}

export interface GeneratedFlashcardDraft {
  front: string;
  back: string;
  explanation?: string;
  conceptTag?: string;
  genre?: string;
  memoryHook: string;
}

export interface Chapter {
  id: string;
  title: string;
  author?: string;
  subject: string;
  genre?: string;
  coverTheme?: "emerald" | "indigo" | "saffron" | "plum";
  tldr?: string;
  sourceType: "sample" | "paste" | "document-ai";
  sourceLanguage: LanguageCode;
  originalText: string;
  pages?: string[];
  pageCountHint?: number;
  pagesJsonUrl?: string;
  hasPdf?: boolean;
  pdfUrl?: string;
  pdfFileName?: string;
  lastReadSpread?: number;
  translatedText?: string;
  translationLanguage?: LanguageCode;
  translationStyle?: TranslationStyle;
  concepts: ConceptNode[];
  commonMisconception: string;
  starterFlashcards?: GeneratedFlashcardDraft[];
  keyTakeaways?: KeyTakeaway[];
  createdAt: number;
}

export interface ConceptCoverageResult {
  conceptId: string;
  title: string;
  coveredProbability: number;
}

export type GapDiagnosis =
  | "solid_understanding"
  | "omitted_key_step"
  | "factual_misconception"
  | "surface_buzzwords";

export type MasteryStatus = "Mastered" | "Needs Review" | "Missed Key Concept";

export interface PrismAssessment {
  overallStatus: MasteryStatus;
  overallProbability: number;
  conceptResults: ConceptCoverageResult[];
  feynmanClarityScore: number;
  accuracyScore: number;
  gapDiagnosis: GapDiagnosis;
  diagnosisConfidence: number;
}

export interface Flashcard extends GeneratedFlashcardDraft {
  id: string;
  chapterId: string;
  chapterTitle: string;
  language: LanguageCode;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: number;
  lastMasteryProb: number;
}

export interface RecallAttemptResult {
  transcript: string;
  prism: PrismAssessment;
  strengths: string[];
  missedPoints: string[];
  socraticProbe: string;
  audioRecapScript: string;
  flashcards: GeneratedFlashcardDraft[];
  telemetry: TelemetryEntry[];
  mode: "live" | "demo";
}

export interface TelemetryEntry {
  id: string;
  step: string;
  model: string;
  latencyMs: number;
  estimatedCostInr: number;
  mode: "live" | "demo";
  timestamp: number;
}
