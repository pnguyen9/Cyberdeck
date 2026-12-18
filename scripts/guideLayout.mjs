// Where the guide sits in the repository, and which of its files the published copies take: the Pages site, the
// release's documentation and the desktop application each copy the guide's folder without its sources.
import { join, relative, sep } from 'node:path'
import { repositoryRoot } from './repositoryLayout.mjs'

/** The guide's folder, relative to the repository root. */
export const guideFolder = 'docs/guide'

/** The guide's sources, at the top of its folder: the template and the message files. */
const guideSources = ['guide.template.html', 'messages']

/** Whether the file or folder at the absolute `path`, inside the guide's folder, goes into a published copy. */
export const isPublishedGuideFile = path => !guideSources.includes(relative(join(repositoryRoot, guideFolder), path).split(sep)[0])
