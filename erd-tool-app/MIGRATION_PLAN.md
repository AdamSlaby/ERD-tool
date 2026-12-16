# Angular 11 → 22 migration plan

This plan is carried out over six separate implementer sessions (plus Session 1b, which was added later). Each session starts with no memory of the others, so everything a session needs is in this file. Read the whole file before starting, do only your session, and update the progress log at the bottom before you finish.

## Goal

Move the app from Angular 11 to Angular 22 with no change in behaviour, protected by Playwright tests that are written against the old app first. Then replace the dead tooling (TSLint, Karma, Protractor) with ESLint, oxfmt and Vitest, make the code pass full TypeScript strict mode with real types, move the component state to signals and drop zone.js, and finally check every change in continuous integration.

## The app in brief

- About 1,400 lines: one component ([src/app/app.component.ts](src/app/app.component.ts)), one directive, and plain TypeScript classes under [src/app](src/app).
- It is an ERD designer. The user adds tables to a canvas, edits columns in a side form, draws relations between tables, and generates SQL in a modal.
- The canvas is `mxgraph` 4.2.2. It is not imported as a module: [angular.json](angular.json) loads `src/config/mxgraph-config.js` and `node_modules/mxgraph/javascript/mxClient.js` as global scripts, and copies `node_modules/mxgraph/javascript/src` to `assets/mxgraph`. The code reaches it through `declare var mxSomething: any`.
- UI is `ngx-bootstrap` 6 (tooltip, accordion, buttons, dropdown, modal) with Bootstrap 4.0.0 CSS loaded from a CDN in [src/index.html](src/index.html), plus Font Awesome icons.
- UI text is Polish. Keep it as it is.
- There are no tests of any kind.

## Facts checked on 2026-12-15

