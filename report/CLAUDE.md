# Instructions for Claude Code: report

This is an interactive report without a brand. It shows the results of a survey and builds into a single HTML file. It is written in TypeScript with Vite and has no framework. People make it their own.

## Setting it up

When someone asks you to install, start or build this app, do these steps for them.

1. Check that `node --version` is 22.18 or later.
2. Run `npm install`. It uses the internet, so if you work in a sandbox, ask to run it outside.
3. Run `npm run dev` in the background and leave it running. Check that the page answers, and give them the address. Tell them how to start it again another day: with `npm run dev` in this folder, or by asking you.

The finished report works without you. You are the one who turns their results into it, so ask for the results, and go on with "Making it someone's own". If you work in the cloud, they can't open what you started. Give them the built file, `dist/index.html`, instead.

## Commands

```sh
npm install
npm run dev           # opens http://localhost:5173
npm run typecheck
npm test
npm run check:brand
npm run check:data
npm run build         # writes dist/index.html
```

Run the last five before you say that a change is done.

## Making it someone's own

1. Put the name, colour themes, typefaces, language and footer into `brand.config.ts`. The comments there explain each value. The first theme is the default.
2. Put the numbers into `content/data.ts`, and run `npm run check:data`. It finds shares that don't add up and lists that don't fit together.
3. Put the words into `content/report.ts`. Each headline says what its chart shows, so check it against the numbers.
4. Change `order` in `content/report.ts` to leave out sections or to move them. Use the sections whose charts fit the questions, whatever they are called in the sample, and give them new names and words. Empty the lists of a section that you left out. Empty `adoption` too if the survey was held only once, because the wall at the top shows those years.
5. When the numbers are real, set `notice` to `null`, and change `source` and the footer.
6. Run `npm run check:brand`, and change the colours until it passes. Never loosen the check.
7. Look at the report at 1440, 768 and 390 pixels wide, in each theme. Print it too.
8. Search for words of the sample that are still there.

Ask for numbers and facts that you don't have. Never make them up for a real survey.

- **Another language:** all words are in `content/report.ts`, also those on buttons. `locale` in `brand.config.ts` sets how numbers are written.
- **Another typeface:** change `brand.config.ts` and the two imports at the top of `src/styles.css`.
- **A logo:** put it into a new folder named `public/`. It becomes part of the HTML file.

## Where things are

- `page/` writes the whole page as HTML when the report is built, so it can be read without a script. `page/page.ts` has the sections and `page/charts.ts` the charts that are part of the HTML.
- `src/` has what happens in the browser. `src/charts/` has one file for each larger chart, and `switches.ts` for the smaller ones.
- `lib/` has the sums, formats and colours, with tests next to them.
- `vite.config.ts` puts everything into one file.

## Rules

- The name and colours of a brand belong in `brand.config.ts`, and words and numbers in `content/`.
- The colour of the signs has two uses only: signs, and showing where the reader is. Data is in the text colour, or in the four series colours.
- Never put text into the page as HTML. The `html` template in `lib/html.ts` makes it safe.
- Every chart keeps its table and its download. Everything works with a keyboard and shows where the focus is.
- Keep the licence headers.
- Write short sentences in everyday words, in the report and in comments. No emoji.
- Don't add a package. The report has none at run time.
