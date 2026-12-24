# Report

The results of a survey as one interactive page. It builds into a single HTML file of about 300 kB, which works on any host, as an attachment, or opened from a folder.

![The first section: a headline over a wall of 412 squares, in which more than half are filled](docs/start.png)

![Four more sections, with arrows, columns, a heatmap and a hundred squares](docs/inside.png)

## What is in it

- Ten sections, each with a headline and a chart that can be sorted, filtered or explored
- The numbers behind every chart as a table, and as a CSV file to download
- Seven colour themes, which readers can switch between
- A layout for phones and one for paper
- Keys for reading: J and K for the next and the previous section, and the numbers for a certain one
- Text and tables that are there without JavaScript

## Start

Ask Claude Code to install this app and to turn your results into the report. It finds the steps in `CLAUDE.md`.

To do it by hand, you need [Node.js](https://nodejs.org) 22.18 or later.

```sh
npm install
npm run dev
```

Open http://localhost:5173.

## Make it yours

| To change | Open |
|---|---|
| The name, logo, colour themes, typefaces, language and footer | `brand.config.ts` |
| Every word, and which sections there are | `content/report.ts` |
| Every number | `content/data.ts` |

- The first theme in `brand.config.ts` is the one that readers see first. With only one theme, the button for colours goes away.
- To leave out a section or to move it, change the list named `order` in `content/report.ts`. The numbers, the bar at the top and the directory follow. A section that you left out needs no data, so its lists in `content/data.ts` can be empty.
- If your survey was held only once, empty the list named `adoption`. The wall of squares then shows no years.
- Each headline says what its chart shows, so change the two together.
- Once the numbers are real, set `notice` in `content/report.ts` to `null`, and change `source` and the footer.
- A logo goes into a folder named `public/`. It becomes part of the HTML file.

Then run the two checks:

```sh
npm run check:brand   # text that is hard to read, and chart colours that are too alike
npm run check:data    # shares that don't add up to 100, groups that don't add up to the total, and other slips
```

Claude Code can do all of this for you.

## Put it online

```sh
npm run build
```

Everything is in `dist/index.html`: the page, the styles, the script and the typefaces. Put it anywhere, or send it to someone.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Shows the report and your changes right away |
| `npm run build` | Builds `dist/index.html` |
| `npm run preview` | Shows what was built |
| `npm run typecheck` | Checks the types |
| `npm test` | Runs the tests |
| `npm run check:brand` | Checks the colours of every theme |
| `npm run check:data` | Checks that the numbers fit together |

Licence: [Apache-2.0](LICENSE)
