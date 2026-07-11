# Systems & OS Dashboard

A small offline dashboard for tracking your systems/OS learning, your actual
OS development progress, and a session-by-session dev journal. No backend,
no build step — just open the HTML files in a browser.

## Files

```
index.html       Learning Roadmap (21 levels, math to a finished OS)
os-project.html  OS Development Tracker (features you've actually built)
journal.html     Development Journal (session logs)
styles.css       Shared styles for all three pages
script.js        Shared logic — detects the page and initializes it
```

All five files must stay in the same folder — the pages link to
`styles.css` and `script.js` by relative path.

## Running it

No install needed. Just open `index.html` in a browser, or serve the folder
locally, e.g.:

```
python3 -m http.server 8000
```

then visit `http://localhost:8000`.

## Pages

**Learning Roadmap** — the original checklist tracker: search, GATE-only
filter, expand/collapse, per-level and overall progress.

**OS Development Tracker** — one entry per real feature in your OS, grouped
into sections (Boot, Kernel, Memory, Drivers, File System, etc.), plus a
Milestones section. Each item has a checkbox and a status dropdown (Not
Started / Learning / Building / Testing / Finished / Needs Refactor).
Checking the box sets status to Finished and vice versa.

**Development Journal** — log a session with date, session number, time
spent, goal, what you built, bugs + fixes, what you learned, and next steps.
Supports search, edit, delete, and export/import as JSON.

## Data & storage

Everything is saved in the browser's `localStorage` — nothing is sent
anywhere. Each page uses its own key so progress doesn't collide:

| Key                     | What it stores              |
|--------------------------|------------------------------|
| `learning-roadmap-data`  | Roadmap checkbox state       |
| `os-project-data`        | OS tracker checkboxes/status/milestones |
| `os-journal-data`        | Journal entries              |
| `os-dashboard-theme`     | Dark/light mode (shared across all pages) |

Clearing browser data or using a different browser/device will reset
progress. Use the **Export JSON** button on the journal page to back up
entries; there's no export for the roadmap/tracker checklists, but you can
copy the relevant `localStorage` keys from devtools if you ever need to.

## Resetting progress

Each of the roadmap and tracker pages has a **Reset all progress** button
at the bottom (asks for confirmation before clearing).
