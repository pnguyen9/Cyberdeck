// A long story, the Candlewick sample, in the storyboard: scrolled down, the story's level keeps its panel in the
// window; the tree's sideways bar is in the window before any scrolling down, and moves with the tree; no other view
// overflows sideways. Its scenes are all played, by plays, marks, steps and menus; its Index points at nothing, nor does
// the Text view of a scene whose line shows six counters.
import { pause } from './harness.mjs'

const SIZES = [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }, { width: 1000, height: 640 }]
const TREE = '.board.tree .content'
const BAR = '.board.tree .bar'

const resize = (page, size) => page.send('Emulation.setDeviceMetricsOverride', { ...size, deviceScaleFactor: 1, mobile: false })
const isInWindow = selector => `(() => {
    const box = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect()
    return box.top >= 0 && box.bottom <= innerHeight + 1 && box.height > 0
})()`
const leftOf = selector => `Math.round(document.querySelector(${JSON.stringify(selector)}).scrollLeft)`
const pageOverflow = `document.documentElement.scrollWidth - document.documentElement.clientWidth`

async function showView(page, name, selector) {
    await page.clickButton(name, '.view-switch .button')
    await page.waitFor(selector)
    await pause(400)
}

/** Opens the sample as a new project, on the story's level. */
async function openCandlewick(page, url) {
    await page.navigate(url)
    await page.waitFor('.samples .sample')
    await page.evaluate(`[...document.querySelectorAll('.samples .sample')]
        .find(card => card.querySelector('h3').textContent === 'The Candlewick Undercroft').querySelector('button').click()`)
    await page.waitFor('.story-level .scene')
    await pause(800)
}

async function checkStoryLevel(page) {
    page.check('every scene says what plays it', await page.evaluate(`[...document.querySelectorAll('.card.scene')]
        .filter(card => card.textContent.includes('played nowhere')).map(card => card.querySelector('.title').textContent)`), [])

    for (const size of SIZES) {
        await resize(page, size)
        await page.evaluate(`[...document.querySelectorAll('.card.scene')].at(-1).scrollIntoView({ block: 'end' })`)
        await pause(300)
        page.check(
            `the story's panel stays in the window, scrolled down, at ${size.width} × ${size.height}`,
            await page.evaluate(isInWindow('.story-level .inspector')),
            true,
        )
        page.check('and the page does not overflow sideways', await page.evaluate(pageOverflow), 0)
    }
    await page.screenshot('story-level-scrolled')
}

/** In a narrow window, the panel is hidden, slides over the cards for the one clicked, and goes by its handle or its keys. */
async function checkNarrowStoryLevel(page) {
    const panelShown = () => page.evaluate(`getComputedStyle(document.querySelector('.inspector')).visibility === 'visible'`)

    await resize(page, { width: 800, height: 700 })
    await pause(400)
    page.check('narrow, the panel is hidden, its handle in the window', [await panelShown(), await page.evaluate(isInWindow('.panel-handle'))], [false, true])
    await page.evaluate(`[...document.querySelectorAll('.card.scene')].at(-1).scrollIntoView({ block: 'center' })`)
    await page.evaluate(`[...document.querySelectorAll('.card.scene')].at(-1).click()`)
    await pause(400)
    page.check(
        'a card clicked far down shows it, in the window',
        [await panelShown(), await page.evaluate(isInWindow('.story-level .inspector'))],
        [true, true],
    )
    page.check('about that card', await page.evaluate(`document.querySelector('.story-level .inspector h3').textContent
        .includes(document.querySelector('.card.focused .title').textContent)`), true)
    await page.screenshot('story-level-narrow')
    await page.evaluate(`document.querySelector('.panel-handle').click()`)
    await pause(400)
    page.check('the handle hides it', await panelShown(), false)
    await page.press('p', { alt: true })
    await pause(400)
    page.check('Alt+P shows it', await panelShown(), true)
    await page.press('p', { alt: true })
    await pause(400)
    page.check('and hides it', await panelShown(), false)
    await page.evaluate(`document.querySelector('.card.focused').click()`)
    await pause(400)
    await openDocument(page, 'Camp')
    await pause(400)
    page.check('a scene opened shows its cards, not the panel over them', await panelShown(), false)
    await page.clickButton('↑ Story', '.story-button')
    await page.waitFor('.story-level .scene')
}

