export const DAYS = [
  {
    day: 1,
    dateLabel: "Mon, Dec 21",
    title: "Evening Kickoff",
    subtitle: "Rules check, role lock, 1-hour KJV read-through & 20-chapter map (~2.5 hrs)"
  },
  {
    day: 2,
    dateLabel: "Tue, Dec 22",
    title: "Main Book Deep Study",
    subtitle: "Master your Main Part detail by detail & build 80 Difficult KJV questions (4–5 hrs)"
  },
  {
    day: 3,
    dateLabel: "Wed, Dec 23",
    title: "Backup Study & Partner Drills",
    subtitle: "Complete Backup Parts, paired showdowns & 100% KJV Spelling Bee (4–5 hrs)"
  },
  {
    day: 4,
    dateLabel: "Thu, Dec 24",
    title: "Difficult-Round Practice & Mocks #1–#2",
    subtitle: "Theme Book, OT quotes, lists & two full timed whiteboard mock contests (4–5 hrs)"
  },
  {
    day: 5,
    dateLabel: "Fri, Dec 25",
    title: "Taper, Red Deck Polish, Mock #3 & Rest",
    subtitle: "Error-only review, final confidence mock, kit check & full 8 hours sleep (3 hrs max)"
  }
];

export const TASKS = [
  // DAY 1 — Mon, Dec 21
  {
    id: "d1-t1",
    day: 1,
    timeBlock: "Evening",
    title: "Verify Eligibility & Contest Compliance",
    detail: "Confirm all 5 members are ≤ 26 yrs old, ZERO Bible School students, no pastors/church workers, registered Keswick conferees, VFFBC members, and ≥ 3 months in a discipleship group.",
    owners: ["All"],
    category: "Admin"
  },
  {
    id: "d1-t2",
    day: 1,
    timeBlock: "Evening",
    title: "Confirm House Rules with Angel Grace Jimenez",
    detail: "Contact 09345522688 (DITO) to confirm KJV official text, round scoring weights (1-2-3 vs. 1-3-5), time limits, spelling/abbreviation policy, and tie-breaker rules.",
    owners: ["Chak"],
    category: "Admin"
  },
  {
    id: "d1-t3",
    day: 1,
    timeBlock: "Evening",
    title: "Lock Team Roles & Stage Seating",
    detail: "Confirm Main + Backup pairs and stage roles (swap KL as Board Writer only if another member writes faster and cleaner in large ALL-CAPS).",
    owners: ["All"],
    category: "Team"
  },
  {
    id: "d1-t4",
    day: 1,
    timeBlock: "Evening",
    title: "Step 1 Big-Picture KJV Read-Through (60 min)",
    detail: "Read Galatians, Ephesians, Philippians, and Colossians straight through aloud in KJV, rotating chapters across all 5 members.",
    owners: ["All"],
    category: "Study"
  },
  {
    id: "d1-t5",
    day: 1,
    timeBlock: "Evening",
    title: "20-Chapter One-Line Map & Theme Verse Drill (30 min)",
    detail: "Memorize Colossians 1:17–18 verbatim and quiz each other on all 20 chapter themes until everyone answers in ≤ 3 seconds.",
    owners: ["All"],
    category: "Drill"
  },
  {
    id: "d1-t6",
    day: 1,
    timeBlock: "Evening",
    title: "Set Up Shared Group Chat & Team Flashcard Deck",
    detail: "Create shared Anki/Quizlet deck tagged by Book, Chapter, Difficulty (E/A/D), and Trap Type.",
    owners: ["Lanze"],
    category: "Admin"
  },

  // DAY 2 — Tue, Dec 22
  {
    id: "d2-t1",
    day: 2,
    timeBlock: "Main Study",
    title: "Galatians 1–6 Deep Study + 20 Difficult Questions",
    detail: "Master timelines (3 yrs, 15 days, 14 yrs, 430 yrs), all 8 OT quotes, Agar allegory, 17 Works / 9 Fruits. Submit Fact Sheet + 20 Difficult KJV Qs by 8:00 PM.",
    owners: ["Shunjee"],
    category: "Main"
  },
  {
    id: "d2-t2",
    day: 2,
    timeBlock: "Main Study",
    title: "Ephesians 1–6 Deep Study + 20 Difficult Questions",
    detail: "Master all 5 OT quotes, 7 Ones, 5-fold gifts, 4 dimensions of love, Household Code, 6-piece Armor, Tychicus. Submit Fact Sheet + 20 Difficult KJV Qs by 8:00 PM.",
    owners: ["KL"],
    category: "Main"
  },
  {
    id: "d2-t3",
    day: 2,
    timeBlock: "Main Study",
    title: "Philippians 1–4 Deep Study + 20 Difficult Questions",
    detail: "Master humility of Christ (2:5–11), Paul's pedigree (eighth day, Benjamin), Euodias, Syntyche, Clement, Epaphroditus, Macedonia, Thessalonica, Caesar's household. Submit by 8:00 PM.",
    owners: ["Chak"],
    category: "Main"
  },
  {
    id: "d2-t4",
    day: 2,
    timeBlock: "Main Study",
    title: "Colossians 1–4 Deep Study + Theme & Memory Palace",
    detail: "Master verbatim Col 1:15–20 (Theme 1:17–18), Ch. 2 anti-heresy terms, Ch. 3 lists, 10-Station Memory Palace for Col 4 names + Laodicea/Hierapolis. Submit by 8:00 PM.",
    owners: ["Nikki"],
    category: "Main"
  },
  {
    id: "d2-t5",
    day: 2,
    timeBlock: "Main Study",
    title: "Compile Master Cross-Book Trap Sheet & Start Gal 1–3 Backup",
    detail: "Load all 80 team Difficult KJV Questions into the shared flashcard deck, finalize KJV Spelling & OT Quote sheets, and start Backup study of Galatians 1–3.",
    owners: ["Lanze"],
    category: "Main"
  },

  // DAY 3 — Wed, Dec 23
  {
    id: "d3-t1",
    day: 3,
    timeBlock: "Morning / Afternoon",
    title: "Backup Study: Philippians 1–2 (60v)",
    detail: "Master Philippians 1–2 (Paul & Timotheus, 1:6, 1:21, humility of Christ 2:5–11, Timotheus & Epaphroditus) to back up Chak.",
    owners: ["Shunjee"],
    category: "Backup"
  },
  {
    id: "d3-t2",
    day: 3,
    timeBlock: "Morning / Afternoon",
    title: "Backup Study: Colossians 1–2 (52v)",
    detail: "Master Colossians 1–2 (Theme 1:17–18, Epaphras, Ch. 2 anti-heresy terms, Eph 1–3 vs. Col 1–2 differences) to back up Nikki.",
    owners: ["KL"],
    category: "Backup"
  },
  {
    id: "d3-t3",
    day: 3,
    timeBlock: "Morning / Afternoon",
    title: "Backup Study: Ephesians 1–3 (66v) & Colossians 3–4 (43v)",
    detail: "Study Eph 1–3 doctrinal highlights and drill Nikki's 10-Station Memory Palace for Colossians 4 names (Luke, Nymphas, Archippus, etc.).",
    owners: ["Chak"],
    category: "Backup"
  },
  {
    id: "d3-t4",
    day: 3,
    timeBlock: "Morning / Afternoon",
    title: "Backup Study: Ephesians 4–6 (89v)",
    detail: "Study Eph 4–6 (5 OT quotes, 7 Ones, 5-fold gifts, Armor of God, Tychicus alone) and compare directly against Col 3–4.",
    owners: ["Nikki"],
    category: "Backup"
  },
  {
    id: "d3-t5",
    day: 3,
    timeBlock: "Morning / Afternoon",
    title: "Backup Study: Galatians 4–6 (75v) & Philippians 3–4 (44v)",
    detail: "Finish Backup Galatians 4–6 and study Phil 3–4 (law vs. faith parallels with Galatians, concision, Euodias, Syntyche, Caesar's household).",
    owners: ["Lanze"],
    category: "Backup"
  },
  {
    id: "d3-t6",
    day: 3,
    timeBlock: "Evening Session",
    title: "Partner Drill: 30 Mixed Ephesians vs. Colossians Questions",
    detail: "Rapid-fire showdown separating Ephesians and Colossians (co-senders, psalms/hymns trigger, Household Code, Tychicus vs. Tychicus + Onesimus).",
    owners: ["KL", "Nikki"],
    category: "Drill"
  },
  {
    id: "d3-t7",
    day: 3,
    timeBlock: "Evening Session",
    title: "Partner Drill: 25 Mixed Galatians & Philippians 3 Questions",
    detail: "Rapid-fire drill mixing Galatians 1–6 and Philippians 3–4 (timelines, OT quotes, schoolmaster vs. concision).",
    owners: ["Shunjee", "Lanze"],
    category: "Drill"
  },
  {
    id: "d3-t8",
    day: 3,
    timeBlock: "Evening Session",
    title: "Partner Drill: Colossians 4 Roster & Philippians Names/Cities",
    detail: "Drill every person, title, and city in Colossians 4 and Philippians to 100% recall.",
    owners: ["Chak", "Nikki", "Shunjee"],
    category: "Drill"
  },
  {
    id: "d3-t9",
    day: 3,
    timeBlock: "Evening Session",
    title: "Full-Team KJV Spelling Bee (100% Target)",
    detail: "Led by Lanze: write all 30+ KJV names & places on the whiteboard (Agar, Colosse, Euodias, Luke, Syntyche, Epaphroditus, Hierapolis, etc.) until 100% accuracy.",
    owners: ["All"],
    category: "Drill"
  },

  // DAY 4 — Thu, Dec 24
  {
    id: "d4-t1",
    day: 4,
    timeBlock: "Morning",
    title: "Difficult-Round Deep Review (2 hrs)",
    detail: "Full-team review of Colossians 1–2 Theme, all 13 direct OT quotes (+ 0-quote rule for Phil/Col), all enumerated lists, top 40 citations, and KJV vocab.",
    owners: ["All"],
    category: "Study"
  },
  {
    id: "d4-t2",
    day: 4,
    timeBlock: "Afternoon",
    title: "Mock Contest #1 (25 Questions + 5 Clinchers)",
    detail: "Full timed simulation (10 Easy @ 10s, 10 Average @ 15s, 5 Difficult @ 15–20s + Clinchers) using real whiteboard, thick black marker, eraser, and background noise.",
    owners: ["All"],
    category: "Mock"
  },
  {
    id: "d4-t3",
    day: 4,
    timeBlock: "Afternoon",
    title: "Error Review #1 & Build Red Deck (30 min)",
    detail: "Mark why each miss happened (Forgot Fact / Eph-Col Mix-Up / KJV Spelling / Slow Huddle) and add every miss to the priority Red Deck.",
    owners: ["All"],
    category: "Review"
  },
  {
    id: "d4-t4",
    day: 4,
    timeBlock: "Evening",
    title: "Mock Contest #2 (Target: E 10/10 · A ≥ 9/10 · D ≥ 4/5)",
    detail: "Second full timed 25-question whiteboard mock + Clinchers; log any remaining misses into the Red Deck.",
    owners: ["All"],
    category: "Mock"
  },

  // DAY 5 — Fri, Dec 25
  {
    id: "d5-t1",
    day: 5,
    timeBlock: "Morning",
    title: "Red Deck Review Only (90 min — No New Cramming)",
    detail: "Review only missed cards from Mocks #1–#2, KJV Spelling Watchlist, Ephesians vs. Colossians Diff Chart, and Colossians 1:15–20.",
    owners: ["All"],
    category: "Review"
  },
  {
    id: "d5-t2",
    day: 5,
    timeBlock: "Afternoon",
    title: "Mock Contest #3 (Confidence & Huddle Rhythm Run)",
    detail: "One crisp 25-question whiteboard mock locking in the 15-second huddle timing and zero-error spelling checks.",
    owners: ["All"],
    category: "Mock"
  },
  {
    id: "d5-t3",
    day: 5,
    timeBlock: "Afternoon",
    title: "Pack & Test Contest Hardware Kit",
    detail: "Inspect clean glossy whiteboard, test 3–4 brand-new thick black chisel/bullet markers, pack microfiber eraser + spare tissues, KJV Bible, and water.",
    owners: ["Nikki", "KL"],
    category: "Admin"
  },
  {
    id: "d5-t4",
    day: 5,
    timeBlock: "Evening (9:00 PM Hard Stop)",
    title: "Team Prayer, Seating Check & Full 8 Hours Sleep",
    detail: "Pray together, confirm stage seating order once, and get a full 8 hours of sleep before departing for Cabatuan on December 26!",
    owners: ["All"],
    category: "Team"
  }
];
