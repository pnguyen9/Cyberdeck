import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { guidePage, messagesByKey, oneFolderDown } from './guidePage.mjs'

const formatCount = count => String(count)

describe('messagesByKey', () => {
    it('reads the nested groups by dotted key, leaving out the count formatter', () => {
        const words = messagesByKey({ formatCount, page: { title: 'Guide', tables: { file: 'File' } } })

        assert.deepEqual([...words], [['page.title', 'Guide'], ['page.tables.file', 'File']])
    })

    it('refuses a message with parameters', () => {
        assert.throws(() => messagesByKey({ page: { count: () => '' } }), /"page.count" takes parameters/u)
    })
})

describe('guidePage', () => {
    it('places each message, escaping its text and keeping its inline elements', () => {
        const messages = { page: { intro: 'Press <kbd>Enter</kbd> & <code>[if: A < 3]</code>' } }
        const page = guidePage('<html lang="{{ language }}"><p>{{ page.intro }}</p></html>', messages, 'en')

        assert.equal(page, '<html lang="en"><p>Press <kbd>Enter</kbd> &amp; <code>[if: A &lt; 3]</code></p></html>')
    })

    it('makes each link tag the link its placeholder gives, the placeholder spread over lines', () => {
        const template = '<li>{{ page.samples\n    text=<a href="sample.txt" download>\n    files=<a href="sample.zip">\n}}</li>'
        const page = guidePage(template, { page: { samples: 'A sample: <text>text</text>, <files>files</files>.' } }, 'en')

        assert.equal(page, '<li>A sample: <a href="sample.txt" download>text</a>, <a href="sample.zip">files</a>.</li>')
    })

    it('writes a message placed in an attribute as plain words, quotes escaped', () => {
        const page = guidePage('<img alt="{{ page.alt }}">', { page: { alt: 'Cast & files, "Visted"' } }, 'en')

        assert.equal(page, '<img alt="Cast &amp; files, &quot;Visted&quot;">')
    })

    it('places one message as often as the template names it', () => {
        assert.equal(guidePage('<a>{{ page.title }}</a><h2>{{ page.title }}</h2>', { page: { title: 'Start' } }, 'en'), '<a>Start</a><h2>Start</h2>')
    })

    for (const [problem, template, messages, expected] of [
        ['a key without a message', '{{ page.missing }}{{ page.title }}', { page: { title: 'T' } }, /places "page.missing", which has no message/u],
        ['a message the template never places', '{{ page.title }}', { page: { title: 'T', lost: 'L' } }, /places no "page.lost"/u],
        ['a tag neither inline nor a link', '{{ page.title }}', { page: { title: '<b>T</b>' } }, /holds <b>, neither an inline element/u],
        ['a link the message leaves out', '{{ page.title spare=<a href="x"> }}', { page: { title: 'T' } }, /no tag for the link spare/u],
        ['a tag in an attribute', '<img alt="{{ page.title }}">', { page: { title: '<em>T</em>' } }, /placed in an attribute/u],
        ['a malformed placeholder', '{{ page.title }}{{ page.title link=https://x }}', { page: { title: 'T' } }, /is not a placeholder/u],
    ]) {
        it(`refuses ${problem}`, () => {
            assert.throws(() => guidePage(template, messages, 'en'), expected)
        })
    }
})

describe('oneFolderDown', () => {
    it('moves relative addresses up a folder, leaving anchors and absolute addresses alone', () => {
        const template = '<a href="images/a.png"><img src="images/a.png"></a><a href="#top"><a href="https://x/y"><a href="/root">'

        assert.equal(oneFolderDown(template), '<a href="../images/a.png"><img src="../images/a.png"></a><a href="#top"><a href="https://x/y"><a href="/root">')
    })
})
