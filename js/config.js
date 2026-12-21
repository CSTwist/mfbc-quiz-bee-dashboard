export const EVENT_CONFIG = {
  title: "MFBC Forda Win!",
  fullTitle: "77th VFFBC-AFC Keswick Conference — Ultimate Bible Quiz Bee",
  theme: "LIMITLESS (Colossians 1:17–18)",
  dates: "December 26–29, 2026",
  location: "Cabatuan, Iloilo",
  translation: "KJV",
  contactName: "Angel Grace Jimenez",
  contactPhone: "09345522688 (DITO)"
};

// Public Supabase Data API config (RLS + column-level GRANT restrict anon to SELECT & toggling done on the 28 seeded tasks only)
export const SUPABASE_CONFIG = {
  url: "https://fahvuwhohcroqhrttonb.supabase.co",
  publishableKey: "sb_publishable_O9-G4TF4Ico0f2e5r1gMVg_EVXk1Efg",
  table: "task_progress"
};

export const TEAM_MEMBERS = [
  {
    name: "Chak",
    focusLabel: "Philippians 1–4",
    deepStudy: "Philippians 1–4 (104 verses)",
    secondaryReview: "Ephesians 1–3 (helping KL) & Colossians 3–4 (helping Nikki)",
    totalVerses: 213,
    guidePath: "guides/Chak_Study_Guide_Philippians_Main.md",
    pdfPath: "guides/pdf/Chak_Study_Guide_Philippians_Main.pdf",
    accent: "#b45309"
  },
  {
    name: "KL",
    focusLabel: "Ephesians 1–6",
    deepStudy: "Ephesians 1–6 (155 verses)",
    secondaryReview: "Colossians 1–2 (helping Nikki)",
    totalVerses: 207,
    guidePath: "guides/KL_Study_Guide_Ephesians_Main.md",
    pdfPath: "guides/pdf/KL_Study_Guide_Ephesians_Main.pdf",
    accent: "#0f766e"
  },
  {
    name: "Lanze",
    focusLabel: "Cross-Book Traps & KJV Spelling",
    deepStudy: "Cross-book differences, OT quotes & KJV spelling",
    secondaryReview: "Galatians 1–6 (helping Shunjee) & Philippians 3–4 (helping Chak)",
    totalVerses: 193,
    guidePath: "guides/Lanze_Study_Guide_Cross_Book_Checker.md",
    pdfPath: "guides/pdf/Lanze_Study_Guide_Cross_Book_Checker.pdf",
    accent: "#be123c"
  },
  {
    name: "Shunjee",
    focusLabel: "Galatians 1–6",
    deepStudy: "Galatians 1–6 (149 verses)",
    secondaryReview: "Philippians 1–2 (helping Chak)",
    totalVerses: 209,
    guidePath: "guides/Shunjee_Study_Guide_Galatians_Main.md",
    pdfPath: "guides/pdf/Shunjee_Study_Guide_Galatians_Main.pdf",
    accent: "#1d4ed8"
  },
  {
    name: "Nikki",
    focusLabel: "Colossians 1–4 (Theme Book)",
    deepStudy: "Colossians 1–4 — Theme Book (95 verses)",
    secondaryReview: "Ephesians 4–6 (helping KL)",
    totalVerses: 184,
    guidePath: "guides/Nikki_Study_Guide_Colossians_Main.md",
    pdfPath: "guides/pdf/Nikki_Study_Guide_Colossians_Main.pdf",
    accent: "#7c3aed"
  }
];

export const PROGRESS_STORAGE_KEY = "keswick26_progress_v1";
