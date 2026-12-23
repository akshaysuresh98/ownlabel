# Analyst

Add a CSV file, ask a question, and get an answer with charts, tables and next steps. An AI writes the Python for it, runs it, and explains what it found.

![The start page: on the left, places for a file and a question. On the right, an example with a table, an answer and a line chart.](docs/start.png)

![The charts of a report, its print version, and the report on a phone](docs/inside.png)

## What is in it

- Suggested questions that use the columns of your file
- An answer in plain words, with findings, charts, tables and recommendations
- Every step of the work, with its code and output
- Follow-up questions about the same data
- The report as a PDF, on paper, or as JSON
- An example report that opens without a key

You can add up to 20 files of 1 MB each. Larger files come from Google Cloud Storage.

## Start

You need [Node.js](https://nodejs.org) 22 or later, and Node.js 26 or later for any AI other than Gemini.

```sh
npm install
npm run dev
```

Open http://localhost:3000. To ask about your own data, copy `.env.example` to `.env.local`, fill in one of the choices in it, and restart the server.

## Choose an AI

| | Gemini | Any other AI |
|---|---|---|
| Where the Python runs | In a sandbox at Google | On this server, in a locked-down process |
| Node.js | 22 or later | 26 or later |
| What the AI gets | Your files and your question | Your question, a description of each column, a few example rows, and what the analysis prints |
| Memory on this server | Very little | About 400 MB for each analysis, and at most three at once |

"Any other AI" is Claude, OpenAI, Grok, a local model, any service with the Chat Completions API, or a coding agent on your computer: Claude Code, Codex, Gemini CLI or Grok Build. For these, the server downloads pandas, NumPy and Matplotlib once (17 MB, into `.python/`), and SciPy, scikit-learn or statsmodels when an analysis first uses them. It checks each download against its published checksum.

Gemini's models can also work with Python on this server. Use Google's address for the Chat Completions API:

```sh
AI_PROVIDER=compatible
AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
AI_MODEL=            # the name of a Gemini model
AI_API_KEY=          # your Gemini key
```

## Make it yours

`brand.config.ts` has the name, the logo, the colours of the page and the charts, the typefaces, the way numbers and dates are written, the words on the start page, and the notice about where the data goes. The charts that the Python draws and the PDF use the same colours. Logos go into `public/`.

After changing colours, run `npm run check:brand`. It tells you if any text would be hard to read, or if two chart colours are too alike.

The words on buttons and forms are in `src/`. What the AI is told is in `agent/` for Gemini and in `server/python/instructions.md` for every other AI.

A coding agent can do all of this for you. It finds its instructions in `AGENTS.md`.

The example is about an invented bakery. To make your own, change `scripts/example.py` and run it:

```sh
pip install -r agent/requirements.txt
python scripts/example.py
```

## Before you put it online

- **There is no sign-in.** Anyone who can open the page can use your AI account. Set `DAILY_QUOTA_LIMIT` to limit the analyses in a day, or put the app behind a sign-in of your own.
- **The Python comes from an AI, and visitors influence it.** On this server, it runs in WebAssembly, inside a process without a network, without keys, without other programs, and without any files except the Python packages. That is a strong barrier, but it was not built to hold back determined attackers. For a public site, use Gemini, or run the server in a container that has nothing else in it.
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
| `npm run typecheck` | Checks the types |
| `npm test` | Runs the tests, without a key or a network |
| `npm run test:python` | Tests the locked-down Python. Takes about a minute, and downloads the packages the first time |
| `npm run check:brand` | Checks that all text is readable and all charts are clear in your colours |

Licence: [Apache-2.0](LICENSE)
