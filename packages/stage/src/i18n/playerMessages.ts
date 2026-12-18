import { listText } from './listText'

/** The player view: its menu, its notices and the buttons of the end screen. */
const en = {
    back: '◀ Back',
    log: 'Log',
    save: 'Save',
    load: 'Load',
    skip: 'Skip ⏩',
    auto: 'Auto ▶',
    state: 'State',
    /** ☰, which folds and unfolds the menu's buttons, and says when the story moves by itself. */
    menuButton: (running: 'auto' | 'skip' | null): string => running === 'auto' ? 'Menu, auto mode on' : running === 'skip' ? 'Menu, skipping read text' : 'Menu',
    journal: 'Journal',
    journalEmpty: 'Nothing yet.',
    /** The name of full-screen text, for a screen reader reaching it with the focus. */
    storyText: 'Story text',
    /** A page as a screen reader announces it: who speaks, then what they say. */
    spokenLine: (speaker: string, text: string) => `${speaker}: ${text}`,
    stateDecisions: 'Decisions',
    stateCounters: 'Counters',
    stateNames: 'Names given',
    stateRemembered: 'Memories',
    stateEndingsSeen: 'Endings seen',
    stateNone: 'none',
    /** The memories kept, or the endings seen. */
    stateList: (names: readonly string[]) => listText(names, 'en'),
    /** A tile of a grid of picture buttons, by its number and the picture on it. */
    gridTile: (number: number, item: string) => item === '' ? String(number) : `${String(number)}: ${item}`,
    stateEditable: 'Change any of these to try the story from here: the rest of the story uses the new values.',
    stateNotGiven: (defaultName: string) => defaultName === '' ? 'not given yet' : `not given yet (${defaultName})`,
    close: 'Close',
    map: 'Map',
    /** The end screen's way to play the game again from its start, as the library's *New game* does. */
    newGame: 'New game',
    /**
     * Asked before every new game, which replaces the autosave. In a story to be continued, the
     * autosave is where the next chapters take the story on.
     */
    confirmNewGame: (isToBeContinued: boolean): string => isToBeContinued
        ? 'Start a new game? Your autosave, where the story goes on once its next chapters are installed, will be replaced; your saved slots are kept.'
        : 'Start a new game? Your autosave, here at the end, will be replaced; your saved slots are kept.',
    cancel: 'Cancel',
    settings: 'Settings',
    autosaveSlot: 'Autosave',
    slot: (slot: string) => `Slot ${slot}`,
    savedInSlot: (slot: string) => `Saved in slot ${slot}.`,
    saveFailed: 'Could not save.',
    autosaveFailed: 'Could not autosave.',
    /** What loading a save gave, after a change of the story maybe. */
    restored: {
        exact: 'Loaded.',
        chapterStart: 'This page no longer exists in the story: resumed at the start of its chapter.',
        storyStart: 'This chapter no longer exists in the story: resumed at the start, with your decisions.',
    },
    skipsReadTextOnly: 'Only text you have already read can be skipped.',
    confirmName: 'OK',
    codePlaceholder: 'Type the code',
    codeEntered: (name: string, isRight: boolean) => `${name}: code entered, ${isRight ? 'right' : 'wrong'}`,
    codeTooLong: (maximum: number) => `Too long: a code has ${String(maximum)} characters at most`,
    numberBetween: (minimum: string, maximum: string) => `From ${minimum} to ${maximum}`,
    numberAtLeast: (minimum: string) => `At least ${minimum}`,
    numberAtMost: (maximum: string) => `At most ${maximum}`,
    numberProposed: (proposed: string) => `${proposed} if you type nothing`,
    numberUnderstood: (shown: string) => `Read as ${shown}`,
    numberDigitsOnly: 'Digits only, with a comma or a point for decimals',
    numberDecimals: (decimals: number) => decimals === 0 ? 'Whole numbers only' : `At most ${String(decimals)} ${decimals === 1 ? 'decimal' : 'decimals'}`,
    takenWhenTimeRunsOut: (option: string) => `${option}, taken when the time runs out`,
    gaugeNumbers: (held: string, maximum: string) => `${held} of ${maximum}`,
    /** How full a gauge without numbers is, for a screen reader. */
    gaugePercent: (percent: number) => `${String(percent)}%`,
    fullscreenUnavailable: 'Full screen is not available here.',
    gameModeLocked: 'This part is played as a game: no going back, saving or loading until it ends.',
    storyLocked: (untilEnding: boolean) => `Here the story only goes forward: no going back, saving or loading${untilEnding ? ' until you have reached an ending' : ''}.`,
    /** Shown on the end screen when the story cannot be played on: a loop showing nothing, or any other error. */
    stopped: {
        storyLoops: 'The story stopped: it loops without showing any page or choice.',
        storyStopped: 'The story stopped on an unexpected error.',
    },
}

