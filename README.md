# ownlabel

Three finished web apps to publish under your own name: a store, a data analyst and an interactive report. Change one file in each, and it carries your brand.

![Three boxes on a shelf, labelled Store, Analyst and Report. Each has a picture of the app and a place for your name.](docs/cover.png)

| App | What it does | Does it need an AI? |
|---|---|---|
| [Store](store/) | A shop front with product pages, a cart, a journal, and an assistant that answers questions about the products | Only for the assistant |
| [Analyst](analyst/) | You add CSV files and ask a question. It answers with charts, tables and findings, and saves them as a PDF | Yes. The example report opens without one |
| [Report](report/) | Turns the results of a survey into one interactive page, in a single HTML file | No |

Each folder is a complete app with its own packages. Take the one you need and leave the rest.

## Start

You need [Node.js](https://nodejs.org) 22.18 or later.

```sh
git clone https://github.com/akshaysuresh98/ownlabel.git
cd ownlabel/store        # or ownlabel/analyst, or ownlabel/report
npm install
npm run dev
```

The store and the analyst open at http://localhost:3000, and the report at http://localhost:5173. You can look around all three without a key.

To begin a project with only one of them, copy its folder:

```sh
npx giget@latest gh:akshaysuresh98/ownlabel/store my-shop
```

## Make it yours

Everything that says whose app it is sits in `brand.config.ts`: the name, the logo, the colours, the typeface, and how numbers and dates are written. Products, articles, survey questions and numbers are in `content/`.

After changing colours, run `npm run check:brand`. It tells you if any text would be hard to read.

![Six screens. The top row shows the three apps as they come. The bottom row shows them as Your shop, Your data and Your survey, in other colours.](docs/brands.png)

Both rows are the same code. In the bottom row, only `brand.config.ts` is different.

## Choose an AI

The store's assistant and the analyst work with the AI that you already have. Copy `.env.example` to `.env.local`, fill in one of these, and restart the server:

| AI | What to fill in |
|---|---|
| Gemini | `GEMINI_API_KEY` |
| Claude | `ANTHROPIC_API_KEY`, or `AI_PROVIDER=claude` if you sign in as shown below |
| ChatGPT's models, from OpenAI | `OPENAI_API_KEY` |
| Grok | `XAI_API_KEY` |
| Claude Code, Codex, Gemini CLI or Grok Build on your computer | `AI_PROVIDER=claude-code`, `codex`, `gemini-cli` or `grok-build` |
| Ollama, LM Studio, vLLM, OpenRouter, Mistral, DeepSeek, Groq, and anything else with the Chat Completions API | `AI_BASE_URL` and `AI_MODEL`, and `AI_API_KEY` if it wants a key |
| Any other program that reads a question and prints an answer | `AI_PROVIDER=command` and `AI_COMMAND` |

`AI_MODEL` picks another model than the usual one. To use Claude without making a key, sign in first:

```sh
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

Good to know before you choose:

- **A coding agent is for your own use.** It works with the account that you are signed in to, so you don't need a key. For a site that other people use, take an API key. Grok Build also adds your own rules and skills to each question.
- **The analyst runs Python that the AI writes.** With Gemini, that happens in a sandbox at Google. With every other AI, it happens on your server, which then needs Node.js 26 or later. [What that means for a public site](analyst/README.md#before-you-put-it-online)
- **Claude Opus 5.6 is the usual Claude model.** It needs an Anthropic account that keeps data for 30 days. If a safety check declines a question, another Claude model answers it.
- **No connection has been tried with a live account yet.** All of them were tested against stand-ins that answer like the real services, and the four coding agents with their real programs. If one gives you trouble, please open an issue.

## Work on it with a coding agent

Each app has an `AGENTS.md`. It tells a coding agent where things are, what to change for a new brand, and which checks to run. Codex, Grok Build, Cursor, GitHub Copilot and many others read it by themselves. Claude Code and Gemini CLI get to it through `CLAUDE.md` and `GEMINI.md`. So open the folder of an app in your agent, and simply ask:

> Turn this into a shop for a pottery called Kiln. Dark green ink, five products, prices in euros.

## Check your changes

```sh
npm run typecheck
npm test
npm run check:brand
npm run build
```

None of these needs a key. GitHub runs them for every push, on Node.js 22 and 26.

## Licence

[Apache-2.0](LICENSE). You can use these apps for your own work and for clients, change them, and sell what you make. Keep the licence with the code, and leave the copyright notices in the files that have one. The typefaces come with the SIL Open Font License.

All products, sales and survey numbers in the samples are invented.
