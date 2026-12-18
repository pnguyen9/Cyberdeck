import { languageCode, languageNameOrCode } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { messagesIn } from './messages'

/** The two-letter codes of ISO 639-1: the languages offered when picking the one a story is written in. */
const LANGUAGE_CODES = ('aa ab ae af ak am an ar as av ay az ba be bg bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz ee el en eo es et eu '
    + 'fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw '
    + 'ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa '
    + 'sc sd se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu').split(' ')

/**
 * A language as the editor names it: in the editor's language, then in its own when that differs,
 * then its code. Nothing for no language.
 */
export function languageLabel(code: string, editorLocale: Locale): string {
    if (code === '') {
        return ''
    }
    const nameInEditor = languageNameOrCode(code, editorLocale)
    const ownName = languageNameOrCode(code, code)
    const words = messagesIn(editorLocale).language

    return ownName.toLowerCase() === nameInEditor.toLowerCase() ? words.ownName({ name: ownName, code }) : words.bothNames({ nameInEditor, ownName, code })
}

/** Every language offered, named for the editor, in the alphabetical order of those names. */
export function languageChoices(editorLocale: Locale): { code: string; label: string }[] {
    const collator = new Intl.Collator(editorLocale)

    return LANGUAGE_CODES.map(code => ({ code, label: languageLabel(code, editorLocale) }))
        .sort((first, second) => collator.compare(first.label, second.label))
}

/** The language a picker's text names: a label chosen, `(es)` at its end, or a code typed in full. */
export function languageOfPicked(text: string): string | null {
    const labelled = /\(([A-Za-z0-9-]+)\)\s*$/.exec(text)

    return languageCode(labelled?.[1] ?? text)
}
