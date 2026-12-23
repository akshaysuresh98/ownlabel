# Instructions for coding agents

This repository has three separate web apps without a brand. People take one and make it their own.

| Folder | What it is | Built with | `npm run dev` opens |
|---|---|---|---|
| `store/` | A shop front with an AI assistant | React 19, Express, plain CSS | http://localhost:3000 |
| `analyst/` | CSV files and a question in, a report out | React 19, Express, plain CSS, Python in a sandbox | http://localhost:3000 |
| `report/` | Survey results as one HTML file | TypeScript and Vite, without a framework | http://localhost:5173 |

**Before you work on an app, read the `AGENTS.md` in its folder.** It has the commands, the steps for a new brand, and where things are.

- There is no package at the root. Run `npm` inside the folder of an app.
- Each app has to work without the rest of the repository, so never import from one folder into another.
- `store/server/ai/` and `analyst/server/ai/` have to be the same, so change both. GitHub compares them.
- To run the store and the analyst at the same time, set `PORT` to another number for one of them.
- Keep the READMEs true. When you change a command, a setting or a file that one of them names, change the README too.
