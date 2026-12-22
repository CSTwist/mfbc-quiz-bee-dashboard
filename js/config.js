export const APP_VERSION = "20261223-001502";

export const EVENT_CONFIG = {
  title: "MFBC YP — Bible Quiz Bee Dashboard",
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
    monogram: "Ch",
    badgeColor: "#9a6318",
    focusLabel: "Philippians 1–4",
    deepStudy: "Philippians 1–4",
    secondaryReview: "Ephesians 1–3 & Colossians 3–4",
    totalVerses: 213,
    guidePath: "guides/Chak_Study_Guide_Philippians_Main.md",
    pdfPath: "guides/pdf/Chak_Study_Guide_Philippians_Main.pdf",
    assignedGroups: [
      { label: "Know in Full · Philippians", chapters: ["PHP:1", "PHP:2", "PHP:3", "PHP:4"] },
      { label: "Also Review · Ephesians", chapters: ["EPH:1", "EPH:2", "EPH:3"] },
      { label: "Also Review · Colossians", chapters: ["COL:3", "COL:4"] }
    ],
    accent: "#b45309"
  },
  {
    name: "KL",
    monogram: "KL",
    badgeColor: "#2e5e4e",
    focusLabel: "Ephesians 1–6",
    deepStudy: "Ephesians 1–6",
    secondaryReview: "Colossians 1–2",
    totalVerses: 207,
    guidePath: "guides/KL_Study_Guide_Ephesians_Main.md",
    pdfPath: "guides/pdf/KL_Study_Guide_Ephesians_Main.pdf",
    assignedGroups: [
      { label: "Know in Full · Ephesians", chapters: ["EPH:1", "EPH:2", "EPH:3", "EPH:4", "EPH:5", "EPH:6"] },
      { label: "Also Review · Colossians", chapters: ["COL:1", "COL:2"] }
    ],
    accent: "#0f766e"
  },
  {
    name: "Lanze",
    monogram: "La",
    badgeColor: "#8f241e",
    focusLabel: "Cross-Book Traps & KJV Spelling",
    deepStudy: "Cross-book differences, OT quotes & KJV spelling",
    secondaryReview: "Galatians 1–6 & Philippians 3–4",
    totalVerses: 193,
    guidePath: "guides/Lanze_Study_Guide_Cross_Book_Checker.md",
    pdfPath: "guides/pdf/Lanze_Study_Guide_Cross_Book_Checker.pdf",
    assignedGroups: [
      { label: "Also Review · Galatians", chapters: ["GAL:1", "GAL:2", "GAL:3", "GAL:4", "GAL:5", "GAL:6"] },
      { label: "Also Review · Philippians", chapters: ["PHP:3", "PHP:4"] }
    ],
    accent: "#be123c"
  },
  {
    name: "Shunjee",
    monogram: "Sh",
    badgeColor: "#36506b",
    focusLabel: "Galatians 1–6",
    deepStudy: "Galatians 1–6",
    secondaryReview: "Philippians 1–2",
    totalVerses: 209,
    guidePath: "guides/Shunjee_Study_Guide_Galatians_Main.md",
    pdfPath: "guides/pdf/Shunjee_Study_Guide_Galatians_Main.pdf",
    assignedGroups: [
      { label: "Know in Full · Galatians", chapters: ["GAL:1", "GAL:2", "GAL:3", "GAL:4", "GAL:5", "GAL:6"] },
      { label: "Also Review · Philippians", chapters: ["PHP:1", "PHP:2"] }
    ],
    accent: "#1d4ed8"
  },
  {
    name: "Nikki",
    monogram: "Ni",
    badgeColor: "#6e4667",
    focusLabel: "Colossians 1–4 (Theme Book)",
    deepStudy: "Colossians 1–4 — Theme Book",
    secondaryReview: "Ephesians 4–6",
    totalVerses: 184,
    guidePath: "guides/Nikki_Study_Guide_Colossians_Main.md",
    pdfPath: "guides/pdf/Nikki_Study_Guide_Colossians_Main.pdf",
    assignedGroups: [
      { label: "Know in Full · Colossians", chapters: ["COL:1", "COL:2", "COL:3", "COL:4"] },
      { label: "Also Review · Ephesians", chapters: ["EPH:4", "EPH:5", "EPH:6"] }
    ],
    accent: "#7c3aed"
  }
];

export const PROGRESS_STORAGE_KEY = "keswick26_progress_v1";
