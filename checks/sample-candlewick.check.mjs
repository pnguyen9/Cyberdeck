// The Candlewick Undercroft sample played in Datajack from the lane to the fourth floor, along one route the seed
// `Math.random` pinned to 0.5 makes the same each run (the game's draws follow from the seed and the moves alone).
// Candlewick Lane is a street of four buildings: the chandlery gives the quest, a candle and twelve wax pennies, the
// inn, gone into with Enter, rests the party, Maud's smithy sells Bryn a sabre, and the undercroft door leads down,
// where the sabre is put on at the first camp. The first floor is walked from the stairs, its views composed of the
// brick wall set, the party shown as cards with their health in the columns beside the view, both columns' cards
// starting level and staying there in fights; the Party key shows them full screen. Its 3 × 3 room holds a wax moth,
// a fight played inside the view: the moth's card over the view, each member of the party picking a move from buttons
// that stay under it, then its target on the foes' cards, a red rectangle around the targeted card inside the view, a
// gold frame around the one picking, the quickest acting first, the struck card shaking. The carved door asks its
// riddle, answered `candle`, and opens; the stairs lead to the second floor and the Wax Warden, then to the dipping
// halls, their seal door pressed in the ledger's order, and to the wax hive, its comb humming the tune of its door, where
// a spare candle is lit at camp. The moths beaten leave wax pennies and experience, and the party reaches level 2, its
// experience shown in the party check and on no card. Corin and the French game are sample-candlewick-corin's.
import { addSample, createProfile, pause, shownStep } from './harness.mjs'
import { isWalking } from './walking.mjs'
import {
    arrow,
    CANDLEWICK,
    cards,
    clickOption,
    clickOptionHolding,
    columnTops,
    composed,
    drawnFromFile,
    face,
    focusedButton,
    hasOptions,
    hasTargets,
    isOnStreet,
    keepPages,
    lookBackAtStairs,
    mapLetters,
    options,
    partyBesideView,
    placeName,
    playOn,
    sign,
    startAtStreet,
    targets,
    topLeftGauges,
    turnAround,
    UNDERCROFT_ROUTE,
    walk,
} from './candlewickGame.mjs'

export const app = 'datajack'

/** The second floor: along the top corridor, down the east side, into the Wax Warden's chamber and its way down. */
const DEEP_ROUTE = ['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight',
    'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp']
/**
 * The third floor: past the dipping vat and its candle, through the seal door to the beetles' larder, then south past
 * the shrine, its candle taken, to the stairs down.
 */
const HALLS_ROUTE = ['ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowUp',
    'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp']
/** The fourth floor: from the wax stairs round to the passage west, past the humming comb, to the lamp hoard and its candle. */
const HIVE_ROUTE = ['ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowUp']

/**
 * The pages photographed as they are read, by their first words: the stairs' own picture, the riddle's quotation marks,
 * the party's cards in a haze, the level reached, its line written out whole.
 */
const PAGE_SHOTS = [
    ['The stairs wind down', 'stairs'], ['“I am tall', 'riddle'], ['The Moth Mother beats her great wings', 'poisoned'], ['Level 2!', 'level-up', 2500],
]

/**
 * From the arrival on the second floor, back up the stairs behind it: the party stands at the top of them on the first
 * floor, facing away, its map as it was; a step through the riddle door and back takes it down again, to the arrival.
 */
async function climbBackAndDown(page, seen) {
    await turnAround(page)
    await walk(page, ['ArrowUp'], seen)
    // The corner map shows the squares around the party: the riddle door and the stairs down, seen before.
    page.check('the stairs behind the arrival climb back to the top of the stairs on the first floor, its marks still on the map', [
        seen.pages.includes('You climb the long stairs back into the undercroft.'),
        await arrow(page),
        await placeName(page),
        (await mapLetters(page)).toSorted(),
    ], [true, '8,8 north', 'The undercroft', ['D', 'R']])
    await page.screenshot('undercroft-climbed-back')
    await walk(page, ['ArrowUp'], seen)
    await turnAround(page)
    await walk(page, ['ArrowUp'], seen)
    page.check('the stairs down lead to the second floor again, to the same arrival', [
        seen.pages.filter(text => text.startsWith('The stairs wind down')).length,
        await arrow(page),
    ], [2, '3,2 east'])
}

