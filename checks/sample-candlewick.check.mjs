// The Candlewick Undercroft sample played in Datajack, along one route the seed `Math.random` pinned to 0.5 makes the
// same each run (the sample's core test plays the same route from it). Candlewick Lane is a street of three buildings:
// the chandlery gives the quest and a candle, the inn, gone into with Enter, rests the party, the undercroft door leads
// down. The first floor is walked from the stairs, its views composed of the brick wall set, the party shown as cards with their health in the columns beside
// the view, both columns' cards starting level and staying there in fights; the Party key shows them full screen. Its
// 3 × 3 room holds a wax moth, a fight played inside the view: the moth's card over the view, each member of the party
// picking a move from buttons that stay under it, then its target on the foes' cards, a red rectangle around the
// moth's picture inside the view, a gold frame around the one picking, the quickest acting first, the struck card
// shaking. The carved door asks its riddle, answered `candle`, and opens; the stairs lead to the second floor, where
// the Moth Mother waits in her chamber; beaten, she ends the game, won by three. Played again in French by another profile, the foes'
// cards, the cards a target is picked on and the fight's lines name the moth in French. Before that, a new game takes
// the west corridor to its dead end, where Corin the lamplighter hangs in a silk cocoon: freed from the moth guarding
// it, he joins as a fourth card, filling the right column, and in the room's fight he strikes or throws lamp oil.
import { addSample, createProfile, isEnded, newProfile, openGame, pause, shownStep, switchProfile } from './harness.mjs'
import { isWalking, withPinnedRandom } from './walking.mjs'

export const app = 'datajack'

const NAME = 'The Candlewick Undercroft'

/** The first floor: down the west corridor, through the room and its moth, to the riddle door and the stairs. */
const UNDERCROFT_ROUTE = ['ArrowUp', 'ArrowUp', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp',
    'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp']
/** From the stairs down the west corridor, past the old carving, to the lamplighter's cocoon at its dead end. */
const COCOON_ROUTE = ['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp']
/** From the cocoon back up the west corridor and through the room's door, to its moth. */
const BACK_TO_ROOM = ['ArrowLeft', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp',
    'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp']
/** The second floor: along the top corridor, down the east side, into the Moth Mother's chamber. */
const DEEP_ROUTE = ['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight',
    'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp']

const isOnStreet = page => page.evaluate(`!!document.querySelector('.viewport .street')`)
const isAsked = page => page.evaluate(`!!document.querySelector('.viewport #asked-code')`)
const options = page => page.evaluate(`[...document.querySelectorAll('.viewport .option')].map(option => option.textContent.trim())`)
/** The party's cards, the left column's then the right's: name, HP numbers, whether a frame is laid on it. */
const cards = page => page.evaluate(`[...document.querySelectorAll('.viewport .party:not(.foes) .card:not(.card-back)')].map(card => [
  card.querySelector('.plate').textContent.trim(),
  card.querySelector('.numbers')?.textContent.trim() ?? null,
  card.querySelector('.frame') !== null,
])`)
const arrow = page => page.evaluate(`(() => {
  const party = document.querySelector('.viewport .corner-map .party')
  return party === null ? null : party.dataset.square + ' ' + party.dataset.facing
})()`)
const composed = page => page.evaluate(`document.querySelectorAll('.viewport .walk-scene:first-child img.walk-piece').length > 0
  && document.querySelectorAll('.viewport .walk-scene:first-child .walk-sketch').length === 0`)
/** The cards a choice on cards offers, by name, the one highlighted marked. */
const targets = page => page.evaluate(`[...document.querySelectorAll('.viewport .party .card .target')]
  .map(target => target.getAttribute('aria-label') + (target.closest('.card').classList.contains('targeted') ? ' ◻' : ''))`)
