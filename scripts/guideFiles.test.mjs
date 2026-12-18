import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { builtGuideFiles } from './guideFiles.mjs'
import { guideFolder, isPublishedGuideFile } from './guideLayout.mjs'
import { repositoryRoot } from './repositoryLayout.mjs'

describe('the guide', () => {
    it('is built: each page and its Markdown are what the template and the messages make; run `npm run guide`', async () => {
        for (const { path, content } of await builtGuideFiles()) {
            assert.equal(readFileSync(join(repositoryRoot, path), 'utf8'), content, `${path} is stale`)
        }
    })

    it('is published without its sources', () => {
        const published = ['index.html', 'guide.md', 'images/cast.png', 'guide.template.html', 'messages', 'messages/en.json']
            .filter(path => isPublishedGuideFile(join(repositoryRoot, guideFolder, path)))

        assert.deepEqual(published, ['index.html', 'guide.md', 'images/cast.png'])
    })
})
