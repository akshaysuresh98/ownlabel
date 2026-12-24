# Instructions for Claude Code

This repository has three separate web apps without a brand. People ask you to install the one they want, and then to make it their own. The app is the screen, and you do the thinking.

| Folder | What it is | Built with | `npm run dev` opens |
|---|---|---|---|
| `store/` | A shop front with an assistant | React 19, Express, plain CSS | http://localhost:3000 |
| `analyst/` | CSV files and a question in, a report out | React 19, Express, plain CSS, Python in a locked-down process | http://localhost:3000 |
| `report/` | Survey results as one HTML file | TypeScript and Vite, without a framework | http://localhost:5173 |

## When someone asks you to install or build something

Do it for them, instead of explaining how.

1. Find out which app they want. If it isn't clear, ask.
2. Read the `CLAUDE.md` in the folder of that app and follow "Setting it up". At the end, the app runs on their computer. The store and the analyst then ask you for their answers, so nobody needs a key.
3. If they said what it is for, go on with "Making it someone's own" in the same file.

## Rules

- **Before you work on an app, read the `CLAUDE.md` in its folder.** It has the setup, the commands, the steps for a new brand, and where things are.
- There is no package at the root. Run `npm` inside the folder of an app.
- Each app has to work without the rest of the repository, so never import from one folder into another.
- `store/server/ai/` and `analyst/server/ai/` have to be the same, so change both. GitHub compares them.
- To run the store and the analyst at the same time, set `PORT` to another number for one of them.
- Keep the READMEs true. When you change a command, a setting or a file that one of them names, change the README too.