/** Whether every card of the foes' row stands inside the framed view's window. */
const foesInsideView = page => page.evaluate(`(() => {
  const view = document.querySelector('.viewport .walk-frame').getBoundingClientRect()
  const foes = [...document.querySelectorAll('.viewport .party.foes .card')].map(card => card.getBoundingClientRect())
  return foes.length > 0 && foes.every(card => card.left >= view.left && card.right <= view.right && card.top >= view.top && card.bottom <= view.bottom)
})()`)
/** Whether the party's columns stand beside the framed view, clear of it. */
const partyBesideView = page => page.evaluate(`(() => {
  const view = document.querySelector('.viewport .walk-frame').getBoundingClientRect()
  const left = document.querySelector('.viewport .party.beside.left').getBoundingClientRect()
  const right = document.querySelector('.viewport .party.beside.right').getBoundingClientRect()
  return left.right <= view.left && right.left >= view.right
})()`)
/** Where the first card of each party column starts, left then right, in the page's pixels. */
const columnTops = page => page.evaluate(`['left', 'right'].map(side => Math.round(
  document.querySelector('.viewport .party.beside.' + side + ' .card').getBoundingClientRect().top))`)
/**
 * Whether the rectangle around the targeted foe stands inside the framed view, is no taller than three quarters of it,
 * and surrounds the frame laid on the foe's picture whole.
 */
const targetMarkInsideView = page => page.evaluate(`(() => {
  const view = document.querySelector('.viewport .walk-frame').getBoundingClientRect()
  const markElement = document.querySelector('.viewport .target-mark')
  const mark = markElement?.getBoundingClientRect()
  const frame = markElement?.parentElement.querySelector(':scope > .frame')?.getBoundingClientRect()
  return mark !== undefined && mark.left >= view.left && mark.right <= view.right && mark.top >= view.top && mark.bottom <= view.bottom
    && mark.height < view.height * 0.75
    && frame !== undefined && mark.left < frame.left && mark.right > frame.right && mark.top < frame.top && mark.bottom > frame.bottom
})()`)
/** The place heading over the walk's message box. */
const placeName = page => page.evaluate(`document.querySelector('.viewport .walk-place .walk-place-name')?.textContent.trim() ?? null`)
const sign = page => page.evaluate(`document.querySelector('.viewport .street .walk-scene:first-child .street-sign')?.textContent.trim() ?? null`)

/** The pages photographed as they are read, by their first words: the stairs' own picture, the riddle's quotation marks, the party's cards in a haze. */
const PAGE_SHOTS = [['The stairs wind down', 'stairs'], ['“I am tall', 'riddle'], ['The Moth Mother beats her great wings', 'poisoned']]

/** The names on the foes' cards. */
const foeCards = page => page.evaluate(`[...document.querySelectorAll('.viewport .party.foes .card .plate')].map(plate => plate.textContent.trim())`)

/** Turns along the street until the building of that sign is faced, each turn's swing over. */
async function face(page, wanted) {
    for (let turn = 0; turn < 4 && await sign(page) !== wanted; turn++) {
        await page.press('ArrowRight')
        await pause(400)
    }
}

/** Clicks Play, the game started from it taking the seed of `Math.random` pinned to 0.5. */
function startPinned(page) {
    return withPinnedRandom(page, () => page.evaluate(`document.querySelector('.game .button.primary').click()`))
}

/** Starts a new game from the end screen, New game asked twice as it asks first, with the same pinned seed. */
function newGamePinned(page) {
    return withPinnedRandom(page, async () => {
        await page.clickButton('New game', '.end-button')
        await pause(300)
        await page.clickButton('New game', '.end-button')
    })
}

/** Keeps the cards a target is picked on, the Moth Mother's photographed the first time. */
async function noteTargets(page, seen, cardsOffered) {
    if (seen.targetsMet?.has(cardsOffered.join()) === false && cardsOffered.join() === 'Moth Mother ◻') {
        await page.screenshot('boss-target')
    }
    seen.targetsMet?.add(cardsOffered.join())
}

/** Keeps a page read, photographed when the game's `pageShots` name it. */
async function notePage(page, seen, text) {
    seen.pages.push(text)
    const shot = seen.pageShots?.find(([start]) => text?.startsWith(start))?.[1]

    if (shot !== undefined) {
        await pause(600)
        await page.screenshot(shot)
    }
}

