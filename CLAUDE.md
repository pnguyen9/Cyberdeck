# Working on Cyberdeck

Conventions for anyone (or any assistant) working in this repository. The README's
**Development** section explains how to build and run; this file covers how work is finished.

## Setup

- Use the Node version in `.nvmrc` (`nvm use`), 22.18 or later: `npm run messages` runs TypeScript in Node directly. An older default Node (npm without workspaces)
  makes `npm test` and `npm run typecheck` exit 0 without running anything.
- Browser checks: `npm run checks [-- name…]`; desktop builds: `npm run checks:desktop`; both:
  `npm run checks:all`. A whole run goes in groups at once, one per two threads of the machine (6 on 12 threads;
  `--groups=<count>` for another count), balanced by the last run's durations, the desktop checks in a group of
  their own; named checks run in one group. Output
  lands in `checks/output/<check>/`, each group's in `checks/output/group-<number>.log`, and the run ends with one
  summary of the failures. A run of N groups takes the port offsets `CHECKS_PORT_OFFSET` to `CHECKS_PORT_OFFSET`
  + N − 1: set it (e.g. `7`) when another run, or another copy of the repository, may be using the ports at the same
  time. A port clash looks like a failing check: rerun with an offset before suspecting the code. Stopping a run
  (Ctrl-C, SIGTERM) stops its browsers and servers too.

## Architecture

Clean architecture, with Vue composables as presenters. `npm run lint` enforces most of what follows; where a rule
and this text disagree, the rule in `eslint/` is the reference.

### Packages

- `core`: the story format, its runtime and everything about projects and archives, in plain TypeScript (no Vue). It
  runs in browsers and Node alike, so it is pure: no page, no file system, no clock.
- `stage`: the player and the screens both applications share (Vue), over core.
- `desktop`: the Electron shell (main process, preload bridge, channels), over core.
- `cyberdeck` (the editor) and `datajack` (the library): the two applications, over core, stage and desktop. Each has
  `src/` for the page, `electron/` for its desktop main and `shared/` for the bridge contracts both sides read.
- `messages`: the message compiler, build tooling only. It turns a package's `messages/<language>.json` into typed
  modules (see Generated files), and the guide's into `packages/messages/guide/`, which only the guide's build reads;
  no package imports it, and the applications ship only what it wrote. Its code is
  TypeScript that Node runs directly (`npm run messages`, through `scripts/compileMessages.mjs`), so its own imports
  name their `.ts` files. The functions the compiled messages call, `select` and `plural`, are stage's
  `shared/messageFormat.ts` (`@cyberdeck/stage/messageFormat`).

A package imports only the workspace packages its `package.json` depends on, by their `@cyberdeck/` name; the two
applications never import each other. Inside a package, imports are relative.

### Layers inside a package

Each package's folders under `src/` sit in a layer order (`LAYERS` in `eslint/layers.mjs`). A folder imports only
folders of lower layers: never one beside it, above it, or the loose files of `src/`. From the bottom:

- `model/` (applications): plain types, constants, errors and pure functions; no Vue, only types from the stage
  barrel. Core's own order runs `shared` → `format` → `runtime`, `pagination`, `assets` → … → `project`.
- `i18n/`: every word a user sees comes from here: the messages compiled from the package's
  `messages/<language>.json` into `i18n/generated/` (the `Messages` type, then a folder per language, which take
  their own layers, placed by `eslint/layers.mjs` itself), `messages.ts` reading them in the current language
  (cyberdeck's composable is apart, in `useCyberdeckMessages.ts`, so that Node scripts read the words without stage's
  components), and the `*Sentences.ts` files picking whole messages by code. Desktop's dialogs (unsaved changes,
  folder pickers) read desktop's own messages, through `dialogMessages` in `dialogLanguage.ts`. The one exception is
  story content: the editor's built-in sample story (`cyberdeck/src/importing/sampleStory.ts`) is a story written in
  each language, not interface words, and stays in code.
