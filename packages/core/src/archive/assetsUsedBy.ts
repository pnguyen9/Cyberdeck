import { dungeonPictures, dungeonSounds, dungeonsOf } from '../format/dungeons'
import { entriesNamedByValue } from '../format/valueTags'
import { expressionAssetId, picturesLaidBy, type ChapterDocument, type ProjectDocument, type StageCommand } from '../format/storyFormat'
import { commandsOf, flattenStoredNodes, valuePicturesOf } from '../format/storyNodes'

/** Assets shown or played by the chapters: what an archive of these chapters must carry. */
export function assetsUsedBy(project: ProjectDocument, chapters: readonly ChapterDocument[]): Set<string> {
    // Fonts are named by the CSS, which any chapter's styles may use, and frames draw every page: every archive carries them all.
    const used = new Set<string>(
        [...project.fonts.map(font => font.assetId), project.frames.textBox, project.frames.namePlate].flatMap(assetId =>
            assetId === null ? [] : [assetId]),
    )
    const add = (assetId: string | null | undefined) => {
        if (assetId != null) {
            used.add(assetId)
        }
    }
    const visit = (command: StageCommand) => {
        // A picture chosen by a decision's value may be any of its values': the game carries them all.
        const named = new Set(entriesNamedByValue(command, project))

        if (named.size > 0) {
            project.backgrounds.filter(background => named.has(background.id)).forEach(background => add(background.assetId))
            project.illustrations.filter(illustration => named.has(illustration.id)).forEach(illustration => add(illustration.assetId))

            for (const character of project.characters) {
                character.expressions
                    .filter(expression => named.has(expression.id))
                    .forEach(expression => add(expressionAssetId(project.characters, character, expression)))
            }
        }

        for (const picture of picturesLaidBy(command)) {
            const character = project.characters.find(candidate => candidate.id === picture.characterId)

            add(expressionAssetId(project.characters, character, character?.expressions.find(candidate => candidate.id === picture.expressionId)))
        }

        switch (command.type) {
            case 'enter':
            case 'expression': {
                const character = project.characters.find(candidate => candidate.id === command.characterId)
                const expression = character?.expressions.find(candidate => candidate.id === command.expressionId)

                add(expressionAssetId(project.characters, character, expression))
                break
            }
            case 'background':
                add(project.backgrounds.find(background => background.id === command.backgroundId)?.assetId)
                break
            case 'music':
                add(project.music.find(track => track.id === command.musicId)?.assetId)
                break
            case 'sound':
            case 'voice':
                add(project.sounds.find(sound => sound.id === command.soundId)?.assetId)
                break
            case 'video': {
                const video = project.videos.find(candidate => candidate.id === command.videoId)

                add(video?.assetId)
                add(video?.captionsAssetId)
                break
            }
            case 'illustration':
                add(project.illustrations.find(illustration => illustration.id === command.illustrationId)?.assetId)
                break
        }
    }

    // A dungeon may be walked from any chapter: the game carries every picture and sound of every dungeon.
    for (const picture of dungeonsOf(project).flatMap(dungeon => dungeonPictures(dungeon, project.characters))) {
        if (picture.kind === 'view') {
            add(project.backgrounds.find(background => background.id === picture.backgroundId)?.assetId)
        } else {
            const character = project.characters.find(candidate => candidate.id === picture.characterId)

            add(expressionAssetId(project.characters, character, character?.expressions.find(expression => expression.id === picture.expressionId)))
        }
    }

    for (const { soundId } of dungeonsOf(project).flatMap(dungeonSounds)) {
        add(project.sounds.find(sound => sound.id === soundId)?.assetId)
    }

    for (const node of chapters.flatMap(chapter => flattenStoredNodes(chapter.nodes))) {
        commandsOf(node).forEach(visit)
        valuePicturesOf(node, project.characters).forEach(({ character, expression }) =>
            add(expressionAssetId(project.characters, character, expression)))
    }
    return used
}
