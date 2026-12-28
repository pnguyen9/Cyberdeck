// The Cellar of cellarGame.mjs walked in Datajack: the framed view above its message box, the author's drawn view where
// there is one and elsewhere the view composed of its stone wall set, a barrel standing in a corridor; steps and
// turns by the arrows and the buttons, a rusty key standing on its square until the key is found, a bump, a door
// opened, a mark's scene played and the walk back after it.
// The walk is played as a game: no going back, saving or loading there, with the usual reason, its notice under
// the view; leaving and continuing finds the party where it stood, facing the same way, the door it opened still
// open and the key's mark played. Leaving by the way out ends the game. Cyberdeck's preview, which lets the
// author go back anyway, goes back to where the walk began; its State panel shows the party's square and facing
// and moves the party, into the 3 × 3 room too, whose view from its centre the wall set composes, side walls included.
// The Map key opens the dungeon map over the walk, named as players read the dungeon: the squares seen only, the party's arrow on its square, the same in
// words; the corner map follows the party. Reloading the page mid-walk and continuing finds the party where it stood.
// A square's line, counting the steps the dungeon's every step adds, shows in the walk's caption; the way out's letter,
// shown on the map, appears on the corner map once seen. The message box is headed by the place's name, the
// dungeon's for players, told to screen readers as the walk shows, and a compass whose needle points the way faced;
// the room's entrance names it from there on.
import { openCellarProject, playCellar, previewUntilWalking } from './cellarGame.mjs'
import { isEnded, leaveGame, openGame, pause, playProfile, shownStep } from './harness.mjs'
import { isWalking, placeParty, untilWalking, viewLayers } from './walking.mjs'

export const app = 'datajack'

const LOCKED = 'This part is played as a game: no going back, saving or loading until it ends.'
const GNAWED = 'Something has been gnawing the apple crates here.'
const CELLAR_NAME = 'The cider cellar'

const notice = page => page.evaluate(`document.querySelector('.viewport .notice')?.textContent.trim() ?? null`)
/** The dungeon map's arrow, `6,6 south`, in the full map or the corner one. */
const arrowOf = (page, selector) => page.evaluate(`(() => {
  const arrow = document.querySelector(${JSON.stringify(`${selector} .party`)})
  return arrow === null ? null : arrow.dataset.square + ' ' + arrow.dataset.facing
})()`)
const announced = page => page.evaluate(`document.querySelector('.viewport .announcement')?.textContent ?? ''`)
const caption = page => page.evaluate(`document.querySelector('.viewport .walk-caption')?.textContent.trim() ?? ''`)
/** The place panel over the message box: the name, the compass letter faced and the needle's turn. */
const placePanel = page => page.evaluate(`(() => {
  const panel = document.querySelector('.viewport .walk-place')
  return panel === null ? null : [
    panel.querySelector('.walk-place-name').textContent.trim(),
    panel.querySelector('.compass-letter.faced')?.textContent.trim() ?? null,
    panel.querySelector('.compass-needle').style.transform,
  ]
})()`)
/** Whether the place panel stands inside the message box, above its caption, clear of the view's frame. */
const isPanelClear = page => page.evaluate(`(() => {
  const box = selector => document.querySelector('.viewport ' + selector).getBoundingClientRect()
  const panel = box('.walk-place')
  const message = box('.walk-message')
  return panel.top >= message.top && panel.bottom <= box('.walk-caption').top && panel.top >= box('.walk-frame').bottom
})()`)
const drawnView = async page => (await viewLayers(page)).join() === 'picture'
/** Whether the notice stands under the view's frame, leaving the view clear. */
const isNoticeBelowView = page => page.evaluate(`(() => {
  const notice = document.querySelector('.viewport .notice')?.getBoundingClientRect()
  return notice !== undefined && notice.top >= document.querySelector('.viewport .walk-frame').getBoundingClientRect().bottom
})()`)
/** Whether the view is composed of the wall set's pieces, the barrel, whose picture moves, standing as an image of its own over them. */
const composedPieces = async page => {
    const layers = await viewLayers(page)

    return layers.some(layer => layer.startsWith('piece '))
        && await page.evaluate(`document.querySelector('.viewport .walk-scene:first-child .view-sheet + img.standing')?.naturalWidth > 0`)
}
/** The names on the plates of pictures standing in the view without a file: the rusty key's, while it stands. */
const standingNames = page => page.evaluate(`[...document.querySelectorAll('.viewport .walk-scene:first-child .walk-standing-name')]
  .map(name => name.textContent.trim())`)
