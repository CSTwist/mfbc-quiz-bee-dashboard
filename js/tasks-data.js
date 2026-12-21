export const DAYS = [
  {
    day: 1,
    dateLabel: "Tue, Dec 22",
    title: "Solo Kickoff & Full Read-Through",
    subtitle: "Review your guide, read all 4 books in KJV, and note chapter events (~2 hrs)"
  },
  {
    day: 2,
    dateLabel: "Wed, Dec 23",
    title: "Deep Study (Assigned Books)",
    subtitle: "Read your main assigned chapters closely and lock in key details (3–4 hrs)"
  },
  {
    day: 3,
    dateLabel: "Thu, Dec 24",
    title: "Secondary Review & KJV Spellings",
    subtitle: "Read your extra assigned chapters and review tricky KJV spellings on your own (3–4 hrs)"
  },
  {
    day: 4,
    dateLabel: "Fri, Dec 25",
    title: "Personal KJV Quiz",
    subtitle: "Take your tailored 40-question multiple-choice quiz (Easy, Average & Difficult)"
  },
  {
    day: 5,
    dateLabel: "Sat, Dec 26",
    title: "Light Review & Rest",
    subtitle: "Review missed items only, skim your guide, pack kit, and rest early (2 hrs max)"
  }
];

export const TASKS = [
  // DAY 1 — Tue, Dec 22
  {
    id: "d1-t3",
    day: 1,
    perMember: true,
    timeBlock: "Kickoff",
    title: "Review your assigned chapters",
    detail: "Check your study guide so you know which chapters to study in full and which to review.",
    owners: ["All"],
    category: "Setup"
  },
  {
    id: "d1-t4",
    day: 1,
    perMember: true,
    timeBlock: "Reading",
    title: "Read all 4 books straight through (60 min)",
    detail: "Read Galatians, Ephesians, Philippians, and Colossians on your own in KJV for the big picture.",
    owners: ["All"],
    category: "Study"
  },
  {
    id: "d1-t5",
    day: 1,
    perMember: true,
    timeBlock: "Overview",
    title: "Note each chapter's main event",
    detail: "Jot a one-line summary for each chapter you are assigned so the flow sticks.",
    owners: ["All"],
    category: "Study"
  },
  {
    id: "d1-t6",
    day: 1,
    perMember: false,
    timeBlock: "Prep",
    title: "Organize your cross-book notes",
    detail: "Set up your personal KJV spelling list, OT quote list, and Ephesians vs. Colossians notes.",
    owners: ["Lanze"],
    category: "Setup"
  },

  // DAY 2 — Wed, Dec 23
  {
    id: "d2-t1",
    day: 2,
    perMember: false,
    timeBlock: "Deep Study",
    title: "Study Galatians 1–6 in full",
    detail: "Read Galatians 1–6 closely in KJV, mastering timelines, 8 OT quotes, Agar, and Ch. 5 lists.",
    owners: ["Shunjee"],
    category: "Deep Study"
  },
  {
    id: "d2-t2",
    day: 2,
    perMember: false,
    timeBlock: "Deep Study",
    title: "Study Ephesians 1–6 in full",
    detail: "Read Ephesians 1–6 closely in KJV, mastering 5 OT quotes, 7 Ones, 5-fold gifts, and Armor.",
    owners: ["KL"],
    category: "Deep Study"
  },
  {
    id: "d2-t3",
    day: 2,
    perMember: false,
    timeBlock: "Deep Study",
    title: "Study Philippians 1–4 in full",
    detail: "Read Philippians 1–4 closely in KJV, mastering 2:5–11, Paul's pedigree, key names, and cities.",
    owners: ["Chak"],
    category: "Deep Study"
  },
  {
    id: "d2-t4",
    day: 2,
    perMember: false,
    timeBlock: "Deep Study",
    title: "Study Colossians 1–4 in full",
    detail: "Read Colossians 1–4 closely in KJV, mastering 1:15–18 verbatim, Ch. 2–3 warnings, and Ch. 4 names.",
    owners: ["Nikki"],
    category: "Deep Study"
  },
  {
    id: "d2-t5",
    day: 2,
    perMember: false,
    timeBlock: "Deep Study",
    title: "Study cross-book traps & Galatians 1–3",
    detail: "Master Ephesians vs. Colossians differences, all 13 OT quotes, KJV spellings, and read Galatians 1–3.",
    owners: ["Lanze"],
    category: "Deep Study"
  },

  // DAY 3 — Thu, Dec 24
  {
    id: "d3-t1",
    day: 3,
    perMember: false,
    timeBlock: "Also Review",
    title: "Review Philippians 1–2",
    detail: "Read Philippians 1–2 in KJV, focusing on 1:6, 1:21, Christ's humility (2:5–11), Timotheus, and Epaphroditus.",
    owners: ["Shunjee"],
    category: "Also Review"
  },
  {
    id: "d3-t2",
    day: 3,
    perMember: false,
    timeBlock: "Also Review",
    title: "Review Colossians 1–2",
    detail: "Read Colossians 1–2 in KJV, focusing on 1:17–18, Epaphras, Ch. 2 warnings, and Eph vs. Col differences.",
    owners: ["KL"],
    category: "Also Review"
  },
  {
    id: "d3-t3",
    day: 3,
    perMember: false,
    timeBlock: "Also Review",
    title: "Review Ephesians 1–3 & Colossians 3–4",
    detail: "Read Eph 1–3 and Col 3–4 in KJV, focusing on Eph 2:8–14 and the 10 names in Colossians 4.",
    owners: ["Chak"],
    category: "Also Review"
  },
  {
    id: "d3-t4",
    day: 3,
    perMember: false,
    timeBlock: "Also Review",
    title: "Review Ephesians 4–6",
    detail: "Read Ephesians 4–6 in KJV, focusing on 7 Ones, 5-fold gifts, 5 OT quotes, Armor of God, and Tychicus.",
    owners: ["Nikki"],
    category: "Also Review"
  },
  {
    id: "d3-t5",
    day: 3,
    perMember: false,
    timeBlock: "Also Review",
    title: "Review Galatians 4–6 & Philippians 3–4",
    detail: "Finish Galatians 4–6 and read Philippians 3–4 in KJV, focusing on concision, Euodias, Syntyche, and Caesar's household.",
    owners: ["Lanze"],
    category: "Also Review"
  },
  {
    id: "d3-t9",
    day: 3,
    perMember: true,
    timeBlock: "Review",
    title: "Review KJV spellings",
    detail: "Review tricky KJV names and places from your chapters until spelling is 100%.",
    owners: ["All"],
    category: "Review"
  },

  // DAY 4 — Fri, Dec 25 (Tailored Personal KJV MCQ Quizzes)
  {
    id: "d4-chak",
    day: 4,
    perMember: false,
    actionView: "quiz",
    timeBlock: "Quiz",
    title: "Take Chak's KJV Quiz",
    detail: "40 multiple-choice questions (Easy, Average & Difficult) on Philippians 1–4, Ephesians 1–3, and Colossians 3–4.",
    owners: ["Chak"],
    category: "Quiz"
  },
  {
    id: "d4-kl",
    day: 4,
    perMember: false,
    actionView: "quiz",
    timeBlock: "Quiz",
    title: "Take KL's KJV Quiz",
    detail: "40 multiple-choice questions (Easy, Average & Difficult) on Ephesians 1–6 and Colossians 1–2.",
    owners: ["KL"],
    category: "Quiz"
  },
  {
    id: "d4-lanze",
    day: 4,
    perMember: false,
    actionView: "quiz",
    timeBlock: "Quiz",
    title: "Take Lanze's KJV Quiz",
    detail: "40 multiple-choice questions (Easy, Average & Difficult) on cross-book traps, KJV spellings, Galatians 1–6, and Philippians 3–4.",
    owners: ["Lanze"],
    category: "Quiz"
  },
  {
    id: "d4-shunjee",
    day: 4,
    perMember: false,
    actionView: "quiz",
    timeBlock: "Quiz",
    title: "Take Shunjee's KJV Quiz",
    detail: "40 multiple-choice questions (Easy, Average & Difficult) on Galatians 1–6 and Philippians 1–2.",
    owners: ["Shunjee"],
    category: "Quiz"
  },
  {
    id: "d4-nikki",
    day: 4,
    perMember: false,
    actionView: "quiz",
    timeBlock: "Quiz",
    title: "Take Nikki's KJV Quiz",
    detail: "40 multiple-choice questions (Easy, Average & Difficult) on Colossians 1–4 and Ephesians 4–6.",
    owners: ["Nikki"],
    category: "Quiz"
  },

  // DAY 5 — Sat, Dec 26
  {
    id: "d5-t1",
    day: 5,
    perMember: true,
    timeBlock: "Morning",
    title: "Review missed items only (60 min)",
    detail: "Go over only the facts, verses, and KJV spellings you missed yesterday. No cramming.",
    owners: ["All"],
    category: "Review"
  },
  {
    id: "d5-t2",
    day: 5,
    perMember: true,
    timeBlock: "Afternoon",
    title: "Final skim of your study guide",
    detail: "Read through your narrative study guide once so the flow of every chapter stays fresh.",
    owners: ["All"],
    category: "Review"
  },
  {
    id: "d5-t3",
    day: 5,
    perMember: false,
    timeBlock: "Afternoon",
    title: "Pack & test whiteboard kit",
    detail: "Check whiteboard, test 3–4 thick black markers, and pack eraser, tissues, KJV Bible, and water.",
    owners: ["Nikki", "KL"],
    category: "Prep"
  },
  {
    id: "d5-t4",
    day: 5,
    perMember: true,
    timeBlock: "Evening (9:00 PM Hard Stop)",
    title: "Personal prayer & full rest",
    detail: "Pray on your own and get a full 8 hours of sleep before contest day.",
    owners: ["All"],
    category: "Rest"
  }
];
