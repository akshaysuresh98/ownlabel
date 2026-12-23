# Instructions for coding agents: store

This is a shop front without a brand, built with React 19, Vite, Express and plain CSS. People make it their own.

## Commands

```sh
npm install
npm run dev           # opens http://localhost:3000, or another PORT
npm run typecheck
npm test
npm run check:brand
npm run build
```

Run the last four before you say that a change is done. None of them needs a key or a live AI.

## Making it someone's own

1. Put the name, colours, typeface, language, currency and the words at the top of the home page into `brand.config.ts`. The comments there explain each value.
2. Replace the products, the articles and the section about the back of the box in `content/`.
3. Put a logo and photos into a new folder named `public/`.
4. Run `npm run check:brand`, and change the colours until it passes. Never loosen the check.
5. Look at the shop at 1440, 768 and 390 pixels wide.
6. Search for words of the sample that are still there.

Ask for a name, prices or facts that you don't have. Don't make up numbers, reviews or claims for a real business.

- **Other products:** use `photo` for a picture, or add a drawing to `src/art/ProductArt.tsx` and its name to `ArtName` in `content/catalog.ts`. For other categories, change `Category` there.
- **Another language:** `locale` in `brand.config.ts` sets how prices and dates are written. The words on buttons and forms are in `src/`.
- **Another typeface:** change `fontFamily` in `brand.config.ts` and the import at the top of `src/main.tsx`.
- **Payment:** the fields in `src/pages/CheckoutPage.tsx` are switched off on purpose. Only replace them with the form of a payment provider. Card details must never reach this server.

## Where things are

- `server.ts` starts the server. `server/assistant.ts` has what the assistant is told.
- `server/ai/` has the connections to all AI services, local models and coding agents. `choose.ts` reads the settings that `.env.example` explains. The analyst has the same folder, so if `../analyst/` exists, make every change there too.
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