- The current app installs and builds on Node 16.20.2 with `npm ci` and `npx ng build`. Output goes to `dist/erd-tool-app`.
- `nvm` has Node 16.20.2 (the default), 18.20.8 and 22.23.5. Load it with `source ~/.nvm/nvm.sh`.
- Angular CLI 22 requires Node `^22.22.3 || ^24.15.0 || >=26`, so Node 22.23.5 is enough.
- `@angular/build` 22.3 requires TypeScript `>=6.0 <6.1`. Do not install TypeScript 7.
- From Session 3 on, the project uses Node 24 (the user's choice on 2026-12-15). Node 22 support ends on 2027-04-30; Node 24 is the current long-term support release, supported until April 2028. The latest Node 24 is 24.24.0. It is not installed yet. Every tool in this plan accepts it: Angular CLI and `@angular/build` 22.3 (`^24.15.0`), Vitest 5, ESLint 10, oxfmt 0.83.0, Playwright 1.66.0 and pnpm.
- From Session 3 on, the package manager is pnpm (latest 12.29.0). corepack 0.36.0 comes with Node 22 under nvm. Dependencies that run install scripts today: `esbuild`, `lmdb`, `msgpackr-extract`, `@parcel/watcher`, and `fsevents` (macOS only). The e2e project has none.
- Latest versions and peer ranges:

| Package                            | Latest | Requires                                              |
| ---------------------------------- | ------ | ----------------------------------------------------- |
| `@angular/core`                    | 22.3.3 | `rxjs ^6.5.3 \|\| ^7.4.0`, `zone.js ~0.15 \|\| ~0.16` |
| `ngx-bootstrap`                    | 22.0.1 | Angular `^22.0.0`                                     |
| `@fortawesome/angular-fontawesome` | 5.1.0  | Angular `^22.0.0`                                     |
| `angular-eslint`                   | 22.8.0 | `eslint ^9 \|\| ^10`, `typescript-eslint ^8`          |
| `mxgraph`                          | 4.2.2  | nothing (abandoned, framework-independent)            |
| `@playwright/test`                 | 1.66.0 | —                                                     |
| `bootstrap`                        | 5.3.9  | —                                                     |
| `oxfmt`                            | 0.83.0 | Node `^20.19.0 \|\| >=22.12.0`                        |

## Rules for every session

- Work on the branch `angular-22`. Session 1 creates it from `master`. Never commit to `master`.
- Commit on the branch at the end of each numbered step. Do not push, merge or open a pull request unless the user asks.
- Another frontend project is being worked on in parallel on this machine. Switch Node only with `nvm use` inside your own shell; never run `nvm alias default` or install global npm packages. Do not use port 4200 for any server (use 4300), and stop only the processes you started.
- Do not change behaviour. Files under `src/app/model`, `src/app/logic`, `src/app/settings`, `src/app/menu`, `src/app/styles` and `src/app/validator/name-validator.ts` are ported as they are, apart from edits needed to compile. Session 3 may refactor them to satisfy its lint rules (parameter objects, an extracted method) and Session 4 changes their types; neither changes their logic.
- Never run `corepack enable`: it writes a `pnpm` shim into the Node folder under nvm, which the other project on this machine may share. Run pnpm as `corepack pnpm@12.29.0 …`. Install Node 24 with `nvm install 24.24.0`; that is per-user, and the no-`nvm alias default` rule still applies.
- No non-null assertions (`x!`, `field!: T`) and no type assertions (`x as T`; `as const` is fine). Initialise a value, allow `null` and check it, or check a value at runtime (`instanceof`, `typeof`). ESLint enforces both.
- Code and config comments give reasons only. Never write who decided something, when, or in which session; git history and this progress log record that. No comments that restate the next line.
- Do not edit a Playwright assertion to make a failing test pass. If a test has to change, write the reason in the progress log.
- Out of scope for all sessions: replacing `mxgraph` with `@maxgraph/core`, new features, translating the UI. Signals and zoneless change detection belong to Session 5 only; earlier sessions do not start on them.

## Session 1: baseline Playwright tests against the Angular 11 app

The point of this session is a safety net that records what the old app does. Playwright drives a real browser, so the same tests run unchanged against the Angular 22 build later.

1. Create the branch `angular-22` from `master`.
2. Build the old app: `nvm use 16`, `npm ci`, `npx ng build`.
3. Create a self-contained Playwright project in `e2e/` with its own `package.json`, installed and run under `nvm use 22`. It is separate because the Angular 11 dependency tree cannot share an install with current Playwright.
   - The root `.gitignore` (one level above this folder) ignores `erd-tool-app/e2e`, a leftover from Protractor. Remove that line.
   - Serve the built `dist/erd-tool-app` folder with a static server started from the Playwright `webServer` option. Make the served folder configurable through an environment variable, because Angular 22 writes to a different folder.
   - Chromium only. If `npx playwright install chromium` reports missing system libraries, stop and ask the user to run `npx playwright install-deps`, which needs `sudo`.
4. Write the tests listed below. Read [src/app/app.component.html](src/app/app.component.html), [src/app/menu/context-menu.ts](src/app/menu/context-menu.ts) and [src/app/settings/settings.ts](src/app/settings/settings.ts) first to learn the exact behaviour.
5. Save a few full-page screenshots of the old app (empty canvas, one table with the side form open, the SQL modal) to `e2e/reference-screenshots/`. They are for comparing by eye in Session 2, not for pixel assertions.
6. Run the suite three times in a row. It must pass every time before the session ends.

### Locator rules

The migration changes Bootstrap 4 to 5 and `ngx-bootstrap` 6 to 22, so class names and generated markup will change.

- Locate by role, label, visible text or element id (`#nameInput`, `#typeSelect`, `#primaryKeyCheckbox`).
- Never locate by Bootstrap or `ngx-bootstrap` class names such as `.custom-select`, `.close` or `.modal-body`.
- Where nothing stable exists (the add-table button has only an icon, the relation buttons only images), add a `data-testid` attribute to the template. This is the only change to application source allowed in Session 1.
- Inside the canvas, `mxgraph` renders SVG with HTML labels. Locate cells by their label text and use `page.mouse` with several steps for drags.

### Scenarios

| #   | Scenario                                            | What to assert                                                                                                                                                           |
| --- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Page loads                                          | Header "ERD designer" is visible, the canvas exists, no console errors and no uncaught page errors                                                                       |
| 2   | Add a table                                         | A table "Entity" with a column "ColumnId" appears on the canvas                                                                                                          |
| 3   | Generate SQL for one table                          | "Plik" → "Generuj sql" opens a modal whose text area holds the SQL. Store the full text as a snapshot                                                                    |
| 4   | Duplicate table names                               | With two tables both named "Entity", "Generuj sql" raises a browser `alert` starting "Nazwy tabel muszą być unikalne" and no modal opens                                 |
| 5   | Edit a column                                       | Clicking a column opens the side form titled "Tabela Entity". Changing name and type and pressing "Zapisz" updates the canvas label and the generated SQL                |
| 6   | Column name validation                              | A reserved word (`select`), a name with a space, and an empty name each show their own error message after submit, and the column is not changed                         |
| 7   | Primary key checkbox                                | Ticking "Klucz główny" disables "Unique" and "Not Null"                                                                                                                  |
| 8   | Context menus                                       | Right-click on a table and on a column opens the menu, and each menu action does what `context-menu.ts` says (add column, delete, and so on)                             |
| 9   | Relations                                           | Two tables with different names, connected by dragging, for each relation type (one to one, one to many, many to many, inheritance). Snapshot the generated SQL for each |
| 10  | Delete a relation or a table in an inheritance pair | The foreign key column and the SQL update accordingly                                                                                                                    |

Notes:

- New tables are all placed at the same position. Drag the first one away before adding a second.
- Tables are renamed by editing the label in place on the canvas.
- Scenarios 9 and 10 are the hardest because they need precise drags. If one relation type cannot be made reliable after a reasonable effort, mark that test `test.fixme` with a comment and record it in the progress log, so the user knows to check it by hand.

**Done when:** the suite passes three times in a row against the Angular 11 build, and the progress log lists every scenario as covered or `fixme`.

## Session 1b: fix the bugs found in Session 1

Added on 2026-12-15 at the user's request, after Session 1 recorded five existing bugs as baseline behaviour. The fixes go into the Angular 11 app before the port, so Session 2 ports the corrected behaviour and the "do not change behaviour" rule applies from Session 2 on. The fixes were agreed with the user one by one.

Each fix is one numbered step and one commit, containing the source change and the test changes that describe the corrected behaviour. Write or change the test first and watch it fail against the old build, so it is known to catch the bug. Every changed snapshot is read and checked by hand against the code, not only regenerated. Record every changed assertion and its reason in the progress log.

1. Deleting a foreign-key column ("Usuń kolumnę") removes it from the table model too, so it leaves the SQL, and the `REMOVE_CELLS` listener skips a foreign-key column that is no longer in the diagram, so no `TypeError` is thrown.
2. Removing an inheritance relation (directly, or by deleting either table) clears the child's `parent`. The workaround in `ContextMenu.deleteCell` for tables with an inheritance relation is then no longer needed.
3. A one-to-one relation makes its foreign-key column `UNIQUE`, so its SQL differs from one-to-many.
4. The foreign-key icon's alt text is "foreign key".
5. The SQL modal opens large (`modal-lg`) and the text area fills its width, so it no longer overflows. Retake reference screenshot `03`.
6. An inheritance relation that would make a cycle (including a longer chain) is refused with an alert, the way the other invalid relations are.
7. Run the suite three times in a row against the rebuilt Angular 11 app.

**Done when:** each bug has a test that failed before its fix and passes after it, the suite passes three times in a row, and the progress log is updated.

## Session 2: port to Angular 22

Do not step `ng update` through eleven major versions. Generate a fresh Angular 22 project and move the source into it.

1. `nvm use 22`. Add an `.nvmrc` containing `22`.
2. Generate a new Angular 22 application in a temporary folder outside the repository: CSS styles, no server-side rendering, no routing (the app has no routes), Vitest as the test runner. Check `ng new --help` for the exact flags.
3. Replace the project configuration with the generated one: `package.json`, `package-lock.json`, `angular.json`, all `tsconfig*.json`, `src/main.ts`, `src/index.html`. Keep the title "Erd designer" and the favicon.
4. Delete what is obsolete: `tslint.json`, `karma.conf.js`, `browserslist`, `src/test.ts`, `src/polyfills.ts`, `src/environments/`, `src/app/app.module.ts`, `src/app/app-routing.module.ts`.
5. Restore the `mxgraph` wiring in the new `angular.json`:
   - `scripts`: `src/config/mxgraph-config.js`, then `node_modules/mxgraph/javascript/mxClient.js`.
   - `assets`: copy `node_modules/mxgraph/javascript/src` to `assets/mxgraph`. `mxBasePath` in `src/config/mxgraph-config.js` is `assets/mxgraph` and must still resolve.
   - The images in `src/assets` must still be served under `assets/`. The new scaffold uses a `public/` folder, so either move them to `public/assets/` or keep `src/assets` in the assets list.
6. Install dependencies: `mxgraph@4.2.2`, `ngx-bootstrap@22`, `bootstrap@5`, `@fortawesome/angular-fontawesome@5` with the Font Awesome core and icon packages its peer range asks for.
   - Do not carry over `@types/mxgraph` (a GitHub fork) or the `typeRoots` entry in the old `tsconfig.json`.
   - [src/app/menu/context-menu.ts](src/app/menu/context-menu.ts) has `import {mxgraph} from 'mxgraph'` used only as a type. Make sure it does not pull a second copy of `mxgraph` into the bundle: use `import type` if the package's own typings resolve, otherwise drop the annotation.
7. Keep zone.js. New Angular projects are zoneless by default, but this app changes component fields from inside `mxgraph` event callbacks (see `addSideFormListener` in `app.component.ts`), and the view only updates because zone.js triggers change detection. Add `zone.js` and `provideZoneChangeDetection()` to the application config. Without it, the side form will not open when a column is clicked.
8. Convert to standalone: `AppComponent` and the name-validator directive become standalone, and `main.ts` uses `bootstrapApplication`. Check the `ngx-bootstrap` 22 documentation for how its components and providers are imported now, whether `forRoot()` still exists, and whether it needs an animations provider.
9. Convert `*ngIf` and `*ngFor` in the template to `@if` and `@for`. The CLI has a schematic for this (`ng generate @angular/core:control-flow`).
10. TypeScript strictness: the code has many untyped parameters and uninitialised fields. Keep the generated `tsconfig` but turn off `noImplicitAny` and `strictPropertyInitialization` (and other strict flags only if they force logic changes). Tightening types is not part of this migration.
11. Bootstrap 4 → 5 in the template and styles. Move Bootstrap from the CDN link to the `styles` list in `angular.json`. Known class changes in this template:

| Bootstrap 4                    | Bootstrap 5                 |
| ------------------------------ | --------------------------- |
| `ml-*`, `mr-*`, `pl-*`         | `ms-*`, `me-*`, `ps-*`      |
| `custom-select`                | `form-select`               |
| `btn-block`                    | `w-100`                     |
| `close` with an `&times;` span | `btn-close` with no content |
| `pull-left`, `pull-right`      | `float-start`, `float-end`  |

12. Build with `ng build`, point the Playwright project at the new output folder (Angular 22 writes to `dist/erd-tool-app/browser`), and run the suite.
13. Compare the running app with `e2e/reference-screenshots/` by eye. Layout should match apart from normal Bootstrap 5 differences. List anything that looks different in the progress log for the user to review.

**Checkpoint:** if the session is running long, a good place to stop is after step 10 with `ng build` passing and scenario 1 green. Record that in the progress log, and the next session continues from step 11.

**Done when:** `ng build` passes with no errors, the whole Playwright suite passes with no edited assertions, and the visual differences are listed.

## Session 3: tooling and unit tests

1. Node 24, pinned (the user's choice on 2026-12-15).
   - `nvm install 24.24.0`, then `nvm use`. Set `.nvmrc` to `24.24.0` (exact, not `24`).
   - Add `"engines": { "node": "24.24.0" }` to `package.json`, and make installs fail under any other version. That is pnpm's engine-strict setting, which step 2 adds; check its exact name in the pnpm 12 documentation.
   - Change `@types/node` to the 24.x line.
   - Before anything else, rebuild and run the Playwright suite under Node 24 and commit. A Node problem should not mix with the tooling changes that follow.
2. Switch from npm to pnpm (the user's choice on 2026-12-15), and fold the Playwright project into the main `package.json` so there is a single install. Keep the tests in `e2e/`.
   - Run pnpm as `corepack pnpm@12.29.0 …` (see the rules: no `corepack enable`). `corepack use pnpm@12.29.0` writes `"packageManager": "pnpm@12.29.0+sha512…"` to `package.json`, pinning the exact pnpm by its hash.
   - Convert `package-lock.json` with `pnpm import`, so the resolved versions stay the same. Then merge `e2e/package.json` into the main one, delete both `package-lock.json` files and `e2e/package.json`, and commit `pnpm-lock.yaml`. Every install from here on is `pnpm install --frozen-lockfile`, in scripts, in the plan's commands, and in the progress log.
   - Install scripts are blocked by default in pnpm. Allow only the packages that need them for the build and tests to work: start from the list in the facts section, and leave out any that still work without their script. Record each decision in the progress log. Check the setting's name in the pnpm 12 documentation; it has changed between major versions.
   - Turn on pnpm's minimum release age for new versions (7 days), so a just-published and possibly hijacked release is not installed. Check the setting's name in the pnpm 12 documentation.
   - Set `"cli": { "packageManager": "pnpm" }` in `angular.json` (it says `npm` now), so `ng add` and `ng update` install with pnpm.
   - Add an `e2e` script that builds and runs the suite. Install the browser with `pnpm exec playwright install chromium`.
   - Run the build and the Playwright suite, and commit.
3. Exact dependency versions (the user's choice on 2026-12-15).
   - Replace every `^` and `~` in `package.json` with the exact version now in the lockfile. Do not upgrade anything in this step. There were 21 ranges in the main `package.json` on 2026-12-15, plus the e2e ones folded in by step 2.
   - Set pnpm's save prefix to empty (`savePrefix: ''`; check the name in the pnpm 12 documentation), so `pnpm add` also writes exact versions.
   - Run `pnpm audit` and record the result. The known mxgraph advisory (see Session 2) stays. Pinned versions no longer pick up security fixes on their own; an update routine is listed under possible later work.
4. Add ESLint with `ng add angular-eslint` (flat config). Fix or explicitly disable what it reports. Do not change behaviour to satisfy a rule. Do not add types to satisfy `@typescript-eslint/no-explicit-any` or the `no-unsafe-*` rules; turn those off in the config with a comment that Session 4 turns them back on.
   - Turn off `@angular-eslint/prefer-on-push-component-change-detection` for `AppComponent` with a comment: its `Eager` change detection is required until its state moves to signals in Session 5 (see Session 2, finding 1).
5. Add the project's own rules, chosen by the user on 2026-12-15. Add `@stylistic/eslint-plugin` for the blank-line rule, because ESLint's own `padding-line-between-statements` is deprecated. The rule names and options below were tried on 2026-12-15 against a copy of the code (ESLint 10.17.0, typescript-eslint 8.76.0, angular-eslint 22.8.0, @stylistic/eslint-plugin 6.1.0). Counts are what each rule reported then.

   ```js
   // in the *.ts block
   curly: ['error', 'all'],
   'max-depth': ['error', 3],
   'max-lines': ['error', { max: 500, skipBlankLines: true, skipComments: true }],
   '@typescript-eslint/max-params': ['error', { max: 3 }],
   '@typescript-eslint/explicit-member-accessibility': ['error', { accessibility: 'explicit' }],
   '@typescript-eslint/member-ordering': ['error', { default: [
     'static-field', 'instance-field', 'constructor', 'public-method', 'protected-method', 'private-method',
   ] }],
   '@angular-eslint/prefer-inject': 'error',
   '@stylistic/padding-line-between-statements': ['error',
     { blankLine: 'always', prev: '*', next: ['if', 'for', 'return', 'const', 'let', 'var'] },
     { blankLine: 'always', prev: ['if', 'for', 'const', 'let', 'var'], next: '*' },
     { blankLine: 'any', prev: ['const', 'let', 'var'], next: ['const', 'let', 'var'] },
   ],
   // in the *.html block
   '@angular-eslint/template/prefer-self-closing-tags': 'error',
   ```

   | Rule                                                | Reported | How to fix                                                                                                                                                                                                                                                                                                                                                                    |
   | --------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `curly`                                             | 0        | —                                                                                                                                                                                                                                                                                                                                                                             |
   | `max-lines` (500, without blank lines and comments) | 0        | —                                                                                                                                                                                                                                                                                                                                                                             |
   | `padding-line-between-statements`                   | 98       | `eslint --fix`. Then, once step 6 has added oxfmt, check that `oxfmt --check` still passes: the formatter keeps single blank lines, so the two should agree.                                                                                                                                                                                                                  |
   | `prefer-self-closing-tags`                          | 2        | `eslint --fix`                                                                                                                                                                                                                                                                                                                                                                |
   | `explicit-member-accessibility`                     | 101      | Add `public`, `protected` or `private` by hand (no autofix). Choose the narrowest visibility that compiles: template-bound members of `AppComponent` must be at least `protected`.                                                                                                                                                                                            |
   | `member-ordering`                                   | 4        | Move members: `graphContainer` above the constructor in `AppComponent`; `getCellType` above the private methods in `ContextMenu`; `validate` and `isNameReserved` above the private method in `NameValidator`.                                                                                                                                                                |
   | `prefer-inject`                                     | 1        | `AppComponent`: `private readonly modalService = inject(BsModalService)` instead of constructor injection (`ng generate @angular/core:inject` does it).                                                                                                                                                                                                                       |
   | `max-depth` (3)                                     | 1        | `AppComponent.isErdValid` nests four levels: move the per-table column check into a private method.                                                                                                                                                                                                                                                                           |
   | `max-params` (3)                                    | 5        | `Utility.getSqlRelation` (5 parameters) and the `ForeignKey` and `Relation` constructors (4 each) take one parameter object instead. Two signatures are dictated by mxgraph and cannot change: the `graph.addEdge` override in `settings.ts` (5) and the marker callback in `arrow-style.ts` (10). Disable the rule on those two lines with a comment naming the mxgraph API. |
   | `explicit-function-return-type`                     | 60       | Not in this session: most of the missing return types are mxgraph objects, which only get types in Session 4. Session 4 turns it on.                                                                                                                                                                                                                                          |

   These rules change no behaviour; the parameter objects and the extracted method are refactors only. Do the `max-params` refactor after step 8, so the unit tests of `getSqlRelation`, `ForeignKey` and `Relation` exist before their signatures change. The Playwright SQL snapshots cover them too.

6. Add `oxfmt` as the formatter, not Prettier, with `format` (`oxfmt`) and `format:check` (`oxfmt --check`) scripts.
   - Tried on 2026-12-15 with version 0.83.0: it formats this project's TypeScript, CSS and Angular templates, including `@if` and `@for` blocks.
   - It is still a 0.x release, so pin the exact version in `package.json`. A version bump may reformat files.
   - Create the config with `oxfmt --init` and make it agree with `.editorconfig` (2 spaces, single quotes in TypeScript).
   - Turn on import sorting (the user's choice): `"sortImports": true` in `.oxfmtrc.json`. It is off by default. Tried on 2026-12-15 on a copy of `app.component.ts`, the defaults give packages first, sorted alphabetically, then a blank line, then the app's own relative imports, sorted alphabetically. Keep the defaults, including `sortSideEffects: false`. Do not enable an ESLint import-order rule as well, because the two would fight.
   - Make sure no enabled ESLint rule fights the formatter. Turn off any stylistic rule that does.
   - Recommend the Oxc editor extension in `.vscode/extensions.json` so format-on-save uses the same tool.
7. Run the formatter over the whole project as one commit that contains nothing else, and add that commit's hash to a `.git-blame-ignore-revs` file.
8. Add Vitest unit tests for the code that does not need a canvas:
   - `NameValidator`: length limit of 63, allowed characters, reserved words in any letter case.
   - `Utility.getSqlRelation`, `isManyToManyRelation`, `isOneToOneRelation`, `isInheritanceRelation`.
   - `generateSql` on `Column`, `Table`, `ForeignKey` and `Relation`, including an inherited table and an abstract table.
   - Do not unit test `AppComponent`, `Settings` or `ContextMenu`. They drive `mxgraph`, which needs a real browser, and the Playwright suite already covers them.
9. Scripts in `package.json` at the end: `start`, `build`, `test`, `lint`, `format`, `format:check`, `e2e`. Remove the stale entries from the root `.gitignore`.

**Done when:** on a clean checkout under Node 24.24.0, `corepack pnpm@12.29.0 install --frozen-lockfile` succeeds and `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm build` and `pnpm e2e` all pass. Every dependency in `package.json` is an exact version, and there is no `package-lock.json` left.

## Session 4: full TypeScript strict mode

Added on 2026-12-15 at the user's request. The goal is type checking that actually checks: full `strict` with no flag turned off, strict template checking, and real types for `mxgraph` instead of `any`. Behaviour does not change. The Session 3 unit tests and the Playwright suite are the safety net.

**Facts measured on 2026-12-15, after Session 2.** Turning `noImplicitAny`, `strictNullChecks` and `strictPropertyInitialization` back on gives 108 errors in 9 files:

| Count | Error                                              | Where                                                                                        |
| ----- | -------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 74    | untyped parameter (TS7006)                         | mostly mxgraph callbacks in `settings.ts`, `context-menu.ts`, `utility.ts`, `arrow-style.ts` |
| 24    | indexing a style object with an `any` key (TS7053) | `styles/vertex-styles.ts` (`style[mxConstants.STYLE_SHAPE] = …`)                             |
| 5     | field never initialised (TS2564)                   | `app.component.ts` (`column`, `modalRef`, `chosenTableName`, `settings`, `graphContainer`)   |
| 3     | untyped field (TS7008)                             | `graph` in `ContextMenu` and `Settings`, `editor` in `Settings`                              |
| 2     | `null` assigned to a typed field (TS2322)          | `Table.parent`, `Column.foreignKey`                                                          |

The error count understates the work. The code reaches mxgraph through 19 `declare var mxSomething: any` lines (13 different globals), and every `graph`, `cell` and `cell.value` is `any`. Strict mode could be satisfied while all of that stays `any`, which would check nothing. This session types it.

**mxgraph typings.** `@typed-mxgraph/typed-mxgraph` 1.0.8 has declarations for mxgraph 4.2.2. It was last published in 2023, which is fine for a library that no longer changes. It declares the classes inside `declare module 'mxgraph'`, for apps that load mxgraph through its factory function. This app loads mxgraph as global scripts, and that stays as it is. Use the declarations for types only: `import type` is erased, so no second copy of mxgraph enters the bundle. `@types/mxgraph` does not exist on npm.

**Rules for this session**

- Change types, not logic. A refactor that only moves code to help the types (for example, a typed accessor for `cell.value`) is fine. A change to what the code does is not.
- If typing reveals a real bug, do not fix it in passing. Write a test that shows it, record it in the progress log, and ask the user, as in Session 1b.
- No `as any`, `@ts-ignore` or `// eslint-disable` without a comment that explains why the type cannot be expressed. `@ts-expect-error` is preferred to `@ts-ignore`, because it fails once the error goes away. A non-null assertion (`!`) needs a comment saying what guarantees the value.
- Do not convert to signals or zoneless; that is Session 5. Use `@ViewChild(…, {static: true})` and plain fields.

**Steps**

1. Add `@typed-mxgraph/typed-mxgraph@1.0.8` as a devDependency (exact, as every dependency is from Session 3 on). Write `src/mxgraph-globals.d.ts`. It declares, in `declare global`, the globals the app uses (`mxGraph`, `mxEditor`, `mxCell`, `mxGeometry`, `mxRectangle`, `mxEvent`, `mxUtils`, `mxConstants`, `mxPerimeter`, `mxEdgeStyle`, `mxStackLayout`, `mxMarker`, `mxBasePath`), typed from the package: `const mxGraph: typeof import('mxgraph').mxGraph`, and so on. Delete every `declare var mx…: any`. Check that the built `main` bundle has not grown and contains no mxgraph code.
   - Where the typings are wrong or missing a member the app uses (for example `mxEditor.layoutSwimlanes`, `createSwimlaneLayout`, or `graph.addEdge` being replaced), add an interface augmentation in the same file with a comment. Do not cast.
   - If the package turns out to be badly wrong, fall back to a hand-written `.d.ts` covering only the classes and members the app uses (a small surface), and record the decision.
2. Type the domain. A cell's `value` is a `Table`, a `Column`, a `Relation`, the string `'Inheritance'` or nothing. Give that a type, give `ForeignKey` and `Relation` typed fields (`mxCell`, not `any`), and add typed helpers (for example, `Utility.tableOf(cell): Table`), so code stops reading `cell.value` as `any`. Name the `'Inheritance'` marker with one constant instead of repeating the string.
3. Turn on `strictNullChecks` and `strictPropertyInitialization`. Make `Table.parent` `Table | null`, `Column.foreignKey` `ForeignKey | null`, and `Utility.getReferenceKeys` return `mxCell[]`. In `AppComponent`, initialise fields where a sensible initial value exists. Otherwise use `!` with a comment (for example, `graphContainer` with `{static: true}`, `settings` set in `ngAfterViewInit`).
4. Turn on `noImplicitAny` and type every parameter. mxgraph callbacks (`popupMenuHandler.factoryMethod`, `addListener`, `convertValueToString`, `getLabel`, the marker function in `arrow-style.ts`) take their types from the typings. Give style objects in `vertex-styles.ts` an explicit type (`{ [key: string]: string | number }`) rather than `Object`.
5. Turn on `strictTemplates` in `angularCompilerOptions`. The side form reads `column` while it may be unset: guard it in the template or initialise it, without changing what is shown.
6. `tsconfig.json` ends with no strict flag turned off. `noPropertyAccessFromIndexSignature` stays on. Stricter options outside `strict` (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) are not part of this session; list in the progress log what they would report, for the user to decide.
7. Turn the ESLint rules that Session 3 switched off (`no-explicit-any`, `no-unsafe-*`) back on. Every `any` left must carry its explanatory comment. Turn on `@typescript-eslint/explicit-function-return-type` (the user's rule: every function and method declares its return type). With mxgraph typed, keep the default `allowTypedFunctionExpressions`, so callbacks whose type comes from mxgraph's typings do not need to repeat it.
8. Run `pnpm lint`, `pnpm test`, `pnpm build`, and the Playwright suite three times in a row.

**Done when:** `tsconfig.json` sets no strict flag to `false`, `strictTemplates` is on, `grep -rnE "declare var|: any\b|as any|@ts-ignore" src/app` finds nothing without an explanatory comment, the ESLint `any` rules are on and pass, `pnpm test` and `pnpm build` pass, and the Playwright suite passes three times in a row with no edited assertions.

## Session 5: signals, Signal Forms and zoneless change detection

Added on 2026-12-15 at the user's request. Move the component's state to signals, move the side form to Signal Forms (also the user's request), then drop zone.js. This removes the workaround from Session 2: `AppComponent` runs `ChangeDetectionStrategy.Eager` under zone.js only because mxgraph callbacks change plain fields that Angular cannot see. Behaviour does not change. The Playwright suite already caught exactly this kind of breakage once (Session 2, finding 1), so it is the main safety net.

**What changes and what does not.** Checked on 2026-12-15 against the Session 2 code:

- Set from mxgraph callbacks (`addSideFormListener`) and shown in the template: `selection` (the chosen cell, its table name and the edited `Column` clone, or `null`), from which the `isColumnClicked` getter is derived. It must become a signal, and `isColumnClicked` a `computed`.
- `sqlCode` is built step by step in `generateSql()` before the modal opens. Build the text in a local variable and set a signal once.
- `radioModel` is only changed by `[(ngModel)]` on the relation buttons, and template events still trigger change detection without zone.js. It can stay a plain field; make it a signal only if that reads better. It is not part of the side form: the relation buttons keep `ngModel` with ngx-bootstrap's `btnRadio`, so `FormsModule` stays imported for them.
- `graph`, `model` and `editor` are never shown in the template. `modalRef` is only used by the modal's close button, after `openModal` set it. Keep them as plain fields (private where the Session 3 visibility rule allows).
- `faTable`, `faProjectDiagram`, `columnTypes` and `relation` are constants: `protected readonly`, not signals.
- The side form is template-driven today: `#f="ngForm"`, `[(ngModel)]` on five controls, and the `appForbiddenName` validator directive. It moves to Signal Forms.

**Signal Forms, checked on 2026-12-15 in `@angular/forms` 22.3.3:** the API is stable (`@publicApi 22.0`), imported from `@angular/forms/signals`. `form()` builds a field tree from a `WritableSignal` model, and the `[formField]` directive binds a native input to a field. It has every validator this form needs: `required`, `maxLength`, `pattern`, and `validate` for a custom rule. `disabled` makes a field depend on another, and `submit` handles submission. Only an unrelated WebMCP feature is marked experimental.

**Steps**

1. `graphContainer` is already a `viewChild.required` query (since the non-null assertions were removed after Session 4). Nothing to do.
2. Move the side form state to signals: `selection` becomes `signal<ColumnSelection | null>(null)`, and the `isColumnClicked` getter becomes `computed(() => this.selection() !== null)`. The template already reads it as `@if (selection; as sel)`; that becomes `selection()`.
3. Move the side form to Signal Forms. The Playwright tests in `03-side-form` (labels, ids, messages, disabled checkboxes, saved SQL) must pass unchanged. Things that would change behaviour if done naively:
   - **The model must be plain data.** Signal Forms update the model immutably, by copying objects, so a `Column` instance would lose its class and its methods (`generateSql`, `clone`). Use a plain model `{ name, type, primaryKey, unique, notNull }`, filled from the clicked column. On save, copy it into the `Column` exactly as `saveColumn()` does now, with primary key clearing unique and not null.
   - **Errors appear only after "Zapisz"**, as with `f.submitted` today, not when a field is touched or blurred. Keep an explicit "submitted" state that the save handler sets, and show the messages and the `is-invalid` class only when it is set. Each error keeps its own message: required, reserved word, too long (63), and pattern (`^[0-9a-zA-Z$_]+$`).
   - **The 63-character limit:** today `maxlength="63"` is also a native attribute, so the browser stops typing at 63 characters. Keep that attribute on the input, whether or not `[formField]` adds it.
   - **The reserved-word check** becomes a `validate` rule that calls `NameValidator.isNameReserved`. Delete the `appForbiddenName` directive (`name-validator-directive.directive.ts`). `NameValidator` itself stays, with its unit tests.
   - **"Unique" and "Not Null"** are disabled while "Klucz główny" is ticked (`disabled` rule), as the `[disabled]` bindings do now.
   - **The type select** keeps the same options in the same order and shows the column's current type.
   - Only valid forms save, as `f.form.valid && saveColumn()` does now.
4. `sqlCode` becomes a signal set once per `openModal`. The modal template reads `sqlCode()`. The text area's leading and trailing whitespace is part of the SQL snapshots: keep the template text around `{{ sqlCode() }}` exactly as it is.
5. Go zoneless: replace `provideZoneChangeDetection()` with `provideZonelessChangeDetection()` in `app.config.ts`. Remove `zone.js` from the `polyfills` in `angular.json` and from `package.json` (`pnpm remove zone.js`). Remove `changeDetection: ChangeDetectionStrategy.Eager` from `AppComponent`, and the Session 3 ESLint exception for `prefer-on-push-component-change-detection`. Update the comments that explain the old setup.
6. Find what the suite might miss: in the development configuration only, add `provideCheckNoChangesConfig({ exhaustive: true, interval: 500 })` (developer preview since Angular 20.0). It reports, as a console error, any binding that changed without Angular being told. Run the whole suite against a development build: the suite fails on any console error. Fix each report with a signal, not by marking the component for check. Remove the provider again, or keep it in the development configuration only, and record which.
7. Run `pnpm lint`, `pnpm test`, `pnpm build`, and the Playwright suite three times in a row against the production build.

**Done when:** zone.js is gone from `package.json`, `angular.json` and the bundle, `AppComponent` uses the default `OnPush`, the side form uses Signal Forms (no `ngForm` or `ngModel` left in it, and the `appForbiddenName` directive deleted), a development build with the exhaustive no-changes check passes the whole suite with no console errors, and lint, unit tests, the production build and three Playwright runs in a row all pass with no edited assertions.

## Session 6: continuous integration

Added on 2026-12-15 at the user's request. Run the project's checks on GitHub for every pull request and every push to `master`: lint, format check, unit tests, build and the Playwright suite. The session only writes the workflow. Sessions do not push, so the first real run happens when the user pushes. This session does not depend on Session 5 and can run before it.

**Facts checked on 2026-12-15**

- The repository is on GitHub (`git@github.com:AdamSlaby/ERD-tool.git`) and has no `.github/` folder yet. The app lives in `erd-tool-app/`, one level below the repository root, so the workflow goes in the root's `.github/workflows/` and runs its steps in `erd-tool-app/`.
- Latest releases, with the commit each tag points to (resolved with `git ls-remote`; they are lightweight tags):

| Action                    | Release | Commit                                     |
| ------------------------- | ------- | ------------------------------------------ |
| `actions/checkout`        | v7.0.1  | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| `actions/setup-node`      | v7.2.0  | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` |
| `actions/upload-artifact` | v7.0.2  | `cf430e030ddbb5b0abf93d22962f4752f3646cd9` |

- `gh` is not installed on this machine; `git ls-remote` works without it.

**Rules for this session**

- Use the package scripts (`pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm build`, `pnpm e2e`), so CI runs exactly what a developer runs. Do not repeat their commands in the workflow.
- Pin every action to a full commit SHA, with the release in a comment (`uses: actions/checkout@3d3c42e… # v7.0.1`), as every dependency is pinned. Re-resolve the SHAs when the session starts, and apply the same 7-day release age as for npm packages: use the newest release older than 7 days.
- Least privilege: `permissions: contents: read` at the top of the workflow, and `persist-credentials: false` on checkout. The workflow needs no secrets.
- `corepack enable` is fine on a CI runner: the runner is thrown away after each job, unlike this machine (see the rules for every session).

**Steps**

1. Add `.github/workflows/ci.yml` in the repository root.
   - Triggers: `pull_request`, `push` to `master`, and `workflow_dispatch` for manual runs.
   - `concurrency` per workflow and ref, cancelling a run that a newer push replaces.
   - `defaults.run.working-directory: erd-tool-app`.
   - Node from `erd-tool-app/.nvmrc` (`actions/setup-node` with `node-version-file`), then `corepack enable`, then `pnpm install --frozen-lockfile`. Cache the pnpm store. Check whether `setup-node`'s `cache: pnpm` works when pnpm only appears after `corepack enable`; if not, cache the folder `pnpm store path` prints, keyed by `pnpm-lock.yaml`.
2. Job `checks`: `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm build`.
3. Job `e2e`, in parallel with `checks`: install Chromium with its system libraries (`pnpm exec playwright install --with-deps chromium`; GitHub's runners allow the `sudo` this needs), then `pnpm e2e`. On failure, upload `e2e/test-results/` (traces) as an artifact kept for 7 days. Cache the Playwright browsers (`~/.cache/ms-playwright`), keyed by the installed Playwright version.
4. In `e2e/playwright.config.ts`, set `forbidOnly: !!process.env['CI']`, so a stray `test.only` fails CI instead of skipping the rest of the suite. Keep `retries: 0`: a test that only passes on a retry is flaky, which is a bug to find, as in Session 1. Leave `workers` at Playwright's default. The helpers were stress-tested at 20 workers, so a 2-core runner is not a concern.
5. Check the workflow without pushing. Run `actionlint` if it can be fetched into the scratchpad without a global install (a release binary). Otherwise review the file by hand against the GitHub Actions documentation. Then run every command of the workflow locally, in a fresh clone, in the order the workflow runs them.
6. In the progress log, list what the user does on GitHub, because a session cannot: push the branch, open a pull request to see the first run, and, if wanted, require the `checks` and `e2e` jobs in the branch protection for `master`.

**Done when:** `.github/workflows/ci.yml` exists with SHA-pinned actions and read-only permissions, it runs the five package scripts in two jobs, it passes `actionlint` (or a recorded review by hand), every command in it passes in a fresh local clone, and the progress log lists the steps left to the user on GitHub.

## Session 7: fixes from the code review

Added on 2026-12-16 at the user's request, after a code review. The user chose the recommended answer to each open question. Refactors come first, under the existing tests. Then each fix gets a test that is written first and seen to fail against the unfixed build, as in Session 1b. Every changed assertion or snapshot is checked by hand and recorded in the progress log. One commit per step.

**Decisions**

- The target database is MySQL: identifiers are at most 64 characters.
- Foreign key constraints are named `fk_<table>_<column>`. A name used twice gets `_2`, `_3` and so on. A name over 64 characters is cut short and ends in a short hash of the full name.
- A single primary key stays inline (`Id INT PRIMARY KEY`). Two or more become one `PRIMARY KEY (a, b)` clause.
- A one-to-one, one-to-many or many-to-many relation to a table with a composite primary key is refused with an alert, as other invalid relations are.
- Problems that the diagram can reach after a relation is drawn are reported when "Generuj sql" is clicked, with an alert like the existing duplicate-names check: generated names over 64 characters, tables with no columns, and foreign keys that no longer point at a single-column key.
- A name rejected while editing it in place on the canvas raises an alert that gives the reason.

**Steps**

1. Name rules in one module (`MAX_NAME_LENGTH`, `NAME_PATTERN`, reserved words in a `Set`), used by both the side form and `NameValidator`.
2. `Settings` gets one public `install()` that applies its parts in a fixed order.
3. Delete the unused `Table.clone`. `index.html` says `lang="pl"`.
4. One SQL generator: a pure function from a plain schema to SQL, plus one adapter that reads the schema from the diagram. Output does not change: every snapshot stays as it is. The SQL methods on `Column`, `Table`, `ForeignKey` and `Relation`, `Utility.getSqlRelation` and `SqlGeneratorStrategy` go.
5. Columns are read from a table's cells only; `Table.columns` and the code that kept it in sync go.
6. Each relation edge gets the named style of its kind, and `addEdge` decides the kind from the chosen relation type rather than from the default edge style.
7. Deterministic constraint names. The e2e suite no longer needs a fixed clock.
8. Primary keys: the composite primary key clause, which the many-to-many join table uses too. Relations to a table with a composite primary key are refused. A many-to-many relation reads the two primary keys when the SQL is generated, not when it was drawn.
9. Checks when "Generuj sql" is clicked: names over 64 characters, tables with no columns, foreign keys that do not point at a single-column primary key or a unique column, and duplicate names in the generated tables (inherited columns and join tables included).
10. An alert when a name edited in place is rejected.
11. A README.
12. Lint, format check, unit tests, build, three Playwright runs in a row, and a stress run.

**Done when:** each fix has a test that failed before it and passes after it, every changed snapshot is recorded, and lint, format check, unit tests, build and the Playwright suite (three runs in a row and `--repeat-each=5 --workers=20`) pass.

## After the sessions

The user reviews the branch, clicks through the app once, and decides when to merge. Possible later work, each its own project: a dependency update routine (Renovate or Dependabot, because exact versions no longer update themselves, security fixes included), and moving from `mxgraph` to `@maxgraph/core`. With CI in place (Session 6), Dependabot can open its update pull requests against it.

## Progress log

Each session adds its entry here: what was finished, what was left, any test marked `fixme`, any assertion that had to change and why, and anything the user needs to check by hand.

- Session 1: **done** (2026-12-15). Steps 1–6 finished, nothing left over. No test is `fixme`. No assertion was changed to make a test pass.

  **Result.** 22 Playwright tests in `e2e/tests/` (plus 5 opt-in screenshot captures, skipped by default). Against the Angular 11 build they passed in three runs in a row with the default command after a clean `npm ci` (22 passed, 5 skipped, about 15 s each). Stress runs after the stability fixes below: 3 × 110 runs and 1 × 220 runs at 20 workers, and 100 runs of the test that had failed before, all passing.

  **How to run**
  - Build the app: `nvm use 16 && npm ci && npx ng build` (writes `dist/erd-tool-app`).
  - Run the tests: `cd e2e && nvm use 22 && npm ci && npx playwright install chromium && npx playwright test`. No system libraries were missing on this machine.
  - The `webServer` option serves the build with `http-server` on 127.0.0.1:4300, with `reuseExistingServer: false` so the tests never attach to a server they did not start. Playwright stops the server afterwards.
  - **Session 2:** point at the new build with `E2E_APP_DIR=../dist/erd-tool-app/browser npx playwright test`. The path is relative to `e2e/`.
  - Screenshots: `npm run screenshots` in `e2e/` **overwrites** `e2e/reference-screenshots/`. Do not run that in Session 2. To capture the new app for comparison, use `E2E_SCREENSHOT_DIR=new-screenshots npx playwright test screenshots` (and do not commit that folder).

  **Coverage** (spec file → scenario)

  | #       | Covered by                                                                                                                                                       | Status                                      |
  | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
  | 1       | `01-page-load`                                                                                                                                                   | covered                                     |
  | 2, 3, 4 | `02-tables-and-sql`                                                                                                                                              | covered                                     |
  | 5, 6, 7 | `03-side-form`                                                                                                                                                   | covered (6 also checks mixed-case `SeLeCt`) |
  | 8       | `04-context-menu` (table, column and foreign-key menus, reference-column submenu); `05-relations` ("Ustaw abstrakcję")                                           | covered                                     |
  | 9       | `05-relations`: one to one, one to many, many to many, inheritance, plus the "needs a primary key" and "abstract table" alerts                                   | covered, SQL snapshots for each type        |
  | 10      | `05-relations`: delete a 1:N relation, the referenced table of a 1:N, an M:N relation, the parent or child table of an inheritance pair, an inheritance relation | covered                                     |

  SQL snapshots are in `e2e/tests/__snapshots__/<spec>/*.sql`. They were recorded from the Angular 11 app and checked by hand against the model code.

  **Changes to application source:** only `data-testid` attributes in `app.component.html`: `add-table`, `relation-one-to-one`, `relation-one-to-many`, `relation-many-to-many`, `relation-inheritance`, and `canvas` on the graph container. The plan did not mention `canvas`; the tests need it to click empty canvas, which finishes an in-place rename and closes context menus. **Session 2 must carry all six over to the new template.**

  **Where the plan and the code differ, or the plan left something out**
  - Generated SQL contains constraint names built from `Date.now()` (`ForeignKey`, `Relation`), so the snapshots could never match. Every test freezes the clock with `page.clock.setFixedTime(2024-01-01T12:00:00Z)`, so constraint names are `1704110400000_ID`.
  - `MIGRATION_PLAN.md` was untracked on `master`; it was committed on `angular-22`.
  - Nothing ignored `dist/`, so `erd-tool-app/dist` was added to the root `.gitignore`. The `erd-tool-app/e2e` line was removed, as the plan says.
  - Bootstrap 4 CSS still comes from the CDN, so the suite needs network access until Session 2 bundles Bootstrap.
  - `e2e/tsconfig.json` uses `module`/`moduleResolution: nodenext`, because TypeScript 6 rejects `node` (node10). The e2e code type-checks clean with `npx -p typescript@6.0.3 tsc --noEmit -p e2e`.

  **Existing bugs in the Angular 11 app, recorded by the tests as they were.** All five were fixed in Session 1b, and the tests now describe the corrected behaviour:
  1. "Usuń kolumnę" on a **foreign key** column removes it from the canvas, but its column and `ALTER TABLE` stay in the generated SQL (`ContextMenu.deleteCell` only updates the table model for plain columns). The REMOVE_CELLS listener in `Settings.setDeletedEdgeListener` then throws `TypeError: Cannot read properties of null (reading 'value')`, which Angular logs. The test asserts exactly this one error (`04-context-menu`, "foreign key menu").
  2. Deleting an **inheritance relation** leaves the child still inheriting the parent's columns in the SQL (`Table.parent` is never cleared).
  3. One-to-one and one-to-many produce **identical SQL**; only the arrow on the canvas differs. The tests cannot tell them apart.
  4. The foreign-key icon's alt text is "primary key".
  5. The SQL text area (`cols="65"`) is wider than the modal and overflows it (see `reference-screenshots/03-sql-modal.png`).

  **Things in the tests Session 2 should know**
  - The SQL snapshots included the text area's leading and trailing whitespace from the template (`{{ sqlCode }}` inside `<textarea>`), and the port had to keep it. **No longer true:** after Session 5 the text area binds `[value]` and the snapshots hold exactly the SQL (see the Session 5 entry).
  - Canvas mechanics are documented at the top of `e2e/tests/helpers.ts`. mxgraph's event coordinates ignore the container's padding, and the relation hotspot is the middle of a table's title bar. The helpers work for any column padding from 0 to 40px, so the Bootstrap 5 gutter (12px) is fine.
  - Things the helpers wait for, found by stress runs: mxgraph's hover tooltip (a `div` in `<body>`, so canvas lookups are scoped to `data-testid="canvas"`), the accordion animation (`document.getAnimations()` plus a stable position before clicking a sidebar button), and mxgraph context menus, which Escape does not close (a click on empty canvas does).
  - Locators the tests depend on, besides the test ids: the ids `#nameInput`, `#typeSelect`, `#primaryKeyCheckbox`; the form labels "Nazwa kolumny", "Klucz główny", "Unique", "Not Null"; the texts "Plik", "Generuj sql", "Encje", "Relacje" and "Zapisz"; `role=dialog` with heading "Kod sql", a textbox and a button named "Close" (`aria-label`).

  **Please check by hand:** the arrow shapes of the four relation types (the tests only compare SQL and icons; screenshots `04` and `05` show 1:N and inheritance).

- Session 1b: **done** (2026-12-15). Steps 1–7 finished, nothing left over. No test is `fixme`.

  **Result.** 23 tests (one new). Each bug's test was changed first and failed against the unfixed build, then passed after the fix. After the last change: type-check clean, and three full runs in a row, each 23 passed, 5 skipped (about 17 s). The new and changed tests also passed 140 runs at 20 workers.

  **Fixes and the assertions they changed.** Each assertion changed because the intended behaviour changed, as agreed with the user, not to make a failing test pass. Each changed snapshot was edited by hand from the old one and then confirmed by the fixed app.
  1. Foreign-key column deleted with "Usuń kolumnę": `ContextMenu.deleteCell` now removes it from the table model too, and the `REMOVE_CELLS` listener skips a foreign-key column no longer in the diagram. `04-context-menu` "foreign key menu": expects no console errors (was exactly one `TypeError`). Snapshot `foreign-key-deleted.sql` lost the `ColumnName_FK` column and its `ALTER TABLE`.
  2. Inheritance relation removed: the `REMOVE_CELLS` listener clears the child's `parent` when an inheritance edge goes, whether the relation or either table was deleted. The workaround in `ContextMenu.deleteCell` (emptying a deleted table's columns) was removed; "deleting the parent table of an inheritance pair" still passes unchanged without it. Snapshot `inheritance-relation-deleted.sql`: Employee keeps only `ColumnId`.
  3. One-to-one: the foreign-key column is `UNIQUE` (`Utility.isOneToOneRelation`). Snapshot `one-to-one.sql` gained `UNIQUE`. The 1:1 and 1:N test checks one unique icon for 1:1 and none for 1:N.
  4. The foreign-key icon's alt text is "foreign key". The same test now counts 2 "primary key" icons and 1 "foreign key" icon (was 3 "primary key").
  5. The SQL modal opens with `class: 'modal-lg'` and `.textarea` has `width: 100%`. New assertion in `02-tables-and-sql`: the text area lies between the heading's left edge and the Close button's right edge (it overflowed by about 140px before). Reference screenshot `03-sql-modal.png` was retaken and checked by eye.
  6. Inheritance cycles: before, the reverse relation was created and generating the SQL failed with `RangeError: Maximum call stack size exceeded` in `Table.generateSql` (seen in the old build). `addEdge` now walks the new parent's chain and refuses the relation with the alert "Relacja dziedziczenia nie może tworzyć cyklu". New test in `05-relations`; it reuses the `inheritance.sql` snapshot. Only the two-table cycle is tested; longer chains are refused by the same loop but have no test.

  **Also changed:** test comments no longer carry scenario numbers or fix history (user's request). The coverage table above still maps scenarios to spec files.

  **For Session 2:** the "do not change behaviour" rule now applies to the fixed app. The ported `settings.ts`, `context-menu.ts`, `utility.ts`, `app.component.ts` and `app.component.css` must keep these fixes, including `modal-lg` with the ngx-bootstrap 22 modal service.

  **Please check by hand:** the larger SQL modal (screenshot `03`), and whether the Polish wording of the new cycle alert suits you.

- Session 2: **done** (2026-12-15). Steps 1–13 finished, nothing left over. No test is `fixme`, and no test or assertion was changed. The only e2e change is the default app folder in `playwright.config.ts`.

  **Result.** `ng build` (production) passes with no errors or warnings. After a clean `npm ci`, the suite passed three runs in a row against the Angular 22 build (23 passed, 5 skipped, about 13 s each), plus 115 runs at 20 workers.

  **How to run now**
  - `nvm use` (reads `.nvmrc`: 22), `npm ci`, `npx ng build`. Output: `dist/erd-tool-app/browser`.
  - `cd e2e && npm ci && npx playwright test`. The default app folder is now `../dist/erd-tool-app/browser`; `E2E_APP_DIR` still overrides it.
  - Bootstrap is bundled, so the suite no longer needs network access.

  **Where the plan and the code differ, or the plan left something out**
  1. **OnPush is the default in Angular 22.** Zone.js alone was not enough: the mxgraph click handler ran in the Angular zone, but the side form never opened. `AppComponent` now has `changeDetection: ChangeDetectionStrategy.Eager`, which is what Angular 11 did for every component.
  2. **The ngx-bootstrap 22 modal closes on `window:popstate`.** "Generuj sql" is an `<a href="#">`, so the browser followed `#` right after the click opened the modal, and the modal closed again. The click handler now calls `$event.preventDefault()`. The only other effect is that the address bar no longer gets a `#`.
  3. **Bootstrap 5 makes every direct child of `.row` full width**, so the header's icon, title and "Plik" menu stacked vertically. They are `col-auto` now, with their old paddings.
  4. **TypeScript 6 is strict by default** (the generated `tsconfig.json` has no `strict` key). Besides `noImplicitAny` and `strictPropertyInitialization`, `strictNullChecks` is also off: the model code assigns `null` to typed fields and pushes into `[]`. `noPropertyAccessFromIndexSignature` stays on; the template reads form errors as `errors?.['required']` and so on.
  5. **ngx-bootstrap 22** has no `forRoot()`, needs no animations provider, and provides all its services in root. `AppComponent` imports `AccordionModule`, `ButtonsModule`, `BsDropdownModule` and `TooltipModule`. `ModalModule` is not needed, because the modal is used only through `BsModalService`. `BrowserAnimationsModule` and `@angular/animations` are gone.
  6. **`ng new` flags:** `--style=css --ssr=false --routing=false --test-runner=vitest --zoneless=false --ai-config=none`. With `--zoneless=false` the scaffold already wires `zone.js` (polyfills) and `provideZoneChangeDetection()`. The scaffold's `eventCoalescing: true` was not kept, because the old app did not coalesce events.
  7. **Dependencies:** Prettier, which the scaffold adds, was dropped, because Session 3 uses oxfmt. `@angular/localize` was dropped: it was only loaded in `polyfills.ts`, and no template uses i18n. `@angular/router` comes with the scaffold and is unused. Font Awesome icons are version 7, because `angular-fontawesome` 5 depends on `fontawesome-svg-core` 7. The mxgraph type import in `ContextMenu` was dropped: mxgraph 4.2.2 has no typings.
  8. **Build settings:** the production budgets are the old ones (2 MB warning, 5 MB error), because the generated 1 MB limit is below the size of `mxClient.js` alone. The favicon and images moved to `public/`, so they are still served under `assets/`. `erd-tool-app/.angular` (the build cache) was added to the root `.gitignore`.
  9. `index.html` was already identical to the generated one apart from the title. The Bootstrap 4 CDN link stayed until step 11, so every step in between could be tested.
  10. `npm audit` reports one moderate advisory in mxgraph (GHSA-j4rv-pr9g-q8jv, XSS in `setTooltips`), with no fix available. Replacing mxgraph is out of scope.

  **Visual differences from `reference-screenshots/`** (the new app was captured to a scratch folder, not committed). Layout, canvas, tables, relations, context menus, side form and SQL modal match. Differences, all from Bootstrap 5 defaults:
  - The font is Bootstrap 5's system font stack, so text is slightly wider and "Plik" sits about 15px further right.
  - The primary blue is Bootstrap 5's `#0d6efd` (was `#007bff`).
  - Links are underlined: the accordion headings "Encje" and "Relacje", and "Plik".
  - The selected relation button is a darker grey, and the add-table button has no focus ring after a click.
  - The type select's arrow, the checkboxes and the modal's close "×" use Bootstrap 5's icons.

  **Please check by hand:**
  - Click through the app once.
  - Decide whether the underlined links should be restyled to look as they did. That would be a CSS change on top of the port.
  - `npm start` (`ng serve`) uses Angular's default port 4200, which the other project on this machine also uses.

- Session 3: **done** (2026-12-15). Steps 1–9 finished, nothing left over. No Playwright test or assertion was changed.

  **Result.** On a fresh clone of `angular-22` under Node 24.24.0: `corepack pnpm@12.29.0 install --frozen-lockfile` succeeds, and `pnpm lint`, `pnpm format:check`, `pnpm test` (46 unit tests), `pnpm build` and `pnpm e2e` (23 passed, 5 skipped) all pass. No `package-lock.json` is left, and every dependency in `package.json` is exact. The Playwright suite also passed three runs in a row.

  **How to run now**
  - `nvm use` (reads `.nvmrc`: 24.24.0). If it is missing: `nvm install 24.24.0`.
  - pnpm is not on the PATH, because `corepack enable` is not run (see the rules). Use `corepack pnpm …`. `ng add` and `ng update` call `pnpm` themselves; for those, put a wrapper first on the PATH in your own shell only: a script named `pnpm` containing `exec corepack pnpm "$@"`. Whether to run `corepack enable` on this machine is the user's decision.
  - `corepack pnpm install --frozen-lockfile`, then `corepack pnpm lint | format:check | test | build | e2e`. `e2e` builds first. `e2e:screenshots` **overwrites** the reference screenshots.
  - Playwright browsers: `corepack pnpm exec playwright install chromium`.

  **Where the plan and the code differ, or the plan left something out**
  1. **The 7-day release age caught the project's own versions.** Session 2 resolved its dependencies on 2026-12-15, so 11 direct and about 30 transitive versions were younger than 7 days, and strict mode refused them. The direct dependencies keep the exact versions Sessions 1 and 2 built and tested on, through `minimumReleaseAgeExclude` entries by exact version, plus the exact versions those require (`@angular-devkit/*`, `playwright-core` and others). All of them pass 7 days by 2026-12-17; the entries can then be deleted. The lockfile was resolved again under the policy, so 37 transitive packages moved back to their newest release older than 7 days. The exception is `jsdom` (31.3.0 → 31.0.1): its newest version pulls in three more new packages, and nothing had used it yet.
  2. **New tools follow the policy too, so they are not the versions the plan names:** oxfmt **0.82.0** (0.83.0 was one day old; 0.82.0 has `sortImports` and formats the templates the same way), ESLint 10.16.0 (not 10.17.0), and typescript-eslint 8.72.2 (pinned by angular-eslint 22.8.0). `@stylistic/eslint-plugin` is 6.1.0, as planned.
  3. **Install scripts:** all four denied in `allowBuilds` (`esbuild`, `lmdb`, `msgpackr-extract`, `@parcel/watcher`). The build, unit tests and e2e work without any of them. `fsevents` is macOS-only and never installed here. npm 11 (with Node 24) also reported these four as not approved.
  4. **pnpm 12 setting names**, checked in its changelog: `allowBuilds` (replaces `onlyBuiltDependencies`), `minimumReleaseAge` in minutes (10080 = 7 days; setting it explicitly makes it strict), `engineStrict` and `savePrefix`, all in `pnpm-workspace.yaml`. Installing under Node 22 fails with `ERR_PNPM_UNSUPPORTED_ENGINE`.
  5. `pnpm` reports two unmet peers (`@emnapi/core`, `@emnapi/runtime` 2.0.0-alpha.6, wanted by `@napi-rs/wasm-runtime`). That is a WebAssembly fallback for platforms without native binaries, not used on Linux x64. It also reports deprecated packages: `mxgraph`, `dts-resolver` and `whatwg-encoding` (the last two come with the toolchain). `pnpm audit`: only the known mxgraph advisory.
  6. **Playwright** now starts `http-server` from `node_modules/.bin` (not `npx`), and writes results to `e2e/test-results` even when started from the project root. `e2e/package.json` and its lockfile are gone, and the e2e TypeScript check uses the project's TypeScript.
  7. **`ng add angular-eslint` also turns on the template accessibility rules.** They found the issue described below.
  8. **`.git-blame-ignore-revs`** is in the repository root (`/home/adam/ERD-tool`), because GitHub reads it only from there. It lists the formatting commit.
  9. **The `max-params` refactor** (`SqlRelation`, `ForeignKeyCells`, `RelationCells` parameter objects) came after the unit tests, as planned. The specs changed only where they construct the objects.
  10. **Visibility** was chosen by use: `public` where another file uses the member, `protected` for what `AppComponent`'s template binds, `private` otherwise. Interface implementations are `public`.

  **Found while linting, decided by the user on 2026-12-15:**
  - **The relation-type buttons ignored the keyboard: fixed.** ngx-bootstrap's `btnRadio` selects on Space, but the app changed the relation type only on `(click)`, so Space marked a button without changing the type, and Enter did nothing. The four buttons are now `<button type="button">` elements that change the type on `(ngModelChange)`, so a click, Space and Enter all take the same path. Two new Playwright tests (Space chooses one-to-many, Enter chooses many-to-many, checked through the SQL) failed before the fix and pass after it. The two accessibility lint exceptions are gone. The buttons look the same.
  - **Relation lines never show a label: kept as it is.** The fallback in `Settings.setVisibleLabels` always returned `''`. It now says `return ''`, with a comment.
  - **Dead code: removed.** `Column.isPrimaryKey()`, `Column.isForeignKey()`, `Table.deleteAllColumns()` and `AppComponent.isForeignKeyClicked`.

  **Added after the session, at the user's request:**
  - **Unused imports** are a lint error that `eslint --fix` removes (`eslint-plugin-unused-imports` 4.4.1). Its `no-unused-vars` replaces `@typescript-eslint/no-unused-vars` with the same defaults.
  - **Explicit names** (`id-length`, minimum 3 characters). Allowed exceptions: loop indexes `i` and `j`, coordinates and offsets `x`, `y`, `dx` and `dy`, and `_` for a deliberately ignored value. 19 short names were renamed, each only within its own function.
  - **`pnpm lint` also covers `e2e/**/*.ts`**, with the same rules as the app. The `openAccordionGroup` and `moveTable` helpers take objects now (max-params). The `errors` fixture names `dialogs` only so that Playwright sets it up first; that is a commented exception. No assertion changed.
  - **Unused parameters** are all reported (`args: 'all'`). A leading underscore marks one that is unused on purpose, such as the arguments mxgraph passes to its callbacks.
  - **Indentation and line length:** code (TypeScript, JavaScript, HTML, CSS) is indented with tabs, displayed 4 wide (`.editorconfig` `tab_width = 4`, which editors and GitHub follow), and wrapped at 120 characters; JSON, YAML and Markdown keep 2 spaces (YAML does not allow tabs). `.oxfmtrc.json` (`useTabs`, `tabWidth`, `printWidth`, an override for data files) and `.editorconfig` agree. Each reformatting commit is in `.git-blame-ignore-revs`. On the way: 4 spaces at 100 characters wrapped the deeply nested template much more; 120 undid most of that, and tabs then changed no line breaks.
  - **`noUnusedLocals`** is on in `tsconfig.json`, so the build fails on unused private members, locals and imports. It found exactly the four dead members above.
  - The suite now has 25 Playwright tests (23 passed, plus the 2 keyboard tests). After these changes: lint, format check, 46 unit tests, build and all 25 Playwright tests pass.

  **For Session 4:** `no-explicit-any` is off with a comment in `eslint.config.js`; turn it on together with `explicit-function-return-type`. The ambient declarations are now `declare const mx…: any` (not `declare var`), and `mxGraph` is no longer declared in `settings.ts`.
  **For Session 5:** the `prefer-on-push-component-change-detection` exception is an inline comment above `changeDetection` in `app.component.ts`.

- Session 4: **done** (2026-12-15). Steps 1–8 finished, nothing left over. No Playwright assertion was changed.

  **Result.** On a fresh clone under Node 24.24.0: `corepack pnpm@12.29.0 install --frozen-lockfile` (the typings patch applies), and `pnpm lint`, `pnpm format:check`, `pnpm test` (46), `pnpm build` and three Playwright runs in a row (26 passed, 5 skipped each) all pass. `tsconfig.json` says `"strict": true` and turns no strict flag off. `strictTemplates` is on. The plan's `grep` finds no `declare var`, `: any`, `as any` or `@ts-ignore` (its only hit is a comment that mentions `any`). Every remaining cast, `!` and lint exception has its reason on the line above.

  **What was typed**
  - `src/mxgraph-globals.d.ts` declares the 11 mxgraph globals the app uses, as values and types, from `@typed-mxgraph/typed-mxgraph` 1.0.8 through `import type`. The plan listed 13: `mxGraph` stopped being used in Session 3, and `mxBasePath` is only set in plain JavaScript. The `main` bundle was byte-identical after this step.
  - What a cell holds is named in `model/cell-value.ts` (`CellValue`, `EdgeValue`, `INHERITANCE`). `Utility.valueOf`, `tableOf`, `columnOf`, `edgeValueOf` and `foreignKeyOf` are the only places that read `cell.value`, which the typings declare as `any`. `ForeignKey` and `Relation` hold `mxCell`.
  - `strictNullChecks` and `strictPropertyInitialization`: `Table.parent` and `Column.foreignKey` are nullable. `AppComponent.graph` and `model` come straight from the editor, which creates its graph in its constructor. `column`, `chosenCell` and `modalRef` keep commented `!`s.
  - `noImplicitAny`: the mxgraph callbacks take their types from the typings once `graph`, `editor` and `model` are typed. Style objects are `mxStyleMap` (the typings' `StyleMap`). The plan's `{ [key: string]: string | number }` would be wrong, because the values include functions and booleans.
  - ESLint now lints with types (`projectService`). `no-explicit-any`, the five `no-unsafe-*` rules and `explicit-function-return-type` are on for the app and the tests. The `no-unsafe-*` rules had never been on, because they need typed linting.

  **Where the plan and the code differ, or the plan left something out**
  1. **The typings are fixed with a `pnpm patch` (`patches/`), not with interface augmentations.** An augmentation can add an overload but cannot widen a return type. Four corrections, each checked against mxgraph's source: `mxGraph.addEdge` may return `null` (the connection handler checks `edge != null`), `convertValueToString` may return `null`, `mxCell.insert`'s index is optional, and `mxEditor.createSwimlaneLayout` may return any `mxGraphLayout`.
  2. **`setAbstract` no longer calls `removeCells([null])`** when a table has no primary key left. A probe against the Session 3 build showed that call did nothing and logged no error. A new Playwright test toggles "Ustaw abstrakcję" twice and checks the canvas and that no error is logged (25 → 26 tests).
  3. **`valueForCellChanged`'s value is `Column | string`.** The branch is now chosen by `typeof value !== 'string'` instead of `value.name != null`. The only values it receives are a `Column` (side form, context menu) and a `string` (renaming in place), for which both tests pick the same branch.
  4. The `addEdge` override needs a block `eslint-disable`/`eslint-enable` for `max-params`: once its parameters are typed, the formatter wraps it, and the rule reports at the `=>` on the closing line.

  **Found while typing, left as they are (please decide):**
  - **`mxConstants.HTML` does not exist** in mxgraph, so `setTypicalEdgeStyle` set a style key literally named `"undefined"`. **Removed** at the user's request after the session; nothing read that key.
  - **`table[mxConstants.SHADOW_OPACITY] = 0.5`** in `getTableStyle` uses a value constant as the style key, the same kind of mistake. It is harmless and kept.
  - **A table with no columns produces broken SQL:** `CREATE TABLE IF NOT EXISTS Person \n);`, with no opening bracket, because `generateSql` cuts the last character expecting a trailing comma. It happens after setting an inheritance parent abstract and then concrete again. Seen in the probe above.
  - **Options beyond `strict`, measured:** `exactOptionalPropertyTypes` reports nothing. `noUncheckedIndexedAccess` reports one place (`connections[0]` in `ContextMenu.changeReferenceColumn`). Both are cheap to turn on.

  **Also:** two untracked files appeared in `erd-tool-app/` during this session (`300MB---` and `50M---`, 13–14 bytes each, `---RECENT 3d`). They were not created by the session and were left alone and out of every commit.

  **Added after the session, at the user's request:** no non-null assertions and no type assertions.
  - `AppComponent`: `column`, `chosenCell` and `chosenTableName` became one `selection` (or `null`), with `isColumnClicked` derived from it. `modalRef` starts as `null` (the template calls `modalRef?.hide()`). `graphContainer` is a `viewChild.required` query. A Playwright helper, `boundingBoxOf`, fails with a message instead of asserting a box is there.
  - The cell accessors check with `instanceof` what a cell holds, and throw if it is not what the caller expects. `namedOf` is new, for in-place renaming. The mxgraph event properties, `Table.clone`'s copy and an edge style's arrow names are checked too. For every value the app produces, the checks take the same path as the old casts. Foreign-key edges, whose value is empty, still count as holding nothing.
  - Unit tests run with mxgraph: `src/test-setup.ts` (`setupFiles` in `angular.json`) creates the same globals from mxgraph's module, and the specs use real cells holding real tables and columns.
  - ESLint: `no-non-null-assertion`, a `no-restricted-syntax` rule for `field!: T`, and `consistent-type-assertions` (`never`). The `mxConstants.HTML` line was removed, so no `@ts-expect-error` or `@ts-ignore` is left anywhere.
  - After these changes: lint, format check, 46 unit tests, build and all 26 Playwright tests pass.

- Session 5: **done** (2026-12-16). Steps 1–7 finished, nothing left over. No Playwright test or assertion was changed.

  **Result.** On a fresh clone under Node 24.24.0: the frozen install, `pnpm lint`, `pnpm format:check`, `pnpm test` (46), `pnpm build`, and three Playwright runs in a row against the production build (26 passed, 5 skipped each). zone.js is gone from `package.json`, `angular.json` and the bundle (no polyfills file). `AppComponent` uses the default `OnPush`. A development build passes the whole suite under the exhaustive no-changes check.

  **What changed**
  - `selection`, `sqlCode`, the form model and a `submitted` flag are signals, and `isColumnClicked` is a `computed`. `generateSql()` builds the text in a local variable and returns it; `openModal` sets `sqlCode` once.
  - **The side form is a Signal Form** over a plain model `{ name, type, primaryKey, unique, notNull }`, filled when a column is clicked and copied into the column's clone on save, as before. The name has `required`, `maxLength(63)`, `pattern(/^[0-9a-zA-Z$_]+$/)`, and a `validate` rule for reserved words that returns `{ kind: 'reservedWord' }` and calls `NameValidator.isNameReserved`. The `appForbiddenName` directive (from the Angular 11 app) is deleted. "Unique" and "Not Null" are disabled through `disabled` rules while "Klucz główny" is ticked.
  - **Zoneless:** `provideZonelessChangeDetection()`, no `Eager` workaround, and no lint exception for it.
  - **Development builds** keep `provideCheckNoChangesConfig({ exhaustive: true, interval: 500 })` (behind `isDevMode()`). It reports, as a console error, a binding that changed without Angular being told. A deliberate plain-field change in an mxgraph callback was reported as `NG0100`, so the check works; the real code produced no reports.

  **Where the plan and the code differ, or the plan left something out**
  1. Step 1 was already done: `graphContainer` became a `viewChild.required` query when the non-null assertions were removed.
  2. **`NgModel` is not standalone in Angular 22**, so `FormsModule` stays for the relation buttons. Its `NgForm` attaches to every `<form>`, so the side form has `ngNoForm`, and `FormRoot` handles submit and sets `novalidate` (which `ngNoForm` would otherwise remove). Checked in the browser: the form has `novalidate`, so the `required` attribute that `FormField` adds cannot trigger browser pop-ups.
  3. **A manual `maxlength` attribute is not allowed next to `[formField]`** (compiler error NG8022). `FormField` sets `maxlength="63"` itself from the `maxLength` rule; in the browser, typing 70 characters stops at 63.
  4. **Signal Forms have no "submitted" state**, only `touched`, `dirty` and `submitting`. To keep "messages only after Zapisz", the form's `onInvalid` sets a `submitted` signal, which is cleared when another column is chosen. Messages then update live, as with `f.submitted` before (the test that types a valid name after a failed save passes).
  5. `pattern` and `maxLength` skip empty values, as Angular's old validators did, so an empty name still shows only the "required" message.
  6. **zone.js's release-age exemption** had to stay until `pnpm remove zone.js` had run, because pnpm checks the lockfile it is changing. It was removed afterwards. `@angular/core` still lists zone.js as an _optional_ peer in the lockfile; it is not installed.
  7. `radioModel` stays a plain field: only the template changes it.
  8. The production `main` bundle grew from about 417 kB to 452 kB, mostly the Signal Forms code. zone.js is gone from the polyfills, which no longer exist as a file.

  **Added after the session:**
  - **`disabled(path, fn)` is deprecated in Signal Forms.** The two rules use `disabled(path, { when: fn })`. `@typescript-eslint/no-deprecated` is on and reports any deprecated API; nothing else in the app or the tests used one.
  - **A test timing problem that going zoneless introduced, missed in this session because the suite was not stress-run.** Without zone.js, Angular renders the modal's bindings just after the click that opens it, not at the end of the click, but still before the next paint, so a user never sees an empty text area. The "Kod sql" heading is static and appears first. The tests waited for the heading and then read the text area at once, so under load they could read it empty. One normal run failed that way. `generateSql` in `helpers.ts` and the SQL modal test in `02-tables-and-sql` now wait until the text area has content; no assertion changed. Under 20 workers, 130 runs: 2 failures without the wait, none with it. The empty text area in step 6's first probe had this cause too, not the provoked error as first assumed.
  - **No template-driven forms left.** The relation buttons were `btnRadio` controls bound with `ngModel`, kept in step 7 (point 2 above). At the user's choice they are native buttons now: a `relationType` signal holds the choice, and the template sets `role="radio"`, `aria-checked` and the `active` class, as `btnRadio` did. `FormsModule` and `ButtonsModule` are gone, and so is the side form's `ngNoForm`. The selected button looks the same.
  - **No method calls for rendering.** The side form's messages called `hasNameError(kind)`, which ran on every change detection pass. They read `nameErrors()` and `showNameErrors()` (computed signals) now. `@angular-eslint/template/no-call-expression` forbids such calls; event handlers stay allowed. The rule cannot tell signals from methods, so the signals the template reads are in its `allowList`, and a new one has to be added there.
  - **The SQL text no longer carries the template's whitespace.** The text area interpolated `{{ sqlCode() }}` between its tags, so the template's indentation was part of the text: a first line of 14 spaces and a last line of 12, also in what users copied. After the switch to 4 spaces the markup looked broken, because the formatter must not re-indent text area content. The text area binds `[value]="sqlCode()"` now. **Changed assertions:** the 23 SQL snapshots lost exactly that frame (14 leading spaces, a line break and 12 trailing spaces) and nothing else; a script checked each file had that frame before removing it. With the frame gone an empty diagram's SQL is empty, so the tests no longer wait for a non-empty text area: `afterNextRender` in `helpers.ts` waits two animation frames, by which time zoneless Angular has rendered. 130 runs at 20 workers pass.
  - After these changes: lint, format check, 46 unit tests, build, three Playwright runs in a row (26 passed), and 130 runs at 20 workers.

- Session 6: **done** (2026-12-16). Steps 1–6 finished, nothing left over. No Playwright test or assertion was changed.

  **Result.** `.github/workflows/ci.yml` in the repository root runs on a push to any branch, on pull requests and by hand (`workflow_dispatch`). There are two parallel jobs on `ubuntu-24.04`. `checks` runs `pnpm lint`, `pnpm format:check`, `pnpm test` and `pnpm build`. `e2e` installs Chromium with its system libraries, runs `pnpm e2e`, and on failure uploads `e2e/test-results/` (traces) for 7 days. Permissions are `contents: read`, checkout has `persist-credentials: false`, and no secrets are used. A newer push to the same ref cancels the older run. `actionlint` 1.7.12, with shellcheck 0.12.0, reports no errors (release binaries in the scratchpad, checksums verified). Every command of the workflow passed, in order, in two fresh clones of `angular-22` with `CI=true`: the frozen install, lint, format check, 46 unit tests, build, and `pnpm e2e` (26 passed, 5 skipped). Stress runs: `--repeat-each=5 --workers=20` (130 passed), and `--repeat-each=3` pinned to 2 CPU cores with `taskset`, where Playwright still started 10 workers (78 passed).

  **Where the plan and the code differ, or the plan left something out**
  1. **Action versions:** the plan's releases are still the newest, and all are older than 7 days (setup-node v7.2.0 is the youngest, from 2026-12-02). Dates were checked with the GitHub releases API, and SHAs with `git ls-remote`. `actions/cache` was added: v6.1.0, `55cc8345863c7cc4c66a329aec7e433d2d1c52a9`, from 2026-06-26.
  2. **setup-node's `cache: pnpm` cannot work here.** setup-node v7.2.0 runs `pnpm store path` during its own step, before `corepack enable` has made pnpm available. The workflow instead caches the folder `pnpm store path` prints, with `actions/cache`, keyed by `pnpm-lock.yaml`. setup-node's automatic cache only applies when `packageManager` names npm, so it stays off.
  3. **Step 4 was already done:** `e2e/playwright.config.ts` had `forbidOnly: !!process.env.CI` (dot access, which lint and the type check accept) and `retries: 0`, and leaves `workers` at the default. Checked in a scratch clone: with `CI=true`, a stray `test.only` fails the run with exit code 1.
  4. **The release-age exclusions in `pnpm-workspace.yaml` are still needed, and CI depends on them.** Without them, `install --frozen-lockfile` fails today: 17 entries are younger than 7 days (`ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION`). The youngest are `playwright@1.66.0`, `@playwright/test@1.66.0` and `playwright-core@1.66.0`, published 2026-12-10 between 19:53 and 19:57 UTC, so the entries can go only after **2026-12-17 at about 20:00 UTC**, not on the morning of the 17th as the comment there suggests. Re-run the frozen install without them before deleting them.
  5. The `e2e` job builds the app again, because `pnpm e2e` builds first. This keeps CI to the package scripts, at the cost of about one extra build minute.
  6. `playwright install --with-deps chromium` runs even when the browser cache hits, because the system libraries are not in the cache. The cache key is the version `pnpm exec playwright --version` prints (1.66.0).
  7. The artifact path is `erd-tool-app/e2e/test-results/`: `upload-artifact` resolves paths from the repository root and ignores `defaults.run.working-directory`. A deliberately failing probe test confirmed that its `trace.zip` lands there.
  8. **The local run differs from CI in two places.** pnpm came from the wrapper script (`exec corepack pnpm "$@"`), not `corepack enable`. `--with-deps` needs `sudo`, so it was run with `--dry-run` ("All system dependencies are installed."), followed by `playwright install chromium`.

  **Added at the user's request:** `no-console` allows only `console.error`, in the app and the tests. Nothing had to change: the code had no other console calls. The rule applies to TypeScript only; `src/config/mxgraph-config.js` is not linted and has no console calls. CI enforces it through `pnpm lint`.

  **Pushes to every branch, at the user's request:** the plan ran pushes on `master` only, so a pushed branch was not checked until a pull request was opened. `push` now matches every branch (`'**'`; tags do not match). `pull_request` stays, because it checks the result of merging into the target, which can fail when both branches pass on their own. A branch with an open pull request therefore runs twice per push, once for each event. The concurrency group includes the ref, which differs between the two (`refs/heads/…` and `refs/pull/…/merge`), so neither cancels the other.

  **Left to the user on GitHub** (a session does not push):
  - Push `angular-22`: the push starts the first run (Actions tab). Open a pull request to `master` to check the merge result; its runs show on the pull request. All four actions come from `actions/`, so the default "Allow actions created by GitHub" setting is enough.
  - Optional: in the branch protection rule (or ruleset) for `master`, require the status checks `checks` and `e2e`. They can be selected only after they have run once.

- Session 7: **done** (2026-12-16). Steps 1–12 finished, nothing left over. Every fix has a test that failed against the build before it and passes after it.

  **Result.** On a fresh clone under Node 24.24.0: the frozen install, `pnpm lint`, `pnpm format:check`, `pnpm test` (69 unit tests, was 46), `pnpm build`, three Playwright runs in a row (32 passed, 5 skipped each; was 26), and `--repeat-each=5 --workers=20` (160 passed).

  **What changed**
  - SQL generation is in `src/app/sql/`. `readSchema` reads the diagram into plain data, `checkSchema` lists what MySQL would reject, and `generateSql` writes the SQL. The last two are pure and unit-tested. `Column`, `Table`, `ForeignKey` and `Relation` hold data only.
  - Columns live only in the table cells: `Table.columns` and the code in three files that kept it in sync are gone.
  - Each relation edge has the named style of its kind. `addEdge` takes the kind from the `relationType` signal, through a function passed to `Settings`.
  - Constraint names are `fk_<table>_<column>`, with `_2`, `_3` for a repeated name, and cut to 64 characters ending in an 8-digit FNV-1a hash. Nothing in the app reads the clock any more, and the e2e suite no longer fixes it.
  - Composite primary keys are one `PRIMARY KEY (a, b)` clause. The join table is generated like any other table, and its foreign keys come after those of the diagram's tables. A many-to-many relation holds its two tables only, and their keys are looked up when the SQL is generated.
  - The name rules, and their messages, are defined once in `NameValidator`. The side form reads them too.

  **Changed assertions and snapshots**, each because the behaviour was meant to change:
  - Step 4: the unit specs of `Column`, `Table`, `ForeignKey`, `Relation` and `Utility.getSqlRelation` went with the methods they tested. Their cases moved to `sql-generator.spec.ts` with the same expected text.
  - Step 6: the `isOneToOneRelation`, `isManyToManyRelation` and `isInheritanceRelation` tests went with those functions. `settings.spec.ts` replaces them.
  - Step 7: `one-to-one.sql`, `one-to-many.sql`, `reference-column-changed.sql` and `many-to-many.sql` have the new constraint names in place of `1704110400000_ID` and `1704110399990_ID`, and nothing else changed. The unit tests that expected time-based names expect the new ones.
  - Step 8: `two-primary-keys.sql` ends in `PRIMARY KEY (ColumnId, ColumnName)` instead of two inline keys. In `many-to-many.sql`, the join table has a space before its bracket and `PRIMARY KEY (`, like other tables. The new snapshot `many-to-many-key-changed.sql` was written by hand before the fix.
  - The duplicate-names message is unchanged, word for word.

  **Where the plan and the code differ, or the plan left something out**
  1. Step 4 already read columns from the cells, which give the same order as `Table.columns` in every state the app produces, so step 5 only deleted the list. Two outputs of step 4 differed from before, both outside the snapshots. A join table now comes after all tables; before, it came at the position of its edge, which mattered only when a table was added after a many-to-many relation. A table with no columns kept its opening bracket. Step 9 then turned that case into an error.
  2. The edge style defect (review item 4) was real but not visible in the browser. mxgraph keeps each edge's resolved style until it rebuilds that edge's view state, and nothing in the UI rebuilds it. A unit test shows the defect through `graph.getCellStyle`: a one-to-many edge took many-to-many arrows once that type was chosen. The relation screenshots were compared with the reference ones by eye after the change, and the arrows match.
  3. The unit tests now create a real `mxEditor` in jsdom, to test `readSchema` and `Settings`. Session 3 excluded `Settings` from unit tests because mxgraph was not loaded in them; Session 4 loaded it.
  4. Additions to step 9: the checks also report a many-to-many relation with an abstract side, whose table would not be created. Inherited columns that repeat a column name, and a join table named like a table, get the existing duplicate-names message.
  5. An abstract table whose primary key is composite loses only its first key column, as before. Abstract tables are not created and do not pass their primary key on, so the SQL is not affected.

  **Please check the Polish wording** of the new messages:
  - "Docelowa tabela nie może mieć złożonego klucza głównego" and "Żadna z tabel nie może mieć złożonego klucza głównego": a relation is refused.
  - "Tabela X nie ma żadnej kolumny", "Nazwa X jest zbyt długa. MySQL pozwala na najwyżej 64 znaki", "Klucz obcy T.C musi wskazywać na jednokolumnowy klucz główny albo kolumnę Unique tabeli R", and "Relacja wiele do wielu między tabelami A i B: …": checks before generating.
  - "Musisz podać nazwę tabeli": a table renamed to nothing on the canvas. A column gets the side form's "Musisz podać nazwę kolumny".

  **Left as it is, for the user to decide:** a foreign key column copies the type of the key it points at only when it is created or its reference column is changed. Changing the key's type afterwards leaves the two types different, which MySQL rejects. Nothing checks this yet.

  **Added after the session, at the user's request:** the canvas reaches the bottom of the window. It had a fixed `min-height: 55rem`, so in the suite's 1000px window it ended 45px short, and further on taller screens. The page is now a full-height flex column, and the canvas row takes the height left under the header. The 55rem minimum stays, so a short window still scrolls. Two new Playwright tests: the canvas ends at the bottom of the window (also at 1400px high and with the side form open), which failed before by 45px, and it keeps 55rem in a 600px window. 34 tests pass.

  **Also added after the session, at the user's request:** a click on empty canvas clears the selection. The side form's click listener consumed every canvas click, which also stopped mxgraph's own handling, so nothing was ever deselected; that was already so in the Angular 11 app. It now consumes only clicks on a cell. A new Playwright test (a selected relation, a table and a column, each cleared by a click on empty canvas) failed before the fix. It reads the selection from the marks mxgraph draws in its selection colour. 35 tests pass, and 175 at 20 workers.

  **Also added after the session, at the user's request: an English version** (`@angular/localize`, Polish the source language). Polish is built to the root of `dist/erd-tool-app/browser` and English to `en/`, and a link in the header switches between them. 54 texts carry stable custom IDs, in the template and through `$localize` in TypeScript, and `src/locale/messages.en.json` holds the English. A missing English text fails the build, and `@angular-eslint/template/i18n` fails lint on unmarked template text. Strings in TypeScript are not checked by lint. `@angular/localize@22.3.3` got a release-age exclusion like the other Angular 22.3.3 packages, deletable on the same date. The Polish suite passes unchanged. Two new Playwright tests cover the English build and the language link, and passed 80 runs at 20 workers. Fresh clone: install, lint, format check, 69 unit tests, build and 37 Playwright tests pass.

  - Please check the English wording in `messages.en.json`.
  - The SQL modal's close button is labelled "Close" in both languages, as it always was, because the tests find it by that name.

  **Also:** `angular.json` has an uncommitted change that this session did not make: `"analytics": false`, written by the Angular CLI. It was left out of every commit. It makes `pnpm format:check` fail in this working copy until it is formatted (`pnpm format`) or reverted.