/**
 * Clicks the first move offered, but for Bryn's first pick: she shields the others, a move without a target, so that
 * the buttons are seen held until the next member's pick.
 */
async function pickMove(page, seen, offered) {
    const shields = seen.held === null && seen.picks.length === 3 && offered.includes('Bryn shields the others')

    await page.evaluate(`[...document.querySelectorAll('.viewport .option:not([aria-disabled=true])')]
  .find(option => ${shields} ? option.textContent.trim() === 'Bryn shields the others' : true).click()`)
    await pause(100)
}

/**
 * Plays every stop until `isReached` holds or the game ends, as the core test does: pages read on, a fight's first
 * option picked (each member strikes, but for Bryn's first pick), the riddle answered `candle`.
 */
async function playOn(page, seen, isReached = isWalking) {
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

            if (seen.picks.length < 3) {
                seen.picks.push({ options: offered, targets: cardsOffered, framed: (await cards(page)).filter(card => card[2]).map(card => card[0]) })

                if (seen.picks.length === 2) {
                    seen.foesInside = await foesInsideView(page)
                    seen.markInside = await targetMarkInsideView(page)
                    seen.foeCards = await foeCards(page)
                    await page.screenshot(`fight-target${seen.shotSuffix ?? ''}`)
                }
            }
            await page.press('Enter')
            await pause(250)
            continue
        }

        if (offered.length > 0) {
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
}

/** Presses the arrows of a route one after another, each move's slide over, playing what each step meets. */
async function walk(page, route, seen, shots = {}) {
    for (const [index, key] of route.entries()) {
        await page.press(key)
        await pause(300)
        await playOn(page, seen)

        if (shots[index] !== undefined) {
            await pause(500)
            await page.screenshot(shots[index])
        }
    }
}

