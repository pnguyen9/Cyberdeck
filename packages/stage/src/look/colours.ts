/** Colours as `#rrggbb`: reading them, mixing them, and how well one reads over another, as WCAG measures it. */

export function isHexColour(value: unknown): value is string {
    return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
}

/** A colour typed as `#rrggbb`, its `#` added when left out, in lower case. Null when it is no such colour. */
export function typedColour(typed: string): string | null {
    const trimmed = typed.trim()
    const candidate = trimmed.startsWith('#') ? trimmed : `#${trimmed}`

    return isHexColour(candidate) ? candidate.toLowerCase() : null
}

type Rgb = readonly [number, number, number]

function rgbOf(hex: string): Rgb {
    return [1, 3, 5].map(start => Number.parseInt(hex.slice(start, start + 2), 16)) as unknown as Rgb
}

function hexOf(rgb: Rgb): string {
    return `#${rgb.map(channel => Math.round(Math.min(255, Math.max(0, channel))).toString(16).padStart(2, '0')).join('')}`
}

/** `amount` of the way from `from` to `to`, in sRGB as CSS mixes by default. */
export function mixColours(from: string, to: string, amount: number): string {
    const [fromRed, fromGreen, fromBlue] = rgbOf(from)
    const [toRed, toGreen, toBlue] = rgbOf(to)
    const mix = (start: number, end: number) => start + (end - start) * amount

    return hexOf([mix(fromRed, toRed), mix(fromGreen, toGreen), mix(fromBlue, toBlue)])
}

/** The average of colours, as the eye takes a gradient in at a glance. */
export function averageColour(colours: readonly string[]): string {
    const [redSum, greenSum, blueSum] = colours.map(rgbOf).reduce<Rgb>(
        ([redSoFar, greenSoFar, blueSoFar], [red, green, blue]) => [redSoFar + red, greenSoFar + green, blueSoFar + blue],
        [0, 0, 0],
    )

    return hexOf([redSum / colours.length, greenSum / colours.length, blueSum / colours.length])
}

/** Relative luminance, as WCAG defines it: 0 for black, 1 for white. */
export function luminance(colour: string): number {
    const [red, green, blue] = rgbOf(colour).map(channel => {
        const value = channel / 255

        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    }) as unknown as Rgb

    return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

/** WCAG's contrast ratio, from 1 (none) to 21 (black on white). */
export function contrastRatio(colour: string, otherColour: string): number {
    const [lighter, darker] = [luminance(colour), luminance(otherColour)].sort((first, second) => second - first) as [number, number]

    return (lighter + 0.05) / (darker + 0.05)
}

/** What WCAG asks of ordinary text (AA). */
export const READABLE_CONTRAST = 4.5

/** What WCAG asks of what shows a control or the focus: its edge, its outline (AA, 1.4.11). */
export const VISIBLE_CONTRAST = 3

/**
 * Whether a colour is bright: above this luminance, black text stands out more than white does
 * (both contrasts are equal there).
 */
export function isBright(colour: string): boolean {
    return luminance(colour) > 0.179
}

/** The colour, darkened or lightened just enough to read over the ground. */
export function readableOver(colour: string, ground: string, ratio = READABLE_CONTRAST): string {
    const towards = isBright(ground) ? '#000000' : '#ffffff'

    for (let amount = 0; amount <= 1; amount += 0.05) {
        const candidate = mixColours(colour, towards, amount)

        if (contrastRatio(candidate, ground) >= ratio) {
            return candidate
        }
    }
    return towards
}
