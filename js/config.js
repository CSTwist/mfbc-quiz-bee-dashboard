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

export const TEAM_MEMBERS = [
  {
    name: "Chak",
    role: "Philippians Main",
    mainPart: "Philippians 1–4 (104v)",
    backupPart: "Eph 1–3 (66v) + Col 3–4 (43v)",
    totalVerses: 213,
    stageRole: "Team Captain",
    guidePath: "guides/Chak_Study_Guide_Philippians_Main.md",
    pdfPath: "guides/pdf/Chak_Study_Guide_Philippians_Main.pdf",
    accent: "#b45309"
  },
  {
    name: "KL",
    role: "Ephesians Main",
    mainPart: "Ephesians 1–6 (155v)",
    backupPart: "Colossians 1–2 (52v)",
    totalVerses: 207,
    stageRole: "Board Writer",
    guidePath: "guides/KL_Study_Guide_Ephesians_Main.md",
    pdfPath: "guides/pdf/KL_Study_Guide_Ephesians_Main.pdf",
    accent: "#0f766e"
  },
  {
    name: "Lanze",
    role: "Cross-Book Checker",
    mainPart: "Tricky Facts, Spelling & OT Quotes",
    backupPart: "Gal 1–6 (149v) + Phil 3–4 (44v)",
    totalVerses: 193,
    stageRole: "Spelling & Format Checker",
    guidePath: "guides/Lanze_Study_Guide_Cross_Book_Checker.md",
    pdfPath: "guides/pdf/Lanze_Study_Guide_Cross_Book_Checker.pdf",
    accent: "#be123c"
  },
  {
    name: "Shunjee",
    role: "Galatians Main",
    mainPart: "Galatians 1–6 (149v)",
    backupPart: "Philippians 1–2 (60v)",
    totalVerses: 209,
    stageRole: "Trap Spotter",
    guidePath: "guides/Shunjee_Study_Guide_Galatians_Main.md",
    pdfPath: "guides/pdf/Shunjee_Study_Guide_Galatians_Main.pdf",
    accent: "#1d4ed8"
  },
  {
    name: "Nikki",
    role: "Colossians Main (Theme)",
    mainPart: "Colossians 1–4 (95v)",
    backupPart: "Ephesians 4–6 (89v)",
    totalVerses: 184,
    stageRole: "Board Cleaner & Helper",
    guidePath: "guides/Nikki_Study_Guide_Colossians_Main.md",
    pdfPath: "guides/pdf/Nikki_Study_Guide_Colossians_Main.pdf",
    accent: "#7c3aed"
  }
];

export const SYNC_STORAGE_KEY = "keswick26_sync_config";
export const PROGRESS_STORAGE_KEY = "keswick26_progress_v1";

/**
 * Auto-detects GitHub owner and repository name when deployed on GitHub Pages
 * (https://<owner>.github.io/<repo>/...).
 */
export function detectGitHubRepo() {
  if (typeof window === "undefined") {
    return { owner: "", repo: "", issueNumber: 1 };
  }
  const host = window.location.hostname || "";
  if (host.endsWith(".github.io")) {
    const owner = host.replace(/\.github\.io$/i, "");
    const pathParts = window.location.pathname.split("/").filter(Boolean);
    const repo = pathParts.length > 0 ? pathParts[0] : `${owner}.github.io`;
    return { owner, repo, issueNumber: 1 };
  }
  return { owner: "", repo: "", issueNumber: 1 };
}
