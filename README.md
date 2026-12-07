# Daybook

A personal expense tracker made with HTML, CSS, and plain browser JavaScript. No Node.js, dependencies to install, backend, account, or build step.

## Open Locally

Open `index.html` in a modern browser (Chrome, Edge, Firefox, or Safari). Keep the `assets` folder alongside the application files. Fonts, icons, and application code are local, so no internet access, Node.js, installation, or build command is needed.

## Host on GitHub Pages

1. Create a GitHub repository, then upload `index.html`, `styles.css`, `app.js`, `sw.js`, `manifest.webmanifest`, and the complete `assets` folder to its root. Do not upload personal backups or exported expenses.
2. Open the repository's **Settings > Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Choose the **main** branch and **/ (root)** folder, then **Save**.
5. Once deployment finishes, open the URL GitHub provides, usually `https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/`.

No build command or GitHub Actions configuration is needed. All asset paths are relative, so repository subpaths work as well as a custom domain.

## Install and Offline Access

Visit the hosted HTTPS site while online once. Settings shows **Ready offline** when the service worker has cached the app, fonts, and icons. Supported browsers expose **Install Daybook** or an install command in their menu. On iPhone, use Safari's Share > Add to Home Screen. Installation availability depends on the browser; local `file:` pages cannot install a service worker.

Offline access does not create cloud sync or a backup. Keep regular JSON backups. For future deployments, increment `cacheName` in `sw.js` whenever cached files change. An installed update takes effect after all Daybook tabs/windows are closed and reopened; each cache contains a complete version of the app.

## Everyday Use

- The initial view contains explicitly labeled sample expenses. **Start my daybook**, or add your first real expense, to replace the samples. No sample transactions are mixed into your real records.
- Only a positive amount is required, including when editing. Blank descriptions become "Expense", blank categories use "Other" (or the first remaining category if Other was deleted), and blank dates use the current local date/time.
- Quick Add captures the current local date/time, remembers your last category, and always defaults payment to UPI. You can change the payment for an individual expense; the next entry defaults to UPI again. A blank payment also uses UPI. Searchable native dropdown suggestions are ordered by frequency of use. Date/time can be edited before saving.
- **Everyday repeats** automatically shows up to four shortcuts from your real, described expenses, ranked by frequency and then recency. Each shortcut shows the amount and adds the same description, amount, and category in one tap, using UPI and the current date/time. **Undo** is available for eight seconds; entries can also be edited or deleted normally. Quick Add drafts are preserved. Samples and amount-only entries named "Expense" do not generate shortcuts. Shortcuts update automatically after edits, deletions, category changes, and backup restoration.
- Phones and tablets use bottom navigation for Expenses, Insights, Add, and Settings. Today and This Month stay visible in the compact overview. Date-sorted transactions are grouped by day with totals for the matching records across all pages.
- Use the pencil on a row to edit in the same form used for adding. Save changes commits the edit; X or Escape cancels. Existing Quick Add drafts are preserved while editing another expense. The native modal contains focus and locks background scrolling. Deletion requires confirmation.
- Daily, Weekly (Monday–Sunday), Monthly, and All Transactions views share search, category/payment/amount filters, sorting, and pagination. The date control supports selecting any date. New expenses reset search/filters and sorting so the new row is visible.
- CSV export includes **all matching expenses in the selected view**, not just the current page. Open the CSV in Excel or Google Sheets. Fields are quoted, UTF-8 encoded, and spreadsheet formula prefixes are neutralized.
- Overview cards show the current real-world day, week, and month. Category breakdown and the statistics below the chart follow the selected period, not the text/column filters. Daily trends show the selected month (or the selected week in Daily/Weekly views); monthly trends show the selected year. Daily average includes zero-spend days through today for the current period, or the full period for historical views.
- Insights has its own period and date controls, synchronized with the ledger.
- Manage custom categories from **Categories** or **Settings > Categories**. Renaming updates all related records. Deleting a category moves its expenses and recurring bills to **Other**, or another remaining category; it never deletes the expenses.
- **Settings** includes currency display, a monthly budget, recurring bills, complete JSON backup/restore, delete-all, and sample data. Currency selection changes formatting only; it does not convert values.

## Budget and Bills

- Set a monthly spending target in Settings. The balance and progress follow the current calendar month, excluding sample expenses. The same target repeats monthly; blank or zero disables it. Previous budget targets are not stored as history.
- Recurring bills support weekly, monthly, and yearly schedules, amounts, categories, and payment methods. Upcoming bills shows the three earliest dates, including overdue bills; **Manage recurring bills** shows all of them.
- Bills are reminders inside the app, not background notifications or automatic deductions. **Mark paid** asks for confirmation, records an expense at the current date/time, and advances the bill one recurrence. An overdue bill may remain overdue until previous payments are recorded or its next due date is edited. Undo restores the expense list and due date for eight seconds.
- Month-end dates retain their original day: January 31 advances to February 28/29 and then March 31. Yearly February 29 bills return to February 29 in leap years. Editing only the amount or name preserves this schedule; changing the due date or frequency resets its anchor.
- Deleting a bill keeps its previously recorded expenses. Deleting all expenses keeps budgets, bill schedules, categories, and preferences.

