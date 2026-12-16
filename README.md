# ERD designer

A browser app for drawing entity-relationship diagrams and turning them into MySQL `CREATE TABLE` statements. The user interface is in Polish.

- Add tables to the canvas, rename them in place, and add, edit or delete columns: name, type, primary key, `UNIQUE`, `NOT NULL`.
- Draw relations between tables: one to one, one to many, many to many (generated as a join table) and inheritance. A child table gets its parent's columns except the primary key, and a parent can be made abstract.
- "Plik" → "Generuj sql" shows the SQL for the whole diagram. A diagram that would not be valid MySQL is reported instead: duplicate names, a table with no columns, a name over 64 characters, or a foreign key that does not point at a key.

It is an Angular 22 application (standalone, zoneless, signals) around [mxGraph](https://github.com/jgraph/mxgraph) 4.2.2, which draws the canvas.

## Requirements

- **Node 24.24.0**, the version in `erd-tool-app/.nvmrc`. With nvm: `nvm use`. Installing under any other version fails on purpose (`engineStrict`).
- **pnpm 12.29.0**, pinned in `package.json` (`packageManager`). Corepack, which comes with Node, runs that exact version: `corepack pnpm …`, or `corepack enable` once so that plain `pnpm` works.

## Getting started

Everything runs in `erd-tool-app/`:

```sh
cd erd-tool-app
nvm use
corepack pnpm install --frozen-lockfile
corepack pnpm start
```

`start` serves the app on http://localhost:4200.

## Scripts

| Script                 | What it does                                                                                                           |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `pnpm start`           | Development server with live reload.                                                                                   |
| `pnpm build`           | Production build into `dist/erd-tool-app/browser`.                                                                     |
| `pnpm test`            | Unit tests (Vitest, in jsdom with mxGraph loaded).                                                                     |
| `pnpm e2e`             | Builds, then runs the Playwright suite in Chromium against the build, served on 127.0.0.1:4300.                        |
| `pnpm lint`            | ESLint over the app and the tests, with type information.                                                              |
| `pnpm format`          | Formats the code with oxfmt. `pnpm format:check` only checks.                                                          |
| `pnpm e2e:screenshots` | Retakes the reference screenshots in `e2e/reference-screenshots/`. It overwrites them, so only run it to replace them. |

Playwright needs its browser once: `corepack pnpm exec playwright install chromium`.

## How the code is organised

Under `erd-tool-app/src/app`:

- `app.component.*`: the page: sidebar, canvas, the column side form (Signal Forms) and the SQL modal.
- `settings/`: configures mxGraph for ERD editing: what can be edited, labels, and what happens when a relation is drawn or a cell is removed.
- `menu/`: the canvas context menus.
- `model/`: what the canvas cells hold: `Table`, `Column`, `ForeignKey`, `Relation`.
- `sql/`: SQL generation. `readSchema` reads the diagram into plain data, `checkSchema` finds what MySQL would reject, and `generateSql` writes the SQL. The last two are pure functions with their own unit tests.
- `styles/`: how tables, columns and the four kinds of relation are drawn.
- `validator/`: the rules for table and column names, and their messages.

The Playwright tests in `erd-tool-app/e2e/` drive the real canvas. `e2e/tests/helpers.ts` explains how they find and drag things on it. The generated SQL is compared with the snapshots in `e2e/tests/__snapshots__/`.

## Conventions

The lint and formatter settings enforce most of these; the rest are kept by review.

- Exact dependency versions only, and a new release is installed only once it is 7 days old (`minimumReleaseAge` in `pnpm-workspace.yaml`).
- Code is indented with tabs, displayed 4 wide, and wrapped at 120 characters.
- No type assertions (`x as T`) and no non-null assertions (`x!`): values are checked at runtime instead.
- No method calls in templates: they read signals.
- Comments explain why, not what.
- Only `console.error` may log.

## Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request. The `checks` job runs lint, the format check, the unit tests and the build. The `e2e` job runs the Playwright suite and keeps its traces for 7 days when it fails.

## History

The app was written in Angular 11 and migrated to Angular 22 in stages. `erd-tool-app/MIGRATION_PLAN.md` records each stage, the decisions made on the way, and what was found.
