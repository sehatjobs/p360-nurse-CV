# P360 CV Builder

A People360 (P360) staff tool for nurse CVs. A recruiter uploads a candidate's CV in any format (PDF, Word .docx,
a photo or scan, or pasted text). Claude reads it and fills in a form that follows the **P360 nurse CV template**
(`public/P360_Nurse_CV_Template.docx`). The recruiter checks it next to the original, goes through the Call Guide
with the candidate (or sends one WhatsApp message for anything missing), and downloads the CV as Word or PDF:
`CV_Full Name.docx` / `.pdf`. Each finished CV is saved to Google Drive and a Google Sheet through Make.

**Sign in:** recruiters pick their name (Anis, Nadia, Fatin, Akhi, Santhya, Armand, Intern – edit `RECRUITERS` in
`src/data/options.ts`) and type the team passcode. The name goes in the sheet's "Converted by" column only, never on the CV.

**The CV follows the template exactly:** same sections in the same order (Personal, Passport, Educational,
Registration, Experience Summary, Others, Covid Vaccination Records, References, Declaration), the same labels, the
template's header logos and footer, Arial, and dates as `DD/MM/YYYY`. Every "Label : value" line has its colon in
one straight column (6 cm from the margin) in Word, PDF and the on-screen preview; long values wrap neatly under
themselves. Phone, e-mail and address are printed because the template has them (delete them in Word if needed).

**Never invent data.** The template's sample answers ("Malaysian", "Lifetime", "Pfizer", "No"…) are not copied:
a line stays blank until the CV or the candidate gives the answer. Dates the CV only gives in part are printed as
given (`03/2015`, `2015`), never padded. The only worked-out values are BMI (from height and weight) and course
duration in months (from the study dates). LJM / Lembaga Jururawat / MNB are written as "Malaysian Nursing Board",
the template's wording.

**Made before?** Every upload gets a fingerprint (SHA-256 of the file), saved in the sheet's "File hash" column.
When the same file is uploaded again, the app asks Make for the latest CV made from it and offers to use it.

**Employment gaps** over 6 months are counted from the nursing board registration date and asked about in the Call
Guide and the WhatsApp message. The candidate's explanation is saved in the sheet, never printed on the CV.

**Photo:** if the CV has a face photo, it is cut out and put in the template's photo box (PDFs and pictures: the AI
says where it is; Word files: the largest upright picture). Otherwise the template's empty photo box stays. The
recruiter can change or remove it.

## How it works

```
Browser ──(file + passcode)──▶ Netlify Edge Function /api/extract ──▶ Claude API (claude-opus-5-5)
   ▲                                  checks P360_PASSCODE,                structured JSON output
   │◀──────── streamed JSON ─────────  holds ANTHROPIC_API_KEY
   │
   ├─ workspace: CV preview | Call Guide / Fill-In Form / Original CV / Notes
   ├─ WhatsApp message for anything missing (+ gaps over 6 months)
   ├─ Word file: the real P360 template, its detail sections rewritten as borderless tables
   └──(row fields + .docx + original, multipart)──▶ Make "P360 CV Converter → Google Sheet"
                                                      → row in "P360 CV Converter – Submissions"
                                                      → both files in Drive "P360 – Converted CVs"
                                                      → links written back to the row, and returned to the app
```

- **The Claude key never reaches the browser.** It lives in the Netlify environment variable `ANTHROPIC_API_KEY`.
- **Staff only.** Every call needs the team passcode (`P360_PASSCODE`), checked by the Edge Function.
- **Make's 5 MB limit.** If an original is over 4.6 MB the CV is still saved and the app asks the recruiter to drop
  the original into the Drive folder by hand.

## Run it on your computer

Needs Node 20 or later.

```bash
npm install
ANTHROPIC_API_KEY=sk-ant-... P360_PASSCODE=anything npm run dev     # http://localhost:5173
```

```bash
npm run build      # type-check (app + edge function) and build into dist/
npm test           # conversion, call guide, edge function (fake Claude), Word and PDF checks
npm run lint
```

To click through without a Claude key: `npx tsx scripts/fake-claude.ts 8787`, then
`ANTHROPIC_BASE_URL=http://127.0.0.1:8787 ANTHROPIC_API_KEY=x P360_PASSCODE=test npm run dev`.

`npx tsx scripts/send-test-submission.ts <webhook url>` sends one fictional CV to Make, exactly as the app does
(delete the test row and the two test files afterwards).

## Deploy to Netlify

1. **Add new site → Import an existing project → GitHub → sehatjobs/p360-cv-builder**.
2. Leave the build settings (they come from `netlify.toml`) and click **Deploy**.
3. **Site configuration → Environment variables**, add `ANTHROPIC_API_KEY` (tick "Contains secret values") and
   `P360_PASSCODE`, then **Deploys → Trigger deploy**.
4. The Make webhook and Drive folder are already in `netlify.toml`.

## How it's organised

| Path | What it does |
| --- | --- |
| `netlify/lib/handler.ts` | Passcode check, Claude call (streaming, structured output), friendly errors |
| `src/extraction/spec.ts` | The JSON shape Claude must return, and its instructions |
| `src/extraction/toForm.ts` | Claude's answer → form, format checks, "Please check" flags |
| `src/extraction/photo.ts` | Cuts the candidate's photo out of the upload |
| `src/lib/cv.ts` | Form → CV lines in the template's order and wording (shared by Word, PDF and preview) |
| `src/lib/docxFill.ts` | Fills `public/P360_Nurse_CV_Template.docx` |
| `src/lib/pdfDoc.ts`, `src/lib/pdf.ts` | The PDF version (pdfmake; Liberation Sans / Arimo, Arial look-alikes under the SIL Open Font License) |
| `src/lib/callGuide.ts` | Call Guide questions (the unanswered ones are also the WhatsApp message, `src/lib/missing.ts`) |
| `src/lib/gaps.ts` | Employment gaps over 6 months from the registration date |
| `src/lib/webhook.ts`, `src/lib/lookup.ts` | Hand-off to Make; "made before" lookup |
| `src/steps/*` | The Fill-In Form steps |

## Google Sheet columns

Submitted at · Full name · Phone · Email · Date of birth · Nationality · Gender · Marital status · Children · Religion ·
Height · Weight · BMI · Permanent address · Languages · Passport · Education · Registration · Notice period ·
Total experience · Last position · Last employer · Employment · Others · Covid vaccination · References ·
Gaps over 6 months · Missing info · Recruiter notes · CV file · CV link · Original CV file · Converted by ·
All answers (JSON) · File hash.
