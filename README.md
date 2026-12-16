# ERD designer

A browser app for drawing entity-relationship diagrams and turning them into MySQL `CREATE TABLE` statements. The user interface is in Polish, with an English version at `/en/`; a link in the header switches between them.

- Add tables to the canvas, rename them in place, and add, edit or delete columns: name, type, primary key, `UNIQUE`, `NOT NULL`.
- Draw relations between tables: one to one, one to many, many to many (generated as a join table) and inheritance. A child table gets its parent's columns except the primary key, and a parent can be made abstract.
- "Plik" → "Generuj sql" shows the SQL for the whole diagram. A diagram that would not be valid MySQL is reported instead: duplicate names, a table with no columns, a name over 64 characters, or a foreign key that does not point at a key.

![Two tables, Book and Author, joined by a one-to-many relation on the canvas](docs/screenshots/diagram.png)

Clicking a column opens it in a side form:

![The side form editing Author's Email column: name, type, and the primary key, Unique and Not Null boxes](docs/screenshots/side-form.png)

The generated SQL:

![The SQL modal with CREATE TABLE statements for Author and Book and the foreign key between them](docs/screenshots/generated-sql.png)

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

`start` serves the Polish version on http://localhost:4200, and `start:en` the English one.

## Scripts

| Script                    | What it does                                                                                                           |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `pnpm start`              | Development server with live reload, in Polish.                                                                        |
| `pnpm start:en`           | The development server with the English version.                                                                       |
| `pnpm build`              | Production build of both languages into `dist/erd-tool-app/browser`, English in `en/`.                                 |
| `pnpm preview`            | Builds, then serves both languages on http://127.0.0.1:4301, as a real host would: Polish at `/`, English at `/en/`.   |
| `pnpm test`               | Unit tests (Vitest, in jsdom with mxGraph loaded).                                                                     |
| `pnpm e2e`                | Builds, then runs the Playwright suite in Chromium against the build, served on 127.0.0.1:4300.                        |
| `pnpm lint`               | ESLint over the app and the tests, with type information.                                                              |
| `pnpm format`             | Formats the code with oxfmt. `pnpm format:check` only checks.                                                          |
| `pnpm e2e:screenshots`    | Retakes the reference screenshots in `e2e/reference-screenshots/`. It overwrites them, so only run it to replace them. |
| `pnpm readme:screenshots` | Retakes the screenshots in this README, in `docs/screenshots/`. Build first (`pnpm build`).                            |
| `pnpm i18n:extract`       | Writes every marked text, in Polish, to `src/locale/messages.json`, to compare with the English file.                  |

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

## Languages

Polish is the source language: the texts are written in Polish in the code. `src/locale/messages.en.json` holds the English for each of them.

The development server serves one language at a time: `pnpm start` Polish, `pnpm start:en` English. Under it, the language link in the header leads back to the same language, because the other one is not being served. Use `pnpm preview` to try the link.

- **In a template,** mark the text with an `i18n` attribute and a custom ID: `<label i18n="@@sideForm.name">Nazwa kolumny</label>`, or `i18n-<attribute>` for an attribute such as `tooltip` or `alt`. Lint fails on unmarked text in a template.
- **In TypeScript,** write `` $localize`:@@check.emptyTable:Tabela ${name}:table: nie ma żadnej kolumny` ``. Name each placeholder, as `:table:` here, so the English can move it. Lint cannot see these, so every user-facing string in TypeScript has to be written this way by hand.
- **Then add the English** under the same ID in `messages.en.json`. The build fails while any ID has no English, and lists the missing ones. `pnpm i18n:extract` writes all the texts to `src/locale/messages.json`, which is not kept in git, to compare.

Keep an ID when you only change the wording. Give the text a new ID when its meaning changes, so the build asks for a new English text too.

## Design decisions

The reasons behind choices that the code alone does not explain.

**The app**

- **Translations are built in, not loaded** (`@angular/localize`). Each language is a separate build: Polish in the root of `dist/erd-tool-app/browser`, English in `en/`. The texts are compiled into each build, so there is nothing to load or look up at runtime, and the same mechanism covers templates and TypeScript, where most of this app's text is. The cost is that switching language loads the other build: the link in the header goes there and starts with an empty diagram.

- **The SQL is for MySQL.** The column types (`MEDIUMTEXT`, `TINYBLOB`), the reserved words and the 64-character limit on identifiers are MySQL's. Names typed by the user are limited to 63 characters. Generated names (`<key>_FK`, `<First>_<Second>` join tables) can be longer, so they are checked before the SQL is shown.
- **Problems are reported when the SQL is generated, as well as when a relation is drawn.** A diagram can become invalid after its relations exist, for example by renaming a table or changing a key. So `checkSchema` checks the whole diagram every time, and `generateSql` only ever sees a valid one.
- **Constraint names are `fk_<table>_<column>`.** They are the same on every run, so the output can be compared and tested. A repeated name gets `_2`, and a name over 64 characters is shortened and ends in a hash of the full name.
- **mxGraph is loaded as global scripts, not imported** (`scripts` in `angular.json`, assets copied to `assets/mxgraph`). That is how mxGraph 4 expects to run. Its types come from `@typed-mxgraph/typed-mxgraph` through `import type` in `src/mxgraph-globals.d.ts`, so no second copy of mxGraph enters the bundle. `src/test-setup.ts` creates the same globals for the unit tests.
- **The typings are patched** (`patches/`, applied by pnpm on install). The patch corrects four places where `@typed-mxgraph` declares less than mxGraph accepts, for example `addEdge` returning `null`. Each was checked against mxGraph's source.
- **Each relation edge has the named style of its kind** (`oneToManyRelation` and so on). The default edge style follows the relation type the user picks next, and is only used for the edge being drawn.
- **No zone.js.** mxGraph's event callbacks change what the page shows, outside anything Angular watches. Everything the template reads is therefore a signal or a `computed`, so Angular knows when to update. Development builds add an exhaustive no-changes check, which logs a console error for any binding that changed without a signal.

**Dependencies and installs**

- **Exact versions only, and nothing younger than 7 days.** `pnpm-workspace.yaml` sets `minimumReleaseAge` (7 days) and an empty `savePrefix`, so `pnpm add` also writes exact versions. A hijacked release is usually found and pulled within days. The cost is that updates, security fixes included, have to be made by hand.
- **Install scripts of dependencies do not run.** `allowBuilds` lists each package that has one, all set to `false`: the build and the tests work without them.
- **Node and pnpm are pinned exactly.** `engines` together with `engineStrict` makes an install under another Node version fail. `packageManager` pins pnpm by version and hash.
- **oxfmt is pinned to an exact 0.x version,** because a new 0.x release may format differently. Commits that only reformat are listed in `.git-blame-ignore-revs`; run `git config blame.ignoreRevsFile .git-blame-ignore-revs` once so that `git blame` skips them.

**Tests**

- **Playwright tests the production build,** served on 127.0.0.1:4300. The port avoids `ng serve`'s 4200, and the suite never reuses a server it did not start.
- **Tests find elements by role, label, text, id or `data-testid`, never by Bootstrap class names,** which change between Bootstrap and ngx-bootstrap versions. Where nothing else is stable, the template has a `data-testid`.
- **No retries.** A test that passes only on a second try is flaky, which is a bug in the app or the test. Under CI a stray `test.only` fails the run.

**Continuous integration**

- **Every action is pinned to a commit SHA,** with its release in a comment, and follows the same 7-day rule as npm packages. Permissions are read-only, and checkout does not keep credentials.

## Conventions

The lint and formatter settings enforce most of these; the rest are kept by review.

- Code is indented with tabs, displayed 4 wide, and wrapped at 120 characters.
- No type assertions (`x as T`) and no non-null assertions (`x!`): values are checked at runtime instead.
- No method calls in templates: they read signals.
- Comments explain why, not what.
- Only `console.error` may log.

## Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request. The `checks` job runs lint, the format check, the unit tests and the build. The `e2e` job runs the Playwright suite and keeps its traces for 7 days when it fails.
