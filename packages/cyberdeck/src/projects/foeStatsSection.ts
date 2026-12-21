import { normalizeName, writtenAmount, type ProjectDocument } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { listText } from '@cyberdeck/stage/listText'
import type { Messages } from '../i18n/messages'

/** A kind of foe as the Index lists it: its name, and its stats with what each starts at, and its size when not the usual one. */
export interface FoeStatsEntry {
    key: string
    name: string
    statsText: string
    /** `Size: twice the usual`, apart from the stats; null for the usual size. */
    sizeText: string | null
}

/** The Index's stats of foes: each kind the search finds, and a card's counter to show how a story names one, `HP of Rat A`. */
export interface FoeStatsSection {
    entries: FoeStatsEntry[]
    example: string
    emptyText: string | null
}

/** `drawn twice as large`, `drawn 1.5 times as large`: a kind's size, as twice or as times the usual one as the story writes it. */
function sizeText(size: number, messages: Messages['index'], locale: Locale): string {
    return size === 2 ? messages.sizeTwiceUsual : messages.sizeTimesUsual({ size: new Intl.NumberFormat(locale).format(size) })
}

/**
 * The stats each kind of foe gives its cards, `[stats: Rat has HP 12, Speed 4]`, found by the kind's name or a stat's.
 * Null for a story giving none.
 */
export function foeStatsSection(project: ProjectDocument, filter: string, messages: Messages['index'], locale: Locale): FoeStatsSection | null {
    const kinds = (project.foeStats ?? []).flatMap(stats => {
        const character = project.characters.find(candidate => candidate.id === stats.characterId)

        return character === undefined || stats.stats.length === 0 ? [] : [{ character, stats: stats.stats, size: stats.size }]
    })
    const [first] = kinds

    if (first === undefined) {
        return null
    }
    const wanted = normalizeName(filter)
    const isFound = (name: string) => normalizeName(name).includes(wanted)
    const entries = kinds
        .filter(kind => isFound(kind.character.name) || kind.stats.some(stat => isFound(stat.name)))
        .map(kind => ({
            key: kind.character.id,
            name: kind.character.name,
            statsText: listText(kind.stats.map(stat => messages.statStartsAt({ stat: stat.name, amount: writtenAmount(stat.initial, stat) })), locale),
            sizeText: kind.size === undefined || kind.size === 1 ? null : sizeText(kind.size, messages, locale),
        }))

    return {
        entries,
        example: `${first.stats[0]?.name ?? ''} of ${first.character.name} A`,
        emptyText: entries.length === 0 ? messages.noFoeStatsOfThatName : null,
    }
}
