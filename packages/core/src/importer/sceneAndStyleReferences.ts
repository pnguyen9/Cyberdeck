import { styleClassName } from '../format/authorCss'
import { readStyleProperty } from '../format/textStyles'
import { normalizeName } from '../format/names'
import type { ImportedChapter, ImportProblem, ImportResult, StoryNode } from './importTypes'
import type { KnownDefinition } from './knownNames'
import { flattenNodes } from './storyNodes'

/** Styles declared twice, and styles used that are neither declared nor a property alone (`italic`). */
export function checkStyles(
    result: ImportResult,
    allNodes: readonly StoryNode[],
    knownStyles: readonly (string | KnownDefinition)[],
    styleClasses: readonly string[],
): ImportProblem[] {
    const classes = new Set(styleClasses)
    const problems: ImportProblem[] = []
    const known = knownStyles.map(style => typeof style === 'string' ? { name: style, declaredIn: '' } : style)
    const declared = new Set(known.map(style => normalizeName(style.name)))
    const placeOf = new Map(known.flatMap(style =>
        typeof style.declaredIn === 'string' ? [[normalizeName(style.name), style.declaredIn] as const] : []))
    const declaredHere = new Set<string>()

    for (const declaration of result.styles) {
        const name = normalizeName(declaration.name)

        if (declaredHere.has(name) || placeOf.has(name)) {
            const place = declaredHere.has(name) ? '' : placeOf.get(name) ?? ''

            problems.push({
                severity: 'error',
                code: 'duplicateStyle',
                line: declaration.sourceLine,
                subject: declaration.name,
                ...(place === '' ? {} : { suggestion: place }),
            })
        }
        declaredHere.add(name)
        declared.add(name)
    }

    for (const node of allNodes) {
        for (const span of node.type === 'page' ? node.styles ?? [] : []) {
            if (!declared.has(normalizeName(span.style)) && readStyleProperty(span.style) === null && !classes.has(styleClassName(span.style))) {
                problems.push({ severity: 'error', code: 'unknownStyle', line: node.sourceLine, subject: span.style })
            }
        }
    }
    return problems
}

/** Scenes named twice, plays of scenes that exist nowhere, and scenes that would play themselves. */
export function checkScenes(result: ImportResult, knownScenes: readonly { name: string; plays: string[] }[]): ImportProblem[] {
    const problems: ImportProblem[] = []
    const playsOf = (scene: ImportedChapter) => flattenNodes(scene.nodes).flatMap(node => node.type === 'play' ? [node] : [])
    // Scenes the import writes replace those of the project bearing their name.
    const playsByScene = new Map(knownScenes.map(scene => [normalizeName(scene.name), scene.plays.map(normalizeName)]))
    const written: ImportedChapter[] = []

    for (const scene of result.scenes) {
        const name = normalizeName(scene.title ?? '')

        if (name === '') {
            continue
        }

        if (written.some(other => normalizeName(other.title ?? '') === name)) {
            problems.push({ severity: 'error', code: 'duplicateScene', line: scene.sourceLine, subject: scene.title ?? '' })
            continue
        }
        written.push(scene)
        playsByScene.set(name, playsOf(scene).map(play => normalizeName(play.scene)))
    }

    const reaches = (from: string, target: string, seen: Set<string>): boolean => {
        if (from === target) {
            return true
        }

        if (seen.has(from)) {
            return false
        }
        seen.add(from)
        return (playsByScene.get(from) ?? []).some(next => reaches(next, target, seen))
    }

    for (const scene of written) {
        for (const play of playsOf(scene)) {
            if (reaches(normalizeName(play.scene), normalizeName(scene.title ?? ''), new Set())) {
                problems.push({ severity: 'error', code: 'sceneCallsItself', line: play.sourceLine, subject: play.scene })
            }
        }
    }

    for (const play of [...result.chapters, ...result.scenes].flatMap(playsOf)) {
        if (!playsByScene.has(normalizeName(play.scene))) {
            problems.push({ severity: 'error', code: 'unknownScene', line: play.sourceLine, subject: play.scene })
        }
    }
    return problems
}
