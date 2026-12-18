// Builds the guide's pages and their Markdown from docs/guide/guide.template.html and the guide's compiled messages:
// `npm run guide`, which compiles the messages first, also run by `npm run guide:images` and `npm run release`.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { builtGuideFiles } from './guideFiles.mjs'
import { repositoryRoot } from './repositoryLayout.mjs'

for (const { path, content } of await builtGuideFiles()) {
    mkdirSync(dirname(join(repositoryRoot, path)), { recursive: true })
    writeFileSync(join(repositoryRoot, path), content)
    console.log(`${path} written.`)
}
