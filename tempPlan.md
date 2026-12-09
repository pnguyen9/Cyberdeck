# Pending plan

Work planned but not started, kept here so it follows the repository to any machine. Delete this
file once the plan is done or moved elsewhere.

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
9. **Messages as JSON, one file per language.** Not scheduled; it can come after the closing
   phase, which then documents it.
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
     and format counts with `Intl.NumberFormat`.
   - Order: datajack first as the pilot (8 files), then stage, then cyberdeck, one package per task.
   - It retires the CSV round-trip in `~/pascal/cyberdeck-labels`. French rules are unchanged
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
   `setTimeout`, `Date`, `localStorage`, `window`, `Audio`) only in adapter files; no bare strings
   in templates; size and complexity limits set just above the largest values after the refactor;
   Vue rules (script setup only, explicit emits, no mutated props).
C. **An Architecture section in CLAUDE.md**: the layers and what belongs in each, how to add a
   feature (presenter composable and its test, then the view, plus a port for any browser API),
   the anti-patterns, and which rules the lint enforces.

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
- The answers are not readable in the exported game: the export keeps only a salted hash, as the
  profile PINs do (reuse that helper). Cyberdeck shows them in the source and in the preview. Say
  in the guide that a short answer can still be found by trying every word: fine for a game, not a
  lock.
- What saves, the log and the map keep: whether it was right; probably not what was typed (a code
  shown in the log could be copied by a friend). To decide.
- Import checks: a code with no answer, a test of a code never asked.
- Documentation: a README syntax row and a Vocabulary row (the word: "Code"?), a guide section
  with the outside-game case, a small riddle in a sample. Raises the "Needs Datajack" version.

Open question for the maintainer: codes tied to one player (derived from the profile, so a code
cannot be shared) would need the outside game to know the profile; leave it out unless asked.
