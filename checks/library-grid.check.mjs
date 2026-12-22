// Datajack's library as a grid of square cards, each unfolding the game's full card in a panel below
// its row: one Tab stop for the whole grid, the arrows moving from card to card by rows, round from the
// end of a row, Home and End; Enter unfolds a card, Tab goes into its panel, Escape folds it back onto
// its card, Enter on another card moves the panel, and Tab leaves the grid in one press. Escape on a
// question in the panel cancels it alone; a game removed hands the focus to the next card. Arrows
// outside the cards scroll the page.
import { addSample, createProfile } from './harness.mjs'

export const app = 'datajack'

const SAMPLES = ['Pairs', 'Blackjack', 'Minesweeper', 'Rock, paper, scissors', 'Virtual pet']

const cardsInFirstRow = `(() => {
  const cards = [...document.querySelectorAll('.games .game-card')]
  return cards.filter(card => card.getBoundingClientRect().top === cards[0].getBoundingClientRect().top).length
})()`
const isFolded = `document.getElementById('game-panel') === null`

/** Reads which card holds the grid's Tab stop, which are unfolded, and which has the focus. */
function gameGrid(page) {
    const cardState = () =>
        page.evaluate(
            `[...document.querySelectorAll('.games .game-card')].map(card => [card.tabIndex, card.getAttribute('aria-expanded')].join())`,
        )
    const focusedCard = () => page.evaluate(`[...document.querySelectorAll('.games .game-card')].indexOf(document.activeElement)`)

    return { cardState, focusedCard }
}

// Three cards to a row: five games make a full row and a short one.
async function threeCardsToARow(page, url, { cardState }) {
    await page.setViewport(600, 900)
    await createProfile(page, url, 'Pascal')

    for (const name of SAMPLES) {
        await addSample(page, name)
    }
    await page.evaluate(`window.scrollTo(0, 0)`)

    page.check('the games are square cards, side by side', await page.evaluate(`(() => {
    const cards = [...document.querySelectorAll('.games .game-card')]
    return [cards.length, cards.every(card => Math.abs(card.offsetWidth - card.offsetHeight) <= 1)]
  })()`), [5, true])
    page.check('a row holds three of them', await page.evaluate(cardsInFirstRow), 3)
    page.check('the grid is one Tab stop, every card folded', await cardState(), ['0,false', '-1,false', '-1,false', '-1,false', '-1,false'])
    page.check(
        'each card is told how to move between them',
        await page.evaluate(`document.getElementById(document.querySelector('.game-card').getAttribute('aria-describedby')).textContent`),
        'The arrow keys move from game to game.',
    )
    await page.screenshot('grid')
}

// Tab comes to the grid in one press from the toolbar, and the arrows move the focus.
async function tabAndTheArrows(page, { cardState, focusedCard }) {
    await page.evaluate(`document.querySelector('.load-button .file-input').focus()`)
    await page.press('Tab')
    page.check('Tab from the toolbar comes to the first card', await focusedCard(), 0)
    await page.press('ArrowRight')
    page.check(
        'the right arrow moves to the next card, which takes the Tab stop',
        [await focusedCard(), (await cardState())[1]],
        [1, '0,false'],
    )
    await page.press('ArrowDown')
    page.check('the down arrow moves a row down', await focusedCard(), 4)
    await page.press('ArrowUp')
    await page.press('ArrowRight')
    await page.press('ArrowDown')
    page.check('down from a card with none below, to the last card', await focusedCard(), 4)
    await page.press('ArrowUp')
    await page.press('ArrowLeft')
    page.check('up and left come back to the first', await focusedCard(), 0)
    await page.press('End')
    page.check('End goes to the last card', await focusedCard(), 4)
    await page.press('Home')
    page.check('Home to the first', await focusedCard(), 0)
    await page.press('ArrowLeft')
    page.check('left from the first card, round to the end of its row', await focusedCard(), 2)
    await page.press('Home')
    page.check('the focused card is outlined', await page.evaluate(`getComputedStyle(document.activeElement).outlineStyle`), 'solid')
}

// Enter unfolds the card's panel below its row; Tab goes into it, Escape folds it.
async function enterUnfoldsThePanel(page, { cardState, focusedCard }) {
    await page.press('ArrowRight')
    await page.press('Enter', { text: '\r' })
    await page.waitFor('#game-panel')
    page.check('Enter unfolds the card', (await cardState())[1], '0,true')
    page.check('its panel comes below the card’s whole row, above the next, the card pointing to it', await page.evaluate(`(() => {
    const panel = document.getElementById(document.activeElement.getAttribute('aria-controls')).getBoundingClientRect()
    const tiles = [...document.querySelectorAll('.games .game-tile')].map(tile => tile.getBoundingClientRect())
    return [
      tiles.slice(0, 3).every(tile => tile.bottom < panel.top),
      tiles.slice(3).every(tile => tile.top > panel.bottom),
      document.getElementById('game-panel').querySelector('h3').textContent.trim() === document.activeElement.textContent.trim(),
    ]
  })()`), [true, true, true])
    await page.screenshot('grid-open')
    await page.press('Tab')
    page.check(
        'Tab goes into the panel, to Play',
        await page.evaluate(`[document.activeElement.closest('#game-panel') !== null, document.activeElement.textContent.trim()]`),
        [true, 'Play'],
    )
    await page.press('Tab')
    await page.press('Escape')
    await page.waitUntil(isFolded, 2000)
    page.check(
        'Escape in the panel folds it, the focus back on its card',
        [await page.evaluate(`document.getElementById('game-panel') === null`), await focusedCard(), (await cardState())[1]],
        [true, 1, '0,false'],
    )
}

