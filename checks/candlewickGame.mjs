// The Candlewick Undercroft played in Datajack, as its check plays it: what the page shows (the party's and the foes'
// cards, the options, the map), and playing on, page after page and fight after fight, along a walk's route.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isEnded, openGame, pause, pickOption, shownStep } from './harness.mjs'
import { isWalking, viewLayers, withPinnedRandom } from './walking.mjs'

/** The sample's name in the library. */
export const CANDLEWICK = 'The Candlewick Undercroft'

/** The first floor: down the west corridor, through the room and its moth, to the riddle door and the stairs. */
export const UNDERCROFT_ROUTE = ['ArrowUp', 'ArrowUp', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp',
    'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp']
/** From the stairs down the west corridor, past the old carving, to the lamplighter's cocoon at its dead end. */
export const COCOON_ROUTE = ['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp']
/** From the cocoon back up the west corridor and through the room's door, to its moth. */
export const BACK_TO_ROOM = ['ArrowLeft', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp',
    'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp']

export const isOnStreet = page => page.evaluate(`!!document.querySelector('.viewport .street')`)
export const isAsked = page => page.evaluate(`!!document.querySelector('.viewport #asked-code')`)
export const options = page => page.evaluate(`[...document.querySelectorAll('.viewport .option')].map(option => option.textContent.trim())`)
/** The party's cards, the left column's then the right's: name, HP numbers, whether a frame is laid on it. */
export const cards = page => page.evaluate(`[...document.querySelectorAll('.viewport .party:not(.foes) .card')].map(card => [
  card.querySelector('.plate').textContent.trim(),
  card.querySelector('.numbers')?.textContent.trim() ?? null,
  card.querySelector('.frame') !== null,
])`)
export const arrow = page => page.evaluate(`(() => {
  const party = document.querySelector('.viewport .corner-map .party')
  return party === null ? null : party.dataset.square + ' ' + party.dataset.facing
})()`)
/** Whether a picture stands in the view, drawn from its file: one without a file shows only its name on a plate. */
export const standsInView = async page => (await viewLayers(page)).some(layer => layer.startsWith('standing '))

/** Turns the party round, the view taking its time to turn and draw. */
export async function turnAround(page) {
    for (const key of ['ArrowLeft', 'ArrowLeft']) {
        await page.press(key)
        await pause(500)
    }
    await pause(400)
}

/** Turns round to look back, checks the stairs up stand in the view and on the map, screenshots them, and turns back. */
export async function lookBackAtStairs(page, label, shot) {
    await turnAround(page)
    page.check(label, [await standsInView(page), await mapLetters(page)], [true, ['U']])
    await page.screenshot(shot)
    await turnAround(page)
}

/** The letters of the marks the corner map shows. */
export const mapLetters = page => page.evaluate(`[...document.querySelectorAll('.viewport .corner-map text.letter')].map(letter => letter.textContent.trim())`)
export const composed = async page => {
    const layers = await viewLayers(page)

    return layers.some(layer => layer.startsWith('piece ')) && !layers.some(layer => layer.startsWith('sketch '))
}
/** The cards a choice on cards offers, by name, the one highlighted marked. */
export const targets = page => page.evaluate(`[...document.querySelectorAll('.viewport .party .card .target')]
  .map(target => target.getAttribute('aria-label') + (target.closest('.card').classList.contains('targeted') ? ' ◻' : ''))`)
/** Whether every card of the foes' row stands inside the framed view's window. */
export const foesInsideView = page => page.evaluate(`(() => {
  const view = document.querySelector('.viewport .walk-frame').getBoundingClientRect()
  const foes = [...document.querySelectorAll('.viewport .party.foes .card')].map(card => card.getBoundingClientRect())
  return foes.length > 0 && foes.every(card => card.left >= view.left && card.right <= view.right && card.top >= view.top && card.bottom <= view.bottom)
})()`)
/**
 * The foes' cards standing as sprites in the framed view, by their cards' keys in the row's order, left out those fading
 * out; and whether every one stands inside the view, on its floor, beside the next without overlapping it.
 */
