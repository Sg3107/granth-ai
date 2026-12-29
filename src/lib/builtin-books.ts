import type { Chapter, Flashcard } from "./types";

export const BUILTIN_BOOKS: Chapter[] = [
  {
    id: "builtin-ashtavakra-gita",
    title: "Ashtavakra Gita",
    author: "Sage Ashtavakra · Tr. John Henry Richards",
    subject: "Advaita Philosophy",
    genre: "Philosophy & Ethics",
    coverTheme: "plum",
    sourceType: "document-ai",
    sourceLanguage: "en-IN",
    hasPdf: true,
    pdfUrl: "/books/ashtavakra-gita.pdf",
    pagesJsonUrl: "/books/ashtavakra-gita.json",
    pdfFileName: "Ashtavakra-Gita-Print.pdf",
    pageCountHint: 60,
    lastReadSpread: 0,
    tldr: "A direct Advaita Vedanta dialogue between King Janaka and Sage Ashtavakra teaching that your true nature is pure, detached witnessing consciousness—already free from bondage.",
    originalText: `[Page 5]
Janaka said: How is one to acquire knowledge? How is one to attain liberation? And how is one to reach dispassion? Tell me this, sir.

Ashtavakra said: If you are seeking liberation, my son, avoid the objects of the senses like poison and cultivate tolerance, sincerity, compassion, contentment, and truthfulness as the antidote.

You do not consist of any of the elements — earth, water, fire, air, or even ether. To be liberated, know yourself as consisting of consciousness, the witness of these.

If only you will remain resting in consciousness, seeing yourself as distinct from the body, then even now you will become happy, peaceful and free from bonds.

[Page 6]
You do not belong to the brahmin or any other caste, you are not at any stage, nor are you anything that the eye can see. You are unattached and formless, the witness of everything — so be happy.

Righteousness and unrighteousness, pleasure and pain are purely of the mind and are no concern of yours. You are neither the doer nor the reaper of the consequences, so you are always free.

You are the one witness of everything and are always completely free. The cause of your bondage is that you see the witness as something other than this.`,
    concepts: [
      {
        id: "ag-c1",
        title: "Consciousness as the Witness (Sakshi)",
        summary:
          "You are neither the five physical elements nor the changing body and mind; liberation begins the moment you recognize yourself as the silent witness aware of them.",
        analogy:
          "Just as empty space inside and outside a clay jar remains untouched when the jar moves or breaks, witnessing awareness stays untouched by bodily states.",
        keyTerms: ["consciousness", "witness", "elements", "body", "free"],
      },
      {
        id: "ag-c2",
        title: "Detachment Beyond Doership",
        summary:
          "Pleasure, pain, virtue, and restlessness belong to the shifting mind, not to your essential self; identifying as 'the doer' is what manufactures the feeling of bondage.",
        analogy:
          "Like a rope mistaken in dim light for a frightening snake, worldly bondage vanishes as soon as clear self-knowledge dawns.",
        keyTerms: ["doer", "mind", "bondage", "unattached", "illusion"],
      },
      {
        id: "ag-c3",
        title: "Five Antidotes for Clarity",
        summary:
          "To quiet sensory distraction so witness-awareness is unmistakably seen, Ashtavakra prescribes five stabilizing qualities: tolerance, sincerity, compassion, contentment, and truthfulness.",
        analogy:
          "Muddy water cannot reflect the moon cleanly; cultivating inner contentment stills the ripples so awareness sees itself immediately.",
        keyTerms: ["tolerance", "sincerity", "compassion", "contentment", "truthfulness"],
      },
    ],
    commonMisconception:
      "Thinking liberation is a distant reward earned through exhausting rituals rather than recognizing the witnessing awareness that is already present right now.",
    starterFlashcards: [
      {
        front: "According to Ashtavakra (1.2–1.3), what immediately separates bondage from freedom?",
        back: "Recognizing yourself as pure witnessing consciousness distinct from the body and five elements rather than identifying with physical form.",
        conceptTag: "Consciousness as the Witness (Sakshi)",
        genre: "Philosophy & Ethics",
        explanation:
          "In Advaita philosophy, bondage is not a physical cage—it is mistaken identity. As long as awareness thinks 'I am the body,' it inherits fear and limitation; resting as the witness ends the confusion immediately.",
        memoryHook: "Space isn't broken when the clay jar cracks.",
      },
      {
        front: "Why does Ashtavakra say pleasure, pain, and virtue are 'no concern of yours'?",
        back: "Because they arise and pass inside the mind, whereas your true nature is neither the doer nor the reaper of mental outcomes.",
        conceptTag: "Detachment Beyond Doership",
        genre: "Philosophy & Ethics",
        explanation:
          "Instead of suppressing emotions, Ashtavakra shifts the vantage point: emotions belong to the weather of the mind, while you are the sky watching them pass.",
        memoryHook: "Mind is the weather; you are the sky.",
      },
      {
        front: "What five 'antidotes' does Ashtavakra give King Janaka against sensory craving?",
        back: "Tolerance (forgiveness), sincerity, compassion, contentment, and truthfulness.",
        conceptTag: "Five Antidotes for Clarity",
        genre: "Philosophy & Ethics",
        explanation:
          "Ethical stillness clears the lens of attention. Without contentment and sincerity, the mind chases outer objects instead of noticing its own luminous nature.",
        memoryHook: "5 Anchors: Tolerance, Sincerity, Compassion, Contentment, Truth.",
      },
    ],
    keyTakeaways: [
      {
        id: "ag-k1",
        point: "You are the silent witness of your thoughts and senses, not a biological machine trapped inside them.",
        whyItMatters:
          "Knowing yourself as observer creates instant emotional spaciousness even during stress, loss, or praise.",
        rememberCue: "Witness the wave; remember you are the water.",
        sourcePages: "p. 5–6",
      },
      {
        id: "ag-k2",
        point: "Freedom is immediate recognition, not a postponed future achievement.",
        whyItMatters:
          "Whenever you stop forcing the mind to be still out of struggle and simply notice awareness itself, stillness is already here.",
        rememberCue: "Stop seeking freedom from tomorrow—notice who is aware right now.",
        sourcePages: "p. 6–7",
      },
      {
        id: "ag-k3",
        point: "Dualities like 'my fault / my triumph' stem from mistaking yourself for the anxious doer.",
        whyItMatters:
          "Acting with sincerity while dropping obsessive ego-ownership leads to calmer, wiser decisions.",
        rememberCue: "Rope mistaken for snake: clarity dissolves imaginary fear.",
        sourcePages: "p. 9–11",
      },
    ],
    createdAt: 1735490000000,
  },
  {
    id: "builtin-aima-4th-ed",
    title: "Artificial Intelligence: A Modern Approach (4th Ed.)",
    author: "Stuart Russell & Peter Norvig",
    subject: "Computer Science & AI",
    genre: "Computer Science & AI",
    coverTheme: "indigo",
    sourceType: "document-ai",
    sourceLanguage: "en-IN",
    hasPdf: true,
    pdfUrl: "/books/aima-4th-edition.pdf",
    pagesJsonUrl: "/books/aima-4th-edition.json",
    pdfFileName: "Artificial_Intelligence_A_Modern_Approach_4th_Edition_Peter_Norvig.pdf",
    pageCountHint: 1127,
    lastReadSpread: 0,
    tldr: "Introduces modern Artificial Intelligence through four foundational paradigms—thinking humanly, acting humanly, thinking rationally, and acting rationally via intelligent agents.",
    originalText: `[Page 14]
CHAPTER 1: INTRODUCTION
In which we try to explain why we consider artificial intelligence to be a subject most worthy of study, and in which we try to decide what exactly it is, this being a good thing to decide before embarking.

We call ourselves Homo sapiens—man the wise—because our intelligence is so important to us. For thousands of years, we have tried to understand how we think and act—that is, how our brain, a mere handful of matter, can perceive, understand, predict, and manipulate a world far larger and more complicated than itself.

[Page 15]
The methods used are necessarily different: the pursuit of human-like intelligence must be in part an empirical science related to psychology, involving observations and hypotheses about actual human behavior and thought processes; a rationalist approach, on the other hand, involves a combination of mathematics and engineering, and connects to statistics, control theory, and economics.

1.1.1 Acting humanly: The Turing test approach
The Turing test, proposed by Alan Turing (1950), was designed as a thought experiment that would sidestep the philosophical vagueness of the question "Can a machine think?"`,
    concepts: [
      {
        id: "aima-c1",
        title: "Human-Centered vs. Rationalist AI",
        summary:
          "AI research splits along two axes: thought vs. behavior, and mimicking human fidelity vs. achieving ideal mathematical rationality across uncertain environments.",
        analogy:
          "Modern airplanes do not imitate flapping bird wings; instead they apply aerodynamic principles rationally to fly reliably—just as rational agents optimize expected outcomes.",
        keyTerms: ["rational", "human", "psychology", "mathematics", "engineering"],
      },
      {
        id: "aima-c2",
        title: "The Turing Test (Acting Humanly)",
        summary:
          "Alan Turing proposed judging machine intelligence operationally via indistinguishable natural-language conversation rather than arguing abstractly over machine consciousness.",
        analogy:
          "Like a blind taste test, intelligence is evaluated strictly by conversational behavior rather than opening the black box to inspect silicon vs. neurons.",
        keyTerms: ["turing", "acting humanly", "behavior", "conversation", "operational"],
      },
      {
        id: "aima-c3",
        title: "Intelligent Agents Framework",
        summary:
          "Russell and Norvig unify AI around rational agents that perceive their environment via sensors, maintain internal beliefs/goals, and choose actions maximizing expected utility.",
        analogy:
          "A chess engine or autonomous thermostat senses state, weighs consequences, and chooses the best move within finite time and compute limits.",
        keyTerms: ["agent", "perceive", "actions", "utility", "environment"],
      },
    ],
    commonMisconception:
      "Assuming AI only means copying human brain quirks rather than designing rational agents that maximize expected performance under uncertainty.",
    starterFlashcards: [
      {
        front: "How do the 'human approach' and 'rationalist approach' in AI differ fundamentally?",
        back: "The human approach is an empirical science tied to psychology and cognitive behavior; the rationalist approach blends mathematics, engineering, statistics, and decision theory to achieve optimal action.",
        conceptTag: "Human-Centered vs. Rationalist AI",
        genre: "Computer Science & AI",
        explanation:
          "Just as aerodynamics replaced bird-flapping imitation in aviation, modern AI builds on probability, optimization, and utility rather than strictly copying human cognitive biases.",
        memoryHook: "Human = empirical psychology; Rational = math + utility engineering.",
      },
      {
        front: "Why did Alan Turing propose the Turing Test in 1950?",
        back: "To replace vague philosophical debates over 'Can machines think?' with a concrete operational behavioral test in natural language.",
        conceptTag: "The Turing Test (Acting Humanly)",
        genre: "Computer Science & AI",
        explanation:
          "Passing a full Turing Test requires combining NLP, knowledge representation, automated reasoning, and machine learning—plus computer vision and robotics for the Total Turing Test.",
        memoryHook: "Operational conversation beats endless consciousness debates.",
      },
      {
        front: "Why does the 4th edition center AI around 'acting rationally' (rational agents)?",
        back: "Rational action unifies logic, probability, planning, and learning into a single goal: choosing actions expected to achieve the best outcome given perceptions.",
        conceptTag: "Intelligent Agents Framework",
        genre: "Computer Science & AI",
        explanation:
          "Correct logical inference is just one tool a rational agent uses; sometimes acting quickly under uncertainty beats waiting for mathematical certainty.",
        memoryHook: "Sense -> Reason/Learn -> Act to maximize expected utility.",
      },
    ],
    keyTakeaways: [
      {
        id: "aima-k1",
        point: "AI spans four distinct definitions: thinking/acting humanly vs. thinking/acting rationally.",
        whyItMatters:
          "Knowing whether a system aims for human realism or optimal decision-making clarifies why modern ML prioritizes objective functions and utility.",
        rememberCue: "2x2 Matrix: (Thought | Action) × (Human | Rational).",
        sourcePages: "p. 14–15",
      },
      {
        id: "aima-k2",
        point: "Rationality is about achieving the best expected outcome given available information, not omniscience.",
        whyItMatters:
          "Real-world agents operate with bounded computation and imperfect sensors, making probabilistic reasoning essential.",
        rememberCue: "Bounded rationality ≠ perfection; it maximizes expected utility.",
        sourcePages: "p. 15–16",
      },
      {
        id: "aima-k3",
        point: "Jump straight to any chapter across all 1,127 pages using the page-range selector above.",
        whyItMatters:
          "You can analyze Search (Ch. 3), Probability (Ch. 12), or Deep Learning (Ch. 21) on demand for under ₹0.02 per batch.",
        rememberCue: "Use 'p.From–To' to generate AI flashcards for any chapter.",
        sourcePages: "p. 8–14",
      },
    ],
    createdAt: 1735490001000,
  },
];

export const BUILTIN_STARTER_CARDS: Flashcard[] = BUILTIN_BOOKS.flatMap((book) =>
  (book.starterFlashcards ?? []).map((draft, idx) => ({
    id: `fc-${book.id}-starter-${idx}`,
    chapterId: book.id,
    chapterTitle: book.title,
    language: "en-IN",
    front: draft.front,
    back: draft.back,
    explanation: draft.explanation,
    conceptTag: draft.conceptTag,
    genre: draft.genre || book.genre,
    memoryHook: draft.memoryHook,
    easeFactor: 2.5,
    intervalDays: 1,
    repetitions: 0,
    nextReviewAt: 1735490000000 + idx,
    lastMasteryProb: 0.72,
  }))
);