- `ports/`: interfaces the features are handed for what lies outside (stage's timers, datajack's page time). A port
  used by one feature can sit beside it instead (`useProjectsScreen.ts`'s `ProjectsScreen`, `editorSurroundings.ts`).
- Feature folders (stage `input`, `player`…; cyberdeck `projects`, `editing`…; datajack `profiles`, `library`…): the
  presenters (`useSomething.ts`) that own a screen's state and commands, the views (`.vue`) that render it, and the
  pure helpers they share.
- `platform/`: the adapters implementing ports over browser, IndexedDB or desktop-bridge APIs
  (`browserProjectsScreen.ts`, `indexedDbProjectStore.ts`). Only the composition roots import it.
- Composition roots, the loose files of `src/`: `App.vue` and `main.ts` in an application, `index.ts` (the package
  entry) in stage. They build the adapters and provide them to the features.

A new folder holding code must be added to its package's order in `eslint/layers.mjs`: the config refuses to load
while a folder is unplaced. Pick the lowest layer above everything the folder imports.

### Adding a feature

1. The presenter: a composable in the feature's folder that owns the state and the commands, taking every outside
   dependency (store, clock, scheduler, screen focus) as a parameter or through an injected port. Its test, in the
   package's `tests/`, drives it without mounting a component.
2. The view: a `<script setup lang="ts">` component that renders the presenter's state and forwards events to its
   commands. No logic beyond binding, no sentences built in the template.
3. The words: new keys in the package's `messages/en.json` and `fr.json`, each with its `"@key"` description, then
   `npm run messages`. English and French both (see French text below). Pass counts and values to a message as named parameters; a sentence the code
   chooses is a whole message, never translated fragments joined, and a phrase around a value is one message with
   the value as a parameter, so each language orders its words. Lists go through stage's `listText` (or `shortListText`
   after a label). No message starts or ends with white space (the compiler refuses it): the code adds the space
   between whole sentences or between a name and a separate note. A value shown in its own element (code, a link) is
   cut out of its message with stage's `styledMessage` and rendered by `StyledMessage` (or with `aroundValue`, for a
   value the view draws itself, such as a link), and the package's `cutMessages` test lists the message.
4. Any browser or Node API (storage, timers, `Date.now`, focus, downloads, audio): declare a port, implement it in
   `platform/`, and provide it from the composition root. Tests hand the presenter a fake.
