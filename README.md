# GranthAI (Smriti) — Voice & Active Recall Reading Companion

Upload any book chapter or handwritten notes (English or Indian languages), read comfortably in your preferred language with **Mayura** / **Sarvam Translate**, explain what you understood out loud in English, Hindi, Telugu, or code-mixed speech (**Saaras v4**), and get instant calibrated recall scoring (**Sarvam Prism** + **Sarvam 105B**) plus hands-free **Bulbul v4 Flash** audio revision.

## The 6-Capability Sarvam Stack

| Step | Sarvam Model / API | Endpoint | Role in GranthAI |
| :--- | :--- | :--- | :--- |
| 1. Import PDF / Photo | **Document AI (`sarvam-vision`)** | `POST /doc-ai/v1/job/parse` | Async OCR & Markdown extraction for textbooks and handwritten notes |
| 2. Concept Mapping | **Sarvam 105B (`sarvam-105b`)** | `POST /v2/chat/completions` | Extracts 3–4 testable concepts + 1 common exam misconception |
| 3. Read & Bridge | **Mayura (`mayura:v1`)** / **Sarvam Translate** | `POST /translate` | *Dost Mode* (code-mixed/colloquial) or *Formal* translation across 10 Indian languages |
| 4. Voice Recall (Feynman) | **Saaras v4 (`saaras:v4`)** | `POST /speech-to-text` | `codemix` STT for Hinglish/Teluglish spoken summaries (auto-chunked under 28s) |
| 5. Calibrated Grading | **Sarvam Prism (`sarvam-prism`)** + **105B** | `POST /v2/systemone` | Multi-dimensional `noul`, `score`, and `choice` probabilities driving SM-2 scheduling + Socratic rescue probe |
| 6. Hands-Free Audio | **Bulbul v4 Flash (`bulbul:v4-flash`)** | `POST /text-to-speech` | Reads chapters, Socratic hints, 15s recaps, and Commute Deck flashcards aloud |

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Add your Sarvam subscription key in `.env.local`:
   ```env
   SARVAM_API_KEY=your_sarvam_api_subscription_key_here
   ```
   *(If `SARVAM_API_KEY` is blank, GranthAI automatically runs in Demo Fallback Mode so you can preview every UI flow without spending credits.)*
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000).