## Your Data

Records are saved to `localStorage` on the **current browser, device, and website origin**. GitHub hosts the application files, not your personal records. There is no cloud synchronization, authentication, server database, or transmission of expense data.

Private browsing, clearing site data, storage restrictions, and changing browsers/domains/devices can remove or separate records. Opening a local file and opening the hosted site use different storage. Use **Settings > Back up JSON** regularly, and **Restore backup** to move records. A backup includes expenses, categories, currency, remembered choices, budget, bill schedules, and backup-reminder dates. Restore replaces current records only after confirmation and validation. Existing version-1 backups remain supported; missing budget and bill fields default to disabled/empty. CSV is for analysis, not full restoration.

With real expenses present, a backup reminder appears when no backup has been requested or the last request was at least seven days ago. Dismiss postpones it for seven days. The app records when a download was requested, not whether the browser saved the file successfully; verify the file in Downloads.

Browser storage is not encrypted. Anyone with access to the browser profile can access the records. Google Fonts and Lucide 0.468.0 are bundled locally with their licenses in `assets`; there are no runtime CDN requests. Storage failures produce a visible warning instead of falsely reporting that records were saved.

## Browser Checks

Checked in Chromium at 320, 390, 768, 1060, and 1440px widths: mobile Settings, focus containment, Escape, add/edit/cancel, refresh persistence, long descriptions and amounts, Insights period selection, budgets, reminder snoozing, bill creation/payment/undo, and month-end/leap-year recurrence. Old-backup migration and malformed bill rejection were checked using isolated test data. The hosted service worker was installed and the app reopened successfully after its temporary local server was stopped, including fonts and icons.

Real iPhone/Android keyboard behavior and home-screen installation still need on-device testing. Keep a backup before relying on the tracker as your only copy of financial records.

## Resume Studio

Open [Resume Studio](resume/index.html) directly in a modern browser. It uses only HTML, CSS, and browser JavaScript, with the fonts and icons already in this repository. No Node.js, npm, server, installation, or build step is needed. Keep the shared `assets` folder and the `resume` folder together.

- **Content:** choose a role variant, update your contact details and summary, and enable the sections you need. The document also supports direct text editing. Add entries with the section selector; use the arrow, plus, and trash buttons to reorder, insert, or remove entries. Enter within a bullet inserts another bullet. The pencil button switches between editing and a clean preview.
- **Design:** choose A4 or US Letter, typeface, density, spelling, and skills heading. Fit-to-page changes density only; it does not delete content. Preview zoom never changes the exported font size. The displayed page count is an estimate because browser pagination also honors keep-together rules.
- **Review:** inspect editorial checks, jump to unfinished fields, and compare the resume with a job description. Each role keeps its own job description. Keyword matching is a local heuristic, not an employer's ATS score or a hiring prediction. A matching keyword, a number in a bullet, or a high score is not evidence that a claim is true. Review every template claim before applying.
- **Versions:** save up to 12 named restore points per role, including the document, job description, and layout. Use company/job names to distinguish applications. Download a JSON backup for each role you use; it includes that role's draft, saved versions, and layout, not every role in the workspace. Restoring a new-format backup replaces that role's draft and saved versions after confirmation. Original document-only JSON backups are still supported.
- **Undo/redo:** the toolbar and Ctrl/Cmd+Z or Ctrl/Cmd+Shift+Z restore document changes during the current session, including structural edits and resets. The history keeps up to 80 content states and resets when switching roles or reloading. Layout-only changes and deletion of saved versions are not covered by content undo. Text inputs retain their browser-native undo shortcuts.
- **Export PDF:** review unfinished-field warnings, then choose Save as PDF in the browser print dialog. Select the matching paper size, use default margins and 100% scale, and turn off browser headers/footers. Confirm page breaks in print preview. Export remains selectable text rather than a screenshot. Text download/copy is available in Versions for application forms.
- **Mobile:** switch between Editor and Resume. Fit gives a page overview; use 100% zoom and scroll within the preview for detailed inline editing.

Resume data stays in local browser storage. It is not encrypted, uploaded, or synced. Changing the browser, local file location, or website origin may separate your saved drafts; clearing browser data can delete them. Save-status warnings mean your changes may exist only in the open tab. Download a JSON backup before leaving if storage is unavailable. A requested download is not proof that the file was saved: check your Downloads folder. Do not commit personal backup files to a public repository.

Browser checks cover editing/form synchronization, undo/redo, keyboard entry reordering, empty-section recovery, role-specific job descriptions, version restore, JSON round-trip, malformed-backup rejection, storage-failure warnings, responsive layouts from 320px to 1440px, and print-media styling. Actual PDF pagination and physical-device touch/keyboard behavior still need confirmation in your chosen browser. Saved versions and downloaded backups are the recovery mechanisms; this is not a cloud document service.

For stronger resumes, replace every bracketed placeholder with verified information, keep a master version before tailoring for an application, and prioritize the most relevant accomplishments. Quantify results only where you have evidence; remove claims or skills you cannot substantiate. Match terminology naturally to the job description rather than adding unrelated keywords to increase a score.