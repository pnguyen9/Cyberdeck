/** The plugin's own list: punctuation that reads the same in every language. */
const DEFAULT_ALLOWED_SIGNS = [
    '(', ')', ',', '.', '&', '+', '-', '=', '*', '/', '#', '%', '!', '?', ':', '[', ']', '{', '}', '<', '>', '·', '•', '‐', '–', '—', '−', '|',
]

/** The symbols the screens draw as icons, marks and arrows. */
const ICON_SIGNS = ['←', '↑', '›', '▸', '▶', '▷', '▼', '◆', '◧', '●', '★', '⏱', '✎', '⌫', '☰', '×', '♪']

/**
 * Whole texts that are no words to translate: the product names, the type sample of the look button, the
 * information button's letter and a keypad's digit.
 */
const NAMES_AND_GLYPHS = ['/^(Cyberdeck|Stage|Datajack|Aa|i|\\d)$/u']

/** Symbols and names, which read the same in every language. */
const BARE_STRING_ALLOWLIST = [...DEFAULT_ALLOWED_SIGNS, '°', ...ICON_SIGNS, ...NAMES_AND_GLYPHS]

/** The rule's own attributes, and the props that become a control's accessible name or visible text. */
const BARE_STRING_ATTRIBUTES = {
    '/.+/': ['title', 'aria-label', 'aria-description', 'aria-placeholder', 'aria-roledescription', 'aria-valuetext'],
    input: ['placeholder'],
    textarea: ['placeholder'],
    img: ['alt'],
    StagePicture: ['alt'],
    ConfirmationQuestion: ['question', 'cancel-label'],
    SampleNotLoadedNote: ['otherwise'],
}

/** The packages whose every word comes from their message files, held to the full rule. */
const MIGRATED_PACKAGES = ['datajack', 'stage', 'cyberdeck']

export default [
    {
        rules: {
            // Moving an element's content onto its own lines adds spaces around it, which show where white space is kept.
            'vue/singleline-html-element-content-newline': 'off',
            'vue/multiline-html-element-content-newline': 'off',
            // Every word on screen comes from the message files, in each language.
            'vue/no-bare-strings-in-template': ['error', { allowlist: BARE_STRING_ALLOWLIST }],
            'vue/component-api-style': ['error', ['script-setup']],
            'vue/block-lang': ['error', { script: { lang: 'ts' } }],
            'vue/define-emits-declaration': ['error', 'type-based'],
            'vue/define-props-declaration': ['error', 'type-based'],
            'vue/no-unused-refs': 'error',
            'vue/no-useless-v-bind': 'error',
            'vue/prefer-true-attribute-shorthand': 'error',
        },
    },
    {
        // Every template's words come from the package's messages/<language>.json, attributes included.
        files: MIGRATED_PACKAGES.map((packageName) => `packages/${packageName}/src/**/*.vue`),
        rules: { 'vue/no-bare-strings-in-template': ['error', { allowlist: BARE_STRING_ALLOWLIST, attributes: BARE_STRING_ATTRIBUTES }] },
    },
]