export const foeSprites = page => page.evaluate(`(() => {
  const view = document.querySelector('.viewport .walk-frame').getBoundingClientRect()
  const sprites = [...document.querySelectorAll('.viewport .foe-sprite:not(.foe-sprite-leave-active)')]
  const boxes = sprites.map(sprite => sprite.querySelector('.sprite, .silhouette').getBoundingClientRect())
  const inside = boxes.every(box => box.width > 0 && box.left >= view.left && box.right <= view.right && box.top >= view.top
    && box.bottom <= view.bottom && box.bottom >= view.bottom - view.height * 0.1)
  const apart = boxes.every((box, index) => index === 0 || box.left >= boxes[index - 1].right)
  return { keys: sprites.map(sprite => sprite.dataset.foeKey), standing: boxes.length > 0 && inside && apart }
})()`)
/** Whether the party's columns stand beside the framed view, clear of it. */
export const partyBesideView = page => page.evaluate(`(() => {
  const view = document.querySelector('.viewport .walk-frame').getBoundingClientRect()
  const left = document.querySelector('.viewport .party.beside.left').getBoundingClientRect()
  const right = document.querySelector('.viewport .party.beside.right').getBoundingClientRect()
  return left.right <= view.left && right.left >= view.right
})()`)
/** Where the first card of each party column starts, left then right, in the page's pixels. */
export const columnTops = page => page.evaluate(`['left', 'right'].map(side => Math.round(
  document.querySelector('.viewport .party.beside.' + side + ' .card').getBoundingClientRect().top))`)
/** Whether the red rectangle around the targeted foe's card, its outline drawn outside the card, stands inside the framed view. */
export const targetMarkInsideView = page => page.evaluate(`(() => {
  const view = document.querySelector('.viewport .walk-frame').getBoundingClientRect()
  const card = document.querySelector('.viewport .party.foes .card.targeted')
  if (card === null) {
    return false
  }
  const style = getComputedStyle(card)
  const reach = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset)
  const mark = card.getBoundingClientRect()
  return style.outlineStyle !== 'none' && reach > 0 && mark.left - reach >= view.left && mark.right + reach <= view.right
    && mark.top - reach >= view.top && mark.bottom + reach <= view.bottom
})()`)
/** The place heading over the walk's message box. */
export const placeName = page => page.evaluate(`document.querySelector('.viewport .walk-place .walk-place-name')?.textContent.trim() ?? null`)
export const sign = page => page.evaluate(`document.querySelector('.viewport .street .walk-scene:first-child .street-sign')?.textContent.trim() ?? null`)
/** Whether the building faced is drawn from its picture: one without a file is sketched by the player. */
export const drawnFromFile = page => page.evaluate(`!!document.querySelector('.viewport .street .walk-scene:first-child img.street-picture')`)

/** The options that leave a shop's or the camp's loop, picked whenever offered while playing on, by their first words. */
export const LEAVING = ['Thank Hesper and go', 'Back to the lane', 'Remercier Hesper et partir', 'Retour à la ruelle']

/** The names on the foes' cards. */
export const foeCards = page => page.evaluate(`[...document.querySelectorAll('.viewport .party.foes .card .plate')].map(plate => plate.textContent.trim())`)

/** Whether a choice's options are shown. */
export const hasOptions = async page => (await options(page)).length > 0
/** Whether a choice on the party's cards is shown. */
export const hasTargets = async page => (await targets(page)).length > 0

/** The text of the button with the focus, and whether it backs out; null when no option has it. */
export const focusedButton = page => page.evaluate(`(() => {
  const focused = document.activeElement
  return focused?.classList.contains('option') ? [focused.textContent.trim(), focused.classList.contains('cancel')] : null
})()`)

/** At the first target picked, the down arrow reaches the button backing out under the foes, and the up arrow comes back to a card. */
async function arrowsToBackOut(page) {
    await page.press('ArrowDown')
    await pause(150)
    const backOut = await focusedButton(page)

    await page.press('ArrowUp')
    await pause(150)
    page.check('picking a target, the down arrow reaches the button backing out, the up arrow a card again', [
        backOut,
        await page.evaluate(`document.activeElement?.classList.contains('target') === true`),
    ], [['Other move', true], true])
}

/** At the round's moves listed for confirmation, the down arrow reaches the button backing out under the list. */
async function arrowsToConfirmBack(page) {
    let reached = await focusedButton(page)

    for (let press = 0; press < 8 && reached?.[1] !== true; press++) {
        await page.press('ArrowDown')
        await pause(150)
        reached = await focusedButton(page)
    }
    page.check('at the round\'s moves listed, the down arrow reaches the button backing out', reached?.[1], true)
}

/** Clicks the option of that text. */
export async function clickOption(page, text) {
    await page.clickButton(text, '.viewport .option')
    await pause(400)
}

/** Clicks the option holding those words, whatever spaces its values bring. */
export async function clickOptionHolding(page, words) {
    await pickOption(page, words)
    await pause(400)
}

