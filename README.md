# CareerVault

A local-first personal career knowledge base. Design your own forms, enter your career history over time, and read it back in a clean, read-only document view with one-click copy.

There's no backend, no account and no tracking. Everything is stored in your browser's **IndexedDB**, and nothing you enter is ever written to the repository.

## Features

**Build mode (form designer)**
- Create any number of sections, such as Employment History, Education, Training, Projects, Publications, Skills, Awards or References. You can start from scratch or from one of eight templates.
- Field types: short text, long text, rich text, **full date**, **month & year**, **year** (each with an optional "Present"), **bullet list**, **numbered list**, number, dropdown, multi-select, checkbox, URL, and **section** headings that group fields.
- A 12-column **form canvas**: drag fields anywhere, place them side by side, and **resize** them by dragging a card's right edge (¼, ⅓, ½, ⅔, ¾ or full width). Drag a section heading to move the whole section with its fields, or collapse it to tidy the canvas. The same layout is used in Update mode.
- Per-field settings: label, placeholder, help text, required, hide in View Mode, options, a custom heading in View Mode, and list style.
- Section settings: section type (feeds the dashboard statistics), record title and subtitle fields, period start and end dates, and the period label.
- A live preview of each field, plus a full-form preview tab.
- Finalize a form to make it available in Edit Mode.

**Update mode (data entry)**
- Forms are generated from your own definitions.
- Each record is independent, so adding a new one never overwrites another.
- Drafts autosave as you type. "Save record" checks that required fields and URLs are filled in correctly.
- Repeating entries have no limit. Each entry can be moved up or down, and pressing Enter in a single-line list adds the next item.
- Search, filter by status, sort by date (newest or oldest), sort by last update or title, and duplicate or delete records (deletion asks for confirmation).

**View mode (strictly read-only)**
- A document-style layout grouped by section, with a combined "Employment Period" line.
- Nothing can be edited here. The page contains no inputs, editable regions or edit/delete buttons.
- Expand or collapse individual records or all of them, filter by category, and search with highlighted matches.
- Copy buttons for a single field, one responsibility or achievement, a whole list, a whole record, a whole section, or everything. Copies keep their formatting: plain text and HTML both go to the clipboard, so pasting into Word or Google Docs keeps the headings and lists.
- A print-friendly layout.

**Data safety**
- **Automatic data file** (Chrome and Edge on a computer): Settings → Protect your data → *Save my data to a file…*. After that, every change is also written to a JSON file on your computer. If the browser ever clears its storage, *Open a data file…* brings everything back.
- Asks the browser for **persistent storage**, and can be **installed as an app** (PWA). Installed apps are much less likely to have their data cleared, and on iPhone/iPad, Home Screen apps are exempt from Safari's 7-day deletion rule.
- Warns you when you're in a private window or an in-app browser (Facebook, Messenger…), where data is usually erased.
- Export the whole database (form definitions and all records) to one JSON file, and import it back with **Replace** or **Merge**. Imports are validated before anything changes.
- Automatic internal snapshots: one a day, plus one before every import, restore, section deletion, field-type change and erase. Up to 15 are kept, and you can restore or download them from Settings.
- Deleting a field that holds data **archives** the field instead of destroying the data. Archived data still shows in View Mode, and the field can be restored in Build Mode.
- Changing a form never rewrites stored values. Data is converted only for display.
- Every destructive action asks for confirmation. Erasing everything or deleting a section with records requires typing a confirmation word.
- The app can request persistent storage so the browser doesn't evict your data.
- Open tabs stay in sync through `BroadcastChannel`.

**Other**
- Dashboard with totals (employment records, organizations, responsibilities, achievements, projects, sections), recently updated records and quick actions.
- Light theme by default, with optional dark mode or follow-the-system.
- Responsive: desktop-first, with a bottom tab bar on phones.

## Project structure

```
career-vault/
├── index.html
├── manifest.webmanifest   installable-app manifest
├── sw.js                  service worker (offline + install)
├── .nojekyll
├── .gitignore
├── README.md
└── assets/
    ├── css/style.css
    ├── icons/favicon.svg
    └── js/
        ├── utilities.js      helpers: escaping, dates, sanitising, clipboard, modals, toasts
        ├── database.js       IndexedDB wrapper (forms, records, settings, snapshots)
        ├── data-manager.js   cache, records, stats, export/import, snapshots
        ├── storage-sync.js   persistent storage, automatic data file, health checks, install
        ├── form-renderer.js  field types + dynamic form renderer
        ├── form-builder.js   Build Mode (section list + designer + templates)
        ├── edit-mode.js      Update Mode (record list + editor)
        ├── view-renderer.js  View Mode (read-only document + copy)
        └── app.js            hash router, dashboard, settings, theme
```

Plain HTML, CSS and vanilla JavaScript (ES2020+). No build step and no dependencies.

## Run locally

Any static file server works:

```bash
cd career-vault
python3 -m http.server 8000
# open http://localhost:8000
```

Opening `index.html` directly (`file://`) also works in most browsers. A local server is still the more reliable option, because some browsers restrict IndexedDB on `file://`.

## Deploy to GitHub Pages

1. Create a new repository on GitHub, for example `career-vault`.
2. Push the contents of this folder to the `main` branch:
   ```bash
   git init
   git add .
   git commit -m "CareerVault"
   git branch -M main
   git remote add origin https://github.com/<you>/career-vault.git
   git push -u origin main
   ```
3. In the repository, go to **Settings → Pages**. Under "Build and deployment", choose **Deploy from a branch**, then select `main` and `/ (root)`, and click Save.
4. After a minute the app is live at `https://<you>.github.io/career-vault/`.

All asset paths are relative and navigation uses hash routes (`#/build`, `#/update/...`), so the app works under a repository subpath with no extra configuration. `.nojekyll` stops GitHub from running Jekyll on the files.

## Your data

- Data lives in IndexedDB **in the browser and on the device where you enter it**. A different browser or computer starts out empty. To move your data, export a backup on one and import it on the other.
- Clearing site data in your browser deletes it. **Export a backup regularly.** The dashboard reminds you when your last backup is more than 14 days old.
- `.gitignore` excludes `careervault-*.json`, so backups saved inside the project folder aren't committed by accident. Keep backups somewhere private.

## Backup file format

```json
{
  "app": "CareerVault",
  "schemaVersion": 1,
  "exportedAt": "2026-12-08T10:00:00.000Z",
  "forms":   [ { "id": "...", "name": "Employment History", "fields": [ ... ], "display": { ... } } ],
  "records": [ { "id": "...", "formId": "...", "values": { "<fieldId>": "..." }, "status": "complete" } ]
}
```

Record values are keyed by field ID, so renaming or reordering fields never breaks existing records. The database schema itself never needs to change when you add new sections or fields.
