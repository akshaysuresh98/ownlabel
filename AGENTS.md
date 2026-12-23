# Instructions for coding agents

This repository has three separate web apps without a brand. People take one and make it their own. Each folder has its own `package.json`, lockfile and README. There is no package at the root.

| Folder | What it is | Built with | `npm run dev` opens |
|---|---|---|---|
| `store/` | A shop front with an AI assistant | React 19, Express, plain CSS | http://localhost:3000 |
| `analyst/` | CSV files and a question in, a report out | React 19, Express, plain CSS, Python in a sandbox | http://localhost:3000 |
| `report/` | Survey results as one HTML file | TypeScript and Vite, without a framework | http://localhost:5173 |

## Commands

Run these inside the folder of the app, after `npm install`:

```sh
npm run typecheck
npm test
npm run check:brand
npm run build
```

`report/` also has `npm run check:data`. `analyst/` also has `npm run test:python`, which takes about a minute and needs Node.js 26 or later. To run the store and the analyst at the same time, set `PORT` to another number for one of them.

Run all checks of an app before you say that a change is done. None of them needs a key or a live AI.

## Making an app someone's own

1. Put the name, colours, typeface, language and currency into `brand.config.ts`. The comments there explain each value.
2. Replace the samples: `store/content/`, `report/content/`, and in the analyst `scripts/example.py`.
3. Put a logo and photos into `public/`. In `store/` and `report/`, create that folder first.
4. Run `npm run check:brand`, and change the colours until it passes. Never loosen the check.
5. In `report/`, run `npm run check:data` as well.
6. Look at the app at 1440, 768 and 390 pixels wide. Print the analyst and the report too.
7. Search for words of the sample that are still there.

Ask for a name, prices or facts that you don't have. Don't make up numbers, reviews or claims for a real business.

- **Another language:** `locale` in `brand.config.ts` sets how numbers and dates are written. All words of the report are in `content/report.ts`. In the store and the analyst, the words on buttons and forms are in `src/`.
- **New products in the store:** use `photo` for a picture, or add a drawing to `src/art/ProductArt.tsx` and its name to `ArtName` in `content/catalog.ts`.
- **Fewer sections in the report, or another order:** change `order` in `content/report.ts`.
- **Another typeface:** the comment next to it in `brand.config.ts` says which import to change with it.

## Where things are

**store/**

- `server.ts` starts the server. `server/assistant.ts` has what the assistant is told.
- `src/pages/` and `src/components/` make up the page, `src/art/` has the drawings, `src/lib/` has the cart, the addresses and the chat.
- `lib/` is shared by the page, the server and the build.

**analyst/**

- `server/analyze.ts` handles one question from start to end. `server/engine.ts` picks one of two ways to run it: `server/gemini/` with a sandbox at Google, or `server/python/` with Python in a locked-down process, for any other AI.
- `lib/` is shared by the page and the server. `lib/report.ts` has the format of a report.
- `src/charts/` draws charts from data. `src/components/PrintReport.tsx` is the version for paper, and `src/lib/pdf.ts` makes the PDF.
- `agent/` goes to the AI that runs the analyses.

**report/**

- `page/` writes the whole page as HTML when the report is built. `src/` has what happens in the browser, with one file for each larger chart in `src/charts/`.
- `lib/` has the sums, formats and colours, with tests next to them.

**In the store and the analyst**, `server/ai/` has the connections to all AI services, local models and coding agents. `choose.ts` reads the settings that `.env.example` explains.

## Rules

- `store/server/ai/` and `analyst/server/ai/` have to be the same, so change both. GitHub compares them.
- The names, colours and words of a brand belong in `brand.config.ts` and `content/`, and in no other file.
- Take colours and sizes from the variables at the top of `src/styles.css`. Don't add one for a single place.
- `analyst/agent/AGENTS.md` and the skills next to it are for the AI that runs the analyses. They are not instructions for you.
- Comments that begin with `SECURITY` say why something has to stay as it is. Never put what a visitor typed into a command, a path or code.
- Keys belong in `.env.local`. Never write one into another file, and never print one.
- Keep the licence headers, the copyright notices, and the notes that say that a file was changed.
- Every chart keeps its table. Everything works with a keyboard and shows where the focus is.
- Write short sentences in everyday words, in the apps and in comments. No emoji.
- Before you add a package, see if a few lines of code do the job.
