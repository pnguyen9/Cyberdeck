// Converts a built page of the guide into Markdown, its guide.md: the same guide, readable where HTML is not
// shown as a page (on GitHub, in an editor). scripts/buildGuide.mjs writes both.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rarr: '→', larr: '←', hellip: '…', mdash: '—' }
const decode = text => text.replace(/&(#x?[0-9a-f]+|[a-z]+);/giu, (whole, name) => {
    if (name.startsWith('#x')) {
        return String.fromCodePoint(parseInt(name.slice(2), 16))
    }

    if (name.startsWith('#')) {
        return String.fromCodePoint(Number(name.slice(1)))
    }
    return ENTITIES[name] ?? whole
})

/** GitHub's anchor for a heading: lower case, punctuation dropped, spaces as hyphens. */
const slugOf = heading =>
    decode(heading.replace(/<[^>]+>/gu, ''))
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s-]/gu, '')
        .replace(/\s/gu, '-')

const codeSpan = text => {
    const content = decode(text)

    return content.includes('`') ? `\`\` ${content} \`\`` : `\`${content}\``
}

/** Inline HTML as Markdown: emphasis, code, keys and links, a link to a heading by its anchor; anything else keeps its text. */
function inline(fragment, anchors) {
    const codes = []
    const kept = fragment.replace(/<code>([\s\S]*?)<\/code>/gu, (whole, content) => `\u0000${codes.push(codeSpan(content)) - 1}\u0000`)

    return decode(kept
        .replace(/<strong>([\s\S]*?)<\/strong>/gu, '**$1**')
        .replace(/<em>([\s\S]*?)<\/em>/gu, '*$1*')
        .replace(/<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gu, (whole, href, text) =>
            `[${text}](${href.startsWith('#') ? `#${anchors.get(href.slice(1)) ?? href.slice(1)}` : href})`)
        .replace(/<(?!\/?kbd>)[^>]+>/gu, ''))
        .replace(/\s*\n\s*/gu, ' ')
        .replace(/\u0000(\d+)\u0000/gu, (whole, index) => codes[Number(index)])
        .trim()
}

const cellsOf = (row, anchors) => [...row.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gu)].map(([, cell]) => inline(cell, anchors).replaceAll('|', '\\|'))

/** A list; an ordered one goes on from its `start`. */
function listOf(tag, attributes, content, anchors) {
    const start = Number(/start="(\d+)"/u.exec(attributes)?.[1] ?? 1)

    return [...content.matchAll(/<li>([\s\S]*?)<\/li>/gu)]
        .map(([, item], index) => `${tag === 'ol' ? `${start + index}.` : '-'} ${inline(item, anchors)}`)
        .join('\n')
}

const BLOCK = /<(h1|h2|h3|p|pre|figure|table|div|ul|ol|nav)(\s[^>]*)?>([\s\S]*?)<\/\1>/gu

/** Adds to `blocks` the Markdown of one block of the page's main part: none, one, or a figure's picture and caption. */
function addBlocks(blocks, tag, attributes, content, anchors) {
    switch (tag) {
        case 'h1':
        case 'h2':
        case 'h3':
            blocks.push(`${'#'.repeat(Number(tag[1]))} ${inline(content, anchors)}`)
            break
        case 'p':
            blocks.push(attributes.includes('part') ? `---\n\n**${inline(content, anchors)}**` : inline(content, anchors))
            break
        case 'pre':
            blocks.push(`\`\`\`text\n${decode(content.replace(/<[^>]+>/gu, '')).replace(/\n$/u, '')}\n\`\`\``)
            break
        case 'figure': {
            const image = /<img src="([^"]+)" alt="([^"]*)"/u.exec(content)
            const caption = /<figcaption>([\s\S]*?)<\/figcaption>/u.exec(content)

            if (image !== null) {
                blocks.push(`![${decode(image[2])}](${image[1]})`)
            }

            if (caption !== null) {
                blocks.push(`*${inline(caption[1], anchors)}*`)
            }
            break
        }
        case 'table': {
            const rows = [...content.matchAll(/<tr>([\s\S]*?)<\/tr>/gu)].map(([, row]) => cellsOf(row, anchors))
            const [head = [], ...body] = rows

            blocks.push(
                [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...body.map(cells => `| ${cells.join(' | ')} |`)].join('\n'),
            )
            break
        }
        case 'div': {
            const paragraphs = [...content.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gu)].map(([, paragraph]) => `> ${inline(paragraph, anchors)}`)

            blocks.push((attributes.includes('tip') ? ['> **Tip**', '>', ...paragraphs] : paragraphs).join('\n'))
            break
        }
        case 'nav':
            blocks.push(
                [...content.matchAll(/<(p|ol)(\s[^>]*)?>([\s\S]*?)<\/\1>/gu)]
                    .map(([, part, partAttributes = '', partContent]) =>
                        part === 'p' ? `**${inline(partContent, anchors)}**` : listOf('ol', partAttributes, partContent, anchors))
                    .join('\n\n'),
            )
            break
        case 'ul':
        case 'ol':
            blocks.push(listOf(tag, attributes, content, anchors))
            break
    }
}

const notice = '<!-- Built by `npm run guide` from guide.template.html and messages/<language>.json: edit those, then run it again. -->'

/** The guide's page `html` as Markdown, each heading's anchor turned into the one GitHub gives it. */
export function guideMarkdown(html) {
    const main = html.slice(html.indexOf('<main>') + '<main>'.length, html.indexOf('</main>'))
    const anchors = new Map([...main.matchAll(/<h[23] id="([^"]+)">([\s\S]*?)<\/h[23]>/gu)].map(([, id, heading]) => [id, slugOf(heading)]))
    const blocks = []

    for (const [, tag, attributes = '', content] of main.matchAll(BLOCK)) {
        addBlocks(blocks, tag, attributes, content, anchors)
    }
    return `${notice}\n\n${blocks.join('\n\n')}\n`
}
