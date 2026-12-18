/**
 * What the sample build (`scripts/samples/sampleArchives.ts`) needs of the editor to make a sample's game as an
 * author would: a project created and opened over a store held in memory.
 */
export { createNewProject, OpenProject } from './projects/session/openProject'
export { memoryProjectStore } from './platform/memoryProjectStore'
