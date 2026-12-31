// Messages longer than a page: the line of a dungeon's square, the one said looking around, and a grid's sentence, each
// read page by page. At the largest interface size the view keeps its size through all of them, the movement buttons
// stand aside until a walk's last page, and the log tells the whole message.
import { createProjectWithStory, pause } from './harness.mjs'
import { previewUntilWalking } from './cellarGame.mjs'
import { chooseSizes, clashes } from './phone.mjs'
import { isWalking } from './walking.mjs'

export const app = 'cyberdeck'

const TALLY = 'Someone has scratched a tally into the wall beside the door, forty marks in rows of five, and an apple drawn beside them. '
    + 'Below it, in a neater hand, somebody else has written: please stop counting, it only makes the winter longer. '
    + 'The marks go on all the same, down to the floor and round the corner.'
const STORY = `[import: story en]

[list: Shelf = Apples | Pears]

[dungeon: Cellar]
# # # # #
# S . L #
# # # # #
[end]
[at L: "${TALLY}"]

# The cellar
You go down.
[walk: Cellar from S facing east, menu Camp]

# Scene: Camp
[observe: otherwise "${TALLY}"]
[choice: Jar grid 2 × 1 from Shelf]
> ${TALLY}
`

const viewHeight = page => page.evaluate(`Math.round(document.querySelector('.viewport .walk-frame')?.getBoundingClientRect().height ?? 0)`)
const pageText = page => page.evaluate(`document.querySelector('.viewport .text')?.textContent.trim() ?? null`)
const caption = page => page.evaluate(`document.querySelector('.viewport .walk-caption')?.textContent.trim() ?? null`)
const isGridShown = page => page.evaluate(`!!document.querySelector('.viewport .grid-menu')`)

/** Reads pages until something else shows, each with the height of the view above it and what stands over something else. */
async function readPages(page, isOver) {
    const texts = []
    const heights = new Set()
    const troubles = []

    for (let presses = 0; presses < 24 && !await isOver(page); presses++) {
        const text = await pageText(page)

        if (text !== null && texts.at(-1) !== text) {
            texts.push(text)
        }
        heights.add(await viewHeight(page))
        troubles.push(...await clashes(page))
        await page.press(' ')
        await pause(400)
    }
    return { texts, heights: [...heights], troubles }
}

export default async function check(page, { url }) {
    await createProjectWithStory(page, url, 'Long messages', STORY)
    await previewUntilWalking(page)
    await chooseSizes(page, '150%', '100%')
    const height = await viewHeight(page)

    await page.press('ArrowUp')
    await pause(700)
    await page.press('ArrowUp')
    await pause(900)
    page.check('a long line opens on a page, the movement buttons put away', await isWalking(page), false)
    await page.screenshot('page')
    const line = await readPages(page, isWalking)

    page.check('it is read over several pages', line.texts.length > 0, true)
    page.check('the view keeps its size, nothing over anything else', [line.heights, line.troubles], [[height], []])
    page.check('the walk comes back saying the last of it', TALLY.endsWith(await caption(page)), true)
    page.check('the view is still as large', [await viewHeight(page), await clashes(page)], [height, []])
    page.check('nothing of it is lost', [...line.texts, await caption(page)].join(' '), TALLY)
    await page.screenshot('last-page')

    await page.press('e')
    await pause(700)
    const observed = await readPages(page, isGridShown)

    page.check('looking around says a long line whole, then the grid its sentence', observed.texts.join(' ').startsWith(`${TALLY} Someone has scratched`), true)
    page.check('the view keeps its size there too', [observed.heights, observed.troubles], [[height], []])
    page.check('the grid keeps the last page of its sentence', TALLY.endsWith(await pageText(page) ?? '?'), true)
    await page.screenshot('grid')
}