/** Turns along the street until the building of that sign is faced, each turn's swing over. */
export async function face(page, wanted) {
    for (let turn = 0; turn < 4 && await sign(page) !== wanted; turn++) {
        await page.press('ArrowRight')
        await pause(400)
    }
}

/** The gauges in the top left corner: label, and numbers when shown. */
export const topLeftGauges = page => page.evaluate(`[...document.querySelectorAll('.viewport .gauges .top-left .gauge')].map(gauge => [
  gauge.querySelector('.label').textContent.trim(),
  gauge.querySelector('.numbers')?.textContent.trim() ?? null,
])`)

/** Clicks Play, the game started from it taking the seed of `Math.random` pinned to 0.5. */
export function startPinned(page) {
    return withPinnedRandom(page, () => page.evaluate(`document.querySelector('.game .button.primary').click()`))
}

/**
 * Keeps the cards a target is picked on, the Wax Warden's and its soot sprite's photographed the first time; the first
 * time two cards of one kind are offered (`Sprite A`, `Sprite B`), their sprites standing in the view kept and photographed.
 */
export async function noteTargets(page, seen, cardsOffered) {
    if (seen.targetsMet?.has(cardsOffered.join()) === false && cardsOffered.join() === 'Warden ◻,Sprite') {
        await page.screenshot('boss-target')
    }

    if (seen.pairSprites === null && cardsOffered.some(name => / B( ◻)?$/u.test(name))) {
        await pause(600)
        seen.pairSprites = await foeSprites(page)
        await page.screenshot('fight-pair')
    }
    seen.targetsMet?.add(cardsOffered.join())
}

/** The doors opened one press at a time, each by its options pressed in order: the seals in the ledger's order, the comb's tune. */
const PRESSED_DOORS = [['Press the white seal', 'Press the green seal', 'Press the gold seal'], ['Dum', 'Dee', 'Dee', 'Dum', 'Dee']]

/**
 * Keeps a page read, photographed when the game's `pageShots` name it; a foe beaten kept with the foes' cards still
 * shown, a foe catching fire photographed the first time, the cards with flames on them kept.
 */
export async function notePage(page, seen, text) {
    seen.pages.push(text)

    if (seen.beaten !== undefined && / is beaten\.$/u.test(text)) {
        seen.beaten.push([text, await foeCards(page)])
    }

    if (seen.pairSprites != null && seen.pairBeaten === null && / A is beaten\.$/u.test(text)) {
        await pause(800)
        seen.pairBeaten = [text, await foeCards(page), (await foeSprites(page)).keys]
    }

    if (seen.burning === null && / catches fire: /u.test(text)) {
        await pause(600)
        seen.burning = await page.evaluate(`[...document.querySelectorAll('.viewport .party.foes .card')]
  .filter(card => card.querySelector('.overlay') !== null).map(card => card.querySelector('.plate').textContent.trim())`)
        await page.screenshot('foe-burning')
    }
    const [, shot, wait = 600] = seen.pageShots?.find(([start]) => text?.startsWith(start)) ?? []

    if (shot !== undefined) {
        await pause(wait)
        await page.screenshot(shot)
    }
}

/** The option starting the round, first in the list of the round's moves, in English and in French. */
const STARTING_ROUND = ['Start the round', 'Lancer le tour']

/**
 * Clicks the first move offered, or one starting with words the game's `preferred` lists, but for Bryn's first pick:
 * she shields the others, a move without a target, so that the buttons are seen held until the next member's pick. The
 * list of the round's moves is always started.
 */
export async function pickMove(page, seen, offered) {
    const shields = seen.held === null && seen.picks.length === 3 && offered.includes('Bryn shields the others')
    const isRoundListed = STARTING_ROUND.includes(offered[0])
    const preferred = isRoundListed ? undefined : offered.find(option => seen.preferred?.some(words => option.startsWith(words)))
    const wanted = shields ? 'Bryn shields the others' : preferred ?? null

    await page.evaluate(`[...document.querySelectorAll('.viewport .option:not([aria-disabled=true])')]
  .find(option => ${JSON.stringify(wanted)} === null || option.textContent.trim() === ${JSON.stringify(wanted)}).click()`)
    await pause(100)
}

/**
 * Plays every stop until `isReached` holds or the game ends, as the core test does: pages read on, a fight's first
 * option picked (each member strikes, but for Bryn's first pick), the riddle answered `candle`, the pressed doors opened.
 */
