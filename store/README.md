# Store

A shop front without a brand. Every product is a box on a shelf, drawn in your colours and at its true size next to the others, with a price ticket below it.

![The home page: six boxes of different sizes on a dark blue shelf, each with a price ticket](docs/home.png)

![The back of a box with what is inside, the cart with two products, and the home page on a phone](docs/inside.png)

## What is in it

- A home page with the shelf, a range that visitors can filter, a section about the materials, and a journal
- A page for each product, where the box turns around to show what is inside, what it is made of and how to use it
- A cart that is still there on the next visit
- An assistant that knows your products, with Claude behind it
- A newsletter form that sends addresses to a service of yours

There is no payment yet. The checkout is a finished layout with its fields switched off, ready for you to connect to a payment provider in `src/pages/CheckoutPage.tsx`.

## Start

Ask Claude Code to install this app. It finds the steps in `CLAUDE.md`, and also becomes the shop's assistant, without a key.

To do it by hand, you need [Node.js](https://nodejs.org) 22.18 or later.

```sh
npm install
npm run dev
```

Open http://localhost:3000. Everything except the assistant works right away.

## Make it yours

| To change | Open |
|---|---|
| The name, logo, colours, typeface, language, currency, newsletter, assistant, and the words at the top of the home page | `brand.config.ts` |
| The products, with their prices, sizes and boxes | `content/catalog.ts` |
| The articles in the journal | `content/journal.ts` |
| The section about what is on the back of the box | `content/about.ts` |
| The drawings on the boxes and articles | `src/art/` |

- Logos and photos go into a folder named `public/`. A product with a `photo` shows it in place of its drawing.
- The colours in `brand.config.ts` have names, such as `sky` or `red`. Products refer to these names, so changing a colour there changes it everywhere.
- The words on buttons and forms are in `src/`. Change them there for a shop in another language.

After changing colours, run `npm run check:brand`. It tells you if any text would be hard to read.

Claude Code can do all of this for you.

## The assistant

Copy `.env.example` to `.env.local` and fill in one of the two choices in it. Run `npm run check:ai` to see if Claude answers, and restart the server.

- **Claude Code on your computer** answers with the account that it is signed in to. That is for your own use, so the shop then opens only on your computer.
- **Claude's API** needs a key, and you pay for each answer. Take it for a shop that has customers.

With each question, the assistant gets your product list and the voice that you describe in `brand.config.ts`. A visitor can ask 20 questions a minute. With the API, the assistant answers 200 questions a day for all visitors together, and starts again at midnight UTC or when the server restarts. Set `DAILY_QUOTA_LIMIT` to another number to change that. If a safety check declines a question, the assistant says so. To do without the assistant, set `assistant.enabled` to `false`.

## Put it online

```sh
npm ci
npm run build
npm start
```

This runs on any host with Node.js. Give the host your `ANTHROPIC_API_KEY` as an environment variable, and keep it out of the code. `PORT` sets the port. Behind a proxy, which most hosts have, set `TRUST_PROXY=1`, so that the limit for questions counts each visitor and not the proxy.

Without the assistant, the shop needs no server at all. Build it, and put `dist/client` on any host for static files. The host has to answer unknown addresses with `index.html`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Runs the shop and shows your changes right away |
| `npm run build` | Builds the pages and the server into `dist/` |
| `npm start` | Runs what was built |
| `npm run check:ai` | Asks the assistant one question, to see if Claude answers |
| `npm run typecheck` | Checks the types |
| `npm test` | Runs the tests, without Claude or a network |
| `npm run check:brand` | Checks that all text is readable in your colours |

Licence: [Apache-2.0](LICENSE)