export default async function check(page, { url }) {
    await createProfile(page, url, 'Pascal')
    await addSample(page, NAME)
    await openGame(page, NAME)
    await startPinned(page)
    await page.waitFor('.viewport .text')
    await pause(600)
    const seen = {
        pages: [], picks: [], held: null, struck: null, foesInside: null, markInside: null, fightColumnTops: null, foeCards: null, cocoon: null,
        corinOptions: null, targetsMet: new Set(), pageShots: PAGE_SHOTS,
    }

    await playOn(page, seen, isOnStreet)
    page.check('Candlewick Lane opens on the chandlery', await sign(page), 'Hesper\'s chandlery')
    await page.screenshot('street')
    await page.press('ArrowUp')
    await pause(800)
    await playOn(page, seen, isOnStreet)
    page.check('the chandler gives the quest and a candle', seen.pages.includes(
        'Something comes up from there at night and takes my wax. I want to know what. Take this candle, and come back safe.',
    ), true)
    await face(page, 'The Lantern inn')
    await page.press('Enter')
    await pause(600)
    page.check('Enter goes into the inn as the up arrow does, its line read', [await isOnStreet(page), await shownStep(page)], [
        false,
        'The Lantern\'s fire is warm and its stew is hot. You sleep a few hours, and wake ready.',
    ])
    await playOn(page, seen, isOnStreet)
    await face(page, 'Hesper\'s chandlery')
    await page.press('ArrowLeft')
    await pause(400)
    page.check('the lane turns round to the undercroft door', await sign(page), 'The undercroft door')
    await page.press('ArrowUp')
    await pause(400)
    await playOn(page, seen)
    page.check(
        'the first floor is walked from the stairs, its view composed of the brick wall set, the party as cards with their health beside it, the place named',
        [await arrow(page), await composed(page), await cards(page), await partyBesideView(page), await placeName(page)],
        ['2,3 south', true, [['Wren', '18 / 18', false], ['Garran', '28 / 28', false], ['Bryn', '30 / 30', false]], true, 'The undercroft'],
    )
    const walkColumnTops = await columnTops(page)

    await page.screenshot('corridor')
    await page.press('p')
    await pause(500)
    page.check('the Party key shows the party full screen, every card with its health', await page.evaluate(`[
  ...document.querySelectorAll('.viewport [role=dialog][aria-label="Party"] .card'),
].map(card => card.querySelector('.plate').textContent.trim())`), ['Wren', 'Bryn', 'Garran'])
    await page.screenshot('party-check')
    await page.press('Escape')
    await pause(400)
    page.check(
        'Escape closes it, back to the walk',
        [await isWalking(page), await page.evaluate(`!!document.querySelector('.viewport [role=dialog]')`)],
        [true, false],
    )
    await walk(page, UNDERCROFT_ROUTE.slice(0, 6), seen)
    page.check('in the 3 × 3 room, its walls composed too', [await arrow(page), await composed(page)], ['4,5 east', true])
    await page.screenshot('room')
    await walk(page, UNDERCROFT_ROUTE.slice(6), seen)
    page.check(
        'the moth in the room is a fight: each member picks a move, then its target on the foes\' cards, a gold frame around the one picking',
        seen.picks.map(pick => ({ options: pick.options, targets: pick.targets ?? [], framed: pick.framed })),
        [
            { options: ['Wren strikes', 'Wren flares the candle'], targets: [], framed: ['Wren'] },
            { options: ['Other move'], targets: ['Moth ◻'], framed: ['Wren'] },
            { options: ['Bryn strikes', 'Bryn shields the others'], targets: [], framed: ['Bryn'] },
        ],
    )
    page.check('the fight plays inside the view: the moth\'s card stands in the frame', seen.foesInside, true)
    page.check('the red rectangle around the targeted moth surrounds its framed picture, inside the view', seen.markInside, true)
    page.check(
        'both party columns start their cards at the same height, walking and fighting alike',
        [walkColumnTops[0] === walkColumnTops[1], seen.fightColumnTops],
        [true, walkColumnTops],
    )
    page.check('the buttons stay between one member’s pick and the next', seen.held, true)
    page.check('the quickest acts first: the moth, then Wren, Bryn and Garran, the struck card shaking', [seen.pages.slice(
        seen.pages.indexOf('Shield up, Bryn. Elbow in. Good.') + 1,
        seen.pages.indexOf('Shield up, Bryn. Elbow in. Good.') + 5,
    ), seen.struck], [[
        'The moth batters Bryn with its wings: 4 damage.',
        'Wren darts in with his knife: 5 damage.',
        'Bryn plants her shield in front of the others. Blows aimed at them will meet it instead, and only half as hard.',
        'Garran brings his war-axe down on the wax moth: 6 damage.',
    ], true])
    page.check('the carved door asks its riddle, and `candle` opens it', seen.pages.includes(
        '“Pass, then,” says the door, “and keep your light close.” Its lock turns with a heavy clunk.',
    ), true)
    page.check('the stairs lead down to the second floor', await arrow(page), '2,2 east')
    await walk(page, DEEP_ROUTE, seen, { 5: 'deep-corridor' })

    for (let press = 0; press < 10 && !await isEnded(page); press++) {
        await page.press(' ')
        await pause(500)
    }
    page.check('the Moth Mother\'s card, a target picked on, is named in full', seen.targetsMet.has('Moth Mother ◻'), true)
    page.check('the Moth Mother beaten, the party climbs out to the ending', [
        seen.pages.includes('The Moth Mother folds her wings and sinks into the silk. Around her, the stolen wax gleams in the candlelight.'),
        await isEnded(page),
    ], [true, true])
    await page.screenshot('ending')
    await freeCorin(page)
    await playInFrench(page, url)
}

/**
 * The sample played again in French as far as the moth's fight, by a new profile: the foes named in French on their
 * cards, as targets and in the fight's lines.
 */