export default async function check(page, { url, output }) {
    await createProfile(page, url, 'Pascal')
    await addSample(page, CANDLEWICK)
    const seen = {
        pages: [], picks: [], confirm: null, held: null, struck: null, foesInside: null, markInside: null, fightColumnTops: null, foeCards: null, cocoon: null,
        corinOptions: null, targetsMet: new Set(), pageShots: PAGE_SHOTS, levelCard: null, beaten: [], loneSprite: null, pairSprites: null,
        pairBeaten: null,
    }

    await startAtStreet(page, seen)
    page.check('Candlewick Lane opens on the chandlery', await sign(page), 'Hesper\'s chandlery')
    page.check('no candle is counted before Hesper hands one over', await topLeftGauges(page), [])
    await page.screenshot('street')
    const buildings = []

    for (let turn = 0; turn < 4; turn++) {
        buildings.push([await sign(page), await drawnFromFile(page)])
        await page.press('ArrowRight')
        await pause(400)
    }
    page.check('every building of the lane is drawn from its picture, round to the chandlery again', [buildings, await sign(page)], [[
        ['Hesper\'s chandlery', true], ['Maud\'s smithy', true], ['The Lantern inn', true], ['The undercroft door', true],
    ], 'Hesper\'s chandlery'])
    await page.press('ArrowUp')
    await pause(800)
    await playOn(page, seen, isOnStreet)
    page.check('the chandler gives the quest and a candle', seen.pages.includes(
        'Something comes up from there at night and takes my wax. I want to know what. Take this candle, and come back safe.',
    ), true)
    page.check('the candle and the spare candles are counted once Hesper hands them over', (await topLeftGauges(page)).map(([name]) => name), [
        'Candle',
        'Spares',
    ])
    await face(page, 'The Lantern inn')
    await page.press('Enter')
    await pause(600)
    page.check('Enter goes into the inn as the up arrow does, its line read', [await isOnStreet(page), await shownStep(page)], [
        false,
        'The Lantern\'s fire is warm and its stew is hot. You sleep a few hours, and wake ready.',
    ])
    await playOn(page, seen, isOnStreet)
    await buySabre(page, seen)
    await face(page, 'The undercroft door')
    page.check('the lane turns round to the undercroft door', await sign(page), 'The undercroft door')
    await page.screenshot('street-door')
    await page.press('ArrowUp')
    await pause(400)
    await playOn(page, seen)
    page.check(
        'the first floor is walked from the stairs, its view composed of the brick wall set, the party as cards with their health beside it, the place named',
        [await arrow(page), await composed(page), await cards(page), await partyBesideView(page), await placeName(page)],
        ['2,3 south', true, [['Wren', '18 / 18', false], ['Bryn', '30 / 30', false], ['Garran', '28 / 28', false]], true, 'The undercroft'],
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
    await lookBackAtStairs(page, 'turned round at the start, the steps up stand right behind, marked on the map', 'undercroft-upstairs-1')
    await putOnSabre(page, seen)
    await walk(page, UNDERCROFT_ROUTE.slice(0, 1), seen)
    await lookBackAtStairs(page, 'a square on, the steps up still stand behind, smaller', 'undercroft-upstairs-2')
    await walk(page, UNDERCROFT_ROUTE.slice(1, 6), seen)
    page.check('in the 3 × 3 room, its walls composed too', [await arrow(page), await composed(page)], ['4,5 east', true])
    await page.screenshot('room')
    await walk(page, UNDERCROFT_ROUTE.slice(6, 7), seen)
    const pagesAfterMoth = seen.pages.length

    await walk(page, UNDERCROFT_ROUTE.slice(7, 10), seen)
    page.check(
        'the three steps after the moth\'s fight meet no wandering rat',
        seen.pages.slice(pagesAfterMoth).filter(text => text.includes('comes squealing out of the dark')),
        [],
    )
    await walk(page, UNDERCROFT_ROUTE.slice(10), seen, Object.fromEntries([4, 5, 6].map(index => [index, `undercroft-downstairs-${String(index + 4)}`])))
    page.check(
        'the moth in the room is a fight: each member picks a move, then its target on the foes\' cards, a gold frame around the one picking',
        seen.picks.map(pick => ({ options: pick.options, targets: pick.targets ?? [], framed: pick.framed })),
        [
            { options: ['Wren strikes', 'Wren flares the candle (burns some light)'], targets: [], framed: ['Wren'] },
            { options: ['Other move'], targets: ['Moth ◻'], framed: ['Wren'] },
            { options: ['Bryn strikes', 'Bryn shields the others', 'Back to Wren'], targets: [], framed: ['Bryn'] },
        ],
    )
    page.check(
        'once every member has picked, the round\'s moves are listed to start it or change one, Escape stepping back to the last member',
        seen.confirm,
        ['Start the round', 'Change Wren: strikes Moth', 'Change Bryn: shields the others', 'Change Garran: strikes Moth', 'Back to Garran'],
    )
    page.check(
        'in a short wide window and a small one, the round\'s moves fit below the view, the button backing out whole under them',
        seen.confirmShown,
        [{ fits: true, cancelInside: true }, { fits: true, cancelInside: true }],
    )
    page.check('the fight plays inside the view: the moth\'s card stands in the frame', seen.foesInside, true)
    page.check('the red rectangle around the targeted moth\'s card stands inside the view', seen.markInside, true)
    page.check('the moth stands in the view too, as a sprite on its floor', seen.loneSprite, { keys: ['characters-moth'], standing: true })
    page.check(
        'both party columns start their cards at the same height, walking and fighting alike',
        [walkColumnTops[0] === walkColumnTops[1], seen.fightColumnTops],
        [true, walkColumnTops],
    )
    page.check('the buttons stay between one member’s pick and the next', seen.held, true)
    page.check('a guard goes up before anyone moves, then the quickest acts first: the moth, then Wren and Garran, the struck card shaking', [seen.pages.slice(
        seen.pages.indexOf('Shield up, Bryn. Elbow in. Good.') + 1,
        seen.pages.indexOf('Shield up, Bryn. Elbow in. Good.') + 5,
    ), seen.struck], [[
        'Before anyone else can move, Bryn plants her shield in front of the others. Blows aimed at them will meet it instead, and only half as hard.',
        'Moth batters Bryn with its wings: 4 damage.',
        'Wren darts in at Moth with his wick knife: 5 damage.',
        'Garran brings his old war-axe down on Moth: 6 damage.',
    ], true])
    page.check('the carved door asks its riddle, and `candle` opens it', seen.pages.includes(
        '“Pass, then,” says the door, “and keep your light close.” Its lock turns with a heavy clunk.',
    ), true)
    page.check('the stairs lead down to the second floor', await arrow(page), '3,2 east')
    await lookBackAtStairs(page, 'turned round on arriving, the steps up stand right behind, marked on the map', 'deep-upstairs-1')
    await climbBackAndDown(page, seen)
    await walk(page, DEEP_ROUTE.slice(0, 1), seen)
    await lookBackAtStairs(page, 'a square on, the steps up still stand behind', 'deep-upstairs-2')
    await walk(page, DEEP_ROUTE.slice(1), seen, { 4: 'deep-corridor', 7: 'deep-corner-hatch-3', 8: 'deep-corner-hatch-2', 9: 'deep-corner-hatch-1' })
    page.check(
        'the Wax Warden and the soot sprite at its feet are fought on two cards, each taken away as it falls, the fight won once no foes are left',
        // The Warden's fight is the floor's last: the sprites of the wandering fights before it fall before.
        [seen.targetsMet.has('Warden ◻,Sprite'), seen.beaten.filter(([text]) => /^(Warden|Sprite) is beaten/u.test(text)).slice(-2)],
        [true, [['Warden is beaten.', ['Sprite']], ['Sprite is beaten.', []]]],
    )
    page.check('the moths beaten leave wax pennies and experience, and bring the party to level 2, its gains told, shown in the party check alone', [
        seen.pages.some(text => /^Stuck in the wax left behind: \d wax pennies, stamped with the chandlers' mark\. 9 experience\.$/u.test(text)),
        // The line, long, may be read over two pages.
        seen.pages.join(' ').includes(
            'Level 2! Max HP: Wren 21 (+3), Bryn 35 (+5), Garran 32 (+4); every blow +1 damage.',
        ),
        seen.levelCard,
    ], [true, true, true])
    page.check(
        'two soot sprites stand in the view each as its own sprite, side by side, the first one beaten leaving with its card',
        [seen.pairSprites, seen.pairBeaten],
        [{ keys: ['characters-sprite/A', 'characters-sprite/B'], standing: true }, ['Sprite A is beaten.', ['Sprite B'], ['characters-sprite/B']]],
    )
    page.check('Bryn strikes with the sabre she bought', seen.pages.some(text => text.startsWith('Bryn swings her night-watch sabre at ')), true)

    try {
        await walkTheDepths(page, seen)
    } finally {
        keepPages(output, 'pages.txt', seen.pages)
    }
}

/**
 * Below the Warden: the dipping halls walked to their stairs down, the seal door opened by the ledger's colours and the
 * beetles' larder fought, then the wax hive's passage to the lamp hoard, and a spare candle lit at camp.
 */
async function walkTheDepths(page, seen) {
    page.check('the Warden beaten, its steps lead down to the third floor', [await arrow(page), await placeName(page)], ['3,2 east', 'The dipping halls'])
    await page.screenshot('halls')
    // The seal door opens with the party still before it: a step onto its square, another into the larder.
    await walk(page, HALLS_ROUTE.slice(0, 13), seen)
    page.check('the halls give a spare candle at the vat, open the seal door pressed white, green, gold, and the larder\'s two beetles fall one by one', [
        ['The white seal sinks into the door with a soft click.', 'The green seal sinks in after it, with another click.',
            'The seals crack one after the other, white, green, gold, and the door swings open.'].every(text => seen.pages.includes(text)),
        seen.pages.some(text => text.startsWith('Hesper would make me melt the rest down.')),
        // A lone beetle wandering by the vat is fought first, on a card without a letter.
        seen.beaten.filter(([text]) => /^Beetle [AB] is beaten/u.test(text)),
        await arrow(page),
    ], [true, true, [['Beetle A is beaten.', ['Beetle B']], ['Beetle B is beaten.', []]], '10,4 east'])
    await walk(page, HALLS_ROUTE.slice(13), seen)
    page.check('past the shrine, its candle taken, the halls\' stairs lead down to the fourth floor', [
        seen.pages.includes('Wren pinches it out, gently, and wraps it in the satchel. Spare candles: 3.'),
        await arrow(page),
        await placeName(page),
    ], [true, '9,2 east', 'The wax hive'])
    await page.screenshot('hive')
    await walk(page, HIVE_ROUTE, seen)
    page.check('the passage west hums the comb door\'s tune as the party walks by, and the lamp hoard holds the lane\'s lamps and a spare candle', [
        await arrow(page),
        seen.pages.includes('The comb here hums, softly, the same five notes over and over: dum, dee, dee, dum, dee.'),
        seen.pages.some(text => text.startsWith('Wren finds a candle in the heap too')),
    ], ['4,4 west', true, true])
    await lightSpareCandle(page, seen)
}

/** Camp in the hive: a spare candle lit, then the spare candles' gauge under the candle's, top left. */
async function lightSpareCandle(page, seen) {
    await page.press('e')
    await pause(600)
    await playOn(page, seen, hasOptions)
    const offered = await options(page)

    await clickOptionHolding(page, 'Light a spare candle')
    await playOn(page, seen, hasOptions)
    page.check('camp offers to light a spare candle, which lights four squares again', [
        offered.find(option => option.startsWith('Light a spare candle')),
        seen.pages.at(-1),
    ], [
        'Light a spare candle (4 left)',
        'Wren lights a spare candle from the stub of the old one. The light reaches four squares again. Spare candles left: 3.',
    ])
    await clickOption(page, 'Go on')
    await playOn(page, seen)
    await pause(600)
    page.check(
        'the spare candles are counted in the top left corner, under the candle',
        await topLeftGauges(page),
        [['Candle', null], ['Spares', '3 / 6']],
    )
    await page.screenshot('spare-candles')
}

/**
 * Maud's smithy, next on the lane: its shopfront, then inside, Hesper's twelve pennies buying Bryn a night-watch sabre.
 */
async function buySabre(page, seen) {
    await face(page, 'Maud\'s smithy')
    page.check('the lane has a fourth building, Maud\'s smithy', await sign(page), 'Maud\'s smithy')
    await page.screenshot('street-smithy')
    await page.press('ArrowUp')
    await pause(800)
    await playOn(page, seen, hasOptions)
    page.check('Maud greets the party and offers to fit out each member, telling what each wears, the purse beside the way out', [
        seen.pages.at(-1), await options(page),
    ], [
        'Wax pennies in the purse: 12. What you buy is put on here, or later at camp under Change gear.',
        [
            'Something for Wren (now: wick knife, canvas apron)', 'Something for Bryn (now: watch sword, watch tabard)',
            'Something for Garran (now: old war-axe, old gambeson)', 'Back to the lane (purse: 12)',
        ],
    ])
    await clickOption(page, 'Something for Bryn (now: watch sword, watch tabard)')
    page.check('Maud sells Bryn two weapons and two armours, each with its price, the purse shown', await options(page), [
        'Night-watch sabre, strike +2: 12 pennies', 'Blackened arming sword, strike +4: 30 pennies', 'Studded jerkin, armour 1: 10 pennies',
        'Mail shirt, armour 2: 25 pennies', 'Someone else (purse: 12)',
    ])
    await pause(600)
    await page.screenshot('smithy-buy')
    await clickOption(page, 'Night-watch sabre, strike +2: 12 pennies')
    await playOn(page, seen, hasOptions)
    page.check('what is bought is offered to put on at once, or to keep for the camp', await options(page), ['Bryn puts it on now', 'Keep it for camp'])
    await pause(600)
    await clickOption(page, 'Keep it for camp')
    await playOn(page, seen, hasOptions)
    page.check('the sabre costs Hesper\'s twelve pennies, and Bryn\'s other wares are offered again, the purse emptied', [
        seen.pages.slice(-2), await options(page),
    ], [
        ['The night-watch sabre, then. Wear it in before you trust it.', 'Wax pennies left: 0.'],
        [
            'Blackened arming sword, strike +4: 30 pennies', 'Studded jerkin, armour 1: 10 pennies', 'Mail shirt, armour 2: 25 pennies',
            'Someone else (purse: 0)',
        ],
    ])
    await pause(600)
    await page.screenshot('smithy-purse')
    await clickOption(page, 'Someone else (purse: 0)')
    await playOn(page, seen, isOnStreet)
}

/** Told at camp before picking whose gear to change: the gear of the member picked is told next. */
const GEAR_TOLD = 'Pick whose gear to change, to see their weapon and armour.'

/** The first camp: Change gear, Bryn picked on the cards and the sabre she bought put on, then a look around. */
async function putOnSabre(page, seen) {
    await page.press('e')
    await pause(600)
    await playOn(page, seen, hasOptions)
    page.check(
        'the camp tells the level and the purse',
        seen.pages.at(-1),
        'You set the lantern down and stop to catch your breath. Party level 1; wax pennies in the purse: 0.',
    )
    await pause(600)
    const campOpening = await focusedButton(page)
    let reached = campOpening

    for (let press = 0; press < 6 && reached?.[1] !== true; press++) {
        await page.press('ArrowDown')
        await pause(150)
        reached = await focusedButton(page)
    }
    await page.press('ArrowUp')
    await pause(150)
    page.check('the camp opens on an option, the down arrow reaching Go on, the button backing out, and the up arrow an option again', [
        campOpening?.[1],
        reached,
        (await focusedButton(page))?.[1],
    ], [false, ['Go on', true], false])
    await clickOption(page, 'Change gear')
    await pause(400)
    await playOn(page, seen, hasTargets)
    page.check(
        'then each member\'s gear is told and changed, the member picked on the cards',
        [seen.pages.at(-1), await targets(page)],
        [GEAR_TOLD, ['Wren ◻', 'Bryn', 'Garran']],
    )
    await page.screenshot('camp-outfit')
    const downTheColumn = []

    for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp']) {
        await page.press(key)
        await pause(150)
        downTheColumn.push([(await focusedButton(page))?.[0] ?? null, (await targets(page)).find(card => card.endsWith('◻')) ?? null])
    }
    page.check(
        'the down arrow goes down the cards on the left, then to Back to camp, and the up arrow comes back to the cards',
        downTheColumn,
        [[null, 'Bryn ◻'], ['Back to camp', null], [null, 'Bryn ◻']],
    )
    await page.evaluate(`document.querySelector('.viewport .party .card .target[aria-label="Bryn"]').click()`)
    await pause(400)
    await playOn(page, seen, hasOptions)
    page.check('Bryn\'s gear is told, her card framed, and the sabre bought offered beside the sword she holds', [
        seen.pages.at(-1), (await cards(page)).filter(card => card[2]).map(card => card[0]), await options(page),
    ], [
        'Bryn\'s gear: watch sword, strike +0; watch tabard, armour 0.',
        ['Bryn'],
        ['Take up the night-watch sabre (strike +2; now watch sword, strike +0)', 'Done'],
    ])
    await pause(600)
    await page.screenshot('camp-kit')
    await clickOption(page, 'Take up the night-watch sabre (strike +2; now watch sword, strike +0)')
    await playOn(page, seen, hasOptions)
    page.check('Bryn takes up the sabre', seen.pages.at(-1), 'Bryn is fitted out: night-watch sabre.')
    await clickOption(page, 'Done')
    await playOn(page, seen, hasTargets)
    await clickOption(page, 'Back to camp')
    await playOn(page, seen, hasOptions)
    await clickOption(page, 'Look around')
    await playOn(page, seen, hasOptions)
    page.check('looking around says what is found at once, then the camp\'s menu comes back', [seen.pages.at(-1), (await options(page)).at(-1)], [
        'Nothing here but brick dust and drips of old wax.', 'Go on',
    ])
    await clickOption(page, 'Go on')
    await playOn(page, seen)
}
