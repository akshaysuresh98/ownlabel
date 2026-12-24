# Instructions for Claude Code: store

This is a shop front without a brand, built with React 19, Vite, Express and plain CSS. People make it their own.

## Setting it up

When someone asks you to install, start or build this app, do these steps for them. At the end, the shop runs on their computer, and you are its assistant. They don't need a key.

1. Check that `node --version` is 22.18 or later.
2. Run `npm install`.
3. Connect the shop to yourself: write the line `AI_PROVIDER=claude-code` into a new file named `.env.local`. If they gave you an API key, take the line for it from `.env.example` instead. If there is a `.env.local` already, keep what is in it.
4. Run `npm run check:ai`. It asks you a question about the products, and prints your answer or what is wrong.
5. Run `npm run dev` in the background and leave it running. Check that the page answers, and give them the address. Tell them how to start it again another day: with `npm run dev` in this folder, or by asking you.

Good to know:

- Steps 2, 4 and 5 use the internet. If you work in a sandbox, ask to run them outside it.
- If the command `claude` isn't found in step 4, you are probably part of an editor or the desktop app. Offer to install Claude Code for the command line. They may have to sign in to it once.
- If step 4 says that Claude Code isn't signed in, they may be using it with an API key. Then write `AI_PROVIDER=claude` in place of the line from step 3.
- The shop now works with their own account, so it opens only on this computer. A shop for customers needs an API key instead.
- If you work in the cloud, they can't open what you started. Make the changes they want, and give them these steps for their own computer.

## Commands

```sh
npm install
npm run dev           # opens http://localhost:3000, or another PORT
npm run check:ai      # asks Claude one question about the products
npm run typecheck
npm test
npm run check:brand
npm run build
```

Run the last four before you say that a change is done. None of them asks Claude anything.

## Making it someone's own

1. Put the name, colours, typeface, language, currency and the words at the top of the home page into `brand.config.ts`. The comments there explain each value.
2. Replace the products, the articles and the section about the back of the box in `content/`.
3. Put a logo and photos into a new folder named `public/`.
4. Run `npm run check:brand`, and change the colours until it passes. Never loosen the check.
5. Look at the shop at 1440, 768 and 390 pixels wide.
6. Search for words of the sample that are still there.

Don't stop when a fact is missing. Make up products, prices and texts that fit what they said, so that they can see their shop. Keep `checkoutNote` in `brand.config.ts`, which says that it is a sample. In your answer, list what is made up and ask for the real facts. Never make up reviews, awards, or anything about safety or health, such as "contains no lead".

- **Other products:** use `photo` for a picture, or add a drawing to `src/art/ProductArt.tsx` and its name to `ArtName` in `content/catalog.ts`. For other categories, change `Category` there.
- **Another language:** `locale` in `brand.config.ts` sets how prices and dates are written. The words on buttons and forms are in `src/`.
- **Another typeface:** change `fontFamily` in `brand.config.ts` and the import at the top of `src/main.tsx`.
- **Payment:** the fields in `src/pages/CheckoutPage.tsx` are switched off on purpose. Only replace them with the form of a payment provider. Card details must never reach this server.

## Where things are

- `server.ts` starts the server. `server/assistant.ts` has what the assistant is told.
- `server/ai/` has the two connections to Claude: `claude-code.ts` for Claude Code on this computer, and `claude.ts` for the API. `choose.ts` reads the settings that `.env.example` explains. The analyst has the same folder, so if `../analyst/` exists, make every change there too.
- `src/pages/` and `src/components/` make up the page. `src/art/` has the drawings. `src/lib/` has the cart, the addresses and the chat.
- `lib/` is shared by the page, the server and the build. `lib/theme.ts` turns the brand into CSS variables.

## Rules

- The name, colours and words of a brand belong in `brand.config.ts` and `content/`, and in no other file.
- Take colours and sizes from the variables at the top of `src/styles.css`. Don't add one for a single place.
- Comments that begin with `SECURITY` say why something has to stay as it is. Never put what a visitor typed into a command, a path or code.
- Keys belong in `.env.local`. Never write one into another file, and never print one.
- Keep the licence headers, the copyright notices, and the notes that say that a file was changed.
- Everything works with a keyboard, shows where the focus is, and stands still for people who prefer less motion.
- Write short sentences in everyday words, in the shop and in comments. No emoji.
- Before you add a package, see if a few lines of code do the job.
