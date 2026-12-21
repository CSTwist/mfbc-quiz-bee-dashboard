export const DAYS = [
  {
    day: 1,
    dateLabel: "Tue, Dec 22",
    title: "Kickoff & Full Read-Through",
    subtitle: "Check rules, read all 4 books aloud, and learn the 20-chapter map (~2.5 hrs)"
  },
  {
    day: 2,
    dateLabel: "Wed, Dec 23",
    title: "Deep Study (Assigned Books)",
    subtitle: "Master your assigned book in detail and write 20 hard KJV questions (4–5 hrs)"
  },
  {
    day: 3,
    dateLabel: "Thu, Dec 24",
    title: "Secondary Review & Partner Drills",
    subtitle: "Review your extra chapters, drill in pairs, and pass the KJV Spelling Bee (4–5 hrs)"
  },
  {
    day: 4,
    dateLabel: "Fri, Dec 25",
    title: "Hard Topics & Mock Contests #1–#2",
    subtitle: "Review OT quotes, lists, and Theme Book, then run two timed mocks (4–5 hrs)"
  },
  {
    day: 5,
    dateLabel: "Sat, Dec 26",
    title: "Light Review, Mock #3 & Rest",
    subtitle: "Review only missed items, run one final mock, pack kit, and rest early (3 hrs max)"
  }
];

