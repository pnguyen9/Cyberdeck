/**
 * The looks the applications offer, and what a look is made of. The web build's config loads this file in Node as it
 * is, through `@cyberdeck/stage/presetLooks`, so it imports nothing: Node resolves no import without its extension.
 */

/**
 * The look of Cyberdeck's and Datajack's own screens: their colours, borders, background and font.
 * Never a game's: the stage a game plays on keeps its own colours and its author's CSS.
 */
export interface AppLook {
    borderColour: string
    borderKind: BorderKind
    /** One colour, or a gradient from four, one per corner. */
    backgroundKind: BackgroundKind
    backgroundColour: string
    /** Top left, top right, bottom left, bottom right. */
    corners: Corners
    font: FontChoice
    textColour: string
    /** Titles, buttons chosen, links hovered, focus. */
    accentColour: string
    /** A plain box under the text, its colour taken from the background, dark under light text, light under dark text. */
    readableBox: boolean
}

export const BORDER_KINDS = ['solid', 'dashed', 'dotted', 'double', 'none'] as const
export type BorderKind = (typeof BORDER_KINDS)[number]
export const BACKGROUND_KINDS = ['colour', 'gradient'] as const
export type BackgroundKind = (typeof BACKGROUND_KINDS)[number]
export type Corners = readonly [topLeft: string, topRight: string, bottomLeft: string, bottomRight: string]
export const FONT_CHOICES = ['system', 'readable', 'serif', 'mono'] as const
export type FontChoice = (typeof FONT_CHOICES)[number]

/** Each font as a list the browser picks the first it has of. */
export const FONT_STACKS: Readonly<Record<FontChoice, string>> = {
    system: 'system-ui, sans-serif',
    readable: '"Atkinson Hyperlegible", Verdana, "DejaVu Sans", "Bitstream Vera Sans", sans-serif',
    serif: 'Gelasio, Georgia, "DejaVu Serif", "Times New Roman", serif',
    mono: 'ui-monospace, "Cascadia Mono", "DejaVu Sans Mono", Menlo, monospace',
}

export const LOOK_PRESETS = ['cyberpunk', 'graphite', 'paper', 'dusk', 'playground', 'forest', 'ocean', 'contrast'] as const
export type LookPreset = (typeof LOOK_PRESETS)[number]

/** A plain background of one colour, its four corners that colour. */
export function flat(colour: string): Pick<AppLook, 'backgroundKind' | 'backgroundColour' | 'corners'> {
    return { backgroundKind: 'colour', backgroundColour: colour, corners: [colour, colour, colour, colour] }
}

export const PRESET_LOOKS: Readonly<Record<LookPreset, AppLook>> = {
    /** The applications' first look, and their default. */
    cyberpunk: {
        borderColour: '#2c3442',
        borderKind: 'solid',
        ...flat('#0b0d12'),
        font: 'system',
        textColour: '#e6e9ef',
        accentColour: '#9eeaff',
        readableBox: false,
    },
    graphite: {
        borderColour: '#4a4d55',
        borderKind: 'solid',
        ...flat('#1f2023'),
        font: 'system',
        textColour: '#ececec',
        accentColour: '#a8c7fa',
        readableBox: false,
    },
    paper: {
        borderColour: '#b9b0a0',
        borderKind: 'solid',
        ...flat('#f7f4ec'),
        font: 'serif',
        textColour: '#1f2328',
        accentColour: '#1a5296',
        readableBox: false,
    },
    dusk: {
        borderColour: '#e3a0c8',
        borderKind: 'dashed',
        backgroundKind: 'gradient',
        backgroundColour: '#3a1c71',
        corners: ['#3a1c71', '#d76d77', '#283c86', '#ffaf7b'],
        font: 'readable',
        textColour: '#f8f4ff',
        accentColour: '#ffd27f',
        readableBox: true,
    },
    /** Bright and sunny, for children: a sky, sun, mint and candy gradient under a white box. */
    playground: {
        borderColour: '#d9480f',
        borderKind: 'dashed',
        backgroundKind: 'gradient',
        backgroundColour: '#7fd3ff',
        corners: ['#7fd3ff', '#ffe066', '#8ef0b5', '#ffa8d0'],
        font: 'readable',
        textColour: '#1d2b64',
        accentColour: '#a1006b',
        readableBox: true,
    },
    forest: {
        borderColour: '#4f7a5a',
        borderKind: 'solid',
        ...flat('#14241a'),
        font: 'system',
        textColour: '#eaf4e4',
        accentColour: '#a7e08a',
        readableBox: false,
    },
    ocean: {
        borderColour: '#5a8fb8',
        borderKind: 'solid',
        backgroundKind: 'gradient',
        backgroundColour: '#0b2545',
        corners: ['#0b2545', '#13315c', '#0d3b4f', '#134e5e'],
        font: 'system',
        textColour: '#e8f6ff',
        accentColour: '#7fdbff',
        readableBox: false,
    },
    contrast: {
        borderColour: '#ffffff',
        borderKind: 'solid',
        ...flat('#000000'),
        font: 'readable',
        textColour: '#ffffff',
        accentColour: '#ffff00',
        readableBox: false,
    },
}

/** The preset the apps wear until another look is chosen. */
export const DEFAULT_LOOK_PRESET: LookPreset = 'cyberpunk'
export const DEFAULT_APP_LOOK: AppLook = PRESET_LOOKS[DEFAULT_LOOK_PRESET]
