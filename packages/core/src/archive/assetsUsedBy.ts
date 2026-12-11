import { entriesNamedByValue } from '../format/valueTags'
import { expressionAssetId, flattenStoredNodes, type ChapterDocument, type ProjectDocument, type StageCommand } from '../format/storyFormat'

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

    for (const node of chapters.flatMap(chapter => flattenStoredNodes(chapter.nodes))) {
        if (node.type === 'page') {
            node.commandsBefore.forEach(visit)
            node.inlineCommands.forEach(visit)
        } else if (node.type === 'stage') {
            node.commands.forEach(visit)
        } else if (node.type === 'grid' && node.characterId !== null) {
            // A grid's tiles may show any of its character's pictures, as its list holds their names.
            const character = project.characters.find(candidate => candidate.id === node.characterId)

            character?.expressions.forEach(expression => add(expressionAssetId(project.characters, character, expression)))
        }
    }
    return used
}