5. Domain rules that do not depend on Vue go in core (or the application's `model/`) and are tested there.

### Anti-patterns

- Module singletons and service locators: state lives in a presenter or a store the composition root creates and
  provides; nothing is reached through a global registry.
- God files and components: one responsibility per file; a presenter that grows several concerns is split.
- Logic, sentences or bare words in templates: the words come from the message files.
- Reading or changing the DOM to render (`querySelector`, `innerHTML`): update reactive state and let the template
  re-render. Template refs only for focus, measuring and scrolling, through a screen port.
- The clock, timers or `Math.random` in pure code: take the time, the scheduler or the seed as a parameter.
- Import cycles, between files or between folders, and imports reaching upward or sideways in the layer order.
- Duplicated logic: shared behaviour moves down to the lowest layer or package both users can import.

### What the lint enforces

`eslint.config.mjs` composes one module per guard from `eslint/`; a later block overrides an earlier one for the files
both match.

- `base.mjs`: the strict presets (`vueTsConfigs.strictTypeChecked`, `flat/recommended-error`), `id-length` 2, the DOM
  bans of `domRestrictions.mjs` for every source file.
- `stylistic.mjs`: layout (4 spaces, `max-len` 160, one argument per line when broken, blank lines around blocks).
- `vue.mjs`: no bare strings in templates, script setup only, `lang="ts"`, type-based props and emits.
- `scripts.mjs`: build scripts and browser checks run untyped and may read the DOM they test.
- `corePurity.mjs`: core reaches no host global but its runtime (`crypto`, `Blob`, the compression streams,
  `Response`, `TextEncoder`/`TextDecoder`), and no clock, timer or `Math.random`.
- `globals.mjs`: stage and the applications reach browser globals and the clock only in `platform/` and the
  composition roots; desktop code and Electron mains reach no page-only global; `shared/` reaches no host global.
  The lists come from `hostGlobals.mjs` (the `globals` package), checked by the `local/no-host-globals` rule of
  `noHostGlobals.mjs`.
- `clock.mjs`: every `no-restricted-syntax` ban, ESLint keeping one set per file: no `import()` or `import('…').Type`
  in package code but of a module in the same folder, so the layer bans see every import, and the clock and chance
  bans pure code shares.
- `layers.mjs`: package imports, layer order per folder, no `.vue` imports from `.ts` (but `index.ts`, `main.ts`), no
  Vue in core or `model/`, test helpers only in tests; the root build files and `scripts/` reach a package only through
  its `package.json` exports, never its `src/` by path (but the message compiler's); it also refuses an unplaced folder.
- `sizes.mjs`: `max-lines` 500, `max-lines-per-function` 250, `complexity` 30; tests and browser checks 650, 160
  and 25. A file or function that hits a limit is split; the limit is never raised. The compiled messages have no
  file length limit, and no line length limit either, like the message files.
- `typedProjects.mjs`: the tsconfig projects the type-aware rules read.
- `scripts/importCycles.mjs`, run by `npm run lint` after ESLint: fails on any file or folder import cycle, dynamic
  imports included (`scripts/repositoryLayout.mjs` gives it and the config the package layout).
- `knip.json`, run by `npm run lint` last: fails on a file, export or dependency nothing uses. An export only tests use
  passes: move it to the tests. `scripts/unusedMessages.mjs` does the same for messages, in `npm test`. Find out why
  something is unused before deleting it: its call may have been lost.

## Words and syntax

- README **## Vocabulary** is the shared language: use its words in code, docs and discussion. A
  feature bringing a new notion adds its row there.
- The writing syntax reads as prose, a bit like Gherkin; keep new syntax readable as sentences.
  Advanced features need logic (algorithmic thinking), never "programming": describe them that way.

## Generated files

- The guide's `docs/guide/index.html` and `guide.md` (and `docs/guide/<language>/` for each other language with a
  message file) are built from `docs/guide/guide.template.html`, its structure and story examples, and
  `docs/guide/messages/<language>.json`, its words: never edit them by hand. `npm run guide` compiles the messages
  and builds them (`scripts/buildGuide.mjs`); a test fails while either is stale. The guide's messages may hold
  `<strong>`, `<em>`, `<code>` and `<kbd>` tags, and link tags whose `<a>` the template's placeholder gives
  (`scripts/guidePage.mjs`). `npm run guide:images` builds it, then retakes the screenshots.
- `packages/<package>/src/i18n/generated/` is compiled from `packages/<package>/messages/<language>.json`: never edit
  it by hand. `npm run messages` compiles every package (`packages/messages/src/messagePackages.ts` lists them, with
  the sections each loads on demand, and a test fails while a `messages/` folder is unlisted); a unit test fails while
  any committed output is stale. English is the source:
  its file sets the keys, the parameters and the `Messages` type, and its `"@key"` descriptions, one for every
  message (the compiler refuses a message without), become doc comments. Messages are ICU MessageFormat with named
  parameters and CLDR plurals. Beside the language folders, `generated/languages/` gathers every language's module by
  its code; the package's `src/i18n/messages.ts` reads it through stage's `messagesOf`.
- Adding a language: its code in `LOCALES` (stage's `src/i18n/locales.ts`), and its `messages/<code>.json` in every
  package with a `messages/` folder (the guide's `docs/guide/messages/` only once its translation is asked for: it
  builds a page per language it has a file for), then `npm run messages`. The compiler refuses a message file for a code missing
  from `LOCALES`, and the typecheck fails while a package lacks the file of a code listed there, then names each table
  written per language (list formats), which take the new language too.

## French text

- Natural French, not a translation: non-breaking spaces (written `\u00a0` in the message
  files, `packages/{datajack,stage,cyberdeck,desktop}/messages/fr.json`) before
  `: ; ! ? »` and after `«`; curly apostrophes (’).
- Plurals agree with the count wherever it is known; 0 and 1 are singular (`count <= 1`, CLDR's `one` in the JSON
  files). Pass the count or the array to a message rather than a joined string. Only when no count can reach the
  message, use the classic parenthesised plural: « 3 fichier(s) importé(s) ».

## Finishing a version

Once a version's features are all in (not between them), in this order:

1. Unit tests and typecheck (`npm test`, `npm run typecheck`); new tests and browser checks for the
   new features.
2. All web checks and desktop checks. They take about half an hour together: run them once, at the
   end, rather than after every small change; a targeted check is enough along the way.
   A version of localised changes (a sample, one view, one package) runs only the checks its changes
   reach: the checks of the touched feature and of the code that uses what changed (follow shared
   helpers and components to their callers). Desktop checks only when desktop code or what it
   packages changed. Its review is scoped the same way: `/code-review` over the files where bugs can
   hide (shared code, new interaction logic), not the whole diff; checks, docs and samples already
   exercised by their checks need none. A usability review only when a new screen or interaction
   was not designed with the maintainer beforehand.
3. Two reviews of the whole diff since the previous tag, run in parallel:
   - `/code-review high --max-findings all <previous tag>...HEAD`, without `--fix`: bugs,
     optimisation (efficiency, dead code, duplication, reuse of existing helpers) and the
     `CLAUDE.md` conventions. Its opening line must show cleanup angles (`3+5 angles`); a bugs-only
     run needs a separate optimisation review. `/simplify` is not run on top: these cleanup angles
     are its review;
   - usability and GUI, with a fresh eye (an agent: `/code-review` does not cover it).

   Pool the findings of both, then fix them by package, not by review: one worker for `core` and `stage`, one for
   `cyberdeck`, one for `datajack` and `desktop`, so each owns its files and none carries every fix.
   A finding spanning two groups goes to one worker. A small round of fixes can stay with one worker.
4. Rerun the tests and checks after the review fixes.
5. Documentation: README (and its Vocabulary), the guide (`npm run guide:images`), CHANGELOG.
6. Reread every French string added or changed since the last tag:
   `git diff <tag> -- packages/datajack/messages/fr.json packages/stage/messages/fr.json packages/cyberdeck/messages/fr.json packages/desktop/messages/fr.json`.
7. Bump the version in the root `package.json` and every `packages/*/package.json`.
8. `npm run release`, once the version's content is settled (not once per late fix).
9. Commit locally, then stop: pushing, tagging and publishing a GitHub release are the
   maintainer's call. A pushed tag is never rewritten; later fixes go in the next version.
   Pushing a `v*` tag publishes the apps and guide on GitHub Pages (`.github/workflows`).