export const TASKS = [
  // DAY 1 — Tue, Dec 22
  {
    id: "d1-t1",
    day: 1,
    timeBlock: "Evening",
    title: "Check team eligibility",
    detail: "Confirm age (≤ 26), VFFBC membership, 3+ months discipleship, and no Bible School students.",
    owners: ["All"],
    category: "Admin"
  },
  {
    id: "d1-t2",
    day: 1,
    timeBlock: "Evening",
    title: "Confirm contest rules",
    detail: "Message Angel Grace Jimenez (09345522688) to confirm KJV text, scoring, timing, and spelling rules.",
    owners: ["Chak"],
    category: "Admin"
  },
  {
    id: "d1-t3",
    day: 1,
    timeBlock: "Evening",
    title: "Confirm study assignments",
    detail: "Make sure everyone knows their assigned chapters to study in full and to review.",
    owners: ["All"],
    category: "Team"
  },
  {
    id: "d1-t4",
    day: 1,
    timeBlock: "Evening",
    title: "Read all 4 books aloud (60 min)",
    detail: "Take turns reading Galatians, Ephesians, Philippians, and Colossians straight through in KJV.",
    owners: ["All"],
    category: "Study"
  },
  {
    id: "d1-t5",
    day: 1,
    timeBlock: "Evening",
    title: "Memorize theme verse & chapter map",
    detail: "Memorize Col 1:17–18 verbatim and drill all 20 chapter themes until recall is instant.",
    owners: ["All"],
    category: "Drill"
  },
  {
    id: "d1-t6",
    day: 1,
    timeBlock: "Evening",
    title: "Set up group chat & flashcards",
    detail: "Create the shared Anki or Quizlet deck sorted by book and difficulty.",
    owners: ["Lanze"],
    category: "Admin"
  },

  // DAY 2 — Wed, Dec 23
  {
    id: "d2-t1",
    day: 2,
    timeBlock: "Deep Study",
    title: "Study Galatians 1–6 in full",
    detail: "Master timelines, 8 OT quotes, Agar allegory, and Ch. 5 lists. Share 20 hard Qs by 8 PM.",
    owners: ["Shunjee"],
    category: "Deep Study"
  },
  {
    id: "d2-t2",
    day: 2,
    timeBlock: "Deep Study",
    title: "Study Ephesians 1–6 in full",
    detail: "Master 5 OT quotes, 7 Ones, 5-fold gifts, love dimensions, and Armor. Share 20 hard Qs by 8 PM.",
    owners: ["KL"],
    category: "Deep Study"
  },
  {
    id: "d2-t3",
    day: 2,
    timeBlock: "Deep Study",
    title: "Study Philippians 1–4 in full",
    detail: "Master 2:5–11, Paul's pedigree, key names (Euodias, Syntyche, Clement), and cities. Share 20 hard Qs by 8 PM.",
    owners: ["Chak"],
    category: "Deep Study"
  },
  {
    id: "d2-t4",
    day: 2,
    timeBlock: "Deep Study",
    title: "Study Colossians 1–4 in full",
    detail: "Master Col 1:15–18 verbatim, Ch. 2–3 lists, and the 10 names in Ch. 4. Share 20 hard Qs by 8 PM.",
    owners: ["Nikki"],
    category: "Deep Study"
  },
  {
    id: "d2-t5",
    day: 2,
    timeBlock: "Deep Study",
    title: "Build trap sheet & start Galatians 1–3",
    detail: "Add all 80 team questions to flashcards, finish KJV spelling/OT sheets, and start Galatians 1–3.",
    owners: ["Lanze"],
    category: "Deep Study"
  },

  // DAY 3 — Thu, Dec 24
  {
    id: "d3-t1",
    day: 3,
    timeBlock: "Morning / Afternoon",
    title: "Review Philippians 1–2",
    detail: "Study Phil 1:6, 1:21, Christ's humility (2:5–11), Timotheus, and Epaphroditus to help Chak.",
    owners: ["Shunjee"],
    category: "Also Review"
  },
  {
    id: "d3-t2",
    day: 3,
    timeBlock: "Morning / Afternoon",
    title: "Review Colossians 1–2",
    detail: "Study Theme 1:17–18, Epaphras, Ch. 2 warnings, and Eph vs. Col differences to help Nikki.",
    owners: ["KL"],
    category: "Also Review"
  },
  {
    id: "d3-t3",
    day: 3,
    timeBlock: "Morning / Afternoon",
    title: "Review Ephesians 1–3 & Colossians 3–4",
    detail: "Study Eph 1–3 highlights and drill the 10 names in Colossians 4 to help KL and Nikki.",
    owners: ["Chak"],
    category: "Also Review"
  },
  {
    id: "d3-t4",
    day: 3,
    timeBlock: "Morning / Afternoon",
    title: "Review Ephesians 4–6",
    detail: "Study 7 Ones, 5-fold gifts, 5 OT quotes, Armor of God, and Tychicus to help KL.",
    owners: ["Nikki"],
    category: "Also Review"
  },
  {
    id: "d3-t5",
    day: 3,
    timeBlock: "Morning / Afternoon",
    title: "Review Galatians 4–6 & Philippians 3–4",
    detail: "Finish Gal 4–6 and study Phil 3–4 (concision, Euodias, Syntyche, Caesar's household) to help Shunjee and Chak.",
    owners: ["Lanze"],
    category: "Also Review"
  },
  {
    id: "d3-t6",
    day: 3,
    timeBlock: "Evening Session",
    title: "Partner drill: Ephesians vs. Colossians",
    detail: "Quiz each other on 30 mixed questions separating Ephesians and Colossians.",
    owners: ["KL", "Nikki"],
    category: "Drill"
  },
  {
    id: "d3-t7",
    day: 3,
    timeBlock: "Evening Session",
    title: "Partner drill: Galatians & Philippians 3",
    detail: "Quiz each other on 25 mixed questions covering timelines, OT quotes, and legalism terms.",
    owners: ["Shunjee", "Lanze"],
    category: "Drill"
  },
  {
    id: "d3-t8",
    day: 3,
    timeBlock: "Evening Session",
    title: "Partner drill: Col 4 & Philippians names",
    detail: "Drill every person, role, and city in Colossians 4 and Philippians to 100% accuracy.",
    owners: ["Chak", "Nikki", "Shunjee"],
    category: "Drill"
  },
  {
    id: "d3-t9",
    day: 3,
    timeBlock: "Evening Session",
    title: "Team KJV Spelling Bee",
    detail: "Write all 30+ KJV names and places on the whiteboard until the team hits 100%.",
    owners: ["All"],
    category: "Drill"
  },

  // DAY 4 — Fri, Dec 25
  {
    id: "d4-t1",
    day: 4,
    timeBlock: "Morning",
    title: "Review hard topics together (2 hrs)",
    detail: "Drill Col 1–2 Theme, all 13 OT quotes, numbered lists, top verses, and KJV terms.",
    owners: ["All"],
    category: "Study"
  },
  {
    id: "d4-t2",
    day: 4,
    timeBlock: "Afternoon",
    title: "Mock Contest #1 (25 Qs + Clinchers)",
    detail: "Run a timed whiteboard mock (10 Easy, 10 Average, 5 Difficult) with real markers and timer.",
    owners: ["All"],
    category: "Mock"
  },
  {
    id: "d4-t3",
    day: 4,
    timeBlock: "Afternoon",
    title: "Log mistakes into Red Deck",
    detail: "Review every missed question from Mock #1 and move it into the priority Red Deck.",
    owners: ["All"],
    category: "Review"
  },
  {
    id: "d4-t4",
    day: 4,
    timeBlock: "Evening",
    title: "Mock Contest #2 (25 Qs + Clinchers)",
    detail: "Run a second full timed mock aiming for 10/10 Easy, 9/10 Average, and 4/5 Difficult.",
    owners: ["All"],
    category: "Mock"
  },

  // DAY 5 — Sat, Dec 26
  {
    id: "d5-t1",
    day: 5,
    timeBlock: "Morning",
    title: "Review Red Deck only (90 min)",
    detail: "Drill only missed questions, KJV spellings, Eph vs. Col traps, and Col 1:15–18. No cramming.",
    owners: ["All"],
    category: "Review"
  },
  {
    id: "d5-t2",
    day: 5,
    timeBlock: "Afternoon",
    title: "Mock Contest #3 (Final Run)",
    detail: "Run one crisp 25-question whiteboard mock to lock in speed and clean spelling.",
    owners: ["All"],
    category: "Mock"
  },
  {
    id: "d5-t3",
    day: 5,
    timeBlock: "Afternoon",
    title: "Pack & test contest kit",
    detail: "Check whiteboard, test 3–4 thick black markers, and pack eraser, tissues, KJV Bible, and water.",
    owners: ["Nikki", "KL"],
    category: "Admin"
  },
  {
    id: "d5-t4",
    day: 5,
    timeBlock: "Evening (9:00 PM Hard Stop)",
    title: "Team prayer & full rest",
    detail: "Pray together and get a full 8 hours of sleep before contest day.",
    owners: ["All"],
    category: "Team"
  }
];