const quickButton = (page, label) => page.evaluate(`(() => {
  const button = [...document.querySelectorAll('.viewport .quick-button')]
    .find(candidate => candidate.textContent.trim().startsWith(${JSON.stringify(label)}))
  return button === undefined ? 'missing' : button.disabled ? 'off' : 'on'
})()`)

/** Presses the arrows one after another, each move's slide over before the next. */
async function walk(page, ...keys) {
    for (const key of keys) {
        await page.press(key)
        await pause(250)
    }
}

/** Datajack: the walk from the start, a door, the key's scene, a bump, and the locks of game mode. */
async function walkToTheKey(page) {
    await untilWalking(page)
    page.check(
        'the walk shows the author’s view of the first square, and says it in words',
        [await drawnView(page), await announced(page)],
        [true, `Place: ${CELLAR_NAME}. Facing east. A door 3 squares ahead. A wall on the left, a way on the right.`],
    )
    page.check(
        'the message box is headed by the place’s name and a compass pointing east, clear of the view',
        [await placePanel(page), await isPanelClear(page)],
        [[CELLAR_NAME, 'E', 'rotate(90deg)'], true],
    )
    page.check('the walk is played as a game: no going back, saving or loading', [
        await quickButton(page, '◀ Back'),
        await quickButton(page, 'Save'),
        await quickButton(page, 'Load'),
    ], ['off', 'off', 'off'])
    const refusals = []

    for (const key of ['Backspace', 'k', 'd']) {
        await page.press(key)
        await pause(300)
        refusals.push([await notice(page), await page.evaluate(`!!document.querySelector('.viewport .slots')`), await isNoticeBelowView(page)])
        await pause(1500)
    }
    page.check(
        'the keys going back, saving and loading say why they do nothing, under the view',
        refusals,
        [[LOCKED, false, true], [LOCKED, false, true], [LOCKED, false, true]],
    )
    await pause(3000)
    await page.screenshot('walk-start')
    const drawnWidths = []

    for (const width of [3840, 800]) {
        await page.setViewport(width, width * 9 / 16)
        await pause(600)
        drawnWidths.push(await page.evaluate(`(() => {
          const sheets = [...document.querySelectorAll('.viewport .walk-scene .view-sheet')]
          const shown = Math.ceil(sheets[0].getBoundingClientRect().width / 16) * 16
          return [sheets.length, sheets[0].width === Math.min(1600, shown), sheets[0].width]
        })()`))
    }
    await page.resetViewport()
    await pause(400)
    page.check(
        'the author’s view is one canvas, no wider than 1600 on a 4K screen and no wider than its window on a small one',
        [drawnWidths.map(([count, isFitted]) => [count, isFitted]), drawnWidths[0][2], drawnWidths[1][2] < 800],
        [[[1, true], [1, true]], 1600, true],
    )
    await dungeonMap(page)
    await walk(page, 'ArrowUp', 'ArrowUp')
    page.check('two steps forward: the engine’s sketch, the door just ahead', [await drawnView(page), await announced(page)], [
        false,
        'You step forward. Facing east. A door just ahead. A wall on the left, a wall on the right.',
    ])
    await walk(page, 'ArrowUp')
    page.check('a step into the closed door opens it', await caption(page), 'The door opens.')
    await page.screenshot('walk-door-opened')
    await walk(page, 'ArrowUp', 'ArrowUp')
    page.check('the square’s line counts the steps taken', await caption(page), `${GNAWED} 4 steps from the stairs.`)
    await walk(page, 'ArrowRight')
    page.check('a quarter turn right swings the needle south', await placePanel(page), [CELLAR_NAME, 'S', 'rotate(180deg)'])
    page.check(
        'the rusty key, standing only while it is not found, shows just ahead, its name on a plate, and is said in words',
        [await standingNames(page), (await announced(page)).endsWith('Just ahead: rusty key.')],
        [['rusty key'], true],
    )
    await page.evaluate(`document.querySelector('.viewport .walk-button.forward').click()`)
    await pause(600)
    page.check('the key’s mark plays its scene, the walk’s buttons put away', [await isWalking(page), await shownStep(page)], [
        false,
        'An old iron key hangs on a nail, red with rust. You take it.',
    ])
    await untilWalking(page)
    page.check('then the walk comes back, on the key’s square', await isWalking(page), true)
    page.check(
        'the view down the corridor past the key is composed of the stone wall set, a barrel standing in it, said in words',
        [
            await drawnView(page),
            await composedPieces(page),
            (await announced(page)).endsWith('The way goes on as far as you can see. A wall on the left, a wall on the right. 2 squares ahead: barrel.'),
            await standingNames(page),
        ],
        [false, true, true, []],
    )
    await page.screenshot('walk-barrel')
    await walk(page, 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp')
    page.check('a step into the wall bumps', await caption(page), 'You bump into the wall.')
}

/** The dungeon map from the Map key at the walk's start: the squares seen from the first square only, the arrow, the words. */
async function dungeonMap(page) {
    page.check('the corner map shows the party where it starts', await arrowOf(page, '.corner-map'), '2,2 east')
    await page.press('m')
    await page.waitFor('.viewport .dungeon-map')
    await pause(300)
    const squares = await page.evaluate(`[...document.querySelectorAll('.dungeon-map g[data-square]')].map(tile => tile.dataset.square).sort().join(' ')`)

    page.check(
        'the Map key opens the dungeon map, headed by the dungeon’s name, Dungeon map to screen readers: the party’s arrow, the squares seen, the same in words',
        [
            await page.evaluate(`document.querySelector('#dungeon-map-place').textContent.trim()`),
            await page.evaluate(`document.querySelector('.viewport .dungeon-map').getAttribute('aria-label')`),
            await arrowOf(page, '.dungeon-map'),
            squares,
            await page.evaluate(`document.querySelector('.dungeon-map g[data-square="5,2"]').getAttribute('class')`),
            await page.evaluate(`document.querySelector('#dungeon-map-summary').textContent.trim()`),
        ],
        [
            'The cider cellar',
            'Dungeon map',
            '2,2 east',
            '2,1 2,2 2,3 3,1 3,2 3,3 4,1 4,2 4,3 5,1 5,2 5,3',
            'doorClosed',
            'You are facing east. Ways on: east and south.',
        ],
    )
    await page.screenshot('dungeon-map')
    await page.press('ArrowUp')
    await pause(300)
    page.check('the arrows do not move the party under the map', await arrowOf(page, '.dungeon-map'), '2,2 east')
    await page.press('m')
    await pause(300)
    page.check('the Map key closes it, back to the walk', [await page.evaluate(`!!document.querySelector('.viewport .dungeon-map')`), await isWalking(page)], [
        false,
        true,
    ])
    await page.clickAt('.viewport .corner-map')
    await pause(300)
    page.check(
        'a click on the corner map opens the dungeon map, the party where it was',
        [await page.evaluate(`!!document.querySelector('.viewport .dungeon-map')`), await arrowOf(page, '.dungeon-map')],
        [true, '2,2 east'],
    )
    await page.press('m')
    await pause(300)

    for (let press = 0; press < 30 && !await page.evaluate(`document.activeElement.classList.contains('corner-map')`); press++) {
        await page.press('Tab')
    }
    await page.press('Enter', { text: '\r' })
    await pause(300)
    const isOpened = await page.evaluate(`!!document.querySelector('.viewport .dungeon-map')`)

    await page.press('Escape')
    await pause(300)
    page.check(
        'the keyboard opens it from the corner map too, which has the focus back once it closes',
        [isOpened, await page.evaluate(`document.activeElement.classList.contains('corner-map')`)],
        [true, true],
    )
    await page.evaluate(`document.activeElement.blur()`)
    page.check(
        'during the walk the menu offers the map, and no routes beside it',
        [await quickButton(page, 'Map'), await quickButton(page, 'Routes')],
        ['on', 'missing'],
    )
}

/** Datajack: reloading the page mid-walk and continuing, the party on the same square, facing the same way. */
async function reloadMidWalk(page) {
    await page.reload()
    await page.waitFor('.play-profile, .library')

    if (await page.evaluate(`!!document.querySelector('.play-profile')`)) {
        await playProfile(page, 'Pascal')
    }
    await openGame(page, 'Cellar')
    await page.clickButton('Continue', '.button')
    await page.waitFor('.viewport .walk')
    await pause(600)
    page.check('reloaded mid-walk, continuing finds the party on the same square, facing the same way', [
        await arrowOf(page, '.corner-map'),
        await announced(page),
    ], ['6,6 south', `Place: ${CELLAR_NAME}. Facing south. A wall just ahead. A wall on the left, a way on the right.`])
}

/** Datajack: leaving and continuing, the party where it stood, then out by the iron door. */
async function continueAndLeave(page) {
    await leaveGame(page)
    await pause(800)
    await openGame(page, 'Cellar')
    await page.clickButton('Continue', '.button')
    await page.waitFor('.viewport .walk')
    await pause(600)
    page.check(
        'continuing finds the party on the same square, facing the same way',
        await announced(page),
        `Place: ${CELLAR_NAME}. Facing south. A wall just ahead. A wall on the left, a way on the right.`,
    )
    await walk(page, 'ArrowRight', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp')
    page.check('the key’s mark, played once, plays no more', await isWalking(page), true)
    await walk(page, 'ArrowUp', 'ArrowLeft')
    page.check(
        'the door opened stays open',
        await announced(page),
        'You turn left. Facing west. The way goes on as far as you can see. A way on the left, a wall on the right.',
    )
    await walk(page, 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowRight')
    page.check('before the iron door, the author’s view of it', await drawnView(page), true)
    await page.screenshot('walk-iron-door')
    await walk(page, 'ArrowUp')
    page.check('the key opens the iron door', await caption(page), 'The door opens.')
    await walk(page, 'ArrowUp')
    page.check(
        'the way out, shown on the map, shows its letter on the corner map once seen',
        await page.evaluate(`document.querySelector('.corner-map g[data-square="4,4"] .letter')?.textContent.trim() ?? null`),
        'X',
    )
    await walk(page, 'ArrowUp')
    await pause(400)
    page.check(
        'the way out leaves the cellar, the story going on after the walk',
        await shownStep(page),
        'The iron door swings open on the stairs. You climb out into the orchard, lantern still burning.',
    )

    for (let press = 0; press < 4 && !await isEnded(page); press++) {
        await page.press(' ')
        await pause(600)
    }
    page.check('to its ending', await isEnded(page), true)
}

/** Cyberdeck's preview: going back from the walk returns the party to where the walk began; the State panel moves the party, into the room too. */
async function previewGoesBack(page, cyberdeck) {
    await openCellarProject(page, cyberdeck)
    await previewUntilWalking(page)
    await walk(page, 'ArrowUp', 'ArrowRight')
    await page.press('Backspace')
    await pause(600)
    page.check(
        'the preview goes back to where the walk began, facing as it began',
        [await isWalking(page), (await announced(page)).endsWith('Facing east. A door 3 squares ahead. A wall on the left, a way on the right.')],
        [true, true],
    )
    await page.evaluate(`[...document.querySelectorAll('.viewport .quick-button')].find(button => button.textContent.trim().startsWith('State')).click()`)
    await page.waitFor('.state-panel .party-square')
    const shownSquare = await page.evaluate(`document.querySelector('.state-panel .party-square').value`)

    await placeParty(page, '6,6', 'south')
    page.check(
        'the State panel shows the party’s square, and moves it to the square and facing the author sets',
        [shownSquare, await arrowOf(page, '.corner-map'), await page.evaluate(`document.querySelector('.state-panel .party-square').value`)],
        ['2,2', '6,6 south', '6,6'],
    )
    await page.screenshot('preview-state-walk')
    await placeParty(page, '3,8', 'south')
    page.check('the room’s entrance names the place from there on', (await placePanel(page))?.[0], 'The apple store')
    await placeParty(page, '3,9', 'north')
    page.check(
        'the room seen from its centre, its side walls one lane further out included, is composed of the wall set’s pieces alone',
        [
            await arrowOf(page, '.corner-map'),
            (await viewLayers(page)).some(layer => layer.startsWith('piece ')),
            (await viewLayers(page)).filter(layer => layer.startsWith('sketch ')).length,
        ],
        ['3,9 north', true, 0],
    )
    page.check('still in the room, its name stays, the needle pointing north', await placePanel(page), ['The apple store', 'N', 'rotate(0deg)'])
    await page.evaluate(`document.querySelector('.state-panel .close').click()`)
    await pause(300)
    await page.screenshot('walk-room-centre')
    await keysOnThePad(page)
}

/** The keys shown on the buttons: the pad's arrows, drawn within their badges. */
async function keysOnThePad(page) {
    const click = (selector, words) => page.evaluate(`[...document.querySelectorAll(${JSON.stringify(selector)})]
      .find(element => element.textContent.includes(${JSON.stringify(words)})).click()`)

    await click('.viewport .quick-button', 'Settings')
    await page.waitFor('.overlay .category-button')
    await click('.overlay .category-button', 'Accessibility')
    await pause(100)
    await click('.overlay .check', 'Show the keys')
    await page.press('Escape')
    await pause(300)
    page.check(
        'the arrows shown as the pad’s keys stand in the middle of their badges, clear of the edges',
        await page.evaluate(`[...document.querySelectorAll('.viewport .walk-button .stage-key')].filter(badge => badge.querySelector('svg')).map(badge => {
          const around = badge.getBoundingClientRect()
          const arrow = badge.querySelector('path').getBoundingClientRect()
          const isClear = arrow.left > around.left && arrow.right < around.right && arrow.top > around.top && arrow.bottom < around.bottom
          const offset = (arrow.top + arrow.bottom - around.top - around.bottom) / 2
          return [badge.dataset.key, isClear, Math.abs(offset) < around.height / 8]
        }).sort()`),
        [['←', true, true], ['↑', true, true], ['→', true, true], ['↓', true, true]],
    )
    await page.screenshot('walk-pad-keys')
    await page.press('h')
    await pause(300)
    page.check('hiding the text does nothing beside the framed view: its menu and its pad stay', await page.evaluate(`[
      getComputedStyle(document.querySelector('.viewport .quick-button')).visibility,
      document.querySelectorAll('.viewport .walk-button').length > 0,
    ]`), ['visible', true])
}

export default async function check(page, { serve, output }) {
    await playCellar(page, { serve, output })
    await walkToTheKey(page)
    await reloadMidWalk(page)
    await continueAndLeave(page)
    await previewGoesBack(page, await serve('cyberdeck'))
}
