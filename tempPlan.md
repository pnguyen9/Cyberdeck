# Pending plan

Work planned but not started, kept here so it follows the repository to any machine. Delete this
file once the plan is done or moved elsewhere.

## Working from any computer

This file is the plan's only record. An assistant's memory stays on the computer it was written on,
so nothing here may depend on it: every decision, every lesson and the progress below live in this
file, in the repository.

- **Progress.** Each task adds its line to "Progress" at the end of this file, in the same commit as
  its work: what was done, the commit, the test count, what comes next. A new session reads this
  file and `git log` and resumes from them alone.
- **Moving between computers.** Push at the end of a session (with the maintainer's OK), and on the
  other computer `git pull` before starting. A half-done task is committed as such, with its
  Progress line saying what is left, rather than left in a working tree.
- **Setting up a computer** (the README's "Development" section has the details):
  - `git clone https://github.com/pnguyen9/Cyberdeck.git`, then set the commit identity in the
    clone: `git config user.name pnguyen9` and
    `git config user.email 22443655+pnguyen9@users.noreply.github.com`. Check `git config user.email`
    before the first commit.
  - Node 22 through nvm (`nvm use` reads `.nvmrc`), `npm install`, then once
    `node node_modules/electron/install.js` (install scripts are disabled).
  - Google Chrome for the browser checks (`google-chrome`, or its path in `CHROME`), and a desktop
    session for the Electron checks (`npm run checks:desktop`).
  - Verify the setup before any change: `npm test`, `npm run typecheck`, and one check
    (`npm run checks -- storyboard`). All must pass on the untouched clone.
  - Clone FOV Atlas beside it as the reference this plan copies from:
    `git clone https://github.com/pnguyen9/FOV-Atlas.git`.
  - The working rules (short sessions, one task per fresh agent, Opus for judgment, reviews) come
    from the claude-setup repository (`https://github.com/pnguyen9/claude-setup`), whose `CLAUDE.md`
    the user-level `~/.claude/CLAUDE.md` imports; the project's own rules are in `CLAUDE.md` here.

## Effort, measured against FOV Atlas

FOV Atlas went through the same plan in one long day (2026-12-08): 142 commits, about 30 agent
tasks (8 items, import cycles, its messages to JSON in about 6 batches, 7 more batches found by the
closing audit, 2 reviews, a round of fixes, 6 `/simplify` agents). It started with strict ESLint
already in place and no file over about 600 lines.

Cyberdeck is about two and a half to three times that: about 40,700 lines of source against 18,800,
three god components (2,300, 1,534 and 942 lines) and 15 files over 500 lines, no ESLint, and
messages in two languages across three packages. Expect 3 to 4 days of sessions without item 9,
4 to 6 with it, in tasks sized to finish under about 150k of context:

| Work | Tasks |
|---|---|
| PlayerView (items 1, 2): the riskiest, behaviour must not change; a targeted browser check after each step | 3–4 |
| StoryboardTab, LibraryView, EditorContext, injected globals (items 3, 4, 5, 7) | 4–5 |
| ESLint from nothing (item 6): expect hundreds of warnings at first | 2–3 |
| Closing audit batches: MapView, ProfilesView, SettingsPanel, TagTextEditor, openProject, storyRuntime, storyFormat and more are over 500 lines | 8–12 |
| Lint guards, the CLAUDE.md Architecture section, reviews, fixes, `/simplify` | 6–8 |
| Item 9, messages as JSON (optional) | 5–8 |

Then a version is finished as `CLAUDE.md` describes ("Finishing a version"), with every web and
desktop check.

Suggested order: item 6 first, as a short task with the size guards only as warnings, because its
counts show how much the audit will find; then items 1 to 5, 7 and 8; then the closing phase.

## What to copy from FOV Atlas

Paths are in the FOV Atlas repository.

- `eslint.config.js`: the `layerBan(name, message)` helper (static and dynamic imports, literal
  paths only), the `viewRules` helper shared by views, browser globals banned outside the adapter
  folder, and the size guards `max-lines` 500, `max-lines-per-function` 250, `complexity` 30
  (generated files exempt). The rule there: split a file that hits a guard, never raise the limit.
- `tests/unit/importCycles.test.ts`: fails on any import cycle, type-only ones included.
- State per visit, never module singletons: `create*()` factories, provided and injected under
  `InjectionKey`s through `provide*()` and `use*()`, with one `injectProvided` helper
  (`src/state/provided.ts`); created at the composition roots (`src/main.ts`, `src/App.vue`).
- Browser adapters in `src/platform/` (`browserPage.ts`, `browserStorage.ts`), bound only by the
  composition root; views reach them through injected ports.
- Presenter composables beside their page (`src/pages/compare/useComparePresenter.ts`,
  `src/pages/measure/useMeasureRun.ts`), tested without the template through
  `tests/unit/visitState.ts` (`runInVisit`, which runs a composable under `app.runWithContext`).
  Tests fake the outside through what the roots provide, never through `vi.mock` or a stubbed
  global.
- Lib code returns codes, and views word them with `useMessages()`.
- The `## Architecture` section of its `CLAUDE.md`: the model for phase C below.
- For item 9: the compiler in `src/i18n/compile/` over `@messageformat/parser` (pinned to an exact
  version), `messages/en.json` with `"@key"` descriptions, and `src/i18n/sentences.ts` for whole
  messages combined in code.

## Architecture review (2026-12-08, at 3.12.0)

A read-only review of how logic and UI are split, how dependencies are injected, and how readable
the code is. Nothing below has been implemented yet. Line numbers date from 3.12.0: recheck them
first. Work through the items one task at a time, each committed and checked before the next.

### Findings

- **Logic and UI.** `core` is pure and tested (StoryRuntime, storyboard transforms, the OpenProject
  service). Three components do too much:
  - `packages/stage/src/components/PlayerView.vue` (2,300 lines): typing, auto and skip timers,
    choices, progress, autosave and slots, audio and video, input. None of it can be tested without
    a browser.
  - `packages/cyberdeck/src/projects/StoryboardTab.vue` (1,534 lines): the edit, save and discard
    state machine, focus, selection, cut and paste, drag.
  - `packages/datajack/src/library/LibraryView.vue`: save and progress parsing and merging inline.

  Lesser cases: `MapView.vue`, `ProfilesView.vue`. The fitting pattern is feature composables as
  presenters (state and commands, tested with Vitest without mounting), with timing in a plain
  class given a clock and a scheduler.
- **Injection.** The package graph points one way (core → stage → apps), stores are chosen at the
  composition root (`cyberdeck/src/App.vue`), OpenProject takes its dependencies in its
  constructor, and provide/inject is typed and sparse. Weak spots: `setTimeout`, `new Audio`,
  `new Date()` and `window.datajackDesktop` used directly in components (for example
  `PinDialog.vue`); `EditorContext` (about 18 members) acts as a service locator; no ESLint.
- **Readability.** Naming is good. Comments follow the rules but are often dense and hard to read
  cold (for example near `PlayerView.vue:196`); 670 lines are over 160 characters.

### Items, in priority order

1. Extract playback (typing, waits, auto and skip, locks, choices) from PlayerView into a
   composable or class with an injected scheduler and clock, with tests. (Large)
2. Move PlayerView's saves and progress into `useSaves`, and its cues into `useCues` behind an
   audio port. (Medium)
3. Split StoryboardTab into `useStoryboardEditing` and `useStoryboardSelection`. (Medium)
4. Move LibraryView's `readSaveOrProgress`, `loadProgress` and install reporting into a tested
   module. (Small)
5. Split `EditorContext` into the project model and the editor's navigation. (Medium)
6. Add ESLint, modelled on FOV Atlas's `eslint.config.js` (Vue, TypeScript strictTypeChecked, a
   ban on rendering through the DOM, id-length, warnings fail the run): max-len around 140 with
   message files exempt, size and complexity warnings, no `Date` or `setTimeout` in `core`. (Small)
7. Pass `now()` and the desktop bridge in, instead of reading globals in leaf modules. (Small)
8. Rewrite the densest comments as plain sentences. (Small, ongoing)
9. **Messages as JSON, one file per language.** Scheduled after the gate audit: see "Every word in
   JSON files" under the features below, which adds the guide and the lint guard to it.
   - Today: TypeScript tables `{ en, fr }` per area in `packages/{stage,cyberdeck,datajack}/src/i18n/*.ts`,
     `fr` typed as `typeof en`, plurals as hand-written `count <= 1` functions, the locale from
     `stage/src/i18n/locale.ts` (`LOCALES`, `useMessages`).
   - Target: `packages/<package>/messages/{en,fr}.json` (Japanese possibly later). Flat keys
     prefixed by area (`cast.filesAdded`), ICU MessageFormat with named parameters and CLDR plurals
     (`{count, plural, one {# fichier} other {# fichiers}}`). A build step compiles `en.json` into
     typed functions, so a missing key or parameter fails the build.
   - Why: JSON is easier to read than message code, translators and platforms (Crowdin, Weblate)
     edit it directly, and it matches Flutter's ARB and gen-l10n.
   - Compiler: FOV Atlas went with its own build script over `@messageformat/parser` after
     rejecting Paraglide (too many dependencies, its own locale runtime). Reuse that approach
     (`src/i18n/compile/` there).
   - Sentences built with logic become several whole messages chosen in code (word order differs
     in Japanese): the nested ternaries in `definitionsMessages.ts`, the assembled reasons in
     `cssReasons.ts`.
   - In the same task: sort with an `Intl.Collator` for the interface locale (`localeCompare`
     without a locale in `datajack/src/library/gameLibrary.ts` and `core/src/progress/progress.ts`)
     and format counts with `Intl.NumberFormat`; `toLocaleLowerCase()` without a locale in `core/src/archive/gameArchive.ts` (~661) too.
   - Order: datajack first as the pilot (8 files), then stage, then cyberdeck, one package per task.
   - It retires the CSV round-trip for translators (plain-text CSVs with a mapping back to the
     code, kept outside the repository on the work laptop; the JSON files replace them, so nothing
     needs to be carried over). French rules are unchanged
     (`\u00a0` in the JSON). When it lands, update CLAUDE.md ("French text" and the diff path in
     step 6 of "Finishing a version", which becomes `packages/*/messages`).

### Closing phase, after every item and bug fix

A. **Architecture audit, as a gate.** A fresh reviewer who hasn't seen this plan checks the whole
   codebase against clean architecture with composables as presenters:
   - views only render state and forward events;
   - presenter composables own state and commands and are tested without mounting;
   - model and library code is pure;
   - every outside dependency is injected (clock, timers, data source, storage, audio, desktop
     bridge);
   - none of these: module singletons, service locators, god components or files, import cycles,
     a layer importing upward, logic or sentences built in templates, duplicated loading code,
     components changing shared state outside its commands.

   Each finding becomes one more refactor item, then audit again. Move on only when it comes back
   clean (cosmetic findings don't block).
B. **Detailed lint guards**, each rule landing with its fixes and the lint passing with zero
   warnings: layer boundaries per folder and no import cycles; browser globals (`fetch`,
   `setTimeout`, `Date`, `localStorage`, `window`, `Audio`) only in adapter files. Core's guard
   allows, as its runtime, the Web globals that browsers and Node 22 both provide, which core runs
   in (the apps, the tests, the desktop main process): `crypto.subtle` (`archive/gameArchive.ts`, the
   archive's digest), `Blob`, `CompressionStream`, `DecompressionStream` and `Response`
   (`archive/zip.ts`), `TextEncoder` and `TextDecoder` (the archive, backup and docx readers), and
   ECMAScript's `Intl`; any other global in core is an error. No bare strings
   in templates; size and complexity limits set just above the largest values after the refactor;
   Vue rules (script setup only, explicit emits, no mutated props).
C. **An Architecture section in CLAUDE.md**: the layers and what belongs in each, how to add a
   feature (presenter composable and its test, then the view, plus a port for any browser API),
   the anti-patterns, and which rules the lint enforces.

### Closing phase A, first audit (2026-12-09): refactor tasks

Two fresh read-only reviewers (core+stage; cyberdeck+datajack+desktop). Line numbers are from
HEAD at be06949: recheck them. One task per fresh agent, committed and checked before the next.
Order: wiring and small fixes first, so the presenter tasks build on injected dependencies.

Small (S):
- A1. Injection from the roots. ProjectEditor.vue builds its own scheduler and reads
  `currentDate` (App.vue already has both): pass them down. PlayerView.vue builds scheduler,
  clock, `currentDate`, audio and save files (49–51, 113–115); LibraryView.vue:106 builds
  save files: inject all from each app root. MapView's `createBrowserClock` too.
- A2. Browser globals into `platform/`: `fontWidth.ts` (injected into CastTab),
  `unsavedChanges.ts` beforeunload, the IndexedDB stores, `location.origin` in the desktop
  stores, `stagePicture.ts` image cache (module-level, duplicates `browserPictures.ts:75–90`),
  `textboxLayout.ts:28` canvas, PlayerView's author stylesheet and font loading (272–295) as a
  `browserAuthorStyles` port, SettingsPanel's `speechSynthesis`.
- A3. Duplicated helpers: `checkedSegment`/`readOptional` into `@cyberdeck/desktop/files`;
  JSON `parse` (desktopProjectStore, desktopLibraryStorage, desktopProfileStore) into
  `desktop/invoke`; the IndexedDB `run` transaction helper shared; the stored-JSON read/write
  in appLook, playerSettings, saveStore, locale as one `storedJson` helper.
- A4. Package boundaries: stage test helpers (`effectScopes`, `fakeTimers`, `memoryStorage`)
  exported from a `@cyberdeck/stage/testing` entry; desktop's `projectLinks.ts` stops reaching
  into stage's source (own module or declared dependency); `projectLinks.test.ts` moves under
  `packages/desktop/tests`; `webBuild.test.ts` imports splash through an export.
- A5. Shared state through owners' commands: `recheckNewVersion()` on AboutApp (ProjectsView,
  LibraryView); `openPanel()`/`closePanel()` on the shortcut store, `isPanelOpen` read-only.
- A6. Purity in core: `newSeed()`'s `Math.random` called from `saveData.ts:309` becomes an
  injected seed source; `authorCss.ts` returns only `why` (English sentences move to the
  app's i18n beside the French), and its module-level `lastChecked` memo goes; the `new Date()`
  default clock in `storyFormat.ts`.
- A7. Lists and sentences out of templates: `.join(', ')` in StoryLevel, ExportTab,
  StoryGraphView, StatePanel passed as arrays to messages with `Intl.ListFormat`; StageView alt
  text, GridMenu aria-label, MapView titles into messages or computed values. `touchTracker.ts`
  module-level `clickSwallowedUntil` and `performance.now()` (check whether 7a already fixed).

Medium (M), presenters with tests:
- A8. PlayerView: `usePanels` owning `openPanel` (written today by usePlayerInput, useSaves, the
  script and the template), then `usePlayerScreen` (announcement, end words, locked note, log
  mapping, plate looks) and `usePlayerLayout` (gauge, grid area, quick menu). Window and document
  listeners through the page port. May take two tasks.
- A9. MapView: pure `mapLayout.ts` (layout, curves, nearest card, arrow navigation, tab stop)
  with tests, and a `useMapView` presenter (page turns, focus, highlights).
- A10. SettingsPanel: `useRebinding` presenter over the keyboard port, with tests.
- A11. Cyberdeck views: `useStoryLevel`, `useProjectsScreen`, then the Import, Definitions,
  Cast and Index tabs (one task per one or two views). Split: A11a StoryLevel and ProjectsView
  (done); A11b ImportTab and DefinitionsTab (done); A11c CastTab and IndexTab (done).
- A12. Datajack views: `usePinDialog`, `useProfilesScreen`.
- A13. Roots: `useGameSettings` (datajack App.vue 110–234) and `usePreviewMap` (cyberdeck App.vue
  58–132).

Large (L), domain splits:
- A14. Core layers: `normalizeName` into `format/names.ts`; `storeImport` (with readControl's
  amount readers) into the importer layer or a `storing/` layer above both, so `format/` stops
  importing `importer/`; same check for `stage/` and `archive/`.
- A15. `storeImport` (385-line function) split into one storing step per concern.
- A16. `StoryRuntime` (30 fields, ~70 members): extract `RuntimeHistory` and `ProfileValues`.
  Two tasks.
- A16c. The playthrough's values as a collaborator of `StoryRuntime`: `countOf`, `wholeCountOf`,
  `inUnitsOf`, `counterOf`, `boundOf`, `listOf`, `setList`, `placeNumber`, `itemAt`, `textOf`,
  `heldValues`, `heldValueName`, `valueNamed`, `decide`, `undecide`, `holds` (with `compare`),
  `changeList`, `giveTaken`, over the snapshot's decisions, counters and lists. Then
  `playUntilStop`'s node switch split into one handler per node type, so that storyRuntime.ts
  loses its `max-lines` and `complexity` warnings.
- A17. `OpenProject` (~50 members): `addFiles` returns `AssetTarget`, wording moves to a CastTab
  presenter (S); then assets, languages and export as collaborators behind the facade (L). Split:
  - A17a (S): `addFiles` returns each file's target, worded by the cast tab.
  - A17b: the assets as a collaborator: `addFiles` with `withZipsOpened`, `setCover`, `withCover`,
    `assetUrl`, `saveWithoutUnusedFiles` and the files' writes and deletions.
  - A17c: the languages (`language`, `showLanguage`, `removeLanguage`, `changeLanguage`,
    `documentsIn`) and the export (`exportGame`, `exportText`, `backup`, `previewFrom`, `playable`)
    as collaborators, so that openProject.ts loses its `max-lines` warning.

Cosmetic (do not block; fold into nearby tasks): type-only cycle shortcuts.ts ↔
shortcutMessages.ts; `datajack/src/desktop/desktopInvoke.ts` alias; orphan doc comment
`desktop/src/secureApp.ts:46`; window keydown listeners in ChoiceMenu, SettingsScreen,
ShortcutsPanel, GalleryView.
StoryboardTab reads `document.activeElement` inline for its screen port (noted by A11a): move it
into a `platform/` adapter like `browserStoryLevelScreen.ts`, in A11c or the re-audit. Done in A11c
(`platform/browserStoryboardScreen.ts`).

### Bundled text fonts (asked 2026-12-09, after A17, before the re-audit)

The text box font is `Georgia, "Times New Roman", serif` (`stage/src/textboxLayout.ts`), measured
by canvas to cut pages. Windows has Georgia; Linux Mint has neither font and falls back to Noto or
Liberation Serif, with other widths. So the same game is cut into different pages per machine: the
author sees one cut, a Linux player another. The checks author-css, fonts and sample-page-cuts fail
on the Linux PC for this reason alone, identically at v3.12.0 and after A2 (checked in a worktree):
headless runs at a fixed 1280x720, so screen size and scaling play no part.
- Ship a free font with the apps for the text box and measure with it, loaded before the first
  page is cut. Gelasio (OFL) is metric-compatible with Georgia, so Windows cuts and the samples'
  built-in archives stay as they are; confirm by rerunning sample-page-cuts on both machines.
- The readable-font setting (`playerSettings.readableFont`, PlayerView's `.readable-font` rule:
  `Verdana, 'DejaVu Sans', …`) only swaps the drawn font while pages stay cut for Georgia, and
  Verdana is wider: check whether text overflows the box, and cut pages with the font actually
  drawn. Ship its font too (a free one made for legibility, such as Atkinson Hyperlegible, OFL),
  so it reads the same everywhere.
- Same question for the interface's `FONT_STACKS` in `stage/src/look/appLook.ts` (no paging
  there, so lower stakes): decide whether to bundle or keep system fonts.
- Fonts counted in the release size, licences in the repository, offline use kept (desktop and
  installed web app), guide and README mention if the look changes.
- Done when author-css, fonts and sample-page-cuts pass on the Linux PC and still on the other computer.

### Code layout through @stylistic (asked 2026-12-10, after A17, before the re-audit)

Layout rules from claude-setup's `CLAUDE.md` ("ESLint from the first commit"). Add
`@stylistic/eslint-plugin` 5.10.0 as a devDependency and, in `eslint.config.mjs`:
- `'@stylistic/indent': ['error', 4, { SwitchCase: 1 }]` and `'vue/html-indent': ['error', 4]`; in
  `**/*.vue`, `'@stylistic/indent': 'off'` and `'vue/script-indent': ['error', 4, { switchCase: 1 }]`.
- `'@stylistic/function-paren-newline': ['error', 'multiline-arguments']` and
  `'@stylistic/function-call-argument-newline': ['error', 'consistent']`. Not `minItems`: it joins
  long calls onto one line.
- `'@stylistic/padding-line-between-statements'`: `'always'` from `'*'` to `['if', 'for', 'while',
  'do', 'switch', 'try', 'block']`; `'always'` from `['const', 'let', 'var']` to `'*'`; `'any'`
  between declarations. Not `block-like` (without semicolons it matches arrow-function constants).
- `padded-blocks` stays off.
- Code generators that write indented output (scripts writing source files, such as message
  emitters) switch to 4 spaces, along with the tests that expect their text; otherwise the generated
  files fail lint or the tests.
- `eslint --fix` leaves a comment right after an outer-level opening `{`, `(` or `[` one level too
  shallow, since `@stylistic/indent` also accepts a comment aligned with the line above (20 such
  comments in FOV Atlas). After the fix, find comments indented less than the next code line and
  shift them.
- Then `eslint --fix`, check the result reads well (no joined long calls), tests and typecheck
  pass, and commit the reformat alone, with no other change in it.
- `max-len` goes from 140 to 160 (decided 2026-12-10), so two files fit side by side. Keep
  `ignoreUrls`, the `ignorePattern` exempting a line that holds only a string, and the message
  files' `'max-len': 'off'`. Fix what still exceeds 160 after the reformat here.

### Closing phase A, re-audit (2026-12-11): refactor tasks

Two fresh reviewers (core and stage; cyberdeck, datajack and desktop) found no import cycles, no
upward imports in core, no clock or randomness in core, no module singletons outside the caches
below, and presenters tested without mounting wherever they exist. What remains is presentation
logic still in a few large views, a few DOM uses outside `platform/`, two package dependencies the
wrong way, and god functions in core. One task per fresh agent, in this order, then audit again.

- R1 (S). Dependencies the wrong way and duplicated loading code:
  - `stage/src/app/aboutApp.ts:11` imports `@cyberdeck/desktop/addresses`: move
    `projectAddresses.ts` into stage (or core) and have desktop import it from there.
  - `AuthorError` lives in `cyberdeck/src/i18n/errorMessages.ts` and is imported by
    `openProject.ts`, `projectAssets.ts`, `indexedDbProjectStore.ts`: move to
    `projects/authorError.ts`.
  - `datajack/src/profiles/profileStore.ts:2-3` imports from `../../electron/`: the page/shell
    contract (bridge types, `checkedProfileName`) goes in a shared module both sides import.
  - IndexedDB opening is hand-rolled twice (`cyberdeck/src/platform/indexedDbProjectStore.ts:17`,
    `datajack/src/platform/indexedDbLibraryStorage.ts:25`) and has drifted: cyberdeck keeps a
    refused open for the whole session, datajack retries. One `openDatabase(name, version,
    upgrade)` in stage next to `runTransaction`, retrying; the two `platform/desktopBridge.ts`
    files as one `desktopBridgeAt(name)`.
  - `writeProjectFiles` in openProject.ts (restore, create from game) writes assets straight to
    the store: route it through `ProjectAssets` or say why not.
- R2 (S). `desktop/src/secureApp.ts:186-246`: `serveFile`'s folder-containment check and route
  matching, and `registerChannels`' `isPlainArgument`, as a pure tested module
  (`resolveAppRequest(url, pageFolder, routes)`), Electron I/O left in secureApp.
- R3 (S-M). Editor presenters missing:
  - `ExportTab.vue:14-93` (languages shipped, chapters included, `canExport`, the file-name
    suffix built with `.join(', ')`) as `useExportTab`, tested like `useImportTab`.
  - `ProjectEditor.vue:77-135` (language picking, `confirmLanguage`, `removeShownLanguage`,
    rename, backup) as `useProjectEditor`, tested.
  - `DetailsTab.vue:37-47` cover-shape rule (over 5% off 16:9) as a pure tested `coverShape`.
  - A speaks-only character's note has no test (noted by A11c).
- R4 (S-M). Browser APIs outside `platform/`:
  - window keydown listeners in `ChoiceMenu.vue:89`, `ProjectEditor.vue:146`,
    `ShortcutsPanel.vue:75`, `GalleryView.vue:51`: one injected key-listener port (ChoiceMenu
    through `PlayerPagePort.listenToInputs`).
  - `document.activeElement` in `GalleryView.vue:32`, `PlayerView.vue:319`, `BacklogPanel.vue:97`,
    `useDialogFocus.ts`, `useScrollEdges.ts`.
  - ResizeObserver created four times (`PlayerView.vue:534`, `GaugePanel.vue:58` with a
    module-level `cornerElements` Map, `components/stageWindow.ts:41`, `useScrollEdges.ts:30`):
    one `useObservedSize(elementRef)` over an injected observer factory.
  - Stage modules in the wrong folder: `stageWindow.ts`, `playerSurroundings.ts`,
    `pictureSurroundings.ts`, `animatedPictures.ts`, `spriteFeet.ts`, `gridLayout.ts`,
    `gaugeLayout.ts` sit in `components/`; `useDialogFocus.ts`, `useScrollEdges.ts` at the src
    root: move into `player/`, `app/` or `platform/`.
  - `PinDialog` writes filtered digits into its input by hand (noted by A12).
- R5 (S-M). `StoryGraphView.vue:40-160`: pan, zoom around a point, keep-box-in-view and the
  keyboard step table as a tested `useMapViewport`; instance `let` state into it. Check whether
  the graph words `'else'`, `'if …'` (:23-25) are syntax or need message files.
- R6 (M). `TagTextEditor.vue` (549 lines, `onKeydown` complexity 34): completion, `problemOf`,
  `pieces`, `tagHint`, `caretProblem`, `accept`, `insertTemplate` and the key-to-command map as a
  tested `useTagTextEditor`; `document.execCommand`, selection and `setRangeText` in a
  `platform/browserTextField` adapter. Split `completionAt` (`editing/tagText.ts:162`, complexity
  70) per context.
- R7 (M). `StoryboardTab.vue` (931 lines): `branchColor`, the name and decision lookups,
  `namesInView` and drag-and-drop translation (`closest('[data-lane]')`) into a tested
  `useStoryboardLabels` and the screen adapter; template split into toolbar, inspector and editor
  panels. `useStoryboardEditing` (252-line function): the Text view as `useStoryboardTextView`.
  `StoryboardGrid.vue` (504 lines): the card as `StoryboardCard.vue`.
- R8 (M). `LibraryView.vue` (795 lines): its `LibraryScreen` built inline (:80-89,
  `getComputedStyle`, `dataset`, `focus`) as `platform/browserLibraryScreen.ts`; the
  `sampleReport` mapping, `installSample` wiring and new-version check into `useSampleShelf` /
  the library presenters; template split (header, grid, game panel). `readProfileFile`
  (`datajack/src/profiles/profileFile.ts:175`, complexity 42) split into validate, decode, apply.
- R8b (S, left by R8 at 590291e). LibraryView's toolbar file inputs empty themselves by hand after
  a pick, and its drop handling reads the event in the view: data-driven inputs (a key that
  renews the input, or the screen adapter) and the drop through `browserLibraryScreen`.
  ProfilesView and PinDialog keep their own `.actions` and `.confirmation` styles: use R8's
  `ActionRow.vue` and `LibraryQuestion.vue` (moved where both apps' profile screens can reach them).
- R9 (M). `stage/src/look/`: applying the look to the DOM (`style.setProperty`, the theme-color
  meta through `querySelector`/`createElement`, `appLook.ts:395-420`) as
  `platform/browserLook.ts`; the Storage-backed store in its own module; `appLook.ts` pure.
  `appLookState.ts`: commands (`change`, `changeCorner`, `pickPreset`) and a readonly look
  instead of a writable ref saved by a watch; throw when nothing was provided; the contrast
  warnings from `AppLookButton.vue:47-70` moved in and tested.
- R9b (XS, left by R9 at 39dfcd6). Both `App.vue` files write `page.root.lang` themselves: the
  document's language shown through an `AppPage` port with its browser adapter, as R9 did for
  the look, so `AppPage.root` can go if nothing else needs it.
- R10 (M). `StageView.vue:16-257`: the turnover timers and scheduler, the feet loading, the
  character depth and layout math, the placeholder hue and the transition choice as a tested
  `useStageView` over the fake scheduler; keyframe hooks stay in the view.
- R11 (L, may split). `PlayerView.vue` (1270 counted lines): the session as `usePlayerSession`
  (runtime and catalog creation, `onActed`, start and resume, `remembered` without its
  eslint-disable, the module-level `isLeaving`), tested; `element.animate`, video
  `play`/`muted` and `observeHeight` through adapters (R4's `useObservedSize`); template split
  (`QuickMenu.vue`, the ask-name/number and new-game parts). Also in stage views: the escape-key
  name computed six times (PlayerView, BacklogPanel, SaveLoadPanel, JournalPanel, SettingsPanel,
  MapView) as one `useKeyName`; `SaveLoadPanel.vue:86` date and `SettingsPanel.vue:206-230`
  percents as computed fields; SettingsPanel's general and accessibility resets (noted by A10)
  as presenter commands.
  Split in three: R11a the session and the adapters, R11b the template split, R11c the stage views' parts.
- R11d (M, left by R11b at 258ab46). PlayerView.vue is still 709 counted lines: its script wires
  about 20 composables. That wiring as one player presenter (`usePlayer`, or the session growing
  into it) so the view only renders and forwards; the touch and gesture handlers (with their
  `closest()` test) through the screen adapter or `PlayerPagePort`, tested. Done when PlayerView
  raises no size warning.
- R12 (L, five tasks). God functions in core, each as handler tables or one function per kind,
  outputs verified identical over all samples and fixtures (as A15 did):
  - R12a: `importer/importText.ts:473` `readControlDirective` (315 lines, complexity 109; file
    851 lines) as handler modules by family next to `readControl.ts` (`:223`, complexity 31).
  - R12b: `importer/checkReferences.ts:75` (363 lines, complexity 118) as one check per kind;
    `format/checkDocuments.ts:305` (complexity 39, file 610 lines).
  - R12c: `saves/saveData.ts:386` `parseSave` (complexity 76) as one parser per section;
    `archive/gameArchive.ts` (629 lines) as write and read modules; `profileFile`-style
    validation shared if it fits.
  - R12d: `importer/stageDirectives.ts:263` (73), `export/exportText.ts:330,505` (70, 46),
    `importer/readDocx.ts:55` (42), `storing/stageRegistry.ts:202` (37).
  - R12e (left by R12d): `project/nameIndex.ts:101,372` (49, 35), `storyboard/describeNodes.ts:61,140`
    (43, 31), `storyboard/storyboard.ts:112` (34), `format/storyFormat.ts` (588 lines; about 60 JSDoc
    lines there still sit at 3 spaces). Line numbers as `npx eslint packages/core` gives them.
- R13 (S). Checks and tooling: editor-web, fonts, illustrations, looks-auto-saves and depth read
  after fixed pauses (noted by A17a): wait for state. `eslint` run from `packages/datajack`
  crashes on `LockIcon.vue` typed linting (noted by A12). Core uses Web globals present in
  browsers and Node 22 (`crypto.subtle` in `gameArchive.ts:848`, `Blob`,
  `DecompressionStream`, `Response` in `zip.ts`): record them as the allowed runtime in phase B's
  core lint guard. JSDoc lines left at 3 spaces (`   *`) by the @stylistic reindent, in about 15
  core files and others (noted by R12c, R12e): align them to their `/**`, leaving union members
  that sit correctly under a 2-space `/**`.
- R14 (M, found by R12e). The last two lint warnings are file size: `stage` `MapView.vue` (630
  counted lines) and `SettingsPanel.vue` (635). Template split into parts and any logic still in
  the views into their presenters (`useMapView`, `useSettingsPanel`), tested, until no warning.

Cosmetic (do not block; fold into nearby tasks): the Intl and WeakMap memo caches in core
(`progress.ts`, `counterNumbers.ts`, `languages.ts`, `splitText.ts`, `wrapLines.ts`) could share
one `memoize`; `ProjectExport` joins chapters and scenes itself and its field is named `exports`;
inline `.filter`/`.map` in `TagTextEditor.vue` and `ShortcutsPanel.vue` templates.

### Closing phase A, gate audit (2026-12-16): refactor tasks

Two fresh reviewers (core and stage; cyberdeck, datajack and desktop) after R14 found the layering sound:
no import cycles (file graphs of 278 and 263 files), nothing importing upward or across the apps, core
importing no package and no browser global, no browser API outside `platform/` in presenters, no module
state, no test mounting a component, 0 lint warnings. Settings groups reaching `useSettingsPanel` by
provide/inject was judged acceptable (one typed key, provided by its own panel, failing loudly elsewhere,
the codebase's pattern). What remains is untested logic in a few views, one adapter built in a view, and
small duplications. One task per fresh agent, in this order, then audit again.

- G1 (M). Stage playing media in views:
  - `stage/src/components/StagePicture.vue:31-90` plays animated pictures itself (frame timer, round
    counter, stale loads, release): a tested `useStagePicture` over the scheduler and a draw port.
  - `StageView.vue:25-67` builds keyframes (`keyframesOf`) and calls `element.animate`, while
    `StageLayers.vue:32-35` animates through `PlayerElementsPort.animate`: `keyframesOf` into
    `player/stageEffects.ts` (pure, tested), the port's `animate` with a finished promise, one way.
  - `MusicPlayer.vue:9-32` sets the `<audio>` src and volume and calls `play()`: `playMusic` on
    `PlayerElementsPort`, as `playVideo`.
- G2 (M). Stage input decided in views:
  - `GridMenu.vue:36-110` (which inputs mark or pick a tile, long press, arrow-key focus moves): a tested
    `useGridMenu`; the view keeps refs and focusing.
  - `BacklogPanel.vue:85-120` (Home, End, arrows, Page Up/Down): the decision in a presenter given line
    measurements; the view measures and focuses.
  - `usePlayerControls.ts` and `usePlayerGame.ts` carry untested rules (when the map is offered,
    `goBackTo` closing the panels, `openLog` filling the backlog): a test over the fake timers.
- G3 (S). Stage and core wiring:
  - `MapView.vue:17,64` imports and builds `createBrowserMapScreen`: a `mapScreen` factory in
    `PlayerSurroundings`, wired where `browserPlayerElements` is.
  - Presenters import types from components (`useSaves.ts:24` `SlotSummary` from SaveLoadPanel.vue,
    `usePlayerControls.ts:3` and `usePlayerScreen.ts:16` `BacklogLine` from BacklogPanel.vue): declare
    them in the presenters, components import them.
  - `platform/browserStagePictures.ts:2` imports `components/loadedOnce.ts`: move it to `player/` or `app/`.
  - `core/src/archive/assetsUsedBy.ts:62-67` and `project/unusedNames.ts:105-112` rewrite a node's commands
    that `commandsOf` (`format/storyFormat.ts:634`) gives, and both repeat the rule that a grid uses every
    picture of its character: use `commandsOf`, the grid rule as one helper beside it.
- G4 (M). Editor views without presenters:
  - `cyberdeck/src/projects/StoryGraphView.vue:27-91`: `getBoundingClientRect`, `closest('[data-box]')`,
    `getAttribute`, `setPointerCapture`, `.focus()` in the view, the selection in the view, the graph's
    `if`/`else if` words built there, untested: a tested `useStoryGraph` (selection, words, keyboard
    selection) and `platform/browserStoryGraphScreen.ts` (hit-testing, viewport, pointer capture, focus),
    like the other editor screens.
  - `DetailsTab.vue:9-44,99`: state, an async watch on `open.assetUrl` and commands in the view: a tested
    `useDetailsTab` (`save`, `chooseCover`, `removeCover`, `measureCover`).
  - Templates: `StoryboardCard.vue:67` builds `text.optionOfferedOnlyIf(conditionText(...))`,
    `StoryboardGrid.vue:77` drop-target logic, `StoryTree.vue:97-146` builds `${node.id}/end` four times:
    into the presenter or computeds.
- G5 (S-M). Library and desktop:
  - `datajack/src/library/GalleryView.vue`: tiles (seen flag, asset URL), `seenCount`, `shown` and Escape
    in the view: a tested `useGallery`; focus stays in the view.
  - The `inTurn` write queue copied in `cyberdeck/electron/projectFolders.ts:23,177`,
    `datajack/electron/profileFiles.ts:37,214`, `libraryFiles.ts:188`: one tested `createTurnQueue()` in
    `desktop/src/files.ts`.
  - `desktop/src/secureApp.ts:134-152,223-235`: the picked-folder allowlist and the sender-origin check are
    security rules inline in Electron glue: a pure `pickedFolders` registry and `checkCall(origin,
    parameters, arity)`, tested.
  - `profileFiles.ts:240` calls `Date.now()` though `now` is injected; `:229-235` reimplements
    `readOptional` from `desktop/src/files.ts`. Both `main.ts` declare the same `Handlers` type: one
    `ChannelHandlers<Channels>` from `@cyberdeck/desktop/app`.
  - `datajack/src/App.vue:227,249`: the scope object and `settingsOf` choice as computeds.
    `LibraryView.vue:62-68,124-129` keeps `hasPin`, `isDraggingOver` and the `choosePin` flow: into the
    library presenters.
  - Cyberdeck's folder-picker title ("Where to keep the projects", `cyberdeck/electron/main.ts`) is English
    only, Datajack's is localised: localise it (French reread as CLAUDE.md says).

Cosmetic (do not block; fold into nearby tasks): `usePlayback` (287 lines, cohesive, 21 tests) could lose its
skipping and title-card parts; `format/storyFormat.ts` (734 lines, 70 exports) mixes the format's types with
operations (`createProject`, `withShown`, node walkers), which could live in `format/storyNodes.ts`;
SettingsGeneral mixes the inject, an `isFullscreen` prop and a `languageChoice` model.

### Closing phase A, gate audit #4 (2026-12-16, after G5): refactor tasks

Two fresh reviewers (core and stage; cyberdeck, datajack and desktop) after G5 found no import cycles, nothing
importing upward or across the apps, no module state, thin Electron mains with pure tested rules, presenters tested
without mounting, 0 lint warnings. The gate does not pass: logic left in some views, small duplications, one god
file in core, two browser APIs outside `platform/`. One task per fresh agent, in this order, then audit again.
The reviewers' lint-guard findings (no browser-global bans outside `platform/`, no layer import bans, size rules
still `warn`) are phase B, which comes next: B takes their lists (stage globals `window`, `document`,
`navigator`, `localStorage`, `sessionStorage`, `indexedDB`, `matchMedia`, the timers, `requestAnimationFrame`,
`ResizeObserver`, plus `crypto` and `location` in the apps; core never importing `vue` or `@cyberdeck/*`; nothing
outside `platform/`, `index.ts`, App.vue or `main.ts` importing `platform/` except `import type`; cyberdeck and
datajack never importing each other; `.ts` never importing `.vue`; clock and `Math.random` banned in the apps'
pure modules; size rules as errors just above the largest values, with `eslint.config.mjs:134`'s comment reworded
as a standing reason).

- H1 (M). Stage presenters left in views:
  - `stage/src/components/ChoiceMenu.vue:20-104`: the 400 ms arming timer, compact from 5 options, `columnsBelow`,
    `waitedOptionId`, arrow stepping, and an input subscription kept in module-level `let`s (`armingTimer`,
    `stopListening`): a tested `player/useChoiceMenu.ts` over the scheduler and `page.listenToInputs`; the view keeps
    refs and `onWheel`.
  - `StatePanel.vue:32-96` and template 164, 210, 248-250: the decision, counter, name, memory and ending rows, typed
    counters (`readTypedNumber`, `refusedCounters`), toggled value lists, words picked in the template: a tested
    `player/useStatePanel.ts` giving ready rows and `changeCounter`, `chooseValue`, `toggleValue`. `JournalPanel.vue:18-19`
    (`journalOf`, `isEmpty`) the same way.
- H2 (M). Stage small view logic:
  - Pure tested helpers: `TextBox.vue:40-73` `frameStyle`/`plateStyle`; `GaugePanel.vue:28-56` colour thresholds and
    `sharesSide` corners, template 107-109 percentage; `FullScreenText.vue:26` only the last page typing.
  - `SaveLoadPanel.vue:24-35` date and `isEnabled` as `SlotSummary` fields from `useSaves`; `look/ColourField.vue:20-35`
    hex normalising as a tested `typedColour()` in `appLook.ts`; `QuickMenu.vue:48` `menuKey`; `usePlayer.ts:65` music
    silent during a video into `useCues`, tested.
  - `GridMenu.vue:62-71` and `MapView.vue:102-117` both map a `KeyUse` to `preventDefault`/`stopPropagation`: one
    `applyKeyUse(event, use)`.
  - `app/splash.ts:5` defaults a parameter to `document`: required, passed from the composition root.
  - Cosmetic: `MapView.vue:22-27` two doc blocks back to back before `defineProps`.
- H3 (M). Core:
  - `export/directiveText.ts:10-40` repeats `stageCommandText.ts:40-75` (`characterName`, `expressionName`,
    placement, animation words, joining): one copy. Cosmetic: `stageCommandText.ts:5` floating doc comment.
  - `project/projectEdits.ts` (497 code lines, 28 exports, complexity 29 at :106): split into import, chapter,
    character and asset edits, `index.ts` exports unchanged.
  - The apps reviewer saw a `format/storyFormat.ts` ↔ `lists.ts` cycle the core reviewer's graph did not (type-only?):
    check and remove it. `storyRuntime.ts` is 497/500 code lines: split navigation/resume out now so B's size errors
    leave room. With storyFormat at 750 lines, its node walkers (`commandsOf`, `gridPicturesOf`, `innerListsOf`,
    `mapInnerLists`, `flattenStoredNodes`) into `format/storyNodes.ts` (G cosmetic note).
- H4 (M). Editor storyboard views:
  - `StoryboardCard.vue:24-52` `endingMark`, `unreachableMark`, `shownOptions` (`OPTION_LINES`, "more options"),
    `stagingCount`; `StoryTree.vue:46,128` build option lines with a hard-coded English "if" (a translation bug: the card
    uses `text.optionOfferedOnlyIf`): one pure tested card-text module through messages.
  - A document's title (scene label, else title, else "untitled") written in `useStoryboardBoard.ts:63-65`,
    `storyGraph.ts:391`, `StoryboardTab.vue:280`, `StoryboardToolbar.vue:68`: one `documentTitle`.
  - `StoryboardTab.vue:257` `aria-activedescendant` prefix choice, `:321` `isFocusUnreached`; `StoryboardInspector.vue:225-228`
    nested-ternary label: into the presenters, tested. Tree template's four `endEntryId(node.id)` per block as a computed.
- H5 (M, may split a/b). Other app view logic:
  - `cyberdeck ShortcutsPanel.vue:36-72` key capture (modifiers ignored, Escape gives up, conflicts, pending
    confirmation), untested: a tested `useShortcutsPanel` over a key port.
  - `LanguagePicker.vue:20-42` (typed text kept with the code): `useLanguagePicker`, and a test for `languageNames.ts`;
    `LandscapeOffer.vue:29-75` fullscreen follow and enter-then-lock sequence: `useLandscapeOffer`; `ProjectView.vue:27-33`
    opening and failure state: `useOpenedProject`. Each tested.
  - Nested ternaries and rules in views: `LibraryGamePanel.vue:94-96`, `LibraryView.vue:261`, `ProjectEditor.vue:40`
    starting tab and `onKeydown`'s global shortcuts, `ProfilesView.vue:251` import allowed: into their presenters, tested.
- H6 (S). Injection and leftovers:
  - `datajack profileLocks.ts:116,186-188` calls `crypto.getRandomValues` and `crypto.subtle` outside `platform/`: a
    `pinHasher` port (random bytes, key derivation) given from App.vue, browser version in `platform/`.
  - `datajack/src/pageTime.ts:18-25` repeats cyberdeck's `injectProvided`: one in stage for both apps.
  - `projectFolders.ts:185` `ignoreMissing` and `libraryFiles.ts:212` `checkJson` repeat what `profileFiles.ts:170,187`
    writes inline: into `@cyberdeck/desktop/files`.
  - `secureApp.ts:119` picks the unsaved-changes dialog language with its own `startsWith('fr')`: `inDialogLanguage`.
  - `StoryTree.vue:226` CSS comment arguing against `min-width`: say only why.

Watch, not blocking: `openProject.ts` (670 lines) could lose its undo history (`undoSteps`, `pushUndoStep`,
`undoableChapters`, `undo`) as `undoHistory` if it grows; module-level WeakMap memo caches in core (counterNumbers,
languages, wrapLines, splitText, progress) hold no visible state; `usePlayback` size; SettingsGeneral's mix;
`renderedElements` has no unit test (no DOM in tests), covered by web checks.

### Closing phase A, gate audit #5 (2026-12-16, after H6): refactor tasks

Two fresh reviewers (core and stage; cyberdeck, datajack and desktop) after H6: 0 import cycles over 734 files (type
imports included), no upward or cross-app imports, browser globals only in `platform/` and the roots, no module state,
presenters tested without mounting, 0 lint warnings. The gate does not pass: logic and wording left in some views,
small untested rules, duplicated adapter and archive code. One task per fresh agent, in this order, then audit again.
The "◆ if" / "◆ end" block labels in StoryTree stay English (script words, decided in H4).

- I1 (M). Stage save picture: `platform/browserStagePictures.ts` repeats `SPRITE_MAXIMUM` (StageView.vue CSS),
  `DEPTH_SCALES`/`DEPTH_ORDER` (`useStageView.ts` `DEPTH_STYLES`) and the cover colour (`StageLayers.vue`), and its
  layout maths (sprite fit, feet line, facing mirror, depth sort) is untested: a pure tested
  `player/stagePictureLayout(...)` returning draw steps, one shared depth/sprite table and `coverColour()` used by
  `useStageView`, StageLayers and the adapter, which only replays the steps.
- I2 (M). Stage views' commands and keys:
  - `StatePanel.vue` emits name/memory/ending `HeldChange` objects in its template: `changeName`, `toggleMemory`,
    `toggleEnding` on `useStatePanel`, tested. Its key rules (Escape closes, fields keep their keys, scroll keys stay)
    and `SettingsScreen.vue`'s Escape: a presenter `pressKey` returning a `KeyUse` plus close, through `applyKeyUse`.
  - `StageLayers.vue:39-52` picks shake or flash and the layer: chosen in `useCues`/`usePlayerGame`, StageLayers only
    `animate(layer, animation)`, tested in `playerCues.test.ts`.
- I3 (M). Stage templates:
  - `PlayerView.vue` rules (grid start from the raw snapshot with `?? 1`, full-screen visible length, menu mounted,
    quick menu style, end shown, `&& isHudShown` on six branches): computeds from `usePlayer`/`usePlayerScreen`, tested.
  - `look/AppLookButton.vue`: `'cyberpunk'` hard-coded (also `appLook.ts:391`) → `DEFAULT_LOOK_PRESET`; swatches,
    `isDefaultPreset`, `resetToDefault` and the worded contrast lines from `useAppLook`, tested.
  - Cosmetic: AboutApp and AppLookButton repeat the open-dialog sequence (one `useModalDialog`); SaveLoadPanel's
    save/load title ternary twice.
- I4 (M). Stage untested logic and core archives:
  - Tests for `playback/useCoveredStage.ts` (fake timers), `app/backdropClose.ts`, `app/useScrollEdges.ts`; the
    `settingsScope` rule of `usePlayer.ts:82` into a tested presenter (`usePlayerControls`).
  - `core/project/projectBackup.ts:48-65` repeats `archive/readGameArchive.ts`'s entry→JSON→check with English
    `Error` sentences that reach the editor through `openProject.ts:106-112`: one shared archive JSON reader, backups
    failing with typed codes worded by Cyberdeck's messages (French reread; run samples-shelf).
  - Cosmetic: `app/aboutApp.ts` reads `import.meta.env.DEV` and `__APP_VERSION__` itself: pass them in `AppOptions`.
- I4b (S). Archive errors in the author's language: ZIP-level `ArchiveError`s (not a ZIP, damaged, locked) and
  game-archive errors reach Cyberdeck's restore and import in English, while Datajack words them in its own
  `datajack/src/i18n/errorMessages.ts`: one shared wording of `ArchiveProblem` in stage, the app's name as a parameter,
  used by both, Datajack's wording kept word for word. The `app-look` check's steps that waited a fixed 100 ms (one
  failed run in a full batch) wait for the state they check, through `checkSoon`.
- I5 (M). Editor storyboard views:
  - `StoryboardInspector.vue:66-160` 8-way `v-else-if` chain building sentences (markers twice, `blockHow` twice,
    `timeLimitMs / 1000`, `stagingOf` twice): a tested `inspectorContent(...)` in `storyboardInspector.ts` returning a
    worded tagged union; the template switches on its kind.
  - `StoryboardCard.vue` copies its three marks blocks and calls each mark twice; the block title rule is repeated in
    `StoryboardGrid.vue:86`: `blockTitle` and `blockMarks` in `cardText.ts`, one `v-for`.
  - `StoryTree.vue:32-54,154` view model (`textOf`, `numberOf`, `items`, `branchesOf`, `stateClasses`, card/marker
    class): a pure tested `treeRows(...)`. `StoryboardGrid.vue:54-58` drop rule (last path entry, index shift) into
    `useStoryboardMoves.dropOnPath`, tested. Cosmetic: StoryTree's double blank line.
- I6 (M). Editor other views:
  - `ShortcutsPanel.vue` groups and the conflict sentence: `groups`, `pendingText` in `useShortcutsPanel`, tested.
  - `ProjectEditor.vue:202-228` the add/rename language choice three times and the backup help size;
    `ExportTab.vue:146` size text: `languageForm`, `backupHelp` from `useProjectEditor`, size text from `useExportTab`.
  - `languageName(code, locale) ?? code` seven times (useImportTab, useExportTab, useProjectEditor,
    useProjectsScreen, useStoryCards ×2, StoryboardTab template; datajack libraryCards the same shape): one
    `languageNameOrCode`, StoryboardTab's hollow-chapter note worded by `useStoryboardBoard`.
  - `projects/unsavedChanges.ts:14-21` leave guard untested: a pure tested `leaveGuardOf(hasChanges, ask)`.
  - Cosmetic: `TagTextEditor.vue:97` filters templates by group (export `TAG_TEMPLATES_BY_GROUP`); CastTab's
    missing/present class seven times (`isMissing` from `useCastTab` or a `FileStatus` component); single-choice label
    ternaries in StoryLevel, StoryboardToolbar, StoryboardEditorPanel as presenter labels.
- I7 (M). Datajack and shared adapters:
  - The two IndexedDB adapters (`cyberdeck platform/indexedDbProjectStore.ts`, `datajack platform/indexedDbLibraryStorage.ts`)
    repeat the transaction runner, the prefix key range and the object-URL cache: `transactionRunner`,
    `keysStartingWith`, `createObjectUrlCache` in stage `platform/`, used by both.
  - `profiles/profileFile.ts` (531 lines) holds the file format and the `createProfileTransfer` service: split into
    `profileFile.ts` and `profileTransfer.ts`, tests split to match.
  - `App.vue:139` look keys rule: a tested `lookKeysOf(profileId)` in `profiles/profileKeys.ts`.
  - Cosmetic: LandscapeOffer's `ask === 'turn'` three times (`isTurnRequest`, `offerText` from `useLandscapeOffer`);
    GalleryView's `escapeKey` from `useGallery`; desktop-bridge adapters (`desktopProjectStore`, `desktopProfileStore`,
    `desktopLibraryStorage`) into `platform/`.
- I8 (M, decided by the maintainer on 2026-12-17). The save picture shows the game as it was, and as it will look when
  the save is reloaded: an upper-body sprite drawn as the stage draws it (not as a full-body one), a far character
  dimmed as on the stage (`DEPTHS` filter), and any other difference between the live stage and the picture
  (background fit, illustration, cover, mirroring, sprite feet) fixed in the pure tested layout; the adapter only
  replays the steps, a filter part of a step; values from the shared tables only.
- I9 (S, decided by the maintainer on 2026-12-17). Sprites sit centred on the x the author gave them, at every depth:
  on the live stage, `scale` applied after `transform: translateX(-50%)` put a near sprite about an eighth of its
  width left of its x and a far one as much right, by accident, and I8's save picture copied it. The stage centres
  through the CSS `translate` property, the slides move `transform` alone, and the picture layout drops the copied
  offset; measured in Chromium at rest, while sliding in and out and while turning over.
- I10 (S). Name plate fixed by default, asked by the maintainer 2026-12-17 (the plate sliding after each speaker is
  tiring to follow): `namePlateMotion` defaults to `'fixed'` in `stage/src/settings/playerSettings.ts` (place stays
  `'left'`). Check how stored player settings and a game's own defaults are read: a player who never chose keeps no
  stored value and gets the new default; one who chose slide keeps it. Update checks and guide wording that assume
  sliding; CHANGELOG line.
  With it, the far-sprite slide I9 left: a slide's `translateX(±1920px)` is scaled by the depth, so a far character
  (0.75) near the stage's edge starts or ends its slide partly on the stage. Every slide starts and ends fully off the
  stage whatever the depth and place: the stage's width divided by the depth's scale (`DEPTHS`), plus half the
  sprite's own width; pure and tested in `stageEffects`, measured in Chromium at 10 % and 90 % at every depth.

Judged acceptable by the reviewers: views building small adapters over their own template refs and passing them to the
presenter; core's archive using `crypto.subtle.digest` and the compression streams (deterministic, in browsers and Node
alike). Missing lint guards are phase B's (already listed above). A cycle-check script was written for this audit
(type imports and package `exports` followed); B's guard replaces it.

### Closing phase A, gate audit #6 (2026-12-17, after I10): refactor tasks

Two fresh reviewers (core and stage; cyberdeck, datajack and desktop) after I10: lint 0 warnings, no browser globals
outside `platform/` and the roots, no cross-app imports, no module state but pure memo caches (progress WeakMaps,
`counterNumbers` number formats: acceptable), the save picture, slides and name plate rule pure and tested. One import
cycle (storyboard) and a few small structural findings, all S. One task per fresh agent, in this order, then audit
again; the cosmetic findings ride along with the task touching the file.

- J1 (S). Storyboard cycle and upward import: `projects/storyboard/storyboardInspector.ts:5` imports type
  `StoryboardLabels` from `useStoryboardLabels.ts`, which imports `namesInView`/`stagingOf` back; and the model file
  imports `EditableEntry`, `BlockElement`, `AddPlace` from the presenter `useStoryboardBoard.ts:24-27`. Those types (and
  `StoryboardView`) into a model file `storyboard/storyboardTypes.ts`; the inspector declares its own `InspectorLabels`
  (speakerName, decisionName, valueName, conditionText, stagingOf) that `StoryboardLabels` satisfies;
  `StoryboardInspector.vue:10-11` imports from the new homes.
- J2 (S). Views changing state outside commands:
  - `StoryboardTab.vue:313` flips `isPanelShown` in the template, also toggled in `useStoryboardSelection.ts:299`: one
    `togglePanel()` command.
  - `ExportTab.vue:153,160,165` writes `settings.paragraphsAsWritten` by v-model and calls `textDownload.forget()`:
    `useExportTab` forgets the prepared download itself when that setting changes; the radios call a command.
  - `StoryboardTab.vue:184` and `StoryboardToolbar.vue:141` write `settings.blockPageLimit` by v-model; the integer ≥ 1
    rule lives only in `settings/editorSettings.ts:18-26` load, so an emptied field or 0 reaches the live settings and
    storage (a bug): a settings `change(partial)` command validating as `load` does, both views through it, tested.
  - `datajack/src/App.vue:98` builds a `Map` passed as prop `openGames` (`LibraryView.vue:49`) and mutated by
    `useLibraryPanel.ts:42-44`: an `OpenGameMemory` port (`get`/`remember`/`forget`) built at the root.
  - Cosmetic with it: `keysOf` defined twice (StoryboardTab:42, StoryLevel:35) → from the shortcut store; drag label
    from `moves.startDrag`; StoryboardTab `onKeydown` → `selecting.handleAction(action, shift): boolean`;
    ProjectEditor `titleOf` → `documentStarter`; StoryGraphView:119-127 line offsets → `storyGraph.ts` layout;
    StoryboardCard:62,74,79,124 symbol/text ternaries → `cardText.ts`.
- J3 (S). Untested presenters: `cyberdeck projects/foldedSections.ts` (a filtered kind that disappears falls back to
  `'all'`, `showKind` opens its section) and `datajack profiles/nameAndFolder.ts` (stale-answer guard, a cancelled pick
  keeps the folder): one test file each.
- J4 (S). `datajack/electron/libraryFiles.ts:7-27` copies `MEDIA_TYPES_BY_EXTENSION` from
  `core/src/archive/mediaTypes.ts`, kept equal only by a test: core export `"./mediaTypes"` (as
  `@cyberdeck/core/addresses`), imported there, copy and equality test dropped; desktop checks library-desktop and
  library-per-profile-desktop.
- J5 (S). Stage sprite and layer rules:
  - Mirroring (`useStageView.ts:253-254,271`, `stagePictureLayout.ts:103-105`) and upper-body test
    (`useStageView.ts:162,257`, `stagePictureLayout.ts:96`, `usePicturesAhead.ts:62`) written apart: `isDrawnMirrored`
    and `isUpperBody` in `player/stageDrawing.ts`, used at every site, tested.
  - `StageView.vue:99` initial, `:98` label `name · expression` beside the presenter's `pictureName` (two formats),
    `:45` `tint-…` class (the screen-effects check reads it): `initial`, `placeholderLabel`, `tintClass` from
    `useStageView`. `StageLayers.vue:31` music lookup and `:61-66` cover style: pure `coverStyle(stage)` and
    `musicUrlOf(stage, catalog)`, tested.
  - Cosmetic with it: `look/ColourField.vue` buffer → `useColourField`; `renderedElements.ts:16` `HTMLElement` default
    and no test; `browserStagePictures.ts:59-65` loads images one by one and `loadedOnce` keeps every image for the
    app's life (load with `Promise.all`, cache per game); `browserPictures.ts:98-99` repeats `loadBrowserImage`.
- J6 (S). Stage storage adapters: `storedValues.ts`, `saveStore.ts` (`createStorageSaveStore`),
  `settings/playerSettings.ts:211-231` (`createStorageSettingsStore`), `look/appLookStore.ts` sit outside `platform/`,
  and the refused-storage try/catch around `removeItem` is written three times (`playerSettings.ts:224-228`,
  `saveStore.ts:60-64,68-74`): `removeStored` (and a prefix form) in `storedValues`, the stores into `platform/`, parsers
  and slot constants stay; `index.ts` and `i18n/locale.ts:2` imports follow. Cosmetic with it:
  `(LIST as readonly unknown[]).includes(value)` cast 16 times (core saves/parseSave ×2, importText, readControl,
  stageWords, stageEffects, textStyles, checkDocuments; stage playerSettings ×6, appLook, locale) → core
  `isOneOf(list, value): value is T` beside `required.ts`; run samples-shelf.

Noted, no task: stage folder-level type cycles input ↔ player and app ↔ input/look (no file-level cycle; phase B's
layer guard decides); `openProject.ts` 670 lines, a facade within the limits.

### Closing phase A, gate audit #7 (2026-12-17, after J6): refactor tasks

Two fresh reviewers (core and stage; cyberdeck, datajack and desktop) after J6: lint 0 warnings, 0 file-level import
cycles over all five packages, no browser globals outside `platform/` and the roots, both Electron mains composition
roots, no module state but pure memo caches, v-model only on presenter drafts or writable computeds, the
`@cyberdeck/core/isOneOf` subpath acceptable (same pattern as `./addresses`). Four structural findings left. One task
per fresh agent, in this order, then audit again; the cosmetic findings ride along with the task touching the file.

- K1 (S). Stage inner layers import `platform/`: `look/appLookState.ts:6` imports `createAppLookStore` and builds the
  store itself in `readFirstKept` and `write`; `i18n/locale.ts:3` imports `readStoredText`/`writeStoredText` for
  `readLanguageChoice`/`writeLanguageChoice`. The stores stay in `platform/` (J6); they are injected instead: a
  `lookStore(key)` through `AppLookSurroundings` (built in `app/aboutApp.ts`), and the language-choice read/write as a
  platform adapter given at the roots. Cosmetic with it: `look/appLookState.ts:3` imports `./appLook.css` as a side
  effect → beside the other stylesheets in `stage/src/index.ts`; `core/src/index.ts:131` exports `documentLabel`, used
  only in `project/nameIndex.ts` → module-private.
- K2 (S). Datajack profile storage without the refused-storage helpers: `profiles/profileTransfer.ts` `writeKept`
  (33-39), reads in `gather` (73-78), the game-settings write (103) and `forgetKept` (116-120), and
  `profileLocks.ts:168` `remove`, call raw `Storage`. A refused storage after `store.remove` leaves `removingId` set in
  `useProfilesScreen.attempt` and the list stale though the profile is gone; on import a refused `setItem` rolls back
  with a raw `DOMException` text. Reads through `readStoredText`; `writeKept` through `writeStoredText`/`removeStored`,
  a refused write throwing a `ProfileFileError` with a new code (worded in both languages); `forgetKept` through
  `removeStored` and `removeStoredStartingWith(storage, gameSettingsKey(id, ''))`; `locks.remove` through
  `removeStored`; tests with a refusing storage. Cosmetic with it: inject App's `sampleRecord` in place of the second
  one built at `profileTransfer.ts:32`. Checks: profiles-web, profile-export, profile-pin; desktop profiles-desktop and
  profile-export-desktop.
- K3 (M). Presenter wiring in the view, copied by the test harness: `StoryboardTab.vue:55-111` composes
  `useStoryboardBoard`, Editing, Moves, Selection and Labels (and merges their message objects), and
  `tests/projects/storyboardHarness.ts:101-124` repeats it by hand. `storyboard/useStoryboardTab(dependencies)` composes
  them and takes the `actionFor` mapping from `onKeydown`; the view and the harness both call it. Same, smaller, in
  `datajack LibraryView.vue:80-128` against `tests/library/libraryHarness.ts:161-182`, with the view's `show` branch
  to an emit (about 98-104): a `useLibraryScreen`. Cosmetic with it: `StoryLevel.vue` template
  `{{ \` ${text.laneEnds}\` }}` builds a leading space: into the message or the markup.
- K4 (S). Untested presenter logic, tests only: `useStoryboardMoves.ts:112` `moveSelectionVertically` (the target
  container's index rule, line 125); `useStoryLevelInspector.ts` `focusedSummary` (60-67: hollow chapter, page count,
  origin with the import date), `playersWarning` (121-125), `applyToChapter` (228-232); datajack
  `useProfilesScreen.ts:235-252` `changeFolder` (PIN gate, clash check, the moved and kept counts message);
  `useProjectsScreen.ts:127` `chooseFolder`.

### Closing phase A, gate audit #8 (2026-12-17, after K4): refactor tasks

Two fresh reviewers (core and stage; cyberdeck, datajack and desktop) after K4 and the hollow-chapter fix: lint 0
warnings, 0 file-level import cycles in all five packages, browser globals only in `platform/` and the roots, core
pure (only allowed Web globals, dates passed in), no module state but memo caches and constant sets, views bind state
only, v-model on drafts, `defineModel` or root state, every `use*` presenter tested, both Electron mains composition
roots, preload channels allow-listed. Structural findings left below. One task per fresh agent, in this order, then
audit again; the cosmetic findings ride along with the task touching the file.

- L1 (S, a real bug). Datajack desktop `electron/profileFiles.ts:175` `eraseGameSlots(profileId, gameId, slots)`
  checks `gameId` only inside `saveFilePath` per slot: with `slots = []` an unchecked `gameId` such as `'..'` reaches
  `rmdir(join(profile.saveFolder, gameId))` (an empty folder above the save folder can go), and a string `slots`
  is looped over by character. Check `gameId` with `checkedSegment(gameId, 'game')` at the top and require
  `Array.isArray(slots)` of strings, as `libraryFiles.removeAssetsExcept` does; `saveFilePath` (266-273) through
  `checkedSegment` too (it tests `SAFE_SEGMENT` without checking for a string). Tests: `eraseGameSlots(id, '..', [])`
  refused, a string `slots` refused. Checks: desktop profiles-desktop, profile-export-desktop,
  library-per-profile-desktop.
- L2 (S). Core `progress/progress.ts` holds two concerns: the progress record (record, keys, merge, parse) and a story
  dataflow analysis (`testedDecisionsByStory`, `ValueRead`, `valueReadsByStory`, `valueReads` 310-410,
  `decisionsTestedFrom`, `choicesOf` 416-479) that reads only `PlayableStory`. Move 282-479 to
  `progress/testedValues.ts`; imports in `playing.ts`, `progressMap.ts`, `index.ts`. Untested with it: illustrations
  seen, `recordIllustrationSeen` (99), `illustrationIds` in `mergeProgress` (507) and `parseProgress` (559), and its
  call in stage `player/useProgress.ts:129`, which Datajack's gallery relies on: core tests (recorded once, null
  ignored, same object when unchanged, union on merge, non-strings dropped on parse) and a `playerSaves.test.ts` case
  (a page with an illustration ends in the kept progress). Cosmetic, a watch item: `importer/importText.ts` is at
  489 of 500 code lines; the next change there moves option reading (`readOption`, `closeChoice`) out like
  `control*.ts`.
- L3 (S). Datajack library and profile wiring. `library/LibraryView.vue:64,86,96-97` builds `usePinAsk(props.locks)`
  and passes `withPin`, `isLocked`, `managePin` into `useLibraryScreen`; `tests/library/libraryHarness.ts:174-189`
  fakes them, so the library's PIN guarding is untested. `useLibraryScreen` takes the locks and the profile and
  builds `usePinAsk` itself (as `useProfilesScreen.ts:93` does), returning `asked`/`pinDone`/`pinClosed`; the harness
  gives a stand-in `ProfileLocks`; tests of a locked action asking for the PIN. With it, `profiles/profileStore.ts:54`
  `write` calls raw `setItem`: through `writeStoredJson`, throwing when refused (keeps the behaviour the eslint
  comment at 69 relies on; that comment's continuation line indented right). Cosmetic with it: `PinDialog.vue:45-55`
  repeats `isChecking` that `usePinDialog.close()` owns (let the presenter decide); `GalleryView.vue:25-38` remembers
  and restores focus itself, through a `screen` port like `createBrowserLibraryScreen`. Checks: library-web,
  library-per-profile, library-erase, profile-pin, profiles-web, gallery checks if any; desktop library-desktop,
  library-per-profile-desktop.
- L4 (S). Cyberdeck `projects/StoryboardTab.vue:121` combines two presenter commands
  (`proceed => edits.settleEdit(edits.unsavedQuestion(), proceed)`), untested. `useStoryboardEditing` exposes
  `askBeforeLeaving(proceed)`, tested in `storyboardEditing.test.ts`, passed straight to `useUnsavedChanges` as
  `DefinitionsTab.vue:74` does. Cosmetic with it: `StoryboardToolbar.vue:44-52` `pickedId` ref with a self-resetting
  watch → a `@change` handler emitting, select bound to `chapterId`; `App.vue:97-99` preview-settings watch writing
  the store → a small presenter like Datajack's `useGameSettings` (optional). Checks: storyboard, storyboard-editing,
  editor-web, player-settings.
- L5 (S, cosmetic but needed by phase B's folder guards). Stage timer ports `Clock`, `Scheduler`, `ScheduledTask`
  live in `playback/timers.ts` and are imported by `app/`, `input/`, `look/`, `map/`; with type-only imports this
  makes folder loops `app`↔`input`, `app`↔`look`, `app`↔`i18n` (`i18n/aboutMessages.ts:1` imports
  `app/howItRuns`). Move the ports to a neutral module (`stage/src/ports/timers.ts`) and break the three folder loops.
  Optional: `look/appLook.ts` colour maths (`rgbOf`…`readableOver`, 194-305) → `look/colours.ts`.

### Closing phase A, gate audit #9 (2026-12-17, after L5): refactor tasks

Two fresh reviewers (core and stage; cyberdeck, datajack and desktop). Baseline holds: lint 0 warnings, 0 file-level
import cycles in all five packages, core pure (only allowed Web globals, its only module state memo `WeakMap`s),
browser globals only in `platform/` and the roots, every presenter tested, both Electron mains composition roots,
preload channels allow-listed, IPC paths through `checkedSegment`. L1–L5 verified. Desktop has 0 folder loops and
needs no task; core has 0 with each root file its own node (`index.ts` is the entry nothing imports, the other root
files the bottom layer). Not clean: folder loops remain in stage, cyberdeck and datajack, and two texts are wrong in
French. One task per fresh agent, in this order, then audit again; cosmetic findings ride with the task touching the
file.

The rule the tasks set up, for phase B's folder guards (`no-restricted-imports` per folder, type-only imports
counted): message files sit at the bottom. `i18n/` imports nothing from the folders that use it, only core and stage
and, in an app, a leaf `model/` folder of plain types, constants and error classes that features and `i18n/` both
point down at. Code imports messages, never the reverse: a missing message still fails the typecheck where the code
reads it. `platform/` is imported only by the composition roots (`App.vue`, `main.ts`), which inject screen and port
factories, as stage's `PlayerSurroundings.mapScreen` already does; feature folders never import `platform/`; root
files are composition only. Each task ends by rerunning the folder-loop script (kept in the task's scratch folder,
type-only imports included, each root file its own node) with 0 loops for its package.

- M1 (S, stage). Folder loop across app, i18n, input, look, map, playback, player, settings:
  `i18n/settingsMessages.ts:1-2` (types from `input/bindings`, `settings/playerSettings`), `i18n/lookMessages.ts:1`
  (`look/appLook`), `i18n/aboutMessages.ts:1` (`howItRuns`) drop their imports, `satisfies` and `as Record<…>` casts
  (the casts at `settingsMessages.ts:30,50,69,74` let a missing English action compile). `input/usePlayerInput.ts:2`
  declares the interface it needs (`PanelsOverStage`: `openPanel`, `open`, `close`) instead of importing `Panels`
  from `player/usePanels`. Expected stage layers: root leaf files and `ports/` (vue, core); `i18n` (core);
  `input`, `look` (i18n, ports, root); `app` (+ input, look); `settings` (app, input, i18n); `map` (input, i18n,
  ports); `playback` (settings, ports); `player` (all of these); `components` (all but platform); `platform` (all but
  components); `*.d.ts` skipped. Cosmetic with it: `settings/useSettingsPanel.ts:202-209` repeats `injectProvided`;
  core `format/lists.ts:35-37` `splitListPlace` is dead (remove, reword the doc comment at 39); the hand-written
  object check (`typeof x === 'object' && x !== null ? x as Record<string, unknown> : {}`) in
  `core/progress/progress.ts` and `archive/checkGameManifest.ts` → `fieldsOf(value)` beside `isRecord` in
  `jsonValues.ts`; contrast tests from `appLook.test.ts` to `colours.test.ts`, with `mixColours`/`averageColour`
  cases. Checks: player-settings, app-look, panel-focus, samples-shelf.
- M2 (S, stage). `map/mapPoints.ts:18,19,26` builds `` `${name}: ${values.join(', ')}` `` in English typography for
  every language (French needs « Humeur : … » with its no-break space) and the sentence lives in a presenter, tested
  only in English. `pointValues` returns `{ name, items }[]`, `mapMessages` gets `valueLine(name, items)` in English
  and French, `useMapLabels` words them; a French test. Same pattern: `player/usePlayerScreen.ts:184`
  `` `${speakerName}: ${text}` `` → a `playerMessages` function. Cosmetic with it: `components/AppLookButton.vue:80`
  builds « Name (default) » in the template → `presetLabel(name)` from `useLookSetting` or a message function.
  Checks: map, map-pages, preview-map, app-look, player-settings.
- M3 (M, cyberdeck). Views build their own platform adapters: `StoryLevel.vue:8,54`, `StoryGraphView.vue:7,35`,
  `ProjectsView.vue:21,47`, `IndexTab.vue:6,38`, `StoryboardTab.vue:11,44` (and `browserStoryboardDrag` 135-145),
  `editing/TagTextEditor.vue:6,32`. Screen factories join `EditorSurroundings` (`projects/editorSurroundings.ts`):
  `storyLevelScreen`, `storyGraphScreen` and `storyGraphPointer`, `indexScreen`, `storyboardScreen` and
  `storyboardDrag`, filled by `App.vue`; each `*Elements` interface moves from its `platform/browser*Screen.ts` next
  to its port (`useStoryLevel.ts`, `useStoryGraph.ts`, `useIndexTab.ts`, `storyboard/storyboardScreen.ts`,
  `useProjectsScreen.ts`); `editing/textField.ts` gets its own `provideTextFields`/`useTextFields`, provided by
  `App.vue` (`editing` cannot import `projects`); `ProjectsView` lives outside a project: its factory as a prop from
  `App.vue` or root-provided. Message files off feature folders: `shortcuts/shortcutTypes.ts` → `src/model/`
  (`shortcuts.ts` keeps re-exporting), `PreviewNote` (`projects/projectExport.ts:20`) → `src/model/previewNote.ts`.
  Expected order: `model` → `i18n` → `shortcuts`, `settings` → `editing` → `projects` → `platform` → roots.
  Cosmetic with it: `StoryboardToolbar.vue:42-45` keeps `pickedId ?? chapterId` (no cleaner data-driven way: nothing
  changes while the unsaved question waits, and a changing `:key` loses focus), its comment saying plainly that
  reading `pickedId` in the binding is what redraws the picker; `INSIDE_PROJECT` from `src/provided.ts` into
  `projects/` (only `projects/` uses it); `importing/problemMessages.ts` → `i18n/` (with the eslint i18n files glob,
  `eslint.config.mjs` ~110, and CLAUDE.md's French-reread command). Checks: storyboard, storyboard-editing,
  story-level-graph-blocks, editor-web, import, scenes, text and any index check; desktop cyberdeck-desktop.
- M4 (S, cyberdeck). The import tab's sample story (`importing/sampleStory.ts:2`, offered by `useImportTab.ts:251-253`)
  is English whatever the language: the French « Utiliser l’histoire d’exemple » loads English prose. One sample per
  `Locale`, the French one written as a French author would write it (tags keep their syntax, the "French text"
  rules kept), chosen by the presenter's locale; a test that French gets the French sample. Checks: import, editor-web.
- M5 (M, datajack). Views build adapters (`LibraryView.vue:22,68` with `takePickedFiles`, `droppedFiles`,
  `followLinkTo`; `GalleryView.vue:6`; `PinDialog.vue:7`; `ProfilesView.vue:11`), and `i18n`, `library`, `profiles`
  depend on each other (`i18n/libraryMessages.ts:2-3`, `errorMessages.ts:4-6` error classes, `pinMessages.ts:2`
  `PIN_LENGTH`/`WAIT_SECONDS`; `profiles` → `library` type imports in `useCurrentProfile.ts:2`, `profileFile.ts:19`,
  `profileTransfer.ts:3-4`). A `src/model/` holds the pure files (`gameLibrary`, `libraryReports`, `sampleShelf`,
  `profileFile`, `profileLocks`, `profileKeys`, `profileStore`'s types and error); `createBrowserProfileStore` →
  `platform/storageProfileStore.ts` beside `desktopProfileStore`; `i18n/languageChoice.ts` (no messages in it) →
  `profiles/profileLanguage.ts`; screen and port factories provided by `App.vue` per folder (`profiles/`: PIN and
  profiles screens; `library/`: library and gallery screens, a picked/dropped files and link port), `*Elements`
  interfaces next to their ports. About 47 files' imports change, tests included. Expected order: `model` → `i18n` →
  `components` → `profiles` → `library`, `play` → `platform` → roots. Cosmetic with it: `useLibraryScreen` returns
  `pinAsked` as `useProfilesScreen` does; `profiles/pinAsk.ts` returns `shallowReadonly(asked)`;
  `src/pageTime.ts` → `src/ports/pageTime.ts`. Checks: library-web, library-per-profile, library-erase, profile-pin,
  profiles-web, profile-export, illustrations; desktop library-desktop, library-per-profile-desktop, profiles-desktop.

For phase B's first lint commit (cosmetic, mechanical): about 130 lines in about 27 files break the 4-space rule
where `@stylistic/indent` does not reach (union members at 2 and 6 spaces, `||` continuations at 6): add
`@stylistic/indent-binary-ops: ['error', 4]`, `--fix`, reindent the unions by hand. Core's layer order for the
guard: root utilities (nothing) → format → runtime, pagination, assets → saves, archive (format, runtime) → importer
(format, archive, pagination) → storyboard, storing (format, importer) → export (format, pagination, storyboard) →
progress (format, runtime, saves) → project (format, archive, export, importer, pagination, storing, storyboard).
Watch item, unchanged: `importer/importText.ts` at 489 of 500 code lines.

### Closing phase A, gate audit #10 (2026-12-17, after M5): refactor tasks

Two fresh reviewers (core and stage; cyberdeck, datajack and desktop). Baseline holds: lint 0 warnings, typecheck
passes, 0 file-level cycles and 0 folder loops in all five packages, folder edges match the expected layers (stage,
core, cyberdeck, datajack), only the roots import `platform/`, core pure, no module state but memo `WeakMap`s, no
sentences built in templates, every top-level presenter tested, desktop mains composition roots with allow-listed,
origin- and argument-checked channels. Not clean, but close: core words two author errors in English, datajack's
`model/` holds two Storage adapters, desktop's `invoke.ts` is untested, the checks runner hides a misspelled name.
One task per fresh agent, in this order, then audit again.

Judged acceptable by the reviewers: `fieldsOf` refusing a list as "an object" (a broken file, not a newer one);
`GameLibrary` stays in datajack `model/` (only the injected `LibraryStorage` port, moving it would point `profiles/`
upward); `useLibraryGames`' flat list (under limits); the French sample story covered by its presenter test;
`v-model` into presenter-owned drafts (`renaming.title`, `renaming.name`); IndexedDB adapters covered by the web
checks; `openProject.ts` under `max-lines`; `importText.ts` (489 code lines, watch item: `checkReadingFlow`,
`checkStageDirectives` and the style declarations split out if it grows); `storyFormat.ts` 410 code lines, mostly
types; presenters typed with `MouseEvent`/`PointerEvent` (type only, plain fields read).

- N1 (S, core + cyberdeck). Core throws English sentences an author sees: `importer/readDocx.ts:23,28` « This file is
  not a Word document (.docx) » and `project/nodeEdits.ts:129` « The card edited is no longer in its chapter… »;
  cyberdeck `projects/authorError.ts:50` falls back to `error.message`, so French authors read English. Coded errors
  as `ArchiveError`/`BackupError` do (e.g. `DocxError` code `notDocx`, `NodeEditError` code `editedNodeGone`), worded
  in cyberdeck `errorMessages` in English and French, mapped in `authorError.ts`; `readDocx.test.ts:101-104` asserts
  the code. The other `throw new Error` in core (`storing/*`, `importEdits.ts`, `nodeEdits.ts:112,117`) are
  programmer guards behind UI checks and stay. Cosmetic with it: `importer/importText.ts:98` stray doc comment
  stacked on the real one, delete; `format/storyNodes.ts:41` `flattenStoredNodes` and `importer/storyNodes.ts:5`
  `flattenNodes` are one walk over two tree types: one generic walk in format used by both. CHANGELOG: those two
  errors in French. Checks: docx, editor-web, samples-shelf (message files change).
- N2 (M, datajack). `model/profileLocks.ts:105` `createProfileLocks(getStorage: () => Storage, …)` and
  `model/sampleShelf.ts:46` `createSampleRecord(storage)` are Storage adapters in the leaf model folder (DOM
  `Storage` type, stage storage helpers), which a "model is plain types, constants, errors and pure logic" guard
  refuses. Model keeps `ProfileLocks`, `PinHasher`, `CarriedLock`, `PIN_LENGTH`, `TRIES_BEFORE_WAIT`,
  `WAIT_SECONDS`, `PinNotKeptError`, `isPinShaped`, `waitSecondsAfter`, and `SampleState`, `InstalledSamples`,
  `SampleNotLoaded`, `sampleState`, plus an explicit `SampleRecord` interface (today `ReturnType<typeof
  createSampleRecord>`); `createProfileLocks` with its base64 and `isStoredLock` helpers → `profiles/profileLocks.ts`;
  `createSampleRecord` and `installSample` → `library/sampleRecord.ts` (`profiles/profileTransfer.ts` needs only
  the type). With it: `browserProfileFileLinks` stops being a `ProfilesView` prop (`App.vue:229`,
  `ProfilesView.vue:28,50`): `fileLinks: ProfileFileLinks` joins `ProfileSurroundings`, provided by `App.vue`, as
  library's `pageFiles` is. Tests move with their files; 0 folder loops. Checks: profile-pin, profiles-web,
  profile-export, library-web, library-per-profile, samples-shelf; desktop profiles-desktop, profile-export-desktop.
- N3 (S, desktop + checks). `packages/desktop/src/invoke.ts:19-43` (`createInvoke` strips Electron's « Error invoking
  remote method '…': Error: » prefix; `parseDocument` returns null for non-JSON) has no test though both desktop
  stores rely on it: `tests/invoke.test.ts` with a fake bridge (prefix with and without « Error: », a non-Error
  rethrown as `String(error)`, `parseDocument` null for null and bad JSON, the value otherwise). Bug with it:
  `checks/run.mjs:40` picks checks by `asked.includes(name)` and fails at `:49` only when nothing matched, so
  `npm run checks -- docx dcox` runs docx alone and passes: names matching no check are listed (« No check named
  … ») and exit 1. Checks: the runner with a misspelled name (exit 1) and a correct one; desktop
  cyberdeck-desktop.
- N4 (M, stage). `player/usePlayer.ts:84-111` returns about 95 names flat (spreads `...layout`, `...shown`, repeats
  `openPanel: panels.openPanel` beside `panels`), and is the one presenter without a test (`onMounted(session.start)`,
  the size watches into `usePlayerFrame` at 44-45, `provide(LESS_MOTION)`). Return groups (`game`, `controls`,
  `layout`, `shown`, `fullscreen`, `lessMotion`, `scale`), `PlayerView.vue:60-70` passes each group to its children;
  a test in the style of `playerControls.test.ts` (`createApp().runWithContext`, fake surroundings): a measured text
  box reaches the layout, the session starts on mount. Cosmetic with it: `map/useMapView.ts:43-61`
  `MapScreenPort`/`MapScreenElements` → `map/mapScreen.ts` beside the presenter (keeps `HTMLElement` out of it).
  Checks: panel-focus, player-settings, app-look, map, animations, samples-shelf.

### Closing phase A, gate audit #11 (2026-12-17, after N4): refactor tasks

Two fresh reviewers (core and stage; cyberdeck, datajack and desktop). Baseline holds: lint 0 warnings, typecheck
passes, 0 folder loops in all five packages, folder edges match the expected layers, only the roots import
`platform/`, core pure (only allowed Web globals, memo caches only), no sentences built in templates, every
top-level presenter tested, desktop mains composition roots with allow-listed, origin- and argument-checked
channels. Not clean, but close: one file-level cycle (type imports only, since M3; audit #10's count missed it), two
English errors that reach French players, one untested helper. One task per fresh agent, in this order, then audit
again.

Judged acceptable by the reviewers: the desktop mains' English guards (`profileFiles.ts`, `libraryFiles.ts`) behind
UI checks; `useChoiceTimer`/`useTyping` tested through `usePlayback`; the three object-URL adapters (two lines
each); `PlayerView`'s ~70 destructured refs; `openProject.ts`, `tagText.ts`, `importText.ts` (watch item) sizes.
Cosmetic, for phase B or the task touching the file: about 130 exports used only in their own file (core
`effectText`, `lockText`, `framesLeadingTo`, `withDocumentPath`; stage `focusColourOf`, `groundOf`, `placeOrder`,
`runTransaction`, `browserMediaQueries`; cyberdeck/datajack e.g. `nameKeyOf`, `describeFileTarget`,
`storedAssetFileName`, `mergeManifests`, `branchPageCount`, `DEVICE_LOOK_KEY`, `describeSampleInstall`); shortcut
screen ids in `cyberdeck/src/model/shortcutTypes.ts:4` read like UI text (`'Editing a page'`), worded through
messages, renaming needs a stored-data check first.

- O1 (S, core + stage). `core/src/runtime/storyRuntime.ts:454` throws « The story loops without showing any page or
  choice », which `stage/src/playback/usePlayback.ts:190` shows as is on `EndScreen.vue:44`; such a loop can ship
  (the import only warns). Coded `RuntimeError` (code `storyLoops`) in core beside `DocxError`/`NodeEditError`;
  stage `i18n/playerMessages` words it in English and French, plus a generic `storyStopped` for any other thrown
  error (programmer guards like :427); `usePlayback.act` maps the code. Tests: `core/tests/runtime/storyRuntime.test.ts:430`
  asserts the code; `stage/tests/playback.test.ts:332-334` a coded error worded (French too), an uncoded one
  generic. Cosmetic with it: `stage/src/playback/useChoiceTimer.ts:41-43` `||` continuation lines misindented.
  CHANGELOG: that error in French. Checks: storyboard-loops, french, end-new-game.
- O2 (S, core, tests only). `core/src/archive/assetPaths.ts` `safeFileName` (regexes at 4–5; names character folders
  at :59 and, through cyberdeck `preparedDownload.ts:44`, every download) has no test and never sees unsafe input:
  `core/tests/archive/assetPaths.test.ts` with unsafe characters removed, trailing dots and spaces trimmed, `con`
  and `LPT1` suffixed `_`, empty or all-unsafe name giving the fallback, a character `Ana/Bo` giving
  `assets/characters/AnaBo/…` through `assetArchivePath`. No web check.
- O3 (S, cyberdeck + checks). File cycle, type imports only: `projects/preparedDownload.ts:5` →
  `editorSurroundings.ts:7` → `storyboard/useStoryLevel.ts:8` → `storyboard/useStoryLevelInspector.ts:16` →
  `preparedDownload.ts`. Move `interface DownloadLinks` (`editorSurroundings.ts:27-32`) into
  `projects/preparedDownload.ts` beside its consumer; `editorSurroundings.ts`, `useExportTab.ts:7`,
  `platform/browserDownloadLinks.ts:1`, `tests/projects/memoryLinks.ts:1` import it from there. Rerun the cycle
  script (counting type imports): 0. Cosmetic with it: `checks/run.mjs:59-62` empty-run branch says « No check
  named » with an empty list: « No checks to run ». Checks: editor-web.
- O4 (S, datajack). `platform/indexedDbLibraryStorage.ts:26,28` throw English `Error`s (« The browser refused to
  store games », « The browser could not store the game ») that `i18n/errorMessages.ts:61` `describeError` shows as
  is; cyberdeck's `indexedDbProjectStore.ts:20,26` already words its own. Coded `LibraryNotStoredError` (code
  `refused` | `notStored`) in `model/gameLibrary.ts` beside `LibraryBlockedError`; the adapter throws it; worded in
  English and French and mapped in `describeError`. Test: `tests/i18n/errorMessages.test.ts` both codes in French.
  CHANGELOG: those errors in French. Checks: library-web, samples-shelf.


### Closing phase A, gate audit #12 (2026-12-17, after O4): refactor tasks

Two fresh reviewers (core and stage; cyberdeck, datajack and desktop). Baseline holds: lint 0 warnings, typecheck
passes, 0 file-level cycles in all five packages (counting type imports), only the roots import `platform/`, core
pure (only allowed Web globals, memo caches only), no module singletons, no sentences built in templates, every
top-level presenter tested, desktop mains composition roots with allow-listed, origin- and argument-checked
channels. Not clean: two English message paths (core's archive messages duplicated and drifted; desktop adapters
passing the main process's errors through), browser work in stage `app/`, a model type from the desktop bridge,
two untested pieces, and one folder-level cycle in cyberdeck. One task per fresh agent, in this order, then audit
again. Line numbers are from fe749c1: recheck them.

For phase B (lint guards), from this audit: stage `no-restricted-globals` (`window`, `document`, `navigator`,
`localStorage`, `indexedDB`, `fetch`, `setTimeout`, `requestAnimationFrame`, `performance`, `atob`) outside
`platform/**` and `index.ts`, and `no-restricted-imports` of `**/platform/**` except from `index.ts`; the same pair
for `packages/{cyberdeck,datajack}/src/**` outside `platform/**`, `App.vue` and `main.ts` (with `crypto` and the
timers); `vue` banned in `datajack/src/model/**`.

Cosmetic, for phase B or the task touching the file: `stage/src/input/bindings.ts:214` type continuation indented 2
spaces (with the known `useAutoMode`/`useCues`/`useProgress`/`isHudShown` ones); `endingsReached` written three
times (`storyMessages`, `playerMessages`, `mapMessages`); `useCues.ts:73-75` speaks « speaker. text » with a fixed
`'. '` beside the worded `spokenLine` of `usePlayerScreen.ts:183`; `PlayerView.vue:257-266` wraps menu actions in
`menuFolding.fromMenu` in the template; `ChoiceMenu.vue:68` ternary `aria-label`; cyberdeck `ExportTab.vue:63`
`maxlength="40"` beside `MAXIMUM_RELEASE_LENGTH`; both `App.vue` repeat the picture/player and language wiring;
messages split around `<code>` (`CastTab.vue:69-72`, `DefinitionsTab.vue:136,210-213`, `LibraryView.vue:164,181`,
`StoryLevel.vue:154`); thin untested commands `useStoryboardMoves.ts:180-194`, `useStylesCss` `undoCssChanges` and
`isCssTooLong`; two files named `profileLocks.ts` in datajack (`model/`, `profiles/`).

- P1 (S–M, core + apps' tests). `core/src/archive/archiveError.ts:33-86` `englishMessage` repeats in English the
  sentences of `stage/src/i18n/archiveMessages.ts:5-29`, and they drifted (`encryptedFile`, `newerFormat`,
  `unknownCompression` hard-coding « Datajack »); both apps word archive errors through `archiveProblemText`, so
  core's copy only serves `.message`. Code-only message like `DocxError`/`RuntimeError`: `Archive refused: <code>`;
  `core/tests/zip.test.ts:63,77,94,104,135-137` and `gameArchive.test.ts:311` assert the code
  (`rejects.toMatchObject({ code })`); grep the other packages' tests for the old sentences. Checks: library-web,
  editor-web.
- P2 (S, stage). `stage/src/app/samples.ts:61-115` `createSampleLoader` (script element, window callback, `atob` at
  :41, `new URL` at :109) is browser work in `app/`: move it and `bytesOfBase64` to `platform/browserSampleLoader.ts`,
  keep `SampleIndexEntry`, `sampleGameId`, `sampleScriptPath`, `sampleScriptOf` in `app/samples.ts`; `index.ts`
  re-exports; `tests/samples.test.ts` imports from the new file. Checks: samples-shelf.
- P3 (S, stage, tests only). Untested: `player/stageWindow.ts:10-27` `useFullscreen` (enter or exit from
  `isActive()`, refusal to `onRefused`, `onChange` followed from mount to unmount) — test in an effect scope with a
  fake `FullscreenPort`, as `tests/mediaQuery.test.ts`; `app/aboutApp.ts:144-187` `provideApp` (offline kept only
  off the development server, hosted, with service workers; `recheckNewVersion` → `onShown`; default look key
  `<name>:look`) — test with a fake `AppPage` and a spy `serviceWorkers`. No web check.
- P4 (S, datajack + cyberdeck). The desktop storage adapters let the main process's English errors (« ENOENT … »)
  reach users, where their browser twins throw coded errors: `datajack/src/platform/desktopLibraryStorage.ts:9-37`
  (→ `LibraryNotStoredError('notStored')`), `cyberdeck/src/platform/desktopProjectStore.ts:9-30` (→ `AuthorError`
  `saveFailed` for writes and deletes, `fileMissing(assetId)` for `readAsset`), `datajack/src/platform/
  desktopProfileStore.ts:11-20` (→ `ProfilesNotKeptError`). Guards these would hide are checked first in the UI.
  One test per adapter with a rejecting bridge. CHANGELOG (next release): desktop storage failures said in French.
  Checks: the desktop checks touching them (library-desktop, projects/profiles desktop), with CHROME set.
- P5 (S, datajack). `model/profileStore.ts:1` imports `SaveFolderChange` from `../../shared/bridge` (the desktop
  channel definitions): move the type to a neutral `shared/` file beside `shared/profileNames.ts`, imported by
  `bridge.ts` and the model. Fix the comment at `profileStore.ts:27`: `create` throws the English guard of
  `shared/profileNames.ts:27-29`, names being checked by the screen first. Checks: profiles-desktop.
- P6 (M, cyberdeck, imports only). Folder cycle: `projects/` imports `storyboard/` and `definitions/`, which import
  ten `projects/` modules (`projectModel`, `editorNavigation`, `editorPreview`, `gridSelection`, `openProject`,
  `documentStarter`, `markerSymbols`, `nameUses`, `preparedDownload`, `problemLines`). Move those and what
  `openProject` pulls in (`authorError`, `projectAssets`, `projectExport`, `projectLanguages`, `projectStore`,
  `provided`) into `projects/session/`, which imports nothing above it; tests mirror the move. Folder-cycle script
  (scratchpad `cycles_pkg.py` of session baed4a64, adapted to folders): 0. Checks: editor-web, storyboard checks.

### Closing phase A, gate audit #13 (2026-12-18, after P6): refactor tasks

Five fresh reviewers, one per package. Baseline holds: lint 0 warnings, typecheck passes, 0 file cycles, only roots
import `platform/`, no module singletons, no sentences built in templates, desktop mains composition roots with
allow-listed, origin- and argument-checked channels. Stage and cyberdeck clean but for one item each. Not clean: folder
cycles through root leaf files (core, stage), two upward imports in core, two datajack bugs (failed removal unshown
and unhandled, a refused language write lost), the desktop read channels still passing the main process's English,
two sentences joined from fragments, one untested branch, one loading loop written twice. One task per package; the
five run in parallel (disjoint packages; each commits only its paths, checks with its own `CHECKS_PORT_OFFSET`).
Line numbers are from 6036438: recheck them.

- Q1 (M, core). Folder cycle at the root: move the leaf helpers `required.ts`, `omit.ts`, `isOneOf.ts`,
  `jsonValues.ts`, `projectAddresses.ts` into `src/shared/` (the root keeps only `index.ts`), keeping the
  `package.json` `exports` subpaths (`./addresses`, `./isOneOf`) working. `drawsNumbers` from `runtime/chance.ts` into
  `format/` (used by `archive/playerFormatVersion.ts:8`, `saves/saveData.ts:9`). `pictureTurnWords` and
  `DEFAULT_TURN_MS` from `importer/pictureTurn.ts` into `format/` (used by `storyboard/stageCommandText.ts:2`).
  With it: one `nameOf(definitions, id)` helper in `format/` for the 26 "name by id, or `?`" lookups; `export/
  nodeLines.ts:107` `writeSet` calls `describeAssignment`; `project/nameIndex.ts:168` comment example matches the code.
  Folder cycles in core `src` (scratchpad `cycles.py`): 0. No web check beyond the test suite and typecheck.
- Q2 (S–M, stage + datajack model). Folder cycle `.` → `app` → `.`: `src/virtualSamples.d.ts` into `src/app/`
  (cyberdeck and datajack `tsconfig.json` includes follow); root leaves (`provided.ts`, `howItRuns.ts`, `saveStore.ts`,
  `renderedElements.ts`, `textRuns.ts`, `textboxLayout.ts`) into `src/shared/`, the root keeping `index.ts` and
  entries. Datajack's model imports the `@cyberdeck/stage` barrel (Vue components) for `AUTOSAVE_SLOT`,
  `MANUAL_SLOTS`, `PROGRESS_SLOT` (`model/profileFile.ts:18`) and `sampleGameId` (`model/sampleShelf.ts:2`): a pure
  subpath `@cyberdeck/stage/saveSlots` (my choice over moving them to core: they are the player's notions), as
  `archiveMessages` has its own entry. Stage and datajack folder cycles: 0. Checks: samples-shelf, library-web.
- Q3 (S, cyberdeck). `projects/storyboard/useStoryLevelInspector.ts:116` `movedNote` non-null branch untested
  (`tests/projects/storyLevel.test.ts:161` covers null): focus a chapter declaring definitions, assert the note.
  `useProjectsScreen.ts:97-98` `eraseQuestion` joins two messages: one message `eraseQuestion(isFolder)` in English and
  French. No web check unless messages change visibly (then editor-web).
- Q4 (S, datajack). `profiles/useProfilesScreen.ts:132-133` `newProfileHint` built from fragments and a fixed `'. '`:
  one message `newProfileHint(choosesFolder)` in English and French. `library/useLibraryGames.ts` `remove` (:234-239)
  has no catch and `eraseGameData` (:225-232) gives `withPin` an action it does not await: failures unshown and
  unhandled; catch into `problem = { kind: 'failed', error }` as `eraseAllNow`, a test each. `pickLanguage`
  (:175-180) ignores `writeProgress`'s `false` and rejections: restore the previous progress and set
  `progressNotWritten`, as `loadProgress`, with a test. CHANGELOG (next release): a failed removal or erase is now
  said; a language that could not be kept goes back. Checks: library-web, profiles-web (or their names in the runner).
- Q5 (S–M, desktop + both apps' desktop adapters). `desktop/src/invoke.ts:26` `failure` optional, and
  `cyberdeck/src/platform/desktopProjectStore.ts:12`, `datajack/src/platform/desktopProfileStore.ts:13` call
  `createInvoke(bridge)` for reads: `projects:list`, `readProject`, `readChapters`, `folder`, `chooseFolder`,
  `changeFolder`; `profiles:list`, `chooseFolder`, `saves:games`, `eraseAll`, `erase` pass English to `errorText`
  (`projects/session/authorError.ts:54`) and datajack `i18n/errorMessages.ts:77`. Make `failure` required; reads
  get a coded error worded in both languages (a new `AuthorError` code for unreadable projects; datajack a coded
  read error), matching their browser twins where they exist. The loop reading one file from each safe subfolder,
  in `cyberdeck/electron/projectFolders.ts:42-56` and `datajack/electron/libraryFiles.ts:172-184`, becomes
  `readFileOfEachFolder(root, fileName)` in `desktop/src/files.ts`. With it: the turn queue (`files.ts:73-86`) into
  `turnQueue.ts`; `datajack/electron/main.ts:31-35` `find` written `async`; `profileFiles.ts:109` braces and `:314`
  indent; a comment at `checkCall` that it counts `handler.length` (no default or rest parameters in handlers).
  CHANGELOG (next release): desktop read failures said in the person's language. Checks: all desktop checks.

Cosmetic, for phase B or the task touching the file: cyberdeck `settings/languageChoice.ts` writable shared `Ref`
written by `LanguageSelect.vue` `v-model` (a `choose` command would match editor settings); `StoryboardCard.vue:38-60`
repeated kind condition (a computed `cardKind`); stage `ports/` holding only `timers.ts`; datajack
`useProfilesScreen.ts` (403 lines) could give export and import their own presenters; error messages punctuated two
ways in the desktop mains; `projectFolders.ts:173` `assetPathNow`; `secureApp.ts` (236 lines) dialog words and CSP
could move out; core's syntax writers in `storyboard/` used by `export/` (a `writing/` folder). For phase B: a
folder-cycle guard (`import/no-cycle` or per-folder `no-restricted-imports`), and stage `ports/` placement.

### Closing phase A, gate audit #14 (2026-12-18, after Q1–Q5): refactor tasks

Five fresh reviewers, one per package. Baseline holds everywhere: lint 0 warnings, typecheck passes, 0 file and 0
folder cycles in all five packages, only roots import `platform/`, desktop mains composition roots with allow-listed,
origin- and argument-checked channels. Stage clean. Not clean: first loads and pickers whose failures leave a blank
or silent screen (cyberdeck projects screen, datajack profiles screen), two English paths through plain core
`Error`s, a view picking its own data source, read failures worded as write failures. Three tasks on disjoint files,
run in parallel. Line numbers are from 119592f: recheck them.

- T1 (S, core + cyberdeck session/import). `core/src/project/projectEdits.ts:12` `renameProject` throws English
  `'A project needs a name'`, reachable from `ProjectEditor.vue:111-117` (no `required`) through
  `useProjectEditor.confirmRename` to `errorText`'s `.message` fallback: cyberdeck's `openProject` rename checks the
  trimmed name first with `AuthorError(text => text.projectWithoutName)`; test the French message. Lead
  `core/src/project/importEdits.ts:230` `'The text holds no chapter'`: a replace-chapter import whose only heading is a
  scene may reach it (`useImportTab.canImport` counts pages, scenes included); prove with a test, and if reachable
  require `result.chapters.length > 0` for replace in `canImport`. With it: drop from core's `index.ts` the exports
  only core uses (`alwaysStops`, `chaptersInOrder`, `choicesOf`, `chunkRanges`, `describeAssignment`,
  `describeCount`, `describeUnset`, `givenName`, `insertNodes`, `isSafeArchivePath`, `languageName`, `replaceNode`,
  `scenesOf`, `styleWidthScales`; grep every package first). Checks: editor-web.
- T2 (S, cyberdeck projects screen and tabs). `projects/ProjectsView.vue:76` `onMounted(projectsScreen.refresh)`,
  `refresh` (`useProjectsScreen.ts:109-113`) outside `attempt`: a refused or failed list leaves a blank screen and
  `readFailed` unshown; a `load()` command `attempt(refresh)` called on mount, test with a rejecting `listProjects`.
  `useCastTab.ts:67-74` one unreadable asset rejects the whole thumbnail loop; `useDetailsTab.ts:26-28` an unreadable
  cover keeps the previous one: catch per asset (skip it, or say it through the tab's error), a test each. CHANGELOG
  (next release): projects that cannot be read are said instead of a blank screen. Checks: editor-web, projects
  checks.
- T3 (S–M, datajack). `profiles/useProfilesScreen.ts:198` `load()` rejects before `isLoaded` (mounted from
  `ProfilesView.vue:70`; `openLast` in `useCurrentProfile.ts:28` from `App.vue:210` too): a failed profile list
  leaves a blank window; catch, set `isLoaded`, show `describeError`, test. `profiles/nameAndFolder.ts:23` `pickFolder`
  (`ProfilesView.vue:212,255`) rejections unshown, and the `:14` watch keeps a stale default folder when
  `defaultSaveFolder` rejects: a `report(error)` dependency wired by `useProfilesScreen` to its error message, default
  folder `null` on failure, tests in `tests/profiles/nameAndFolder.test.ts`. `library/LibraryView.vue:25,91` imports
  `builtInSamples` (`virtual:samples`) itself: `samples` in `LibrarySurroundings`, provided by `App.vue`. Library
  read failures worded `notStored`: a `notRead` code (« The library could not be read » / « La bibliothèque n’a pas
  pu être lue »), the desktop adapter with a separate read `createInvoke`, the IndexedDB one by transaction mode.
  `electron/libraryFiles.ts:242-250` `writeChapter` checks the document's `id` matches the chapter id, as cyberdeck's
  `checkDocument`. CHANGELOG (next release): profile and folder failures said instead of a blank or silent screen;
  library reads said as reads. Checks: profiles-web, library-web, profiles-desktop, library-desktop.

Cosmetic, for phase B or the task touching the file: core `format/languages.ts:13` memo `Map` of `Intl.DisplayNames`
(acceptable); cyberdeck `ShortcutScreen` ids are English phrases used as keys; help texts split around `<code>`
(known since #12).

### Closing phase A, gate audit #15 (2026-12-18, after T1–T3): last fixes

Four fresh reviewers (core, cyberdeck, datajack, desktop; stage unchanged since its clean #14). Core, datajack and
desktop clean; cyberdeck one structural finding. Baseline holds: lint 0 warnings, typecheck passes, 0 file and 0
folder cycles everywhere, only roots import `platform/`, channels allow-listed and checked, no English reaching users
on ordinary paths. After U1, a targeted review of its diff closes phase A (the rest is cosmetic).

- U1 (S, cyberdeck). `projects/useImportTab.ts:298-306` `runImport` clicked within the 250 ms preview delay builds a
  fresh preview without `canImport`, so text with errors or a scene-only replace reaches core's English errors
  (`importEdits.ts:127`, `:230`) through `errorText`, and `importedMessage` reads the older `summary`: cancel the
  preview timer, set `previewedText` to the draft, return unless `canImport`, use `preview`; test an import run
  before the timer fires. With it: `electron/projectFolders.ts:125-135` the asset route sends the stored
  `mediaType` unchecked (a hand-edited `project.json` could serve `text/html`): refuse unless
  `isSupportedAssetMediaType`, with a test; the orphan doc comment at `projectFolders.ts:166`. Checks: editor-web,
  cyberdeck-desktop.
- U2 (S, core, parallel with U1). Drop `ARCHIVE_FORMAT`, `ASSET_FILE_PATH`, `LINE_LABEL_LENGTH` from `index.ts`
  (nothing imports them through it); drop `export` from `languageName` (`format/languages.ts:16`),
  `withDocumentPath` (`archive/checkGameManifest.ts:139`), `framesLeadingTo` (`runtime/frames.ts:21`), `lockText`
  and `effectText` (`storyboard/stageCommandText.ts:7,17`). Grep every package first.

Cosmetic, for phase B, a feature touching the file, or never: cyberdeck import summary gives no reason for a held
scene-only replace (`replaceNeedsChapter`); unreadable covers show « No cover » and unreadable thumbnails are dropped
silently; cover and thumbnail watchers without a stale-read guard; `ProjectFolders.asset` reads `project.json` per
request (a per-project cache); the close dialog follows the system language; datajack `LibraryNotStoredError` named
for writes though it carries reads; the IndexedDB mode ternary tested by library-web only; `useProfilesScreen.ts`
(406 lines): the import flow to its own presenter when next touched; `findDefaultFolder` reports after the name
changed; `storageProfileStore.ts:24` English `No profile` when another tab removed it, `:72` `changeSaveFolder`
English (never offered); core tests importing internal helpers through `index.ts` (about 18 exports kept for them).

### Closing phase B, lint guards (planned 2026-12-18): tasks

Each guard lives in its own module under `eslint/` that `eslint.config.mjs` imports, so the tasks after B0 own
separate files and run in parallel, each in its own git worktree, merged into `main` one at a time. Each task lands
its rule with its fixes, `npm run lint` at 0 warnings, the typecheck and the tests passing, plus the browser checks
for the screens it touched. The guard lists come from audits #4, #9, #10, #12 and #13 above.

- B0 (M, first, alone). Split `eslint.config.mjs` into `eslint/` modules (base, stylistic, vue, core purity, sizes,
  test-helper ban), behaviour unchanged. Then the mechanical layout pass: `@stylistic/indent-binary-ops` 4, `--fix`,
  the union members and type continuations at 2 or 6 spaces by hand (audit #9's ~130 lines, `bindings.ts:214`), the
  JSDoc lines left at 3 spaces aligned to their `/**` (R13).
- B1 (S, `eslint/sizes.mjs`). Size rules as errors just above the current largest values per rule, with a standing
  comment (split a file that hits a guard, never raise the limit); watch `importer/importText.ts`.
- B2 (M, `eslint/globals.mjs`). Browser globals only in adapters. Core: any global outside its allowed runtime
  (`crypto.subtle`, `Blob`, `CompressionStream`, `DecompressionStream`, `Response`, `TextEncoder`, `TextDecoder`,
  `Intl`) is an error. Stage: `window`, `document`, `navigator`, `localStorage`, `sessionStorage`, `indexedDB`,
  `matchMedia`, `fetch`, the timers, `requestAnimationFrame`, `ResizeObserver`, `performance`, `atob` outside
  `platform/**` and `index.ts`. Cyberdeck and datajack: the same plus `crypto` and `location` outside `platform/**`,
  `App.vue`, `main.ts`; clock (`Date.now`, `new Date()`) and `Math.random` banned in their pure modules (`model/`,
  presenters take a clock). Desktop and Electron mains: Node APIs stay in their main/adapter files.
- B3 (M, `eslint/layers.mjs`). Import boundaries with `no-restricted-imports`, type-only imports counted: core never
  imports `vue` or `@cyberdeck/*`, core's layer order (audit #10); `platform/` imported only by the composition roots
  (`index.ts`, `App.vue`, `main.ts`), type-only elsewhere if at all; cyberdeck and datajack never import each other;
  `.ts` never imports `.vue`; `i18n/` at the bottom (imports only core, stage and the app's `model/`); `vue` banned
  in `datajack/src/model/**`; datajack `model/` imports the stage barrel type-only. Folder cycles: a guard
  (`import-x/no-cycle` for files plus a folder-cycle script in `npm run lint`, or per-folder bans) replacing the
  audits' ad-hoc script; decide stage `ports/` placement.
- B4 (M, `eslint/vue.mjs`). Vue rules: `vue/no-bare-strings-in-template` (words come from messages), script setup
  only (`vue/component-api-style`), explicit emits (`vue/require-explicit-emits`, `vue/define-emits-declaration`),
  no mutated props (`vue/no-mutating-props`), `vue/block-lang` ts; fix what they find.
- B4b (M, after B2–B4 merge, asked 2026-12-18). Test groups: where a `describe` block or a browser check's body
  has grown into several subjects (B1 measured up to 416 and 287 lines), split it into focused groups, each named
  for what it covers, so a failure points at one behaviour; leave a long block alone when it is one subject. Then set
  `max-lines-per-function` for tests and checks in `eslint/sizes.mjs` just above the largest group left, and say
  per file what was split and why.
- B5 (S, after B1–B4 merge). Cosmetic leftovers listed under audits #11–#15 that the new guards did not already
  fix (exports used only in their own file, `endingsReached` written three times, desktop mains' punctuation…),
  only those that stay cheap; then `/simplify` over phase B.
- C (S, last). The Architecture section in CLAUDE.md: the layers and what belongs in each, how to add a feature,
  the anti-patterns, which rules `eslint/` enforces and where.

### MIT License for Cyberdeck and FOV Atlas (asked 2026-12-09)

Replace the Unlicense with the MIT License in both repositories: more established and more proper.
Versions already released stay under the Unlicense (a dedication cannot be withdrawn); the change
applies from the next version, noted in the CHANGELOG.
- Copyright line, the same in both: `Copyright (c) 2026 pnguyen9` (the login, as in
  ubuntu-touch-utility-scripts; both projects started in 2026).
- Cyberdeck: `LICENSE`; `"license": "MIT"` in the root and every `packages/*/package.json` (core,
  stage, cyberdeck, datajack, desktop), so the desktop builds carry it; README's licence paragraph
  (~line 1396); the About panel (`stage/src/i18n/aboutMessages.ts` `license`/`unlicense` keys and
  their use in `AboutApp.vue`, in English and French: « Sous licence MIT »), renaming the key; any
  check or guide text that quotes it (`grep -ri unlicense`); `package-lock.json` refreshed.
- FOV Atlas (no plan file of its own): `LICENSE`, `package.json`'s `"license"`, README line ~67
  ("Public domain ([Unlicense](LICENSE))"), and any in-app mention.
- Small; can go in any version. Done when `grep -ri unlicense` finds only the CHANGELOG note.

## Features after the refactor

Not scheduled before the closing phase above: each is built in the new structure (a presenter
composable and its test, then the view).

### Codes: a word the player must find (asked 2026-12-09)

The story asks the player for a word; the right one opens something. Two uses:

- **An enigma.** A riddle, a door code, a name to guess. The author decides what happens on a wrong
  answer: try again, come back later, give up.
- **A code from outside the game.** An author who builds a mini game elsewhere (in their own engine,
  on a website, on paper) gives its winners a pass code, base64 or any other gibberish; typed into
  the story, it unlocks the reward there.

Shape, to settle in the task:

- One new directive, everything else being what the story already has. A sketch:
  `[ask code: Vault door = swordfish | sword fish]`, then `[if: Vault door is right]`. The result
  works as a decision (`right`, `wrong`, nothing until asked), so the reward is ordinary staging:
  `[set]`, `[add: Coins 50]`, a chapter's condition. Retrying is a `[loop]` with a choice (Try
  again / Come back later / Give up) and, if wanted, a counter of attempts; `[remember]` with
  `[if: not remembered …]` makes a code count once per profile, across playthroughs.
- Matching: by default case, accents and spaces are ignored (`Sword Fish` = `swordfish`); `exact`
  for codes where they matter (base64 is case-sensitive).
- The field: longer than `[ask]`'s 12 characters (64?), pasting allowed (a code copied from another
  game), on every input the player has (keyboard, touch, gamepad).
- The answers are stored as written, like the rest of the story: an exported game can be
  reimported, and players who want to cheat may (the project's philosophy: everything is made
  easy, nothing is locked away from players or authors).
- The log records the action (a code was entered, right or wrong), never what was typed; saves
  and the map keep only the result.
- Import checks: a code with no answer, a test of a code never asked.
- Documentation: a README syntax row and a Vocabulary row (the word: "Code"?), a guide section
  with the outside-game case, a small riddle in a sample. Raises the "Needs Datajack" version.

A code belongs to the story, not to a player: the same code unlocks the same thing for everyone
(for example "an outfit for your female character").

### Grids without gaps between tiles (asked 2026-12-10)

In a grid choice (`[choice: Cell grid 4 × 4 from Board with tile, marking Flag]`), the tiles have
space between them. Playing Minesweeper, a right click that lands in that space reaches the page
instead of a tile: it hides the interface rather than marking a square, which happens often.

Shape, to settle in the task:

- An option for the author to set tiles edge to edge (a word in the choice directive, or a look
  setting), so no gap exists; the tile picture keeps its own border if it wants one.
- Whether a right click on a grid's gaps should hide the interface at all: the grid's whole area
  could swallow it (do nothing, or mark the nearest tile), with or without the option.
- Covered by a web check (a right click between two tiles) and the Minesweeper sample.

### Picture tags on a decision a choice made (asked 2026-12-11)

A picture tag naming a decision's value (`[bg: {Place}]`, `[enter: card1 {Card}]`, `[illustration: {Scene}]`)
is checked only against decisions declared with `[decision: Place = beach | forest]`. A decision that only a
choice made (`[choice: Place]` with `> Go to the beach = beach` options, no `[decision]` line) is reported as
`unknownDecision` on the tag, although everywhere else (`[if: Place is beach]`, `[set]`) a choice declares its
decision with its options' values (`importer/checkReferences.ts`, the note on choices; found by R12b).

- A tag value on a decision a choice made works as on a declared one: the tag's entries are made for the
  values of the choice's options (each waiting for its file in Cast & files), the game carries them all. The
  `[decision]` line stays the way to fix the values in advance, so an author need not list them twice.
- Where several choices on the same decision offer different values, the entries cover all of them.
- Tests in core for exactly this story (no `[decision]` line, the tag after and before the choice), and the
  guide's table line for picture tags saying a choice's decision works too.
- Then look through the samples (`docs/sample/`) and the games shipped with the apps for `[decision]` lines
  written only so that a picture tag would accept the decision: simplify those the maintainer agrees to, each
  sample's check still passing and its built-in archive rebuilt.
- For the next CHANGELOG (with the Datajack version it needs, if the game format changes).

### Every word in JSON files (asked 2026-12-16)

The aim: a translator receives `.json` files and nothing else, for every word a user reads (apps, guide,
import problems). Item 9 above is the base (target layout, compiler, order datajack → stage → cyberdeck,
`Intl` sorting and numbers, CLAUDE.md updates); this section adds what it left out. Runs right after the
gate audit (G1–G5), before the other features, so they are written straight into JSON.

Copy FOV Atlas's migration, which already went through this (its commits `90e225f` to `8da740f`):

- Layout (decided 2026-12-18, follow FOV Atlas): the words stay in one `messages/{en,fr}.json` per package,
  keys prefixed by area; what FOV Atlas splits per page is the compiled output (its `f17391d`: `pageSections.ts`
  lists per page the sections compiled into modules of their own under `src/i18n/generated/<language>/`, loaded
  with the page that reads them; the language module keeps the rest; a test walks the imports to keep the lists
  exact; tests read every section through `allMessages`). Copy the compiler with that per-section emission
  (`5968a2e` has its simplified form). Whether a package loads its sections lazily is decided in its own task:
  the editor's large screens (storyboard, cast, index, import) are the likely candidates, the player's few
  screens likely not.

- First task, the compiler alone: `src/i18n/compile/` (`messageFile`, `messageSyntax`, `compileMessages`,
  `emitMessages`) and `scripts/compile-messages.ts`, generalised to one `messages/` folder per package,
  each compiled into its package's `src/i18n/generated/` (the `Messages` interface with the `"@key"`
  descriptions as doc comments, one module per language). `npm run messages` compiles every package; a
  unit test fails while the committed output is stale, as `tests/unit/messages.test.ts` does there.
- Then one task per package, its views moved in batches of a few areas each, then one review-fix commit
  per batch, as there. A message with values takes one object of named parameters; `satisfies
  Record<Code, string>` tables become groups of keys whose typed union the generated interface keeps.
- Words picked by code through one `wordsFor(record, key)` (`src/i18n/messages.ts` there); sentences
  combined in code through whole messages in a `sentences.ts`; a link or bold value inside a sentence cut
  with `aroundValue(s)` and rendered by a `LinkInMessage` / `ValuesInBold` component, each cut message
  listed in a `cutMessages` test.
- `vue/no-bare-strings-in-template` over every package's `.vue` files, with FOV Atlas's
  `bareStringAllowlist` (symbols, plus the product names Cyberdeck, Stage, Datajack) and
  `bareStringAttributes` (accessible names, placeholders, `alt`, the props that become visible text).
  Added per package as its migration lands, with no exempt file at the end.
- `problemMessages.ts` (import problems) moves with cyberdeck; `languageNames.ts` keeps each language's
  own name in its own JSON (`fr.json` says « Français », and so does `en.json`).

The guide (`docs/guide/index.html`, ~1070 lines, English only) is the last task:

- Its prose goes into `docs/guide/messages/en.json`, one whole paragraph, list item or table cell per
  key under its section (`importing.storyOverChapters`), inline code and links as ICU tags or cut
  messages, the same compiler as the apps. Code examples (`<pre>`, `docs/guide/examples`) stay as they
  are: story syntax is not translated.
- One source, every other form built from it. The guide began as Markdown and became HTML with
  `guide.md` converted back from it (`scripts/guideMarkdown.mjs`); after this task the JSON files are the
  only place its words are written. The structure (sections, order, screenshots, code examples, which
  key goes where) lives in one template, `docs/guide/guide.template.html`. A build script fills it per
  language into `docs/guide/index.html` (and `docs/guide/fr/index.html` once a French file exists), then
  `guideMarkdown.mjs` converts each built page into that language's `guide.md`, unchanged in how it
  converts. Both built forms are generated files: CLAUDE.md's "Generated files" says so, and a test fails
  while either is stale. `npm run guide:images` runs the build before the screenshots.
- The move itself changes no word: the built `index.html` is compared with the current one and must
  match, apart from whitespace, before the old page is replaced.
- `fr.json` for the guide is written only when the maintainer asks; until then the French apps link to
  the English guide.

Wording, once the words are in JSON (one task per package and one for the guide, after its move):

- The aim is FOV Atlas's tone: words that sound spoken, as a person would explain it beside you. Short
  sentences, everyday words, "you" for the reader, the verb doing the work ("Couldn't open the file"
  rather than "File opening failure"), no interface jargon where a plain word exists.
- French is written as a French speaker would say it, never mapped from the English: no calques
  ("Veuillez…", nominal phrases like « Échec de l'ouverture »), the sentence rebuilt as French builds it,
  with the "French text" rules (non-breaking spaces, plurals) kept.
- English and French are each reread whole, every key with its `"@key"` description and the screen it
  appears on in mind, not line by line against the other language.
- The move commits change no wording; the rewording is its own commit per package, with a before/after
  list for the maintainer to accept or reject before it is committed. The README's Vocabulary words
  stay as they are unless the maintainer agrees to change one there too.
- CLAUDE.md gains the rule under "French text" (renamed "Wording"): spoken tone in both languages,
  French written natively.

FOV Atlas, same aim, one task (no plan file of its own, so it sits here): its How it works page
(`src/pages/HowItWorksPage.vue`, the only page with words outside `messages/en.json`) moves into
`en.json` as `howItWorks.*`, one whole paragraph or list item per key, links and bold words cut with
`aroundValue(s)`; the shared measure labels stay where they are. Then the `ignores` entry for it in
`eslint.config.js` and the "but `HowItWorksPage.vue`" clause in its CLAUDE.md go. Independent of
Cyberdeck's tasks; any time.

### Samples review for authors (asked 2026-12-16)

Run before the Knee-Deep fixes and the picture-tags sample pass, so the three change the samples together.
A read-only reviewer reads every sample (`docs/sample/`, the minigames included) as an author would, and
reports findings for the maintainer to accept or reject before anything changes:

- the simplest syntax the format offers today, where a sample predates a feature that says the same in
  fewer lines (the `[decision]` lines the picture-tags feature makes unnecessary, among others);
- the same thing written the same way across samples (shops, dice rolls, random events, names, layout);
- each part readable on its own, comments written for an author, no hidden trick;
- the rules a sample states kept everywhere (rolls say their target, events play their sound), as the
  Knee-Deep reports below found;
- nothing beyond what the sample's lesson needs.

Accepted findings are fixed in the same plain style, each sample's check still passing and its built-in
archive rebuilt.

Every sample change (this review, the Knee-Deep fixes, the picture-tags pass) keeps the games playing as
they did, proved by replay, as the core refactors proved their outputs identical:

- Before changing a sample, play its current version headless through core's runtime (clock and seeds
  injected): every choice taken in turn as far as it branches, plus a few thousand seeded random paths.
  Record at each step what the player sees and hears: page, text, choices offered, sounds, values (money,
  health, inventory), the ending. If the runtime cannot be driven this way yet, build that harness first
  (a throwaway test file, outside the repository).
- Replay the same inputs on the new version and compare, memory-capped and streamed like the identity runs.
- Simplifications go in their own commits and must give 0 differences.
- Intended fixes go in separate commits; their differences are listed and must be exactly what the fix
  means to change. The list goes to the maintainer before the commit.
- Knee-Deep is then played once by the maintainer before its archive is rebuilt.

### Samples review: accepted findings (2026-12-18)

The review ran read-only; the maintainer accepted every recommendation below. Each sample's [pure] changes go in
their own commits, replayed with 0 differences; [visible] ones in separate commits, their replay differences
listed for the maintainer first. The replay harness is outside the repository (see Progress).

- Knee-Deep: K1 the cat portrait is the sample's bug: Take back (~421-438) marks only 6 of 13 keepsakes as on the
  shelf, and the same item has three names (Bargain/Offered `Portrait`, Bag/Keepsake `Cat portrait`, BargainName);
  rename Bargain/Offered values to the Bag names, Take back sets `Offered = {Keepsake}` for every keepsake, Bargain
  bought's 15 `[set: Bag = …]` become `[set: Bag = {Bargain}]`; Tiny statue also once a cheese was returned (~494)
  [visible]. K2 every roll states its target, as Stuck knight (~2964) `You roll {Roll}, {Total} against 8`: Talk win
  (~2393-2425), Wishing well (~2678-2689), Sleeping troll (~2839), Cave-in (~2994), Signpost (~3052), Rude mirror
  (~3108) [visible]. K3 every health or gold change plays its kind's sound (Onions 832, Mushroom ring 2889/2893,
  Campfire 3017/3028, Union card 2866, Dice loss 3147, Treasure gem 2565, Well repeat 2675, potions found 2557/2962/
  3076 the same sound, town spending plays coin: Rest 893, Kitchen 954-978, Anvil Ale 1000, Bard 2810, Saint Gravel
  2930/2936) [visible]. K4 an unaffordable purchase is hidden with `[if: Gold >= N]` everywhere (Shop Pay, Rest, Anvil
  Ale) [visible]. K5 `Paid` decision for the `Price = 0` trick [pure]. K6 `Pick` for every flavour draw, `Roll`/
  `Damage` only for what they say, a `Gained` counter for XP and rewards [pure]. K7 one `Hints` list for the four hint
  decisions (90-93) [pure]. K8 drop `= A/B/C` on Odd options [pure]. K9 Overdue's loop that never loops becomes an
  `[if]` [pure]. K10 a `Rank` decision for the boss and goblin lists [pure]. K11 plain spaced names (`Atk`, `Pct`,
  `Off`, `FoeAC`, `FoeDmg`, `I`, CamelCase) [pure]. K12 header declarations grouped, if saves are unaffected [pure].
  K13 Roll's hidden contracts (`ShelfTrip = -1`, `Bonus` set by every caller) plainer, with the restock fix. K14
  (Treasure as one list) rejected.
- Knee-Deep blessings (accepted 2026-12-18) [visible]: every Inspired source raises, never lowers (`[if: Inspired <
  N] [set: Inspired = N]`, as Auntie Ember ~1426); the bard paid 5 gold gives 4 rolls (was 5); Saint Gravel again, 20
  gold, gives 6 (was 3); the bookshelf gives 3 (was 4); the bard's verses (2), Anvil Ale (10 gold, 3), mushroom ring,
  mirror and Ember (3) stay; each scene's words follow its number.
- Sakura Week: S1 "a moment not yet seen" in Battle's short form, 4 times (748-1002) [replay differs: draws change,
  same behaviour; list the differences]. S2 Wish's unreachable `[else]` (456-457) [pure]. S3 stray `[set: Raining =
  No]` (404) [pure]. S4 the chapter-start `[fade out: 1s]` stays; the 1 s dead wait is core's: see "Fades that change
  nothing" below. S5 Mochi's meow in each moment (1004-1011) [visible].
- Minigames: B1 Battle's next foe (182-188) readable [pure]. J1 Blackjack `[if: Cards size < {Cut}]` for `InShoe`
  (check the needed Datajack) [pure]; J2 `D`, `J`, `IsAce` renamed [pure]; J3 a 3-card 21 loses to a dealer
  blackjack (192-194) [visible]. M1 Minesweeper `Tiles` → `Tile pictures` [pure]; M2 `K N R C I` renamed [pure]; M3
  `> Pick any cell to go on` under the closing grid after a win (123) [visible]. P1 Pairs drops `Wrong` [pure]. R1
  Rock-paper-scissors `[set: Computer = random]` [pure]; R2 (rename Player to Hero) rejected. Q1 Riddles accepts
  `bath towel` (59) [visible]. V1 Virtual pet's six redundant `[play: Bounds]` [pure]; V2 `[music: stop]` (17) goes
  [pure]; V3 Nap shows `[pip: normal]` before "wide awake" (98-103) [visible].
- Across samples: X1 `[add: X]` for `[add: X 1]`; X2 `Pick` for every random draw; X3 Battle's draw-without-repeats
  where it fits (with S1); X4 a blank line after `# Scene:` everywhere [all pure]. X5 optional declarations stay.

### Fades that change nothing (found 2026-12-18 by the samples review)

`waitMillisecondsOf` (core `runtime/stageState.ts`) holds the text for every `[fade]`, even a fade out to the colour
already covering the screen, or a fade in with nothing covering it: Sakura Week's chapter-start `[fade out: 1s]`
after the previous chapter's fade gives a second of nothing. Such a fade changes nothing on screen and holds no
text; a test in core, README's fade row says so, CHANGELOG line. Run with the samples work (it changes their replay
timing only, not what is shown).

### Gauges updated on the page that changes them (reported 2026-12-18 while playing)

In Knee-Deep and Battle, the player's gauge moves on the page that says the damage, but the foe's gauge moves only
on the next page, although both scripts change the counter just before their "loses N HP" page. Every gauge
shows its counter's value on the page reached after the change, sliding as it does today (0.6 s, none with
reduced motion). Found and fixed where the cause is (stage or core), with a test that fails without the fix, and a
check on Battle's gauge; CHANGELOG line.

### Knee-Deep fixes (reported 2026-12-16 while playing)

- The cat's portrait could be bought while already in the inventory, perhaps kept from a previous
  playthrough (a lasting value, or one a new game does not reset). Find why, make the shop offer it only
  when the player does not have it, and say whether the cause is in the sample or in the runtime (a value
  surviving a new game would be a runtime bug, fixed and tested in core).
- Some random events in the delve give health or money without the sound effect the others play: go
  through every event that changes health or money and give each the same sound as its kind.
- Some dice rolls do not say what the player needs to roll, among them escaping and dodging the bucket of
  water (the outcome other than the dud plastic chicken): every roll states its target, as the others do.
- Buying every curiosity takes many trips between the delve and the shop, since the shelf only restocks
  after a delve ("There's always something new, after you've been down there"), and they are meant to be
  mostly harmless. Offer a way to restock from the shop itself, paid to Grizelda, in one step: something
  that makes sense in the story, such as renting a bed in a back room for the night (the shelf is restocked
  by morning). Not the bar, which would mean leaving the shop and coming back. Agree the story reason and
  the price with the maintainer before writing it.
- Run the sample's checks (sample-knee-deep, samples-shelf) and rebuild its built-in archive; for the next
  CHANGELOG.

### Samples and minigames stay simple (decided 2026-12-16)

The samples (`docs/sample/`, the minigames included) are examples authors read and copy from. Their aim is
to be easy to follow, so the simplest way to write them wins (keep it simple): they are not part of the
clean-architecture audits, and no refactor splits or abstracts them for structure's sake. Fixes to them
(like Knee-Deep's above) keep the same plain style.

### Final architecture audit (decided 2026-12-16, after everything else)

Once every feature above, the Knee-Deep fixes and the samples review are in, and before the version's release
steps (CLAUDE.md "Finishing a version"), a fresh reviewer audits again with the brief of closing phase A, scoped
to the packages the features touched: views only render and forward events, presenters own state and are tested
without mounting, domain code is pure, dependencies injected, no singletons, cycles, god files, duplicated logic or
sentences built in templates. Findings become tasks, one per fresh agent, then audit again; it passes when only
cosmetic findings remain. Samples stay out of it (see above).

### Final architecture audit #1 (2026-12-18, at f875794): tasks W1–W14

Four reviewers (core with messages, scripts and eslint; stage; cyberdeck; datajack with desktop): 20 structural,
22 cosmetic findings. Full reports with file:line on the 7900 XTX PC in
`~/Desktop/vscode-workspace/cyberdeck-review/audit/{core,stage,cyberdeck,datajack-desktop}.md`. Four lanes run in
parallel worktrees (port offsets 1–4), each lane's tasks in order, one fresh agent per task; cosmetic findings of a
lane's files go with its tasks when they touch the same lines, the rest stay cosmetic.

Core lane (offset 1):
- **W1** Format gate: a list's size compared with a counter (`[if: Cards size < {Cut}]`, Blackjack in `[game mode]`)
  has no rule in `playerFormatVersion`, so Datajack 3.2.0 compares the size with 0 and never refills the shoe. Gate
  it at 3.3, inside and/or conditions too; the `if` chain becomes an ordered table of rules, each with a test. Fix
  the `storyFormat.ts` comment (older readers refuse a newer minor) and `playerFormatVersion`'s doc comment.
- **W2** One story walk: `findPath`, `stagesAhead` and `progress/playing` (`explore`, `guidedSearch`) each read on to
  the next stop and branch there their own way (codes had to be added to all five); `FoundPath.optionIds` drops
  code moves. One walk in core, the five use it; tests for code moves.
- **W3** Importer: "choice or code, and its values" written inline six times; `declaredValues` splits `[ask code]`
  on `=` itself. One helper, the real reader reused. Also give cyberdeck a structured problem subject (name, value)
  in place of the `${name}: ${value}` string (for W9).
- **W4** Sample build: `scripts/samples/sampleArchives.ts` imports `memoryProjectStore` from `cyberdeck/tests/` and
  reaches into cyberdeck and stage source by relative path: a public entry for what it needs, no test code in the
  build. Knee-Deep's rename table moves to a data file beside the sample; history comments go.
- **W5** Lint and messages: one `no-restricted-syntax` ban on `import()` and `import('…').Type` across layers (merged
  with core's clock block in `eslint/clock.mjs`; the bans stay in ESLint, not the cycle script, for the editor's
  messages); drop `MIGRATED_PACKAGES`; the compiler emits no `sectionLoaders` or section types for a package that
  declares no sections (kept for FOV Atlas).

Stage lane (offset 2):
- **W6** `useAskedQuestion`: the asked name, number and code travel side by side through usePlayerGame,
  usePlayerScreen, useCues, useShownParts, usePlayer and PlayerView, and two presenters each work out what is asked.
  One presenter gives `askedField` and `askedLabel`; one AskForm in PlayerView (`player.confirmName` renamed for all
  three).
- **W7** Sentence choices out of views: QuickMenu.vue fold label, EndScreen.vue new-game question, GaugePanel.vue
  spoken value and colour, AppLookButton.vue corner labels move to tested presenter or i18n functions; `wordForCode`
  (input/bindings.ts) reuses `wordsFor`; `SIDES` declared once (map). Cosmetics: `./archiveMessages` package path,
  unused `languages`/`stageLanguages`, `sectionLoaders` comment.

Cyberdeck lane (offset 3):
- **W8** Tag completion and problem names from core: `editing/tagText.ts` and `i18n/problemSentences.ts` take the
  directive list from the message files; completion misses `ask code`, `list`, `shuffle`, `take`, `decision multi
  lasting`. Build it from core's `CONTROL_DIRECTIVE_NAMES` and `STAGE_KEYWORDS`, with a test that every core
  directive has a message.
- **W9** `problemSentences.ts` branches (blank/written, twice/elsewhere, whole/decimal, known/other) get tests, and
  read W3's structured subject (a name holding `: ` is cut wrong today). After W3.
- **W10** `editing/TagTextEditor.vue` measures and scrolls the DOM itself: move it behind the `TextField` port and the
  presenter.

Datajack lane (offset 4):
- **W11** Codes, not sentences: the profiles screen, PIN dialog and the PIN outcome in the library store keep
  finished sentences (`LibraryStatus` 'said' puts words in the model), so they stay in the old language after a
  switch. Store codes, say them in i18n; `useProfilesScreen`'s remove question and folder-change report go to
  `i18n/profileSentences.ts`; `librarySentences.ts` stops reading a grammar flag out of a translated message.
- **W12** Save folder: the presenter compares raw strings, the main process resolves paths first; one check (the
  main process's), the presenter reports a refusal code, not an `Error` with translated text. `ProfilesView` reads
  the picked file through an injected adapter like the library's `pageFiles.picked`.
- **W13** `LibraryGamePanel.vue`'s template calls `chaptersLine`, `questionText`, `eraseChoices`, `startLabel`,
  `progressFileName`: the presenter gives them ready.
- **W14** Split `useProfilesScreen` (about 300 lines, seven flows, writable refs out): export and import in their own
  composables, read-only state out. After W11 and W12.

Then audit again (same four scopes, fresh reviewers); it passes when only cosmetic findings remain. For the final
user list: the desktop close dialog speaks the system's language while the folder pickers speak the page's.

### Final architecture audit #2 (2026-12-18, at a938e16): tasks X1–X5

Fresh reviewers, same four scopes; reports in `~/Desktop/vscode-workspace/cyberdeck-review/audit2/` on the 7900 XTX
PC. W1–W14 hold and added nothing new. Stage passes (0 structural, 3 cosmetic). Structural left:

- **X1** (datajack) `useLibraryGames` (about 316 lines, seven flows writing the same `status`, `problem`,
  `confirming`): split into `useLibraryStatus`, `useLibraryQuestions`, `useLibraryFiles` as W14 did for profiles;
  with C8/C9 (the open panel's question from one source).
- **X2** (root scripts) `sampleBuild.ts` and `webBuild.ts` import stage's `src/` by relative path: public entries
  (`./offline`, a look entry), an import ban in `eslint/layers.mjs` for root `.ts` and `scripts/` (the message
  compiler by path allowed); with the `sampleBuild.ts`, `repositoryRoot` and `sampleArchives.ts` cosmetics.
- **X3** (scripts/samples) `seconds`, `envelope`, `write_sound` copied in seven Python generators (Blackjack's
  drifted): one `sample_sounds.py`, single-letter names renamed, regenerated assets byte-identical.
- **X4** (cyberdeck) storyboard views assemble card words in templates (`StoryboardCard.vue` and single calls in
  `StoryboardGrid`, `StoryboardToolbar`, `StoryboardInspector`, `PageProblems`): a pure `cardFace` in `cardText.ts`
  handed ready by the presenter.
- **X5** (cyberdeck) `projectModel.ts`, `useProjectsScreen.ts` and the storyboard `hint` store finished sentences
  (stale after a language switch): store outcomes, word them in a computed, as W11 did in datajack.

Cosmetic findings stay open (a sweep may take them before the release). Then audit #3 on the touched scopes.

### Final architecture audit #3 (2026-12-18, at 8e307bd) and the cleanup sweep: tasks Y1–Y4

Reports in `~/Desktop/vscode-workspace/cyberdeck-review/audit3/`. X1–X5 hold. Cyberdeck and datajack pass (0
structural); the build files have one structural finding, the splash fallback sentence in English only
(`webBuild.ts:72`); with it fixed the gate passes (stage and core passed at audit #2). Before the release, one sweep
of the open cosmetic findings, one task per area, behaviour unchanged unless named:

- **Y1** (datajack, desktop) audit #3 D1–D3 (D2 is a bug: `useLibraryFiles.loadProgress` lets a store failure
  escape with a silent status line: catch it and say it) and audit #2 `datajack-desktop.md` C1–C7.
- **Y2** (cyberdeck) audit #3 1–4 (one `ProblemLine`, one `describeProblem` adapter, `boxName` tested out of the
  template, inspector and tree contents from the presenter) and audit #2 `cyberdeck.md` cosmetics.
- **Y3** (build files, scripts) the splash fallback in both languages from the message files, one line each, stacked
  (the page cannot pick a language before its script runs; inline scripts are blocked); audit #3 `scripts.md`
  C1–C6 (C7, the long Knee-Deep generator, stays); Sakura's iris gradient ids fixed (no `hash()`), its zip rebuilt;
  Knee-Deep's zip vs generator (`dwarf-hurt.svg`, `dwarf-ko.svg`, `policy.svg`): find which is right, align.
- **Y4** (stage, core, messages) audit #2 `stage.md` and `core.md` cosmetics.

Then the release steps (CLAUDE.md "Finishing a version").

### Release 3.13.0 reviews (2026-12-18, at a396d1b): fixes Z1–Z3

`/code-review high` over v3.12.0...a396d1b (partial read of 366 commits, risk areas first) and a usability review;
findings in `~/Desktop/vscode-workspace/cyberdeck-review/release/{code-review,usability}.md` on the 7900 XTX PC.
Pooled, fixed by package:

- **Z1** (core, stage, root build): a loaded save leading into a loop shows a plain end (`useSaves.ts:245` clears
  the stop after `act`); CRC-32 loop without a call per byte (`zip.ts:321`); `importEdits.ts:81` comment; splash line
  from the compiled messages, not the raw JSON (`webBuild.ts:54`); focus visible on edge-to-edge tiles
  (`GridMenu.vue`) and on the asked field's OK (`AskForm.vue`); a code asked keeps the page's text in view (a riddle
  must stay readable while typing; the log line says what was asked); the archive errors say what to do in plain
  words (en, fr); Minesweeper's intro names the long press.
- **Z2** (cyberdeck): Rename puts the focus in its field and Escape cancels; the block-limit field shows its unit and
  its value after emptying; a wrong file named as Datajack does; tag completion announced to screen readers
  (listbox and active option).
- **Z3** (datajack, desktop): the desktop store tells a failed read from a missing file, and a progress file is not
  merged over a profile whose progress could not be read (else the profile's progress is lost); French PIN
  sentences without « de » before a name; a stale "name taken" refusal cleared on edit; the samples shelf in French
  shows French descriptions where the samples have them.

For the final user list: Grizelda's cot swaps only today's bargain and is offered while it is unsold (the
maintainer plays Knee-Deep before deciding); grid cells without row/position labels (older, after this version).

### First-person dungeon crawling (asked 2026-12-17, after everything else, the final audit included)

An idea for after this version, not scheduled yet: the engine is close to carrying a step-by-step first-person
crawler in the vein of DOS-era and SNES-era ones (Waxworks, Arcana), written as an original game. What such a
game needs is mostly what the engine already has:

- **Movement** by buttons: forward, back, turn left, turn right. Each step or turn shows a still view of what is
  ahead; the animation is limited to a short slide or turn between views.
- **Towns** as a row of buildings the player turns past, choosing one to visit: a choice with a turning view.
- **Enemies** as a picture in a frame with a looped idle animation, a few effects for attacks, a shake or flash on
  a character's portrait when it takes damage.
- **Fights** turn by turn, character by character, the order decided by a speed stat: another kind of turn-based
  scene, built from values the story already keeps.
- **The map** is the grid component: squares visited, empty, walls, the party's position and facing. Centred on the
  party and cropped to the grid's size, so a dungeon larger than any grid still fits.

The hard part, to design first with the maintainer before any code:

- How a dungeon is written in the story syntax: a layout of squares (corridors, and rooms wider than one square,
  such as 3 × 3), walls and doors between squares, what each square holds (an event, a fight, a chapter to enter).
- Which picture is shown for a square seen from each of the four facings, and how the view shows the squares
  around and ahead (a room's sides, a corridor's next squares), since sight is not limited to the party's own
  square. Whether views are drawn by the author per square and facing, composed from wall pieces by distance and
  side, or both; how much of that the author has to supply for a playable dungeon.
- How a step plays: what the player sees, hears and keeps; how the log and saves record position and facing.

A riddle typed as a code fits such a game (decided 2026-12-18): the talking door of Knee-Deep was tried as
`[ask code: Door's riddle = me | you | a dwarf | dwarf | myself]` and kept as a choice there; a door, a guardian or
a sealed chest asking for a word belongs in the crawler instead.

Two smaller features, useful on their own, could come first:

- **Buttons that stay** (an author option): while moving, the movement buttons stay on screen between one view and
  the next, so the player can keep pressing forward without them vanishing in between. Dialogue or a fight replaces
  them as soon as it starts, as choices behave today (Knee-Deep).
- **Remember the selected button** (a player setting, off by default): when buttons appear again, the one at the
  same position as last time is selected, as some RPGs do, so pressing Enter repeats the last action (the third
  button stays selected).

Each gets its own task (presenter and test, then the view), a README and guide entry, a sample that shows it, and a
CHANGELOG line with the Datajack version it needs, if the game format changes.

#### Crawler decisions (2026-12-19)

The design proposal is `crawlerDesign.md` (part 5 the phased plan, then the questions with their defaults). The
maintainer's answers:

- **A game, like Knee-Deep:** a dungeon is played in `[game mode]`, so there is no going back. Walking back is a
  step, an action like any other (down arrow), never an undo.
- **The look of the SNES-era card crawlers,** in original form only (no names, pictures, card designs, music or
  levels taken from any existing game): step movement with a short slide and a quarter turn between still views; a
  screen with a framed first-person view above a message box; party and foes drawn as cards; turn-based fights in
  which each member picks an action and the order follows speed. The party row of cards along the bottom is an idea
  to try, not settled: build it as an option and show it to the maintainer.
- **The dungeon map** on the Map button (full screen during a walk), as the design proposes.
- Every other question takes the design's default (a drawn map of characters with `[at X: …]` sentences,
  `[walk: Dungeon from S facing north]`, composed views with the sketch set as fallback, sight 3, `, buttons stay`,
  towns as streets, fight pieces only and no fight engine, the Candlewick Undercroft sample, shipped in 3.13), except
  question 5's going back, which game mode replaces, and question 9, built as one place for every choice.

- **Random encounters** (asked 2026-12-19): task 8's `[every step: …]` takes the same phrases as `[at]` plus draws,
  e.g. `[every step: set Danger = random 1 20, play Wandering foe, only if Danger is 1]`; a step is a move (forward
  or back), never a turn or a bump; draws are kept by saves as everywhere. The sample uses it.

- **Pictures layered on a character** (asked 2026-12-19), task 11's "frame picture" widened: a frame (stretched by
  its edges, corners whole, like `text-box.png`) or an overlay (any transparent picture, animated or not, scaled to
  the character's box, in front of the sprite or behind it: glitter, glow, haze, shield, a target marker), turned on
  and off by a sentence (wording settled with task 11, e.g. `[overlay: Sparkles on Wisp]`). No particle engine.
  Later, after the game is done: several overlays stacked on one character, and one played once then gone, so an
  attack or a spell effect is an overlay too.

- **The guide gives ideas, not a tutorial** (decided 2026-12-19): task 13's crawler page shows what a dungeon,
  a walk, a lock or a fight can be, each idea short and on its own, like the rest of the guide; no step-by-step
  course building up a game. The Candlewick Undercroft sample is the worked example authors can open and copy.

- **The sample's tone** (decided 2026-12-19): a plain SNES-era RPG, earnest and adventurous. Not Knee-Deep's goofy
  tabletop humour, not grimdark: clear stakes, a few warm character moments, monsters that are threats rather than
  jokes, short lines that move the game on.

- **Rooms wider than a corridor** (asked 2026-12-20): after tasks 8 and 11, draw the side walls of the outer lanes
  too (pieces `far left 1–4`, right mirrored, sketch fallback, slot in `wallView.ts`), so a 3 × 3 room shows its
  side walls rather than the backdrop. The Candlewick Undercroft has a room to show it.

- **RPG menus** (asked 2026-12-20, after looking at SNES card crawlers): three additions, built after task 11 and
  before the sample is final.
  - **Foes row:** `[foes: Rat, Rat, Bat]` / `[foes: none]`, cards with names like the party row, along the top of the
    framed view or stage; the same character twice is lettered (Rat A, Rat B); gauges `on Rat A`, aimed effects,
    frames and overlays work on them; screen readers hear the foes present; a foe taken away leaves the row.
  - **Targets and cancel:** `[choice: Target on foes]` (and `on party`): the options are the cards themselves,
    arrows move a highlight across them, Enter or a tap picks; options still filtered by `[if]`. An option marked
    `[cancel]` (`> Back = Back [cancel]`) is pressed by Escape, right-click or a two-finger tap and shown as a small
    Back button; it is a choice, so it works in game mode. Action then target is a loop the cancel goes back round.
  - **Camp menu during a walk:** `[walk: Undercroft from S facing north, menu Camp]`: a Menu button beside the pad
    (and a key) plays the scene Camp, then the walk resumes where it was; the author's Camp offers Party, Items,
    Spells as choices (items from a list through `[if]` options or a grid). The Journal already shows counters and
    bags at any time, read-only.
  The sample's fights then use all three.
- **Arcana's simplicity, not Waxworks'** (decided 2026-12-20): no Search button or acting on the square ahead;
  squares play on arrival, doors on a bump, everything else through menus.

- **After the RPG menus** (decided 2026-12-20, from the reference game's layout):
  - **Party beside the view, never under it** (changed 2026-12-20: under the view felt too tight): during walks and
    streets the party shows as two columns of cards left and right of the framed view (up to two per side, empty
    places as card backs), or not at all, as the author picks (`[party: …, beside the view]` / `[party: …, hidden
    while walking]` or clearer wording); the row under the view goes. Checking the party (a Party button and key
    beside Map during a walk, and from the camp menu) hides the view and shows the cards full screen, larger, with
    every gauge, until closed. Ordinary scenes keep the bottom-edge row and `at the top`.
  - **Observe, optional:** a mark can play only when observed (`[at C: play Old carving when observed]`), and an
    `[observe]` sentence (offered by the author's Camp menu) plays the observed scene or line of the party's square,
    else the author's fallback line. Squares that play on arrival stay the simple way.
  - **Place name and compass:** a panel under the view showing the dungeon's name (or a name per floor/area) and a
    compass for the facing, replaced by menus and messages as the panel does.

- **Crawler polish, after the RPG menus** (found 2026-12-20 in the Candlewick screenshots and its agent's report):
  - a fight during a walk plays inside the framed view: foes drawn in the view, the moves in the panel under it
    (as the reference game does), not over the stage and the menu;
  - outside the framed view, a plain surround (the frame's own border and a dark field) by default, so the stage's
    background does not repeat the view around it;
  - HUD gauges and the corner map never under the frame (the candle gauge and the map are half hidden);
  - a frame on a foe hugs its picture, not the whole character box;
  - translations: lines in a dungeon block (`[at X: "…"]`, `[every step: "…"]`), decision values shown in prose
    (`{Foe}`), names of what the Journal shows (`[shown]` in definitions) and the game's own name and description
    (the library card) translated like other story text;
  - a picture name joined from a value (`[rat: attack-{Foe}]`-like) so poses need no branch per foe, if it fits the
    existing value-picture rule;
  - buttons stay across a move choice followed by a target choice;
  - seen squares use the sight after the step's every-step changes; the page-cut width table knows `\u00a0`.
  - **A place heading for any scene** (asked 2026-12-20): `[place: School rooftop]` / `[place: none]` shows the same
    heading at the top of the ordinary text box, kept by saves, translated as story text; a dungeon's `named` feeds
    it during a walk; the compass stays walk-only and a little larger. Sakura Week names its scenes' places.
  The Candlewick then switches to the RPG menus (its agent listed where).

- **French samples** (decided 2026-12-20): Sakura Week gets a French translation (`sakura-week.fr.txt`), and
  Sakura Week and the Candlewick get French shelf descriptions; Knee-Deep, the minigames and the Cellar stay English
  (Knee-Deep's jokes would not survive).

- **Sound of the crawler** (decided 2026-12-20): no engine-made step, bump or door sounds by default (only the
  author's `[step sound]` and the like); the Candlewick gets original music in the cheerful SNES RPG spirit (lane,
  undercroft, deep, battle, boss, victory, inn, fallen), generated by code with real melodies; browser checks run
  muted. The Candlewick has no footstep sound (decided 2026-12-20): its walks stay silent between the music.

Order: the design's tasks 1 (buttons that stay), then 3 → 13 one after the other, each committed and checked before
the next (task 2 done as "Remember the option I picked").

### Progress shared across a story's languages (asked 2026-12-19, after 3.13.1)

Played in Sakura Week: switching the story's language makes its map blank, as if it were another game. A
translation's nodes have ids of their own (`chapter-chapter-1-monday-02b9f7d8` in English,
`chapter-chapter-1-monday-fr-02b9f7d8` in French; random UUIDs for a translation imported in the editor), while
the map's points, the options taken, `readPageIds` and a save's `nodeId` all key on node ids. So the map and "skip
read text only" show nothing of the other language, and a save falls back to its chapter's start. Endings and
memories use project-level ids and should carry over (to confirm in a browser).

The fix: a translation's import reuses the first language's node ids by matching structure (chapters, scenes,
choices, options, pages), with a fallback for a translation that does not line up, and a migration remapping the
progress and saves already kept. Medium to large: tests for matching, fallback and migration, and a browser check
playing Sakura Week in one language, then its map, read text and a save in the other.

### Saves that survive renamed values (asked 2026-12-20, after 3.13.1)

Played in Knee-Deep: a 3.12 save loaded in 3.13 reset every counter and decision 3.13 renamed (`MaxHP` → `Max HP`,
`To hit`, `Armour class`, `Next level XP`…), while values that kept their names (`HP`, `Seen`) came back, which
showed as HP above its maximum and an oddity drawn twenty times in a row (both repaired in the sample for 3.13.1).
Any author's rename does the same. Cause: `stateFromSave`
(`packages/core/src/saves/saveData.ts`) matches saved values to the story by name; `previous-names.json` keeps
internal ids stable but the save loader never reads it.

The fix: the build (and the editor, when an author renames a value) keeps each entry's former names in the project,
and `stateFromSave` also matches a saved value by them. A story-format change: its version, the importer, the
editor's rename, tests for a save made before a rename, and a browser check loading an old Knee-Deep save.

### A games folder the desktop player installs from (asked 2026-12-20, for the Steam and itch.io release)

Datajack is meant to ship on Steam and itch.io as a free player, with stories sold as Steam DLC or itch.io
downloads and shared as Workshop items. Each of these leaves game archives on disk, and the player should not have
to pick every file through Load. Today `GameLibrary.install` copies an archive into the current profile's library
only when the player loads it.

The feature, desktop only:
- **Games folders:** one the player owns (`Games` in the data folder, opened by an "Open games folder" button),
  plus the folders a store fills: the Steam DLC folder inside the install, the subscribed Workshop items
  (`steamapps/workshop/content/<appid>/`). The folders a store fills are found by the Electron main process
  and passed through the bridge.
- **Scanned when a profile opens**, at every launch and every profile switch, not only when a profile is created,
  so a profile that already exists also gets new games. A "Look for new games" button runs the same scan.
- **Each profile remembers what it took**, by file and its content hash: a game the player removed from a profile
  is not installed again at the next scan; a changed file (a story update, a Workshop update) installs again,
  which `installArchive` already handles by adding missing chapters.
- **Removed games come back only when asked:** the button's scan skips them too, but lists them ("Knee-Deep is in
  the folder but you removed it") with an "Install again" action per game. Removing a game that came from the
  player's own `Games` folder also offers to delete its file there; a file a store placed (DLC, Workshop) is left
  to the store.
- **Reported in the status line:** "2 new games installed", and archives that failed to read, by file name.
- **The PIN applies:** a locked profile installs nothing from the folder until it is unlocked.

Layers: scanning and hashing belong to the desktop platform layer behind a port the library presenter receives;
choosing what to install (new, changed, previously removed) is a pure function, tested on its own. The Steam build
shows no link to buy stories elsewhere; the itch.io and browser builds may. Medium: tests for the choice
function and the presenter, and a desktop check with a folder holding a new, a changed and a removed game.

### Checks run in parallel groups (asked 2026-12-20, after 3.13.1)

The full web checks grew to about 45 minutes with the crawler's (the Candlewick check plays the whole game twice).
`checks/run.mjs` gains groups: one tracked command starts 3 or 4 groups at once, each on its own
`CHECKS_PORT_OFFSET`, balanced by each check's duration in the last run (saved by the runner), the desktop checks
as a group of their own, then prints one summary of failures with their log lines. Target: the whole run back under
15 minutes. A stopped run stops its dev servers too, so no port stays held.

### Crawler fights: several foes, and safe steps after a fight (asked 2026-12-20, after 3.13.1)

- **Fights against more than one foe.** The engine already shows several foes (`[foes: Rat, Rat, Moth]`, lettered
  Rat A and Rat B), aims gauges, frames and overlays at each one, and lets the player target one through
  `[choice: Target on foes]`. The Candlewick still fights one foe at a time: there is a single `Foe HP` and
  `Foe speed`, and the foe is chosen in 5 places (`Foe stats`, the foe's turn, victory, and the scenes that
  clear the foes). The work:
  - the Candlewick's wandering encounters roll 1 to 3 foes;
  - each foe gets its own counters for HP and speed;
  - each living foe takes its turn in the speed order;
  - a foe at 0 HP is removed and drops out of the targets;
  - the fight is won when no foe is left.
  Decided 2026-12-20: the engine helps (counters kept per foe card, filled from a stats table per kind of foe).
  Syntax decided 2026-12-20 (card names from a value, not an each-foe loop, so party and foe turns stay mixed by
  speed): `[stats: Rat has HP 12, Speed 4]` gives each `[foes: …]` card its own counters (`HP of Rat A`), usable as
  ordinary counters; `[foes: add {Kind}]` adds one card; `[choice: Aim on foes]` puts the card picked into `Aim`;
  every command aimed at a card takes a value (`[add: HP of {Aim} -{Damage}]`, `[flash: red on {Aim}]`,
  `[foes: remove {Aim}]`); `[if: no foes are left]` ends the fight. Split in two tasks: the engine (importer,
  runtime, export, editor, saves, guide, Vocabulary), then the Candlewick rewrite in both languages.
  Before it was decided, the question was whether the engine should help. Without help, the author writes
  every counter and branch by hand for each place in the row. One option is counters kept per foe card, such as
  `HP of Rat A`, set from a table of stats for each kind of foe. A picture name built from a value (done in
  3.13, `[enter: attack-{Foe}-left]`) already saves part of the branching.
- **Three safe steps after every fight.** Today a wandering foe can attack on the very next step after a fight.
  After any fight, wandering or placed on the map, the next 3 steps roll no encounter. As with `[every step]`, a
  step is a move forward or back, never a turn or a bump into a wall. One way is in the story alone: a `Safe
  steps` counter set to 3 at the end of a fight, lowered on each step, and the draw played only while it is 0. If
  `only if` cannot hold both conditions, add an engine option, `[every step: …, not within 3 steps of a fight]`,
  decided in the task. Saves keep the count. The Candlewick's check walks right after a fight and verifies that
  no encounter comes within those 3 steps.

### The Candlewick closer to Knee-Deep: gradients, floors, foes (asked 2026-12-20, after 3.13.1)

Knee-Deep has 6 floors, 20 kinds of foe and 7 endings. The Candlewick has 2 floors of about 30 open squares
each, 3 kinds of foe and 1 ending. The gap is mostly content, so these three tasks change the sample and its
asset scripts. They need no engine work unless a task finds a need and asks the maintainer first. They run after
the crawler fights section above, since new foes should be built for fights with several foes.

- **Gradient art.** Knee-Deep gives almost every shape a gradient, a dark outline and a shine: its `Defs` class
  in `scripts/samples/knee_deep_assets.py` names each gradient once. The Candlewick is almost all flat fills.
  - Move `Defs` into a helper that every sample's asset script shares.
  - Redraw the Candlewick in that style: brick and vault walls (each block lit near the candle and darker farther
    off), doors (planks and their iron bands), floor and ceiling, foes, party cards, the lane and its shopfronts,
    and the lamp glows.
  - Gradient ids must be unique within each piece, since the corridor pictures combine several pieces into one SVG.
  - The light comes from the centre, so the right-hand pieces stay mirrors of the left.
  - Medium, Python only. The guide's screenshots are retaken at release.
- **More floors: about 4 in total** (decided 2026-12-20: not Knee-Deep's 6; 4 or so leave room for varied
  encounters, settings and curious events). Each floor needs:
  - a dungeon with its marks and their scenes;
  - its own colours for the wall pieces;
  - its music, in the same cheerful SNES spirit;
  - its stairs in the lane's loop;
  - French text beside the English.
  The Candlewick's check walks each new floor. Small to medium per floor.
- **More kinds of foe**, about 6 to 10, spread over the floors, each with its own threat and one big move.
  - Each foe needs art for its idle and attack poses, its stats, its French name (`[character: … as …]`) and its
    branch where the story chooses by foe.
  - Picture names built from a value keep the poses free of branches.
  - Medium together.

### Spare candles lit at camp (asked 2026-12-20, after 3.13.1)

The candle (`Candle`, 4.00, `-0.06` a step, `-0.5` a flare) barely lasts one whole floor and the way down to the
next, and only Hesper's chandlery in the lane gives a fresh one. With about 4 floors the party needs light it can
carry. In the sample: a `Spare candles` counter (a few from Hesper at each visit, perhaps more bought, and some
found on the floors), shown beside the candle gauge, and a camp option "Light a spare candle ({Spare candles}
left)" that sets `Candle` back to 4.00, offered only while spares are left. Tune the step cost and the number of
spares with the new floors so light stays a worry without stranding the party. Small; the check lights one at camp.

### The rat's card portrait and its tail (reported 2026-12-20, after 3.13.1)

Seen in a fight with the wax rat in the Candlewick (`[frame: border on rat]`):

- **The tail swings past the frame.** The engine measures the box a picture's drawing fills once, from a still
  copy (`stage/src/player/spriteFeet.ts`), and the frame hugs that box (`characterLayersShown.ts`). The still copy
  shows the tail at rest. The idle loop (`rat()` in `scripts/samples/candlewick_people.py`) then turns it 14°
  outward around (560, 640), so its tip reaches about x 700 against about 630 at rest, past the frame's right
  edge. The fix is in the sample: swing the tail back over the body (`0;-14;0`), or otherwise keep every
  animation frame inside the still copy's drawn box. The same holds for the moth's and the Moth Mother's loops
  (wings, the swaying flight). The guide's line on frames should tell authors that an idle loop must stay inside
  its picture at rest.
- **The card portrait does not show the rat.** On the foe's card (`CardPortrait.vue`), the picture is fitted
  (`contain`) into the whole portrait box, and the frame (`CARD_FRAME_WIDTH` 20 px, in `partyCards.ts`) lies over
  that box's edges with no inset. On the stage the picture is drawn inside the frame (`insetInFrame`). So a wide
  foe picture loses its nose, tail and ears under the frame, and only part of the body shows. The fix is in the
  engine: inside a frame on a card, draw the picture inset by the frame's width, or let the frame hug the drawn box
  as on the stage. Check the party's framed cards (`chosen`) still look right, and add a stage test that measures
  the card picture's box against the frame. Small. The Candlewick's check takes a screenshot of a foe card, which
  the maintainer looks at.

### No sign that a foe is burning (reported 2026-12-20, after 3.13.1)

Seen in a Candlewick fight after Corin throws oil: the foe burns for two rounds (`[set: Burning = 2]`, the scene
`Burn` takes 2 HP at each round's end), but only the text says so. Neither the foe's picture on the view nor its
card shows a flame or a mark, so between those lines the player cannot tell which foe burns or for how many rounds
more. Poison on the party has the same gap (`Wren poison` etc. show nowhere on the cards).

- Decided 2026-12-20: the sample uses the overlay the engine already has, no new feature. A flame picture
  (animated, drawn by `candlewick_people.py`) goes on with `[overlay: Flames on {Foe}]` when the oil hits and comes
  off with `[overlay: none on …]` when `Burning` reaches 0; poison on a party member gets its own overlay (a green
  haze) the same way. With several foes, each burning foe carries its own overlay.
- The Candlewick then shows the burn on the foe and poison on the party, and its check takes a screenshot of a
  burning foe for the maintainer to look at. Small to medium.

### Foes attack in silence (reported 2026-12-20, after 3.13.1)

In the Candlewick the party's moves play a sound (`strike`, `flare`, `guard`, `chime`, made in
`scripts/samples/candlewick_assets.py`'s `sounds()`), but the scene `Foe acts` plays none: the rat's bite, the
moth's sting and poison, the Moth Mother's wing and her dust storm pass without a sound, and so does a party
member taking a hit. No decision made the foes silent. The fix is in the sample: new sounds in `sounds()` (a bite
or claw, a wing beat, the dust storm, a hit taken), each played by `[sound: …]` in `Foe acts`, `Hurt target`,
`Poison target` and `Dust storm`, in both languages' texts; rebuild the assets zip. Small.

### A picked card copied into another decision (found 2026-12-20 by the Candlewick rewrite)

The Candlewick's rewrite could not keep the card picked by `[choice: Aim on foes]` in another decision (`[set:
Target = {Aim}]` does not take a card), so it carries the pick through a `Marked` stat on every foe and a `Keep
aim` scene. The engine should let a decision holding a card be set from another (`[set: First foe = {Aim}]`), and
the Candlewick then drops the workaround. Small to medium: importer, runtime, saves (card values by name already),
a core test.

### Candlewick doors a child or a non-native player can open (asked 2026-12-20)

The rewrite's seal door wants `tallow bayberry beeswax` typed from a ledger read once, and the comb door's tune is
only heard after Look around on one square: rare English words and a hidden clue, too hard for children and for
players reading a second language. Decided (free hand on the crawler):
- Seal door: three coloured seals (white, green, gold); the ledger names the colours with the waxes; the player
  presses the seals in order as choices, not typed words. The ledger can be read again.
- Comb door: the hum is tapped as five "dum" / "dee" buttons (French « dom » / « di »); the tune plays each time the
  party passes its square, not only when observed.
- The floor 1 riddle stays the sample's typed code (answer: candle / bougie); after two wrong tries Wren looks at
  the candle in his hand.
- After three wrong tries at any door, a party member offers to work it out: no dead end.
Both languages, parallel structure; the core test and the check follow. Runs after the rewrite's tests and check.

### Foes standing in the view during a walk (reported 2026-12-20, ships in 3.14.1: 3.14.0 is published)

The Candlewick's multi-foe rewrite (346ba226) dropped the foes' sprites (`[enter: rat center fade]`, poses on them):
since then a foe is only its card over the view, a regression the owner saw. A sample-only fix cannot show two cards
of one character (one sprite per character), so the engine draws them.

- **When:** while a walk or a street's framed view shows (scenes played from it included) and the foes' row holds
  cards. Ordinary scenes keep the cards alone.
- **What:** each card of the row also stands in the view as a sprite: its character's picture as the card shows it
  now (so `[moth: attack]` poses and idle loops follow), standing on the view's floor, centred in its share of the
  width, in row order (one card at the middle; n cards at (i + 1) / (n + 1) of the width), scaled down when several
  so none overlaps another or passes the frame. A card entering fades its sprite in, a card removed fades it out
  (none for reduced motion). The cards stay as they are, with their gauges.
- **Aimed tags reach the sprite too:** a shake, a flash, an overlay (flames, haze) and the target highlight of a
  choice on cards land on the card and on its sprite; a frame stays on the card.
- **No double:** a character the author brought in with `[enter]` draws no sprite for its cards (games made with
  3.13 that enter their foes look as before).
- **Saves' pictures** draw the sprites as the live stage does (`player/stagePictureLayout`).
- Pure layout (positions, scale, which cards draw) in a tested stage helper; views only bind it. A browser check
  plays a Candlewick fight of two cards of one kind and finds both sprites in the frame, one gone after its card is
  removed. README (foes' row and walk rows, Vocabulary if a word is new), guide, CHANGELOG 3.14.1. Needs Datajack 3.14.1.
- Also in 3.14.1: a gauge on `{Aim}`/`{First foe}` kept by game archives (b9338a2b); then the version steps of CLAUDE.md, `npm run release`, commit, stop.

### Held pushes and tags (decided 2026-12-10, the last step of this plan)

Decided 2026-12-19: the 3.13.0 built locally stays unpublished and may never be tagged on its own; the dungeon
crawler joins the same version, the CHANGELOG section stays "unreleased" and gets its date at the real release, with
the release steps (checks, reviews since v3.12.0, French reread, `npm run release`) run again then. The maintainer
plays Knee-Deep only once all development, the crawler included, is done.

The maintainer holds three repositories' pushes until everything above is done, then pushes them together. When
this plan is finished, give the maintainer the exact commands, one block per repository, and run none of them:

- **Cyberdeck:** `git push`, then the new version's tag (`git tag v<version>` and `git push origin v<version>`,
  which publishes the apps and guide, CLAUDE.md "Finishing a version").
- **FOV Atlas** (clone beside this one, last tag `v1.5.1`): `git push`, and a tag if its commits since `v1.5.1`
  make a version (the MIT License, the @stylistic layout, the radar fixes, its messages in JSON).
- **claude-setup** (clone beside this one, no tags): `git push`. Its held commits include the @stylistic rule
  (3f4d3a5), Sonnet for layout lint fixes (a91f3b0), the "On Claude Max" shorthand (6580133) and
  worktrees started from local HEAD (fd8fd01: `worktree.baseRef: head`, merged by `install.py`). On each
  other machine, after `git pull` there: run `python3 install.py`, then start Claude Code once in each
  repository and accept its trust prompt, since worktree agents ask for permission in an untrusted
  repository even when its parent folder is trusted.

List each repository's commits first (`git log --oneline @{u}..HEAD`) so the maintainer sees what goes out.

## Progress

One line per task, added in the task's own commit.

- Setup verified on the 7900 XTX PC (2026-12-09): `npm test`, `npm run typecheck` and the storyboard
  check pass at 3.12.0. Browser checks there run on a portable Ungoogled Chromium named by `CHROME`.
- Item 6, task 1 of 3 (2026-12-09): `eslint.config.mjs` and `npm run lint` (`--max-warnings 0`, so it
  fails until the items below are done); ESLint 10.14.0, eslint-plugin-vue 10.12.1,
  @vue/eslint-config-typescript 14.9.0, every tsconfig listed for the type-aware rules. Autofixes
  applied: attributes one per line in templates, redundant type assertions. Turned off: moving an
  element's content onto its own lines (it adds spaces where white space is kept). Tests and
  typecheck pass. Left: 3,231 problems, of which 42 size and complexity warnings (the closing audit's
  list) and these errors: max-len 1,938 (core 641, checks and scripts about 900, cyberdeck 202,
  stage 123, datajack 85), no-non-null-assertion 496, restrict-template-expressions 368,
  id-length 183, require-await 68, no-unused-vars 45, about 80 others. Two autofixes were undone:
  `=== true` after `window.matchMedia?.(…).matches` in `stage/src/app/howItRuns.ts` and
  `stage/src/settings/lessMotion.ts` must stay or be replaced by an explicit check, as the value is
  `undefined` where `matchMedia` is missing. Next: task 2, the type-aware errors and id-length; task
  3, max-len (rewrapping, with item 8's comment rewrites where a long line is a dense comment).
- Item 6, task 2a (2026-12-09): every ESLint error in `packages/core` but max-len fixed (594). Checked
  helpers, exported from core for the other packages: `required(value, what)` throws where a value is
  guaranteed (regex groups that always match, lookups already checked), `omit(object, ...keys)` and
  `withoutEntry(record, key)` copy without keys (no unused `_` bindings, no dynamic `delete`).
  `exploreStory` takes the clock (`now`); Cyberdeck's `App.vue` passes `Date.now`. `nameColor` must
  now be a string. Narrow disables, each with its reason: 41 `id-length` on the stage position's `x`
  (setting `id-length` to `properties: 'never'` would let them go), `defaultEnvironment`'s clock,
  one TypeScript loop narrowing in `readDocx.ts`, one `any` and one async generator in tests. Tests
  (691: core 431) and typecheck pass. Core max-len is 660 now (calls added length). Next: 2b,
  cyberdeck (about 330 errors); 2c, stage, datajack, checks and scripts (about 330); then task 3.
- Item 6, task 2b (2026-12-09): every ESLint error in `packages/cyberdeck` but max-len fixed (265,
  fewer than the 330 expected). Core's `required`, `omit`, `withoutEntry` and `firstLanguageOf` used
  in place of assertions and unused bindings. New: `renderedElements()` in `src/projects`, the
  elements a list renders by key for function refs, used by the storyboard, the story level and the
  Index, so scrolling and focus go through refs, never `getElementById` or `querySelector` (the
  graph's panel focuses its first button by a template ref). The editor context's `preview`,
  `previewFrom` and `startEmptyDocument` return their promises; callers mark them `void`. The
  Index's messages that agree with a name's kind in French are typed in `KindAgreedMessages`, so
  English ones take no unused kind; `removedUnused` lost its kind, used by no language. Asset
  descriptions read an empty name where one is missing (no `undefined` in the text). Narrow
  disables, each with its reason: `execCommand` (the field's undo history), the reactive read in
  `ImportTab`, `'all'` beside a generic kind in `KindFilter` (2), the action that may start editing
  in `StoryboardTab`, `navigator.storage?.persist?.` in `indexedDbProjectStore`. Tests (691) and
  typecheck pass, and the storyboard, story-level-graph-blocks, scenes, panel-focus, depth and
  definitions checks. Cyberdeck max-len is 207 now. Next: 2c, stage, datajack, checks and scripts;
  then task 3.
- Item 6, task 2c (2026-12-09): every ESLint error but max-len fixed in `packages/stage`,
  `packages/datajack`, the checks, the scripts and the root build files (301, and the one
  `rollupOptions` deprecation in `packages/desktop`). Core's `required`, `withoutEntry` and
  `firstLanguageOf` used in place of assertions and unused bindings; no core value imports in
  `appLook.ts`, `splash.ts`, `offline.ts` or `samples.ts`, which the build config loads in plain Node.
  Moved: `renderedElements()` to stage (Cyberdeck imports it from there), now also used by the
  library for its asking buttons and sample reports; `GAUGE_INSET` and `GaugeStackSizes` to
  `gaugeLayout.ts`. New: `mediaQueryList(query)` in stage, the explicit check for a missing
  `matchMedia` (`howItRuns`, `lessMotion` and `PinDialog` keep `?.matches === true`). The landscape
  offer focuses its first button through refs. `pinAsk`'s commands are arrow functions (no unbound
  methods). Vite 8's `rolldownOptions` and `codeSplitting: false` replace the deprecated names (the
  file build still makes one script). `appVersion.d.ts` and `virtualSamples.d.ts` are listed in the
  apps' tsconfigs in place of triple-slash references. Stores that never throw return
  `Promise.resolve`; the Electron asset route keeps its rejection through `new Promise`. Narrow
  disables, each with its reason: the browser profile store's methods that throw (one block, async
  turns the throw into the rejection callers catch), `screen.orientation?.lock?.` in
  `LandscapeOffer`, the splash and the theme-colour meta (outside any template), the reactive read
  and the exhaustive switch in `PlayerView`. Tests (691) and typecheck pass; the Datajack desktop
  and file builds run; these checks pass: text, auto-choice,
  menu-buttons, saves, looks-auto-saves, journal-lasting-forget, animated-picture, turnover,
  stage-layers, app-look, map, shortcuts, touch, online, library-web, library-erase, samples-shelf,
  profile-pin, storyboard, storyboard-loops and panel-focus (desktop checks not run). Lint now: 1,997 problems, 42 size and complexity
  warnings, every error max-len (checks, scripts and root 874, core 657, cyberdeck 207, stage 124,
  datajack 87, desktop 5). Next: task 3, max-len.
- Item 6, task 3a (2026-12-09): every max-len error in `packages/core/src` fixed (393). Long
  signatures, calls, object literals, conditions and imports wrapped one item per line; dense
  template strings and lookups split into named locals (`describeNodes`, `exportText`, point keys in
  `progress.ts` and `findPath.ts`, `saveData`); long doc comments rewrapped. One disable reason
  shortened to fit (`readDocx.ts`). Tests (691) and typecheck pass. Two new size warnings from the
  wrapping: `checkDocuments.ts` and `checkReferences.ts` now pass 500 lines (44 warnings in all). Lint
  now: 1,561 errors, every one max-len (checks, scripts and root 874, core tests 264, cyberdeck 172,
  stage 107, datajack 43, datajack tests 44, cyberdeck tests 35, stage tests 17, desktop 5). Next: 3b,
  tests in every package.
- Item 6, task 3b (2026-12-09): every max-len error in the tests of every package fixed (360: core 264,
  datajack 44, cyberdeck 35, stage 17). Long calls, expectations, object literals, signatures and imports
  wrapped; story lines in fixtures one per line; long expected strings on their own line, kept whole.
  Dense templates and lookups split into named locals (`shown` in the storyboard and progress-map
  tests, `structureOf`, the loop choice in `storyRuntime`, the ZIP entry name in `profileFile`, the
  paper colour names in `appLook`). Two test titles shortened by a few words to fit (`gameLibrary`,
  `sampleShelf`). Tests (691) and typecheck pass. Lint now: 1,201 errors, every one max-len (checks,
  scripts and root 874, cyberdeck 172, stage 107, datajack 43, desktop 5), 44 warnings. Next: 3c, the
  other packages' src, root and scripts.
- Item 6, task 3c (2026-12-09): every max-len error outside `checks/` fixed (360: cyberdeck 172, stage 107,
  datajack 43, scripts 23, root build files 10, desktop 5). Long signatures, calls, literals, imports,
  conditions and template bindings wrapped; long doc comments rewrapped, PlayerView's dense ones as plain
  sentences; long disable reasons moved onto a second line of a block comment. Template text breaks only at
  spaces it already had (its condensed text compared with the previous version's). Named pieces:
  `completingArgument`, `completingWord` and `decisionNames` in `tagText`'s completions, `lowerWords` in
  `conditionWords`, `optionsLine` in `StoryTree`, `originOf` in `StoryLevel`, `showTitleCards` and
  `CSS_PLACEHOLDER` in `DefinitionsTab`, `ACCEPTED_FILES` in `CastTab`, `chooseValue` in `StatePanel`,
  `pointText` for the map's lines, the save file's `twoDigits` stamp; the import sample story is a list of
  lines joined (the same text). Tests (691) and typecheck pass; these checks pass: storyboard, text,
  menu-buttons, saves, library-web, profile-pin, panel-focus, map, editor-web, definitions, title-cards,
  state-edit, map-lines, tree, storyboard-grid, story-level-graph-blocks, turnover and going-back. Two new
  size warnings from the wrapping: `ProjectsView.vue` (507 lines) and `StoryboardGrid.vue` (504), 46 in all.
  Lint now: 841 errors, every one max-len in `checks/` (108 files). Next: 3d, `checks/` from
  `animated-picture` to `minigame-minesweeper` with `harness.mjs` and `make-test-assets.mjs` (427); 3e,
  `minigame-pairs` to `without-text` with `run.mjs` (414).
- Item 6, task 3d (2026-12-09): every max-len error in `checks/` from `animated-picture` to
  `minigame-minesweeper`, with `harness.mjs` and `make-test-assets.mjs`, fixed (427). `page.check` calls
  one argument per line; long evaluated sources written as multi-line template literals, one statement or
  one chained call per line (only whitespace and statement semicolons changed in what runs); long expected
  strings on their own line, kept whole. Named pieces: `typeHex` for the colour fields in `app-look`,
  `LONG_PAGE` in `interface-size` and `LONG_PARAGRAPH` in `journal-lasting-forget` (the story and the
  export check share it), `SIX_OPTIONS` in `many-options`, `optionTops` in `minigame-battle`, `menu` in
  `menu-buttons`, `desk` and the window corners in `make-test-assets` (its SVGs the same but for
  whitespace). These checks pass: every web check from `animated-picture` to `minigame-minesweeper` (46),
  except `author-css` (pages cut before the class grew) and `fonts` (the wider font's pages), which fail the
  same way on the previous commit. Desktop checks (`cyberdeck-desktop`, `library-desktop`,
  `library-per-profile-desktop`) not run: Electron draws a blank window on this machine. Lint now: 414
  errors, every one max-len in `checks/`, 46 warnings. Next: 3e, `minigame-pairs` to `without-text` with
  `run.mjs`.
- Item 6, task 3e (2026-12-09): every max-len error in `checks/` from `minigame-pairs` to `without-text`,
  with `run.mjs`, fixed (414), the same way as 3d. Lines of evaluated code that only a whole-line template
  kept within the rule's exemption are split too (`hasContinue`, `pinRecord`, `treeOrder` and the like);
  only expected prose strings stay longer than 140, and one SVG string the URL exemption let through
  (`sample-zip`) is split. Named pieces: `NEXT_KEYS_HOLD_N` in `player-settings`, `setBlockLimit` in
  `storyboard-grid` and `storyboard-endings`, `hasUnmatchedPartner` in `minigame-pairs`, `lateOpacities`
  in `stage-layers`, `counts` and `firstDifference` in `sample-page-cuts`, `cause` in `run.mjs`, `noise`
  and `testPattern` for the ffmpeg sources in `pictures-ready` and `video-desktop`; the Knee-Deep check's
  opening comment rewritten as plain sentences. These checks pass: every web check from `minigame-pairs`
  to `without-text` (53), except `sample-page-cuts`, whose built-in archives cut five samples' pages
  elsewhere than the import on this machine (font measurement), failing the same way on the previous
  commit. Desktop checks (`profile-export-desktop`, `profiles-desktop`, `video-desktop`) not run. Lint
  now: 0 errors, 46 warnings (the size guards), so item 6 is done; `npm run lint` still fails on those
  warnings until the closing audit splits the files. Next, in the plan's suggested order: items 1 to 5,
  7 and 8, item 1 (PlayerView playback extraction) first.
- Item 1, task 1a (2026-12-09): playback extracted from `PlayerView.vue` (2,638 lines, now 2,317) into
  `packages/stage/src/playback/`, this commit. `usePlayback` (the presenter: the snapshot and `act`, playing
  forward, title cards, skipping, going back and its locks, decisions and choices, the error shown, `isHudShown`)
  composes `useTyping` (typing, `[wait]`, a video holding the text), `useAutoMode`, `useChoiceTimer` and
  `useCoveredStage` (the stage under a fade out). Timers go through an injected `Scheduler` and `Clock`
  (`playback/timers.ts`), bound to the browser's in `src/platform/browserTimers.ts` by PlayerView; no
  `setTimeout`, `Date` or `performance.now` in the playback code. The player hears of each move through hooks
  (`onActed`: voice, cues, read aloud, progress, pictures ahead, autosave; `onChoosing` and `onDecision`: progress;
  `onWentBack`, `onReturnedToPage`, `onRefused`, which PlayerView words) and tells the presenter what it holds
  (video, voice, panel, hidden text, page read, ending reached) through getters. Tests: `stage/tests/playback.test.ts`
  (21, in an effect scope, with hand-driven timers in `tests/fakeTimers.ts`), 712 in all; typecheck passes; ESLint
  0 errors on the changed files (PlayerView keeps its two warnings, size and `perform`'s complexity). These checks
  pass: text, auto-choice, menu-buttons, shortcuts, touch, saves, going-back, no-going-back, game-mode,
  timed-choice-pause, title-cards, names-timed-accessibility, full-screen-text, screen-effects,
  counters-voice-video, stage-layers, turnover, animations, player-settings, without-text. Next: task 1b, the rest
  of item 1 in PlayerView: the input mapping (`perform`, `onKeydown`, the mouse, wheel and touch handlers, with
  their bounce intervals and `mountedAt`) and the menu's folding (`isMenuFolded`, `fromMenu`, `autoFromMenu`,
  `toggleMenu`, `foldButtonLabel`) into a tested input presenter, bringing `perform` under the complexity guard;
  the asked name and number (`typedNumberReading`, `typedNumberNote`, `answer`, `answerNumber`) and the end
  screen's new-game question into presenters; the notice timer through the scheduler. Saves, progress and cues
  (with the pictures-ahead and save-file timers) stay for item 2.
- Item 1, task 1b (2026-12-09): the rest of item 1 out of `PlayerView.vue` (2,317 lines, now 2,043), this
  commit. `input/usePlayerInput` (the input presenter) reads keys, mouse buttons, the wheel and touch gestures
  through the bindings, with the click and wheel bounce intervals and the moment it starts listening on the
  injected `Clock`; `perform` is split into what shows taking the input and the action carried out, under the
  complexity guard. The view turns DOM events into plain facts (the key's focus, the click after a gesture, a
  finger's menu event) and cancels a default when the presenter says it took the input. In
  `packages/stage/src/player/`: `useMenuFolding` (folding, `fromMenu`, `autoFromMenu`, `toggleMenu`, and the mode
  running that ☰'s label words), `useAskedName`, `useAskedNumber` (with the bounds' wording out of the template),
  `useNewGameQuestion` (focus handed through callbacks), `useNotice` on the injected `Scheduler`. Tests:
  `stage/tests/playerInput.test.ts` (23) and `stage/tests/playerScreens.test.ts` (18), 753 in all; typecheck
  passes; ESLint 0 errors on the changed files, PlayerView keeps one warning (size, 1,743 counted lines), the new
  files none. These checks pass: text, auto-choice, menu-buttons, shortcuts, touch, saves, going-back,
  no-going-back, game-mode, timed-choice-pause, title-cards, full-screen-text, player-settings, without-text,
  ask-number, names-timed-accessibility, end-new-game, grid-inputs-motion, map-keyboard, panel-focus,
  partial-game, counters-voice-video, interface-size, map-going-back. Item 1 is done. Next: item 2, PlayerView's
  saves and progress into `useSaves` and its cues into `useCues` behind an audio port (with the pictures-ahead
  and save-file timers).
- Item 2 (2026-12-09): saves, progress and cues out of `PlayerView.vue` (2,043 lines, now 1,626), this commit.
  In `packages/stage/src/player/`: `useProgress` (pages read and whether the page shown was, the map's
  choices and the option waiting, endings, memories, lasting values, illustrations, `time away`, the
  chained progress writes, the State panel's hand changes), `useSaves` (the chained autosave with its
  stage picture, opening the slots under the locks, picking a slot, resuming, the save file and its
  name, its address freed a minute after the Save panel closes on the injected `Scheduler`),
  `useCues` (sounds, the voice line and the line held under a video, the video and its end, reading
  aloud, the line heard again on coming back) behind the `AudioPort` (`audioPort.ts`), with shakes and
  flashes handed to the view as keyframes from `stageEffects.ts`, and `usePicturesAhead` (the pictures
  of the stops ahead on the injected `Scheduler` and `Clock`, looking less far when slow). Browser
  adapters bound by PlayerView: `src/platform/browserAudio.ts` (`new Audio`, `speechSynthesis`) and
  `browserSaveFiles.ts` (object URLs); the date comes in as `now`. Sounds, the voice, the pictures
  ahead and the save file are stopped or let go when the player's scope ends. Tests:
  `stage/tests/playerCues.test.ts` (17) and `playerSaves.test.ts` (11), with `tests/effectScopes.ts`
  shared by the presenter tests, 781 in all; typecheck passes; ESLint 0 errors on the changed files,
  PlayerView keeps one warning (size, 1,409 counted lines), the new files none. These checks pass:
  saves, looks-auto-saves, text, going-back, counters-voice-video, journal-lasting-forget,
  partial-game, end-new-game, map, turnover, stage-layers, animated-picture, player-settings, sounds,
  pictures-ready, progress-file, time-away, screen-effects, names-timed-accessibility, map-going-back,
  map-pages, preview-map, upper-body, illustrations, state-edit, auto-choice, title-cards, game-mode,
  no-going-back, shortcuts, menu-buttons; desktop checks (`video-desktop` among them) not run on this
  machine. Item 2 is done. Next: item 3, StoryboardTab into `useStoryboardEditing` and
  `useStoryboardSelection`.
- Item 3 (2026-12-09): StoryboardTab split into presenters (1,853 lines, now 996), this commit. In
  `packages/cyberdeck/src/projects/storyboard/`: `useStoryboardBoard` (the chapter or scene shown, the
  view, the level of the grid and its items, the focus, the selection and its anchor, the hint, the
  panel, the story's level, and the moves every command shares: reveal, follow, the slot after the
  focus), `useStoryboardEditing` (the edit, save and discard state machine: the question asked before
  changes are left and its answers, the Text view always open, a card gone with changes kept as new
  pages, the chapter picker, the views, going up to the story and the edits started from the graph),
  `useStoryboardMoves` (moving the selection by keys, cut and paste, removing, undoing, dragging and
  dropping, all waiting for the edit open to be settled) and `useStoryboardSelection` (the keys, the
  clicks, opening elements and levels, Escape, going to the board and the requests from other tabs),
  with `boardGeometry.ts` (the element above or below, from the rectangles laid out) and
  `storyboardInspector.ts` (staging, names in view, branch pages). The view binds a
  `StoryboardScreen` port (`storyboardScreen.ts`: focusing the board, the editor and the story's
  level, scrolling, rectangles, where the focus is) to its template refs; the clock comes in as
  `now`, the words as `messages`. Tests: `cyberdeck/tests/projects/storyboardEditing.test.ts` (12)
  and `storyboardSelection.test.ts` (16) over a project held in memory (`storyboardHarness.ts`), 809
  in all; typecheck passes; ESLint 0 errors on the changed files, StoryboardTab keeps one warning
  (size, 930 counted lines, most of it template and style), the new files none. These checks pass:
  storyboard, storyboard-choice-card, storyboard-editing, storyboard-endings, storyboard-grid,
  storyboard-loops, storyboard-scenes, panel-focus, story-level-graph-blocks, editor-web, scenes,
  depth, definitions, tree, tree-nested, state-edit, text-view, shortcuts, page-edit,
  chapter-conditions, preview-from, split-web; desktop checks not run on this machine. Item 3 is
  done. Next: item 4, LibraryView's `readSaveOrProgress`, `loadProgress` and install reporting into
  a tested module.
- Item 4 (2026-12-09): LibraryView into presenters (1,188 lines, now 863), this commit. In
  `packages/datajack/src/library/`: `libraryCards.ts` (pure: a save or progress read from a file's
  text, the save among files dropped, a game's language and a save's, a game's card),
  `useLibraryGames` (the games, autosaves and progress read, installing archives, loading saves and
  progress from files and merging the progress, the language picked, opening a game to play or on
  its map or gallery, the questions before removing, restarting and erasing, erasing behind the PIN,
  the progress as a file on an injected scheduler and `SaveFiles`), `useLibraryPanel` (the card
  unfolded and remembered by profile, the selection and the arrows, Escape, where the focus goes as
  questions are asked and games removed) and `useSampleShelf` (adding a sample, its report, asking
  the host for a new version). The presenters keep what they tell as codes (`libraryReports.ts`);
  the view words them through `describeLibraryStatus`, `describeLibraryProblem` and
  `describeSampleReport` in `i18n/libraryMessages.ts`, and binds a `LibraryScreen` port
  (`libraryScreen.ts`: focusing cards, Cancel, the asking button and the sample's report; the grid's
  columns) to its template refs. Stage now exports `createBrowserScheduler`, `createBrowserSaveFiles`
  and their types; `SampleNotLoaded` moved to `sampleShelf.ts`. One nuance: a notice shown is worded
  in the language chosen at the time it is read, so switching the language rewords it. Tests:
  `datajack/tests/library/libraryGames.test.ts` (21) and `libraryPanel.test.ts` (9) over a fake
  library and a save store held in memory (`libraryHarness.ts`), 3 more in
  `i18n/libraryMessages.test.ts`, 842 in all; typecheck passes; ESLint 0 errors on the changed
  files, LibraryView keeps one warning (size, 789 counted lines, most of it template and style), the
  new files none. These checks pass: library-web, library-erase, library-grid, library-header,
  library-per-profile, library-settings, samples-shelf, sample-zip, profile-pin, profiles-web,
  profile-export, saves, progress-file, online, game-settings, languages, french, app-look, map,
  map-keyboard, illustrations, partial-game, end-new-game, chapter-conditions, option-conditions,
  plain-prose, game-mode, no-going-back, preview-map, time-away, touch, interface-size; desktop
  checks (library-desktop, library-per-profile-desktop, profiles-desktop, profile-export-desktop)
  not run on this machine. Left for the closing audit: LibraryView's module-level
  `openGameByProfile` map (passed in as `openGames`), and `builtInSamples.ts`'s sample record over
  `window.localStorage` (item 7). Item 4 is done. Next: item 5, splitting `EditorContext` into the
  project model and the editor's navigation.
- Item 5 (2026-12-09): `EditorContext` split into the parts of the open project, this commit.
  ProjectEditor, the composition root of an open project, creates each part and provides it through
  `provide*()`; each tab and presenter injects through `use*()` (one `injectProvided` helper,
  `projects/provided.ts`) only the parts it uses. In `packages/cyberdeck/src/projects/`:
  `projectModel.ts` (the project, chapters, scenes, documents, language and every text as stored,
  `act` and the message or error it leaves, `tell`, `clearMessages`), `editorNavigation.ts` (the tab
  shown, the leave guard and `whenFree`, the chapter the storyboard shows and the requests sent to
  it, with the requests already answered kept per project, `openStoryboard`, `openIndex` and the
  Index's focus, the project's tab and board shortcuts as `followShortcut`), `editorPreview.ts`
  (playing from a chapter or a page, over an injected `now` and `play`), `documentStarter.ts`
  (beginning a chapter or scene under the first free title and opening it) and `importDraft.ts`
  (the text kept for the Import tab); `readGivenFiles` moved to `givenFiles.ts`. The storyboard
  presenters take `Pick`s of the model, the navigation and the preview. No behaviour changes. Tests:
  `cyberdeck/tests/projects/editorNavigation.test.ts` (8) and `projectModel.test.ts` (9, the model,
  the starter and the preview over a project held in memory), 859 in all; typecheck passes; ESLint
  0 errors on the changed files, the new files no warnings. Every web check passes (100 run) except
  the known machine failures author-css, fonts and sample-page-cuts; desktop checks
  (cyberdeck-desktop, library-desktop, library-per-profile-desktop, profile-export-desktop,
  profiles-desktop, video-desktop) not run on this machine. Item 5 is done. Next: item 7, passing
  `now()` and the desktop bridge in.
- Item 7, first part (2026-12-09): the desktop bridge, the clocks and the module state passed in,
  this commit. The bridge is read in one adapter per application, `findDesktopBridge()` in
  `cyberdeck/src/platform/desktopBridge.ts` and `datajack/src/platform/desktopBridge.ts` (each with
  the `window` declaration of its `DesktopBridge` port), called by its App.vue; PinDialog tells the
  desktop from `useAboutApp().howItRuns`. Stage's `platform/browserTimers.ts` adds `currentDate()`
  and exports it with `createBrowserClock` and the `Clock` and `ScheduledTask` types. The dates come
  from it: PlayerView's `now`, ProjectEditor's backups and preview, and through a provided
  `EditorClock` (`projects/editorClock.ts`) the storyboard's moves and the Export tab; Datajack's App
  passes `now` to the profile locks (now required), the profile store and `createProfileTransfer`
  (whose `exportFile` dates with it). Datajack's App provides `PageTime` (`src/pageTime.ts`: the
  system's time and the scheduler) to PinDialog, whose countdown is the `usePinWait` presenter
  (`profiles/pinWait.ts`) on the scheduler, and to LibraryView. Module state became per-instance
  state created at the root: the touch trackers' swallowed click is `createSwallowedClicks(clock)`,
  made by PlayerView and passed to GridMenu with the scheduler as `TouchSurroundings`; LibraryView
  takes `openGames` and the `sampleRecord` from Datajack's App (`installSample` takes the record);
  Cyberdeck's shortcuts, language choice and editor settings are created over a storage by App.vue
  and provided (`provideShortcuts`, `provideLanguageChoice`, `provideEditorSettings`), injected
  through `injectProvided`, moved to `cyberdeck/src/provided.ts` and told where its callers must
  run. MapView's page turns and the preview map's exploring use `createBrowserClock` and the
  scheduler. No behaviour changes. Tests: `stage/tests/touchTracker.test.ts` (5),
  `datajack/tests/profiles/pinWait.test.ts` (4), `cyberdeck/tests/settings/storedSettings.test.ts`
  (4), 872 in all; typecheck passes; ESLint 0 errors on the changed files, the new files no
  warnings. Every web check passes (100 run) except the known machine failures author-css, fonts
  and sample-page-cuts; desktop checks (cyberdeck-desktop, library-desktop,
  library-per-profile-desktop, profile-export-desktop, profiles-desktop, video-desktop) not run on
  this machine, each opening through the bridge now read by `findDesktopBridge`. Left for item 7b: the timers of stage's
  ChoiceMenu, StagePicture and StageView, `components/animatedPictures.ts` (module-level caches
  with release timers), `app/samples.ts` and `input/keyboardLayout.ts` (time-outs),
  `look/appLookState.ts` (the delayed write), Cyberdeck's ImportTab (the delayed preview),
  ProfilesView's `requestAnimationFrame`, `app/aboutApp.ts` (`window.localStorage` for the looks),
  `app/howItRuns.ts` (`window.location`, `navigator`) and `app/mediaQuery.ts` (`matchMedia`, an
  adapter in all but its folder), and core's `defaultEnvironment` in `format/storyFormat.ts` (its
  `crypto.randomUUID` and `new Date()` are the default of the environment parameter in core's edits
  and in OpenProject; making it required reaches about a hundred calls in tests and checks).
  Deliberately left, for the lint guard's allowlist: the `window.localStorage` getters and
  `crypto.randomUUID` in both App.vue files (composition roots), and `new Date(text)` reading a
  stored date (gameArchive, SaveLoadPanel, StoryLevel, ProjectsView, profileFile), which reads no
  clock. Next: item 7b, then item 8, the densest comments as plain sentences.
- Item 7, second part (2026-12-09): the timers, the module state and the browser reads left in leaf
  modules passed in, this commit. Stage's `platform/` holds the adapters, bound by each App.vue and
  main.ts: `browserPage.ts` (`createBrowserAppPage(hasDesktopBridge)`: how the page runs, from
  `window.location`, `navigator.standalone` and `matchMedia`; `localStorage` for the look; the root
  element; `browserMediaQueries`; the service workers, the reload, the page shown again and closed),
  given to `provideApp` as its `AppPage` with the root's scheduler; `browserKeyboard.ts`
  (`browserLayoutReader`, `navigator.keyboard`), which main.ts gives `readKeyboardLayout` with a
  scheduler for its time-out; `browserPictures.ts` (`browserPictureDecoder`: `fetch`, `ImageDecoder`,
  an `Image` held for a still); `browserTimers.ts` adds `nextBrowserFrame` (the `NextFrame` port).
  `app/mediaQuery.ts` keeps the `MediaQueries` port, provided by `provideApp` (`useMediaQueries`),
  `useMediaQuery` and `lessMotion.ts` taking it by parameter. `look/appLookState.ts` is
  `createAppLookState` (tested) over `AppLookSurroundings`, which `provideAppLook` provides.
  `components/animatedPictures.ts` is `createAnimatedPictures(scheduler, decoder)`, its caches and
  release timers per instance, created by each App.vue and provided with the scheduler as
  `PictureSurroundings` (`components/pictureSurroundings.ts`) to StagePicture, whose frames run on
  it, and to PlayerView's pictures ahead. ChoiceMenu and StageView take PlayerView's scheduler as a
  prop. `app/samples.ts` is `createSampleLoader(page, scheduler)`, its waiting and loading maps per
  loader, made by each App.vue and passed to ProjectsView and LibraryView (`installSample` takes it).
  Datajack's `PageTime` adds `nextFrame`, which ProfilesView focuses with; ProjectEditor provides an
  editor scheduler (`provideEditorScheduler`, `projects/editorClock.ts`) for ImportTab's delayed
  preview. No behaviour changes. Tests: `stage/tests/animatedPictures.test.ts` (3),
  `appLookState.test.ts` (2), `keyboardLayout.test.ts` (2), `mediaQuery.test.ts` (2), and
  `samples.test.ts` on the fake scheduler, 881 in all; typecheck passes; ESLint 0 errors on the
  changed files, the new files no warnings. Every web check passes (101 run) except the known machine
  failures author-css, fonts and sample-page-cuts; desktop checks (cyberdeck-desktop,
  library-desktop, library-per-profile-desktop, profile-export-desktop, profiles-desktop,
  video-desktop) not run on this machine, each starting from an App.vue and main.ts changed here.
  Deliberately left at root or adapter level, for the
  lint guard's allowlist: stage's `platform/` files (`browserTimers`, `browserAudio`,
  `browserSaveFiles`, `browserPage`, `browserKeyboard`, `browserPictures`), both applications'
  `platform/desktopBridge.ts`, the App.vue files (`window.localStorage` getters, `document` for the
  sample loader, `crypto.randomUUID`, `document.documentElement.lang`) and main.ts files,
  `indexedDbProjectStore.ts` and `indexedDbLibraryStorage.ts` (IndexedDB adapters, the first asking
  `navigator.storage` to persist), and `new Date(text)` reading a stored date. Left for item 7c: the
  `navigator.userAgent` reads in MapView (the Ctrl key's name on a Mac) and `i18n/pinMessages.ts`,
  `navigator.languages` as `systemLocale`'s default, `components/spriteFeet.ts` (module-level caches
  of the feet measured, over `new Image()`), `input/keyboardLayout.ts`'s module-level layout (read by
  every key name), LandscapeOffer's `document.fullscreenElement`, and core's `defaultEnvironment`
  (as 7a says). Window and document event listeners in components (keys, full screen) stay: events,
  not reads. Next: item 7c, these and `defaultEnvironment`, which finish item 7 (both are small and
  the closing phase's lint guard needs them); then item 8, the densest comments as plain sentences.
- Item 7, third part (2026-12-09): the last browser reads and module state of leaf modules passed
  in, this commit. Stage's `app/system.ts` holds `SystemFacts` (`operatingSystemOf(userAgent)`: mac,
  windows or other; the system's languages, read each time), and `app/fullscreen.ts` the
  `FullscreenPort` (whether it is enabled and active, entering, leaving, its changes, the landscape
  lock), both carried by `AppPage` from `createBrowserAppPage` (adapter `platform/browserFullscreen.ts`)
  and provided by `provideApp` (`useSystemFacts`, `useFullscreenPort`). MapView names the Ctrl key
  from the system's facts; `pinMessages.forgotDesktop` takes the system, given by PinDialog;
  `systemLocale` and `localeOfChoice` take the languages, both App.vue files passing the page's;
  `useLocale` outside an application is English. LandscapeOffer and `useFullscreen`
  (`stageWindow.ts`) go through the port. `components/spriteFeet.ts` is `createSpriteFeet(readPixels)`,
  its caches per instance, the picture read by `browserPixelReader` (`platform/browserPictures.ts`),
  created by each App.vue and provided in `PictureSurroundings` (`feet`) to StageView, PlayerView and
  `stagePicture` (which takes `knownFeet`). `input/keyboardLayout.ts` keeps no layout:
  `readKeyboardLayout` resolves with a ref of the layout (filled later by a slow read), which each
  main.ts gives the application through `keyboardLayoutPlugin` and screens read with
  `useKeyboardLayout`; `printedOn`, `codePrinting`, `defaultBindings`, `describeInput`,
  `defaultPlayerSettings`, `parsePlayerSettings` and `createStorageSettingsStore` (a getter, read
  when the settings are) take it, and PlayerView's settings are required. No behaviour changes. Tests:
  `stage/tests/system.test.ts` (3), `spriteFeet.test.ts` (+3), `keyboardLayout.test.ts` (3), the
  bindings and settings tests on layouts passed in, 888 in all; typecheck passes; ESLint 0 errors on
  the changed files, the new files no warnings. Every web check passes except the known machine
  failures author-css, fonts and sample-page-cuts; desktop checks (cyberdeck-desktop,
  library-desktop, library-per-profile-desktop, profile-export-desktop, profiles-desktop,
  video-desktop) not run on this machine, each starting from a main.ts and App.vue changed here.
  Deliberately left at root or adapter level, for the lint guard's allowlist: stage's `platform/`
  files (`browserTimers`, `browserAudio`, `browserSaveFiles`, `browserPage`, `browserKeyboard`,
  `browserPictures`, `browserFullscreen`), both applications' `platform/desktopBridge.ts`, the App.vue
  files (`window.localStorage` getters, `document` for the sample loader, `crypto.randomUUID`,
  `document.documentElement.lang`) and main.ts files, `indexedDbProjectStore.ts` and
  `indexedDbLibraryStorage.ts` (IndexedDB adapters, the first asking `navigator.storage` to persist),
  `stagePicture.ts` (a save's picture drawn on a canvas, its images loaded once per page: a browser
  drawing in all but its folder), and `new Date(text)` reading a stored date. Window and document event listeners in components (keys) stay: events, not
  reads. Left for item 7d: core's `defaultEnvironment` in `format/storyFormat.ts`
  (`crypto.randomUUID` and `new Date()` as the default environment of core's edits, `storeImport`,
  `createProject` and Cyberdeck's `openProject.ts`): the environment made required, the roots
  passing one over `currentDate` and `crypto.randomUUID`, tests and checks a fixed one (about 150
  calls); kept apart to fit one context. Next: item 7d, which finishes item 7; then item 8, the
  densest comments as plain sentences.
- Item 7, fourth part, 7d (2026-12-09): core reads no clock, this commit. `defaultEnvironment` is
  gone: the environment is a required parameter of `createProject`, `storeImport`, `applyImport`,
  `addEmptyDocument`, `applyNodeEdit`, `applyDefinitions` and `previewChapterCondition`, and of
  Cyberdeck's `createNewProject`, `createProjectFromGame` and `OpenProject.open`; an open project
  keeps it (`open.environment`, which StoryLevel passes to the condition's preview). Cyberdeck's
  App.vue makes the one environment (`crypto.randomUUID`, stage's `currentDate`) and gives it to
  ProjectsView and ProjectView. Core's `countingEnvironment({ date, idPrefix })` (identifiers
  `id-1`, `id-2`… and one date) is the fixed environment of the tests, which used three copies of it
  or the clock; the samples script keeps its own `sampleEnvironment`; the checks go through the
  application. No behaviour changes; dates written in the tests' documents are the same. Tests:
  `core/tests/countingEnvironment.test.ts` (2), 890 in all; typecheck passes; ESLint 0 errors on
  the changed files, the new files no warnings. Every web check passes except the known machine
  failures author-css, fonts and sample-page-cuts; desktop checks not run on this machine. The lint
  guard's allowlist loses `defaultEnvironment`. Item 7 is complete. Next: item 8, the densest
  comments rewritten as plain sentences.
- Item 8, first pass (2026-12-09): the densest comments rewritten as plain sentences, this commit.
  About 50 comments, chosen by a scan of packed clauses, semicolons and parentheses: long clauses
  split into short sentences, version and format lists written as bullet lists, every fact and why
  kept. Three doc comments separated from their declaration by later code were moved back to it
  (`Counter` in `storyFormat.ts`, `readAskNumber` in `readControl.ts`, `removeChapter` in
  `projectEdits.ts`), and two pairs of stacked doc comments on one declaration merged
  (`restoreBackup`, `addFiles` in `openProject.ts`). No development history was found to remove: the
  remaining "no longer" and "now" describe the story, not the code's past. Files covered:
  `storyFormat`, `storeImport`, `storyRuntime`, `readControl`, `projectEdits`, `nameIndex`,
  `gameArchive`, `explore`, `progressMap`, `openProject`, `TagTextEditor`, `useStoryboardEditing`,
  `useStoryboardSelection`, PlayerView, MapView, StagePicture, `aboutApp`, `useAutoMode`,
  `useNewGameQuestion`, `useProgress`, LibraryView, `sampleShelf`, ProfilesView, `profileFile`,
  `profileKeys`; StoryboardTab, SettingsPanel and the library presenters were read and left as they
  are. Comments only: no code line changed. Tests: 890; typecheck passes; ESLint 0 errors on the
  changed files. Later passes may take the next densest ones (`profileFile`'s format, `matchAssets`,
  `progress.ts`, `counterNumbers`, `exportText`, `touchTracker`). Next: the closing phase, step A,
  the architecture audit by a fresh reviewer.
- Item 8, final pass (2026-12-09): every remaining dense comment rewritten as plain sentences, this
  commit. First the six files the first pass left: `profileFile` (its file format as a nested bullet
  list), `matchAssets`, `progress.ts`, `counterNumbers`, `exportText` and `touchTracker`. Then a sweep
  of `packages/*/src` by a scan for chained semicolons, packed colons, nested parentheses and comment
  lines over 140 characters, every package covered (core, stage, cyberdeck, datajack, desktop):
  about 400 comments in 156 files in all, the six included. Semicolon-joined clauses split into
  sentences, lists of cases written as bullet lists, every fact and why kept; the scan finds no
  comment with a mid-sentence semicolon left. Two comments that did not match their code were
  corrected: `ProgressData` said a point is told apart by its stage (the key has left it out since
  3.2), and `createTouchTracker` said `onSwipe` gets the element touched (it gets the direction).
  Comments only: no code line changed (the diff's added and removed lines are all comment lines).
  Tests: 890; typecheck passes; ESLint 0 errors on the changed files, the warnings those files had
  before unchanged. Item 8 is complete. Next: the closing phase, step A, the architecture audit by a
  fresh reviewer.
- Closing phase A, first audit (2026-12-09): two fresh reviewers found 18 structural and 4 cosmetic
  findings, recorded as tasks A1–A17 above. Next: task A1, then audit again after A17.
- Task A1 (2026-12-09): dependencies injected from the app roots. Stage's new `playerSurroundings`
  (scheduler, page clock, date, audio port, save files) is provided by each App.vue and used by
  PlayerView, MapView and LibraryView, which build no browser adapter of their own. Cyberdeck's App gives
  its date and scheduler to ProjectView and ProjectEditor, which provides them to the tabs. Tests:
  892 (two for the surroundings); typecheck passes; ESLint 0 errors, the three files' size warnings
  as before. Every web check passes except the known machine failures author-css, fonts and
  sample-page-cuts; desktop checks not run on this machine. Next: task A2.
- Task A2 (2026-12-09): browser globals moved into `platform/` adapters, injected from the roots.
  Cyberdeck: `platform/browserFontWidth.ts` (font measured on a canvas), `platform/browserCloseWarning.ts`
  (`beforeunload`) and `platform/indexedDbProjectStore.ts` (moved); `projects/editorClock.ts` became
  `projects/editorSurroundings.ts`, one `EditorSurroundings` (date, scheduler, text box layout, font
  width, close warning) made by App.vue and given to ProjectView and ProjectEditor, which provides it to
  the tabs (CastTab, StoryboardTab, StoryLevel, DefinitionsTab, ImportTab, ExportTab, `useUnsavedChanges`).
  Datajack: `platform/indexedDbLibraryStorage.ts` (moved), `LibraryBlockedError` into `gameLibrary.ts`
  beside `LibraryStorage`. Both desktop stores take the page's origin from App.vue. Stage:
  `createTextboxLayout(measureText)` is pure, `platform/browserTextboxLayout.ts` measures on a canvas;
  `stagePicture.ts` became `platform/browserStagePictures.ts` (`createBrowserStagePictures`), its image
  cache per application (`components/loadedOnce.ts`) over `loadBrowserImage`, shared with
  `browserPixelReader`, provided in `PictureSurroundings.stagePictures`; PlayerView's author stylesheet
  and fonts are `useAuthorStyles` (`player/authorStyles.ts`) over the `AuthorStylesPort` in
  `PlayerSurroundings.authorStyles` (adapter `platform/browserAuthorStyles.ts`, which guards fonts
  arriving after removal); SettingsPanel reads `audio.canSpeak()`. The IndexedDB `run` and JSON
  `parse` duplications are left for A3. Tests: `loadedOnce` (3), `authorStyles` (3), `textboxLayout`
  (1), the desktop stores' asset addresses (2), 901 in all; typecheck passes; ESLint 0 errors on the
  changed files, warnings as before (file sizes, StoryLevel's complexity). Every web check passes (100
  run) except the known machine failures author-css, fonts and sample-page-cuts; desktop checks not
  run on this machine. Next: task A3.
- Task A3 (2026-12-09): duplicated helpers merged, one home each. `checkedSegment` and `readOptional`
  moved to `@cyberdeck/desktop/files`, used by `projectFolders.ts` and `libraryFiles.ts`. The JSON
  `parse` of the desktop stores is `parseDocument` in `@cyberdeck/desktop/invoke`, used by
  desktopProjectStore, desktopLibraryStorage and desktopProfileStore's save reads; datajack's
  `desktop/desktopInvoke.ts` alias is gone (`createInvoke` used directly). The IndexedDB transaction
  helper is stage's `platform/indexedDbTransaction.ts` (`runTransaction`, exported), each store
  passing its own fallback error. Stage's `storedValues.ts` (`readStoredText`, `writeStoredText`,
  `readStoredJson`, `writeStoredJson`, exported) replaces the try/catch storage reads and writes of
  appLook, appLookState, playerSettings, saveStore and locale, and of cyberdeck's shortcuts and
  editorSettings and datajack's profileLocks, profileStore, sampleShelf and languageChoice; writes
  that threw on purpose (profile list, PIN locks) still throw. Tests: `storedValues` (5), 906 in all;
  typecheck passes; ESLint clean on the changed files. Web checks pass (26 run: app-look, looks-auto-saves, saves, player-settings, game-settings,
  languages, shortcuts, editor-web, editor-erase, library-web, library-erase, library-per-profile,
  library-settings, library-grid, library-header, profile-pin, profiles-web, profile-export, samples-shelf,
  samples-new-project, progress-file, project-from-game, interface-size, time-away, end-new-game, french). Desktop checks not
  run on this machine (cyberdeck-desktop, library-desktop, library-per-profile-desktop,
  profiles-desktop, profile-export-desktop cover the electron and desktop-store changes). Next: task A4.
- Task A4 (2026-12-09): package boundaries. Stage exports `@cyberdeck/stage/testing` (`tests/testing.ts`:
  `inScope`, `stopScopes`, `createFakeTimers`, `memoryStorage`), used by cyberdeck's and datajack's tests;
  an ESLint rule keeps it out of every `src`, and the web builds hold none of it. `@cyberdeck/stage/splash`
  gives `webBuild.test.ts` the splash id. The project addresses moved to desktop
  (`src/projectAddresses.ts`, exported as `@cyberdeck/desktop/addresses`), imported by `projectLinks.ts`
  and by stage's `aboutApp.ts`, stage now declaring `@cyberdeck/desktop`. `projectLinks.test.ts` moved
  to `packages/desktop/tests`; desktop runs vitest in `npm test` and typechecks its tests. No relative
  import crosses packages in `src`, `tests` or `electron` (the electron Vite configs and the root
  `webBuild.ts` still reach into `desktop/src` and `stage/src`). Cosmetic: `ShortcutId` and
  `ShortcutScreen` in `shortcuts/shortcutTypes.ts` (no more cycle with `shortcutMessages.ts`), and the
  `blob:` note of `secureApp.ts` on the content security policy. Tests: 906 (desktop 5); typecheck
  passes; ESLint clean on the changed files; both web builds pass. Web checks pass: online, shortcuts,
  editor-web, library-web. Desktop checks not run on this machine (cyberdeck-desktop and
  library-desktop cover the links and the security policy). Next: task A5.
- Task A5 (2026-12-09): shared state changes only through its owner's commands. Stage's AboutApp has
  `putOffNewVersion()` and `recheckNewVersion()` (`createNewVersionPutOff`), `isNewVersionPutOff`
  read-only; NewVersionBar, ProjectsView and LibraryView use them, and `checkNewVersion` is gone from
  the interface. Cyberdeck's shortcut store has `openPanel()`/`closePanel()`, `isPanelOpen` read-only
  (App, ProjectEditor, StoryboardTab, ShortcutsPanel). Found by the sweep and fixed the same way:
  EditorNavigation's `storyboardChapterId` is read-only, set through `showStoryboardChapter()` by
  useStoryboardEditing and useStoryboardMoves; `indexFocus` became `takeIndexFocus()`, which IndexTab
  calls once shown. Left as they are (settings and drafts whose ref is their whole interface, saved by
  a watch): `useEditorSettings` (v-model in StoryboardTab, ExportTab), `useImportDraft` (ImportTab),
  `useLanguageChoice` (LanguageSelect), `useAppLook().look` (AppLookButton). Tests: 908 (new-version
  put-off, shortcut panel; navigation tests updated); typecheck passes; ESLint 0 errors, only the
  existing file-size warnings. Web checks pass: online, shortcuts, library-web, editor-web,
  samples-shelf, samples-new-project, definitions, storyboard, storyboard-editing, storyboard-scenes,
  story-level-graph-blocks, scenes. Next: task A6.
- Task A6 (2026-12-09): core is pure. Core's `newSeed()` (`Math.random`) is gone: `StoryRuntime.start(seed)`
  takes the seed, and `stateFromSave(story, save, newSeed)` a `SeedSource` for a save without one, so
  restoring a save is deterministic. Stage's `platform/randomSeeds.ts` (`randomSeed`, over `Math.random`)
  is given by both App.vue files as `PlayerSurroundings.newSeed`, which PlayerView passes to the start and
  to `useSaves`; the map's values and core's progress map read states through `seedForReading`. An ESLint
  rule refuses `Math.random` in core. `checkAuthorCss` returns each part left out with only its `why`; the
  English and French sentences are both in cyberdeck's `i18n/cssReasons.ts` (`cssReasonText(why, locale)`),
  and the module-level `lastChecked` memo is gone (checking is cheap, and the editor's computed and the
  player's watch already check once per change). `storyFormat.ts`'s default clock was already removed in 7d.
  Left as they are, for a later decision: `ENGLISH_STORY_WORDS` as the default `words` of `nameIndex`,
  `describeNodes`, `storyboard` and `storyboardLevel`; `ArchiveError`'s English message (the apps word its
  code); the `Intl.DisplayNames` cache in `languages.ts`; `crypto.subtle` in `gameArchive.ts` (a
  deterministic digest); `toLocaleLowerCase()` without a locale in `gameArchive.ts`. Tests: 911 (a seedless
  save takes the injected seed; the CSS reasons in English and French); runtime tests start from a fixed
  seed; typecheck passes; ESLint 0 errors on the changed files, the size and complexity warnings as before.
  Web checks pass: saves, going-back, auto-choice, french, definitions, sample-knee-deep, map,
  map-going-back, preview-map, minigame-blackjack, minigame-battle, minigame-pairs, journal-lasting-forget;
  author-css fails only on its known machine line (pages cut before the class grew), as before. Next: task A7.
- Task A7 (2026-12-09): lists and sentences out of templates, English display words out of core. Stage's
  `listText(items, locale)` (`i18n/listText.ts`, exported) lists names with `Intl.ListFormat` (« a, b et c »,
  "a, b and c" in British English); messages take arrays and count them for plurals: StoryLevel's `playedBy`,
  `scenePlayedBy`, `declarationsMove`, `confirmRemoveChapter`/`Scene` (languages) and `removed`, ExportTab's
  `scenesToo`, DefinitionsTab's `stylesFromCss`, ProjectsView's languages, ImportTab's `takesPlacesOf` and
  `importedScenes`, StatePanel's memories and endings (`stateList`). Other text built in templates moved into
  messages or computed values: StoryGraphView's box name, StageView's picture alt (`pictureName`), GridMenu's tile
  label (`gridTile`, « 3 : Clé » with its non-breaking space), MapView's `★` ending and strip tooltips, the
  storyboard grid's `◆` blocks, GaugePanel's percentage (« 50 % » in French), StoryboardTab's scene label (a null
  title no longer printed as "null"). The `StoryWords` are display words of the editor's language, not story
  syntax: `ENGLISH_STORY_WORDS` left core for cyberdeck's `i18n/storyWords.ts`, and `words` is required in
  `placeLabels`, `placeDescriber`, `documentLabel`, `describeDefinition`, `describeUnset`, `storyboardEntries` and
  `storyboardLevel`. Core's `NamePlaces` (documents, words, replacing) is what `knownNamesFor`, `previewImport`,
  `previewDefinitions` and `previewChapterCondition` take, and `previewNodeEdit` takes the words, so the places
  named in the problems of the Definitions tab, the chapter condition and the storyboard's edits are in the
  editor's language (they were English). Core's tests use `tests/englishStoryWords.ts`. `touchTracker.ts` was
  already fixed in 7a (`createSwallowedClicks(clock)`). Tests: 913 (`listText`, 2); typecheck passes; ESLint 0
  errors on the changed files, the size and complexity warnings as before. Web checks pass: french,
  story-level-graph-blocks, storyboard, storyboard-choice-card, storyboard-editing, storyboard-endings,
  storyboard-grid, storyboard-loops, storyboard-scenes, map, map-going-back, map-keyboard, map-lines, map-pages,
  preview-map, state-edit, journal-lasting-forget, names-timed-accessibility, touch, grid-inputs-motion, scenes
  (its expectation now "played by Chapter 2 and Chapter 5"), definitions, chapter-conditions, page-edit,
  languages, depth, animations, editor-web, partial-game, tree, docx, samples-new-project; author-css fails only
  on its known machine line. Follow-up: every list shown in a sentence goes through `listText` (Cast's
  `filesAdded`, `filesUnused`, `filesNotPlayed`; Export's `firstLanguageLacks`, `notWrittenYet`; Import's
  `importedChapters`, `importedScenes`, `newChaptersSummary`, `scenesSummary`; the shortcuts' `alreadyUsed`;
  Datajack's `someChapters` and the chapters an archive added or updated, `chapterList`); the graph box name and
  the map's key hint stay as they are. English percentages are written "150%", French « 150 % ». The French
  tables' non-breaking spaces, all typed as the character, are written `\u00a0` (158 of them); no plain space
  before `: ; ! ? »` or after `«` was found. `listText` is imported from `@cyberdeck/stage/listText`, a subpath
  export: through the package index, the messages pulled Vue components into the samples' build, which then
  failed and left the shelf empty (samples-shelf, library-per-profile). Tests: 913 (Datajack's install reports
  updated); typecheck passes; ESLint 0 errors. Web checks pass: samples-shelf, library-per-profile,
  samples-new-project, sample-knee-deep, project-from-game, library-web, game-settings, interface-size,
  library-settings, menu-buttons, names-timed-accessibility, player-settings, french, editor-web, shortcuts,
  docx, languages, counters-voice-video (expectations updated to the new wording in docx, editor-web,
  counters-voice-video and the percentage checks); fonts fails only on its known machine line. Next: task A8.
- Task A8 (2026-12-10): PlayerView's presenters. `usePanels` (`player/usePanels.ts`, where `PlayerPanel` moved) owns the open
  panel and the State panel beside the stage, `openPanel` and `isStateShown` read-only, changed through `open`, `close`,
  `toggleState` and `hideState` by usePlayerInput, useSaves, the script and the template. `usePlayerScreen`
  (`player/usePlayerScreen.ts`) has the locked note, the announcement (a grid's step announces nothing, as before), the
  ending's name, the end words and the endings reached, the speaker's name and place, the page's styles, the full-screen
  pages, the log's lines and the looks of the text box, name plates, title cards and endings. `usePlayerLayout`
  (`player/usePlayerLayout.ts`) has the interface's stage and scale, the text box's width, the menu's places, the gauges'
  reach and the grid's area, from the heights and sizes the view measures; `gridTileSize` moved from GridMenu.vue to
  `components/gridLayout.ts`. The window's keys and mouse buttons and the page hidden or closed go through the
  `PlayerPagePort` (`player/playerPage.ts`), adapter `browserPlayerPage` in `platform/browserPage.ts`, given by both
  App.vue files as `PlayerSurroundings.page`. PlayerView: 1622 lines to 1423 (its script 769 to 570). Tests: 925
  (`playerPanels` 2, `playerScreen` 6, `playerLayout` 4); typecheck passes; ESLint 0 errors on the changed files,
  PlayerView's size warning left. Web checks pass (38 run): player-settings, menu-buttons, touch, grid-inputs-motion,
  journal-lasting-forget, names-timed-accessibility, game-settings, interface-size, map, saves, panel-focus, game-mode,
  no-going-back, full-screen-text, title-cards, state-edit, styles, time-away, end-new-game, going-back, ask-number,
  minigame-minesweeper, minigame-pairs, counters-voice-video, screen-effects, timed-choice-pause, text-view,
  looks-auto-saves, partial-game, upper-body, stage-layers, many-options, auto-choice, plain-prose, without-text, sounds,
  preview-from, library-grid; author-css fails only on its known machine line. Next: task A9.
- Task A9 (2026-12-10): MapView's layout and presenter. Stage's new `map/` folder: `mapLayout.ts` (pure) lays the map out
  (`layOutMap`: cards, curves, lanes under a point, row gap, size, End's scroll), turns pages (`pageTurned`, `turnedPage`),
  and finds cards (`nearest`, `placeOrder`, `cardTowards` for the arrows, `firstCard`, `lastColumnCard`, `firstWholeCard`
  after a page turn, `tabStopCard`); `mapPoints.ts` (pure) has a point's values (`pointValues`) and `canPlayFrom`.
  `useMapView` (`map/useMapView.ts`) owns the map and its layout, the values shown, the highlighted option and focused
  card, the Tab stop, the page strips' sides, the page turn under way (on the injected clock) and the keys of the cards
  and the screen (`pressCardKey` says whether a key was used or kept from the page), and takes the focus once a map is
  drawn. The scrolling area, the cards' focus and the page's focus go through the `MapScreenPort`, adapter
  `platform/browserMapScreen.ts` over the view's elements (made by the view, which owns them). MapView: 1035 lines to
  708 (its script 479 to 152). Tests: 945 (`mapLayout` 10, `mapView` 10); typecheck passes; ESLint 0 errors on the
  changed files, MapView's size warning left. Web checks pass (13 run): map, map-going-back, map-keyboard, map-lines,
  map-pages, preview-map, game-settings, game-mode, no-going-back, every-path-options, partial-game, scrollbars,
  player-settings. Next: task A10.
- Task A10 (2026-12-10): SettingsPanel's rebinding. `useRebinding` (`settings/useRebinding.ts`) owns the action waiting
  for an input and the sentence telling what changed, and gives (`listen`), removes (`remove`) and resets (`resetKeys`) the
  inputs: the next key or mouse button comes from the new `takeNextInput` of the `PlayerPagePort` (a `PressedInput`, taken
  before the page sees it, its default cancelled, one press only), adapter in `platform/browserPage.ts`; Escape cancels,
  and closing the settings stops the wait. SettingsScreen's Escape goes through the page port's `listenToInputs` (the
  cosmetic note's SettingsScreen listener; ChoiceMenu, ShortcutsPanel and GalleryView keep theirs). SettingsPanel: 786
  lines to 726 (its script 169 to 109). Tests: 951 (`rebinding` 6); typecheck passes; ESLint 0 errors on the changed
  files, SettingsPanel's size warning left. Web checks pass (11 run): player-settings, game-settings, library-settings,
  panel-focus, menu-buttons, interface-size, grid-inputs-motion, shortcuts, names-timed-accessibility,
  library-per-profile, library-web. Next: task A11.
- Task A11a (2026-12-10): StoryLevel's and ProjectsView's presenters. `useStoryLevel` (`projects/storyboard/useStoryLevel.ts`)
  owns the card focused, the cut chapter and the board's keys (`runAction` says whether a key was used), moving, adding and
  previewing chapters; it composes `useStoryCards` (`storyboard/useStoryCards.ts`: the routes, scene cards and each card's
  note, worded there) and `useStoryLevelInspector` (`storyboard/useStoryLevelInspector.ts`: the title and summary,
  renaming, the question before removing, the text export and the condition, its problems worded). The board's focus and
  scrolling go through the `StoryLevelScreen` port, adapter `platform/browserStoryLevelScreen.ts`. `useProjectsScreen`
  (`projects/useProjectsScreen.ts`) owns the list (each row's details and delete question worded), creating, starting from a
  sample with its clash question, restoring (a `Blob`), deleting and erasing, and the messages; the focus after a clash
  through the `ProjectsScreen` port, adapter `platform/browserProjectsScreen.ts`. In-scope gap fixed: `usePreparedDownload`
  made object URLs itself; it now takes a `DownloadLinks` port (`EditorSurroundings.downloadLinks`, adapter
  `platform/browserDownloadLinks.ts`, given by App.vue; ExportTab and ProjectEditor pass it too) and lets go of its link on
  scope disposal, so presenters using it test without a component. StoryLevel: 708 lines to 484 (its script 284 to 91);
  ProjectsView: 557 to 380 (its script 243 to 71). Tests: 966 (`storyLevel` 8, `projectsScreen` 7); typecheck passes; ESLint
  0 errors and 0 warnings on the changed files. Web checks pass (18 run): chapter-conditions, docx, editor-erase, editor-web, languages, page-edit,
  plain-prose, project-from-game, samples-new-project, samples-shelf, scenes, storyboard, story-level-graph-blocks, text,
  without-text, online, shortcuts, split-web. Next: task A11b (ImportTab, DefinitionsTab).
- Task A11b (2026-12-10): ImportTab's and DefinitionsTab's presenters. `useImportTab` (`projects/useImportTab.ts`) owns where
  the text goes (the destination and chapter chosen or declared by `[import: …]`, the language said or picked), the preview
  after the typing pause (on the injected scheduler, its timer let go on scope disposal), the summary, scenes and errors
  worded, the problems, opening a file (an `OpenedFile`: a `Blob` with its name, a Word document shown as text), the sample,
  and importing with its message; the view forwards the textarea, selects and file input. `useDefinitionsTab`
  (`projects/definitions/useDefinitionsTab.ts`) owns the question before leaving with unsaved changes, saving or dropping
  both drafts, and the title cards; it composes `useDefinitionsText` (the draft, its problems, saving, undoing, a
  declaration appended), `useStylesCss` (the CSS draft, the styles it makes, the parts left out with their reason, the pages
  it draws too long with their place, saving) and `useDefinitionEntries` (the definitions declared in chapters and those made
  by use, each worded with its place, moving one into Definitions, removing an unused one). Shared `problemLines`
  (`projects/problemLines.ts`) words a text's problems with their line label for both tabs. No browser access was left in
  either view beyond `$event.target`, so no new port. In-scope gaps fixed: `scenesPart` took a joined string; it now takes
  the names (`Intl.ListFormat`, singular for one scene in both languages); the English import messages said "1 pages"
  (`enPages` agrees with the count). ImportTab: 396 lines to 229 (its script 212 to 54); DefinitionsTab: 489 to 375 (its
  script 189 to 75). Tests: 980 (`importTab` 6, `definitionsTab` 8); typecheck passes; ESLint 0 errors and 0 warnings on the
  changed files. Web checks pass (15 run): definitions, docx, editor-web, languages, plain-prose, text, scenes, french,
  styles, title-cards, chapter-conditions, option-conditions, storyboard-editing, turnover; author-css fails only on its
  known machine line (pages cut before the class grew), the same logic now covered by a `definitionsTab` test. Next: task
  A11c (CastTab, IndexTab).
- Task A11c (2026-12-10): CastTab's and IndexTab's presenters. `useCastTab` (`projects/useCastTab.ts`) owns the thumbnails'
  addresses, each entry with its file or that it has none (worded), the characters with their note (whose pictures they
  show, or that they only speak) and the project's framing, the videos' captions and the fonts' widths worded, the entries
  kept though unused with their description, each section's count and files missing, the filter and folding, dragging
  over the drop area, adding files with the message saying what became of each, removing an unused entry, and setting a
  character's framing, facing and name colour. `useIndexTab` (`projects/useIndexTab.ts`) owns the warnings worded with
  where they lead, the search (a decision found by a value), the sections with their empty text, each name's head and
  summary worded and its details while open (values, when it is shown, its places grouped and worded), opening the name
  asked for on arrival, the places leading to the storyboard, and when names and endings are shown; bringing a name into
  view goes through the `IndexScreen` port, adapter `platform/browserIndexScreen.ts`. The StoryboardTab note is done: its
  screen port, with `document.activeElement`, is `platform/browserStoryboardScreen.ts`. In-scope gap fixed:
  `readGivenFiles` took a `FileList`; it now takes any `PickedFile`s (a `Blob`'s type and bytes with a name), so the
  presenter tests with plain objects; ImportTab's `OpenedFile` builds on it, DetailsTab passes its list. The report of
  added files is worded in `useCastTab` from `OpenProject.addFiles`'s matches, ready for A17's `AssetTarget`. CastTab: 600
  lines to 473 (its script 175 to 52); IndexTab: 488 to 373 (its script 158 to 42); StoryboardTab: 1,005 to 996. Tests:
  990 (`castTab` 5, `indexTab` 5); typecheck passes; ESLint 0 errors on the changed files, StoryboardTab keeps its size
  warning. Web checks pass (29 run): editor-web, definitions, illustrations, sounds, counters-voice-video,
  animated-picture, upper-body, depth, samples-new-project, sample-zip, french, journal-lasting-forget,
  story-level-graph-blocks, storyboard, storyboard-editing, storyboard-grid, storyboard-choice-card, storyboard-scenes,
  storyboard-loops, storyboard-endings, tree, tree-nested, page-edit, languages, pictures-ready, looks-auto-saves,
  shortcuts, samples-shelf; fonts fails only on its known machine line. Next: task A12.
- Task A12 (2026-12-10): PinDialog's and ProfilesView's presenters. `usePinDialog` (`profiles/usePinDialog.ts`) owns the
  step (the choice, the current PIN, the new one, the repeat), the digits typed, the title, hint, field label and problem
  worded, the wait after wrong PINs (composing `usePinWait` on the injected clock and scheduler) with its message, what to
  do about a forgotten PIN, the keyboard the field opens, sending, and closing only while nothing is kept; showing,
  closing and focusing the dialog go through the `PinScreen` port, adapter `platform/browserPinScreen.ts`.
  `useProfilesScreen` (`profiles/useProfilesScreen.ts`) owns the list (each row's badge and question before removing,
  worded), the PIN asked first (composing `usePinAsk`), choosing, creating, renaming, moving the saves with the message, the
  names and folders refused in the player's language, exporting, importing a picked file (plain data: a name and its bytes)
  under a free name, removing, and the new profile's title and hint; the focus through the `ProfilesScreen` port (adapter
  `platform/browserProfilesScreen.ts`), the exported file's address through a `ProfileFileLinks` port (adapter
  `platform/browserProfileFileLinks.ts`, given by App.vue), let go of on scope disposal. In-scope gap fixed:
  NameAndFolderFields asked the store for a folder itself; `useNameAndFolder` now owns `pickFolder` and the fields forward
  it. The file field is not emptied by hand: it leaves while the file is read. No bridge behaviour changed. PinDialog: 455
  lines to 335 (its script 184 to 64); ProfilesView: 679 to 503 (its script 230 to 59). Tests: 1002 (`pinDialog` 6,
  `profilesScreen` 6); typecheck passes; ESLint 0 errors and 0 warnings on the changed files. Web checks pass (11 run):
  profiles-web, profile-pin, profile-export, library-header, app-look, library-per-profile, library-web,
  library-settings, library-erase, touch, interface-size. Desktop checks it reaches, not run on this machine:
  profiles-desktop, profile-export-desktop, library-per-profile-desktop, library-desktop. Next: task A13.
- Task A13 (2026-12-10): the app roots. Datajack: `useGameSettings` (`play/useGameSettings.ts`) owns the profile's
  settings and the game's own, kept beside them or set aside while the game uses the profile's, loading, changing and
  choosing them, and what a game plays with read without opening it (for its gallery); `useGameScreens`
  (`play/useGameScreens.ts`) owns the game played, new games, its map opened from the game or the library and closed back
  to the autosave, playing from a point, the gallery with its motion, the settings screens, whether the game is the
  screen shown, the games whose player said *Not now* to turning the device, and the leave and map labels worded;
  `useCurrentProfile` (`profiles/useCurrentProfile.ts`) owns the profile playing, its saves, the PIN asked first and
  opening the profile played last, choosing and switching. Cyberdeck: `usePreviewMap` (`projects/usePreviewMap.ts`) owns
  the preview, new games, the map with its paths drawn, exploring every path once per story on the injected scheduler
  and clock, the switch label worded, closing back to the autosave and previewing from a point. In-scope gaps fixed: the
  shortcuts' panel key moved out of Cyberdeck's root into `useShortcutsPanelKey` over a `ShortcutKeys` port (adapter
  `platform/browserShortcutKeys.ts`); both roots set the page's language through `page.root`; stage exports the
  `KeyboardLayout` type and `storyFromText` from `@cyberdeck/stage/testing`; datajack's test `someStory` beside
  `someSave`. No bridge behaviour changed. Datajack App.vue: 407 lines to 277 (its script 314 to 183); Cyberdeck
  App.vue: 255 to 187 (its script 198 to 130). Tests: 1026 (`gameSettings` 5, `gameScreens` 8, `currentProfile` 4,
  `previewMap` 4, `shortcutsPanelKey` 3); typecheck passes; ESLint 0 errors and 0 warnings on the changed files. Web
  checks pass (23 run): game-settings, library-settings, player-settings, editor-web, storyboard,
  story-level-graph-blocks, map, map-going-back, map-keyboard, preview-map, preview-from, every-path-options,
  end-new-game, app-look, interface-size, shortcuts, profiles-web, profile-pin, library-web, library-per-profile,
  french, illustrations, touch. Desktop checks it reaches, not run on this machine: profiles-desktop,
  library-desktop, library-per-profile-desktop, profile-export-desktop, cyberdeck-desktop. Next: task A14.
- Task A14 (2026-12-10): core layers. `normalizeName` moved into `format/names.ts`, `MAXIMUM_COUNTER_DECIMALS` into
  `format/counterNumbers.ts` (read by `checkDocuments` and `readControl`), `placeholdersOfNode` (an imported node's
  `{…}`) into `importer/storyNodes.ts`, `measuringValues` into `pagination/measuringValues.ts` (over `withValues`, with
  `WIDEST_NAME` exported from `textValues`). `storeImport` moved whole into a new `storing/` layer above `format/` and
  `importer/`, with `stageRegistry` (only storing uses it); readControl's amount readers stay in the importer, which
  storing may read. `stage/stageDirectives.ts` moved into `importer/`: it reads the importer's `Directive` and control
  keywords while the importer reads it, a cycle; export and the storyboard take `pictureTurnWords` from there.
  `format/` now imports no other folder. Layers, each importing only those before it: format; pagination, runtime;
  archive (format, runtime); importer (format, pagination, archive's zip); storing; saves; progress; storyboard;
  export; assets; project. No layer import ban or CLAUDE.md section documented core's layers: phase B and C add them.
  No behaviour changed. Tests: 1026; typecheck passes; ESLint 0 errors on the changed files (size warnings only, as
  before). Web checks pass (26 run): editor-web, docx, plain-prose, text, scenes, definitions, languages, french,
  samples-shelf, samples-new-project, sample-zip, sample-knee-deep, storyboard, library-web, game-settings,
  project-from-game, styles, counters-voice-video, option-conditions, chapter-conditions, progress-file, saves,
  stage-layers, ask-number, names-timed-accessibility, map; samples-shelf and samples-new-project build the samples.
  Next: task A15.
- Task A15 (2026-12-10): `storeImport` split into one storing step per concern, all in `storing/`. Registries, each with
  the step that fills it from the import: `decisionRegistry.ts` (`decisionsOfImport`: declarations, then choices),
  `counterRegistry.ts` (`countersOfImport`: declarations, `[add]`/grids/`[ask number]`, clock counters shown),
  `listRegistry.ts` (`listsOfImport`), `listReading.ts` (`listReadingOf`: places and values as written),
  `nameRegistries.ts` (`askedNamesOfImport`, `NameRegistry` for endings and memories), `styleRegistry.ts`,
  `stageOfImport.ts` (shared pictures, grid tiles, speakers, then directives; `stageCommandOf`). `registriesOfImport.ts`
  builds them in the order identifiers are made; `importRegistries.ts` holds the `ImportRegistries` and `NodeStoring`
  types. Node storing: `storeNodes.ts` (dispatch, pages, choices, conditions, loops, plays, definitions),
  `storeSetNode.ts` (list place, counter, decision), `storeCountNodes.ts` (add, ask number, gauge, grid),
  `storeListNodes.ts` (add to, shuffle, take, unset), `storeCondition.ts`, `storedAmounts.ts`. `endingNames.ts` and
  `shownWith.ts` (definitionEdits imports it from there). `storeImport.ts` is now 129 lines composing them. No
  behaviour change: before committing, the old and new `storeImport` gave identical JSON for every sample and every
  `tests/import/*.txt`. Tests: 1066 (40 new in `core/tests/storing/`, one per step); typecheck passes; `npx eslint .`
  0 errors, no warning in the new storing files (stageRegistry's `resolve` complexity warning predates A15). Web checks
  pass (16 run): editor-web, docx, plain-prose, text, scenes, definitions, languages, french, samples-shelf,
  samples-new-project, sample-zip, counters-voice-video, option-conditions, chapter-conditions, stage-layers, map.
  Next: task A16.
- Task A16a (2026-12-10): `RuntimeHistory` extracted from `StoryRuntime`, in `runtime/runtimeHistory.ts`: the stops
  reached, the current one last, kept up to 500 (`record`, `clear`, `canGoBack`, `currentStopIndex`, `back` returning
  the stop before with frames of its own, `backlog`, `shownPages` for full-screen text, `recordedStage`), with the
  `Stop` and `BacklogEntry` types. StoryRuntime keeps its interface as a facade (`canGoBack`, `back`, `backTo`,
  `backlog`, `screenfulPages`); what coming back resets (cues, replaying, the page's pending tags) stays in it. `Frame`,
  `copyFrames` and `framesLeadingTo` moved to `runtime/frames.ts`; the snapshot types (`PlayerStep`, `PlayerSnapshot`,
  `DecisionState`, `CounterState`, `NameState`, `ListState`, `ChoiceRecord`) to `runtime/playerSnapshot.ts`, so the
  history and `storyValues` import them without a cycle through storyRuntime (index and saveData import them from
  there). storyRuntime.ts 1211 → 1083 lines. No behaviour change. Tests: 1075 (9 new in
  `core/tests/runtime/runtimeHistory.test.ts`); typecheck passes; `npx eslint .` 0 errors, no warning in the new files
  (storyRuntime's file length and `playUntilStop` complexity warnings predate A16a). Web checks pass (16 run): saves,
  progress-file, stage-layers, ask-number, names-timed-accessibility, map, game-settings, library-web,
  counters-voice-video, option-conditions, chapter-conditions, samples-shelf, going-back, map-going-back,
  no-going-back, full-screen-text. Next: task A16b (ProfileValues).
- Task A16b (2026-12-11): `ProfileValues` extracted from `StoryRuntime`, in `runtime/profileValues.ts`: what lasts on
  the profile across playthroughs, the memories held and those a game took away, the endings seen (`useMemory`,
  `remember`, `forget`, `reachEnding`, `isRemembered`, `hasSeenEnding`, `change` for a memory or ending set by hand,
  `memoryIds`, `forgottenMemoryIds`, `endingIds`), and the lasting decisions and counters (`useLasting`,
  `startingValues` that `start` begins from, `lastingOf`), with the `LastingValues` type (progress, saveData and index
  import it from there) and `ProfileChange`, which `HeldChange` includes. The clock's counters went to their own
  `runtime/clockCounters.ts` (`ClockCounters`: `use`, `gives`, `read`, with the `PlayerClock` type): the clock is the
  player's device read at each step into the playthrough's counters, nothing the profile keeps, and only
  `minutesAway` comes from the profile, through the app. StoryRuntime keeps its interface as a facade (`useMemory`,
  `memoryIds`, `forgottenMemoryIds`, `endingIds`, `useClock`, `useLasting`, `lastingValues`, `change`).
  storyRuntime.ts 1083 → 1025 lines. No behaviour change. Tests: 1086 (6 new in `core/tests/runtime/profileValues.test.ts`,
  5 in `playerClock.test.ts`); typecheck passes; `npx eslint .` 0 errors, no warning in the new files (storyRuntime's
  file length and `playUntilStop` complexity warnings predate A16b, for A16c). Web checks pass (18 run): saves, progress-file,
  game-settings, library-web, library-per-profile, names-timed-accessibility, counters-voice-video (failed once adding
  files in the long run, passed alone), option-conditions, chapter-conditions, samples-shelf, going-back, stage-layers,
  journal-lasting-forget, state-edit, end-new-game, clock, time-away, storyboard-endings.
  Next: task A16c.
- Task A16c (2026-12-11): the playthrough's values extracted from `StoryRuntime`, in `runtime/playthroughValues.ts`:
  `PlaythroughValues` over the story's decisions, counters and lists (`countOf`, `wholeCountOf`, `inUnitsOf`,
  `counterOf`, `withCount`, `boundOf`, `listOf`, `setList`, `placeNumber`, `itemAt`, `textOf`, `heldValues`,
  `heldValueName`, `valueName`, `valueNamed`, `valuesOf`, `decide`, `undecide`, `holds` with `compare`, `changeList`,
  `giveTaken`), reading what a playthrough holds (`PlaythroughHeld`: decisions, counters, lists, seed) and returning
  what it holds next, with `withNameGiven` shared by `answer` and `change`; the profile's memories and endings reach
  `holds` through a `ProfileKnowledge` port. `playUntilStop` split: `nextNode` moves the frames and chapters,
  `playNode` dispatches by family: `valueNodes.ts` (set, unset, count, draw, copy, list, take), `flowNodes.ts`
  (condition, loop, break, play, over the frames), `questionSteps.ts` (choice, ask, grid, ask number, with
  `within`), the page, stage, gauge, ending and remember nodes staying in the runtime. `gaugesShown` and the
  `ShownGauge` type moved to `shownGauges.ts`, `framesAlong` to `frames.ts`, `nodeIdOf` to `playerSnapshot.ts`.
  storyRuntime.ts 1025 → 660 lines, no warning left. No behaviour change. Tests: 1096 (10 new in
  `core/tests/runtime/playthroughValues.test.ts`); typecheck passes; `npx eslint .` 0 errors, no warning in runtime/.
  Web checks pass (28 run): saves, progress-file, game-settings, library-web, names-timed-accessibility,
  counters-voice-video, option-conditions, chapter-conditions, samples-shelf, going-back, stage-layers,
  journal-lasting-forget, state-edit, end-new-game, clock, time-away, ask-number (failed its last step once in the
  long run, passed alone), map, scenes, minigame-battle, -blackjack, -minesweeper, -pairs, -rock-paper-scissors,
  -virtual-pet, grid-inputs-motion, sample-knee-deep, interface-size. Next: task A17.
- Task A17a (2026-12-11): `OpenProject.addFiles` returns what became of each file (`FileMatch`): its `FileTarget`, an
  `AssetTarget` or the game's cover, or no target with why (`noEntry`, `unknownKind`); it takes no locale and
  openProject.ts imports no messages. The wording moved to `projects/addedFilesReport.ts` (`describeFileTarget`,
  `addedFilesReport`), which `useCastTab` calls over the project as stored after the files; CastTab passes no locale.
  L part split as A17b (assets) and A17c (languages and export), listed under A17. counters-voice-video read the
  status after a fixed 1.2 s while the video was still being stored, so it failed now and then (null status, no Videos
  section): it now waits for the status. openProject.ts 876 → 850 lines. No behaviour change. Tests: 1098 (2 new in
  `addedFilesReport.test.ts`); typecheck passes; `npx eslint .` 0 errors, no new warning. Web checks pass (32 run):
  editor-web, counters-voice-video (then three runs alone, all passing), styles, definitions, languages, french,
  samples-new-project, project-from-game, animated-picture, animations, depth, docx, illustrations, library-web,
  looks-auto-saves, minigame-battle, -blackjack, -minesweeper, -pairs, -rock-paper-scissors, -virtual-pet,
  pictures-ready, plain-prose, profile-export, progress-file, sample-knee-deep, sample-zip, saves, sounds,
  upper-body. Next: task A17b.
- Task A17b (2026-12-11): `OpenProject`'s files as a `ProjectAssets` collaborator (`projects/projectAssets.ts`):
  `addFiles` (split into `withFont` and `withFile`, each file written under a new identifier by `written`),
  `withZipsOpened`, `setCover`, `withCover`, `assetUrl`, `saveWithoutUnusedFiles` and `isCoverFileName`, with the
  `GivenFile`, `FileTarget`, `FileMatch` and `MeasureFont` types (givenFiles.ts and addedFilesReport.ts import them from
  there). It reads the project and stores it through injected `project` and `saveProject` ports, over the store and
  environment OpenProject was opened with; OpenProject builds it in its constructor and forwards `addFiles`, `setCover`,
  `assetUrl` and `removeUnusedName`'s save to it, its interface unchanged. openProject.ts 850 → 715 lines (still over
  `max-lines`, for A17c), projectAssets.ts 205. No behaviour change. Tests: 1102 (4 new in
  `cyberdeck/tests/projects/projectAssets.test.ts`: files written before the project lists them and deleted after,
  a cover by name only when none, fonts measured or left out, the cover set, refused and removed); typecheck passes;
  `npx eslint .` 0 errors, no new warning. Web checks pass (19 run): editor-web, counters-voice-video, illustrations,
  animated-picture, animations, sounds, pictures-ready, sample-zip, samples-new-project, project-from-game,
  looks-auto-saves, styles, languages, profile-export, docx, definitions, french, upper-body, depth. Desktop checks it
  reaches, not run here: cyberdeck-desktop, library-desktop, video-desktop. Next: task A17c.
- Task A17c (2026-12-11): `OpenProject`'s languages as a `ProjectLanguages` collaborator (`projects/projectLanguages.ts`):
  the language shown, `show`, `remove`, `change` and `documentsIn`, over injected `project`, `storedChapters`,
  `storedDocuments`, `storeDocument`, `saveProject` and `now` ports; its export as a `ProjectExport` collaborator
  (`projects/projectExport.ts`): `exportGame`, `exportText`, `backup`, `previewFrom` and `playable`, with the
  `PreviewNote` type (editorPreview.ts, editorMessages.ts and projectModel.test.ts import it from there), over the store
  and the project, its documents, language, chapters, scenes and asset addresses. OpenProject builds both in its
  constructor and forwards to them, its interface unchanged; `importText` shows the imported language through
  `ProjectLanguages.show`. The doc comment on OpenProject moved from above `MAXIMUM_UNDO_STEPS` onto the class.
  openProject.ts 715 → 641 lines (450 counted, `max-lines` warning gone), projectLanguages.ts 110, projectExport.ts 145.
  No behaviour change. Tests: 1111 (9 new: 5 in `cyberdeck/tests/projects/projectLanguages.test.ts`, 4 in
  `projectExport.test.ts`); typecheck passes; `npx eslint .` 0 errors, 32 warnings (openProject.ts's gone, none new).
  Web checks pass (24 run): languages, french, editor-web, docx, plain-prose, profile-export, sample-zip,
  samples-new-project, project-from-game, library-web, styles, definitions, looks-auto-saves, pictures-ready,
  sample-knee-deep, preview-from, preview-map, samples-shelf, minigame-battle, minigame-blackjack,
  minigame-minesweeper, minigame-pairs, minigame-rock-paper-scissors, minigame-virtual-pet. Desktop checks it reaches,
  not run here: cyberdeck-desktop, library-desktop, video-desktop. A17 done. Next: the bundled text fonts task,
  then the @stylistic task, then the re-audit.
- Bundled text fonts (2026-12-11): Gelasio (variable, roman and italic, woff2 from `SorkinType/Gelasio` at
  `7ab20e7`, 153 kB) and Atkinson Hyperlegible (regular, italic, bold, bold italic, woff2 from
  `googlefonts/atkinson-hyperlegible` at `1cb3116`, 97 kB), both OFL 1.1, in `packages/stage/src/fonts` with their
  licences; `fonts/textFonts.css` (imported by the stage's index) declares them, so every build carries them as
  assets (the service worker keeps them with the release's files), and webBuild's `fontLicences` plugin puts the
  two `-OFL.txt` in every build's `fonts/` folder. About 250 kB more per build. `TEXTBOX_FONT_FAMILY` is now
  `Gelasio, Georgia, "Times New Roman", serif`, the stage's story text (choices, full-screen text, gauges,
  journal, backlog, saves, map, titles) puts Gelasio before Georgia, and Cyberdeck's `main.ts` mounts once
  `loadTextboxFont` (`stage/platform/browserTextFonts.ts`) has the font, so the first cut is in Gelasio. Measured in
  Chromium, Gelasio draws all 122 characters of `GEORGIA_WIDTHS` at Georgia's width to 0.01 px, so the samples'
  archives and Windows cuts stay as they are. The readable font draws `'Atkinson Hyperlegible', Verdana, …`:
  pages stay cut in Gelasio (they are cut in the archive, Datajack cuts none), and Atkinson draws text 0.4 %
  narrower on average: of ~1400 pages cut from the samples' texts, none needs a third line in Atkinson, 161 did
  in Verdana/DejaVu Sans (the box grows for those, as before). So no cut changes for existing players.
  README: the plainer font named in Settings, the fonts and their licences under License. Tests: 1112 (1 new in
  `cyberdeck/tests/webBuild.test.ts`, the plugin lists updated); typecheck passes; `npx eslint .` 0 errors, 32
  warnings (none new). Web checks pass on this Linux PC (16 run): author-css, fonts and sample-page-cuts (which
  failed here before for want of Georgia), editor-web, interface-size, library-web, minigame-battle,
  minigame-pairs, names-timed-accessibility (its readable-font assertion now expects Atkinson Hyperlegible),
  online, plain-prose, player-settings, sample-knee-deep, samples-shelf, styles. Desktop checks it reaches: all of
  them (cyberdeck-desktop, library-desktop, library-per-profile-desktop, profile-export-desktop,
  profiles-desktop, video-desktop: the stage's CSS is packaged in both apps). Here cyberdeck-desktop fails 5
  assertions (projects folder, restart, trash) identically with and without the font wait, and library-desktop
  stops on a missing profiles.json: this PC's desktop setup, unrelated to the fonts. Still to do on the other computer
  (which has never run Windows: "Windows" in this task was a guess at where Georgia was installed), as a
  confirmation: rerun author-css, fonts, sample-page-cuts, and the desktop checks it runs before every version anyway.
  `FONT_STACKS` in `stage/src/look/appLook.ts`, decided by the maintainer 2026-12-11 (the bundled fonts exist so
  that nothing depends on the fonts a computer has): the bundled fonts come first in `readable`
  ('Atkinson Hyperlegible') and `serif` (Gelasio), at no size cost; `system` and `mono` stay on the system's
  fonts, `system` by definition and `mono` cutting no pages. Next: the @stylistic task.
- Code layout through @stylistic (2026-12-11): `@stylistic/eslint-plugin` 5.10.0 added with the plan's rules (4-space
  indent, `vue/script-indent` in `.vue` files, one argument per line, blank lines around blocks) and `max-len` 160
  (ignoreUrls, string-only lines and the message files kept); `eslint.config.mjs` itself laid out by them. No code
  generator writes linted source (the scripts write checksums, guide.md, an HTML redirect and a packaged
  `package.json`), so none changed. `eslint --fix` reformatted 645 files; hand fixes: 73 `,)` left by the fixer
  where a trailing comma met the closing parenthesis (removed), one 218-column test line split, 41 line comments
  and 6 block comments right after an opening bracket shifted to the code's depth. Tests: 1112 (unchanged);
  typecheck and `npx eslint .` clean of errors, 33 warnings (was 32: StoryboardGrid.vue now 504 lines against
  the 500 `max-lines` warning). Web checks run (port offset 19): editor-web, library-web, samples-shelf, styles,
  plain-prose, sample-knee-deep, minigame-battle, languages, all passing; desktop checks not run (not reachable
  from layout). Next: the re-audit (phase A gate).
- Closing phase A, re-audit (2026-12-11), after A17, the bundled fonts and @stylistic: two fresh reviewers (core and
  stage; cyberdeck, datajack and desktop) found 13 structural groups and a few cosmetic points, recorded as tasks
  R1-R13 above with the points earlier tasks left for the re-audit. No import cycles, no upward imports in core, no
  clock or randomness in core. Next: task R1, then audit again after R13.
- R1 (2026-12-11): dependencies the wrong way and duplicated loading code. `projectAddresses.ts` moved to core
  (`@cyberdeck/core/addresses`, a subpath with no imports so that desktop's nodenext build reads it): stage's About and
  desktop's `projectLinks` import it there; stage drops its dependency on `@cyberdeck/desktop`, desktop depends on core.
  `AuthorError` and `errorText` in `cyberdeck/src/projects/authorError.ts` (errorText with it, or i18n and projects
  would import each other); `i18n/errorMessages.ts` holds only the messages. The page/shell contracts moved to
  `<app>/shared/` (datajack `bridge.ts` and `profileNames.ts`, cyberdeck `bridge.ts`, both apps for the same reason),
  included by both the page's and the electron tsconfig, under the size guards; nothing in `src/` imports
  `electron/` any more. Each `bridge.ts` names its window property (`DESKTOP_BRIDGE_NAME`), used by the preload
  script and by the page through stage's `desktopBridgeAt(name)`, which replaces the two `platform/desktopBridge.ts`.
  Stage's `databaseOpener(factory, { name, version, stores }, { refused, blocked })` in
  `platform/indexedDbOpening.ts` beside `runTransaction` (an opener the stores call before each transaction, hence
  the name; the upgrade is the stores list, which both databases need: missing stores created, others kept):
  opens once, forgets a refused or blocked opening so the next call retries, closes a late success of a refused
  opening, and lets go of the database on versionchange. Both IndexedDB stores use it; cyberdeck's thus retries
  after a refusal and lets a newer tab upgrade, and asks for persistent storage when the store is made.
  `writeProjectFiles` stays on the store, its reason in its comment: it copies a backup's files under the
  identifiers they already have before any project is open, while `ProjectAssets` names, matches and deletes the
  files given to an open project. Tests: 1119 (7 new: `stage/tests/indexedDbOpening.test.ts`,
  `stage/tests/desktopBridge.test.ts`); typecheck passes; `npx eslint .` 0 errors, 33 warnings (none new).
  Web checks pass (12 run, port offset 23): editor-web, editor-erase, project-from-game, samples-new-project,
  samples-shelf, library-web, library-erase, library-per-profile, profiles-web, profile-export, online, app-look.
  Desktop checks it reaches, not judged on this PC: all of them (cyberdeck-desktop, library-desktop, library-per-profile-desktop, profile-export-desktop, profiles-desktop,
  video-desktop: both preload scripts and main processes import the moved contracts and addresses). Next: R2.
- R2 done: the desktop shell's request checks are pure and tested. `desktop/src/appRequest.ts`'s
  `resolveAppRequest(url, pageFolder, routes)` says what an address of the page names (`route` with the rest
  decoded, `page` with the file's path, its folder's `index.html` for the folder, or `none` for another host, a path
  outside the page folder or an escape that cannot be decoded), reading nothing on the disk; route prefixes still
  match the address as written. `desktop/src/channelArguments.ts`'s `areChannelArguments(parameters, handlerLength)`
  holds the argument count and plain-argument check. `secureApp.ts` keeps the Electron I/O: `serveFile` switches on
  the resolved request, `registerChannels` calls the check. One change of behaviour: an address whose escapes cannot
  be decoded answers 404 where the protocol handler threw. Tests: 1137 (17 new: `desktop/tests/appRequest.test.ts`
  for `..` plain and escaped, `%2F` separators, leading double slashes, the `/app-evil` sibling of `/app`, other
  hosts, malformed escapes and routes; `desktop/tests/channelArguments.test.ts`); typecheck passes; `npx eslint .`
  0 errors, 33 warnings (none new). No web check reaches it. Desktop checks it reaches, not judged on this PC: all of
  them (every one loads the page through `serveFile` and calls channels). Next: R3.
- R3 done: the editor's last presenters. `projects/useExportTab.ts` owns the export tab: the release, the chapters
  ticked and what players see of those left out, each language's tick (shipped, locked when first or lacking text,
  its note and whether it warns), `canExport`, the game's file name with the chapters exported when some are left
  out (still joined with `', '`), the story as text, and the two prepared downloads, forgotten whenever a choice
  changes. `projects/useProjectEditor.ts` owns the header: the story's languages as buttons, picking one to add or
  to change to, taking out an empty one (both through `whenFree`), renaming, and the backup; the window's keydown
  listener stays in ProjectEditor.vue for R4. `projects/coverShape.ts`'s `coverShape(width, height)` is DetailsTab's
  rule of a cover over 5% off 16:9. `tests/projects/memoryLinks.ts` holds the download links in memory that
  storyLevel's test had to itself, now keeping the bytes given. No change of behaviour. Tests: 1152 (15 new:
  `exportTab.test.ts`, `projectEditor.test.ts`, `coverShape.test.ts`, and a cast tab test of a speaks-only character's
  note beside one showing another's pictures); typecheck passes; `npx eslint .` 0 errors, 33 warnings (none new).
  Web checks pass (6 run, port offset 31): editor-web, languages, partial-game, sample-zip, text, end-new-game.
  Desktop checks it reaches, not judged on this PC: cyberdeck-desktop (the editor in the shell), and through the
  web editor's export library-desktop, library-per-profile-desktop, profile-export-desktop, profiles-desktop,
  video-desktop. Next: R4.
- R4 done: browser APIs behind ports. Three ports in stage's `app/`, part of `AppPage` and provided by `provideApp`, the
  browser adapters in `platform/browserScreen.ts`: `pageKeys.ts` (`PageKeys.listen(press, { beforePage })`, used through
  `usePageKeys` by ProjectEditor, ShortcutsPanel (before the page, as its capture listener was) and GalleryView; ChoiceMenu
  listens through `PlayerPagePort.listenToInputs`, keys only, its arrows taken as before), `focusedElement.ts` (the
  focused element, read by `useDialogFocus`, `stepFocus` (which now takes it, and its move as `{ step, enteringIndex,
  wraps }`), BacklogPanel, PlayerView's folded menu and GalleryView), and `observedSize.ts` (`ObserveSize`, one
  ResizeObserver per element in the adapter; `followSize`/`useObservedSize(element)` give the border and content box,
  null while there is no element, the old size kept until a new element is measured). PlayerView's text box and menu
  heights, GaugePanel's stacks (a size per corner, emitted from a computed; the `cornerElements` Map is gone),
  `useFilledStage` (over a pure `filledStage(width, height)`) and `useScrollEdges` use it. Moved: `stageWindow`,
  `playerSurroundings`, `pictureSurroundings`, `animatedPictures`, `spriteFeet`, `gridLayout`, `gaugeLayout` from
  `components/` to `player/`; `useDialogFocus`, `useScrollEdges` to `app/`; stage's public exports unchanged apart from
  the new `usePageKeys` and `useFocusedElement`. PinDialog's field is `v-model` over `usePinDialog`'s `field`, a
  customRef that keeps the digits only and triggers even when they are unchanged, so a letter typed is drawn away by the
  render and an input method's composition is left whole; `type` stays inside the presenter. One change of timing:
  the page's key listeners start when a component is set up, a moment before it is mounted. Tests: 1160 (8 new: `stage/tests/observedSize.test.ts`,
  `pageKeys.test.ts`, `dialogFocus.test.ts`, a PIN field test); typecheck passes; `npx eslint .` 0 errors, 33 warnings
  (none new). Web checks pass (20 run, port offset 51): interface-size, menu-buttons, minigame-battle, illustrations,
  auto-choice, many-options, map-keyboard, panel-focus, storyboard-editing, story-level-graph-blocks, shortcuts,
  profile-pin, scrollbars, library-settings, player-settings, samples-shelf, editor-web, library-web, going-back,
  timed-choice-pause. Desktop checks it reaches, not judged on this PC: all of them (each app root provides the new
  ports: cyberdeck-desktop, library-desktop, library-per-profile-desktop, profile-export-desktop, profiles-desktop,
  video-desktop). Next: R5.
- R5 done: the story graph's viewport as `projects/useMapViewport.ts`, tested without a UI. It holds the zoom, the pan and
  the press (the view's `let drag` gone): `pressAt`/`dragTo`/`release` (a press moved more than 4 pixels is a drag,
  otherwise `release` gives the box clicked or null for the ground), `wheelAt` and `zoomAround` (clamped 0.15 to 2),
  `bringIntoView` (the box kept 40 pixels inside the edges) and `pressKey` over a table of arrow steps and the + = - −
  zoom keys, saying whether it took the key. The viewport's size comes through `useObservedSize` (now exported by
  stage with `ElementSize`); the first fit to the map's width happens when the size first arrives, in place of
  `onMounted` reading `clientWidth`. StoryGraphView keeps the pointer capture, the wheel point (its rect read on
  the wheel only) and the focus return to the box left (`boxLeft`, a DOM element the view owns). The graph words
  `else`, `else if …`, `if …` are the script's own directive names (`[if: …]`, `[else if: …]`, `[else]`, English in
  every language, as core's storyboard writes them too): syntax, so no message files; a comment says so. No change
  of behaviour. Tests: 1172 (12 new, `mapViewport.test.ts`); typecheck passes; `npx eslint .` 0 errors, 33 warnings
  (none new). Web checks pass (2 run, port offset 61): story-level-graph-blocks, guide-images. Desktop checks it
  reaches, not judged on this PC: cyberdeck-desktop (the editor in the shell). Next: R6.
- R6 done: the tag text editor's logic as `editing/useTagTextEditor.ts`, tested without a UI: the caret and selection read
  from the field, the suggestions (chosen with the arrows, taken with Enter or Tab, closed with Escape, which then stops
  there), `problemOf` with its cache, `caretProblem`, `tagHint`, `accept`, `insertTemplate`, the insert menu, and the keys
  as `pressKey` returning `unused`/`used`/`usedHere` (the view cancels the default, and stops the event for `usedHere`),
  split into the suggestion keys, the page editor's shortcuts and a table of chip keys (Backspace and Delete remove a
  tag whole, the plain arrows step over it). The pieces drawn as a pure `textPieces(value, caret, problemOf)`; the
  templates in `editing/tagTemplates.ts`. The field behind a `TextField` port (`editing/textField.ts`: `read`, `select`,
  `replace`), its browser adapter `platform/browserTextField.ts` created by the view over its template ref and passed
  in; `replace` keeps `document.execCommand` (so undo takes a change back) with `setRangeText` and an input event when
  the browser refuses. The view keeps placing the suggestions under the caret marker and syncing the layer's scroll,
  after each refresh through the presenter's `caretRefreshed`. `completionAt` split per context: the directive list,
  then a `Map` from directive name to its completer (closing names, next words, gauge with its maximum and its look,
  shown lists, set and unset, conditions, enter/exit/move), a character's pictures and `flip` for any other name; 48
  table cases covering each context were added before the split, and a throwaway comparison of the old and new
  function over about 33,000 generated inputs in both languages found no difference. No change of behaviour. Tests:
  1232 (60 new: the table in `tagText.test.ts`, `tagTextEditor.test.ts`); typecheck passes; `npx eslint .` 0 errors,
  30 warnings (33 before: TagTextEditor's size and `onKeydown`, `completionAt` gone). Web checks pass (10 run, port
  offset 71): chips, page-edit, storyboard-editing, definitions, tree, editor-web, text-view, title-cards,
  story-level-graph-blocks, guide-images. Desktop checks it reaches, not judged on this PC: cyberdeck-desktop (the
  editor in the shell). Next: R7.
- R7 done: the storyboard's labels as `projects/storyboard/useStoryboardLabels.ts`, tested without a UI: `branchColor` (with
  `BRANCH_COLORS`), the speaker, decision and value names, `conditionText`, `stagingOf`, and `namesInView` as rows ready to
  draw (kind, id, name, uses with the memory or counter prefix). The drag's translation from browser events (the lane
  under the pointer through `closest('[data-lane]')`, the element's rect, the text carried) as `browserStoryboardDrag` in
  `platform/browserStoryboardScreen.ts`. StoryboardTab's template split into `StoryboardToolbar.vue` (the block limit
  through `v-model`), `StoryboardInspector.vue` (the panel, with slots for the question and the edit),
  `StoryboardEditorPanel.vue` (the page edit, keeping the `.edit` class the screen adapter reads) and
  `StoryboardTextView.vue`; each child exposes `focus` for the screen's `focusEditor`. The Text view's opening and revert
  as `useStoryboardTextView`, composed by `useStoryboardEditing` (same commands for the view). StoryboardGrid's card
  content as `StoryboardCard.vue` (a fragment, so the frame still lays out its parts). StoryboardTab 931 → 454 lines,
  StoryboardGrid 504 → 333. No change of behaviour. Tests: 1237 (5 new: `storyboardLabels.test.ts`, the Text view on
  a block opened); typecheck passes; `npx eslint .` 0 errors, 27 warnings (30 before: StoryboardTab, StoryboardGrid and
  `useStoryboardEditing` sizes gone). Web checks pass (29 run, port offset 81): author-css, chapter-conditions, chips,
  counters-voice-video, definitions, docx, editor-web, french, guide-images, map, option-conditions, page-edit,
  preview-from, scenes, shortcuts, split-web, storyboard, storyboard-choice-card, storyboard-editing,
  storyboard-endings, storyboard-grid, storyboard-loops, storyboard-scenes, story-level-graph-blocks, text, text-view,
  tree, tree-nested, without-text. Desktop checks it reaches, not judged on this PC: cyberdeck-desktop (the editor in
  the shell). Next: R8.
- R7 follow-up done: the ending and unreachable marks as `StoryboardMark.vue`, shared by StoryboardGrid and StoryboardCard;
  the page problems list as `PageProblems.vue` (a `size` prop), shared by the editor panel and the Text view; the
  toolbar's chapter picker bound to `pickedId ?? chapterId`, so it returns to the board's chapter by re-rendering, and
  the scenes check now asserts it stays there while an unsaved page is asked about. No change of behaviour. Tests: 1237;
  typecheck passes; `npx eslint .` 27 warnings. Web checks pass (port offset 85): page-edit, scenes, storyboard,
  storyboard-editing, storyboard-endings, storyboard-grid, text-view. Next: R8.
- R8 done: LibraryView's screen as `platform/browserLibraryScreen.ts` (`createBrowserLibraryScreen` over the elements the
  grid and panel expose: the focus, and the grid's columns through `getComputedStyle`; `followLinkTo` for the progress
  file's link, made as it is followed). `useSampleShelf` now installs (`installSample` moved into `sampleShelf.ts`, away
  from the `virtual:samples` list), reads `about` to tell a host and ask it for a new version, and words its report as
  `shownReport`; `useLibraryGames` words its status and problem as `statusText` and `problemText`. The template split into
  `LibraryHeader.vue`, `LibraryGameGrid.vue` (the cards, the panel through a slot), `LibraryGamePanel.vue`, with
  `LibraryQuestion.vue` (a question and its Cancel, also the erase-all question), `ActionRow.vue`, `GameName.vue` (the
  name and its release) and `SectionTitle.vue`, so that each shared style has one definition. LibraryView 877 → 432
  lines. `readProfileFile` split into `validDescription` (validate), `decodedGames` and `decodedSaves` (decode) and
  `keptValues` (what the page keeps, which `apply` in `createProfileTransfer` writes); a test of each refusal reason and
  one of what is left out were added before the split and pass unchanged. No change of behaviour. Tests: 1241 (4 new:
  each refusal of a profile file, what a profile file leaves out, the shelf's older archive and failed install); the
  shelf's tests rewritten over the new dependencies. Typecheck passes; `npx eslint .` 0 errors, 25 warnings (27 before:
  LibraryView's size and `readProfileFile`'s complexity gone). Web checks pass (31 run, port offset 91): app-look,
  editor-web, end-new-game, french, game-mode, game-settings, guide-images, illustrations, languages, library-erase,
  library-grid, library-header, library-per-profile, library-settings, library-web, map, map-keyboard, no-going-back,
  online, partial-game, plain-prose, preview-map, profile-export, profile-pin, profiles-web, progress-file, samples-shelf,
  saves, split-web, time-away, touch. Desktop checks it reaches, not judged on this PC: library-desktop,
  library-per-profile-desktop, profile-export-desktop, profiles-desktop. Next: R9.
- R8b done. LibraryView's toolbar fields and drop go through `browserLibraryScreen`: `takePickedFiles` reads a file
  field's pick and empties it (the field keeps the focus, so a key renewing it was not used), `droppedFiles` reads a drop.
  `ActionRow.vue` and `LibraryQuestion.vue` moved to `datajack/src/components/`, the latter as `ConfirmationQuestion.vue`
  with its Cancel label as a prop; ActionRow gained `end` and `stacked` for PinDialog, and the question leaves its space
  above only when something is above it. ProfilesView (its actions and remove question) and PinDialog (its choice and
  Cancel rows) use them, their own `.actions` and `.confirmation` styles gone. No change of behaviour; the profile row's
  actions now share the library's spacing (12px above, 8px between wrapped lines, from 8px and 4px). Tests: 1241.
  Typecheck passes; `npx eslint .` 0 errors, 25 warnings. Web checks pass (31 run, port offset 95), the same list as R8.
  Desktop checks it reaches, not judged on this PC: library-desktop, library-per-profile-desktop, profile-export-desktop,
  profiles-desktop. Next: R9.
- R9 done. The look shown through a `ShowLook` port: `appLook.ts` is pure (`shownLook` gives the custom properties, the
  preset's name or `custom`, and the theme colour; `lookContrasts` the text, accent and border contrasts and whether to
  warn of them), `platform/browserLook.ts` (`createBrowserShowLook`) sets them on the root and the `theme-color` meta, and
  `AppPage` carries it as `showLook` (its `root` stays for the language). The Storage-backed store moved to
  `look/appLookStore.ts` (with `isKept`), same key and format. `appLookState.ts` exposes a readonly `look` and `custom`,
  `preset`, `contrasts`, and the commands `change`, `changeCorner`, `pickPreset` (a preset or `custom`) and
  `refreshContrasts`, which show and schedule the write themselves (no watch on the look; the keys' watch stays);
  `useAppLook` throws outside the application. AppLookButton only renders and forwards, its contrast warnings now in
  `lookContrasts`. No change of behaviour. Tests: 1251 (10 new: the look shown, the contrast warnings, the store's
  `isKept` and stored format, the state's showing at once, own look kept beside a preset, the custom look read back, a
  corner changed, no custom to pick, contrasts refreshed on demand, keys changing, the missing provider). Typecheck
  passes; `npx eslint .` 0 errors, 25 warnings. Web checks pass (port offset 101): app-look, library-grid,
  library-per-profile, looks-auto-saves, profiles-web, scrollbars. Desktop checks it reaches (every app start shows the
  look), not judged on this PC: cyberdeck-desktop, library-desktop, library-per-profile-desktop, profile-export-desktop,
  profiles-desktop, video-desktop. Next: R10.
- R9b done. The document's language shown through `AppPage.showLanguage` (the browser adapter in `createBrowserAppPage`
  sets the root element's `lang`); both `App.vue` files call it from their watch, and `AppPage.root` is gone (nothing
  else read it). No change of behaviour. Tests: 1251. Typecheck passes; `npx eslint .` 0 errors, 25 warnings. Web checks
  pass (port offset 111): french, languages, app-look. Desktop checks it reaches (every app start gives the language),
  not judged on this PC: cyberdeck-desktop, library-desktop, library-per-profile-desktop, profile-export-desktop,
  profiles-desktop, video-desktop. Next: R10.
- R10 done. StageView's presentation as `player/useStageView.ts` (`useStageView` over the stage, the catalog, the
  scheduler and the sprites' feet): the background and its placeholder hue (`hueOf`), the characters (depth, upper-body
  and feet placement, facing, mirroring), the pictures turning over on the injected scheduler (timers cancelled with the
  scope), the feet measured once per picture, the transition chosen, the illustration and the silent music's name.
  The entrance and exit keyframes and their `element.animate` hooks stay in the view. StageView 544 → 356 lines. No
  change of behaviour. Tests: 1269 (18 new in `stageView.test.ts`). Typecheck passes; `npx eslint .` 0 errors,
  25 warnings. Web checks pass (port offset 111): animated-picture, animations, app-look, chips, depth, editor-web,
  full-screen-text, illustrations, library-web, looks-auto-saves, minigame-battle, minigame-blackjack,
  names-timed-accessibility, pictures-ready, preview-from, screen-effects, stage-layers, turnover, upper-body. Stage
  exports unchanged. Desktop checks it reaches (a game played), not judged on this PC: cyberdeck-desktop,
  library-desktop, video-desktop. Next: R11.
- R11a done. PlayerView's session as `player/usePlayerSession.ts`: it creates the runtime and the catalog, follows each
  runtime action (`onActed`), starts or resumes once the progress is read (`start`, called on mounting), forwards the
  values an author changes by hand (`changeHeld`), and stops listening to the page as its scope ends (`isLeaving`, which
  the view kept as a variable). `remembered` is read again after each runtime action and each held change, its
  eslint-disable gone; the parts built over the runtime are read through one lazy `parts`. The stage's effects and the
  video go through a `PlayerElementsPort` in the player's surroundings (`platform/browserPlayerElements.ts`:
  `animate`, and `playVideo` with its muted retry), given by both `App.vue` files; the heights were already through
  `useObservedSize`. No change of behaviour. PlayerView 1426 → 1361 lines. Tests: 1282 (13 new: the session's start,
  resume, leaving during the read, leaving, steps, end, remembered, held change; the elements' animation, muted retry
  and refusal). Typecheck passes; `npx eslint .` 0 errors, 25 warnings. Web checks pass (28 run, port offset 121):
  ask-number, auto-choice, clock, counters-voice-video, end-new-game, going-back, grid-inputs-motion, interface-size,
  journal-lasting-forget, map-going-back, menu-buttons, no-going-back, panel-focus, partial-game, plain-prose,
  player-settings, preview-from, preview-map, progress-file, samples-shelf, saves, screen-effects, sounds, state-edit,
  time-away, timed-choice-pause, title-cards, touch. Desktop checks it reaches (a game played, a video), not judged on
  this PC: cyberdeck-desktop, library-desktop, video-desktop. Next: R11b.
- R11b done. PlayerView's template split into components, each with its styles: `QuickMenu.vue` (the menu's buttons
  and ☰, their keys, ☰'s label, and the focus handed to ☰ as the menu folds), `AskForm.vue` (one form for the asked
  name and the asked number, its field focused as it shows), `EndScreen.vue` (the end or the error, the new-game
  question; it exposes `focusQuestion` and `focusAsker` to `useNewGameQuestion`), `StageLayers.vue` (the scene, a slot
  for the gauges, the cover, the flash and the music; it exposes `playEffect`), `VideoScreen.vue` (the video, started
  through the `PlayerElementsPort`), `TitleCard.vue` and `StageNotice.vue`. The look shared across them is defined
  once in `stageLook.css`: `.stage-button` (the end screen's, the question's and the leave buttons) and `.stage-key`
  (the keys beside the menu's and the leave button's names). Class names unchanged; the escape key's name stays in
  PlayerView for R11c. No change of behaviour. PlayerView 1361 → 791 lines (709 counted): still over the limit, as
  its script (the parts' assembly, about 400 counted lines) is over 400 alone; getting under 500 needs that assembly
  out of the view, a task of its own. Tests: 1282. Typecheck passes; `npx eslint .` 0 errors, 25 warnings (PlayerView
  still among them). Web checks pass (34 run, port offset 131): animations, app-look, ask-number, author-css,
  auto-choice, counters-voice-video, end-new-game, french, full-screen-text, game-mode, going-back, grid-inputs-motion,
  interface-size, journal-lasting-forget, map, menu-buttons, names-timed-accessibility, no-going-back, panel-focus,
  partial-game, plain-prose, player-settings, preview-map, samples-shelf, saves, screen-effects, sounds, stage-layers,
  state-edit, styles, time-away, timed-choice-pause, title-cards, touch. Desktop checks it reaches (a game played, its
  end, a video), not judged on this PC: cyberdeck-desktop, library-desktop, video-desktop. Next: R11c.
- R11c done. The key names the stage views showed (Escape in PlayerView, BacklogPanel, SaveLoadPanel, JournalPanel,
  SettingsPanel and MapView, Enter in MapView) as one tested `input/useKeyName.ts` (`keyNameIn` over given locale and
  layout, `useKeyName` over the application's). SaveLoadPanel's dates as a computed `shownSlots`. SettingsPanel's
  percents (volumes, interface and text sizes, text size hint), its instant text, volume changes and its general and
  accessibility resets as a tested `settings/useSettingsPanel.ts` presenter: the template calls no formatting. No change
  of behaviour. Tests: 1291. Typecheck passes; `npx eslint .` 0 errors, 25 warnings. Web checks pass (31 run, port
  offset 141): app-look, counters-voice-video, end-new-game, french, full-screen-text, game-mode, game-settings,
  grid-inputs-motion, interface-size, journal-lasting-forget, languages, library-settings, looks-auto-saves, map,
  map-going-back, map-keyboard, map-lines, map-pages, menu-buttons, names-timed-accessibility, no-going-back,
  panel-focus, partial-game, player-settings, preview-map, samples-shelf, saves, scrollbars, sounds, timed-choice-pause,
  touch. Desktop checks it reaches (a game played, a save in a slot), not judged on this PC: cyberdeck-desktop,
  library-desktop, video-desktop, profiles-desktop. Next: R11d.
- R11d done: PlayerView.vue's script (about 20 composables wired together) moved into a `player/usePlayer.ts` presenter,
  composed of `usePlayerGame` (session, progress, cues, playback, screen, saves, pictures ahead, asked name and number),
  `usePlayerControls` (new-game question, menu folding, map and journal offered, log, grid tiles, input, full screen) and
  its own layout part; the view only passes its props, model, outputs and drawn parts, then renders and forwards. Its
  template computes nothing more: the music volume, the settings scope and the endings line come from the presenter.
  The touch, click, menu and wheel handlers as a tested `input/useStageGestures.ts`, the `closest()` test behind
  `PlayerPagePort.isOnControl` in the browser page adapter. PlayerView is 436 lines, no size warning. No change of
  behaviour. Tests: 1297. Typecheck passes; `npx eslint .` 0 errors, 24 warnings. Web checks pass (37 run, port offset
  151): ask-number, auto-choice, counters-voice-video, end-new-game, full-screen-text, game-mode, game-settings,
  going-back, grid-inputs-motion, interface-size, journal-lasting-forget, library-settings, looks-auto-saves,
  many-options, map, map-going-back, menu-buttons, minigame-minesweeper, minigame-pairs, names-timed-accessibility,
  no-going-back, panel-focus, partial-game, plain-prose, player-settings, preview-map, progress-file, samples-shelf,
  saves, screen-effects, sounds, stage-layers, state-edit, time-away, timed-choice-pause, title-cards, touch. Desktop
  checks it reaches (a game played), not judged on this PC: cyberdeck-desktop, library-desktop, video-desktop,
  profiles-desktop. Next: R12a.
- R11d fix (2026-12-11): the editor's preview offered the choice between a game's own settings and the profile's,
  which only Datajack handles: `hasOwnSettings?: boolean` left out was read by Vue as false, never undefined.
  PlayerView takes `settingsOf?: 'game' | 'profile'` instead (`SettingsOwner` in `player/playerOptions.ts`); Datajack
  passes it. player-settings now checks that the preview offers no such choice (fails without the fix). For the
  next CHANGELOG: the preview's settings no longer offer "this game's own settings". 1297 tests; game-settings,
  player-settings, library-settings pass. Desktop checks reached: library-desktop. Next: R12a.
- R12a done: importText's `readControlDirective` (315 lines, complexity 109) as one handler per directive, in modules
  by family next to `readControl.ts`: `controlDeclarations.ts` (decisions, counters, lists, characters sharing
  pictures, `[shown…]`, commas in values), `controlValues.ts` (set, unset, add, shuffle, take, ask, ask number, gauge),
  `controlChoices.ts` (choice, grid, timeout), `controlBlocks.ts` (if, else, end, loop, break, only if),
  `controlMarks.ts` (play, ending, remember, forget, label, jump), joined in `controlDirectives.ts`'s
  `CONTROL_HANDLERS` (a test checks it names every `CONTROL_DIRECTIVE_NAMES`). Handlers reach the import under way
  through a `ControlContext` (`controlContext.ts`) that TextImporter builds: no handler touches its fields.
  `valuesDeclaredIn` moved into `declaredValues.ts`, `asInTags` into readControl; `readGauge`'s placement words as
  `readGaugeLooks` (complexity under 30). importText.ts is 633 lines, no size warning. No change of behaviour. Before
  splitting, `core/tests/controlDirectives.test.ts` added a table case per directive and per problem (60 tests; invalid
  decision, list, take, shared pictures, grid, asked number and set had none). Identity: a throwaway vitest file, put in
  `core/tests/` for the run only, imported the HEAD copy of `core/src` (extracted with `git archive`) beside the new one
  and compared their JSON over every `docs/sample/**/*.txt`, every `tests/import/*.txt`, and every string literal
  holding a tag in every package's tests (alone and joined per file), 1690 inputs under three option sets (inside a
  loop, French with known values): identical, every control problem code reached. Tests: 1357. Typecheck passes;
  `npx eslint .` 0 errors, 20 warnings. Web checks pass (32 run, port offset 171): editor-web, docx, plain-prose, text,
  split-web, scenes, definitions, languages, french, samples-shelf, samples-new-project, sample-zip, sample-knee-deep,
  sample-page-cuts, styles, chapter-conditions, option-conditions, counters-voice-video, ask-number,
  names-timed-accessibility, grid-inputs-motion, map, page-edit, state-edit, storyboard-loops, storyboard-grid,
  storyboard-endings, minigame-minesweeper, minigame-pairs, minigame-blackjack, minigame-battle,
  journal-lasting-forget. Desktop checks it reaches (a text imported, games built by import), not judged on this PC:
  cyberdeck-desktop, library-desktop, library-per-profile-desktop, video-desktop, profiles-desktop. Next: R12b.
- R12b done: checkReferences (363 lines, complexity 118) as one check per kind. `importer/checkReferences.ts` (153 lines)
  only gathers the names and runs the checks in their former order; `referenceDeclarations.ts` checks decisions,
  counters, counters named like decisions and the clock's counters; `referenceContext.ts` holds a `ReferenceContext`
  (the names gathered, the problems) and the checks of values, places, lists, precision and conditions;
  `referenceNodes.ts` checks a node through a `NODE_CHECKS` table by node type, and tag values;
  `sceneAndStyleReferences.ts` the scenes and styles; `KnownNames` moved into `knownNames.ts`. Tag values are still
  checked against the decisions declared before choices are read, as before. checkDocuments (file 610 lines,
  `node` complexity 39) split in three: `format/documentChecks.ts` (DocumentError and the generic checks),
  `format/storyNodeChecks.ts` (stage commands, conditions, list places and values, and a `STORY_NODES` table, one
  check per node type), `format/checkDocuments.ts` (project and chapter documents, 208 lines). No change of behaviour.
  Before splitting, `core/tests/checkReferences.test.ts` gained a table case per problem the check can raise (48
  cases) and a new `core/tests/checkDocuments.test.ts` one case per node kind read and per refusal of `node` (39).
  Identity: as R12a, a throwaway vitest file in `core/tests/` imported the HEAD copy of `core/src` beside the new one.
  checkReferences over every `docs/sample/**/*.txt` and `tests/import/*.txt` and 1581 string literals holding a tag
  from every package's tests (alone and joined per file), each under three option sets and five sets of known names
  (none, a rich project, everything declared elsewhere, declarations replaced with a value still used, implicit):
  24165 runs, identical JSON, all 26 problem codes reached. Document checks over the chapter and project documents
  stored from each of those texts, the samples' and fixtures' ones also with every field and every object in turn
  replaced by 13 faulty values, and nestings to 70: 624333 runs (584846 refused), identical document or error.
  Tests: 1444. Typecheck passes; `npx eslint .` 0 errors, 15 warnings. Web checks pass (44 run, port offset 181):
  editor-web, docx, plain-prose, text, split-web, scenes, definitions, languages, french, samples-shelf,
  samples-new-project, sample-zip, sample-knee-deep, sample-page-cuts, styles, chapter-conditions, option-conditions,
  counters-voice-video, ask-number, names-timed-accessibility, grid-inputs-motion, map, page-edit, state-edit,
  storyboard-loops, storyboard-grid, storyboard-endings, minigame-minesweeper, minigame-pairs, minigame-blackjack,
  minigame-battle, journal-lasting-forget, library-web, library-erase, library-grid, library-header,
  library-per-profile, project-from-game, turnover, online, profile-export, partial-game, saves. Desktop checks it
  reaches (a text imported, games and backups read), not judged on this PC: cyberdeck-desktop, library-desktop,
  library-per-profile-desktop, video-desktop, profiles-desktop, profile-export-desktop. Next: R12c.
- R12c done (f2a79c0): `parseSave` (complexity 76) in `saves/parseSave.ts` as one check per section of a save (heading,
  page, values, resumption, stage with its characters and gauges, choices) through `isAbsentOr` and `isListOf`;
  `saveData.ts` keeps the format, `toSave` and `stateFromSave`. `archive/gameArchive.ts` (629 lines, now 96) keeps the
  format, its types and paths; `writeGameArchive.ts` (createGameArchive, writeInstalledGameArchive),
  `readGameArchive.ts`, `checkGameManifest.ts` (with `withDocumentPath`), `assetPaths.ts` (archive paths,
  `safeFileName`), `mediaTypes.ts`, `assetsUsedBy.ts`, `playerFormatVersion.ts`. `core/src/jsonValues.ts` holds
  `isRecord`/`isString`, used by parseSave, the document checks, progress, profileFile, sampleShelf and playerSettings
  (exported from core). Tests: a case per field parseSave accepts or refuses, a case per refusal of checkGameManifest,
  createGameArchive's refusals, the scene and chapter file refusals of readGameArchive. Identity: a throwaway vitest file
  compared the HEAD copy of core with the new one, streamed (counts and first mismatches only, mutations sampled to 400
  per value, 120 per archive manifest), under `systemd-run --user --scope -p MemoryMax=6G` and
  `--max-old-space-size=4096`, peak 574 MB: parseSave 82274 runs (68473 refused), createGameArchive 2104 (823 refused),
  checkGameManifest 31594 (29767 refused), readGameArchive 16708 over 124 archives (15421 refused),
  writeInstalledGameArchive 105, playerFormatVersion and assetsUsedBy 59 each: 0 mismatches. Tests: 1571. Typecheck
  passes; `npx eslint .` 0 errors, 13 warnings (11 of them R12d's). Web checks pass (port offset 183): samples-shelf,
  saves, profile-export, sample-zip, partial-game, library-web, project-from-game. For the re-audit:
  `checkGameManifest` and `progress.ts` (points, options, lasting) keep checks that take an array for an object, so
  they do not use `isRecord`; `stage/src/look/appLook.ts` cannot import `@cyberdeck/core` (the build config
  `webBuild.ts` loads it under Node), so it keeps its own check, as does `desktop/src/files.ts`; about 200 JSDoc
  lines in 16 files still sit at 3 spaces (`   *`) after the @stylistic reindent (fixed in saveData.ts and
  writeGameArchive.ts here). Next: R12d.
- R12d done (this commit): the first half of R12d's god functions; the rest is R12e. `interpretStageDirective`
  (complexity 73) as one handler per directive name in `STAGE_HANDLERS` (`stageDirectives.ts`, 123 lines: the
  keywords, the table, the lookup, `closestStageKeyword`), joined from `stageScenery.ts` (bg, music, sound, voice,
  video, illustration), `stageEffects.ts` (transition, shake, flash, fades, tint, wait), `stageModes.ts` (text, clear,
  to be continued, game mode, no going back) and `stageCharacters.ts` (enter, exit, move, and `readExpressionChange`
  for a name that is no keyword, looked up with `Object.hasOwn` so `constructor` stays a character); the types in
  `stageInstruction.ts` (with `StageHandler`), the word readers in `stageWords.ts` (with `ANIMATIONS_BY_DIRECTIVE`),
  the turnover in `pictureTurn.ts` (`DEFAULT_TURN_MS`, `pictureTurnWords`, `readPictureTurn`). exportText's
  `nodes` (70) and `directive` (46) as tables by type: `export/nodeLines.ts` (`NODE_LINES`, writing through a
  `NodeWriting` the TextWriter builds), `export/directiveText.ts` (`DIRECTIVE_TEXTS`), `export/pageText.ts`,
  `export/conditionText.ts`, `export/definitionLines.ts` (definitionLine, globalDefinitionLines, moved out so
  nodeLines needs no cycle; index.ts and definitionEdits import them from there); exportText.ts is 233 lines.
  readDocx's `paragraphsOf` (42) keeps the token loop and skipped elements; `importer/docxReading.ts` holds the
  reading state and `DOCX_ELEMENTS`, one handler per Word element, and decodes entities only where the text is kept,
  as before (a bad code point still throws only there). `StageRegistry.resolve` (37) dispatches to one private
  method per kind that builds more than a literal. JSDoc at 3 spaces fixed in exportText.ts and stageRegistry.ts.
  No change of behaviour. Tests: `stageHandlers.test.ts` (a case per handler and refusal, the table names every
  keyword but `style`, names an object has), `docxReading.test.ts`, `export/exportPieces.test.ts` (a case per
  command and node type), `storing/stageRegistry.test.ts` (a case per instruction kind, `{Decision}` names
  included): 1683 tests in all (core 890). Typecheck passes; `npx eslint .` 0 errors, 8 warnings (6 of them R12e's,
  MapView.vue and SettingsPanel.vue sizes). Identity: a throwaway vitest file in the scratchpad compared a HEAD copy
  of core (`git archive`) with the new one, streamed, under `systemd-run --user --scope -p MemoryMax=6G` and
  `--max-old-space-size=4096`, peak 260 MB, 1 min 46: over every `docs/sample/**/*.txt`, `tests/import/*.txt` and
  the string literals holding a tag in every package's tests (1078 distinct texts), importText 6468 runs (en, fr,
  inside a loop, known names), previewImport + applyImport 1078, exportText 11976 (declared or not, paragraphs as
  written or not, scenes written or only named, two languages), nodesText 10380 (each chapter and each node),
  definitionLine 2877, globalDefinitionLines 499, the exported texts imported again 5000; interpretStageDirective
  1449232 (31 names including `style` and `constructor`, up to three of 43 words, two vocabularies, written text),
  StageRegistry.resolve 460298 of its instructions plus 1333 comparisons of what the registries made; docxToText
  over both fixtures and 40000 seeded random documents (bad entities, skipped elements, stray closings): 0
  mismatches. Web checks pass (42 run, port offset 185): editor-web, docx, plain-prose, text, split-web, scenes,
  definitions, languages, french, samples-shelf, samples-new-project, sample-zip, sample-knee-deep, styles,
  chapter-conditions, option-conditions, counters-voice-video, ask-number, names-timed-accessibility,
  grid-inputs-motion, map, page-edit, state-edit, storyboard-loops, storyboard-grid, storyboard-endings,
  storyboard-editing, minigame-minesweeper, minigame-pairs, minigame-blackjack, minigame-battle,
  journal-lasting-forget, screen-effects, game-mode, no-going-back, turnover, animations, depth, sounds, upper-body,
  project-from-game, text-view. For the re-audit: `StageRegistry` finds entries by a linear scan with
  `normalizeName` on both sides, quadratic when an import names thousands of characters (seen only in the identity
  run's grid, not in real texts). Next: R12e.
- R12e done (this commit): the rest of R12's god functions; core raises no warning. `indexNames` (complexity 49) keeps
  the names and the loop over documents; `project/nameUses.ts` holds the index's types (re-exported by nameIndex), a
  `UseRecorder` per place built by `useRecorders` (shown names, list reads, any value given, tests with `[else]`) and
  `NODE_USES`, one handler per node type. `nameWarnings` (35) as `project/nameWarnings.ts`, one check per name kind
  (`NAME_CHECKS`), the values of a decision apart (`valueWarnings`); index.ts exports it from there.
  `describeStageCommand` (43) as `COMMAND_TEXTS` in `storyboard/stageCommandText.ts`, with `lockText`, `effectText`
  and the placement and animation words; `describeCondition` (31) as `CONDITION_TEXTS` in
  `storyboard/describeCondition.ts`; describeNodes.ts keeps the node descriptions (186 lines). storyboardEntries'
  `layOut` (34) lays out cards, loops and conditions (`layOutCondition`), every other node a marker whose text comes
  from `MARKER_TEXTS` in `storyboard/markerText.ts` (with the `MarkerNode` type). `format/storyFormat.ts` (588 counted
  lines) keeps the documents and nodes; the stage and its files (assets, characters, positions, animations, scenery,
  Framing, StageCommand, PictureTurn) moved to `format/stageFormat.ts`, which storyFormat re-exports so its importers
  keep one entry. JSDoc at 3 spaces fixed in both (36 lines; the rest at 3 spaces sit under `/**` at 2 in unions, as
  they should). No change of behaviour. Tests: `tests/namedProject.ts` (a project naming one of everything),
  `project/nameUses.test.ts` (a case per node type through a logging recorder, the recorder itself),
  `project/nameWarnings.test.ts` (each code and its absence), `storyboard/stageCommandText.test.ts` (each command
  type), `storyboard/describeCondition.test.ts` (each condition type), `storyboard/markerText.test.ts` (each marker
  type): 1806 tests in all (core 1013). Typecheck passes; `npx eslint .` 0 errors, 2 warnings (MapView.vue 630 and
  SettingsPanel.vue 635 counted lines, which no task names yet). Identity: a throwaway vitest file in the scratchpad
  compared a HEAD copy of core with the new one, streamed, under `systemd-run --user --scope -p MemoryMax=6G` and
  `--max-old-space-size=4096`, peak 159 MB, 2 s: over the 1078 texts of R12d's corpus, 711 stored (212 of them
  fragments with import errors stored with the gate lifted), each with its project and with every name list emptied:
  indexNames 1422, nameWarnings 4266 (the story's flow, nothing unreachable, everything unreachable), homeOf 878,
  storyboardEntries 3048, placeLabels 1524, placeDescriber 12752, describeStageCommand 2206, describeCondition 1898,
  lockText 38, effectText 218, core's export names and stage constants: 0 mismatches; all 21 node types, 21 command
  types, 8 condition types, 12 warning codes and 18 kind-role pairs reached. Web checks pass (29 run, port offset
  187): storyboard, storyboard-loops, storyboard-grid, storyboard-endings, storyboard-editing, storyboard-choice-card,
  storyboard-scenes, story-level-graph-blocks, editor-web, definitions, names-timed-accessibility, samples-shelf,
  sample-zip, page-edit, state-edit, text-view, tree, tree-nested, chapter-conditions, counters-voice-video,
  journal-lasting-forget, french, scenes, text, split-web, map, preview-from, without-text, shortcuts. For the
  re-audit: `export * from './stageFormat'` in storyFormat.ts is a deliberate single entry for the format's 79
  importers; MapView.vue and SettingsPanel.vue sizes need a task; 15 core files still hold JSDoc lines at 3 spaces
  (some correctly, under union members). Next: R13.
- R13 done (this commit): checks and tooling. The harness's page gains `checkSoon(name, read, expected, timeout)`, which
  reads a value again until it is the one expected or the time runs out, then records the check; editor-web, fonts,
  illustrations, looks-auto-saves and depth read through it, or wait for the state first (the Cast & files status once
  files are stored, the Import button enabled once the text is read, "The CSS is saved", "Imported", the save's
  notice, the page fully typed before the key that takes over from auto mode), in place of the pauses before each
  read; the pauses left precede actions or screenshots, and looks-auto-saves keeps its 3.5 s showing auto mode stays
  off. `eslint` from `packages/datajack` crashed on `LockIcon.vue` (no `<script>`): `defineConfigWithVueTs` lists
  the Vue files without a TypeScript script, to lift the type-aware rules from them, relative to `process.cwd()`,
  while `files` patterns start at the config's folder, so from a package folder the list matched nothing;
  `configureVueProject({ rootDir: import.meta.dirname })` fixes it (lint passes from the root and from any package).
  Phase B's text records core's allowed runtime (Web globals of browsers and Node 22: `crypto.subtle`, `Blob`,
  `CompressionStream`, `DecompressionStream`, `Response`, `TextEncoder`, `TextDecoder`, and `Intl`). JSDoc aligned to
  its `/**` in 59 files (454 lines at 3 spaces under a `/**` at 4, 21 at 5 under one at 6 or 8, harness.mjs
  included), and the six `//` comments after an opening `{` in eslint.config.mjs, whitespace only (`git diff -w`
  empty for them); a scan finds no block-comment line left off its opener. Tests: 1806 (core 1013), unchanged;
  typecheck passes; `npx eslint .` 0 errors, 2 warnings (MapView.vue, SettingsPanel.vue sizes, R14's). Web checks
  (port offset 189, run three times, the last two after every change): editor-web, fonts, illustrations,
  looks-auto-saves and depth pass each time; fonts, known to fail here, passed all three. Next: R14.
- R14 done (this commit): MapView and SettingsPanel split into parts, each with its styles. The map: `MapHeader.vue` (the
  way out, the story and which map, the endings, the switch, the keys hint), `MapCurves.vue` (the lines and their
  labels) and `MapPointCard.vue` (a point card's chapter, decision, options, values and play button); MapView keeps the
  screen, the scrolling area, the cards' boxes and the strips. The words it worked out (the map's name, the endings
  line, the keys named, the strips, each card's screen-reader label and what it and each option play from) as a tested
  `map/useMapLabels.ts`; the lines' labels with their highlight as `useMapView`'s `curveLabels`. The settings:
  `SettingsGeneral.vue`, `SettingsAccessibility.vue` and `SettingsControls.vue`, drawn in one area keyed by category
  (each opens at its top), over `SettingRange`, `SettingCheck` and `SettingChoices`; they reach the panel's presenter
  through `provideSettingsPanel`/`useProvidedSettingsPanel`. `useSettingsPanel` composes `useRebinding` and owns the
  category, the text speed's slider and label, the auto speed's line, every set of choices as `{ value, label }`, the
  read-aloud hint, the key-positions hint, the notice and the controls' rows. The look the parts share (`.setting`,
  `.setting-name`, `.setting-value`, `.wide-button`, `.add`, `.choice-button`) stays in SettingsPanel through
  `:deep`, at the same specificity as before. No change of behaviour. MapView 713 → 371 lines, SettingsPanel 693 → 272.
  Tests: 1818 (12 new: map labels, curve labels, the panel's choices, speeds, hints, categories, key rows). Typecheck
  passes; `npx eslint .` 0 errors, 0 warnings. Web checks pass (33 run, port offset 191, run twice): app-look,
  counters-voice-video, every-path-options, full-screen-text, game-mode, game-settings, grid-inputs-motion,
  interface-size, journal-lasting-forget, languages, library-settings, looks-auto-saves, map, map-going-back,
  map-keyboard, map-lines, map-pages, menu-buttons, names-timed-accessibility, no-going-back, online, panel-focus,
  partial-game, player-settings, preview-map, profile-export, samples-shelf, saves, scrollbars, sounds, styles,
  timed-choice-pause, touch. Desktop checks it reaches (settings in a game, the map), not judged on this PC:
  library-desktop, profiles-desktop. Next: audit again, the phase A gate.
- G1 done (this commit): the stage's media played through presenters and ports. `StagePicture.vue`'s playback (the
  frames on the scheduler, the rounds, the last frame held, less motion, the picture before kept until the next is
  ready, a stale load let go, the release as it goes) as a tested `player/useStagePicture.ts`, drawing through a
  `PictureCanvasPort` (`drawFrame`) given in the picture surroundings (`browserPictureCanvas` in both `App.vue`); the
  view keeps the canvas ref and renders. `keyframesOf` into `player/stageEffects.ts` as `entranceAnimation` and
  `exitAnimation` (pure, tested), looked up per character by `useStageView`'s `entranceOf`/`exitOf`;
  `PlayerElementsPort.animate` resolves once the animation finishes or is called off, so StageView's entrances and
  exits and StageLayers' shake and flash go through it alone. `MusicPlayer.vue` plays through `playMusic` on the port
  (track kept when it is already set, null pauses, a refused play left for the next track); its volume is bound in
  the template. No change of behaviour. StagePicture 132 → 51 lines, StageView 356 → 323, MusicPlayer 40 → 30.
  Tests: 1834 (16 new: picture playback, less motion, stale and replaced pictures, release, the canvas; entrances and
  exits; the port's finished animation and music). Typecheck passes; `npx eslint .` 0 errors, 0 warnings. Web checks
  pass (25 run, port offset 193): animated-picture, animations, app-look, chips, counters-voice-video, depth,
  full-screen-text, game-mode, grid-inputs-motion, illustrations, library-erase, library-web, looks-auto-saves,
  minigame-battle, panel-focus, pictures-ready, player-settings, preview-from, sample-knee-deep, samples-shelf,
  screen-effects, sounds, stage-layers, turnover, upper-body. Desktop checks it reaches (a game played, the gallery),
  not judged on this PC: cyberdeck-desktop, library-desktop, video-desktop. Next: G2.
- G2 done (this commit): the stage's input decided in presenters. `GridMenu.vue`'s rules (which keys and buttons pick
  or mark a tile on a grid that marks, the long press that marks and swallows its tap, Android's menu event after it,
  the arrows from tile to tile, the tiles' labels, pictures and size) as a tested `player/useGridMenu.ts`; `pressKey`
  answers a `KeyUse` as the map's presenter does, and the view applies it, finds a touched tile's number
  (`tileAt`) and focuses its button. `BacklogPanel.vue`'s keys (Home, End, arrows, Page Up/Down) and its shown lines
  and Tab stop as a tested `player/useBacklogPanel.ts`: `lineToFocus` decides from the line count, the focused
  index, the list's height and each line's top, measured by the view, which focuses and reveals the line; the index
  rule of `stepFocus` is a pure `steppedIndex` beside it. `BacklogLine` is declared in `useBacklogPanel` (part of
  G3's type item, done for this type). `usePlayerGame` takes the picture surroundings, and `usePlayerControls` the
  full-screen toggle, from `usePlayer`, which also names the Escape key, so that both run in a test: a new
  `playerControls.test.ts` plays them over the fake timers (the map offered once a choice is reached or to an author,
  never without a map; opening the map and leaving; `openLog` filling the log; `goBackTo` closing it, or not under a
  lock; the lock's and skipping's notices; the endings line). The fake player surroundings are shared in
  `tests/fakeSurroundings.ts`. No change of behaviour. GridMenu 202 → 157 lines, BacklogPanel 274 → 212,
  usePlayerControls 132 → 135, usePlayerGame 178 → 184. Tests: 1857 (23 new: grid tiles, keys, mouse and fingers;
  the log's lines, Tab stop and keys; the player's map, log and notices). Typecheck passes; `npx eslint .` 0 errors,
  0 warnings. Web checks pass (22 run, port offset 197): end-new-game, game-mode, game-settings, going-back,
  grid-inputs-motion, journal-lasting-forget, map, map-going-back, map-keyboard, menu-buttons, minigame-battle,
  minigame-minesweeper, minigame-pairs, names-timed-accessibility, no-going-back, panel-focus, partial-game,
  player-settings, preview-map, scrollbars, shortcuts, touch. No desktop code or message changed; desktop checks
  it reaches (a game played), not judged on this PC: cyberdeck-desktop, library-desktop. Next: G3.
- G3 done (this commit): the stage's and core's wiring. `MapView.vue` builds its screen through a `mapScreen` factory
  of `PlayerSurroundings` (`createBrowserMapScreen` in both `App.vue`, a map never drawn in `tests/fakeSurroundings.ts`);
  `MapScreenElements` is declared beside `MapScreenPort` in `map/useMapView.ts`. `SlotSummary` is declared in
  `useSaves`, which SaveLoadPanel imports; `KeyUse` moved to `input/keyUse.ts`, shared by `useMapView` and
  `useGridMenu`; `loadedOnce` moved from `components/` to `app/`. In core, `assetsUsedBy` and `unusedNames` walk a
  node's commands with `commandsOf`, and the rule that a grid uses every picture of its character is one
  `gridPicturesOf` beside it in `format/storyFormat.ts` (tested); new tests of both walkers (pages, inline commands,
  stage nodes inside a condition, a grid's unnamed and borrowed pictures, the grid left out) pass on the walkers
  before and after. No change of behaviour. Tests: 1861 (4 new: the grid's pictures, the assets a game carries, the
  names a story leaves out). Typecheck passes; `npx eslint .` 0 errors, 0 warnings. Web checks pass (25 run, port
  offset 201): animated-picture, chips, editor-web, every-path-options, grid-inputs-motion, illustrations,
  library-web, looks-auto-saves, map, map-going-back, map-keyboard, map-lines, map-pages, minigame-battle,
  minigame-blackjack, minigame-minesweeper, minigame-pairs, minigame-virtual-pet, pictures-ready, preview-map,
  project-from-game, sample-knee-deep, sample-zip, samples-shelf, saves. No desktop code or message changed; desktop
  checks it reaches (a game played, the map, a game exported), not judged on this PC: cyberdeck-desktop,
  library-desktop. Next: G4.
- G4 done (this commit): the editor's views through presenters. `StoryGraphView.vue`'s rules (the graph's words, the
  script's own `if`, `else if` and `else` in every language, the lines' paths, the box selected by a click or from the
  keyboard, the panel focused and Esc back to the box, the branch the panel may move, the wheel zooming around the
  viewport's point) as a tested `projects/useStoryGraph.ts` over a `StoryGraphScreen` port;
  `platform/browserStoryGraphScreen.ts` gives the viewport's point, the panel's and the boxes' focus, and
  `browserStoryGraphPointer` reads the box under a pointer, its page point and captures it. The boxes are kept by
  template ref: `renderedElements` takes the kind of element kept (`renderedElements(SVGElement)`), HTML elements
  unless told. `DetailsTab.vue`'s fields, the cover's URL watched from `open.assetUrl`, `save`, `chooseCover`,
  `removeCover` and `measureCover` (given the natural size the view reads) as a tested `projects/useDetailsTab.ts`.
  Templates: `StoryboardCard.vue`'s `shownOptions` words each option's condition and hint once; `StoryboardGrid.vue`'s
  drop on a path entry is `dropOnPathEntry`; the entry ids of a branch and of a block's or loop's end are core's
  `branchEntryId` and `endEntryId` beside `storyboardEntries`, which makes them (tested), and `StoryTree.vue` lists a
  block's branches with their ids through `branchesOf`. No change of behaviour. StoryGraphView 371 → 320 lines,
  DetailsTab 157 → 130. Tests: 1872 (11 new: the graph's words, paths, clicks, keyboard selection, movable branch,
  wheel and keys; the details' fields, cover and cut cover; the storyboard's entry ids). Typecheck passes;
  `npx eslint .` 0 errors, 0 warnings. Web checks pass (24 run, port offset 205): chapter-conditions, editor-erase,
  editor-web, library-erase, library-grid, library-header, library-web, many-options, option-conditions, page-edit,
  profile-pin, samples-new-project, scenes, story-level-graph-blocks, storyboard, storyboard-choice-card,
  storyboard-editing, storyboard-endings, storyboard-grid, storyboard-loops, storyboard-scenes, text-view, tree,
  tree-nested. No desktop code or message changed; desktop checks it reaches (the editor, the library's
  `renderedElements`), not judged on this PC: cyberdeck-desktop, library-desktop. Next: G5.
- G5 done (this commit): the library and the desktop. `GalleryView.vue`'s tiles (seen or locked, the picture's URL),
  `seenCount`, the illustration shown and Escape (closing it, or else the gallery) as a tested
  `library/useGallery.ts`; the view keeps the focus moves. `LibraryView.vue`'s `hasPin` and the `choosePin` flow as a
  tested `library/useLibraryPin.ts`, and the files dragged over the library as `isDraggingOver` and `dragOver` in
  `useLibraryGames`, which a drop resets. `App.vue`'s settings scope and whose settings a game plays with are
  `settingsScope` and `settingsOwner` computeds of `useGameSettings` (`SettingsOwner` exported by the stage). In
  desktop, the write queue the three file stores copied is one tested `createTurnQueue()` in `files.ts`; the folders
  picked in the system dialog and the check of a call (the page's origin first, then the arguments its handler takes,
  with the same errors) are a pure, tested `channelCalls.ts` (`createPickedFolders`, `checkCall`), which
  `secureApp.ts` wires; both `main.ts` type their handlers with one `ChannelHandlers<Channels>` from
  `@cyberdeck/desktop/app`. `profileFiles.ts` reads the profile list and saves through `readOptional` and names an
  unreadable list after the injected `now`. Cyberdeck's folder picker is titled in the editor's language as
  Datajack's is (« Où conserver les projets »): the page sends its locale with `projects:chooseFolder`, and both
  shells pick the title through `inDialogLanguage` (`@cyberdeck/desktop/dialogLanguage`, which also gives the
  bridges `DialogLanguage`). No other change of behaviour. GalleryView 206 → 193 lines, LibraryView 424 → 415,
  profileFiles 353 → 332, secureApp 236 → 234. Tests: 1891 (19 new: the turn queue, picked folders, calls checked,
  dialog language; the gallery's tiles, count and keys; the PIN button; dragging over the library; the settings'
  scope and owner). Typecheck passes; `npx eslint .` 0 errors, 0 warnings. Web checks pass (12 run, port
  offset 209): editor-web, game-settings, illustrations, library-erase, library-grid, library-header,
  library-per-profile, library-settings, library-web, player-settings, profile-pin, samples-shelf. Desktop code
  changed (the shell's channel checks, the file stores, the folder picker); desktop checks it reaches, not judged on
  this PC: cyberdeck-desktop, library-desktop, library-per-profile-desktop, profile-export-desktop, profiles-desktop,
  video-desktop. Next: the gate audit again.
- H1 done (this commit): stage presenters left in views. `ChoiceMenu.vue`'s arming delay, compact layout,
  `columnsBelow`, the time bar's style, `waitedOptionId`, picking once armed, the arrow keys and the page's key
  listening as a tested `player/useChoiceMenu.ts` over the scheduler and `page.listenToInputs`, started by the view's
  `onMounted` and stopped with the scope (no module `let`s left); the view keeps its refs, `onWheel` and the focus
  move (`stepOptionFocus` through `stepFocus`). `StatePanel.vue`'s rows as a tested `player/useStatePanel.ts`: decision,
  counter, name, memory and ending rows with their words ready (`shown`, `isNone`, `chosenValueId`, `isTyped`,
  `isRefused`), the memories held and endings seen as one list each, and `changeCounter`, `chooseValue`, `toggleValue`
  (given the row). `JournalPanel.vue`'s `journalOf`, `isEmpty` and the endings' heading as a tested
  `player/useJournalPanel.ts`. No change of behaviour. ChoiceMenu 277 → 221 lines, StatePanel 357 → 322. Tests: 1908
  (17 new: the choice menu's arming, layout, timed option, keys and listening; the state panel's rows and changes;
  the journal). Typecheck passes; `npm run lint` 0 warnings. Web checks pass (14 run, port offset 7): auto-choice,
  chapter-conditions, counters-voice-video, every-path-options, going-back, journal-lasting-forget, many-options,
  names-timed-accessibility, no-going-back, option-conditions, panel-focus, state-edit, timed-choice-pause, touch.
  For the next audit: StatePanel's name, memory and ending inputs still build their `HeldChange` in the template
  (plain forwarding); `JournalPanel.vue` keeps two doc blocks back to back before `defineProps`. Next: H2.
- H2 done (this commit): stage small view logic. Pure tested helpers: `player/textBoxStyles.ts` (`boxStyle`,
  `plateStyle` over a `PlatePlacement`), `gaugeLayout.ts`'s `gaugeColor`, `gaugePercent` and `gaugeCorners` (with
  `sharesSide`), `player/fullScreenParagraphs.ts` (only the last page typed), `appLook.ts`'s `typedColour` (ColourField),
  bindings' `menuKeys` (QuickMenu's keys as one computed), `input/keyUse.ts`'s `applyKeyUse` (GridMenu and MapView).
  `SlotSummary` carries `savedOn` and `isEnabled` from `useSaves` (a computed over the slots read, dated in the screens'
  language given as `locale`); the music silent during a video is `useCues`' `musicVolume`. `removeSplash` takes the
  document from the composition roots (cyberdeck `main.ts`, datajack `App.vue`). MapView's and JournalPanel's doc
  blocks merged. No change of behaviour. TextBox 189 → 157 lines, GaugePanel 237 → 210, FullScreenText 138 → 125,
  SaveLoadPanel 241 → 227. Tests: 1923 (15 new). Typecheck passes; `npm run lint` 0 warnings. Web checks pass (19 run,
  port offset 7): app-look, counters-voice-video, editor-web, full-screen-text, grid-inputs-motion, interface-size,
  library-web, looks-auto-saves, map, map-keyboard, menu-buttons, minigame-battle, minigame-minesweeper,
  names-timed-accessibility, panel-focus, player-settings, saves, stage-layers, touch. For the next audit: GridMenu's
  `onTileButton` still cancels and stops its event by hand (a pointer, not a key); TextBox's props repeat
  `PlatePlacement`'s docs. Next: H3.
- H3 done (this commit): core. `export/directiveText.ts` writes every command through the storyboard's
  `describeStageCommand` in brackets, but the entrance (`enterWords`: a depth that changes nothing and only the
  picture named `normal` left out, so it imports back); `stageCommandText.ts` exports `placementWords`,
  `animationWords`, `characterName`, `expressionName`, `joined` and `CommandOf` for it (pageText takes `characterName`
  from there), its floating doc comment now on `describeStageCommand`. directiveText 119 → 35 lines. `projectEdits.ts`
  split: `importEdits.ts` (previews, applying, `styleWidthScales`), `importNames.ts` (`knownNamesFor`, `NamePlaces`,
  `ReplacedPart`), `chapterEdits.ts` (adding, removing, moving, renaming, plays, chapter conditions),
  `knownDefinitions.ts` (`refersOnlyToKnownDefinitions` as a `KNOWN_NODES` table over a `KnownDefinitions` reader,
  complexity 29 gone), `characterEdits.ts`, `assetEdits.ts`; projectEdits keeps the project-wide edits (name, details,
  shown); index.ts exports the same names. The storyFormat ↔ lists cycle was real (storyFormat imported `idsReadBy`,
  lists its types): the node walkers (`commandsOf`, `gridPicturesOf`, `innerListsOf`, `mapInnerLists`,
  `flattenStoredNodes`) and `testedIdsIn`/`testedIdsOf` moved to `format/storyNodes.ts` (index.ts re-exports it),
  so storyFormat imports nothing from lists; a script over core's imports (types included) finds no cycle.
  storyFormat 749 → 676 lines. `runtime/runtimeState.ts` holds `RuntimeState`, `RestoreOutcome` and resuming as pure
  functions (`runtimeStateOf`, `resumePointOf`, `resumedSnapshot`); StoryRuntime's `exportState` and `restoreState`
  call them; storyRuntime 497 → 424 code lines (going back stays: it is a few lines over RuntimeHistory). No change of
  behaviour. Tests: 1953 (30 new: `project/knownDefinitions.test.ts`, a case per node type and the conditions;
  `runtime/runtimeState.test.ts`, each outcome). Typecheck passes; `npm run lint` 0 warnings. Identity: a throwaway
  vitest file compared a HEAD copy of core (`git archive`) with the new one, under `systemd-run --user --scope -p
  MemoryMax=6G` and `--max-old-space-size=4096`, peak 260 MB, 3 s: over the samples, `tests/import/*.txt` and the tag
  literals of every package's tests (1273 texts), imported with and without the error gate: applyImport 2546,
  exportText 3184, directiveText and describeStageCommand 2212 each plus 1773 each made up (every placement, facing,
  depth, animation, a character and a picture named `normal`, unknown ids), refersOnlyToKnownDefinitions 12411 (seven
  projects with definitions removed), knownNamesFor and unusedAssetIds 1592, playing (start 1592, exportState 3101,
  restoreState 9303 into the story, the story without its first chapter and without the stop's node: 1762 exact,
  1420 chapterStart, 6119 storyStart): 0 mismatches. Web checks pass (29 run, port offset 7):
  editor-web, docx, plain-prose, text, scenes, definitions, languages, french, samples-shelf, samples-new-project,
  sample-zip, chapter-conditions, option-conditions, saves, progress-file, going-back, stage-layers, storyboard,
  storyboard-editing, project-from-game, illustrations, upper-body, full-screen-text, split-web, text-view, page-edit,
  map, depth, turnover. For the next audit: `InnerList` stays in storyFormat (a type of the documents); the
  projectEdits module comment speaks for all the edit files beside it. Next: H4.
- H4 done (this commit): editor storyboard views. `projects/storyboard/cardText.ts` words a card and the tree's lines,
  pure and tested: `endingMark`, `unreachableMark`, `stagingCount`, `cardOptions` (three lines of options, else two
  and "more options", each condition short and its hint) and `optionsLine`; StoryboardCard keeps a `choiceOptions`
  computed, StoryTree calls them. An option's short condition is the new message `optionIf` (`if …`, « si … »): the
  tree's and the card's hard-coded English "if" now read « si » in French (the block's `◆ if` and `◆ end` stay, the
  script's own words). `storyboard/documentTitle.ts`'s `documentTitle` titles a chapter or scene for
  useStoryboardBoard's `playedFrom` and new `chapterTitle`, storyGraph's boxes and the toolbar's picker. The board
  presenter gives `activeDescendantId`, `isFocusUnreached`, `isEmptySlot` and `addPlace` (first page, empty branch,
  after the focus), worded by storyboardInspector's `addPageLabel`; the tree lists its nodes with their end entry's id
  as one `items` computed. The test harness accepts import warnings (pages never reached), not errors. No other change
  of behaviour. StoryboardCard 278 → 258 lines, StoryTree 337 → 332. Tests: 1962 (9 new in
  `tests/projects/storyboardCardText.test.ts`). Typecheck passes; `npm run lint` 0 warnings. Web checks pass (21 run,
  port offset 7): chapter-conditions, editor-erase, editor-web, french, languages, many-options, option-conditions,
  page-edit, samples-shelf, scenes, storyboard, storyboard-choice-card, storyboard-editing, storyboard-endings,
  storyboard-grid, storyboard-loops, storyboard-scenes, story-level-graph-blocks, text-view, tree, tree-nested. For
  the next audit: `useStoryCards`' `titleOf` and `useStoryLevelInspector`'s `focusedTitle` still word a chapter's
  title themselves (chapters only, and the scene's bare title for renaming); StoryboardTab grew by its five new
  destructured names (454 → 458). Next: H5.
- H5a done (this commit): app view logic outside datajack's library and profiles. `shortcuts/useShortcutsPanel.ts`
  captures a shortcut's new keys over a `ListenToKeys` port (modifiers alone wait, Escape gives up, keys of other
  actions pending until `confirm` or `keepAsItWas`, Escape closing the panel otherwise); `KeyPress` and `ListenToKeys`
  live in `shortcuts.ts`, the views passing `usePageKeys`. `projects/useLanguagePicker.ts` keeps the typed text with
  the code taken (`takeTyped`, `settle`, following the code and the editor's language); `languageNames.ts` has its own
  test. Datajack's `play/useLandscapeOffer.ts` follows full screen over the `FullscreenPort` (now exported as a type
  by stage) and enters then locks; LandscapeOffer keeps the media queries and the focus. `projects/useOpenedProject.ts`
  opens the project and words its failure. `useProjectEditor` gives `startingTab` and follows the project's shortcuts
  over the same key port. No change of behaviour. Tests: 1983 (21 new: shortcutsPanel, languageNames, languagePicker,
  landscapeOffer, openedProject, two in projectEditor). Typecheck passes; `npm run lint` 0 warnings. Web checks pass
  (12 run, port offset 7): shortcuts, panel-focus, languages, french, touch, online, editor-web, storyboard-editing,
  story-level-graph-blocks, storyboard, samples-new-project, project-from-game. For the next audit:
  `useShortcutsPanelKey`'s `ShortcutPress` could take `KeyPress`; the panel's `groups` (words per screen) stay in the
  view. Next: H5b, datajack's `LibraryGamePanel.vue`, `LibraryView.vue` and `ProfilesView.vue` rules into their
  presenters, tested.
- H5b done (this commit): datajack's library and profiles views without their rules. `library/gamePanelText.ts` words
  a game's panel: `chaptersLine` (chapters, then endings reached and illustrations seen, joined by « · »),
  `questionText` (remove, erase, start over) and `startLabel` (play or new game). `useLibraryGames` gives
  `questionFor` (the question a card's panel asks) and `addGameLabel`; `useSampleShelf`'s shelf gives each sample's
  `buttonLabel` (installing, add or update). `useProfilesScreen` gives `canCreate` and `canImport`. No change of
  behaviour. Tests: 1988 (5 new: four in `tests/library/gamePanelText.test.ts`, the shelf's update label; labels,
  `questionFor`, `canCreate` and `canImport` checked in existing tests). Typecheck passes; `npm run lint` 0 warnings.
  Web checks pass (21 run, port offset 7): app-look, end-new-game, game-settings, illustrations, languages,
  library-erase, library-grid, library-header, library-per-profile, library-settings, library-web, online,
  partial-game, profile-export, profile-pin, profiles-web, progress-file, samples-shelf, saves, split-web, time-away.
  Desktop checks reached, not run here: library-desktop, library-per-profile-desktop, profile-export-desktop,
  profiles-desktop. Next: H6.
- H6 done (this commit): injection and leftovers. Datajack's PINs hash through a `PinHasher` port (`randomBytes`,
  `derive`: PBKDF2-SHA-256) given to `createProfileLocks` by App.vue, the browser's Web Crypto version in
  `platform/browserPinHasher.ts`; hashes unchanged (a known vector, PIN 2580 over salt bytes 0 to 15 at 1000 rounds as
  Python's `hashlib` derives it, unlocks before and after, and `set` with those salt bytes writes that hash). One
  `injectProvided` (with `INSIDE_APP`) in `stage/src/app/provided.ts`, exported, used by stage's own ten injections,
  datajack's `usePageTime` and cyberdeck's (whose `provided.ts` keeps `INSIDE_PROJECT`); error messages unchanged.
  `@cyberdeck/desktop/files` gives `ignoreMissing` and `checkJsonObject` (projectFolders, libraryFiles, profileFiles'
  saves and erasing). secureApp's unsaved-changes dialog picks its words through `inDialogLanguage`. StoryTree's
  column comment says only why. H5 leftovers: `ShortcutPress.keys` is a `KeyPress`; `useProfilesScreen` gives
  `fileToSave` (null while exporting) and `canCancelImport`, its remove question a pure `removeQuestionOf` to stay
  under the function size; `gamePanelText`'s `eraseChoices` words LibraryGamePanel's erase buttons; `QuestionAction`
  in `library/questionAction.ts`. No change of behaviour. Tests: 1993 (5 new: the PIN vector and salt, `ignoreMissing`,
  `checkJsonObject`, `eraseChoices`; `fileToSave` and `canCancelImport` in the profiles screen's test). Typecheck
  passes; `npm run lint` 0 warnings. Web checks pass (18 run, port offset 7): app-look, editor-web, interface-size,
  languages, library-erase, library-web, map, online, panel-focus, player-settings, profile-export, profile-pin,
  profiles-web, shortcuts, storyboard, touch, tree, tree-nested. Desktop code changed (files, secureApp, the three
  file stores); desktop checks it reaches, not run here: cyberdeck-desktop, library-desktop,
  library-per-profile-desktop, profile-export-desktop, profiles-desktop, video-desktop. For the next audit: ProfilesView
  still reads `exported.profileId` to place the panel; `useProfilesScreen` sits at the function size limit. H1–H6
  complete. Next: gate audit #5.
- I1 done (this commit): the save picture laid out by a pure, tested `player/stagePictureLayout` (draw steps in stage
  pixels: the empty stage colour, the background covering, sprites fitted, at their depth around their feet, mirrored
  around their centre, farthest first, the illustration, the cover) and `stagePictureUrls` (the images to load);
  `platform/browserStagePictures.ts` only loads those images and replays the steps. One table in
  `player/stageDrawing.ts`: `EMPTY_STAGE_COLOUR`, `SPRITE_MAXIMUM` (StageView's sprite CSS through `v-bind`), `DEPTHS`
  (scale, order, filter; `useStageView` writes its depth styles from it) and `coverColour()` (StageLayers' cover,
  the transition's colour, the picture's cover). No change of behaviour: the same arithmetic in the same order.
  Tests: 2004 (11 new). Typecheck passes; `npm run lint` 0 warnings. Web checks pass (15 run, port offset 7):
  animated-picture, animations, author-css, depth, editor-web, illustrations, library-web, looks-auto-saves,
  pictures-ready, saves, scenes, screen-effects, stage-layers, turnover, upper-body. No desktop code changed. For the
  next audit: the save picture still draws an upper-body sprite as a full-body one and a far character without its
  dimming, as before; a behaviour change for the maintainer to decide. Next: I2.
- I2 done (this commit): stage views' commands and keys. `useStatePanel` gives `changeName`, `toggleMemory`,
  `toggleEnding` (the `HeldChange` objects built there, not in the template) and `pressKey({ code, isInField })`
  returning a `KeyUse` (Escape closes through a `close` dependency and is kept; a field's keys and the scrolling keys
  are `contained`; the rest unused), which StatePanel applies through `applyKeyUse`. `KeyUse` gains `contained`
  (spreading stopped, default left), so a field still types and the panel still scrolls. SettingsScreen's Escape goes
  through a tested `settings/useSettingsScreen` over the page port; that port's `pressKey` returns whether the key was
  taken (a boolean, not a `KeyUse`), so the screen keeps that contract. Shakes and flashes are chosen by a pure
  `stageEffectOf(cue, lessMotion)` in `stageEffects.ts`, called by `useCues` (given `lessMotion` and `animate`);
  StageLayers only exposes `animate(layer, animation)` and lost its `lessMotion` prop; `usePlayer` computes less
  motion before the game (`usePlayerLessMotion`) and hands it to `usePlayerGame`. No change of behaviour. Tests: 2011
  (7 new: the name, memory and ending changes, the panel's keys ×2, the contained key use, the settings screen ×2,
  the effects' layers and less motion in `playerCues.test.ts`). Typecheck passes; `npm run lint` 0 warnings. Web
  checks pass (13 run, port offset 7): app-look, game-settings, grid-inputs-motion, interface-size, library-settings,
  panel-focus, player-settings, profile-export, screen-effects, shortcuts, stage-layers, state-edit,
  story-level-graph-blocks. No desktop code changed. For the next audit: BacklogPanel, JournalPanel, SaveLoadPanel and
  SettingsPanel still call `keepScrollingKeys` on the event; they could return `contained` the same way. Next: I3.
- I3 done (this commit): stage templates. What shows over the stage comes from a tested `player/useShownParts`
  (spread by `usePlayer`): the HUD's page, grid caption, choice, grid, names and numbers asked and gauges, null or empty
  while the HUD is hidden; the grid with its `start` (its counter's number, 1 before it holds one); full-screen text
  with its visible length (whole once the story moved on); the quick menu mounted under an open panel, low over
  full-screen text, and its style; the end screen shown. PlayerView only binds them. `DEFAULT_LOOK_PRESET` in
  `appLook.ts` (the default look and its shades); AppLookButton's swatches, `isDefault`, `isDefaultPreset`,
  `resetToDefault` and the contrast lines (worded, line by line, with `isLow`) from a tested `look/useLookSetting` over
  the app look state. AboutApp and AppLookButton open and close their dialog through one tested `app/useModalDialog`
  (`beforeOpen`, `afterClose`). SaveLoadPanel's title and keys from a tested `player/useSaveLoadPanel`. The backlog,
  journal, save/load and settings panels' presenters give `pressKey` (`scrollingKeyUse` in `useDialogFocus`, which
  replaces `keepScrollingKeys`: `contained` for a scrolling key, else `unused`), applied through `applyKeyUse`;
  useStatePanel uses it too. No change of behaviour. Tests: 2027 (16 new). Typecheck passes; `npm run lint` 0
  warnings. Web checks pass (24 run, port offset 7): app-look, ask-number, end-new-game, full-screen-text, game-mode,
  game-settings, going-back, grid-inputs-motion, interface-size, journal-lasting-forget, library-grid, library-web,
  menu-buttons, minigame-minesweeper, names-timed-accessibility, panel-focus, player-settings, profiles-web, saves,
  scrollbars, state-edit, text, timed-choice-pause, touch. No desktop code changed. For the next audit: `usePlayer`'s
  return stays a long list of names the view takes one by one. Next: I4.
- I4 done (this commit): stage untested logic and core archives. Tests for `useCoveredStage` (fake timers: the old
  stage kept until the fade out covers the screen, the latest stage then, a fade in or a cover without a fade at once,
  the timer cancelled with the scope), `useBackdropClose` (press and click both outside the box, on the dialog
  itself, forgotten after the click) and the scroll edges (`followScrollEdges` over an `ObserveSize`, which
  `useScrollEdges` takes from the new `useObserveSize`). The settings scope comes from `usePlayerControls`, tested.
  One `archive/readArchiveDocument(entries, path, check, refuse)` (entry, JSON, check) for game archives and backups,
  each wording a `DocumentFault` its own way (`gameFault`, `documentArchiveError`; `backupFault`). Backups fail with a
  `BackupError` of typed codes (`notBackup`, `missingChapter`, `missingFile`, `invalidJson`, `invalidDocument`,
  `otherFolder`, `invalidIdentifier`, `otherChapter`, `damagedFile`), worded in English and French by Cyberdeck's
  `errorMessages` through `errorText`, tested. `provideApp` takes `version` and `isDevelopmentServer` in `AppOptions`,
  given by each App.vue; `appVersion.d.ts` only declares `__APP_VERSION__`. No change of behaviour beyond backup
  errors worded in the author's language. Tests: 2044 (17 new). Typecheck passes; `npm run lint` 0 warnings. Web
  checks pass (19 run, port offset 7): app-look, editor-web, game-settings, library-web, many-options, map,
  menu-buttons, online, partial-game, player-settings, profile-pin, profiles-web, project-from-game, sample-zip,
  samples-shelf, screen-effects, scrollbars, shortcuts, stage-layers; app-look failed 4 of its contrast and custom-look
  steps once in the full run (timing, 100 ms pauses) and passed alone twice. Desktop checks the change reaches, not
  run here: cyberdeck-desktop, library-desktop (the App roots' options). For the next audit: ZIP-level `ArchiveError`s
  (not a ZIP, damaged, locked) and game-archive errors still reach Cyberdeck in English, while Datajack words them in
  French in its own `errorMessages.ts`; one shared wording of `ArchiveProblem` (in stage, the app's name as a
  parameter) would serve both. Next: I5.
- I4b done (this commit): archive errors in the author's language. Stage's `i18n/archiveMessages.ts` words every
  `ArchiveProblem` code in English and French through `archiveProblemText(problem, locale, app)`, exported as
  `@cyberdeck/stage/archiveMessages` (the stage index would pull Vue and CSS into the sample build, which runs
  Cyberdeck's `authorError` in Node), the app's name in the locked zip, unknown compression, not-a-game, newer-format
  and newer-player messages; Datajack's `describeError` and Cyberdeck's `errorText` both use it (`'Datajack'`,
  `'Cyberdeck'`), and Datajack's own French wording is gone. Datajack's sentences are word for word what they were;
  Cyberdeck now shows ZIP and game-archive errors in French too, and a locked zip says how to unlock it instead of "… is
  encrypted". The `app-look` check's contrast, custom-look and borders steps wait for their state through `checkSoon`,
  and the stored look is awaited before the reload. Tests: 2048 (4 new). Typecheck passes; `npm run lint` 0 warnings.
  Web checks pass (10 run, port offset 7): app-look, editor-web, french, library-web, partial-game, profile-export,
  profiles-web, project-from-game, sample-zip, samples-shelf; app-look passed four runs (twice in the batch, twice
  alone). Desktop checks the change reaches, not run here: cyberdeck-desktop, library-desktop, profile-export-desktop.
  Next: I5.
- I5 done (this commit): editor storyboard views. The panel's content comes from a tested
  `inspectorContent(focus, wording)` in `storyboardInspector.ts`, a worded tagged union (`page`, `choice`, `definition`,
  `play`, `loop`, `condition`, `note`: headings, speaker, staging, time to pick, option lines, branch pages, the ending
  note, the block keys sentence once); StoryboardInspector's template switches on its kind. `blockTitle` and
  `blockMarks` in `cardText.ts` (a loop never stopping, the routes ending, the pages never reached, in that order):
  StoryboardCard draws its marks in one `v-for` from one computed, and StoryboardGrid's path titles its blocks through
  `blockTitle`. StoryTree draws the rows of a pure tested `treeRows(nodes, sources)` in `storyboard/storyTree.ts`
  (numbers and texts from the storyboard's entries, the branch headers, state classes, colours, staging counts, option
  lines); the "◆ if" / "◆ end" labels stay English. The path's drop rule is `useStoryboardMoves.dropOnPath(entryIndex)`,
  null for the chapter's entry, nothing moving on the level shown, tested; the grid only forwards the entry. No change
  of behaviour. Tests: 2058 (10 new). Typecheck passes; `npm run lint` 0 warnings. Web checks pass (18 run, port
  offset 7): definitions, docx, editor-web, option-conditions, preview-from, scenes, story-level-graph-blocks,
  storyboard, storyboard-choice-card, storyboard-editing, storyboard-endings, storyboard-grid, storyboard-loops,
  storyboard-scenes, text, tree, tree-nested, without-text. No desktop code changed. Next: I6.
- I6 done (this commit): editor other views. The shortcuts' panel lists `groups` (each screen's actions named, with
  their keys as written, then its fixed keys) and words the conflict through `pendingText` (question, "use it for"),
  both from `useShortcutsPanel`, tested. `useProjectEditor` gives `languageForm` (label, button and help of the
  language being picked, by why it is picked) and `backupHelp` (with the backup's size); `useExportTab` gives
  `downloadSize`. One `languageNameOrCode(code, inLanguage)` in core replaces `languageName(…) ?? code` in useImportTab,
  useExportTab, useProjectEditor, useProjectsScreen, useStoryCards, languageNames and Datajack's libraryCards; the
  storyboard's hollow-chapter note is `useStoryboardBoard.hollowNote`, tested. The leave guard is a pure tested
  `leaveGuardOf(hasChanges, ask)` in `projects/unsavedChanges.ts`. Cosmetic: `TAG_TEMPLATES_BY_GROUP` for the tag
  menu; `CastEntry.fileStatus` (`present`, `missing`) as the cast rows' class; presenter labels for the single-choice
  ternaries: `useStoryLevel.renameLabel`, `useStoryboardLabels.toolbarLabels` (the picker's chapter or scene, the text
  view's note; the toolbar takes them as props in place of `blockId`), `useStoryboardEditing.editingHeading` (the
  panel takes `heading` in place of `isInsert`). No change of behaviour. Tests: 2066 (8 new). Typecheck passes;
  `npm run lint` 0 warnings. Web checks pass (24 run, port offset 7): chips, counters-voice-video, definitions, docx,
  editor-erase, editor-web, fonts, french, illustrations, languages, library-header, library-web, page-edit,
  project-from-game, samples-new-project, samples-shelf, scenes, shortcuts, story-level-graph-blocks, storyboard,
  storyboard-editing, storyboard-scenes, text-view, tree. Desktop checks the change reaches, not run here:
  cyberdeck-desktop, library-desktop (the editor views, Datajack's library cards). Next: I7.
- I7 done (this commit): Datajack and shared adapters. Stage's `platform/` gives `transactionRunner(open, failure)` (a
  `TransactionRun` over the opened database), `keysStartingWith(prefix)` and `createObjectUrlCache` (`urlOf`,
  `forget`, `forgetStartingWith`; a file not stored gets `` as before), used by `indexedDbProjectStore` and
  `indexedDbLibraryStorage`; same database names, versions, stores and keys. `profiles/profileFile.ts` keeps the file
  format (374 lines, `SAVE_SLOTS` exported) and `profiles/profileTransfer.ts` holds `createProfileTransfer`; tests split
  to match (`profileTransfer.test.ts`, shared `profileFixtures.ts`). Datajack's look keys come from a tested
  `lookKeysOf(profileId)` in `profileKeys.ts`. `useLandscapeOffer` gives `isTurnRequest` and `offerText` (given the
  wording), `useGallery` gives `escapeKey` (given the locale and the keyboard layout). The desktop-bridge adapters
  (`desktopProjectStore`, `desktopProfileStore`, `desktopLibraryStorage`) and their tests moved to `platform/`. The
  `app-look` check's preset and contrast steps wait for their state through `checkSoon` (failed once in the batch,
  passed alone twice). No change of behaviour. Tests: 2075 (9 new: the object URL cache ×4, the transaction runner ×2,
  `lookKeysOf`, the offer's wording, the gallery's key name). Typecheck passes; `npm run lint` 0 warnings. Web checks
  pass (20 run, port offset 7): app-look, editor-erase, editor-web, illustrations, library-erase, library-grid,
  library-per-profile, library-web, online, partial-game, pictures-ready, profile-export, profile-pin, profiles-web,
  project-from-game, sample-zip, samples-new-project, samples-shelf, saves, touch. Desktop code moved; desktop checks
  it reaches, not run here: cyberdeck-desktop, library-desktop, library-per-profile-desktop, profile-export-desktop,
  profiles-desktop, video-desktop. I1–I7 complete. Next: gate audit #6.
- I8 done (this commit): the save picture draws the stage as the stage draws it, so it shows the game as it will look
  when the save is reloaded (a change of behaviour, for the next CHANGELOG). In `player/stagePictureLayout`: an
  upper-body sprite at its set height, its width following, past the bottom edge, growing around its face when near
  and around the stage's bottom edge otherwise (it was drawn as a full-body one); a far character dimmed (each image
  step carries a CSS `filter` the adapter sets on the canvas); the stage's tint over the empty stage, the background
  and the characters, not the illustration or the cover (it was left out); a nearer or farther character placed as
  the stage's CSS places it, its box moved back by half its width and then scaled around its middle, so a near one
  stands a little left of its `x` and a far one a little right (the picture centred it), and mirrored around its
  drawn middle. Background fit (cover), illustration (cover), cover colour and full-body feet already matched. One
  table in `player/stageDrawing.ts` gains `UPPER_BODY` (height, below), `growthHeight` and `growthOrigin` (from
  spriteFeet's `feetOrigin`; `useStageView` writes every sprite's `transformOrigin` from them) and `tintFilter`
  (StageView binds the tint as `tintStyle` from `useStageView`; its CSS tint rules are gone, the `tint-*` class stays
  on the stage). Maintainer's wording decisions committed in fab7c31: an archive that is no game reads "not a Datajack
  game" whichever app opens it; a game in a newer format says in English, as in French, that it needs a newer
  version. Tests: 2082 (8 new, one moved: the upper body ×2, far dimming, the off-centre depths, the tint over the
  picture, `growthHeight`/`growthOrigin`, `tintFilter`, `tintStyle`). Typecheck passes; `npm run lint` 0 warnings. Web
  checks pass (13 run, port offset 7): animated-picture, animations, author-css, depth, illustrations,
  looks-auto-saves, pictures-ready, saves, scenes, screen-effects, stage-layers, turnover, upper-body; none asserted
  the old picture. No desktop code changed. For the next audit: the live stage itself does not centre a near or far
  character on its `x` (`scale` applies after `transform: translateX(-50%)`), which the picture now copies; centring
  both (`translate: -50%`, the slide animations' keyframes to match) is the maintainer's call. Placeholders (a
  background, character or illustration without a file) are still left out of the picture. Next: gate audit #6.
- Desktop checks fixed: every channel whose handler takes no parameter (Cyberdeck's `projects:folder` and
  `projects:list`, Datajack's `profiles:list`, `library:listAllManifests`, `library:listEarlierManifests`) was refused
  with "Invalid arguments": the shell's argument check counts the handler's `length` as the event plus its parameters,
  and the ESLint passes acb9dd6 (Cyberdeck) and 373778b (Datajack) dropped the unused `_event` from those handlers, so
  their length 0 asked for -1 arguments. Since then the projects screen had no folder and no projects, Datajack no
  profiles or library after a restart. `areChannelArguments` now takes a length of 0 or 1 as no arguments, tested;
  the cyberdeck-desktop check reads the projects folder and the restarted project's name with `checkSoon`. Desktop
  checks run on this PC after all (`DISPLAY=:0`, `CHROME` set to the portable Chromium for those building a game
  first): cyberdeck-desktop, library-desktop, library-per-profile-desktop, profiles-desktop, profile-export-desktop
  and video-desktop pass, so the "other computer" requirement for desktop checks is lifted. 1049 tests.
- I9 done (this commit): sprites stand centred on the x the author gave them at every depth, on the live stage and in
  the save picture. A change of behaviour for the next CHANGELOG: near and far characters in existing games move by
  about an eighth of their width, to the position the author gave. In `StageView.vue`, `.character` centres through
  `translate: -50% 0`, so `scale` grows the centred box around its middle; the slides in `player/stageEffects`
  move `transform` alone (`translateX(±1920px)` to `none`), the depth still scaling them; mirroring (`scaleX(-1)` on
  the picture) and turning (`scaleX` on the turning wrapper) stay inside the centred box; the growth origin from
  `growthOrigin` keeps its horizontal 50%. `player/stagePictureLayout` drops the offset I8 copied (a sprite's left is
  its x less half its drawn width, mirrored around its x). Measured in Chromium (sprites 500 to 800 pixels wide, near
  1.25, far 0.75, full body and upper body, mirrored or not): before, a near sprite's middle stood 62.5 (full body,
  500 wide) and 121.9 (upper body) pixels left of its x, a far one 87.5 and 162.5 right; after, 0 at rest, after the
  slide-in, halfway through a turn and at the start of the slide-out, and halfway through a slide exactly the slide's
  own `transform` times the depth's scale. The depth and upper-body checks now assert each sprite centred on its
  place (`offCentre` in the harness); none asserted the old offset. Tests: 2083 (stageEffects' slide keyframes and the
  picture's depths updated, none new). Typecheck passes; `npm run lint` 0 warnings. Web checks pass (18 run, port
  offset 7): animated-picture, animations, author-css, depth, full-screen-text, illustrations, looks-auto-saves,
  minigame-battle, minigame-blackjack, pictures-ready, preview-from, saves, scenes, screen-effects, stage-layers,
  touch, turnover, upper-body; desktop checks cyberdeck-desktop and video-desktop pass. Left as it was: a slide's
  1920 pixels are scaled by the depth, so a far character at the stage's far edge starts or ends its slide partly on
  the stage. Next: I10, then gate audit #6.
- I10 done (this commit): the name plate stays put at the left by default (`namePlateMotion` defaults to `'fixed'` in
  `stage/src/settings/playerSettings`, place `'left'`). Stored settings write every field, the profile's, a game's
  own (copied from the profile's when first chosen) and the preview's alike, so a player who changed any setting kept
  `"namePlateMotion":"slide"` without choosing it. Settings now carry `namePlateStaysByDefault: true`; read without
  it, a stored `slide` is the old default and the plate stays put, while `jump` and `fixed` (and their place) are
  kept; a `slide` chosen from now on is kept. The one choice lost: a player who had picked "Slides to who speaks"
  back after another choice, indistinguishable from the default. With it, the far-sprite slide I9 left: a slide moves
  `transform` by the stage's width divided by the depth's scale (`DEPTHS`) plus 50 % of the sprite's own width
  (`translateX(calc(±(1920px / scale + 50%)))`), so drawn, every slide crosses the stage's width plus half the
  sprite's drawn width; `useStageView` keeps each character's depth after it leaves, for its way out. Measured in
  Chromium (new check `slides-off-stage`: 800-pixel sprites near, middle and far at 10 % and 90 %, each sliding from
  and out to the farther side): at the start of the slide in and the end of the slide out, every sprite's nearer edge
  is 192 pixels beyond the stage's side at every depth (before, a far one at 90 % sliding left stopped with its right
  edge at 588, on the stage). Checks that picked "Stays put" now pick "Slides to who speaks" or "Jumps to who speaks"
  (game-settings, library-settings, profile-export); full-screen-text checks the plate at the left by default, then
  above the speaker when sliding. Guide and README wording follow (guide.md regenerated with `guide:markdown`; the
  preview screenshot still shows the sliding plate above Marie until `npm run guide:images` is run at the version's
  end). For the next CHANGELOG: the name plate stays put by default; far characters slide in from, and out to, fully
  off the stage. Tests: 2087 (4 new: the plate's default, a former default `slide`, the slide per depth, the depth
  kept for the way out). Typecheck passes; `npm run lint` 0 warnings. Web checks pass (17 run, port offset 7):
  animations, depth, full-screen-text, game-settings, interface-size, library-settings, looks-auto-saves,
  menu-buttons, names-timed-accessibility, player-settings, profile-export, screen-effects, slides-off-stage,
  stage-layers, touch, turnover, upper-body; desktop checks library-per-profile-desktop and cyberdeck-desktop pass.
  I1–I10 complete. Next: gate audit #6.
- Gate audit #6 done (this commit): not clean, tasks J1–J6 recorded above (one storyboard import cycle, views
  changing state outside commands incl. the block page limit bug, two untested presenters, a copied media-type table,
  stage drawing rules and storage adapters). Next: J1.
- J1 done (this commit): the storyboard's shared types (`EditableEntry`, `BlockElement`, `StoryboardView`, `AddPlace`)
  moved from the presenter `useStoryboardBoard.ts` into the model file `storyboard/storyboardTypes.ts`, which
  `cardText.ts` now uses too in place of its own copy of `BlockElement`; `storyboardInspector.ts` declares its own
  `InspectorLabels`, which `useStoryboardLabels` satisfies, so the inspector imports no presenter and the
  cycle is gone (a script over `packages/cyberdeck/src` finds 0 import cycles); `StoryboardInspector.vue`,
  `StoryboardToolbar.vue`, `useStoryboardEditing.ts` and `useStoryboardLabels.ts` import from the new homes. Tests:
  2087. Typecheck passes; `npm run lint` 0 warnings. Web checks pass (9 run, port offset 7): storyboard,
  storyboard-choice-card, storyboard-editing, storyboard-endings, storyboard-grid, storyboard-loops, storyboard-scenes,
  story-level-graph-blocks, panel-focus. Next: J2.
- J2 done (this commit): views change state through commands only. The storyboard panel's handle calls
  `togglePanel()` of `useStoryboardSelection`, which the request from another tab uses too; the board's keys go through
  `selecting.handleAction(action, shift): boolean` (false for no action and for the shortcuts panel's key). The editor
  settings are a store (`settings`, `change(fields)`) whose `change` validates as loading does, so the block page limit
  is taken only as a whole number from 1: `StoryboardToolbar` takes the limit as a prop and emits what is typed, and an
  emptied field (NaN) or 0 no longer reaches the live settings and storage. `useExportTab` forgets the prepared text
  itself when `paragraphsAsWritten` changes, and the radios call `chooseParagraphsAsWritten`. Datajack's open game per
  profile is an `OpenGameMemory` port (`get`/`remember`/`forget`, `library/openGameMemory.ts`) built in `App.vue`.
  Cosmetic: `keysOf` from the shortcut store (which takes the locale), the drag label from `moves.startDrag`,
  `documentStarter` words its titles from `editorMessages`, the graph's text places from `boxTexts` in `storyGraph.ts`
  (`drawnBoxes` in `useStoryGraph`), and `StoryboardCard`'s symbol and text choices from `cardText.ts` (`symbol`,
  `collapsedTitle`, `entryLine`). For the next CHANGELOG: emptying the storyboard's block page limit, or setting it
  to 0, no longer breaks the grid's blocks or the stored settings. Tests: 2094 (7 new: settings validation incl. empty
  and 0, shortcut keys per locale, togglePanel and handleAction, the text download forgotten, cardText, boxTexts,
  OpenGameMemory). Typecheck passes; `npm run lint` 0 warnings. Web checks pass (20 run, port offset 7): editor-web
  (stopped once at the Details tab under load, passed alone), library-erase, library-grid, library-header,
  library-per-profile, library-web, panel-focus, scenes, shortcuts, story-level-graph-blocks, storyboard,
  storyboard-choice-card, storyboard-editing, storyboard-endings, storyboard-grid, storyboard-loops, storyboard-scenes,
  text-view, tree, tree-nested; desktop checks library-desktop and library-per-profile-desktop pass. Next: J3.
- J3 done (this commit): tests for the two untested presenters, no production change. `foldedSections.test.ts`
  (cyberdeck): every kind shown and folded at first, `showKind` shows one kind alone and opens its section, `'all'`
  brings the others back with their sections as they were, `toggleSection` opens and folds one section alone, and a
  kind shown that disappears falls back to `'all'` and comes back once present again. `nameAndFolder.test.ts`
  (datajack): the default folder follows the name typed (the empty name looked up first), an answer for an older name
  is dropped, the pick asks in the player's language and keeps the folder picked, and a cancelled pick keeps the
  folder. Tests: 2102 (8 new). Typecheck passes; `npm run lint` 0 warnings. Next: J4.
- J4 done (this commit): core exports `@cyberdeck/core/mediaTypes` (`src/archive/mediaTypes.ts`), as it exports
  `addresses`; `datajack/electron/libraryFiles.ts` imports `MEDIA_TYPES_BY_EXTENSION` from it instead of carrying a
  copy, and `libraryFiles.test.ts` drops the check that kept the two equal. Tests: 2102. Typecheck passes;
  `npm run lint` 0 warnings; desktop checks library-desktop and library-per-profile-desktop pass (Electron build
  included). Next: J5.
- J5 done (this commit): `isUpperBody(catalog, characterId)` and `isDrawnMirrored(onStage, catalog)` in
  `player/stageDrawing.ts`, used by `useStageView`, `stagePictureLayout` and `usePicturesAhead`. `useStageView` gives
  each character's `placeholderLabel` (`name · expression`) and `initial` beside its `pictureName`, and the stage's
  `tintClass`, which `StageView.vue` shows as they are. `StageLayers.vue` takes `coverStyle(stage)` and
  `musicUrlOf(stage, catalog)` from `player/stageLayers.ts` (the silent music name uses it too). Cosmetic:
  `ColourField.vue` keeps what is typed through `look/useColourField` (`pick`, `type`, `leave`); `renderedElements`
  takes the kind of element kept, `HTMLElement` passed by its seven callers, and is tested with stand-in classes; the
  save picture loads its images with `Promise.all`, and `createBrowserStagePictures` keeps one game's images, let go
  when another game's catalog comes; `browserPictures` makes its images in one `browserImage`. Behaviour unchanged
  apart from the image cache's lifetime. Tests: 2114 (12 new: isUpperBody, isDrawnMirrored ×2, coverStyle,
  musicUrlOf, tintClass, useColourField ×4, renderedElements ×2). Typecheck passes; `npm run lint` 0 warnings. Web
  checks pass (23 run, port offset 7): animations (stopped once at `.viewport .text` under load, passed alone),
  app-look, chips, depth, editor-web, illustrations, library-grid, library-header, library-web, looks-auto-saves,
  panel-focus, pictures-ready, player-settings, saves, screen-effects, slides-off-stage, sounds, stage-layers,
  story-level-graph-blocks, storyboard, storyboard-grid, turnover, upper-body. Next: J6.
- J6 done (this commit): the stage's storage adapters sit in `platform/`: `storedValues.ts`, `appLookStore.ts`, and
  `createStorageSaveStore` and `createStorageSettingsStore` in `storageSaveStore.ts` and `storageSettingsStore.ts`;
  `saveStore.ts` keeps the `SaveStore` port, the slots and `slotsErased`, `playerSettings.ts` the parsing. Refused
  storage around removals is caught once, in `removeStored` and `removeStoredStartingWith` (beside
  `storageKeysStartingWith`, moved there from `saveStore.ts`), which both stores use; `index.ts`, `i18n/locale.ts`,
  `look/appLookState.ts` and the tests import from the new homes (other packages through `@cyberdeck/stage`,
  unchanged). Cosmetic: core's `isOneOf(list, value): value is T` (`src/isOneOf.ts`, exported from the index and as
  `@cyberdeck/core/isOneOf`, which `look/appLook.ts` uses since the web build's config loads that file in Node) takes
  the place of the 16 `(LIST as readonly unknown[]).includes(value)` casts in core and stage, and of the casts after
  them. Behaviour unchanged. Tests: 2118 (4 new: isOneOf ×2, removeStored and its prefix form ×2). Typecheck passes;
  `npm run lint` 0 warnings. Web checks pass (18 run, port offset 7): app-look, author-css, counters-voice-video,
  game-settings, interface-size, languages, library-erase, library-settings, looks-auto-saves, menu-buttons,
  player-settings, profile-export, profile-pin, profiles-web, progress-file, samples-shelf, saves, screen-effects.
  J1–J6 complete. Next: gate audit #7.
- Gate audit #7 done (this commit): not clean, tasks K1–K4 recorded above (stage presenters importing platform
  stores, Datajack profile storage without the refused-storage helpers, storyboard and library presenter wiring in
  the view and copied by the test harnesses, untested presenter logic). Next: K1.
- K1 done (this commit): the stage's inner layers import nothing from `platform/`; its stores stay there
  and are given. `look/appLookState.ts` holds the `KeptLook` record and an `AppLookStore` port, and its
  `AppLookSurroundings` take a `lookStore(key)`; `AppPage` carries it (`createBrowserAppPage` builds it from
  `createAppLookStore` and `localStorage`) and `provideApp` passes it on. `i18n/locale.ts` holds a `LanguageChoiceStore`
  port (`isKept`, `read`, `write`) in place of `readLanguageChoice`/`writeLanguageChoice`; its browser adapter is
  `platform/storageLanguageChoices.ts` `createStorageLanguageChoices(getStorage)`, exported from the index and given by
  the Cyberdeck and Datajack roots (`App.vue`) to their `createLanguageChoice(store, …)`; Datajack's profile check uses
  `store.isKept` (desktop has no caller). Cosmetic: `look/appLook.css` is imported in `stage/src/index.ts` beside the
  other stylesheets; core's `documentLabel` is private to `project/nameIndex.ts`. Behaviour unchanged. Tests: 2121 (3
  new: the storage language choices read back, unspoken and refusing; Cyberdeck's language choice tested with a
  stand-in store). Typecheck passes; `npm run lint` 0 warnings. Web checks pass (14 run, port offset 7): app-look,
  editor-web, french, game-settings, interface-size, languages, library-header, library-per-profile, library-settings,
  looks-auto-saves, menu-buttons, player-settings, profiles-web, samples-shelf; desktop checks pass: cyberdeck-desktop,
  library-per-profile-desktop, profiles-desktop. Next: K2.
- K2 done (this commit): Datajack's profile storage goes through the stage's refused-storage helpers.
  `profiles/profileTransfer.ts` reads the settings, game settings, look and language through `readStoredText`;
  `writeKept` writes through `writeStoredText` (the game settings too) and removes through `removeStored`, a refused
  write throwing `ProfileFileError` `settingsNotWritten`; `forgetKept` removes through `removeStored` and
  `removeStoredStartingWith(storage, gameSettingsKey(id, ''))`; `profileLocks.ts` `remove` through `removeStored`.
  A storage refusing removals lets a profile's removal finish, so the profiles screen closes the
  question and lists the profiles left. Cosmetic: the transfer takes App's `sampleRecord` (`samples` option) in place
  of building its own. User-visible (for the CHANGELOG): an import whose settings the page's storage refuses is rolled
  back with "The profile’s settings could not be written." / « Les réglages du profil n’ont pas pu être
  enregistrés. » in place of the browser's raw error text. Tests: 2126 (5 new: import refused settings, export with
  refused reads, removal with refused removals, the lock's removal refused, the profiles screen's removal refused).
  Typecheck passes; `npm run lint` 0 warnings. Web checks pass (7 run, port offset 7): game-settings, languages,
  library-per-profile, profile-export, profile-pin, profiles-web, samples-shelf; desktop checks pass:
  profile-export-desktop, profiles-desktop. Follow-up (second commit): the lock's own write goes through
  `writeStoredJson` too; a refused write throws `PinNotKeptError` from `set`, `check` and `restore`. The PIN dialog
  shows its worded `failed` message for `set` and `check`, as before; `check` keeps failing loudly, right PIN
  included, since a wrong PIN left uncounted would skip the wait, and the profile-pin check asks for that message. On
  import a refused `restore` rolls back with `ProfileFileError` `pinNotWritten`, never an unlocked profile:
  "The profile’s PIN could not be written." / « Le code secret du profil n’a pas pu être enregistré. » (user-visible,
  for the CHANGELOG). Tests: 2129 (3 new: the PIN dialog with a refusing storage, `restore` refused, import with the
  PIN refused); typecheck passes; lint 0 warnings; web checks profile-export, profile-pin, profiles-web, samples-shelf
  and desktop checks profiles-desktop, profile-export-desktop pass. Next: K3.
- K3 done (this commit): the storyboard and library screens compose their presenters outside the view.
  `projects/storyboard/useStoryboardTab.ts` builds the board, editing, moves, selection and labels from one set of
  dependencies (the model, the navigation, `previewFrom`, the screen, the shortcuts, the storyboard and common
  messages), merges their message objects, and turns the keys pressed on the board into their action (`pressKey`,
  from `actionFor`); `StoryboardTab.vue` and `tests/projects/storyboardHarness.ts` both call it (the harness now gives
  the labels too, so `storyboardLabels.test.ts` drops its own wiring). Datajack's `library/useLibraryScreen.ts`
  builds the games, the PIN button, the panel and the sample shelf, with the map-or-gallery branch going to
  `showMap`/`showGallery`, which `LibraryView.vue` turns into its `map` and `gallery` emits; `libraryHarness.ts` calls
  it. Cosmetic: the space before the lane's ending mark is in the `laneEnds` message (`' · ★ ends'`) in place of a
  template literal in `StoryboardGrid.vue` (the plan named `StoryLevel.vue`; the template is the grid's). Behaviour
  unchanged. Tests: 2133 (4 new: the storyboard tab's keys, run and left to the page; the library screen's map and
  gallery, and the PIN dialog telling in the status line). Typecheck passes; `npm run lint` 0 warnings. Web checks pass
  (16 run, port offset 7): editor-web (one flaky run, passed alone), library-erase, library-grid, library-header,
  library-per-profile, library-settings, library-web, samples-shelf, story-level-graph-blocks, storyboard,
  storyboard-choice-card, storyboard-editing, storyboard-endings, storyboard-grid, storyboard-loops, storyboard-scenes;
  desktop checks pass: cyberdeck-desktop, library-desktop. Next: K4.
- K4 done (this commit): tests for the presenter logic left untested. `storyboardSelection.test.ts`: the selection
  moved down or up goes to the place of the element in the row below or above, after it in the same list and before it
  in another branch, into an empty branch at its start, and nowhere when no row is below. `storyLevel.test.ts`: the
  focused card's summary (its pages with the file and day it was imported from, written in Cyberdeck, hollow in the
  language shown), the warning before removing a scene that chapters play, and only then, and a condition applied to
  the focused chapter alone (refused with a problem, played always when blank). Datajack `profilesScreen.test.ts`:
  changing a profile's save folder asks for its PIN first, does nothing when cancelled, says the folder with the saves
  moved and kept when there are any, and refuses a folder another profile saves in; `projectsScreen.test.ts`: the
  projects' folder chosen lists what it holds and says so, cancelled or with no folder to choose does nothing, and an
  error is told. Cosmetic: the orphaned duplicate doc comment above `useStoryboardSelection.handleAction` removed. No
  bug found in the presenters. Noticed, left open for the maintainer: a chapter added empty in the project's first
  language is stored hollow (`withTextOf` with nothing stored, no pages), so the story level calls it "Not written in
  English yet" until its first page. Tests: 2142 (9 new); typecheck passes; `npm run lint` 0 warnings; no web checks
  (tests only). K1–K4 complete. Next: gate audit #8.
- Hollow-chapter fix after K4 (this commit): a chapter added empty in the project's first language is no longer
  stored hollow; `withTextOf` marks a chapter new to the story hollow only when it is begun in another language, as
  its doc comment and `OpenProject.addEmptyDocument` say. Behaviour change, for the next CHANGELOG: such a chapter no
  longer shows "Not written in English yet" before its first page (projects saved before keep the mark until a page is
  added). Tests: 2143 (1 new in core `languages.test.ts`); typecheck passes; `npm run lint` 0 warnings. Web checks
  pass (port offset 7): editor-web, story-level-graph-blocks, split-web, languages, looks-auto-saves, state-edit.
  Next: gate audit #8.
- Gate audit #8 done (this commit): not clean, tasks L1–L5 recorded above (desktop `eraseGameSlots` leaves its game id
  unchecked when no slot is given, progress record and story analysis in one file with illustrations seen untested,
  library PIN wiring in the view and a raw profile-list write, a view combining two storyboard commands, stage
  timer ports causing folder loops). Next: L1.
- L1 done (this commit): desktop `ProfileFiles.eraseGameSlots` checks its game id with `checkedSegment` before
  anything else and refuses slots that are not a list of strings, so an empty slot list no longer lets `'..'` reach
  `rmdir`; `saveFilePath` checks game and slot through `checkedSegment` (a non-string refused too). Tests: 2144 (1 new
  in `profileFiles.test.ts`, plus `eraseGameSlots(id, '..', [])` refused); typecheck passes; `npm run lint` 0 warnings.
  Desktop checks pass (port offset 7): profiles-desktop, profile-export-desktop, library-per-profile-desktop.
  Next: L2.
- L2 done (this commit): core `progress/progress.ts` keeps the progress record (record, keys, merge, parse); the story
  dataflow analysis (`ValueRead`, `valueReads`, `decisionsTestedFrom`, `choicesOf` and their caches) moves to
  `progress/testedValues.ts`, imported by `progress.ts`, `playing.ts`, `progressMap.ts` and `index.ts` (exports
  unchanged). Illustrations seen are tested: `recordIllustrationSeen` (recorded once, null ignored, same object when
  unchanged), `mergeProgress` joining `illustrationIds`, `parseProgress` dropping non-strings, and in stage
  `playerSaves.test.ts` a page with an illustration ending in the kept progress. Tests: 2147 (3 new); typecheck
  passes; `npm run lint` 0 warnings. Web checks pass (port offset 7): illustrations, map, map-lines, map-pages, progress-file,
  preview-map, saves, samples-shelf, library-erase.
  Next: L3.
- L3 done (this commit): Datajack `useLibraryScreen` takes the profile and its locks and builds `usePinAsk` itself,
  returning `asked`/`pinDone`/`pinClosed` for the PIN dialog; `LibraryView` no longer wires `withPin`, `isLocked` or
  `managePin`, and the library harness gives a stand-in lock (`isLocked` over a set of locked ids). Browser
  `profileStore` writes the profile list through `writeStoredJson`, throwing `ProfilesNotKeptError` when refused, which
  `describeError` words in English and French (`profilesNotWritten`; the eslint comment's continuation indented). `PinDialog.vue` lets `usePinDialog.close()`
  decide on Escape and backdrop clicks (stage `useBackdropClose` takes an optional `close`); the gallery's focus moves
  through a `GalleryScreen` port (`platform/browserGalleryScreen.ts`). Tests: 2153 (6 new: a locked erase and erase-all
  asking for the PIN, closing the dialog erasing nothing, no PIN erasing at once, the PIN read again after the dialog,
  a refused profile-list write, the gallery's focus, the backdrop's own close); typecheck passes; `npm run lint`
  0 warnings. Web checks pass (port offset 7): library-web, library-per-profile, library-erase, profile-pin,
  profiles-web, illustrations, library-header, profile-export; desktop: library-desktop, library-per-profile-desktop.
  Next: L4.
- L4 done (this commit): Cyberdeck `useStoryboardEditing` exposes `askBeforeLeaving(proceed)` (the unsaved question
  of the page or the Text view, through `settleEdit`), passed straight to `useUnsavedChanges` by `StoryboardTab.vue`.
  `StoryboardToolbar.vue` picks a chapter through a `@change` handler, without the self-resetting watch: the handler
  sets and clears `pickedId` around the emit so the picker re-renders on the board's chapter while the question waits
  (a select bound to `chapterId` alone kept showing the pick, failing the scenes check). `App.vue`'s preview settings
  come from `settings/previewSettings.ts` `usePreviewSettings` (read once, written on change), bound to `PlayerView`
  by `:settings` and `@update:settings`. Tests: 2157 (3 new: leaving asks about the page or the Text view and leaves
  at once unchanged; preview settings read, kept, and lasting without storage); typecheck passes; `npm run lint`
  0 warnings. Web checks pass (port offset 7): storyboard, storyboard-editing, editor-web, player-settings, scenes,
  storyboard-scenes, chapter-conditions, preview-map.
  Next: L5.
- L5 done (this commit): stage timer ports `Clock`, `Scheduler`, `ScheduledTask`, `NextFrame` moved from
  `playback/timers.ts` to `ports/timers.ts`; `app/provided.ts` and `app/howItRuns.ts` to the source root
  (`provided.ts`, `howItRuns.ts`, beside `saveStore.ts`), so `input/`, `look/` and `i18n/aboutMessages.ts` no longer
  import `app/`; `AppLookButton.vue` and `ColourField.vue` from `look/` to `components/` with the other views;
  `player/playerPage.ts` (the page port, typed by input alone) to `input/`. The folder loops `app`↔`input`,
  `app`↔`look`, `app`↔`i18n` and `settings`↔`player` are gone. Colour maths (`isHexColour`, `typedColour`,
  `mixColours`, `averageColour`, `luminance`, `contrastRatio`, the WCAG ratios, `isBright`, `readableOver`) moved from
  `look/appLook.ts` to `look/colours.ts`, its typed-colour tests to `colours.test.ts`. A folder-level import check
  (type-only imports included) still finds one loop in stage, through `i18n`↔`input` (`settingsMessages` → `bindings`,
  `bindings` → `inputMessages`), `i18n`↔`look` (`lookMessages` → `appLook`), `i18n`↔`settings` (`settingsMessages` →
  `playerSettings`) and `input`↔`player` (`usePlayerInput` → `player/usePanels`): message files typed by domain keys,
  left for the audit to decide the direction. Tests: 2157; typecheck passes; `npm run lint` 0 warnings; Cyberdeck and
  Datajack web builds pass. Web checks pass (port offset 7): samples-shelf, app-look, player-settings, map,
  panel-focus, online. L1–L5 complete. Next: gate audit #9.
- Gate audit #9 done (this commit): not clean, tasks M1–M5 recorded above (folder loops in stage, cyberdeck and datajack:
  message files importing feature types and views building their platform adapters; map values and speaker lines
  worded in English typography; the import tab's sample story English only). Next: M1.
- M1 done (this commit): stage message files import nothing from the folders that use them: `settingsMessages`,
  `lookMessages` and `aboutMessages` drop their type imports, `satisfies` and `as Record<…>` casts, so a missing
  English action or choice fails the typecheck where the code reads it (checked by removing one). `usePlayerInput`
  declares `PanelsOverStage` (`openPanel`, `open`, `close`) beside its other ports, without importing `player/`.
  Stage has 0 folder loops; the layers are as expected (root leaf files and `ports/`; `i18n`; `input`, `look`; `app`;
  `settings`; `map`; `playback`; `player`; `components`, `platform`). Cosmetic: `useProvidedSettingsPanel` through
  `injectProvided`; core's dead `splitListPlace` removed, `listPlaceSplitter` documented on its own; core
  `jsonValues.ts` gains `fieldsOf(value)` beside `isRecord`, used for every hand-written object check in
  `progress/progress.ts` and `archive/checkGameManifest.ts` (a list where an object belongs is now refused as one);
  `readableOver`'s cases moved from `appLook.test.ts` to `colours.test.ts`, with new cases for `mixColours`,
  `averageColour`, `luminance`, `contrastRatio` and `isBright`. Tests: 2162 (5 new); typecheck passes; `npm run lint`
  0 warnings. Web checks pass (port offset 7): player-settings, app-look, panel-focus, samples-shelf. Next: M2.
- M2 done (this commit): stage map values worded per language: `pointValues` returns `MapPointValue[]`
  (`{ name, items }`, a counter's number its one item), `useMapView.values` holds them by point, and `useMapLabels`
  words each card's `values` through `mapMessages.valueLine(name, items)` (French « Humeur : … »);
  `MapView.vue` and `MapPointCard.vue` read `card.values`. The page announced to a screen reader goes through
  `playerMessages.spokenLine(speaker, text)` (French « Marie : … »); `usePlayerScreen`'s `lockMessages`
  dependency is now `screenMessages` (`ScreenMessages`: the locks and `spokenLine`). Cosmetic: the default preset's
  « Name (default) » comes from `useLookSetting.presetLabel(preset)` through `lookMessages.presetLabel(name,
  isDefault)`, which replaces `byDefault` and the setting's `isDefault`. CHANGELOG: in French, the map's values and a
  spoken page's announcement put a no-break space before the colon. Tests: 2164 (2 new: map values in English and
  French, a French speaker line; the look setting's test checks the French default label); typecheck passes;
  `npm run lint` 0 warnings; stage 0 folder loops. Web checks pass: map, map-pages, preview-map, app-look,
  player-settings, samples-shelf. Next: M3.
- M3 done (this commit): Cyberdeck's views get their platform adapters from the root: `EditorSurroundings` gains
  `storyLevelScreen`, `storyGraphScreen`, `storyGraphPointer`, `indexScreen`, `storyboardScreen` and `storyboardDrag`,
  filled by `App.vue`; `ProjectsView` takes its `screen` factory as a prop from `App.vue`; `editing/textField.ts`
  has `provideTextFields`/`useTextFields` (inside the app), provided by `App.vue` with `createBrowserTextField`. The
  `*Elements` interfaces and factory types sit beside their ports (`useStoryLevel.ts`, `useStoryGraph.ts` with
  `StoryGraphPointer`, `useIndexTab.ts`, `storyboard/storyboardScreen.ts` with `StoryboardDrag`,
  `useProjectsScreen.ts`); the `platform/` objects are typed by them. Only `App.vue` imports `platform/`. A new leaf
  `src/model/` holds `shortcutTypes.ts` (re-exported by `shortcuts.ts`) and `previewNote.ts` (`PreviewNote` off
  `projectExport.ts`), so `i18n/` imports only `model/`. Cosmetic: `StoryboardToolbar`'s `pickedId` comment says the
  binding's reading is what redraws the picker; `INSIDE_PROJECT` moved to `projects/provided.ts`;
  `importing/problemMessages.ts` → `i18n/problemMessages.ts` (the eslint i18n glob alone covers it, CLAUDE.md's
  French-reread command is `git diff <tag> -- packages/*/src/i18n`). No CHANGELOG note (nothing user-visible).
  Cyberdeck has 0 folder loops, layers as expected: `model` → `i18n` → `shortcuts`, `settings` → `editing` →
  `projects` (+ `importing`, holding the sample story) → `platform` → roots. Tests: 2164; typecheck passes;
  `npm run lint` 0 warnings. Web checks pass (port offset 7): storyboard, storyboard-editing,
  story-level-graph-blocks, editor-web, scenes, text, definitions, counters-voice-video (the Index), samples-shelf,
  docx (the Import tab; no check is named `import`), samples-new-project, page-edit; desktop cyberdeck-desktop
  passes. Next: M4.
- M4 done (this commit): the import tab's sample story follows the author's language: `importing/sampleStory.ts`
  exports `SAMPLE_STORIES` (`Record<Locale, string>`), and `useImportTab.takeSampleStory` takes the one of its
  `locale()`. The French sample is the same scene written in French (« Chapitre 1 — La lettre », Marie, Théo, Jules;
  decision `Réponse` with values `Vérité`/`Esquive`; scenery and expressions named in French: `salle_de_classe_soir`,
  `calme`, `toit`, `surprise`, `inquiete`, `sourire`, `agacee`), tag keywords unchanged, no-break spaces before `:`
  and `?`, typographic apostrophes; it previews with no problem. CHANGELOG: in French, « Utiliser l’histoire
  d’exemple » loads a French sample story. Tests: 2166 (2 new: the sample in English and in French, each previewed
  without errors and ready to import); typecheck passes; `npm run lint` 0 warnings; cyberdeck 0 folder loops. Web
  checks pass (port offset 7): docx (the Import tab), editor-web; samples-shelf not run (no message file changed).
  For audit #10: the web checks only load the English sample; the French one is covered by the unit test alone.
  Next: M5.
- M5 done (this commit): Datajack's views get their platform adapters from the root: `profiles/profileSurroundings.ts`
  (`pinScreen`, `profilesScreen`) and `library/librarySurroundings.ts` (`libraryScreen`, `galleryScreen`, and
  `pageFiles`: the `LibraryPageFiles` port with `picked`, `dropped`, `followLink`), provided by `App.vue` with the
  `platform/` factories and `browserLibraryPageFiles`. The `*Elements` interfaces and factory types sit beside their
  ports (`library/libraryScreen.ts`, `library/useGallery.ts`, `profiles/usePinDialog.ts`,
  `profiles/useProfilesScreen.ts`). A new leaf `src/model/` holds `gameLibrary`, `libraryReports`, `sampleShelf`,
  `profileFile`, `profileLocks`, `profileKeys` and `profileStore` (its types and `ProfilesNotKeptError`);
  `createBrowserProfileStore` moved to `platform/storageProfileStore.ts`; `i18n/languageChoice.ts` →
  `profiles/profileLanguage.ts`; `src/pageTime.ts` → `src/ports/pageTime.ts`. Tests moved with their files
  (`tests/model/`, `tests/platform/storageProfileStore.test.ts`, `tests/profiles/profileLanguage.test.ts`). Only
  `App.vue` imports `platform/`. Cosmetic: `useLibraryScreen` returns `pinAsked`; `usePinAsk` returns
  `shallowReadonly(asked)`. No CHANGELOG note (nothing user-visible). Datajack has 0 folder loops, layers as expected:
  `model` → `i18n` → `components`, `ports` → `profiles` → `library`, `play` → `platform` → roots. Tests: 2166;
  typecheck passes; `npm run lint` 0 warnings. Web checks pass (port offset 7): library-web, library-per-profile,
  library-erase, profile-pin, profiles-web, profile-export, illustrations, samples-shelf; desktop library-desktop,
  library-per-profile-desktop, profiles-desktop pass. For audit #10: `browserProfileFileLinks` stays a
  `ProfilesView` prop from `App.vue`, beside the injected screens. M1–M5 complete. Next: gate audit #10.
- Gate audit #10 done (this commit): not clean, tasks N1–N4 recorded above (core words two author errors in English;
  datajack `model/` holds two Storage adapters; desktop `invoke.ts` untested and the checks runner hides a misspelled
  name; `usePlayer` flat and untested). Next: N1.
- N1 done (this commit): core's two author errors coded, as `ArchiveError`/`BackupError` are: `DocxError` code
  `notDocx` (`importer/readDocx.ts`) and `NodeEditError` code `editedNodeGone` (`project/nodeEdits.ts`), their
  messages naming the code; worded in cyberdeck `errorMessages` in English and French and mapped in
  `projects/authorError.ts`, so French authors no longer read English. `readDocx.test.ts` asserts `notDocx`, a new
  `nodeEdits` test the edited card gone, `authorError.test.ts` both in French. Cosmetic: the stray doc comment in
  `importText.ts` deleted; `flattenTree(nodes, listsOf)` in `format/storyNodes.ts` is the one walk,
  `flattenStoredNodes` and the importer's `flattenNodes` give it their lists. Tests: 2168; typecheck passes;
  `npm run lint` 0 warnings; 0 folder loops in core and cyberdeck. Web checks pass (port offset 7): docx,
  editor-web, samples-shelf. CHANGELOG: a file that is not a Word document, and a card edited that left its
  chapter, are now said in French. For audit #11: `flattenStoredNodes` and `flattenNodes` stay as named wrappers
  over `flattenTree` (about 150 call sites keep their name). Next: N2.
- N2 done (this commit): datajack's `model/` holds no Storage adapter. `createProfileLocks` with its Base64 and
  `isStoredLock` helpers (and its rounds, salt and hash lengths, `StoredLock`) → `profiles/profileLocks.ts`;
  `createSampleRecord` and `installSample` → `library/sampleRecord.ts`. Model keeps `ProfileLocks`, `PinCheck`,
  `PinHasher`, `CarriedLock`, `PIN_LENGTH`, `TRIES_BEFORE_WAIT`, `WAIT_SECONDS`, `PinNotKeptError`, `isPinShaped`,
  `waitSecondsAfter`, and `SampleState`, `InstalledSamples`, `SampleNotLoaded`, `sampleState`, `SAMPLES_KEY` and an
  explicit `SampleRecord` interface (its doc moved there; `createSampleRecord` returns it, with arrow members).
  `fileLinks: ProfileFileLinks` joins `ProfileSurroundings`, provided by `App.vue` beside the screens, so
  `ProfilesView` lost its `fileLinks` prop. Tests moved with their files: `tests/profiles/profileLocks.test.ts`,
  `tests/library/sampleRecord.test.ts`; `sampleState`'s tests stay in `tests/model/sampleShelf.test.ts`. No
  CHANGELOG note (nothing user-visible). Datajack has 0 folder loops; `model/` imports only core, stage types and
  helpers, `shared/` types and itself (no Storage, no DOM). Tests: 2168; typecheck passes; `npm run lint` 0 warnings.
  Web checks pass (port offset 7): profile-pin, profiles-web, profile-export, library-web, library-per-profile,
  samples-shelf; desktop profiles-desktop, profile-export-desktop pass. For audit #11: `SAMPLES_KEY` stays in model
  `sampleShelf.ts` beside the record's type, though only `library/sampleRecord.ts` reads it. Next: N3.
- N3 done (this commit): `packages/desktop/tests/invoke.test.ts` covers `createInvoke` with a fake bridge (the call
  passed through with its answer, Electron's channel prefix dropped with and without « Error: », a non-Error
  rethrown as `String(error)`) and `parseDocument` (null for null and for bad JSON, the value otherwise).
  `checks/run.mjs` checks the asked names against the check files before importing or running any: names matching
  none are listed (« No check named … ») and the run exits 1; an empty request keeps its behaviour. Tests: 2175;
  typecheck passes; `npm run lint` 0 warnings. Checks (port offset 7): `npm run checks -- docx dcox` exits 1 at once
  naming `dcox`; docx passes; desktop cyberdeck-desktop passes. For audit #11: the non-Error test types its string
  as `Error` (`as unknown as Error`) to satisfy `prefer-promise-reject-errors`, as the other desktop fakes cast
  their bridge. Next: N4.
- N4 done (this commit): `usePlayer` returns groups, no name twice: `game` (`PlayerGame` as is), `controls`
  (`PlayerControls`), `layout`, `shown`, `fullscreen`, `lessMotion`, `scale`, plus the `scheduler` and the
  `escapeKey` name. `PlayerView.vue` takes each group's refs out of it at the top of its script (a template unwraps
  refs only at the top level) and calls the commands through their group (`game.playback.choose`,
  `menuFolding.fromMenu(…)`, `controls.leave`); its children's props are unchanged. `tests/player.test.ts` mounts
  the presenter through a page-less `createRenderer` in an application providing fake surroundings: the session
  starts once mounted, a measured text box raises the menu (both fail with the mount hook or the size watch
  removed). `MapScroll`, `MapScreenPort` and `MapScreenElements` → `map/mapScreen.ts` (`MapScroll` with them, the
  port needs it), importers updated. Tests: 2177; typecheck passes; `npm run lint` 0 warnings; 0 folder loops in
  stage. Web checks pass (port offset 7): panel-focus, player-settings, app-look, map, animations, samples-shelf,
  saves, ask-number, names-timed-accessibility, end-new-game, going-back, state-edit, menu-buttons,
  grid-inputs-motion, interface-size, touch, full-screen-text, counters-voice-video. For audit #11: the view still
  names about 70 refs in its destructuring, grouped by source; children taking a group as one prop would shorten it.
  The test's inner component is a plain object, as `vue/one-component-per-file` allows one `defineComponent`.
  N1–N4 complete. Next: gate audit #11.
- Gate audit #11 done (this commit): not clean, tasks O1–O4 recorded above (a type-only file cycle in cyberdeck since
  M3; core's story-loop error and datajack's library storage errors reach players in English; `safeFileName`
  untested). Next: O1.
- O1 done (this commit): core's story-loop error coded, as `DocxError`/`NodeEditError` are: `RuntimeError` code
  `storyLoops` (`runtime/storyRuntime.ts`), its message naming the code, exported from core. Stage
  `i18n/playerMessages` words it under `stopped` in English and French, with a generic `storyStopped` for any other
  thrown error; `usePlayback` keeps what stopped the story (`StoryStop`) and `errorMessage` words it through a new
  `stopMessages` dependency (`usePlayerGame` gives the player's messages), so the end screen follows the language.
  `storyRuntime.test.ts` asserts the code; `playback.test.ts` a coded error worded in English and in French, an
  uncoded one generic. Cosmetic: the `||` and `&&` continuation lines in `useChoiceTimer.ts` and `usePlayback.ts`
  reindented. Tests: 2179; typecheck passes; `npm run lint` 0 warnings; 0 folder loops in core and stage. Web
  checks pass (port offset 7): storyboard-loops, french, end-new-game. CHANGELOG: a story that loops without
  showing anything is now said in French. For audit #12: the generic `storyStopped` hides the thrown message (no
  logging in stage); the same misindented continuations remain in `useAutoMode.ts:70`, `useCues.ts:172`,
  `useProgress.ts:150` and `usePlayback`'s `isHudShown`. Next: O2.
- O2 done (this commit): `core/tests/archive/assetPaths.test.ts` tests `safeFileName`: Windows-refused and control
  characters dropped, ending dots and spaces trimmed (`v1.2...` keeps its inner dot), `con` and `LPT1` suffixed `_`
  (`console` untouched), an empty, all-unsafe or dots-and-spaces name giving the fallback (default `file` or the one
  given); and, through `assetArchivePath`, a character `Ana/Bo` putting its expression at
  `assets/characters/AnaBo/smile.png`. No source change: every case passed as written. Tests: 2184 (core 1060);
  typecheck passes; `npm run lint` 0 warnings. For audit #12: `assetArchivePath` is not exported from core, so the
  test imports it from `src/archive/assetPaths`. Next: O3.
- O3 done (this commit): `interface DownloadLinks` moved from `editorSurroundings.ts` into `projects/preparedDownload.ts`
  beside its consumer; `editorSurroundings.ts`, `useExportTab.ts`, `useProjectEditor.ts`,
  `platform/browserDownloadLinks.ts` and `tests/projects/memoryLinks.ts` import it from there. A cycle script over
  relative imports under `packages/cyberdeck/src`, `import type` included, finds the four-file cycle at the previous
  commit and 0 now. Cosmetic: `checks/run.mjs` says « No checks to run » when nothing is left to run (unknown names
  are refused before it). Tests: 2184; typecheck passes; `npm run lint` 0 warnings. Web check passes (port offset
  7): editor-web. For audit #12: `useProjectEditor.ts` also imported `DownloadLinks` from `editorSurroundings.ts`
  (not in the task's list) and was moved with the others. Next: O4.
- O4 done (this commit): datajack's library storage errors coded, as `LibraryBlockedError` is: `LibraryNotStoredError`
  with code `refused` (the database could not be opened) or `notStored` (a transaction failed), in
  `model/gameLibrary.ts`; `platform/indexedDbLibraryStorage.ts` throws it. `i18n/errorMessages.ts` words both codes
  in English (the earlier sentences) and French, beside the blocked library's message, and `describeError` maps it.
  `errorMessages.test.ts` covers both codes in English and French; the uncoded-error case now uses another message.
  Tests: 2185; typecheck passes; `npm run lint` 0 warnings. Web checks pass (port offset 7): library-web,
  samples-shelf. CHANGELOG: no unreleased section yet, as for O1; for the next release, the browser refusing or
  failing to store games is now said in French. For audit #12: `desktopLibraryStorage.ts` throws nothing of its own,
  so a failed file write on the desktop reaches `describeError` as the IPC's error message, in English. O1–O4
  complete. Next: gate audit #12.
- Gate audit #12 done (this commit): not clean, tasks P1–P6 recorded above (core's archive messages duplicating
  stage's and drifted; desktop storage adapters passing English errors through; browser work in stage `app/`; a
  datajack model type from the desktop bridge; `useFullscreen` and `provideApp` untested; a folder cycle between
  cyberdeck `projects/` and its subfolders); lint-guard findings added to phase B. Next: P1.
- P1 done (this commit): `ArchiveError`'s message names the code (`Archive refused: <code>`), as `DocxError` and
  `RuntimeError`; core's English copy of stage's `archiveMessages` is gone. `zip.test.ts` and `gameArchive.test.ts`
  assert the problem (`refusalOf` helpers returning `error.problem`, `rejects.toMatchObject({ code })`), datajack's
  `gameLibrary.test.ts` the code, stage's `archiveMessages.test.ts` its own English sentences. No source displayed
  an `ArchiveError`'s `.message`: both apps word it through `archiveProblemText`. Tests: 2185; typecheck passes;
  `npm run lint` 0 warnings. Web checks pass: library-web, editor-web. CHANGELOG: nothing user-visible. For audit
  #13: a game archive missing a chapter or scene file is refused as `notAGame` (« it is not a Datajack game »), as
  for a missing `game.json`, by `gameFault` in `readGameArchive.ts`; only missing assets say `missingFile`. Next: P2.
- P2 done (this commit): `createSampleLoader`, `bytesOfBase64` and `SAMPLE_LOAD_TIMEOUT_MILLISECONDS` moved to
  `stage/src/platform/browserSampleLoader.ts`; `app/samples.ts` keeps `SampleIndexEntry`, `SAMPLE_CALLBACK`,
  `sampleGameId`, `sampleScriptPath`, `sampleScriptOf` and the `SampleLoader` type the loader implements, and imports
  nothing. `index.ts` re-exports the loader from platform; `tests/samples.test.ts` imports it from there. No other
  importer: the apps take it from `@cyberdeck/stage`, `sampleBuild.ts` and `scripts/samples` only the kept names.
  Tests: 2185; typecheck passes; `npm run lint` 0 warnings; cyberdeck and datajack web builds pass. Web check passes:
  samples-shelf. CHANGELOG: nothing user-visible. Next: P3.
- P3 done (this commit): `tests/fullscreen.test.ts` covers `useFullscreen` (entering or leaving from `isActive()`,
  a refusal told to `onRefused` and the state kept, the browser's changes followed from mount to unmount) over a fake
  `FullscreenPort`; `tests/provideApp.test.ts` covers `provideApp` with a fake `AppPage` and spy service workers (the
  worker registered only off the development server, on a web host, with service workers; `recheckNewVersion` and the
  page shown again asking for an update; the About links for how the page runs; the look under `datajack:look` or
  `lookKeys`). Both mount a component: `inject` and `onMounted` need one, so an effect scope alone cannot run them.
  The fake renderer `player.test.ts` mounted with moved to `tests/mountWithoutPage.ts`, shared by the three. No
  source change. Tests: 2193; typecheck passes; `npm run lint` 0 warnings. Next: P4.
- P4 done (this commit): `createInvoke` takes an optional `failure`, the error thrown in place of the main process's
  English message. `desktopLibraryStorage` fails every call with `LibraryNotStoredError('notStored')`;
  `desktopProjectStore` its writes and deletions with `AuthorError` `saveFailed`, `readAsset` with `fileMissing(assetId)`,
  its reads and folder calls passing through; `desktopProfileStore` `create`, `rename`, `remove`, `use` and
  `changeSaveFolder` with `ProfilesNotKeptError`, its reads, folder dialog and saves as they were. Guards checked: the
  main process's name and save-folder refusals are refused first by `checkNameAndFolder` in `useProfilesScreen` (create,
  rename, change of folder, import); the projects' and library's other refusals are identifier and document checks no
  screen relies on. The three messages lost « the browser » (`saveFailed`, `notStored`, `profilesNotWritten`), the
  desktop showing them too. Tests: 2196 (`invoke`, library, project store; the profile store's English-guard test
  became a rejecting-bridge one); typecheck passes; `npm run lint` 0 warnings. Desktop checks pass: library-desktop,
  library-per-profile-desktop, profiles-desktop, profile-export-desktop, cyberdeck-desktop. CHANGELOG (no unreleased
  section yet), next release: « Desktop storage failures are said in the player's or author's language. » /
  « Les échecs d'enregistrement sur le disque sont dits dans la langue choisie. » Next: P5.
- P5 done (10c1cb6): datajack's `SaveFolderChange` in `shared/saveFolderChange.ts`, imported by `bridge.ts`, the
  main process's `profileFiles.ts` and the model, which no longer reaches the desktop channel definitions;
  `ProfileStore.create`'s comment says how each adapter refuses a name the profiles screen refuses first. Tests: 2196;
  typecheck passes; lint 0 warnings; profiles-desktop passes. For audit #13: `rename`'s comment says nothing of its
  refusals; the browser's `changeSaveFolder` rejects in English (never called there: `choosesSaveFolder` is false).
- P6 done (0001759, run beside P5): cyberdeck's `projects/session/` holds the 16 modules `storyboard/` and
  `definitions/` import and what `openProject` pulls in, importing only itself, `i18n`, `model` and `shortcuts`;
  8 test files mirror the move. Folder cycles in cyberdeck `src`: 1 → 0, file cycles 0 (type imports included). Tests:
  2196; lint 0 warnings; typecheck and the web build pass; editor-web, definitions, the storyboard checks and
  samples-new-project pass. For audit #13: `projects/` still holds about 50 files at its top level; a folder-cycle
  guard (`import/no-cycle` or a ban on `projects/session/**` importing `../*`) for phase B. P1–P6 complete. Next:
  gate audit #13, one read-only reviewer per package.
- Gate audit #13 done (this commit, five reviewers in parallel): not clean, tasks Q1–Q5 recorded above (folder cycles
  through root leaf files in core and stage, core's upward imports, two datajack bugs, desktop reads in English, two
  joined sentences, an untested branch, a duplicated loop). Next: Q1–Q5 in parallel, then gate audit #14.
- Q1–Q5 done in parallel (2026-12-18), each committing only its package's paths; together: 2204 tests, lint 0
  warnings, typecheck passes, 0 folder and 0 file cycles in all five packages.
  - Q1 (2c344ba, core): `src/shared/` holds `required`, `omit`, `isOneOf`, `jsonValues`, `projectAddresses` (exports
    `./addresses`, `./isOneOf` repointed); `format/drawsNumbers.ts`, `format/pictureTurnWords.ts`, `format/names.ts`
    `nameOf` for the 26 lookups; `writeSet` calls `describeAssignment`; `nameIndex.ts` examples fixed (:140 too).
  - Q2 (0726561, stage + datajack model): stage `src/shared/` holds the six root leaves and a new pure `saveSlots.ts`;
    `virtualSamples.d.ts` in `app/`; two pure subpaths, `@cyberdeck/stage/saveSlots` and `@cyberdeck/stage/samples`
    (`sampleGameId` is not a slot); datajack's model imports the barrel for types only. Checks: samples-shelf,
    library-web. For phase B: datajack `model/` may import the stage barrel type-only.
  - Q3 (94dc534, cyberdeck): `eraseQuestion(inFolders)` one message; `movedNote` non-null tested.
  - Q4 (ab72fc0, datajack): `newProfileHint(choosesFolder)` one message; `remove` and `eraseGameData` failures caught
    into `failed`; `pickLanguage` restores the game's previous progress and says `progressNotWritten`. Checks:
    library-web, profiles-web, library-erase, library-settings. CHANGELOG (next release): « Datajack: a game that
    could not be removed, or whose saves or progress could not be erased, now says why. A language picked for a game
    that could not be kept goes back to the one before, and says so. » / « Datajack : un jeu qui n’a pas pu être
    supprimé, ou dont les sauvegardes ou la progression n’ont pas pu être effacées, le dit désormais. Une langue
    choisie pour un jeu, si elle n’a pas pu être enregistrée, revient à la précédente, et le dit. »
  - Q5 (3e3e3e3, desktop): `createInvoke`'s `failure` required, the main process's error kept as `cause`; cyberdeck
    `AuthorError` `readFailed` and `folderNotChanged` (the IndexedDB store's reads use `readFailed` too); datajack
    `ProfileFilesError` (`profilesNotRead`, `folderNotChosen`, `savesNotRead`, `savesNotWritten`, `savesNotErased`);
    `readFileOfEachFolder` in `desktop/src/files.ts`, `turnQueue.ts` with a `./turnQueue` export; `checkCall`
    comment. `datajack/electron/main.ts` `find` left as it is (`require-await`, and a sync throw would skip the
    route's `.catch`). All six desktop checks pass. CHANGELOG (next release): « On the desktop, a project, profile or
    save that cannot be read, a folder that cannot be chosen, and saves that cannot be erased are now said in the
    person's language. » / « Sur ordinateur, un projet, un profil ou une sauvegarde illisibles, un dossier qui n’a
    pas pu être choisi et des sauvegardes qui n’ont pas pu être effacées sont maintenant signalés dans la langue de
    la personne. »
  - For audit #14: `desktopLibraryStorage` words read failures as `notStored`; a `defaultSaveFolder` rejection is
    unhandled in `useProfilesScreen`'s `nameAndFolder` watch; the save-folder change message joins `nowSavesIn`,
    `savesMoved`, `savesKept` with spaces (whole sentences, judged fine at #13). Next: gate audit #14.
- Gate audit #14 done (this commit, five reviewers in parallel): stage clean; not clean elsewhere, tasks T1–T3
  recorded above (blank first loads in both apps' list screens, silent folder picks, two English core errors, a view
  picking its data source, read failures worded as writes). Next: T1–T3 in parallel, then gate audit #15.
- T1–T3 done in parallel (2026-12-18); together: 2214 tests, lint 0 warnings, typecheck passes, 0 file and 0 folder
  cycles in all five packages.
  - T1 (d61859f, core + cyberdeck): `givenProjectName` refuses a blank name with `projectWithoutName` for new and
    renamed projects (`rename` async); the scene-only replace-chapter import was reachable, now held by `canImport`;
    14 core-only exports dropped from `index.ts`. editor-web passes. CHANGELOG (next release): « A project renamed
    with an empty name is refused in the author's language; replacing a chapter with a text holding only scenes is
    no longer offered. » / « Renommer un projet sans nom est refusé dans la langue de l'auteur ; remplacer un
    chapitre par un texte qui ne contient que des scènes n'est plus proposé. »
  - T2 (9c4c161, cyberdeck): `useProjectsScreen.load()` (`attempt(refresh)`, the folder read before the list);
    thumbnails caught one by one; an unreadable cover shows none, `hasCover` keeps Remove. editor-web, editor-erase,
    samples-new-project, project-from-game pass. CHANGELOG (next release): « Projects that cannot be read are said
    instead of a blank screen; a picture or cover that cannot be read no longer hides the others or shows the
    previous cover. » / « Les projets illisibles sont signalés au lieu d’un écran vide ; une image ou une couverture
    illisible ne cache plus les autres et n’affiche plus l’ancienne couverture. »
  - T3 (e338e58, datajack + desktop): profiles `load()` says a refused list and draws the screen, `openLast` leaves
    the choice to it; `useNameAndFolder` takes `report`; `samples` in `LibrarySurroundings`; `notRead` for library
    reads (desktop read invoke, IndexedDB by transaction mode); `checkDocument` moved to `desktop/src/files.ts`, used
    by both apps' `writeChapter`. profiles-web, library-web, profiles-desktop, library-desktop,
    library-per-profile-desktop pass. CHANGELOG (next release): « Datajack says why its profiles, a save folder or a
    folder choice could not be read, instead of a blank or silent screen. When the library cannot be read, it now
    says so, not that a game could not be stored. » / « Datajack dit pourquoi ses profils, un dossier de sauvegarde
    ou le choix d’un dossier n’ont pas pu être lus, au lieu d’un écran vide ou muet. Quand la bibliothèque ne peut
    pas être lue, il le dit, et non plus qu’un jeu n’a pas pu être enregistré. »
  - For audit #15: a held import's summary gives no reason; `runImport` trusts the disabled button; unreadable
    pictures and covers are not said (`ProjectModel` has no error channel outside changes); "No cover" for an
    unreadable cover; the cover watcher has no stale-read guard; `LibraryNotStoredError` now also carries reads;
    `useProfilesScreen` 248 lines of 250; the IndexedDB read/write split is tested only by library-web. Next: gate
    audit #15.
- Gate audit #15 done (this commit, four reviewers in parallel): core, datajack, desktop clean (stage unchanged
  since its clean #14); cyberdeck one structural finding (an import clicked inside the preview delay). Tasks U1
  (with the desktop asset media-type check) and U2 (core exports) recorded above. Next: U1 and U2 in parallel, then
  a targeted review of U1's diff; then phase A is closed.
- U1 (0fb4aa5, cyberdeck) and U2 (e88ae5c, core) done in parallel (2026-12-18): `runImport` cancels the preview
  timer, previews the draft and imports only when `canImport`, tested before the pause ends; the desktop asset route
  serves only `isSupportedAssetMediaType` kinds, tested with `text/html`; core's unused exports dropped. 2217 tests,
  lint 0 warnings, typecheck passes; editor-web and cyberdeck-desktop pass. CHANGELOG (next release): « Importing a
  text right after typing it no longer imports text that still has errors, or reports what was there before. The
  desktop app shows a project's pictures and sounds only when they are a kind it takes. » / « Importer un texte
  juste après l'avoir tapé n'importe plus un texte qui a encore des erreurs, ni n'annonce ce qui était là avant.
  L'application de bureau ne montre les images et les sons d'un projet que s'ils sont d'un genre qu'elle prend. »
  Targeted review of 0fb4aa5: clean. **Closing phase A is done**: only cosmetic findings remain (listed under audits
  #13–#15). Next: phase B, the detailed lint guards (with the guards recorded under audits #12–#15).
- B0 done (b9671bd, 2026-12-18): `eslint.config.mjs` composes `eslint/` modules in order (base, stylistic, vue,
  scripts, corePurity, testHelpers, sizes, typedProjects; shared `domRestrictions.mjs` and `repositoryRoot.mjs`), a
  new guard being one import and one argument; `--print-config` unchanged for a core, stage, i18n, electron, test
  and check file but for `@stylistic/indent-binary-ops` 4. Layout pass, whitespace only: unions and type
  continuations on the 4-space grid, doc comments over union members moved with them, JSDoc stars one column right
  of their `/**`, two catch-block comments inside their block. 2217 tests, lint 0 warnings, typecheck passes. For
  the parallel tasks: rules replace per file, so B2 owns `corePurity.mjs` with `globals.mjs` (core's
  `no-restricted-globals`, and any `no-restricted-properties` block spreads `domRestrictions`); B3 owns
  `testHelpers.mjs` with `layers.mjs` (one `no-restricted-imports` per file set, the test-helper path included);
  B1 `sizes.mjs`; B4 `vue.mjs`. Left for B5: an orphan doc comment in `StoredCondition` (storyFormat.ts, « The
  counter compared with `amount` » over the `listItem` member's own). Next: B1–B4 in parallel worktrees.
- B1 done (9249b9b, 2026-12-18): `eslint/sizes.mjs` size guards are errors with a standing comment (a file or function
  that hits one is split, the limit is never raised). Application, Electron, shared, build and script files keep 500 /
  250 / 30; largest now `importer/importText.ts` 489 lines, `useProfilesScreen` and `useStoryboardSelection` 248,
  `describeFileTarget` and `playerFormatVersion` complexity 30. Tests and browser checks: max-lines 650 (largest
  `checks/harness.mjs` 635), complexity 25, function length off (describe blocks and check bodies only group
  scenarios). 2217 tests, lint 0 warnings, typecheck passes.
- B2 done (c6bb460, 2026-12-18): `eslint/globals.mjs` bans the page's globals (window, document, navigator, storage,
  indexedDB, matchMedia, fetch, timers, frame/idle callbacks, observers, performance, atob/btoa, dialogs,
  process/Buffer) in stage outside `platform/**` and `index.ts`, and in cyberdeck and datajack `src/**` outside
  `platform/**`, `App.vue` and `main.ts`, with `crypto` and `location`; `Date.now`, `new Date()` and
  `Math.random` banned in those same files. Desktop `src/**` and the `electron/**` mains ban page-only globals; the
  apps' `shared/**` ban every host global. Core bans every browser and Node global but its runtime, derived from the
  `globals` package (devDependency 17.15.0) in `eslint/hostGlobals.mjs`; `eslint/clock.mjs` shared. Only finding:
  datajack PIN locks' atob/btoa → pure tested `model/base64.ts`. Profile-pin, profile-export, library-header pass.
- Lint ignores `.claude/` (agent worktrees there made `eslint .` run out of memory in the main checkout).
- B3 done (985d868, 2026-12-18): `eslint/layers.mjs` (replacing `testHelpers.mjs`, whose ban every block keeps) sets
  `@typescript-eslint/no-restricted-imports` per folder, type-only imports counted. Packages: core imports none (no
  Vue); stage and desktop import core; cyberdeck and datajack import core, stage, desktop, never each other. Layers:
  core shared → format → runtime, pagination, assets → saves, archive → importer → storyboard, storing → export →
  progress → project; stage shared, ports, i18n → input, look → app, map → settings → playback → player →
  components, platform (`ports/` stays at the bottom); cyberdeck model → i18n → importing, settings, shortcuts →
  editing, projects/session → projects/definitions, projects/storyboard → projects → platform; datajack model →
  i18n, ports → components → profiles → library, play → platform. `.ts` never imports `.vue` but in `index.ts` and
  `main.ts`; both apps' `model/` take no Vue and only types from the stage barrel. A folder missing from its order
  stops the config loading. `scripts/importCycles.mjs` (TypeScript `preProcessFile`, package `exports`, Tarjan),
  run by `npm run lint`, fails on any file or folder cycle; graph code tested by `node --test` in `npm test`.
- B4 done (ccaa9b7, 2026-12-18): `eslint/vue.mjs` adds `vue/no-bare-strings-in-template` (allowlist: punctuation, the
  icon symbols, and as whole texts the product names, "Aa", the info "i", a keypad digit), `component-api-style`
  script-setup, `block-lang` ts, type-based props and emits declarations, `no-unused-refs`, `no-useless-v-bind`,
  `prefer-true-attribute-shorthand` (`no-mutating-props`, `require-explicit-emits` already in the preset). Template
  words to messages with the same text in EN and FR (tree « ◆ end », `[play: …]`, CSS and title-card examples,
  drop-area example files, which could get French names later); extensions, title-card styles and the font CSS line
  from code constants. Nothing users see changed. 14 browser checks pass.
  B1–B4 merged together: lint 0 warnings + 0 cycles, typecheck, 2220 tests + 7 script tests pass. Next: B4b and B5.
- B5 done (5f37d6a, 2026-12-18): "Endings reached" worded once (`stage/i18n/endingsReachedText.ts`) for the end
  screen, journal and map; cyberdeck `languageChoice` gives a read-only `choice` and a `choose` command;
  `StoryboardCard` reads its card from one `card` computed; the `StoredCondition` counter doc comments merged; desktop
  main errors without full stops; `spokenText`'s full stop explained; 13 value exports used only in their own file
  made local. Skipped: exported types in public signatures, constants inside exported blocks, core helpers reached
  by tests, the read-aloud wording (story language versus interface language: a decision), presenter splits
  (`useProfilesScreen` import flow, `secureApp.ts`), and items that change what users see. Lint 0/0 plus cycles,
  typecheck, 2220 + 7 tests, storyboard, french, map, progress-file, journal-lasting-forget, names-timed-accessibility
  pass. Next: merge B4b, `/simplify` over phase B, then C.
- B4b done (b4e10e9, 2026-12-18): test groups split by behaviour, so a failure points at one behaviour. 14 test files:
  storyRuntime, openProject, gameArchive, libraryGames, profileFile, storyboardEditing, storeImport, progress (the
  map), storyboardSelection, profilesScreen, counters, storyLevel, mapView, profileLocks; nested groups (going back,
  refuses, registry, profile refusals) became top-level siblings. 10 browser check bodies became named step
  functions in the same order: profile-pin, online, app-look, editor-web, profile-export, menu-buttons,
  story-level-graph-blocks, guide-images, library-grid, touch (a missing `version` argument in `online` found by a
  hand `no-undef` run and fixed). Left long: checkReferences' `it.each` table (157, one subject).
  `eslint/sizes.mjs`: `max-lines-per-function` 160 for tests and checks. Merged with B5: lint 0 warnings + 0 cycles,
  typecheck, 2220 + 7 tests (same count as before); the 10 changed checks pass. Next: `/simplify` over phase B, then C.
- `/simplify` over phase B done (2026-12-18), four reviewers (reuse, simplification, efficiency, altitude), two fix
  commits. d2986a3: atob/btoa allowed as pure (the hand-written `model/base64.ts` removed, PIN locks use them again);
  the screens' global ban derived from the host globals minus an allowlist (URL, AbortController, TextEncoder/Decoder,
  atob/btoa, Element, HTMLElement, HTMLInputElement, HTMLSelectElement, SVGElement), so Audio, Image, FileReader,
  Worker, WebSocket… are caught outside `platform/`; the large lists moved out of rule options into
  `local/no-host-globals` (`eslint/noHostGlobals.mjs`, option = area), config computation 1.5 s → 0.5 s;
  `scripts/repositoryLayout.mjs` shares the root, source folders and code-file test; package imports derived from the
  manifests; `pureRules` shared; cycle script resolves against the collected files. 89162cc: core `format/tags.ts`
  (`TAG_KEYWORDS`, `tagText`) used by core's reader and writers and by the app's syntax examples, which left the
  message files; drop examples one locale-free constant; `FONT_EXTENSIONS` from core; `CodeList.vue`; datajack
  `shared/saveFiles.ts` `SAVE_FILE_EXTENSION`; « endings reached » only in `storyMessages`; check steps take their
  helper bags whole, `pinHint` in the harness. Visible: the title-card example reads `[style: chapter title = …]` in
  lower case, like the reserved name beside it. Skipped: moving the layer bans from ESLint into the cycle script,
  so dynamic imports are checked too and config load drops another ~0.4 s (a redesign; for the final architecture
  audit); `archive/mediaTypes.ts` keeps its own font entries (node16 subpath). Lint 0/0 + cycles, typecheck, 2217 +
  7 tests, 23 browser checks pass. Next: C.
- C done (2026-12-18): CLAUDE.md **## Architecture** (packages and their imports, layers bottom first with where a new
  folder goes, adding a feature, anti-patterns, one line per `eslint/` module and the cycle script, the size limits
  and the split-never-raise rule). **Closing phase B and C are complete; the closing phase is done.** Next: the
  features under "## Features after the refactor", in order (codes, grids without gaps, picture tags on choice
  decisions, every word in JSON, samples review, Knee-Deep fixes), then the final architecture audit, first-person
  dungeon crawling, and the held pushes and tags last. Still open from before: Cyberdeck's MIT License (`LICENSE`
  still holds the Unlicense; any version).
- MIT License done (2026-12-18, 769ad24): `LICENSE` MIT `Copyright (c) 2026 pnguyen9`, `"license": "MIT"` in the root and the five packages (lock refreshed, license lines only), README License section, About panel key `licenseName` (EN "MIT License", FR « Sous licence MIT »), `checks/online.check.mjs`; lint 0, typecheck, online + french checks pass. For the CHANGELOG: EN "Cyberdeck is now under the MIT License, from this version on. Versions already released stay in the public domain under the Unlicense." FR « Cyberdeck passe sous licence MIT à partir de cette version. Les versions déjà publiées restent dans le domaine public, sous l’Unlicense. » Codes, grids without gaps and picture tags run in parallel worktrees (maintainer's choices: `[ask code: Door = a | b]` with `, exact`; grids get both an edge-to-edge word and gaps that swallow right clicks on a marking grid).
- Picture tags on a choice's decision done (2026-12-18, 1936489): core `checkReferences` checks tag values after `checkChoiceValues`, so a tag before or after the choice accepts its decision; storing already made one entry per value across every choice (`decisionsOfImport`). Tests in core `valueTags.test.ts` (tag after the choice; tag before two choices with different values, re-import clean); README `[enter: card1 {Card}]` row and the guide's picture-tag paragraph (+ guide.md). No format change (Datajack 2.1, as a declared decision). Samples: no `[decision]` line to drop; each one a picture tag uses gets its values from `[set]`/`[take]`/`[if]`, never a choice (knee-deep Place and Foe, battle Pose and FoePose, blackjack Card and Hole). Limit left as it is, the same for declared decisions: a choice imported later in another chapter, with a new value, adds no entry to a tag stored earlier elsewhere. 2219 tests, lint 0 + cycles, editor-web, illustrations, minigame-blackjack pass. For the CHANGELOG: EN "A picture tag naming a decision's value (`[bg: {Place}]`, `[enter: card1 {Card}]`, `[illustration: {Scene}]`) now also accepts a decision that only a choice made, with no `[decision]` line: the tag makes an entry for each value of the choice's options, across every choice on that decision, whether it comes before or after them." FR « Une balise d’image qui nomme la valeur d’une décision (`[bg: {Place}]`, `[enter: card1 {Card}]`, `[illustration: {Scene}]`) accepte désormais aussi une décision créée par un simple choix, sans ligne `[decision]` : la balise crée une entrée pour chaque valeur proposée par les options, quels que soient les choix qui portent sur cette décision, qu’elle se trouve avant ou après eux. »
- Grids without gaps done (2026-12-18, 2557cad): `, edge to edge` after the tile (also accepted after `marking`), tiles touch, the tile's frame dropped (the picture draws its own border), focus/hover outline inside the tile; on a marking grid a right click or the Mark buttons between tiles do nothing, and Android's menu event after a long press is swallowed (touches between tiles were already ignored). Story format **3.13** (`FORMAT_VERSION`; only a game using edge to edge needs Datajack 3.13; `playerFormatVersion`'s 3.3/3.7/3.13 rules in `formatAfter32` for complexity); every feature of this release needing a newer Datajack uses 3.13. Minesweeper uses edge to edge (archive built from the text at build time). README grid row, Mark-a-tile and long-press rows, guide grids paragraph (+ guide.md). 2231 + 7 tests, lint 0 + cycles; grid-inputs-motion (new: real right click between two tiles keeps the text), minigame-minesweeper, touch, sample-page-cuts pass. For the CHANGELOG: EN "`, edge to edge` in a grid choice, `[choice: Cell grid 9 × 9 from Board with tile, edge to edge, marking Flag]`, sets the tiles against each other with no space between them, each picture drawing its own border if it has one. A story that uses it needs Datajack 3.13: the story format is now 3.13. The Minesweeper sample's cells now touch." / "On a grid that marks, a right click or a long press between two tiles does nothing: the text no longer hides when a click misses a tile." FR « `, edge to edge` dans un choix en grille, `[choice: Cell grid 9 × 9 from Board with tile, edge to edge, marking Flag]`, colle les cases les unes aux autres, sans espace entre elles, chaque image dessinant sa propre bordure si elle en a une. Une histoire qui s’en sert demande Datajack 3.13 : le format des histoires passe en 3.13. Les cases du Démineur se touchent désormais. » / « Sur une grille qui marque, un clic droit ou un appui long entre deux cases ne fait plus rien : le texte ne se cache plus quand un clic manque sa case. »
- Codes done (2026-12-18, 26cc395 + review fixes 17a75ba + sample 9e4abb2): `[ask code: Vault door = swordfish | sword fish]`, the decision `right`/`wrong`, `, exact`; loose matching folds case, accents, spaces and typography (’ to ', guillemets to ", œ, æ, ß), keeping punctuation; field 64 characters counted after trimming (browser maxlength with slack, the presenter refuses past 64); code field without autocapitalize/autocorrect/spellcheck; the log stores right/wrong on the code's stop, never the text; the map, the guided search and drawn paths follow both answers (`runtime/stopMoves.ts` shared by findPath, stagesAhead, playing); import problems codeWithoutAnswer, codeNeverAsked, codeTooLong, invalidAskCode; format 3.13 in `formatAfter32`. Guide section 24 "The player's name, codes and timed choices". Combined review of codes, grids and picture tags: grids and picture tags clean, codes' findings fixed in 17a75ba. Maintainer's choice: Knee-Deep's talking door stays a choice (the typed riddle noted for the dungeon crawler); codes shown in a new minigame, **Riddles** (a sphinx, two riddles retried in a `[loop]`, a pass code `, exact` opening the gate once in a later game through `[remember]`; rock-paper-scissors' sounds, no cover). 2254 + 7 tests, lint 0 + cycles; ask-code, minigame-riddles, sample-knee-deep, samples-shelf, samples-new-project, sample-page-cuts, every-path-options, preview-map, map, map-keyboard, map-lines, map-pages, storyboard-endings pass. For the CHANGELOG: EN "`[ask code: Vault door = swordfish | sword fish]` asks the player for a code, up to 64 characters, typed or pasted: a riddle's answer, a door's code, a pass code a game made elsewhere gives its winners. The decision named holds right or wrong and is tested like any decision. Case, accents, spaces and typography (curly apostrophes, guillemets, œ) do not count, unless the tag ends with `, exact`. The log says a code was entered, right or wrong, never what was typed; saves and the map keep only the result, and the map follows both answers. A code without an answer, an answer too long to type, and a test of a code never asked are reported. Needs Datajack 3.13." / "Samples: Riddles, a new minigame: a sphinx's two riddles, answered in your own words and retried in a loop, and a pass code that opens the gate once in a later game." FR « `[ask code: Porte du coffre = sésame | sesame]` demande au joueur un code de 64 caractères au plus, tapé ou collé : la réponse d'une énigme, le code d'une porte, ou le code qu'un jeu fait ailleurs remet à ses gagnants. La décision nommée vaut right ou wrong et se teste comme n'importe quelle autre. Majuscules, accents, espaces et typographie (apostrophe courbe, guillemets, œ) ne comptent pas, sauf si la balise se termine par `, exact`. Le journal indique qu'un code a été saisi, bon ou mauvais, jamais ce qui a été tapé ; les sauvegardes et la carte n'en gardent que le résultat, et la carte suit les deux réponses. Sont signalés un code sans réponse, une réponse trop longue pour être saisie et le test d'un code jamais demandé. Nécessite Datajack 3.13. » / « Exemples : Énigmes, un nouveau mini-jeu : les deux énigmes d'un sphinx, à résoudre avec vos propres mots en réessayant autant qu'il faut, et un code de passage qui ouvre la porte une seule fois lors d'une partie suivante. » Codes, grids, picture tags and MIT are in; next: every word in JSON (per-area files, after FOV Atlas's per-page split lands), then the samples review and Knee-Deep fixes.
- Every word in JSON, first task: the message compiler (2026-12-18, this commit), no package migrated yet. FOV Atlas's `messageFile`, `messageSyntax`, `compileMessages` and `emitMessages` (with the per-section emission of `5968a2e`) live in a new build-only workspace package, `packages/messages` (`@cyberdeck/messages`, TypeScript Node runs directly; `@messageformat/parser` 5.2.0 pinned as in FOV Atlas); no package imports it. `npm run messages` (`scripts/compileMessages.mjs`) compiles each package listed in `messagePackages.ts` (datajack, stage, cyberdeck, sections empty for each, plus the compiler's fixture) from `packages/<package>/messages/<language>.json` into its `src/i18n/generated/`; a package without `messages/` is skipped and must have no generated folder. Layout adapted to the folder-cycle rule: `generated/messageTypes.ts` at the top, `generated/<language>/messages.ts` (messages, `formatCount`, `sectionLoaders`) and `generated/<language>/<section>.ts` below it, so the folders import one way; `eslint/layers.mjs` places `i18n/generated` and each language folder under `i18n/` itself (stage's `shared`/`ports` now sit below its `i18n`). The runtime (`select`, `plural`) is stage's `shared/messageFormat.ts`, exported as `@cyberdeck/stage/messageFormat`. Generated modules have no `max-lines` and no `max-len`. Tests: FOV Atlas's messageFile, messageSyntax and compileMessages tests (the runtime cases moved to a fixture whose committed output is typechecked and imported: description, parameter, plural with `=0`, ordinal, select, a section loaded on demand), the staleness test per package, messageFormat in stage; 2332 + 7 tests, typecheck, lint 0 + cycles; `npm run messages` leaves no diff. CLAUDE.md (Packages, Layers, sizes, Generated files) and README's package table updated. Next: the datajack migration as the pilot.
- Every word in JSON, datajack pilot (2026-12-18, 9413c0d, f504d3d, a3e53ac and this commit): every word of datajack's seven tables (app, error, gallery, landscape, library, pin, profile) is in `packages/datajack/messages/{en,fr}.json` (178 keys, area-prefixed, each with its `"@key"` description, ICU named parameters, CLDR plurals with French `one` for 0 and 1, `\u00a0` and ’ kept); the old `src/i18n/*Messages.ts` are gone. No lazy sections: the profiles and library screens read most words at startup and the whole file is small, so `messagePackages.ts` keeps `sections: []` and nothing reads `sectionLoaders` yet. Sentences built in code became whole messages picked by `src/i18n/librarySentences.ts`, `profileSentences.ts` and `errorSentences.ts` (erased data, sample not loaded, autosave or slot, PIN wait in seconds or minutes, export with or without PIN, file with or without its date formatted by `Intl.DateTimeFormat`, chapters missing); the French « de »/« d’ » before a list opening with « un » is a select (`opening: article | title`) the English message words the same both ways. The library screen sorts the games with an `Intl.Collator` for the interface language (`useLibraryGames`'s `entries`; `GameLibrary.list` does not sort); counts go through ICU `#` and `{count, number}` (Intl.NumberFormat), no count is shown alone so `formatCount` is unused in datajack. Reusable pieces, in stage: `i18n/compiledMessages.ts` (`useCompiledMessages(languages, locale = useLocale())`, `CompiledLanguages<Shared>`: a package's generated language modules → reactive messages), `i18n/messageWords.ts` (`wordsFor`, `styledMessage`, `code`, `StyledMessageParts`), `components/StyledMessage.vue`, all exported from the barrel; per package a `src/i18n/messages.ts` (`datajackLanguages`, `messagesIn(locale)`, `useDatajackMessages()`), a `tests/i18n/cutMessages.test.ts` listing every cut message and a `messageFiles.test.ts` requiring a description per key. `eslint/vue.mjs` holds `BARE_STRING_ATTRIBUTES` for the packages in `MIGRATED_PACKAGES` (datajack); stage and cyberdeck join it as they migrate. `engines.node` >=22.18.0, README and CLAUDE.md (Setup, Layers, Adding a feature, French text, Finishing step 6) updated. The move changes no wording: a throwaway comparison of the old tables against the compiled messages (every key, names, counts 0–999 including 0, 1, 2, every install outcome, every error) matched in both languages; only `untitledChapters` at 0 is never called. 2349 + 7 tests, typecheck, lint 0 + cycles, `npm run messages` no diff; 29 web checks reaching Datajack (library-web, profiles-web, library-erase, library-settings, samples-shelf, french, profile-pin, profile-export, illustrations among them) and the 4 Datajack desktop checks pass. Stage's migration should reuse `useCompiledMessages` (stage's own `useMessages` and its `{ en, fr }` tables go then), `wordsFor`/`styledMessage`, the per-package `messages.ts` + `*Sentences.ts` split, and add itself to `MIGRATED_PACKAGES`. Next: the stage and cyberdeck migrations, which may run in parallel.
- Every word in JSON, stage (2026-12-18, 4a7734a, 42d605a, 331ca77): 328 keys in `packages/stage/messages/{en,fr}.json`, read through `src/i18n/messages.ts` (`stageLanguages`, `messagesIn`, `useStageMessages`, not in the barrel); `aroundValue` in `messageWords.ts` (About's licence link); `archiveSentences.ts` behind the unchanged `@cyberdeck/stage/archiveMessages` subpath; `LOCALE_NAMES` became `language.names.*`; `storyLocale` in `locale.ts`; key segments start lower-case (`arrowLeft`, looked up by `wordForCode`). No sections (the player reads its words from the first screen). `useMessages` stays in `locale.ts` and the barrel until cyberdeck's migration, which removes it. Identical output proved against a1e7c79's tables (1911 outputs, both languages; counts ≥ 1000 now grouped by Intl). 2346 + 7 tests, lint 0 + cycles, 24 player checks pass. Wording to look at in the wording pass: English shows raw key codes (ShiftLeft, CapsLock); French `player.codeTooLong` « caractères » without agreement. Next: cyberdeck's migration (running), then the guide.
- Every word in JSON, cyberdeck (2026-12-18, 6574180, a1ba349, 7d4c52d, e5c5b99, 1a8f26e): every editor word in `packages/cyberdeck/messages/{en,fr}.json`; `src/i18n/messages.ts` imports stage type-only (the samples build reaches it from Node, where stage's barrel brings CSS), the composable in `useCyberdeckMessages.ts`; fragments became whole messages cut with `StyledMessage`; import problems in a `problem` area, one whole message per variant and per stage-directive hint; `problemSentences.ts`, `cssReasonSentences.ts`; language picker sorted by `Intl.Collator`; stage's `useMessages` removed. No sections: the editor ships every screen in one script, so a section would only defer a few kB (index.js 826 → 858 kB, 269 → 275 kB gzipped; a language module ~22 kB gzipped). Identical output proved against a1e7c79 (every key, 88 problem codes × subjects × suggestions); differences: counts ≥ 1000 grouped by Intl, `error.backupInvalidIdentifier` quotes plainly. 2359 + 7 tests, lint 0 + cycles + bare strings in all three packages, the whole web suite and cyberdeck-desktop pass. Next: the guide's words in JSON, then the wording pass (before/after list for the maintainer).
- Every word in JSON, the guide (2026-12-18, 908e6b7, 3ce45d1, 5773ab7, 2ceb6aa): 278 messages in `docs/guide/messages/en.json` (one per paragraph, list item, cell, heading, caption, alt text; section titles one key each; repeated table headings under `tables.*`), the structure in `docs/guide/guide.template.html` (`{{ key }}`, links `{{ key name=<a href="…"> }}`, addresses kept out of the JSON), inline tags allowed for a package marked `tagged`; compiled into `packages/messages/guide/` (Node-only, typechecked with the build tooling); `scripts/guidePage.mjs`, `guideFiles.mjs`, `buildGuide.mjs`, `guideLayout.mjs` (publish filter: no template or messages in the site, docs or desktop), `guideMarkdown(html)` pure; `npm run guide`, `guide:images` builds first, `release` builds. Built `index.html` equal to the old page with whitespace collapsed; guide.md the same apart from three code spans no longer broken across lines. Two old faults fixed first (an alt text's straight quotes, four unescaped `>`). 2367 + 23 tests, lint 0 + cycles, online + animated-picture checks pass. Next: the review fixes of the migration (running), then the wording pass.
- Review fixes of the JSON migration (2026-12-18, 78bbc90, 1702613, f3106ee, 70865f9, 1e52b2b): whole messages for glued phrases (`storyboard.memoryUses`/`counterUses`/`optionWithCondition`, `index.useWithValues`, stage `look.contrastWithBorders`; core `StoryWords.holding`/`several`), stage `shortListText`; the compiler refuses edge white space, a missing `"@key"` description (guide included) and a language outside `LOCALES`; it emits `generated/languages/index.ts`, read through stage's `messagesOf` (`@cyberdeck/stage/compiledMessages`), `LOCALES` in stage `src/i18n/locales.ts` (`@cyberdeck/stage/locales`); `cutAround` in `@cyberdeck/stage/testing`; max-len off only for generated folders; a test that every messages folder is listed; desktop `messages/` for the unsaved-changes dialog and the folder-picker titles (`dialogMessages(language)`). The editor's built-in sample story stays in code as story content (CLAUDE.md). Same words before and after (proof script on both trees). 2397 tests, lint 0 + cycles, 14 web checks and 6 desktop checks pass. Next: the wording pass (proposals per package and the guide, before/after lists for the maintainer).
- Wording, stage (2026-12-18, e277524): `cyberdeck-review/wording/stage.md` applied whole (47 English, 23 French keys: keys named as players say them, Left Shift, Right Ctrl, Caps Lock, Keypad +; the new-game question, restored saves, code log lines, the stopped story, settings help and its three reset buttons "Back to default …", the About licence line, archive errors), with the maintainer's answers on top: English contractions in every other English message that had a full form (12 more: `about.install.*`, `archive.notZip`/`lockedZip`/`notAGame`/`invalidJson`/`alteredFile`, `player.skipsReadTextOnly`/`fullscreenUnavailable`/`storyLockedUntilEnding`, `settings.menuButtonsHelp.*`, `settings.keyPositions`), curly ’ and “…” (the file had no straight quotes left), « paramètres » (`look.inDepth` « Paramètres détaillés », `settings.motions.system` « Selon les paramètres du système »), Route « itinéraire » (`map.routesExplored` « itinéraires explorés »; every other « parcours » of the package means Path). No « exemple » in stage. `@input.keys` description updated. Tests and checks quoting the old words follow (stage tests, datajack's archive-error expectations, 11 web checks). `npm run messages` no other diff, typecheck, lint 0 + cycles, 2375 tests, 20 player and library web checks pass. The README Vocabulary's French word for Route is left to the editor pass. For the CHANGELOG: EN "The player speaks plainly: keys named as on the keyboard (Left Shift, Keypad +), shorter questions and notices, everyday words in settings and errors." FR « Le lecteur parle plus simplement : touches nommées comme sur le clavier, questions et avis plus courts, mots de tous les jours dans les paramètres et les erreurs ; la carte parle d’itinéraires explorés. »
- Wording, guide and README (2026-12-18, f46b58f, 444a97a): `cyberdeck-review/wording/guide.md` applied whole (94 messages), with the maintainer's answers on top: contractions in 21 more guide messages, "is true" for a condition met, "box" in the Graph and "card" in the grid and tree, "not written in French yet" in place of "hollow" (no Vocabulary entry), the State sentence dropped from "What your players see", curly quotes in the Import tab's alt text (it quotes the new `problem.unknownDecision`), the library's buttons as Datajack now names them ("Load a save or a progress file…", "Export the progress"). README: "is true" for conditions (Chapter row, syntax table, Decisions, Index), Vocabulary "Made by use" → "Not declared", "Back to default keys" and the two library buttons; no French word for Route or Path, as the README has no place for French terms. Screenshots not retaken (the apps' wording is still changing): `npm run guide:images` at the end. `npm run guide`, 0 tests failing, lint 0 + cycles, online check pass. For the CHANGELOG: EN "The guide reads more plainly: shorter sentences, steps for the longest paragraphs, and the word tag introduced where it's first used."
- Datajack wording pass (2026-12-18, this commit): the accepted list of `cyberdeck-review/wording/datajack.md` with the maintainer's answers on top, in `packages/datajack/messages/{en,fr}.json`: 47 English keys (verbs leading: `library.cannotOpen` "Couldn’t open {gameName}: …", `profile.gameInFile`, `profile.exportFailed`; possessives "{gameName}’s saves"; contractions everywhere (A1), also `library.notASave` (’ for a straight '), `profile.notProfileFile`, `profile.whoIsPlaying` "Who’s playing?"; `library.progressToFile` "Export the progress"; PIN, erase and sample sentences in spoken English) and 19 French keys (sentences for `library.removed` and `library.install.installed`, « Impossible d’… » for `profile.gameInFile` and `folderNotChosen`, « Fermez Datajack, puis… », « paramètres » everywhere, the browser’s own included (A4), « échantillon » kept for samples (A3)). No straight quotes were left to curl (A2). Tests and checks asserting the old words follow (library-erase, library-per-profile, profile-export and its desktop twin, profile-pin, progress-file, saves, touch). Not applied: the guide’s `players.gameSaves` still names the button "Load a save or progress…" (the guide is another task’s file). For the CHANGELOG: EN "Datajack’s messages are clearer and read as spoken English: “Couldn’t open…”, the steps when a PIN is forgotten, what erasing keeps." FR « Les messages de Datajack sont plus clairs : “Impossible d’ouvrir…”, les étapes en cas de code secret oublié, ce que l’effacement conserve. » `npm run messages` (only datajack’s generated files change), typecheck, lint 0 warnings, unit tests pass; checks library-web, profiles-web, library-erase, library-settings, samples-shelf, french, profile-pin, profile-export, touch, library-per-profile, progress-file, saves pass.
- Wording, editor (2026-12-18, 7c5848c): `cyberdeck-review/wording/cyberdeck.md` applied whole (62 English, 43 French keys: import problems that say what to do, no "hollow ·", "identifier", "caret" or "focus", storyboard and Definitions notices, Index intro and warnings, errors, Export details, « un [loop] », `cast.fontWidth` 125%), with the maintainer's answers on top: English contractions in every message with a full form that reads naturally contracted (about 75 more, the 21 `problem.invalidStageDirective.*` among them; "as it is", "until it is", "would" kept whole), curly ’ and “…” in every English message (MessageFormat's quoting apostrophes untouched), "is true" for conditions (`problem.everyOptionConditional`, `index.warning.testedNeverGiven`/`valueTestedNeverGiven`/`memoryTestedNeverRemembered`), `definitions.madeByUse` "Not declared"; French « échantillon » (`projects.newFromSample`, `samplesIntro`, `startFromSample`, `sampleExists`; `import.useSample` keeps « exemple »), « paramètre » (`cast.notUsedHelp`, `index.shownHelp`), Route « itinéraire » (`storyLevel.storyKeys`, `conditionHelp`, `applyToRoute`; every other « parcours » means Path), the Graph's « cases » (`storyboard.graphHelp`/`graphKeys`; no « bloc » there). 166 English and 52 French values in all; descriptions fixed ("an illustration", `@storyboard.backToStart`, `@storyboard`). Not applied: the two `desktop:unsavedChanges.*` items of the list (outside this task's files). Tests and checks quoting the old words follow (6 cyberdeck tests, 10 web checks). `npm run messages` no other diff, typecheck, lint 0 + cycles, `npm test`, 33 editor web checks pass on offset 30 (story-level-graph-blocks too: its earlier "Nothing matches .story-level" was the port clash). For the CHANGELOG: EN "The editor speaks plainly: import problems say how to fix them, everyday words instead of jargon, contractions and curly quotes." FR « L’éditeur parle plus simplement : les problèmes d’import disent comment les corriger, des mots de tous les jours plutôt que du jargon ; les jeux fournis sont des échantillons, et des chapitres sous une même condition forment un itinéraire. »
- W8 done (2026-12-18, f84271d): tag completion and stage-directive problems read core's `STAGE_KEYWORDS` and
  `CONTROL_DIRECTIVE_NAMES` minus `HIDDEN_DIRECTIVES`; key mapping in `i18n/directiveMessages.ts`; descriptions for
  ask code, list, shuffle, take, decision multi lasting (en, fr); a test that every offered directive is described in
  each language. 2383 tests, typecheck, lint 0 warnings, chips check pass. CHANGELOG line added.
- W1 done (2026-12-18, 009bd1b): `playerFormatVersion` is an ordered table of format rules (`FORMAT_RULES`, one
  comment each); a list's size compared with a counter needs 3.3 at any depth of and/or and in chapter conditions
  (two counters compared in a chapter condition now need 2.1, missed before); format comments fixed; Blackjack's
  archive says 3.3. 2385 tests, typecheck, lint 0, checks samples-shelf, minigame-blackjack, chapter-conditions,
  option-conditions pass. CHANGELOG line added.
- W6 done (2026-12-18, 343097e): `player/useAskedQuestion.ts` gives `askedField` and `askedLabel`; usePlayerGame,
  usePlayerScreen, useCues, useShownParts, usePlayer and PlayerView carry one asked part, rendered by one AskForm;
  `player.confirmName` renamed `player.confirmAnswer` (same words); ask tests in `askedQuestion.test.ts`. 2380
  tests, typecheck, lint 0, checks ask-code, ask-number, names-timed-accessibility, minigame-riddles,
  minigame-rock-paper-scissors pass. Nothing user-visible.
- W10 done (2026-12-18, bba6467): the `TextField` port gives the caret marker's box (`caretBox`) and follows the
  field's scroll (`followScroll`), DOM reads only in `platform/browserTextField.ts`; `useTagTextEditor` owns
  `completionPosition` (4 px gap), tested with a fake field; `TagTextEditor.vue` only binds. 2384 tests, typecheck,
  lint 0, checks chips, page-edit, definitions, storyboard-editing, tree pass. Nothing user-visible.
- W2 done (2026-12-18, c84be24): one story walk in core, `runtime/storyWalk.ts` (`readOnToStop`, `movesFrom`,
  `takeMove`, `branchAt`; was `stopMoves.ts`), used by `findPathTo`, `stagesAhead`, `exploreStory` and
  `findGuidedPath`; `FoundPath.moves` includes code moves; `takeMove` throws on a move that does not fit; path
  finding's budget counts stops read on only. 2390 tests, typecheck, lint 0, checks storyboard, map,
  samples-shelf, preview-from, pictures-ready, ask-code, preview-map pass. Nothing user-visible.
- W3 done (2026-12-18, 21c4472): `importer/offeredDecisions.ts` `offeredDecision(node)` (a choice's or a code's
  decision and values with lines) used at five sites; `readAskCode` in `importer/readControl.ts` shared by
  `controlValues` and `declaredValues`; `CODE_VALUE_NAMES`; `ImportProblem.nameAndValue` on the four name-and-value
  problems (the joined subject kept for `unknownDecisionValue`'s message); a page's predicted values name an
  `[ask code: X, exact]` decision `X`. 2394 tests, typecheck, lint 0, checks ask-code, ask-number, definitions,
  counters-voice-video, editor-web, clock pass. Nothing user-visible. W9 can read `nameAndValue`.
- W11 done (2026-12-18, 5c6d820): the profiles screen, PIN dialog and library PIN notice keep codes
  (`model/profileReports.ts`) worded in `i18n/profileSentences.ts` (remove question and folder report moved there);
  `LibraryStatus` 'said' became `{ kind: 'pin', outcome }` worded through `pinMessages`; the untitled-chapter
  article comes from the data. 2399 tests, typecheck, lint 0, checks profiles-web, profile-pin, profile-export,
  library-web, library-header, library-per-profile, library-erase, library-settings, languages, french pass
  (profiles-web on a rerun: a stale dev server held its port). CHANGELOG line added.
- W9 done (2026-12-18, 17c2aed): `i18n/problemSentences.ts` reads `ImportProblem.nameAndValue` for
  `counterNeedsNumber`, `counterTooPrecise` and `decisionValueStillUsed` (a name holding `: ` said whole);
  `tests/i18n/problemSentences.test.ts` (32 tests) covers every worded branch in en and fr. Tests, typecheck, lint 0,
  checks definitions, editor-web, french pass. CHANGELOG line added. Cyberdeck lane W8–W10 complete.
- W7 done (2026-12-18, 380c2c5): stage's views only bind: ☰ label (`menuButtonLabel`), new-game question
  (`newGameQuestionText`), gauge rows with percent, bar colour, spoken value and corner class (`gaugeCorners`), look
  corners (`useLookSetting.cornerFields`), each tested; `describeInput` reads key words through `messageWords`'
  `wordsForCode`/`optionalWordsFor`; `MAP_SIDES` declared once; subpath `@cyberdeck/stage/archiveSentences`;
  `stageLanguages` dropped (cyberdeck's and datajack's `languages` are used). Not done, older than the migration:
  ternaries in `SettingsControls.vue:39`, `SettingsGeneral.vue:101` (for audit #2). 2437 tests, typecheck, lint 0,
  checks menu-buttons, end-new-game, interface-size, minigame-battle, app-look, map, map-keyboard, map-pages,
  shortcuts pass. Nothing user-visible. Stage lane W6–W7 complete.
- W12 done (2026-12-18, 0edd3e7): the main process alone checks save folders (resolved paths) and answers a
  taken one with the code `FOLDER_TAKEN` (`shared/saveFolderChange.ts`), thrown on the page as
  `SaveFolderTakenError`; the profiles screen reports `folderTaken` and `nameRefused` by code, worded in
  `profileSentences.ts`, no translated `Error`s; `ProfilesView` reads the picked file through the injected
  `pickedFile`. Tests, typecheck, lint 0, checks profiles-web, profile-export, profiles-desktop,
  library-per-profile-desktop, profile-export-desktop pass. CHANGELOG line added.
- W5 done (2026-12-18, 6833319): `eslint/clock.mjs` holds every `no-restricted-syntax` ban: `import()` and
  `import('…').Type` banned in all package sources except a module in the same folder (crosses no layer), repeated
  in pure code's blocks before the clock and chance bans; tried by hand on throwaway files (upward and cross-package
  forms fail). The compiler writes no section types or `sectionLoaders` for a package without sections (fixture
  output unchanged, test added); `MIGRATED_PACKAGES` dropped; CLAUDE.md lint list updated. Tests, typecheck, lint 0,
  `npm run messages` leaves no diff, checks library-web, editor-web, french pass. Nothing user-visible.
- W4 done (2026-12-18, 73ac799): `memoryProjectStore` in cyberdeck `src/platform/`, entry
  `@cyberdeck/cyberdeck/sampleBuilding`; `scripts/samples/sampleArchives.ts` imports it and `@cyberdeck/stage/samples`,
  no relative reach into `src/` or `tests/`; Knee-Deep's earlier names in `docs/sample/knee-deep/previous-names.json`;
  history comments gone; the 9 archives byte-identical before and after. Tests, typecheck, lint 0, checks
  samples-shelf, sample-knee-deep pass. Left: root `sampleBuild.ts` imports `./packages/stage/src/app/samples`
  (for audit #2). Core lane W1–W5 complete.
- W13 done (2026-12-18, bd2f110): `useLibraryPanel` gives `panelText` (chapters, question, erase choices, start
  label, progress file name), worded by the pure `panelText` in `gamePanelText.ts`; `LibraryGamePanel.vue` only binds
  it; tested without mounting. 2462 tests, typecheck, lint 0, checks library-web, library-header, library-erase,
  library-settings, french, progress-file pass. Nothing user-visible.
- W14 done (2026-12-18, 744d755): `useProfilesScreen` (404 → about 230 lines) composes `useProfileExport`,
  `useProfileImport` and `useProfilesStatus` (problems and reports as codes; `attempt`, `refusesName`); state out
  through `shallowReadonly`, only form fields writable (`renamingName` split from `renamingId`); each composable
  tested without mounting. Tests, typecheck, lint 0, checks profiles-web, profile-pin, profile-export,
  profiles-desktop, profile-export-desktop pass. Nothing user-visible. **W1–W14 complete.** Next: audit #2 (same four
  scopes, fresh reviewers); leftovers to judge: ternaries in `SettingsControls.vue:39`, `SettingsGeneral.vue:101`,
  root `sampleBuild.ts` importing `./packages/stage/src/app/samples`.
- X2 done (2026-12-18, 353ae02): the root build files import stage through its entries (`/samples`, `/splash`,
  new `/offline`, new `/presetLooks`: `look/presetLooks.ts` imports nothing, since Vite 8 hands a config's bare
  imports to Node; `appLook.ts` re-exports it); core's unused `./isOneOf` entry removed; `eslint/layers.mjs`
  `buildFileBlock` bans relative imports of `packages/*/src/` from root `.ts` and `scripts/` (the message compiler
  allowed); `sampleBuild.ts` cache and unused exports, `repositoryRoot` in pagesSite/packageRelease, cover layout
  done (the `ChapterDocument[]` cast kept: the store port returns `unknown[]`). Both web builds byte-identical
  (64 files); 2470 tests, typecheck, lint 0, checks samples-shelf, online pass.
- X1 done (2026-12-18, 8c4d3e9): `useLibraryGames` (368 → about 190 lines) split: `useLibraryScreen` composes
  `useLibraryStatus` (status line as codes: `tell`, `fail`, `clear`, `tellPin`), `useLibraryQuestions` (`confirming`,
  `ask`, `questionFor`, `askEraseAll`), `useLibraryFiles` (install, drop, drag, `loadSave`, `progressFileUrl`) and
  `useLibraryGames` (list, cards, language, play, show, start over, remove, erases); state out read-only; each tested
  without mounting. C8/C9: `PanelText.asked` holds the question, `useLibraryPanel` asks `questionFor`. Tests,
  typecheck, lint 0, checks library-web, library-header, library-erase, library-settings, library-per-profile,
  profile-pin, progress-file, french, library-per-profile-desktop pass. Nothing user-visible.
- X4 done (2026-12-18, 0471908): a pure `cardFace` in `projects/storyboard/cardText.ts` words each grid card;
  `useStoryboardLabels` hands out the faces, path titles, the picker's chapter and scene titles and the add-page
  label; `useStoryboardEditing` words the problems (`editProblems`, `describeProblem` injected through
  `useStoryboardTab`); StoryboardCard, Grid, Toolbar, Inspector and PageProblems only bind. Tests, typecheck, lint 0,
  14 storyboard checks (storyboard*, tree, tree-nested, french, text-view, page-edit, panel-focus, scenes) pass.
  Nothing user-visible.
- X3 done (2026-12-18, f7dfac7 and its parent): `scripts/samples/sample_sounds.py` shared by the seven sound
  generators (Blackjack's loop as `loop_length`, the noise variants through `attack`); single-letter names renamed
  in every generator (only `_` left); all 370 regenerated files byte-identical (WAV stand-in for ffmpeg,
  `PYTHONHASHSEED=0`). Found, open: Sakura's `eye()` names its iris gradient from `hash(...)`, so ids change per
  run (fix: a fixed id, regenerate the Sakura zip); Knee-Deep's generator gives other `dwarf-hurt.svg`,
  `dwarf-ko.svg`, `policy.svg` than its committed zip (older than X3; decide which is right).
- X5 done (2026-12-18, bab5ea3): the project model, the projects screen and the storyboard keep outcomes, not
  sentences: `session/outcomeMessages.ts` (`createOutcomeMessages`) keeps a wording or the caught error, worded in a
  computed; `act`/`tell` take `() => string`, values captured when the command runs; the storyboard keeps
  `hintWording` and the unsaved-changes question as wordings; `sampleError` keeps the sample. Tests switch language
  after each kind of message. 2485 tests, typecheck, lint 0, checks editor-web, french, storyboard,
  storyboard-editing, samples-new-project, project-from-game, editor-erase, page-edit, docx, definitions,
  cyberdeck-desktop pass. CHANGELOG line added. **X1–X5 complete.** Next: audit #3 (cyberdeck, datajack, root
  scripts and eslint).
- Y1 done (2026-12-18, 9fe3fe3): audit #3 D1–D3 (D2: a progress file whose store read or write fails is said
  with `progressNotWritten`, tested), audit #2 C1–C4, C6, C7 (`useDatajackSection` in 9 views, `inDialogLanguage`
  private, `keepSafe` from `datajackLanguages`, install messages take name and release apart, gallery's seen line
  from its presenter); C5 left (close dialog in the system language, documented). Tests, typecheck, lint 0, web
  checks (library-web, progress-file, profiles-web, french, library-header, illustrations, touch, library-erase) and
  all 6 desktop checks pass. CHANGELOG line added.
- Y2 done (2026-12-18, 540a46e): audit #3 1–4 (problems as `Pick<ProblemLine>`, one `problemWording`/`useProblemWording`,
  graph box names from the presenter, inspector content and tree rows from `useStoryboardLabels`) and audit #2 N2,
  C1–C7 (`useStoryLevel.pressKey`, `common.line`/`usedNowhere`, `inEveryLanguage` over `LOCALES` builds story words and
  `keepSafe`, `joinSentences`, no `'en'` defaults, marker symbols keyed by kind); N1 left (directive aliases need core
  exports). CLAUDE.md's adding-a-language line updated (story words follow `LOCALES`). Tests, typecheck, lint 0,
  13 checks (storyboard*, tree*, story-level-graph-blocks, definitions, editor-web, french, text-view, shortcuts,
  page-edit) pass. Nothing user-visible.
- Y3 done (2026-12-18, four commits up to 2f58831): splash fallback from stage's `splash.stillLoading`, one
  `<small lang>` per language, English first (screenshot checked); C1–C6 (`tone` attack with sounds unchanged,
  `SAMPLES_FOLDER` in `@cyberdeck/stage/samples`, `DEFAULT_APP_LOOK`, `scripts/workspaces.mjs`,
  `buildConfigEntryBlock` bans non-type imports in stage's build-config entries, presetLooks comment); Sakura iris
  ids from their colours, zip rebuilt (ids only, renders identical); Knee-Deep: the generator is right (af132dd
  rewrote the transforms, three zip entries dated 11-16), its three SVGs put in the zip (renders identical). Tests,
  typecheck, lint 0, checks online, samples-shelf, sample-knee-deep, sample-zip pass. CHANGELOG line added. The
  architecture audit gate passes.
- Y4 done (2026-12-18, two commits up to 6c0791f): stage C1 (key-row add label, full-screen label and the
  waited option's aria-label from their presenters, tested), C2 (the late-read `askedLabel` lambdas commented: the
  playback ties them in a cycle), C3 (`AskedField.kind` dropped); core C1 (`branchAt` spends the budget), C2
  (`ProfileMemory` named once), C3 (`textsShownBy` in `format/storyNodes.ts`), C7 header; cyberdeck N1
  (`importer/directiveShapes.ts`: bare names, aliases, refused, character directives, pinned by a test, read by tag
  completion); core C4–C6 and the Python names were done by X2/X3. Tests, typecheck, lint 0, messages no diff, 17
  checks pass. Nothing user-visible. **Cleanup sweep Y1–Y4 complete.** Next: CLAUDE.md "Finishing a version".
- Z3 done (2026-12-18, three commits up to 10a37b6): the desktop store throws `progressNotRead` on a failed
  progress read (null only when missing); the merge, language pick, play/map and profile export stop on it; refresh
  skips the unreadable game and names it (`library/storedProgress.ts`). French « du profil » / « du jeu ». The name
  refusal clears on input and names the holder (`nameHolder`). The samples have no French descriptions (nothing
  changed). Tests, typecheck, lint 0, checks progress-file, profiles-web, profile-pin, samples-shelf, french,
  library-per-profile-desktop, profiles-desktop pass. Stage's side (player and in-game map on a rejected read) sent
  to Z1. CHANGELOG lines added.
- Z2 done (2026-12-18, four commits up to 6fa2801): Rename focus and Escape through a header screen port
  (`projects/projectHeaderScreen.ts`, `platform/browserProjectHeaderScreen.ts`), tested with a fake; block limit
  with its unit and its value restored; a wrong Word file named (`error.notDocx` takes `fileName`); tag completion
  tied to its field (`aria-controls`, `aria-activedescendant`, labelled list). Tests, typecheck, lint 0, checks
  chips, docx, french, storyboard, storyboard-editing, storyboard-grid, editor-web pass (editor-web, storyboard-grid,
  chips extended). CHANGELOG lines added.
- Z1 done (2026-12-19, eight commits up to 91d8795): resume clears the stop before restoring; CRC indexed read;
  importEdits comment; splash from compiled messages (`@cyberdeck/stage/messages` through Vite's `runnerImport`);
  focus rings on edge-to-edge tiles (4 px cyan, 8 px black) and the asked field's OK; a code asked keeps its page in
  the text box (`PlayerScreen.codePage`), "answer" wording en+fr; `archive.notAGame` says what to choose
  (`notZip` kept, shared by backups and profile files); Minesweeper long press; an unreadable progress stops the game
  before it starts (`Playback.stopBy`) and writes nothing, Datajack's map and gallery stay shut with a note
  (`ScreenProblem.vue`). 2,490 tests, typecheck, lint 0, 15 checks pass. CHANGELOG lines added. Z1–Z3 complete.
- Release 3.13.0, steps 2–6 (2026-12-19): all web checks (1,255 steps) and all desktop checks pass after Z1–Z3
  (a first run's sample-knee-deep stuck-detector failure passed twice alone: load from parallel agents). French
  reread (d9f6bdf): 24 strings (no « de » before a name, tense, calques, ICU `one`, « sésame »); left for the
  maintainer: « ajout de Aube » in the install report, PgUp names between apps, two "Move to Definitions"
  wordings, « {gameName} progression » file name.
- Release 3.13.0, steps 5–9 (2026-12-19): README rows on list sizes (Datajack 3.3) and codes, versions 3.13.0
  everywhere, CHANGELOG dated (2df4128); guide screenshots retaken (98f65db); `npm run release` built
  `release/v3.13.0` (Cyberdeck and Datajack for Linux, Windows and the web, the documentation, three sample packs,
  SHA256SUMS). Committed locally; pushing and tagging are the maintainer's (see "Held pushes and tags"). The
  maintainer's final review: `~/Desktop/vscode-workspace/cyberdeck-review/FINAL.md` (decisions, open points,
  Knee-Deep play, push commands).
- Maintainer's answers to FINAL.md (2026-12-19): B1, the cot is meant to give a new bargain at a cost without a
  delve: behaviour kept, wording fixed (f63c8ea: "a new bargain on the shelf by morning"). B2 and B5 (d121c1a):
  install reports « ajout du chapitre Aube » / « des chapitres … », progress file « Progression du jeu {gameName} ».
  3.13.0 stays unpublished; the crawler joins it.
- Remember the option I picked done (2026-12-19, a3443f3): `PlayerSettings.rememberOption` in Accessibility, off by
  default (`useRememberedOption.ts`); one place for every choice (the last option picked; the last option when a
  choice has fewer), not per decision; held Enter or Space no longer presses an option; grids left out. Check
  `remembered-option`. The guide's Accessibility screenshot is retaken at the real release.
- Crawler task 3, the dungeon in core, done (2026-12-19, 7d31667): `[dungeon: Name]` … `[end]` maps (`#` rock, `.`
  floor, `+` door, capitals marks, spaces optional) and `[at X: play Scene, once | only if … | door, locked until … |
  way out = Value]`, the `[at]` belonging to the last dungeon above it; `StoredDungeon` in `project.dungeons` with an
  implicit decision named like the dungeon holding its ways out; `format/dungeons.ts` helpers for the walk; written
  back with the definitions; 10 error and 4 warning reports (en, fr: « donjon », « repère », « exploration »);
  completion knows `[dungeon]` and `[at]`; format rule 3.13. Left for task 4: no `markWithoutSentence` warning for a
  letter a `[walk … from X]` names. Left for task 9: Index, unused names and scene deletion knowing marks.
- Crawler task 1, buttons that stay, done (2026-12-19, ec75f22 + 8bed9c6): `[choice: Action below, buttons stay]`
  (comma optional, written back with it; grids do not take it). The runtime records the staging before a choice in
  parts cut at each `[wait]` and, when a pick leads back to the same choice with the option, gives them out one by
  one (`StoryRuntime.playStagingPart`, stage `useHeldStaging`); buttons held with `aria-disabled` and `.held`, focus
  kept, the remembered place restored; saves unaffected. Format rule 3.13. Battle's turn menu gains "Cheer {Mine}
  on" to show it (check minigame-battle). README, Vocabulary, guide, CHANGELOG. Left: a timed choice's clock keeps
  running during the hold (to pause it with task 5's walk buttons).
- Crawler task 4, the walk in core, done (2026-12-19, 98b3a28): `[walk: Undercroft from S facing north]` (facing
  optional, north by default), `[walk: Undercroft]` resumes. `snapshot.step` `{ type: 'walk', walk, dungeon,
  marksOffered }`, the position in `snapshot.dungeons[id]`; `runtime.walk('forward' | 'back' | 'turnLeft' |
  'turnRight')` returns `stepped | turned | bumped | opened | locked`; a closed door opens on a bump, a locked one
  plays its mark's scene; marks play their scene (`once` per square) and come back; ways out set the dungeon's
  decision. Sight 3 squares ahead and to each side, kept as `seen`. Saves `dungeons: { name: { square, facing, seen,
  played, opened, walk } }`. Log lines enter, mark, leave (stage `walkLog.ts`). A walk is one branching point on the
  routes map. `markWithoutSentence` skipped for letters a walk starts on. Runtime split: `walkPlay.ts`,
  `dungeonWalk.ts`, `heldChanges.ts`.
- Crawler task 5, the walk on the stage, done (2026-12-19, 7712a00, ab633ba, 8448b57): drawn views named by
  `[view: Cellar 2,2 facing east = cellar-corridor]` under the map (`viewOf`), else a sketch drawn from three squares
  ahead (`walkSight.ts`); `useWalk` (press, hold repeating every 280 ms, 200 ms moves, aria-live description),
  `WalkView.vue` framed 16:9 at the top, a cross pad right of it, held while a move plays; walk key bindings
  (arrows, rebindable), swipes, engine-made step, bump and door sounds (`platform/madeSounds.ts`); autosave after
  each move; a timed choice's clock paused while held. Cellar sample (10 samples, after Battle) in game mode,
  check `walk`. README Vocabulary "Dungeons" and rows, CHANGELOG. Left: the caption may keep the last move's
  outcome after a mark's scene; the check does not try Save/Load at a walk or a page reload.
- Crawler task 9, Cyberdeck, done (2026-12-20, 4e3387d + 044b9c8): the storyboard shows a walk as a card with a
  reactive SVG map (marks as letters, ways out lime, doors amber, start outlined); the Graph's "Walk: Cellar" box
  forks per way out and links the scenes its marks play (`graphBlocks.ts` split out); Cast & files lists drawn views
  per dungeon (`dungeonPictures` in core `format/dungeons.ts`, the place task 7's wall pieces join); the Index lists
  dungeons and marks; unused-name clean-up keeps a dungeon's decision (it deleted it before), its ways out, what
  marks test and its pictures; removing a scene a mark plays is reported; a dungeon nobody walks is noted. Deleting
  a dungeon's lines does not remove it, as lists. Check `storyboard-dungeon`. Left: the preview's path finder does
  not count marks' conditions (`findPath`'s `testedIdsOf`).
- Crawler task 10, the street, done (2026-12-20, 8ad3f55 + 0db64c8): `[choice: Visit as a street of shopfront]`,
  buildings as the character's pictures named like the values (`shopfront-chandler.svg`), a placeholder shopfront
  otherwise, the option's text as the sign; turns wrap, up or Enter goes in; works with buttons stay, the remembered
  option, game mode, keys and swipes; `invalidStreet`; format 3.13. Shared `useSceneMotion.ts` and `FramedView.vue`
  under `WalkView` and `StreetView`; `gridPicturesOf` became `valuePicturesOf`. The Cellar opens on Candlewick
  Lane. Check `street`.
- Crawler task 6, the dungeon map, done (2026-12-20, 08778ea): full screen from Map during a walk (squares seen,
  rock, floor, doors closed, open or locked as known, the party's arrow; centred and cropped to 25×13, stopping at
  the map's edges), a screen-reader summary; `[dungeon: Cellar, map top right]` for a 7×5 corner map in
  `FramedView`'s `beside` slot (`invalidMapCorner`); core `mapSquares`, a `party` hand change; the preview's State
  panel moves the party. Task 5's leftovers fixed: the caption clears after a mark's scene; `walk` check tries Back,
  Save and Load at a game-mode walk and reloads mid-walk. Locked doors keep their lock on the map until opened.
- Crawler task 7, composed views, done (2026-12-20, 4b49847, 76275e0, 78b6686, d005728): `[dungeon: Cellar, walls
  of stone, seeing 2 squares, map top right]` (one phrase reader, `DUNGEON_PHRASES`; sight 1–5 or `seeing {Candle}
  squares`, 0 too dark); wall sets as a character's pictures `stone-<piece>.png` (`front 1–5`, `front left 1–5`,
  `front far left 2–5`, `left 0–4`, `door …`, `backdrop`; right mirrored unless drawn; `core/format/wallSets.ts`),
  missing pieces drawn as brown stone; `[at B: show barrel]` pictures standing in squares, scaled by distance;
  `[view]` with a file replaces the composition. Bronze frame for walk and street; the game-mode notice below the
  view. Seen squares follow sight. Cast & files lists pieces. Left: completion for `walls of`, `seeing`, `show`.
- Crawler task 11, fight pieces, done (2026-12-20, 33d455f + 0560c45): `[sort: Turns = places of Speed, highest
  first]`; `[party: Bryn, Ash hurt, Wren]` / `[party: none]` cards with gauges (`[gauge: HP / 30 numbers on Bryn =
  HP]`), off unless written; `[shake: Bryn]`, `[flash: red on Bryn]` aimed (warning `aimedAtNewCharacter`);
  `[frame: Gilded on Wisp]`, `[overlay: Sparkles on Wisp]` / `behind Wisp` / `none`, one each per character, on
  stage and card, kept by saves. Battle: aimed red flash, sparkles while cheering. Check `party-row`. Left: the party
  row sits centred above the menu and covers the stage's middle; proposed: under the framed view in a walk or
  street, along the bottom edge otherwise, `at the top` as an option (asked the maintainer).
- Crawler task 8, dungeon sentences, done (2026-12-20, e3e3b61 + 4824336): `[at R: "…"]` lines (not a stop);
  `, shown on the map`; `[every step: add …, set … = random …, play X | "line", only if …]` (changes every step;
  the square's mark first, the step's scene or line only on a square that does nothing); `[step sound]`, `[bump
  sound]`, `[door sound]`; `[stop walking: Fled]`; `[place party: Cellar 6,6 facing west]`; completion for all and
  for `walls of`, `seeing`, `show`. Cellar: step counter line, 1-in-10 rats, a pit, the stairs on the map, a footstep
  sound. `stableIds.ts` names nested records. Left: `footstep.ogg` differs per generator run (Vorbis serial).
- Rooms wider than a corridor done (2026-12-20, 3b13ee9 + 8029ff1): pieces `far left 1–4` and `door far left 1–4`
  (right mirrored), drawn only where the lane beside the party's is open up to them, so corridors are unchanged
  (pinned by `roomView.test.ts`); the sketch draws them too. The Cellar has a 3 × 3 room (entered at 3,7); the walk
  check views it from its centre. `sample_sounds.py` encodes bit-exact, so sample sounds are byte-stable.
- Party row placement done (2026-12-20, 203e83c, the maintainer's call pending, on the decision list): under the
  framed view in a walk or street (the view shrinks), along the bottom edge in scenes (text box and menus move up),
  `[party: Bryn, Ash, Wren at the top]` along the top edge (`partyAtTop`, kept by saves); smaller cards (picture
  beside name and gauges). Check `party-row` at 100 %, 150 % and 390×844. Left: at 150 % in a walk "HP" squeezes to
  "H"; no completion for `at the top`; in a walk the framed view overlaps the top-right gauge's first letter.
- Crawler task 12, the Candlewick Undercroft, done (2026-12-20, 4646484 … ddb66cb): Wren, Bryn and Ilse; Candlewick
  Lane (chandlery, Lantern inn, the door); floor 1 brick with a 3 × 3 room, wax moth fight, salve crate, the carved
  riddle door (candle / bougie); Camp on the stairs; floor 2 vaults, a rotten floor dropping the party by the Moth
  Mother; rats and moths at random; turns by Speed, foes by simple rules; ward and poison overlays; ending "The wax
  runs true", a lost fight wakes the party at the inn. English and French (samples may now ship `<id>.fr.txt`,
  `translations: ['fr']`); `scripts/samples/dungeon_views.py` shared with the Cellar; every-step changes narrow sight
  on that step. Check `sample-candlewick`, core test `candlewickSample.test.ts`.
- Crawler task 13, the guide's crawler part (English), done (2026-12-20, 2769bae): a third part "Dungeons and fights",
  section 28 "Dungeons to walk" (13 short ideas, the Cellar as the worked example) and section 29 "Fights as scenes"
  (5 ideas). Four `Placeholder for later, once merged:` comments in the template (Observe, place name and compass,
  party beside the view, RPG menus) to fill before the release. The guide has no French file.
- Place name and compass done (2026-12-20, place name commit on main): `[dungeon: Cellar, named The cellar under
  the lane]`, `[at H: named The wax hoard]` (kept per language like ending names; saves keep the mark's letter as
  `area`); the name heads the walk's message box in amber small caps, a compass rose top right (north up, needle
  swings; snaps with less motion); streets show none; screen readers hear "Place: …" when it changes;
  `placeNameTooLong` warning. Core `format/placeNames.ts`, stage `useWalkPlace.ts`, `WalkPlacePanel.vue`.
- French samples done (2026-12-20, c6242cf): Sakura Week in French (`sakura-week.fr.txt`; tu between friends, vous
  from Sensei; the player's gender never marked; no « de » before a name); shelf names and descriptions per language
  (`inLanguages: { fr: { name?, description } }`, stage `sampleInLanguage`, Datajack's shelf and Cyberdeck's
  projects screen, `sampleCards.ts` split out); the Candlewick is « Les Caves de la ruelle des Mèches » in French.
  Check `french` plays Sakura Week in French; `sample-page-cuts` compares its 354 French pages. Left English: the
  `[shown]` counter names (definition block), the game's own name and description inside the archive (library card).
- RPG menus done (2026-12-20, 84eb416 … 2173909): `[foes: Rat, Rat, Bat]` / `remove Rat A` / `none` (lettered
  A, B…; gauges, aimed effects, frames, overlays `on Rat A`; along the top of the framed view or stage; saves keep
  it); `[choice: Target on foes]` / `on party` (options name cards by text, `> Rat A = Rat A`; a red rectangle on the
  foe's picture and card); `> Back = Back [cancel]` (Escape, right click, long press, two-finger tap; the next
  choice opens on the option picked there; `severalCancels`); `[walk: Cellar from S facing east, menu Camp]` (Enter,
  Space, E and a Menu button). The Cellar has three rats and a Camp. Check `rpg-menus`.
- Battle's cheer as a buff done (2026-12-20, 40dac18): the player's only; cheering uses the turn, the sparkles stay
  while it holds, the next Strike or special does ×1.5 (after the element, before the foe's guard), guard and potion
  keep it; Cheer not offered while it holds; reset per battle. Battle no longer shows held buttons (the Candlewick's
  check covers them).
- Translation and logic gaps and Observe done (2026-12-20, e7e357e … ca36d8b): dungeon lines kept per language;
  value words `[decision: Foe = Rat as le rat | …]` for `{Foe}` and the Journal; Journal names `[shown: MikaBond as
  Complicité avec Mika]`; the game's name and description per language (Cyberdeck's Details for other languages,
  Datajack's library card); joined picture names `[enter: attack-{Foe}-left]`; buttons stay when a pick leads
  straight to another choice; seen squares after every-step; U+00A0 width. Observe: `when observed` on a mark,
  `[observe: otherwise "…"]`; the Cellar's camp "Look around". Format 3.13 covers all. Note: a project saved earlier
  in this unreleased version with string dungeon lines fails the document check.
- Sound of the crawler done (2026-12-20, 29c815c … 49084dd): checks start browsers muted (`checks/harness.mjs`);
  walks silent unless the dungeon names its own sounds (the engine keeps only the street's door); original music
  by code (`scripts/samples/sample_music.py`, scores in `candlewick_music.py`): lane, undercroft, deep, battle, boss
  as loops, victory, inn, fallen as one-off sounds, and the Cellar's loop. Copies for listening in
  `~/Desktop/vscode-workspace/cyberdeck-review/music/`. Left: the Candlewick's own `[step sound: footstep]`.
- Crawler layout polish done (2026-12-20, 9d437ed … a851f8b): party beside the view (two columns, empty places as
  card backs) or `[party: …, hidden while walking]`; `[check party]` and a Party button (P) for the cards full
  screen; fights during a walk inside the frame (foes and entered characters over the view, choices in the panel
  under it); `[bg]` ignored during walks and streets (plain surround); movement pad bottom right; gauges and corner
  map never under the frame; frames hug the picture; compass 96 px; `[place: …]` heading for any scene (Sakura Week
  37 places per language). The Candlewick: foes as cards, targets on cards with `[cancel]`, `menu Camp` (Party,
  salve, Look around, Go on), `{Foe}` words, silent steps. Left: the view is small with wide side columns; empty
  places show as plain boxes; the target rectangle runs past the frame; French foe card names are character names.
- Guide crawler placeholders filled (2026-12-20, 3d1ca21): section 28 gains "A camp on the way" (`menu Camp`, `[check
  party]`, `[cancel]`), "Something to look at" (`when observed`, `[observe: otherwise …]`) and "Where the party stands"
  (`named` on the dungeon and on marks, the compass, the 40-character warning, `[place]` outside walks); section 29
  gains "The party beside the view" (two columns, card backs, `hidden while walking`, Party button / P), "Foes as
  cards" (`[foes]`, letters, `remove`, `none`) and "Picking a target" (`on foes` / `on party`, `[cancel]` in a loop);
  the party-row paragraph no longer puts the row under the view. Screenshots at release (`guide:images`).
- Crawler layout fixes done (2026-12-20, aaeb1a3, d35b320): a band of the same height above both party columns
  (top-corner gauges, corner map with its space kept whenever a dungeon of the story shows one there), so the cards
  start level on both sides and stay still between walk and fight; columns 280 px with the gauges and the map fitted
  to them, so the view is wider; empty places drawn as card backs (gilt lattice); a targeted foe's red rectangle hugs
  its picture and its frame, inside the view (a frame on a character is kept inside its picture's box too). Left:
  French foe card names (running), Wren male + Corin (running).
- French foe names done (2026-12-20, a905cfe): a character had one name for every language, so French cards, target
  options and plates showed "Moth". `[character: Moth as Teigne]` names a character in the text's language (kept by
  language like value words; plate, cards and choices on cards show it, tags and styles keep the written name; export
  writes it back; Datajack 3.13). The Candlewick's French text names Teigne and Mère-Teigne, and its check plays the
  moth fight in French. Open: the guide does not mention `[character: … as …]` yet (task 13).
- User decisions (2026-12-20) for the Candlewick: Wren is a man (the protagonist); Ilse replaced by Garran, a veteran
  male warrior (retired lane-watch sergeant who trained Bryn; heavy Strike, Bind wounds); Bryn the competent rookie;
  Corin, a lamplighter (temperament loosely after OneShot's Lamplighter, look our own), an optional fourth member freed
  from moth silk down a side passage (Throw oil hits every foe). Art and story agents running.
- Party check fits four (2026-12-20, cherry-picked from 4cfae6f): `[check party]` / the Party button lays up to four
  cards on one line, each a quarter of the width and shrunk to the height left under the header (the picture gives
  way first, never the name or gauges); two lines of two only in a room too narrow or tall; scrolling only as a last
  resort. `party-row` walks with four members and checks the cards fit at 1280×633, 1920×1080, 800×1000 and 150 %.
- Candlewick cast done (2026-12-20; art 2577ef3, 6f8d97d; story 82a3079, bb33969; ward picture dropped): Wren a
  man; Garran (retired watch sergeant, war-axe 5–8 at speed 1, Bind wounds +8 and cure) in Ilse's place, the ward
  dropped; Bryn the rookie; Corin the lamplighter optional, in a silk cocoon at the first floor's west dead end (mark
  L), freed after a guarding moth, joins at 12/20 HP with a pole 2–5 and 3 flasks of oil (2–3 and a 2-round burn,
  refilled at the chandlery); foes 12/18/60, plus 3/4/12 when four fight; floors named (The undercroft / Les caves,
  The deep vaults / Les voûtes profondes). Check and core test cover three and four.
- Safe steps after a fight done (2026-12-20, cd156b5 + guide): story-only, `only if` holds both parts. The Candlewick
  sets `Safe steps = 3` when a fight ends, lowers it on every step, and plays the wandering draw only `if Danger is 1
  and Safe steps < 0`; the core test finds seeds whose draw would have called a rat inside those steps, the check walks
  the three steps after the moth. The guide's "Every step counts" shows the pattern. Fights with several foes: engine
  design proposed to the maintainer, not started (it needs foe cards named from a value, see the report).
- Card portrait fixed (2026-12-20, 694df8c): a framed card's picture is drawn inset by the frame's width
  (`pictureStyle` in `partyCards.ts`, `CardPortrait.vue`), party members' framed cards too; the partyCards test
  checks the padding against the frame's width; party-row and candlewick checks pass. The tail-swing bullet is
  with the gradient-art task.
- Checks in parallel groups done (2026-12-20, ff6f917 + 392b270): `npm run checks` runs 4 groups balanced by
  `checks/output/durations.json`, offsets from `CHECKS_PORT_OFFSET` upward, shared dev servers; `checks:all` puts the
  desktop checks and `online` in a group of their own; one failure summary; a stopped run leaves no port held. Full
  web run 10 min 35 s, all passed (was about 40 min). Desktop checks not run in the agent's worktree (no Electron).
- Games folder done (2026-12-20, 674852b, cb1c9c0, 251a2bb, 7e50516, 32d3207, 610a940): the player's own Games
  folder plus Steam DLC and Workshop folders found by the main process, looked through at profile open and by "Look
  for new games", files taken kept per profile by hash, removed games listed with "Install again", own-folder files
  offered to the trash, `DATAJACK_STORE=steam` builds without the downloads link; desktop checks (new
  `games-folder-desktop`) and Datajack web checks pass. Open: `STEAM_APP_ID` is a placeholder, `STEAM_DLC_FOLDER`
  must match the depots, the README does not yet say how to build for Steam.
- Progress shared across languages done (2026-12-20, df62ae2 … b9908a8): imported translations take the first
  language's node ids by structure (choices, conditions, loops, plays, endings and breaks lined up in order, other
  nodes kind by kind between them, options by value); unmatched nodes keep their own ids; older editor projects are
  fixed on open, preview saves following; Datajack renames progress and saves when a newer export is installed;
  Sakura Week's and the Candlewick's French share every English id; endings carry over (browser-confirmed). New
  `languages-progress` check. Not covered: a save file from disk made before the update.
- Gradient art done (2026-12-20, adec031 … be898e2): Knee-Deep's `Defs` moved into `scripts/samples/gradients.py`,
  shared by every sample (Knee-Deep's SVGs byte-identical); the Candlewick redrawn in that style: walls, doors,
  floor and ceiling (`candlewick_walls.py`), lane and shopfronts with glowing lamps (`candlewick_lane.py`), party
  cards and foes; gradient ids prefixed per piece; zip rebuilt. The rat's tail curls over its back and the moths
  dip towards a shadow, so every idle-loop frame stays inside the still picture's box (0 px past it, against 68, 18
  and 22 before). `Flames` and the redrawn green `Haze` overlays (`candlewick_overlays.py`) are in the zip. Left:
  README's list of the asset script's helper files, the guide's line that an idle loop stays inside its picture,
  the story's `[overlay: …]` lines with the check's screenshot of a burning foe, guide screenshots at release.
- Foe sounds made (2026-12-20, fce7f89): `bite`, `sting`, `great-wing`, `dust` and `hurt` in
  `candlewick_assets.py`'s `sounds()`, levels matched to the other four. Left: the zip rebuilt after the floors
  and foes art merges, and the `[sound: …]` lines in the story rewrite.
- Saves match values by former names (2026-12-20, 23d98dd, abd5ed2, eca9467): `formerNames` on counters, decisions,
  their values, lists and asked names (format 3.14, with foe stats); `stateFromSave` finds an entry by its name,
  then by a former one (`entryNamed`); the sample build fills them from `previous-names.json`; new
  `knee-deep-old-save` check with a 3.12-style fixture. Open, for the maintainer: how the editor records a rename
  (an explicit Rename on an Index or Definitions entry recommended, since text edits cannot be told apart from new
  values).
- Floors 3 and 4 and new foes designed and drawn (2026-12-20, 4bd7970 … 9fc95e5, zip dd49904):
  `docs/sample/candlewick/DESIGN.md` (The dipping halls / Les salles de trempage, The wax hive / La ruche de cire,
  the ending moved to floor 4, six new foes: soot sprite, Wax Warden, ember bat, tallow beetle, silk grub,
  will-o'-wick; groups of 1 to 3 per floor; candle tuning: spares topped up to 2 by Hesper, sold at 4 pennies, one
  found per floor); `tile` and `comb` wall sets, furnace, stairs per wall set, the foes' idle and attack poses (loops
  inside their pictures), music `halls` and `hive`. Import cycle from the foe cards closed (924d712). Left: the
  story rewrite in both languages.
- Maintainer decisions (2026-12-20): the editor gets an explicit Rename on an entry in its entries view (Index /
  Definitions), keeping the id and adding the old name to `formerNames`; the Candlewick's floors 3 and 4 follow
  `DESIGN.md`, with free creative hand on the crawler.
- Rename on an entry done (2026-12-20, a55a474, e6bca83, 0f6cac9, 2f84366): Rename on an opened decision or counter
  in the Index, or a click on a decision's value; the id stays, every `{…}` naming it is rewritten in every
  language, the old name joins `formerNames` (renaming back takes it off); empty names, names the tags would not
  read back, names in use and another entry's former names are refused with the reason; Undo in the Index (shared
  with Ctrl+Z). Foe stats, clock counters and a dungeon's decision are not renamable. New `rename-entry` check.
  Open: renaming a value leaves pictures named after it (recommended: a note under the field when one exists).
- Archives keep `[if: no foes are left]` (2026-12-20, bddded3): the archive's node check lacked the `noFoes`
  condition, found by the Candlewick rewrite's French pass.
- Rename on a value warns about its pictures (2026-12-20, 6714b6b): a note under the field lists the pictures named
  after the value (`picturesNamedByValue`, sharing play's own lookups), which keep their names.
- A picked card copied into another decision done (2026-12-20, 820d89da): `[set: Marked = {Aim}]` gives any
  decision the card `Aim` holds, along chains of copies too; saves keep it by name; a card copied into a counter or
  a list place is the error `cardNeedsDecision`; guide paragraph in "Several foes". Left: the Candlewick drops its
  `Marked` stat and `Keep aim` workaround (with the doors task).
- Editor shows foe stats (2026-12-20, 70da36ee): the Index lists each kind's stats ("Stats of foes", with how a
  card's counter is named, `HP of Rat A`); `[add]`, `[set]`, gauges and conditions suggest the card counters (`HP of
  Rat A` to C, `HP of {Aim}` for decisions picked on foes); the names index reads a decision naming a card as shown,
  so it is no longer flagged as given and never tested; stats stay non-renamable; definitions check extended.
- Editor shows foe stats (2026-12-20, 70da36ee): the Index lists each kind's stats ("Stats of foes", with how a
  card's counter is named, `HP of Rat A`); `[add]`, `[set]`, gauges and conditions suggest the card counters (`HP of
  Rat A` to C, `HP of {Aim}` for decisions picked on foes); the names index reads a decision naming a card as shown,
  so it is no longer flagged as given and never tested; stats stay non-renamable; definitions check extended.
- Fights from a built archive (2026-12-20): the sample build's stable identifiers left the character and decision inside
  a foe card's counter (`HP of {Aim}`) and a card picked (`card:`) unchanged, so Candlewick's fights from its archive
  never ended; core's `identifierWithChanges` now rewrites them and the build's leftover check looks inside every
  string; a core round-trip test plays a fight of several foes from its archive as from its text.
- Guide on idle loops and frames (2026-12-20): a frame hugs the still picture, so an animated picture keeps every
  moving part inside that outline (`fights.ward.frame`).
- Smooth walk moves (2026-12-20, 8e8259af): a move ends with its animation's last frame (the view reports
  `settled`, `settle()` in useSceneMotion, 600 ms fallback), views on their own layers (`will-change`, `contain`);
  slowed-down Chromium frames over 34 ms 26 → 0, moves no longer cut short. To confirm by playing in Firefox.
- Candlewick rewrite merged (2026-12-20, 346ba22 … 0d50c36f, 79a8a011): fights of 1 to 3 foes with per-card stats,
  floors 3 and 4 (The dipping halls, The wax hive), the Wax Warden, the ending in the hive, six new foes, spare
  candles at camp (bought up to 3, satchel and gauge out of 6), foe sounds, flames per burning foe (the will-o'-wick
  and ember bats fireproof), French in step (every English node id shared); doors a child can open (seals pressed
  by colour, the hum tapped as Dum / Dee, the riddle's hint, help after three wrong tries); the copied-card form
  replaces the `Marked` workaround. Check split in two (`sample-candlewick`, `sample-candlewick-corin`),
  deterministic, about 5 and 2.5 minutes. Playtest signal: always taking the first move, Wren falls to the Warden.
- Foes standing in the view during a walk (2026-12-20, ships in 3.14.1): while a walk's or a street's framed view
  shows, each foe's card stands in it as a sprite (`player/foeSprites.ts`: row order at (i + 1) / (n + 1), a box
  shrunk as more share the width, none for a character entered with `[enter]`), drawn by `FoeSprites.vue` with its
  card's picture, the overlay on its card, its shakes, flashes and target highlight (`targetedFoeKey`), fading in and
  out; saves' pictures draw them while a walk or a street is under way. `sample-candlewick` checks the lone moth and
  the two soot sprites, one gone with its card (`fight-pair.png`). The Candlewick's script unchanged.
