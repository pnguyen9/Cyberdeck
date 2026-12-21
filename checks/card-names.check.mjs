// Long names on the party's and the foes' cards, in the smallest window the desktop applications allow (640 × 400): a
// name wraps on up to two lines, cut short with an ellipsis past them, every card of a row, and of a column beside a
// walk's view, as tall as the others, and the cards of each column as wide as it. A name cut short shows whole on the
// card under the pointer, and on the card a choice on foes highlights, in the plate's font, in the name's own box
// reaching over the picture: never over a gauge of the card nor out of the screen, however long the name, a name of any length on a row
// along the top included. Screen readers read it whole on the card and on the button picking it, never twice. The
// Party key's full-screen cards keep the same heights on a line.
import { advanceUntil, createProjectWithStory, pause } from './harness.mjs'

const LONG_NAME = 'Corin, allumeur de la ruche de cire et des voûtes profondes'
const ABSURD_NAME = 'Ash, ' + 'gardienne des mèches oubliées et des cierges éteints, '.repeat(6) + 'enfin'

const STORY = `[character: Corin as ${LONG_NAME}]
[character: Bat as Chauve-souris de braise]
[character: Beetle as Scarabée de suif]
[stats: Bat has HP 9]
[stats: Beetle has HP 26]
[dungeon: Hall]
# # # # # #
# S . . . #
# # # # # #
[end]
[counter: Wren HP = 20]
[counter: Bryn HP = 20]
[counter: Garran HP = 20]
[counter: Corin HP = 20]
[party: Wren, Bryn, Garran, Corin]
[gauge: Wren HP / 30 numbers on Wren = PV]
[gauge: Bryn HP / 30 numbers on Bryn = PV]
[gauge: Garran HP / 30 numbers on Garran = PV]
[gauge: Corin HP / 30 numbers on Corin = PV]
[foes: Bat, Bat, Beetle]
[gauge: HP of Bat A / 9 numbers on Bat A = PV]
[gauge: HP of Bat B / 9 numbers on Bat B = PV]
[gauge: HP of Beetle / 26 numbers on Beetle = PV]
Out of the dark.
[walk: Hall from S facing east]`

const TARGET_STORY = `[character: Bat as Chauve-souris de braise]
[character: Moth as ${LONG_NAME}]
[character: Wick as ${ABSURD_NAME}]
[character: Ash as ${ABSURD_NAME}]
[stats: Bat has HP 9]
[stats: Moth has HP 18]
[stats: Wick has HP 14]
[counter: Ash HP = 20]
[party: Bryn, Ash at the top]
[gauge: Ash HP / 30 numbers on Ash = PV]
[foes: Bat, Moth, Wick]
[gauge: HP of Bat / 9 numbers on Bat = PV]
[gauge: HP of Moth / 18 numbers on Moth = PV]
[gauge: HP of Wick / 14 numbers on Wick = PV]
Two shapes in the dark.
[choice: Aim on foes]
> Back = Back [cancel]
Aimed.`

/**
 * Each card of a row, in the page's order: its name as written, how many lines it takes, whether the two lines cut it
 * short, whether the whole name shows, and if so whether it stays clear of every gauge of the card and inside the
 * screen, in a font no smaller than the plate's, and the card's height.
 */
const cardNames = (page, row) => page.evaluate(`[...document.querySelectorAll('.viewport ${row} .card')].map(card => {
  const plate = card.querySelector('.plate')
  const clamped = plate.querySelector('.clamped')
  const lineHeight = parseFloat(getComputedStyle(clamped).lineHeight)
  const wholeName = card.querySelector('.whole-name')
  const whole = wholeName?.getBoundingClientRect() ?? null
  const screen = document.querySelector('.viewport .screen').getBoundingClientRect()
  const overlaps = other => whole.left < other.right && other.left < whole.right && whole.top < other.bottom && other.top < whole.bottom
  // Lines and heights in layout pixels, which the stage's scale leaves alone.
  return {
    name: clamped.textContent.trim(),
    lines: Math.round(clamped.offsetHeight / lineHeight),
    cut: clamped.scrollHeight > clamped.clientHeight + 1,
    whole: whole !== null,
    clear: whole === null || ([...card.querySelectorAll('.gauge')].every(gauge => !overlaps(gauge.getBoundingClientRect()))
      && whole.top >= screen.top && whole.bottom <= screen.bottom && whole.left >= screen.left && whole.right <= screen.right
      && parseFloat(getComputedStyle(wholeName).fontSize) >= parseFloat(getComputedStyle(clamped).fontSize)),
    height: card.offsetHeight,
  }
})`)

