import type { ProjectDocument } from '../format/storyFormat'

/** Assets no entry uses any more, replaced by another file for instance: their files can be deleted. */
export function unusedAssetIds(project: ProjectDocument): string[] {
    const used = new Set<string | null>([
        project.details.coverAssetId,
        ...project.backgrounds.map(background => background.assetId),
        ...project.music.map(track => track.assetId),
        ...project.sounds.map(sound => sound.assetId),
        ...project.illustrations.map(illustration => illustration.assetId),
        ...project.videos.flatMap(video => [video.assetId, video.captionsAssetId ?? null]),
        ...project.fonts.map(font => font.assetId),
        project.frames.textBox,
        project.frames.namePlate,
        ...project.characters.flatMap(character => character.expressions.map(expression => expression.assetId)),
    ])

    return project.assets.filter(asset => !used.has(asset.id)).map(asset => asset.id)
}

export function withoutAssets(project: ProjectDocument, assetIds: readonly string[]): ProjectDocument {
    return assetIds.length === 0 ? project : { ...project, assets: project.assets.filter(asset => !assetIds.includes(asset.id)) }
}
