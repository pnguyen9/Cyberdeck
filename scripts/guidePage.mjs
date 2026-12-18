// Fills the guide's template, docs/guide/guide.template.html, with one language's words, the messages compiled from
// docs/guide/messages/<language>.json. The template holds the page's structure (sections, screenshots, story
// examples) and places each message with `{{ key }}`; `{{ language }}` is the language's code. A message may hold the
// inline elements strong, em, code and kbd as tags, and links as tags named by its placeholder, each with the opening
// `<a>` it stands for: `{{ project.install cyberdeck=<a href="https://…/cyberdeck/"> }}` makes
// `<cyberdeck>the web app</cyberdeck>` a link. A placeholder inside an attribute's quotes takes plain words.

const INLINE_ELEMENTS = ['strong', 'em', 'code', 'kbd']
const PLACEHOLDER = /\{\{\s*([a-z][\w.]*)((?:\s+[A-Za-z][A-Za-z0-9]*=<a\s[^>]*>)*)\s*\}\}/gu
const LINK = /([A-Za-z][A-Za-z0-9]*)=(<a\s[^>]*>)/gu
/** A tag of a message, or a character the page must escape. */
const TAG_OR_SPECIAL = /<(\/?)([A-Za-z][A-Za-z0-9]*)>|[&<>]/gu
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
/** A relative address in an attribute: not an anchor, not from the root, not with a scheme. */
const RELATIVE_ADDRESS = /\b(href|src)="(?![#/]|[a-z][a-z0-9+.-]*:)/gu

/** The words of `messages`, the compiled module's nested groups, by dotted key; `formatCount` is the compiler's own. */
export function messagesByKey(messages, path = '') {
    return new Map(Object.entries(messages).flatMap(([name, value]) => {
        const key = path === '' ? name : `${path}.${name}`

        if (path === '' && name === 'formatCount') return []

        if (typeof value === 'string') return [[key, value]]

        if (typeof value === 'object') return [...messagesByKey(value, key)]
        throw new Error(`"${key}" takes parameters, which the guide has none to give`)
    }))
}

/** The message `key` as HTML: its text escaped, its inline tags kept, its link tags made into the links given. */
function renderedMessage(key, message, links) {
    const unused = new Set(links.keys())
    const html = message.replace(TAG_OR_SPECIAL, (whole, closing, name) => {
        if (name === undefined) return ESCAPES[whole]

        if (INLINE_ELEMENTS.includes(name)) return whole
        const opening = links.get(name)

        if (opening === undefined) {
            throw new Error(`"${key}" holds <${name}>, neither an inline element (${INLINE_ELEMENTS.join(', ')}) nor a link its placeholder gives`)
        }
        unused.delete(name)
        return closing === '' ? opening : '</a>'
    })

    if (unused.size > 0) throw new Error(`"${key}" has no tag for the link ${[...unused].join(', ')} its placeholder gives`)
    return html
}

/** The message `key` as an attribute's value: plain words, escaped. */
function attributeValue(key, message, links) {
    if (links.size > 0 || /<[A-Za-z/]/u.test(message)) throw new Error(`"${key}" is placed in an attribute, which takes no tags or links`)
    return message.replace(/[&<>"]/gu, character => ESCAPES[character])
}

/** The template with each relative address one folder further up, for a page in a folder below the guide's. */
export const oneFolderDown = template => template.replace(RELATIVE_ADDRESS, '$&../')

/**
 * The guide's page in `language`, from `template` and the compiled `messages` of that language. Every key the
 * template places must have a message, and every message a place.
 */
export function guidePage(template, messages, language) {
    const words = messagesByKey(messages)
    const placed = new Set()
    const page = template.replace(PLACEHOLDER, (whole, key, linkList, offset) => {
        if (key === 'language') return language
        const message = words.get(key)

        if (message === undefined) throw new Error(`The template places "${key}", which has no message`)
        placed.add(key)
        const links = new Map([...linkList.matchAll(LINK)].map(([, name, opening]) => [name, opening]))

        return template.slice(offset - 2, offset) === '="' ? attributeValue(key, message, links) : renderedMessage(key, message, links)
    })
    const unplaced = [...words.keys()].filter(key => !placed.has(key))
    const leftOver = /\{\{[\s\S]*?\}\}/u.exec(page)

    if (unplaced.length > 0) throw new Error(`The template places no ${unplaced.map(key => `"${key}"`).join(', ')}`)

    if (leftOver !== null) throw new Error(`The template holds ${leftOver[0]}, which is not a placeholder: a key, then links as name=<a …>`)
    return page
}