export type PlayerMessages = typeof en

const fr: PlayerMessages = {
    back: '◀ Retour',
    log: 'Historique',
    save: 'Sauvegarder',
    load: 'Charger',
    skip: 'Passer ⏩',
    auto: 'Auto ▶',
    state: 'État',
    menuButton: running => running === 'auto' ? 'Menu, lecture automatique en cours' : running === 'skip' ? 'Menu, passage du texte lu en cours' : 'Menu',
    journal: 'Journal',
    storyText: 'Texte de l’histoire',
    spokenLine: (speaker, text) => `${speaker}\u00a0: ${text}`,
    journalEmpty: 'Rien pour l’instant.',
    stateDecisions: 'Décisions',
    stateCounters: 'Compteurs',
    stateNames: 'Noms donnés',
    stateRemembered: 'Souvenirs',
    stateEndingsSeen: 'Fins vues',
    stateNone: 'vide',
    stateList: names => listText(names, 'fr'),
    gridTile: (number, item) => item === '' ? String(number) : `${String(number)}\u00a0: ${item}`,
    stateEditable: 'Modifiez ces valeurs pour essayer l’histoire à partir d’ici\u00a0: la suite de l’histoire tiendra compte des nouvelles valeurs.',
    stateNotGiven: defaultName => defaultName === '' ? 'pas encore donné' : `pas encore donné (${defaultName})`,
    close: 'Fermer',
    map: 'Carte',
    newGame: 'Nouvelle partie',
    confirmNewGame: isToBeContinued => isToBeContinued
        ? 'Commencer une nouvelle partie\u00a0? Votre sauvegarde automatique, d’où l’histoire reprendra une fois ses prochains chapitres installés, sera remplacée\u00a0; vos emplacements de sauvegarde sont conservés.'
        : 'Commencer une nouvelle partie\u00a0? Votre sauvegarde automatique, ici à la fin, sera remplacée\u00a0; vos emplacements de sauvegarde sont conservés.',
    cancel: 'Annuler',
    settings: 'Paramètres',
    autosaveSlot: 'Sauvegarde automatique',
    slot: slot => `Emplacement ${slot}`,
    savedInSlot: slot => `Partie sauvegardée dans l’emplacement ${slot}.`,
    saveFailed: 'La sauvegarde a échoué.',
    autosaveFailed: 'La sauvegarde automatique a échoué.',
    restored: {
        exact: 'Partie chargée.',
        chapterStart: 'Cette page n’existe plus dans l’histoire\u00a0: reprise au début de son chapitre.',
        storyStart: 'Ce chapitre n’existe plus dans l’histoire\u00a0: reprise au début de l’histoire, avec vos décisions.',
    },
    skipsReadTextOnly: 'Seul le texte déjà lu peut être passé.',
    confirmName: 'Valider',
    codePlaceholder: 'Saisissez le code',
    codeEntered: (name, isRight) => `${name}\u00a0: ${isRight ? 'bon' : 'mauvais'} code saisi`,
    codeTooLong: maximum => `Trop long\u00a0: un code fait au plus ${String(maximum)}\u00a0caractères`,
    numberBetween: (minimum, maximum) => `De ${minimum} à ${maximum}`,
    numberAtLeast: minimum => `Au moins ${minimum}`,
    numberAtMost: maximum => `Au plus ${maximum}`,
    numberProposed: proposed => `${proposed} si vous ne tapez rien`,
    numberUnderstood: shown => `Interprété comme ${shown}`,
    numberDigitsOnly: 'Des chiffres seulement, avec une virgule ou un point pour les décimales',
    numberDecimals: decimals => decimals === 0 ? 'Des nombres entiers seulement' : `Au plus ${String(decimals)} ${decimals <= 1 ? 'décimale' : 'décimales'}`,
    takenWhenTimeRunsOut: option => `${option} (sélection automatique à la fin du temps imparti)`,
    gaugeNumbers: (held, maximum) => `${held} sur ${maximum}`,
    gaugePercent: percent => `${String(percent)}\u00a0%`,
    fullscreenUnavailable: 'Le plein écran n’est pas disponible ici.',
    gameModeLocked: 'Ce passage se joue comme un jeu\u00a0: ni retour en arrière, ni sauvegarde, ni chargement avant sa fin.',
    storyLocked: untilEnding => `Ici, l’histoire ne fait qu’avancer\u00a0: ni retour en arrière, ni sauvegarde, ni chargement${untilEnding ? ' avant d’avoir atteint une fin' : ''}.`,
    stopped: {
        storyLoops: 'L’histoire s’est arrêtée\u00a0: elle tourne en boucle sans montrer de page ni de choix.',
        storyStopped: 'L’histoire s’est arrêtée sur une erreur inattendue.',
    },
}

export const playerMessages = { en, fr }
