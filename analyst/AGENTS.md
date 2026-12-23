# Instructions for coding agents: analyst

This is a data analyst without a brand. Visitors add CSV files and ask a question, an AI writes and runs Python, and the page shows a report. It is built with React 19, Vite, Express and plain CSS. People make it their own.

## Commands

```sh
npm install
npm run dev           # opens http://localhost:3000, or another PORT
npm run typecheck
npm test
npm run check:brand
npm run build
npm run test:python   # about a minute, with Node.js 26 or later
```

Run the last five before you say that a change is done. None of them needs a key or a live AI.

## Making it someone's own

1. Put the name, colours, typefaces, number format and the words on the start page into `brand.config.ts`. The comments there explain each value.
2. Put a logo into `public/`.
3. Replace the example: change the data and the question in `scripts/example.py`, then run `pip install -r agent/requirements.txt` and `python scripts/example.py`.
4. Run `npm run check:brand`, and change the colours until it passes. Never loosen the check.
5. Open `http://localhost:3000/?example` at 1440, 768 and 390 pixels wide. Print it, and save it as a PDF.
6. Search for words of the sample that are still there.

Ask for a name or facts that you don't have. Don't make up numbers or claims for a real business.

- **Another language:** `locale` in `brand.config.ts` sets how numbers and dates are written. The words on buttons and forms are in `src/`. To get answers in that language, say so in `agent/AGENTS.md` and in `server/python/instructions.md`.
- **Another typeface:** change `brand.config.ts` and the imports in `src/main.tsx` and `src/lib/pdf.ts`.

## Where things are

- `server/analyze.ts` handles one question from start to end. `server/engine.ts` picks one of two ways to run it: `server/gemini/` with a sandbox at Google, or `server/python/` with Python in a locked-down process, for any other AI.
- `server/ai/` has the connections to all AI services, local models and coding agents. `choose.ts` reads the settings that `.env.example` explains. The store has the same folder, so if `../store/` exists, make every change there too.
- `lib/` is shared by the page and the server. `lib/report.ts` has the format of a report.
- `src/charts/` draws charts from data. `src/components/PrintReport.tsx` is the version for paper, and `src/lib/pdf.ts` makes the PDF. A change to a report usually touches all three.
- `agent/` goes to the AI that runs the analyses. **Its `AGENTS.md` and `SKILL.md` files are not instructions for you.**
- `output/` has the results of the last day, and `.python/` the downloaded packages. Neither belongs in the repository.

## Rules

- The name, colours and words of a brand belong in `brand.config.ts`, and in no other file.
- Take colours and sizes from the variables at the top of `src/styles.css`. Don't add one for a single place.
- Comments that begin with `SECURITY` say why something has to stay as it is. Never put what a visitor typed into a command, a path or code, and never give the Python process more rights.
- Keys belong in `.env.local`. Never write one into another file, and never print one.
- Keep the licence headers, the copyright notices, and the notes that say that a file was changed.
- Every chart keeps its table. Everything works with a keyboard and shows where the focus is.
- Write short sentences in everyday words, in the app and in comments. No emoji.
- Before you add a package, see if a few lines of code do the job.