export async function playOn(page, seen, isReached = isWalking) {
    for (let step = 0; step < 400; step++) {
        if (await isReached(page) || await isEnded(page)) {
            await pause(300)
            return
        }

        if (await isAsked(page)) {
            await page.evaluate(`document.querySelector('.viewport #asked-code').focus()`)
            await page.typeText('candle')
            await pause(150)
            await page.press('Enter')
            await pause(600)
            continue
        }
        const offered = await options(page)
        const cardsOffered = await targets(page)

        if (cardsOffered.length > 0) {
            await pause(200)
            await noteTargets(page, seen, cardsOffered)

            if (seen.picks.length === 0) {
                await arrowsToBackOut(page)
            }

            if (seen.picks.length < 3) {
                seen.picks.push({ options: offered, targets: cardsOffered, framed: (await cards(page)).filter(card => card[2]).map(card => card[0]) })

                if (seen.picks.length === 2) {
                    seen.loneSprite = await foeSprites(page)
                    seen.foesInside = await foesInsideView(page)
                    seen.markInside = await targetMarkInsideView(page)
                    seen.foeCards = await foeCards(page)
                    await page.screenshot(`fight-target${seen.shotSuffix ?? ''}`)
                }
            }
            await page.press('Enter', { text: '\r' })
            await pause(250)
            continue
        }

        if (offered.length > 0) {
            await answerOptions(page, seen, offered)
            continue
        }
        const text = await shownStep(page)

        if (seen.pages.at(-1) !== text) {
            await notePage(page, seen, text)
        }

        if (seen.struck === null && /: \d+ damage\.$/.test(text) && / into | strikes | batters /.test(text)) {
            await pause(100)
            seen.struck = await page.evaluate(`[...document.querySelectorAll('.viewport .party .card')]
  .some(card => card.getAnimations({ subtree: true }).length > 0)`)
        }
        await page.press(' ')
        await pause(200)
    }
    throw new Error(`Play went on 400 stops without reaching where it was headed, last read: ${seen.pages.slice(-3).join(' / ')}`)
}

/**
 * Answers the options shown: a pressed door's next press made, a shop's or the camp's left, the cocoon's first noted, a
 * fight's move picked as `pickMove` does, the first picks and the held buttons recorded.
 */
/**
 * In a short wide window and a small one, whether the round's moves listed below the view fit their place without
 * scrolling and the button backing out stands whole inside the menu, unmasked: photographed in each.
 */
async function confirmShownInSmallWindows(page, suffix) {
    const shown = []

    for (const [width, height] of [[1280, 633], [640, 400]]) {
        await page.setViewport(width, height)
        await pause(400)
        shown.push(await page.evaluate(`(() => {
    const menu = document.querySelector('.viewport .choice-menu')
    const options = menu.querySelector('.options')
    const box = menu.getBoundingClientRect()
    const cancel = menu.querySelector('.option.cancel').getBoundingClientRect()
    return {
      fits: options.scrollHeight <= options.clientHeight + 1,
      cancelInside: cancel.top >= box.top - 1 && cancel.bottom <= box.bottom + 1 && !options.contains(menu.querySelector('.option.cancel')),
    }
  })()`))
        await page.screenshot(`fight-confirm-${String(width)}${suffix}`)
    }
    await page.resetViewport()
    await pause(400)
    return shown
}

export async function answerOptions(page, seen, offered) {
    const door = PRESSED_DOORS.find(presses => presses.every(press => offered.includes(press)))

    if (door !== undefined) {
        seen.presses ??= new Map()
        const pressed = seen.presses.get(door) ?? 0

        // Options just shown take no click until their menu is armed: a press counts once an option takes it.
        if (await page.clickButton(door[pressed], '.viewport .choice-menu.armed .option:not([aria-disabled=true])')) {
            seen.presses.set(door, pressed + 1)
        }
        await pause(400)
        return
    }
    const leaving = offered.find(option => LEAVING.some(words => option.startsWith(words)))

    if (leaving !== undefined) {
        await clickOption(page, leaving)
        return
    }

    if (await page.evaluate(`!!document.querySelector('.viewport .option:not([aria-disabled=true])')`)) {
        if (seen.cocoon === null && offered.includes('Cut him free')) {
            await pause(600)
            seen.cocoon = offered
            await page.screenshot('cocoon')
        }

        if (seen.corinOptions === null && offered.some(option => option.startsWith('Corin '))) {
            await pause(300)
            seen.corinOptions = offered
            await page.screenshot('fight-four')
        }

        // The round's moves listed for confirmation, `Start the round` first: the first list kept and photographed.
        if (seen.confirm === null && STARTING_ROUND.includes(offered[0])) {
            await pause(300)
            seen.confirm = offered
            await page.screenshot(`fight-confirm${seen.shotSuffix ?? ''}`)
            seen.confirmShown = await confirmShownInSmallWindows(page, seen.shotSuffix ?? '')
            await arrowsToConfirmBack(page)
        }

        if (seen.picks.length < 3) {
            await pause(seen.picks.length === 0 ? 800 : 200)
            seen.picks.push({ options: offered, framed: (await cards(page)).filter(card => card[2]).map(card => card[0]) })

            if (seen.picks.length === 1) {
                seen.fightColumnTops = await columnTops(page)
                await page.screenshot('fight')
            }
        }
        await pickMove(page, seen, offered)

        if (seen.held === null && seen.picks.length === 3) {
            seen.held = await page.evaluate(`document.querySelector('.viewport .choice-menu')?.classList.contains('held') === true
  && [...document.querySelectorAll('.viewport .option')].every(option => option.getAttribute('aria-disabled') === 'true')`)
        }
    }
    await pause(250)
}

