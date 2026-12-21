# MFBC Forda Win! — Quiz Bee Team Dashboard

Accessible, zero-build **GitHub Pages** dashboard for **Chak, KL, Lanze, Shunjee, and Nikki** preparing for the **77th VFFBC-AFC Keswick Conference Ultimate Bible Quiz Bee** (December 26–29, 2026 | Cabatuan, Iloilo).

* **Daily Tasks (Main Page):** Minimal left sidebar with all 5 names and a horizontally scrolling 5-day checklist (Dec 21–25, 2026) navigated with chevrons or swipe.
* **Study Guides (Web + PDF):** Full KJV Study Guides for all 5 team members with mobile-friendly tables, collapsible self-test Answer Keys, and one-click **Download PDF** files.
* **Shared Progress via Supabase:** Zero login and zero tokens for teammates—every checkbox tap saves directly to Supabase (`public.task_progress`, locked to toggling the 28 pre-seeded tasks) and auto-refreshes every 20 seconds.

---

## Deploy to GitHub Pages (2 Minutes)

1. Create a **Public** GitHub repository (e.g., `mfbc-quiz-bee-dashboard`).
2. Push this `Dashboard` repository to GitHub:
   ```bash
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
3. In GitHub, open **Settings → Pages**:
   * **Source:** `Deploy from a branch`
   * **Branch:** `main` · **Folder:** `/ (root)` → click **Save**.
4. Share the live GitHub Pages URL with the team—Supabase sync works out of the box!

---

## Local Preview

```bash
# Option 1 (Node)
npx serve .

# Option 2 (Python)
python -m http.server 8000
```
