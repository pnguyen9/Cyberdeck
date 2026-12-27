import type { ProjectDocument } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { listText } from '@cyberdeck/stage/listText'
import type { FileMatch, FileTarget } from './session/projectAssets'
import { joinSentences } from '../i18n/joinSentences'
import type { Messages } from '../i18n/messages'

type CastMessages = Messages['cast']

/** The entry a file went to as the author knows it, such as `Background street` or `Marie, smile`. */
function describeFileTarget(target: FileTarget, project: ProjectDocument, messages: CastMessages): string {
    switch (target.type) {
        case 'background':
            return messages.backgroundTarget({ name: project.backgrounds.find(background => background.id === target.backgroundId)?.name ?? '' })
        case 'music':
            return messages.musicTarget({ name: project.music.find(track => track.id === target.musicId)?.name ?? '' })
        case 'sound':
            return messages.soundTarget({ name: project.sounds.find(sound => sound.id === target.soundId)?.name ?? '' })
        case 'illustration':
            return messages.illustrationTarget({ name: project.illustrations.find(illustration => illustration.id === target.illustrationId)?.name ?? '' })
        case 'video':
            return messages.videoTarget({ name: project.videos.find(video => video.id === target.videoId)?.name ?? '' })
        case 'frame':
            return messages.frameTarget[target.frame]
        case 'captions':
            return messages.captionsTarget({ name: project.videos.find(video => video.id === target.videoId)?.name ?? '' })
        case 'font':
            return messages.fontTarget({ name: project.fonts.find(font => font.id === target.fontId)?.name ?? '' })
        case 'cover':
            return messages.coverTarget
        case 'expression': {
            const character = project.characters.find(candidate => candidate.id === target.characterId)

            return `${character?.name ?? ''}, ${character?.expressions.find(expression => expression.id === target.expressionId)?.name ?? ''}`
        }
    }
}

/**
 * What became of the files given, in `project` as they left it: those that went to an entry, and
 * those that went nowhere, and why.
 */
export function addedFilesReport(matches: readonly FileMatch[], project: ProjectDocument, messages: CastMessages, locale: Locale): string {
    const used = matches.flatMap(match =>
        match.target === null ? [] : [messages.fileToEntry({ fileName: match.fileName, entry: describeFileTarget(match.target, project, messages) })])
    const unused = (reason: 'noEntry' | 'unknownKind') =>
        matches.filter(match => match.target === null && match.unused === reason).map(match => match.fileName)
    const noEntry = unused('noEntry')
    const unknownKind = unused('unknownKind')

    return joinSentences([
        used.length === 0 ? '' : messages.filesAdded({ count: used.length, files: listText(used, locale) }),
        noEntry.length === 0 ? '' : messages.filesUnused({ count: noEntry.length, files: listText(noEntry, locale) }),
        unknownKind.length === 0 ? '' : messages.filesNotPlayed({ count: unknownKind.length, files: listText(unknownKind, locale) }),
    ])
}

/** The pictures added that are large enough to weigh on the game, with their sizes. Null when there are none. */
export function heavyPicturesWarning(matches: readonly FileMatch[], messages: CastMessages, locale: Locale): string | null {
    const heavy = matches.flatMap(match =>
        match.target === null || match.heavySize === undefined ? [] : [messages.pictureWithSize({ fileName: match.fileName, ...match.heavySize })])

    return heavy.length === 0 ? null : messages.heavyPictures({ count: heavy.length, files: listText(heavy, locale) })
}