/** Presses the arrows of a route one after another, each move's slide over, playing what each step meets. */
export async function walk(page, route, seen, shots = {}) {
    for (const [index, key] of route.entries()) {
        await page.press(key)
        await pause(300)
        await playOn(page, seen)
        await lookAtLevel(page, seen)

        if (shots[index] !== undefined) {
            await pause(500)
            await page.screenshot(shots[index])
        }
    }
}

/**
 * Opens the sample in the library and starts it, `start` pressing its button, then plays on to the lane's street. What was
 * seen on the way, as `playOn` keeps it.
 */
export async function startAtStreet(page, start = startPinned) {
    const seen = { pages: [], picks: [], confirm: null, held: null, struck: null, foesInside: null, foeCards: null }

    await openGame(page, CANDLEWICK)
    await start(page)
    await page.waitFor('.viewport .text')
    await pause(600)
    await playOn(page, seen, isOnStreet)
    return seen
}

/** From the lane, the chandlery faced, down through the undercroft door, Hesper's candle taken first when it is needed. */
export async function enterUndercroft(page, seen, { isCandleNeeded = true } = {}) {
    if (isCandleNeeded) {
        await page.press('ArrowUp')
        await pause(800)
        await playOn(page, seen, isOnStreet)
    }
    await face(page, 'The undercroft door')
    await page.press('ArrowUp')
    await pause(800)
    await playOn(page, seen)
}

/** Makes camp where the party stands, looks around, and goes on. The last page said. */
export async function lookAround(page, seen) {
    await page.press('e')
    await pause(400)
    await playOn(page, seen, hasOptions)
    await clickOption(page, 'Look around')
    await playOn(page, seen, hasOptions)
    const said = seen.pages.at(-1)

    await clickOption(page, 'Go on')
    await playOn(page, seen)
    return said
}

/** The labels of the party's own gauges in the party check, each with whether it shows whole, uncropped. */
export const partyGaugeLabels = page => page.evaluate(`[...document.querySelectorAll('.viewport [role=dialog] .party-gauges .label')]
  .map(label => [label.textContent.trim(), label.scrollWidth <= label.clientWidth])`)

/**
 * Once the party has levelled up, the Party key once: the party check shows the party's experience under the level
 * reached, whole in a small window too, and no card nor corner shows it.
 */
export async function lookAtLevel(page, seen) {
    if (seen.levelCard !== null || !seen.pages.some(text => text?.startsWith('Level 2!')) || !await isWalking(page)) {
        return
    }
    const isOnNoCard = () => page.evaluate(`![...document.querySelectorAll('.viewport .party .card, .viewport .gauges .corner')]
  .some(element => element.textContent.includes('Level'))`)

    await page.press('p')
    await pause(500)
    const labels = await partyGaugeLabels(page)

    await page.screenshot('party-check-level')
    await page.setViewport(640, 400)
    await pause(400)
    const smallLabels = await partyGaugeLabels(page)

    await page.screenshot('party-check-level-640')
    await page.resetViewport()
    await pause(300)
    await page.press('Escape')
    await pause(400)
    seen.levelCard = JSON.stringify([labels, smallLabels]) === JSON.stringify([[['Level 2', true]], [['Level 2', true]]]) && await isOnNoCard()
}

/** Writes the pages read to the check's output, one a line, to compare one run's draws with another's. */
export function keepPages(output, fileName, pages) {
    writeFileSync(join(output, fileName), `${pages.join('\n')}\n`)
}
