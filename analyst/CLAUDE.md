# Instructions for Claude Code: analyst

This is a data analyst without a brand. Visitors add CSV files and ask a question, Claude writes and runs Python, and the page shows a report. It is built with React 19, Vite, Express and plain CSS. People make it their own.

## Setting it up

When someone asks you to install, start or build this app, do these steps for them. At the end, the app runs on their computer, and you do the analyses. They don't need a key.

1. Check that `node --version` is 26 or later. Versions 22 and 24 cannot keep the Python away from the network, so don't lower this.
2. Run `npm install`.
3. Connect the app to yourself: write the line `AI_PROVIDER=claude-code` into a new file named `.env.local`. If they gave you an API key, take the line for it from `.env.example` instead. If there is a `.env.local` already, keep what is in it.
4. Run `npm run check:ai`. It gives you one small analysis to do, and prints your answer or what is wrong. That takes a minute or two, and longer the first time, when it downloads Python packages (17 MB).
5. Run `npm run dev` in the background and leave it running. Check that the page answers, and give them the address. Tell them how to start it again another day: with `npm run dev` in this folder, or by asking you.

Good to know:

- Steps 2, 4 and 5 use the internet. If you work in a sandbox, ask to run them outside it.
- If the command `claude` isn't found in step 4, you are probably part of an editor or the desktop app. Offer to install Claude Code for the command line. They may have to sign in to it once.
- If step 4 says that Claude Code isn't signed in, they may be using it with an API key. Then write `AI_PROVIDER=claude` in place of the line from step 3.
- The app now works with their own account, so it opens only on this computer. A site for other people needs an API key instead.
- If you work in the cloud, they can't open what you started. Make the changes they want, and give them these steps for their own computer.

## Commands

```sh
npm install
npm run dev           # opens http://localhost:3000, or another PORT
npm run check:ai      # gives Claude one small analysis to do
npm run typecheck
npm test
npm run check:brand
npm run build
npm run test:python   # about a minute
```

Run the last five before you say that a change is done. None of them asks Claude anything.

## Making it someone's own

1. Put the name, colours, typefaces, number format and the words on the start page into `brand.config.ts`. The comments there explain each value.
2. Put a logo into `public/`.
3. Replace the example: change the data and the question in `scripts/example.py`, then run `pip install -r scripts/requirements.txt` and `python scripts/example.py`.
4. Run `npm run check:brand`, and change the colours until it passes. Never loosen the check.
5. Open `http://localhost:3000/?example` at 1440, 768 and 390 pixels wide. Print it, and save it as a PDF.
6. Search for words of the sample that are still there.

Don't stop when a fact is missing. Use values that fit what they said, so that they can see their app. In your answer, list what is made up and ask for the real facts. Never make up claims about a real business.

- **Another language:** `locale` in `brand.config.ts` sets how numbers and dates are written. The words on buttons and forms are in `src/`. To get answers in that language, say so in `server/python/instructions.md`.
- **Another typeface:** change `brand.config.ts` and the imports in `src/main.tsx` and `src/lib/pdf.ts`.

## Where things are

- `server/analyze.ts` handles one question from start to end. `server/python/` runs it: `engine.ts` talks to Claude, `session.ts` and `worker.mjs` run the code in a locked-down process with limits on time, memory, output and files, and `make_chart.py` and `build_report.py` make the pictures and the report. **`instructions.md` there is for the Claude that does an analysis, not for you.**
- `server/ai/` has the two connections to Claude: `claude-code.ts` for Claude Code on this computer, and `claude.ts` for the API. `choose.ts` reads the settings that `.env.example` explains. The store has the same folder, so if `../store/` exists, make every change there too.
- `lib/` is shared by the page and the server. `lib/report.ts` has the format of a report.
- `src/charts/` draws charts from data. `src/components/PrintReport.tsx` is the version for paper, and `src/lib/pdf.ts` makes the PDF. A change to a report usually touches all three.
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
