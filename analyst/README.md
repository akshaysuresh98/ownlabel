# Analyst

Add a CSV file, ask a question, and get an answer with charts, tables and next steps. Claude writes the Python for it, runs it, and explains what it found.

![The start page: on the left, places for a file and a question. On the right, an example with a table, an answer and a line chart.](docs/start.png)

![The charts of a report, its print version, and the report on a phone](docs/inside.png)

## What is in it

- Suggested questions that use the columns of your file
- An answer in plain words, with findings, charts, tables and recommendations
- Every step of the work, with its code and output
- Follow-up questions about the same data
- The report as a PDF, on paper, or as JSON
- An example report that opens right away

You can add up to 20 files of 1 MB each. Larger files come from Google Cloud Storage, up to 200 MB each and 400 MB together.

## Start

Ask Claude Code to install this app. It finds the steps in `CLAUDE.md`, and also does the analyses, without a key.

To do it by hand, you need [Node.js](https://nodejs.org) 26 or later. The Python runs without a network, and older versions such as 22 and 24 have no way to take it away.

```sh
npm install
npm run dev
```

Open http://localhost:3000. To ask about your own data, copy `.env.example` to `.env.local` and fill in one of the two choices in it. Run `npm run check:ai`, which gives Claude a small analysis to do, and restart the server.

## How it works

There are two ways to reach Claude:

- **Claude Code on your computer** works with the account that it is signed in to. That is for your own use, so the app then opens only on your computer.
- **Claude's API** needs a key, and you pay for each analysis. Take it for a site that other people use.

Either way, the Python runs where the app runs, in a locked-down process, and your files stay there. Claude gets your question, a description of each column, a few example rows, and what the analysis prints.

An analysis usually takes about 400 MB of memory, and at most three run at once. Python gets no more than 2 GB, and each piece of code has 90 seconds. The first start downloads pandas, NumPy and Matplotlib (17 MB, into `.python/`). SciPy, scikit-learn and statsmodels follow when an analysis first uses them. The app checks each download against its published checksum.

## Make it yours

`brand.config.ts` has the name, the logo, the colours of the page and the charts, the typefaces, the way numbers and dates are written, the words on the start page, and the notice about where the data goes. The charts that the Python draws and the PDF use the same colours. Logos go into `public/`.

After changing colours, run `npm run check:brand`. It tells you if any text would be hard to read, or if two chart colours are too alike.

The words on buttons and forms are in `src/`. What Claude is told about its work is in `server/python/instructions.md`.

Claude Code can do all of this for you.

The example is about an invented bakery. To make your own, change `scripts/example.py` and run it:

```sh
pip install -r scripts/requirements.txt
python scripts/example.py
```

## Before you put it online

- **There is no sign-in.** Anyone who can open the page can run analyses that you pay for. With the API, the server runs 50 a day for everyone together, and 10 in ten minutes for each visitor. `DAILY_QUOTA_LIMIT` changes the first number. For a closed group, put the app behind a sign-in of your own.
- **Behind a proxy, set `TRUST_PROXY=1`.** Most hosts have one. Without this, all visitors look like one, and share the limit of ten.
- **The Python comes from Claude, and visitors influence it.** It runs in WebAssembly, inside a process without a network, without keys, without other programs, and without any files except the Python packages. Its time, its memory, its output and its files are limited too. That is a strong barrier, but it was not built to hold back determined attackers. For a public site, run the server in a container or a virtual machine that has nothing else in it. With Docker, start it with `--read-only`, `--cap-drop=ALL` and a limit such as `--memory=8g`, and give it two folders that it can write to: `output/` and `.python/`. Don't use `--network=none`, because the server has to reach Claude. The Python has no network either way.
- **The server keeps files for a day.** Charts, and the data behind follow-up questions, are in `output/`. Delete that folder to remove them sooner.
- **An analysis can take many minutes.** Choose a host that allows long requests and has a disk that the server can write to. Most hosts for serverless functions don't fit.

```sh
npm ci
npm run build
npm start
```

Give the host your settings as environment variables. `.env.example` explains them all, also those for Cloud Storage and for a server behind a proxy.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs the app and shows your changes right away |
| `npm run build` | Builds the pages and the server into `dist/` |
| `npm start` | Runs what was built |
| `npm run check:ai` | Runs one small analysis, to see if Claude can do the work |
| `npm run typecheck` | Checks the types |
| `npm test` | Runs the tests, without Claude or a network |
| `npm run test:python` | Tests the locked-down Python. Takes about a minute, and downloads the packages the first time |
| `npm run check:brand` | Checks that all text is readable and all charts are clear in your colours |

Licence: [Apache-2.0](LICENSE)
