// Which files of docs/sample the published copies take: the Pages site and the release's sample zips.
import { basename } from 'node:path'

/** Read by the build of the samples alone: the earlier names of a sample's entries, for saves made before they were renamed. */
const buildOnlyFile = 'previous-names.json'

/** Whether the file or folder at `path`, inside docs/sample, goes into a published copy: what an author imports. */
export const isPublishedSampleFile = path => basename(path) !== buildOnlyFile