async function playInFrench(page, url) {
    await page.navigate(url)
    await page.waitFor('.profile-button')
    await switchProfile(page)
    await page.waitFor('.new-profile .text-input')
    await newProfile(page, 'Camille')
    await page.waitFor('.shelf .sample')
    await page.evaluate(`(() => {
    const select = document.querySelector('.language-select')
    select.value = 'fr'
    select.dispatchEvent(new Event('change'))
  })()`)
    await pause(300)
    page.check(
        'in French, the shelf reports the sample installed by its French name',
        await addSample(page, 'Les Caves de la ruelle des Mèches'),
        'Le jeu Les Caves de la ruelle des Mèches 1.0 est installé.',
    )
    await openGame(page, 'Les Caves de la ruelle des Mèches')
    await page.evaluate(`document.querySelector('#game-panel').scrollIntoView({ block: 'center' })`)
    await pause(300)
    await page.screenshot('library-card-fr')
    page.check('the sample is offered in French', await page.evaluate(`document.querySelector('.story-language select')?.value`), 'fr')
    page.check(
        'its language menu stands apart from its label',
        await page.evaluate(`(() => {
      const label = document.querySelector('.story-language')
      return label.querySelector('select').getBoundingClientRect().left - label.querySelector('span').getBoundingClientRect().right >= 4
    })()`),
        true,
    )
    await startPinned(page)
    await page.waitFor('.viewport .text')
    await pause(600)
    const seen = { pages: [], picks: [], held: null, struck: null, foesInside: null, foeCards: null, shotSuffix: '-fr' }

    await playOn(page, seen, isOnStreet)
    await page.press('ArrowUp')
    await pause(800)
    await playOn(page, seen, isOnStreet)
    await page.press('ArrowLeft')
    await pause(400)
    await page.press('ArrowUp')
    await pause(400)
    await playOn(page, seen)
    page.check('in French, the place heading names the first floor in French', await placeName(page), 'Les caves')
    await walk(page, UNDERCROFT_ROUTE.slice(0, 7), seen)
    page.check(
        'in French, the moth\'s card, the card its target is picked on and the fight\'s lines name it in French',
        [seen.foeCards, seen.picks[1]?.targets, seen.pages.some(text => text.includes('la teigne de cire'))],
        [['Teigne'], ['Teigne ◻'], true],
    )
}

/**
 * A new game freeing Corin: down the west corridor to his cocoon, the moth guarding it beaten, then back to the room's
 * fight, where he picks his own move.
 */
async function freeCorin(page) {
    await newGamePinned(page)
    await page.waitFor('.viewport .text')
    await pause(600)
    // The first game checked the picks, the held buttons and the struck card: none are recorded again.
    const freeing = { pages: [], picks: [{}, {}, {}], held: true, struck: true, foesInside: true, cocoon: null, corinOptions: null }

    await playOn(page, freeing, isOnStreet)
    await page.press('ArrowUp')
    await pause(800)
    await playOn(page, freeing, isOnStreet)
    await page.press('ArrowLeft')
    await pause(400)
    await page.press('ArrowUp')
    await pause(400)
    await playOn(page, freeing)
    await walk(page, COCOON_ROUTE, freeing)
    page.check('at the west corridor\'s dead end, the lamplighter hangs in a cocoon, to free or leave', freeing.cocoon, ['Cut him free', 'Leave him for now'])
    page.check('freed from the moth guarding him, Corin joins as a fourth card, filling the right column, weak from the silk', [
        freeing.pages.includes(
            'Corin joins the party, weak from his days in the silk: 12 of 20 HP. He carries three flasks of lamp oil; Hesper will fill them again.',
        ),
        (await cards(page)).map(card => card[0]),
        (await cards(page)).at(-1)[1],
        await page.evaluate(`document.querySelectorAll('.viewport .party:not(.foes) .card-back').length`),
    ], [true, ['Wren', 'Garran', 'Bryn', 'Corin'], '12 / 20', 0])
    await page.screenshot('party-four')
    await walk(page, BACK_TO_ROOM, freeing)
    page.check(
        'in the room\'s fight, Corin strikes with his pole or throws lamp oil',
        freeing.corinOptions,
        ['Corin strikes', 'Corin throws lamp oil (3 left)'],
    )
}