// Clicking or pressing the open card folds it; another card moves the panel.
async function foldingAndMovingThePanel(page, { cardState }) {
    await page.press('Enter', { text: '\r' })
    await page.press('End')
    await page.press('Enter', { text: '\r' })
    await page.waitUntil(`[...document.querySelectorAll('.games .game-card')].at(-1).getAttribute('aria-expanded') === 'true'`, 2000)
    page.check(
        'Enter on another card moves the panel to it',
        [
            (await cardState()).map(state => state.split(',')[1]),
            await page.evaluate(`document.querySelector('#game-panel h3').textContent.trim() === document.activeElement.textContent.trim()`),
        ],
        [['false', 'false', 'false', 'false', 'true'], true],
    )
    page.check('the panel comes below the last row', await page.evaluate(`(() => {
    const tiles = [...document.querySelectorAll('.games .game-tile')].map(tile => tile.getBoundingClientRect())
    return tiles.every(tile => tile.bottom < document.getElementById('game-panel').getBoundingClientRect().top)
  })()`), true)
    await page.evaluate(`document.activeElement.click()`)
    page.check('clicking the open card folds it', await page.waitUntil(isFolded, 2000), true)
}

// Tab leaves the grid in one press, to the shelf; Shift+Tab comes back to the card last selected.
async function tabLeavesTheGrid(page, { focusedCard }) {
    await page.press('Tab')
    page.check(
        'Tab leaves the grid in one press, for the shelf',
        await page.evaluate(`document.activeElement.closest('.shelf') !== null`),
        true,
    )
    await page.press('Tab', { shift: true })
    page.check('Shift+Tab comes back to the card last selected', await focusedCard(), 4)
}

// Escape on a question cancels it alone; a game removed hands the focus to the card in its place.
async function questionsAndRemovedGames(page, { focusedCard }) {
    const panelButton = label =>
        `[...document.querySelectorAll('#game-panel button')].find(button => button.textContent.trim() === '${label}')`
    const focusedLabel = () =>
        page.evaluate(`[document.activeElement.closest('#game-panel') !== null, document.activeElement.textContent.trim()]`)

    await page.evaluate(`document.querySelectorAll('.games .game-card')[1].click()`)
    await page.waitFor('#game-panel')
    await page.evaluate(`${panelButton('Remove')}.focus()`)
    await page.press('Enter', { text: '\r' })
    await page.waitFor('#game-panel .confirmation')
    page.check('a question takes the focus to its Cancel', await focusedLabel(), [true, 'Cancel'])
    await page.press('Escape')
    await page.waitUntil(`document.querySelector('#game-panel .confirmation') === null`, 2000)
    page.check('Escape on a question cancels it, the panel open, the focus on the button that asked', await focusedLabel(), [true, 'Remove'])
    await page.press('Enter', { text: '\r' })
    await page.waitFor('#game-panel .confirmation')
    await page.evaluate(`${panelButton('Remove')}.focus()`)
    await page.press('Enter', { text: '\r' })
    await page.waitUntil(`document.querySelectorAll('.games .game-card').length === 4`, 4000)
    await page.waitUntil(`document.activeElement.classList.contains('game-card')`, 2000)
    page.check(
        'a game removed, the focus goes to the card in its place',
        [await focusedCard(), await page.evaluate(`document.activeElement.textContent.includes('Pairs')`)],
        [1, true],
    )
}

// The arrows act on the cards only: elsewhere, they and Page Down scroll the page.
async function arrowsElsewhereScroll(page) {
    await page.setViewport(600, 500)
    await page.evaluate(`document.activeElement.blur(); window.scrollTo(0, 0)`)
    await page.press('ArrowDown')
    await page.press('PageDown')
    await page.waitUntil(`window.scrollY > 0`, 2000)
    page.check(
        'away from the cards, the keys scroll the page',
        await page.evaluate(`[window.scrollY > 0, document.activeElement === document.body]`),
        [true, true],
    )
}

// In a light look, and at a phone's width: two cards to a row, the panel below them.
async function lightLookAndPhoneWidth(page) {
    await page.setViewport(1000, 900)
    await page.clickButton('Appearance', '.header .button')
    await page.waitFor('dialog.app-look[open]')
    await page.evaluate(`document.querySelector('.preset[data-preset=paper]').click()`)
    await page.waitUntil(`document.documentElement.dataset.look === 'paper'`, 2000)
    await page.press('Escape')
    await page.waitUntil(`document.querySelector('dialog.app-look[open]') === null`, 2000)
    await page.evaluate(`document.querySelector('.game-card').click(); window.scrollTo(0, 0)`)
    await page.waitFor('#game-panel')
    await page.screenshot('grid-light')
    await page.setViewport(375, 900)
    await page.waitUntil(`${cardsInFirstRow} === 2`, 2000)
    page.check(
        'a phone shows two cards to a row, without a horizontal scroll',
        [await page.evaluate(cardsInFirstRow), await page.evaluate(`document.documentElement.scrollWidth <= 375`)],
        [2, true],
    )
    await page.screenshot('grid-phone')
    await page.resetViewport()
}

export default async function check(page, { url }) {
    const grid = gameGrid(page)

    await threeCardsToARow(page, url, grid)
    await tabAndTheArrows(page, grid)
    await enterUnfoldsThePanel(page, grid)
    await foldingAndMovingThePanel(page, grid)
    await tabLeavesTheGrid(page, grid)
    await questionsAndRemovedGames(page, grid)
    await arrowsElsewhereScroll(page)
    await lightLookAndPhoneWidth(page)
}
