# ownlabel

Three finished web apps to publish under your own name: a store, a data analyst and an interactive report. Claude Code installs the one you want, puts your brand on it, and does the thinking inside it.

![Three boxes on a shelf, labelled Store, Analyst and Report. Each has a picture of the app and a place for your name.](docs/cover.png)

| App | What it does | Does it need Claude? |
|---|---|---|
| [Store](store/) | A shop front with product pages, a cart, a journal, and an assistant that answers questions about the products | Only for the assistant |
| [Analyst](analyst/) | You add CSV files and ask a question. It answers with charts, tables and findings, and saves them as a PDF | Yes. The example report opens without it |
| [Report](report/) | Turns the results of a survey into one interactive page, in a single HTML file | No |

Each folder is a complete app with its own packages. Take the one you need and leave the rest.

## Start with Claude Code

[Fork this repository](https://github.com/akshaysuresh98/ownlabel/fork). Then open [Claude Code](https://claude.com/product/claude-code) on your computer and paste this, with your own name in the address:

> Clone https://github.com/YOUR-NAME/ownlabel, read its CLAUDE.md, and install the store for me.

Claude installs the app, connects it to itself, tests the connection, and gives you an address to open. From then on, the app is the screen and Claude does the thinking, with the account that you are signed in to. You don't need a key. For the other two apps, write "the analyst" or "the report".

Then tell Claude what the app should become:

> Turn this into a shop for a pottery called Kiln. Dark green ink, five products, prices in euros.

![A shop named Kiln. A mug, a bowl, a plate, a vase and a teapot stand on a shelf as coloured boxes, with prices in euros.](docs/kiln.png)

This is what Claude Code made of it in about five minutes, drawings included. A second sentence corrected the vase. The pots and prices are made up, and Claude says so in its answer.

For the report, you could write:

> The answers to our survey are in survey.csv. Turn them into the report, with our name and our orange.

Each app has a `CLAUDE.md` that says how to set it up, what to change for a new brand, and which checks to run. Claude Code reads it by itself.

## Start by hand

You need [Node.js](https://nodejs.org) 22.18 or later, and 26 or later for the analyst.

```sh
git clone https://github.com/akshaysuresh98/ownlabel.git
cd ownlabel/store        # or ownlabel/analyst, or ownlabel/report
npm install
npm run dev
```

The store and the analyst open at http://localhost:3000, and the report at http://localhost:5173. You can look around all three without Claude.

To begin a project with only one of them, copy its folder:

```sh
npx giget@3.3.2 gh:akshaysuresh98/ownlabel/store my-shop
```

## Make it yours

Everything that says whose app it is sits in `brand.config.ts`: the name, the logo, the colours, the typeface, and how numbers and dates are written. Products, articles, survey questions and numbers are in `content/`.

After changing colours, run `npm run check:brand`. It tells you if any text would be hard to read.

![Six screens. The top row shows the three apps as they come. The bottom row shows them as Your shop, Your data and Your survey, in other colours.](docs/brands.png)

Both rows are the same code. In the bottom row, only `brand.config.ts` is different.

## Connect Claude

The store's assistant and the analyst can reach Claude in two ways. Claude Code sets up the first one when it installs the app. To do it by hand, copy `.env.example` to `.env.local`, fill in one of the two, and restart the server.

| Way | For whom | What to fill in |
|---|---|---|
| Claude Code on your computer | Only you. The app uses the account that Claude Code is signed in to, and opens on no other computer | `AI_PROVIDER=claude-code` |
| Claude's API | Everyone who can open your site. You pay for each answer | `ANTHROPIC_API_KEY=` and [your key](https://platform.claude.com/settings/keys) |

`npm run check:ai` asks Claude a real question the way that you filled in, and tells you if it works. To try the other way, change `.env.local` and run it again. With the API, each run costs a little. `AI_MODEL` picks another model than the usual one. To use the API without making a key, write `AI_PROVIDER=claude` and sign in:

```sh
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

Good to know:

- **The analyst runs Python that Claude writes.** It does that on your computer or server, in a locked-down process with a limit on time and memory. [What that means for a public site](analyst/README.md#before-you-put-it-online)
- **Claude Opus 5.6 is the usual model for the API**, as `claude-opus-5-6`. It needs an Anthropic account that keeps data for 30 days.
- **If a safety check declines a question, the app says so.** It does not pass the question on to another model.
- **With the API, each app has a daily limit.** The store answers 200 questions and the analyst 50, for all visitors together. `DAILY_QUOTA_LIMIT` changes that.
- **Claude Code has been tried with a live account.** The API has only been tested against a stand-in that answers like it. If it gives you trouble, please open an issue.

## Check your changes

```sh
npm run typecheck
npm test
npm run check:brand
npm run build
```

None of these asks Claude anything. GitHub runs them for each pull request and each push to `main`.

## Licence

[Apache-2.0](LICENSE). You can use these apps for your own work and for clients, change them, and sell what you make. Keep the licence with the code, and leave the copyright notices in the files that have one. The typefaces come with the SIL Open Font License.

All products, sales and survey numbers in the samples are invented.
