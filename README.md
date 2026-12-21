# Keswick 26' Bible Quiz Bee — Team Dashboard

Accessible, zero-build **GitHub Pages** dashboard for **Chak, KL, Lanze, Shunjee, and Nikki** preparing for the **77th VFFBC-AFC Keswick Conference Ultimate Bible Quiz Bee** (December 26–29, 2026 | Cabatuan, Iloilo).

* **Main Page:** Pre-loaded 5-Day Blitz Task Tracker & Scheduler (Dec 21–25, 2026) with live overall and per-member progress bars.
* **Study Guides:** Full KJV Study Guides for all 5 team members with mobile-friendly tables and collapsible KJV Answer Keys.
* **No-Database Team Sync:** Uses **GitHub Issue #1** on this repository as a shared JSON store via the GitHub REST API (with automatic `localStorage` fallback when offline or unconfigured).

---

## 1. Deploy to GitHub Pages (2 Minutes)

1. Create a **Public** GitHub repository (e.g., `keswick-26-quiz-bee-dashboard`).
2. Push this `Dashboard` repository to GitHub:
   ```bash
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
3. In GitHub, open **Settings → Pages**:
   * **Source:** `Deploy from a branch`
   * **Branch:** `main` · **Folder:** `/ (root)` → click **Save**.
4. Your dashboard will be live in ~15 seconds at `https://<your-username>.github.io/<your-repo>/`.

---

## 2. Enable Shared Team Sync (Option A — GitHub Issue #1)

No database or extra accounts needed:

1. **Create Issue #1:** In your GitHub repo, open **Issues → New issue**.
   * Title: `Team Task Progress Store`
   * Body: `{}`
   * Submit it (confirm it is **Issue #1**).
2. **Create a Scoped Team Sync Key (Fine-Grained PAT):**
   * Go to GitHub **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
   * **Repository access:** Select **Only select repositories** → pick this dashboard repo.
   * **Permissions → Repository permissions → Issues:** set to **Read and write** *(leave every other permission as No access)*.
   * Generate and copy the token (never commit this token into git!).
3. **Unlock Sync on Each Teammate's Device:**
   * Share the token privately in your 5-person group chat.
   * Each member opens the live GitHub Pages URL, clicks **Team Sync**, pastes the Team Sync Key once, and clicks **Save & Sync Now**.
   * When hosted on GitHub Pages, the repo owner and name are detected automatically!

---

## 3. Local Preview

Serve the folder with any static HTTP server (required for ES Modules and fetching `guides/*.md`):

```bash
# Option 1 (Node)
npx serve .

# Option 2 (Python)
python -m http.server 8000
```