/** Opens a chapter or a scene from its card. */
async function openDocument(page, title) {
    await page.evaluate(`[...document.querySelectorAll('.story-level .card')]
        .find(card => card.querySelector('.title').textContent === ${JSON.stringify(title)})
        .dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`)
    await page.waitFor('.board')
}

async function checkTree(page) {
    for (const size of SIZES) {
        await resize(page, size)
        await page.evaluate('scrollTo(0, 0)')
        await pause(300)
        page.check(
            `the tree is wider and taller than its place at ${size.width} × ${size.height}`,
            await page.evaluate(`(() => {
                const tree = document.querySelector('${TREE}')
                return tree.scrollWidth > tree.clientWidth && tree.getBoundingClientRect().bottom > innerHeight
            })()`),
            true,
        )
        page.check('its sideways bar is in the window all the same', await page.evaluate(isInWindow(BAR)), true)
        page.check('and as wide in all as the tree', await page.evaluate(`(() => {
            const [tree, bar] = ['${TREE}', '${BAR}'].map(selector => document.querySelector(selector))
            return Math.abs(tree.scrollWidth - tree.clientWidth - (bar.scrollWidth - bar.clientWidth)) <= 1
        })()`), true)
        page.check('the page itself does not overflow', await page.evaluate(pageOverflow), 0)
    }
    await page.evaluate(`document.querySelector('${BAR}').scrollLeft = 150`)
    await pause(200)
    page.check('the bar moves the tree', await page.evaluate(leftOf(TREE)), 150)
    await page.evaluate(`document.querySelector('${TREE}').scrollLeft = 60`)
    await pause(200)
    page.check('and the tree moves the bar', await page.evaluate(leftOf(BAR)), 60)
    await page.evaluate(`document.querySelector('${BAR}').scrollLeft = 150`)
    await pause(200)
    page.check('which moves it again', await page.evaluate(leftOf(TREE)), 150)
    await resize(page, SIZES[0])
    await pause(300)
    await page.screenshot('tree-bar')
}

/** A line showing six counters stays one page, and its `Max HP:` is no dialogue missing its dash. */
async function checkCountersOnOnePage(page) {
    await openDocument(page, 'Level up')
    await showView(page, 'Text', '.text-view textarea')
    page.check('the Text view of Level up has its line whole, six counters in it', await page.evaluate(
        `/^Level \\{Level\\}! Max HP: .*Corin .*damage\\.$/m.test(document.querySelector('.text-view textarea').value)`,
    ), true)
    page.check('and points at no problem', await page.evaluate(`[...document.querySelectorAll('.text-view .problems li')].map(item => item.textContent)`), [])
    await page.screenshot('level-up-text')
    await showView(page, 'Grid', '.board .grid')
    await page.clickButton('↑ Story', '.story-button')
    await page.waitFor('.story-level .scene')
}

export default async function check(page, { url }) {
    await openCandlewick(page, url)
    await checkStoryLevel(page)
    await checkNarrowStoryLevel(page)
    await openDocument(page, 'Camp')
    page.check('a scene played from elsewhere links there', await page.evaluate(`document.querySelectorAll('.played-from .link-button').length > 0`), true)
    await page.clickButton('↑ Story', '.story-button')
    await page.waitFor('.story-level .scene')
    await checkCountersOnOnePage(page)
    await openDocument(page, 'Candlewick Lane')
    await showView(page, 'Tree', TREE)
    await checkTree(page)

    for (const [name, selector] of [['Grid', '.board .grid'], ['Graph', '.graph-viewport'], ['Text', '.text-view']]) {
        await showView(page, name, selector)

        for (const size of SIZES) {
            await resize(page, size)
            await pause(200)
            page.check(`${name} does not overflow sideways at ${size.width} × ${size.height}`, await page.evaluate(`(() => {
                const view = document.querySelector('${selector}')
                return [${pageOverflow}, Math.max(0, view.scrollWidth - view.clientWidth)]
            })()`), [0, 0])
        }
    }
    await page.clickButton('Index', '.tab')
    await page.waitFor('.index')
    await pause(400)
    page.check('the Index points at nothing forgotten', await page.evaluate(`document.querySelectorAll('.index .warnings li').length`), 0)
    await page.screenshot('index')
}
