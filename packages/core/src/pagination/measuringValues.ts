import { normalizeName } from '../format/names'
import { WIDEST_NAME, withValues, type PossibleValues } from '../format/textValues'
import type { MeasureText } from './wrapLines'

/**
 * Measures a text as if each `{…}` showed the widest it may, measured: the widest name a player may
 * give, a counter's longest number, a decision's widest value, an agreement's widest form. A value nothing says anything of is
 * taken as wide as a name. Pages cut so always fit.
 */
export function measuringValues(measureText: MeasureText, possible: PossibleValues = new Map()): MeasureText {
    const widestOf = (texts: readonly string[]) =>
        texts.reduce((wider, candidate) => measureText(candidate) > measureText(wider) ? candidate : wider, '')
    const widest = new Map([...possible].map(([name, texts]) => [name, widestOf(texts)]))

    return text => measureText(withValues(text, (name, forms) => forms === undefined ? widest.get(normalizeName(name)) ?? WIDEST_NAME : widestOf(forms)))
}