const heights = cards => [...new Set(cards.map(card => card.height))].length

export default async function check(page, { url }) {
    await page.setViewport(640, 400)
    await targetChoice(page, url)
    await createProjectWithStory(page, url, 'Card names', STORY)
    page.check('the import accepts every piece', await page.evaluate(`document.querySelectorAll('.problems li').length`), 0)
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport')
    await pause(900)

    const foes = await cardNames(page, '.party.foes')

    page.check('a foe\'s long name wraps on two lines, cut short nowhere', foes.map(card => [card.name, card.lines, card.cut]), [
        ['Chauve-souris de braise A', 2, false],
        ['Chauve-souris de braise B', 2, false],
        ['Scarabée de suif', 1, false],
    ])
    page.check('every card of the foes\' row is as tall as the others', heights(foes), 1)
    await page.screenshot('card-names-row')

    await page.press(' ')
    await pause(1200)

    const party = await cardNames(page, '.party.beside.right')

    page.check('beside the walk\'s view, a name too long for two lines is cut short, its column\'s cards as tall', [
        party.map(card => [card.name, card.lines, card.cut, card.whole]),
        heights(party),
    ], [[['Garran', 1, false, false], [LONG_NAME, 2, true, false]], 1])
    page.check(
        'the cards of both columns are as wide as their column, short names or long',
        await page.evaluate(`[...document.querySelectorAll('.viewport .party.beside')].flatMap(column =>
          [...column.querySelectorAll('.card')].map(card => Math.abs(card.offsetWidth - column.clientWidth) <= 1))`),
        [true, true, true, true],
    )
    await page.screenshot('card-names-walk')

    await page.hover('.viewport .party.beside.right .card:nth-child(2) .plate')
    await pause(300)
    page.check(
        'the pointer on its card shows the whole name, clear of its gauge',
        (await cardNames(page, '.party.beside.right')).map(card => [card.whole, card.clear]),
        [[false, true], [true, true]],
    )
    await page.screenshot('card-names-hover')
    await page.hover('.viewport .walk-frame')
    await pause(300)
    page.check('the pointer gone, the name is cut short again', (await cardNames(page, '.party.beside.right')).map(card => card.whole), [false, false])

    await page.clickButton('Party', '.quick-button')
    await pause(800)
    page.check(
        'the Party key\'s full-screen cards are as tall as each other on their line',
        await page.evaluate(`new Set([...document.querySelectorAll('.party-panel .card')].map(card => Math.round(card.getBoundingClientRect().height))).size`),
        1,
    )
    await page.screenshot('card-names-panel')
}

/** A choice on foes: the card highlighted shows its whole name, as its button tells screen readers. */
async function targetChoice(page, url) {
    await createProjectWithStory(page, url, 'Card targets', TARGET_STORY)
    page.check(
        'the import accepts the choice on foes',
        await page.evaluate(`[...document.querySelectorAll('.problems li')].map(problem => problem.textContent)`),
        [],
    )
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport')
    await pause(900)
    await advanceUntil(page, step => step === 'CHOICE')
    await pause(900)
    page.check(
        'the first card highlighted, its short name needs nothing more; the longer names are cut short',
        (await cardNames(page, '.party.foes')).map(card => [card.whole, card.cut]),
        [[false, false], [false, true], [false, true]],
    )
    await page.press('ArrowRight')
    await pause(200)
    page.check('highlighted, a card shows the whole name clear of its gauge; screen readers hear it once, from its button', [
        (await cardNames(page, '.party.foes')).map(card => [card.whole, card.clear]),
        await page.evaluate(`document.activeElement?.getAttribute('aria-label')`),
        await page.evaluate(`getComputedStyle(document.querySelector('.viewport .whole-name'), '::before').content`),
    ], [[[false, true], [true, true], [false, true]], LONG_NAME, JSON.stringify(LONG_NAME) + ' / ""'])
    await page.screenshot('card-names-target')
    await page.press('ArrowRight')
    await pause(200)
    page.check(
        'a name of any length shows clear of the gauge, inside the screen',
        (await cardNames(page, '.party.foes')).map(card => [card.whole, card.clear]),
        [[false, true], [false, true], [true, true]],
    )
    await page.screenshot('card-names-absurd')
    await page.hover('.viewport .party.top:not(.foes) .card:nth-child(2) .plate')
    await pause(300)
    page.check(
        'on the party\'s row along the top, the pointer on a name of any length shows it clear of the gauge, inside the screen',
        (await cardNames(page, '.party.top:not(.foes)')).map(card => [card.whole, card.clear]),
        [[false, true], [true, true]],
    )
    await page.screenshot('card-names-top-row')
}
