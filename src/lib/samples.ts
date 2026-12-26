import type { Chapter } from "./types";

export const SAMPLE_CHAPTERS: Chapter[] = [
  {
    id: "sample-photosynthesis",
    title: "Photosynthesis: Light Reactions & Calvin Cycle",
    author: "NCERT Biology · Unit III",
    subject: "Biology · Class 11",
    genre: "Natural Science",
    coverTheme: "emerald",
    tldr: "Plants run a two-step solar factory: Stage 1 charges energy batteries (ATP + NADPH) by splitting water, and Stage 2 spends those batteries to build glucose from CO2.",
    sourceType: "sample",
    sourceLanguage: "en-IN",
    pages: [
      `Photosynthesis is the process by which green plants, algae, and certain bacteria convert light energy into chemical energy stored in glucose.

Inside every leaf cell, specialized organelles called chloroplasts house two tightly coupled stages: the light-dependent reactions along thylakoid membranes and the Calvin cycle inside the surrounding stroma.`,
      `1. Light-Dependent Reactions (Thylakoid Membrane):

Chlorophyll pigments absorb photons of sunlight, exciting electrons to a higher energy state. Water molecules undergo photolysis—splitting by light—which releases oxygen gas (O2) as a byproduct and supplies replacement electrons.`,
      `As excited electrons travel down the electron transport chain, their energy pumps protons across the thylakoid membrane to generate two high-energy carriers: ATP and NADPH.

Think of ATP and NADPH as freshly charged rechargeable batteries ready to power sugar synthesis.`,
      `2. The Calvin Cycle (Stroma):

Using ATP and NADPH from the thylakoid, enzymes in the stroma—most notably RuBisCO—capture atmospheric carbon dioxide (CO2) and fix it into three-carbon organic molecules. Through reduction and regeneration phases, glucose is formed while RuBP recycles to keep the cycle running.`,
    ],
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
        genre: "Natural Science",
        conceptTag: "Photolysis & Oxygen Source",
        explanation:
          "Biochemically, chlorophyll loses excited electrons when struck by photons and must replace them. Photosystem II strips electrons from H2O molecules—breaking the O–H bonds—so hydrogen protons build a gradient for ATP while oxygen atoms pair up and exit as O2 gas.",
        memoryHook: "Light cracks H2O → O2 escapes, electrons charge ATP & NADPH.",
      },
      {
        front: "What are the two energy-carrier molecules sent from Light Reactions to the Calvin Cycle?",
        back: "ATP and NADPH, which supply chemical energy and reducing power in the stroma.",
        genre: "Natural Science",
        conceptTag: "ATP & NADPH Energy Carriers",
        explanation:
          "Photons cannot directly weld CO2 molecules into sugar. Instead, the thylakoid electron transport chain stores solar energy as high-energy phosphate bonds (ATP) and high-energy electrons (NADPH), which diffuse into the stroma to drive carbon reduction.",
        memoryHook: "Thylakoid = Solar Charger (ATP + NADPH); Stroma = Sugar Factory.",
      },
      {
        front: "Which key enzyme captures atmospheric CO2 in the Calvin Cycle?",
        back: "RuBisCO, fixing CO2 into organic three-carbon intermediates that build glucose.",
        genre: "Natural Science",
        conceptTag: "Carbon Fixation via Calvin Cycle",
        explanation:
          "RuBisCO catalyzes the critical first chemical step of carbon fixation by attaching inorganic CO2 onto a 5-carbon RuBP molecule. The unstable 6-carbon compound immediately splits into stable 3-carbon intermediates that are reduced into glucose using ATP and NADPH.",
        memoryHook: "RuBisCO = CO2-catching chef in the stroma.",
      },
    ],
    keyTakeaways: [
      {
        id: "k1",
        point: "Oxygen released by plants comes from splitting water (H2O), not from CO2.",
        whyItMatters: "Photolysis in Photosystem II strips electrons from water to recharge chlorophyll, releasing O2 as a byproduct.",
        rememberCue: "Remember: H2O → O2 out; CO2 → Glucose in.",
      },
      {
        id: "k2",
        point: "Light reactions only charge the batteries (ATP & NADPH); the Calvin Cycle builds the sugar.",
        whyItMatters: "Without ATP and NADPH from the thylakoid, RuBisCO in the stroma cannot fix atmospheric CO2 into glucose.",
        rememberCue: "Remember: Thylakoid = Solar Charger, Stroma = Sugar Kitchen.",
      },
      {
        id: "k3",
        point: "RuBisCO is the gateway enzyme linking inorganic air (CO2) to living organic sugar.",
        whyItMatters: "Carbon fixation turns CO2 gas into 3-carbon intermediates while recycling RuBP so the cycle runs continuously.",
        rememberCue: "Remember: RuBisCO catches CO2.",
      },
    ],
    createdAt: 1735100000000,
  },
  {
    id: "sample-article-21",
    title: "Article 21: Right to Life & Personal Liberty",
    author: "Indian Constitutional Law",
    subject: "Indian Polity",
    genre: "Law & Governance",
    coverTheme: "indigo",
    tldr: "Article 21 evolved from a narrow check on police action into India's Golden Triangle safeguard ensuring any law restricting life or dignity is fair, just, and reasonable.",
    sourceType: "sample",
    sourceLanguage: "en-IN",
    pages: [
      `Article 21 of the Constitution of India states: "No person shall be deprived of his life or personal liberty except according to procedure established by law."

Though just 21 words long, judicial interpretation over seven decades has turned it into the beating heart of fundamental rights in India—protecting every person, citizen or non-citizen.`,
      `1. From Gopalan (1950) to Maneka Gandhi (1978):

In A.K. Gopalan (1950), the Supreme Court held that Article 21 only shielded citizens from arbitrary executive action, not arbitrary statutes passed by Parliament. In Maneka Gandhi v. Union of India (1978), the Court overturned that narrow reading.`,
      `Maneka Gandhi ruled that any "procedure established by law" must itself be fair, just, and reasonable—not fanciful, oppressive, or arbitrary—effectively importing substantive due process into Indian jurisprudence.

2. The Golden Triangle:
The Court connected Articles 14 (Equality), 19 (Freedoms), and 21 (Life & Liberty). Any law restricting liberty must satisfy all three.`,
      `3. Living With Human Dignity:

"Life" under Article 21 does not mean mere animal existence. Through landmark rulings—including K.S. Puttaswamy on Privacy—the Supreme Court expanded Article 21 to protect human dignity, clean environment, livelihood, shelter, and speedy trial.`,
    ],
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
        genre: "Law & Governance",
        conceptTag: "Maneka Gandhi Turning Point",
        explanation:
          "Under the 1950 Gopalan precedent, Parliament could pass an oppressive law and the courts would uphold it as long as the technical procedure was followed. In Maneka Gandhi (1978), after her passport was impounded without reasons, the Supreme Court held that the law itself must pass natural-justice fairness—shielding citizens from both executive and legislative arbitrariness.",
        memoryHook: "Gopalan = any law works; Maneka = law itself must be fair & just.",
      },
      {
        front: "Which three Articles form the 'Golden Triangle' of the Indian Constitution?",
        back: "Article 14 (Equality), Article 19 (Fundamental Freedoms), and Article 21 (Life & Personal Liberty).",
        genre: "Law & Governance",
        conceptTag: "The Golden Triangle",
        explanation:
          "Earlier courts treated each Fundamental Right in Part III as an isolated water-tight compartment. The Golden Triangle doctrine unified Articles 14, 19, and 21 so that a law depriving someone of liberty cannot survive unless it is also non-arbitrary (Art. 14) and reasonable (Art. 19).",
        memoryHook: "14 + 19 + 21 = Golden Triangle.",
      },
      {
        front: "Does Article 21 apply only to Indian citizens?",
        back: "No—Article 21 uses the word 'person', so it protects both citizens and non-citizens on Indian soil.",
        genre: "Law & Governance",
        conceptTag: "Right to Dignity & Privacy",
        explanation:
          "The Constitution carefully distinguishes between rights reserved for 'citizens' (like Article 19 freedoms) and universal human rights guaranteed to 'any person' (like Article 14 and Article 21). Because life and human dignity are inherent, even foreign nationals and detainees are protected.",
        memoryHook: "'No person' = citizens + foreigners alike.",
      },
    ],
    keyTakeaways: [
      {
        id: "k1",
        point: "Maneka Gandhi (1978) upgraded Article 21 from technical legality to 'fair, just, and reasonable' due process.",
        whyItMatters: "A law passed by Parliament is no longer enough—the procedure itself must pass natural-justice fairness.",
        rememberCue: "Remember: Gopalan (1950) = narrow; Maneka (1978) = fair & reasonable.",
      },
      {
        id: "k2",
        point: "Articles 14, 19, and 21 act as an interconnected 'Golden Triangle'.",
        whyItMatters: "Any state restriction on liberty must simultaneously satisfy Equality (14) and Freedoms (19).",
        rememberCue: "Remember: 14 + 19 + 21 stand together.",
      },
      {
        id: "k3",
        point: "Article 21 protects human dignity for every 'person', including non-citizens.",
        whyItMatters: "Life means privacy (Puttaswamy), livelihood, clean air, and speedy trial—not mere survival.",
        rememberCue: "Remember: 'No person' = universal dignity.",
      },
    ],
    createdAt: 1735100100000,
  },
  {
    id: "sample-handwritten-notes",
    title: "How Memory Works: Ebbinghaus & Feynman",
    author: "Handwritten Lecture Notes (OCR)",
    subject: "Cognitive Science",
    genre: "Cognitive Science",
    coverTheme: "saffron",
    tldr: "Passive re-reading creates an illusion of fluency while memory plunges within 48 hours; speaking ideas in plain words right before forgetting locks them in permanently.",
    sourceType: "document-ai",
    sourceLanguage: "en-IN",
    pages: [
      `Why Cramming Fails (The Ebbinghaus Forgetting Curve)

Hermann Ebbinghaus demonstrated that human memory decays exponentially within the first 24–48 hours after passive exposure unless we actively retrieve the information.`,
      `Active Recall & The Testing Effect

Struggling to pull an answer out of memory strengthens neural pathways far more than re-reading or highlighting a page. Recognition feels easy, which tricks the brain into a "fluency illusion."`,
      `The Feynman Technique

Explaining a concept out loud in plain, everyday words—as if teaching a friend—immediately exposes hidden gaps where you were hiding behind technical jargon.`,
      `Spaced Repetition (SM-2)

Reviewing right before you are about to forget resets the decay curve and stretches recall intervals from 1 day to 3 days, 7 days, and beyond with minimal study hours.`,
    ],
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
        genre: "Cognitive Science",
        conceptTag: "Ebbinghaus Decay Curve",
        explanation:
          "Cognitive psychology separates recognition (spotting familiar text on a page) from retrieval (reconstructing an idea from blank memory). Highlighting only trains easy recognition, so your brain overestimates mastery until exam day when the textbook is gone.",
        memoryHook: "Recognition ≠ Retrieval.",
      },
      {
        front: "What is the core rule of the Feynman Technique?",
        back: "Explain the idea in simple, jargon-free language; wherever you stumble reveals the exact gap to re-study.",
        genre: "Cognitive Science",
        conceptTag: "Feynman Active Recall",
        explanation:
          "Named after physicist Richard Feynman, translating complex principles into everyday speech strips away borrowed terminology. If you cannot explain why a mechanism works in plain language, you have memorized labels rather than mental models.",
        memoryHook: "Jargon hides gaps; simple speech exposes them.",
      },
    ],
    keyTakeaways: [
      {
        id: "k1",
        point: "Most passive reading is forgotten within 24–48 hours (Ebbinghaus Curve).",
        whyItMatters: "Re-reading and highlighting create a 'fluency illusion' where familiar words feel learned without real retention.",
        rememberCue: "Remember: Recognition on a page ≠ Retrieval from memory.",
      },
      {
        id: "k2",
        point: "Explaining aloud in plain language exposes hidden gaps immediately (Feynman Technique).",
        whyItMatters: "Removing technical jargon forces you to test whether you truly grasp the underlying cause and effect.",
        rememberCue: "Remember: If you can't say it simply, re-read that exact gap.",
      },
      {
        id: "k3",
        point: "Reviewing right before forgetting flattens memory decay with minimal effort (SM-2).",
        whyItMatters: "Spaced retrieval stretches retention from 1 day to 3 days to weeks without endless cramming.",
        rememberCue: "Remember: Space reviews just before forgetting.",
      },
    ],
    createdAt: 1735100200000,
  },
  {
    id: "sample-macro-rbi",
    title: "Monetary Policy: How RBI Controls Inflation",
    author: "Indian Economy · Macroeconomics",
    subject: "Economics",
    genre: "Economics & Policy",
    coverTheme: "plum",
    tldr: "The Reserve Bank of India adjusts the Repo Rate and Cash Reserve Ratio to cool down excess money flow when inflation spikes or boost growth during slowdowns.",
    sourceType: "sample",
    sourceLanguage: "en-IN",
    pages: [
      `When prices rise across food, fuel, and everyday goods, purchasing power erodes. The Reserve Bank of India (RBI) acts as the country's monetary guardian, aiming to keep Consumer Price Index (CPI) inflation centered around 4% (±2%).`,
      `1. The Repo Rate (Policy Lever):

The Repo Rate is the interest rate at which commercial banks borrow overnight money from the RBI against government securities. When inflation runs too hot, the Monetary Policy Committee raises the Repo Rate.`,
      `Higher Repo Rates make borrowing costlier for banks, which then raise home, auto, and business loan rates. Consumers and companies slow down spending, cooling demand and pulling inflation back down.`,
      `2. Cash Reserve Ratio (CRR):

CRR is the fraction of total deposits commercial banks must park in cash with the RBI—earning zero interest. Raising CRR immediately drains lendable cash from the banking system.`,
    ],
    originalText: `When prices rise across food, fuel, and everyday goods, purchasing power erodes. The Reserve Bank of India (RBI) acts as the country's monetary guardian, aiming to keep CPI inflation centered around 4% (±2%).

1. The Repo Rate (Policy Lever):
The Repo Rate is the interest rate at which commercial banks borrow overnight money from the RBI against government securities. When inflation runs too hot, the Monetary Policy Committee raises the Repo Rate. Higher Repo Rates make borrowing costlier for banks, which then raise home, auto, and business loan rates—cooling excess demand.

2. Cash Reserve Ratio (CRR):
CRR is the fraction of total deposits commercial banks must keep in cash with the RBI. Raising CRR immediately drains lendable liquidity from the banking system.`,
    concepts: [
      {
        id: "c1",
        title: "RBI Inflation Target (4% ± 2%)",
        summary: "RBI targets CPI inflation at 4% within a tolerance band of 2% to 6%.",
        analogy: "Think of 4% as the thermostat setting on India's economic AC—too high overheats prices, too low freezes growth.",
        keyTerms: ["RBI", "CPI", "inflation", "4%"],
      },
      {
        id: "c2",
        title: "Repo Rate Transmission",
        summary: "Raising Repo Rate increases bank borrowing costs, making loans pricier and cooling demand.",
        analogy: "Repo Rate is the wholesale price of money; when RBI hikes wholesale cost, retail EMIs rise too.",
        keyTerms: ["Repo", "interest", "borrow", "loans"],
      },
      {
        id: "c3",
        title: "Cash Reserve Ratio (CRR)",
        summary: "The mandatory cash percentage banks lock with RBI, directly controlling liquidity.",
        analogy: "CRR is like keeping emergency cash locked in a vault—higher CRR means less cash left to lend out.",
        keyTerms: ["CRR", "deposits", "cash", "liquidity"],
      },
    ],
    commonMisconception: "Confusing Repo Rate (RBI lending to banks) with Reverse Repo / SDF (banks parking surplus funds with RBI).",
    starterFlashcards: [
      {
        front: "What happens to EMI loan rates and inflation when RBI raises the Repo Rate?",
        back: "Banks pay more to borrow from RBI, so they raise loan EMIs, slowing borrowing and cooling inflation.",
        genre: "Economics & Policy",
        conceptTag: "Repo Rate Transmission",
        explanation:
          "Monetary transmission links central-bank policy to household wallets: because commercial banks rely on overnight RBI repo liquidity to balance their books, a Repo hike squeezes bank funding costs. Banks pass that cost onto borrowers via higher MCLR/EBLR loan rates, dampening aggregate demand.",
        memoryHook: "Higher Repo → Pricier EMIs → Less Spending → Lower Inflation.",
      },
      {
        front: "What is Cash Reserve Ratio (CRR)?",
        back: "The mandatory percentage of customer deposits banks must hold as cash with the RBI.",
        genre: "Economics & Policy",
        conceptTag: "Cash Reserve Ratio (CRR)",
        explanation:
          "Unlike the Repo Rate (which works by changing the *price* of credit), CRR changes the *quantity* of credit available. Every rupee locked in a non-interest-bearing RBI reserve cannot be multiplied through commercial lending, tightening money supply immediately.",
        memoryHook: "CRR = Cash Locked at RBI (drains liquidity when raised).",
      },
    ],
    keyTakeaways: [
      {
        id: "k1",
        point: "RBI steers CPI inflation toward 4% (±2%) using Repo Rate and CRR.",
        whyItMatters: "Unchecked inflation erodes household purchasing power, while excessive tightening can slow economic growth.",
        rememberCue: "Remember: 4% (±2%) is the inflation thermostat.",
      },
      {
        id: "k2",
        point: "Raising the Repo Rate makes bank borrowing and retail EMIs costlier, cooling demand.",
        whyItMatters: "Higher interest rates discourage excess borrowing and spending until price pressure eases.",
        rememberCue: "Remember: Repo ↑ → EMIs ↑ → Inflation ↓.",
      },
      {
        id: "k3",
        point: "Cash Reserve Ratio (CRR) directly locks cash at the RBI to shrink bank lending capacity.",
        whyItMatters: "Unlike Repo Rate (price of money), CRR immediately reduces the quantity of lendable liquidity.",
        rememberCue: "Remember: CRR = cash locked at RBI.",
      },
    ],
    createdAt: 1735100300000,
  },
];
