import type { Chapter } from "./types";

export const SAMPLE_CHAPTERS: Chapter[] = [
  {
    id: "sample-photosynthesis",
    title: "Photosynthesis: Light Reactions & Calvin Cycle",
    subject: "Biology · Class 11 NCERT",
    tldr: "Plants run a two-step solar factory: Stage 1 charges energy batteries (ATP + NADPH) by splitting water, and Stage 2 spends those batteries to build glucose from CO2.",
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
        analogy: "Think of water as the spare-parts supplier: sunlight cracks H2O open to grab electrons, and O2 floats out as exhaust.",
        keyTerms: ["photolysis", "water", "oxygen", "thylakoid"],
      },
      {
        id: "c2",
        title: "ATP & NADPH Energy Carriers",
        summary: "Electron transport converts solar energy into chemical carriers ATP and NADPH.",
        analogy: "ATP and NADPH are rechargeable power banks charged by solar panels (chlorophyll) in the thylakoid.",
        keyTerms: ["ATP", "NADPH", "chlorophyll", "electron"],
      },
      {
        id: "c3",
        title: "Carbon Fixation via Calvin Cycle",
        summary: "RuBisCO fixes CO2 in the stroma using ATP and NADPH to synthesize glucose.",
        analogy: "The stroma is the assembly kitchen where chef RuBisCO uses those charged power banks to bake CO2 into sugar.",
        keyTerms: ["Calvin", "CO2", "RuBisCO", "glucose", "stroma"],
      },
    ],
    commonMisconception: "Thinking that oxygen released during photosynthesis comes from CO2 instead of water (H2O).",
    starterFlashcards: [
      {
        front: "Where does the oxygen (O2) released during photosynthesis actually come from?",
        back: "From water (H2O) split by light (photolysis) inside the thylakoid membrane—not from CO2.",
        memoryHook: "Light cracks H2O → O2 escapes, electrons charge ATP & NADPH.",
      },
      {
        front: "What are the two energy-carrier molecules sent from Light Reactions to the Calvin Cycle?",
        back: "ATP and NADPH, which supply chemical energy and reducing power in the stroma.",
        memoryHook: "Thylakoid = Solar Charger (ATP + NADPH); Stroma = Sugar Factory.",
      },
      {
        front: "Which key enzyme captures atmospheric CO2 in the Calvin Cycle?",
        back: "RuBisCO, fixing CO2 into organic three-carbon intermediates that build glucose.",
        memoryHook: "RuBisCO = CO2-catching chef in the stroma.",
      },
    ],
    quiz: [
      {
        id: "q1",
        question: "Which molecule is split during photolysis to release O2 gas?",
        options: ["Carbon dioxide (CO2)", "Water (H2O)", "Glucose (C6H12O6)", "RuBP"],
        correctIndex: 1,
        explanation: "Photolysis splits water (H2O) in the thylakoid membrane, releasing O2 as a byproduct.",
      },
      {
        id: "q2",
        question: "Where inside the chloroplast does the Calvin Cycle take place?",
        options: ["Thylakoid lumen", "Outer membrane", "Stroma", "Mitochondrial matrix"],
        correctIndex: 2,
        explanation: "Light reactions occur on thylakoid membranes; the Calvin Cycle runs in the surrounding stroma.",
      },
      {
        id: "q3",
        question: "What happens to the Calvin Cycle if light-dependent ATP & NADPH stop arriving?",
        options: [
          "It speeds up to compensate",
          "It stalls because CO2 fixation needs ATP and NADPH",
          "It switches to releasing O2 directly",
          "RuBisCO converts into chlorophyll",
        ],
        correctIndex: 1,
        explanation: "Even though it doesn't use photons directly, the Calvin Cycle depends on ATP and NADPH from light reactions.",
      },
    ],
    createdAt: 1735100000000,
  },
  {
    id: "sample-article-21",
    title: "Article 21: Right to Life & Personal Liberty",
    subject: "Indian Polity · Constitutional Law",
    tldr: "Article 21 evolved from a narrow check on police action into India's Golden Triangle safeguard ensuring any law restricting life or dignity is fair, just, and reasonable.",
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
        analogy: "Before 1978, any valid-looking rule passed by Parliament counted; Maneka Gandhi added a fairness quality-check.",
        keyTerms: ["Maneka Gandhi", "fair", "just", "reasonable", "due process"],
      },
      {
        id: "c2",
        title: "The Golden Triangle",
        summary: "Articles 14, 19, and 21 are interconnected and any restriction must pass all three.",
        analogy: "Think of 14, 19, and 21 as a three-legged stool—any law restricting liberty has to balance on all three legs.",
        keyTerms: ["14", "19", "21", "Golden Triangle"],
      },
      {
        id: "c3",
        title: "Right to Dignity & Privacy",
        summary: "Life means human dignity, including privacy, clean environment, and livelihood.",
        analogy: "Article 21 isn't just 'staying alive'—it protects breathing clean air, privacy, and living with dignity.",
        keyTerms: ["dignity", "privacy", "Puttaswamy", "livelihood"],
      },
    ],
    commonMisconception: "Assuming Article 21 applies only to Indian citizens (it actually protects every person, including non-citizens).",
    starterFlashcards: [
      {
        front: "How did Maneka Gandhi (1978) change Article 21 compared to A.K. Gopalan (1950)?",
        back: "It ruled that 'procedure established by law' must be fair, just, and reasonable—introducing substantive due process.",
        memoryHook: "Gopalan = any law works; Maneka = law itself must be fair & just.",
      },
      {
        front: "Which three Articles form the 'Golden Triangle' of the Indian Constitution?",
        back: "Article 14 (Equality), Article 19 (Fundamental Freedoms), and Article 21 (Life & Personal Liberty).",
        memoryHook: "14 + 19 + 21 = Golden Triangle.",
      },
      {
        front: "Does Article 21 apply only to Indian citizens?",
        back: "No—Article 21 uses the word 'person', so it protects both citizens and non-citizens on Indian soil.",
        memoryHook: "'No person' = citizens + foreigners alike.",
      },
    ],
    quiz: [
      {
        id: "q1",
        question: "Which landmark judgment established that procedure under Article 21 must be 'fair, just, and reasonable'?",
        options: [
          "A.K. Gopalan (1950)",
          "Maneka Gandhi v. Union of India (1978)",
          "Kesavananda Bharati (1973)",
          "Minerva Mills (1980)",
        ],
        correctIndex: 1,
        explanation: "Maneka Gandhi (1978) overruled Gopalan's narrow reading and imported due-process fairness.",
      },
      {
        id: "q2",
        question: "Which Articles make up the Golden Triangle?",
        options: ["12, 13, 14", "14, 19, 21", "19, 25, 32", "21, 32, 44"],
        correctIndex: 1,
        explanation: "Articles 14 (Equality), 19 (Freedoms), and 21 (Life & Liberty) must be read together.",
      },
    ],
    createdAt: 1735100100000,
  },
  {
    id: "sample-handwritten-notes",
    title: "Scanned Notes: Spaced Repetition & Memory Curves",
    subject: "Cognitive Science · Handwritten Page (OCR)",
    tldr: "Passive re-reading creates an illusion of fluency while memory plunges within 48 hours; speaking ideas in plain words right before forgetting locks them in permanently.",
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
        analogy: "Unreviewed facts fade like footprints on wet sand—most vanish within 48 hours.",
        keyTerms: ["Ebbinghaus", "decay", "forgetting", "24", "48"],
      },
      {
        id: "c2",
        title: "Feynman Active Recall",
        summary: "Explaining concepts aloud in plain words exposes jargon-masked knowledge gaps.",
        analogy: "If you can't explain it to a friend over chai without fancy buzzwords, you haven't learned it yet.",
        keyTerms: ["Feynman", "active recall", "jargon", "explain"],
      },
      {
        id: "c3",
        title: "Spaced Repetition Timing",
        summary: "Reviewing just before forgetting flattens the decay curve efficiently.",
        analogy: "Watering a plant right when the soil dries—not flooding it 10 times in one hour.",
        keyTerms: ["spaced", "SM-2", "interval", "long-term"],
      },
    ],
    commonMisconception: "Believing re-reading and highlighting create long-term mastery because the text feels familiar (fluency illusion).",
    starterFlashcards: [
      {
        front: "Why does highlighting a textbook fool students into feeling confident?",
        back: "Fluency illusion—recognizing familiar words feels like knowing them, even though you cannot retrieve them unaided.",
        memoryHook: "Recognition ≠ Retrieval.",
      },
      {
        front: "What is the core rule of the Feynman Technique?",
        back: "Explain the idea in simple, jargon-free language; wherever you stumble reveals the exact gap to re-study.",
        memoryHook: "Jargon hides gaps; simple speech exposes them.",
      },
    ],
    quiz: [
      {
        id: "q1",
        question: "According to Ebbinghaus, when is memory decay steepest after passive reading?",
        options: [
          "After 6 months",
          "Within the first 24–48 hours",
          "Only during sleep",
          "After 30 days",
        ],
        correctIndex: 1,
        explanation: "Retention drops sharply in the first 24–48 hours unless reinforced by active retrieval.",
      },
    ],
    createdAt: 1735100200000,
  },
];
