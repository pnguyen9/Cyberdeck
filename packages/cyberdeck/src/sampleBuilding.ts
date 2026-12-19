/**
 * What the sample build (`scripts/samples/sampleArchives.ts`) needs of the editor to make a sample's game as an
 * author would: a project created and opened over a store held in memory, and the words that describe places in the
 * reports of a text laid over it in another language.
 */
export { createNewProject, OpenProject } from './projects/session/openProject'
export { memoryProjectStore } from './platform/memoryProjectStore'
export { storyWords } from './i18n/storyWords'
