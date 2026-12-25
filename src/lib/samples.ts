import type { Chapter } from "./types";

export const SAMPLE_CHAPTERS: Chapter[] = [
  {
    id: "sample-photosynthesis",
    title: "Photosynthesis: Light Reactions & Calvin Cycle",
    subject: "Biology · Class 11 NCERT",
    sourceType: "sample",
    sourceLanguage: "en-IN",
    originalText: `Photosynthesis is the process by which green plants, algae, and certain bacteria convert light energy into chemical energy stored in glucose. It takes place inside chloroplasts and consists of two tightly coupled stages: the light-dependent reactions and the Calvin cycle (light-independent reactions).

1. Light-Dependent Reactions (Thylakoid Membrane):
Chlorophyll pigments absorb photons of sunlight, exciting electrons to a higher energy state. Water molecules undergo photolysis (splitting by light), releasing oxygen gas (O2) as a byproduct and supplying replacement electrons. As excited electrons move down the electron transport chain, energy is used to pump protons and generate two energy carriers: ATP and NADPH.

2. The Calvin Cycle (Stroma):
Using the ATP and NADPH produced in the thylakoid, enzymes in the stroma—most notably RuBisCO—fix atmospheric carbon dioxide (CO2) into organic three-carbon molecules. Through reduction and regeneration phases, these molecules form glucose while recycling RuBP so the cycle can continue.

Key Takeaway: Light reactions capture solar energy into ATP and NADPH (releasing O2 from water); the Calvin cycle spends that ATP and NADPH to fix CO2 into sugar.`,
    concepts: [
      {
        id: "c1",
        title: "Photolysis & Oxygen Source",
        summary: "Sunlight splits water (photolysis) in thylakoid membranes, releasing O2 and electrons.",
        keyTerms: ["photolysis", "water", "oxygen", "thylakoid"],
      },
      {
        id: "c2",
        title: "ATP & NADPH Energy Carriers",
        summary: "Electron transport converts solar energy into chemical carriers ATP and NADPH.",
        keyTerms: ["ATP", "NADPH", "chlorophyll", "electron"],
      },
      {
        id: "c3",
        title: "Carbon Fixation via Calvin Cycle",
        summary: "RuBisCO fixes CO2 in the stroma using ATP and NADPH to synthesize glucose.",
        keyTerms: ["Calvin", "CO2", "RuBisCO", "glucose", "stroma"],
      },
    ],
    commonMisconception: "Thinking that oxygen released during photosynthesis comes from CO2 instead of water (H2O).",
    createdAt: 1735100000000,
  },
  {
    id: "sample-article-21",
    title: "Article 21: Right to Life & Personal Liberty",
    subject: "Indian Polity · Constitutional Law",
    sourceType: "sample",
    sourceLanguage: "en-IN",
    originalText: `Article 21 of the Constitution of India states: "No person shall be deprived of his life or personal liberty except according to procedure established by law." Though brief in wording, judicial interpretation has transformed it into the cornerstone of fundamental rights in India.

1. From Gopalan to Maneka Gandhi (1978):
In A.K. Gopalan (1950), the Supreme Court held that Article 21 only protected against arbitrary executive action, not arbitrary laws passed by Parliament. In Maneka Gandhi v. Union of India (1978), the Court overturned that narrow view, ruling that any "procedure established by law" must be fair, just, and reasonable—effectively importing American "due process of law" into Indian jurisprudence.

2. The Golden Triangle (Articles 14, 19, and 21):
The Court held that Articles 14 (Equality), 19 (Freedoms), and 21 (Life & Liberty) are not isolated silos. Any law restricting personal liberty under Article 21 must also satisfy the reasonableness tests of Articles 14 and 19.

3. Expansive Scope:
"Life" under Article 21 does not mean mere animal existence; it means living with human dignity—encompassing privacy (Puttaswamy judgment), clean environment, livelihood, and speedy trial.`,
    concepts: [
      {
        id: "c1",
        title: "Maneka Gandhi Turning Point",
        summary: "Procedure established by law must be fair, just, and reasonable (due process).",
        keyTerms: ["Maneka Gandhi", "fair", "just", "reasonable", "due process"],
      },
      {
        id: "c2",
        title: "The Golden Triangle",
        summary: "Articles 14, 19, and 21 are interconnected and any restriction must pass all three.",
        keyTerms: ["14", "19", "21", "Golden Triangle"],
      },
      {
        id: "c3",
        title: "Right to Dignity & Privacy",
        summary: "Life means human dignity, including privacy, clean environment, and livelihood.",
        keyTerms: ["dignity", "privacy", "Puttaswamy", "livelihood"],
      },
    ],
    commonMisconception: "Assuming Article 21 applies only to Indian citizens (it actually protects every person, including non-citizens).",
    createdAt: 1735100100000,
  },
  {
    id: "sample-handwritten-notes",
    title: "Scanned Notes: Spaced Repetition & Memory Curves",
    subject: "Cognitive Science · Handwritten Page (OCR)",
    sourceType: "document-ai",
    sourceLanguage: "en-IN",
    originalText: `## Lecture Note — Why Cramming Fails (Ebbinghaus Forgetting Curve)

- Hermann Ebbinghaus showed that human memory decays exponentially within the first 24–48 hours after passive reading unless retrieved actively.
- **Active Recall (Testing Effect):** Struggling to retrieve an idea from memory strengthens synaptic pathways far more than re-reading or highlighting.
- **Feynman Technique:** Explaining a concept aloud in plain, everyday language immediately exposes hidden gaps where you were hiding behind technical jargon.
- **Spaced Repetition (SM-2):** Reviewing right before you are about to forget resets the decay curve and pushes the concept into long-term memory with minimal total study time.`,
    concepts: [
      {
        id: "c1",
        title: "Ebbinghaus Decay Curve",
        summary: "Memory drops sharply within 24–48 hours after passive exposure without retrieval.",
        keyTerms: ["Ebbinghaus", "decay", "forgetting", "24", "48"],
      },
      {
        id: "c2",
        title: "Feynman Active Recall",
        summary: "Explaining concepts aloud in plain words exposes jargon-masked knowledge gaps.",
        keyTerms: ["Feynman", "active recall", "jargon", "explain"],
      },
      {
        id: "c3",
        title: "Spaced Repetition Timing",
        summary: "Reviewing just before forgetting flattens the decay curve efficiently.",
        keyTerms: ["spaced", "SM-2", "interval", "long-term"],
      },
    ],
    commonMisconception: "Believing re-reading and highlighting create long-term mastery because the text feels familiar (fluency illusion).",
    createdAt: 1735100200000,
  },
];
