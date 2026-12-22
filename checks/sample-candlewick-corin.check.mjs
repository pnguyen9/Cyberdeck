// The Candlewick Undercroft sample played in Datajack from its start twice, along routes the seed `Math.random` pinned
// to 0.5 makes the same each run. First down the west corridor to its dead end, where Corin the lamplighter hangs in a
// silk cocoon: freed from the moth guarding it, he joins as a fourth card, filling the right column, and in the room's
// fight he strikes or throws lamp oil, the moth burning under flames. Then in French by another profile: Maud's wares
// sold in French, and the foes' cards, the cards a target is picked on and the fight's lines naming the moth in French;
// the party's level shown whole over the party check alone; switched to English in the game's settings while walking,
// the menus speak English, the walk's lines stay French.
import { addSample, createProfile, newProfile, openGame, pause, switchProfile } from './harness.mjs'
import {
    BACK_TO_ROOM,
    CANDLEWICK,
    cards,
    clickOptionHolding,
    COCOON_ROUTE,
    face,
    hasOptions,
    isOnStreet,
    options,
    partyGaugeLabels,
    placeName,
    playOn,
    startPinned,
    UNDERCROFT_ROUTE,
    walk,
} from './candlewickGame.mjs'

export const app = 'datajack'

export default async function check(page, { url }) {
    await freeCorin(page, url)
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
    const seen = { pages: [], picks: [], confirm: null, held: null, struck: null, foesInside: null, foeCards: null, shotSuffix: '-fr' }

    await playOn(page, seen, isOnStreet)
    await page.press('ArrowUp')
    await pause(800)
    await playOn(page, seen, isOnStreet)
    await face(page, 'La forge de Maud')
    await page.press('ArrowUp')
    await pause(800)
    await playOn(page, seen, hasOptions)
    await clickOptionHolding(page, 'Pour Bryn')
    // Spaces of every kind read alike, the non-breaking ones before colons included.
    page.check('in French, Maud sells Bryn her wares', (await options(page)).map(option => option.replace(/\s/gu, ' ')), [
        'Sabre de ronde, frappe +2 : 12 sous', 'Épée d’armes noircie, frappe +4 : 30 sous', 'Justaucorps clouté, armure 1 : 10 sous',
        'Chemise de mailles, armure 2 : 25 sous', 'Quelqu’un d’autre (bourse : 12)',
    ])
    await pause(600)
    await page.screenshot('smithy-fr')
    await clickOptionHolding(page, 'Quelqu’un d’autre')
    await playOn(page, seen, isOnStreet)
    await face(page, 'La porte des caves')
    await page.press('ArrowUp')
    await pause(400)
    await playOn(page, seen)
    page.check('in French, the place heading names the first floor in French', await placeName(page), 'Les caves')
    await partyCheckInFrench(page)
    await walk(page, UNDERCROFT_ROUTE.slice(0, 7), seen)
    // Spaces of every kind read alike, the non-breaking ones before colons included.
    page.check(
        'in French, the moth\'s card, the card its target is picked on and the fight\'s lines name it in French, its article in the lines',
        [seen.foeCards, seen.picks[1]?.targets, seen.pages.filter(text => / la teigne[ ,:]/u.test(text)).slice(0, 2).map(text => text.replace(/\s/gu, ' '))],
        [['Teigne'], ['Teigne ◻'], [
            'Wren se fend sur la teigne, couteau à mèches au poing : 5 PV en moins.',
            'Bryn frappe la teigne, épée du guet au poing : 6 PV en moins.',
        ]],
    )
    page.check(
        'in French, the round\'s moves are listed before it starts, the foe with its article',
        seen.confirm?.map(option => option.replace(/\s/gu, ' ')),
        [
            'Lancer le tour',
            'Changer Wren : frappe la teigne',
            'Changer Bryn : frappe la teigne',
            'Changer Garran : frappe la teigne',
            'Revenir à Garran',
        ],
    )
    page.check(
        'in a short wide window and a small one, the round\'s moves fit below the view, the button backing out whole under them',
        seen.confirmShown,
        [{ fits: true, cancelInside: true }, { fits: true, cancelInside: true }],
    )
    await switchToEnglishWhileWalking(page)
}

/** In French, the party check shows the party's level over the cards, whole, in a small window too; the walk shows it nowhere. */
async function partyCheckInFrench(page) {
    const onWalkCards = await page.evaluate(`[...document.querySelectorAll('.viewport .party .card')].some(card => card.textContent.includes('Niveau'))`)

    await page.press('p')
    await pause(500)
    const labels = await partyGaugeLabels(page)

    await page.screenshot('party-check-fr')
    await page.setViewport(640, 400)
    await pause(400)
    const smallLabels = await partyGaugeLabels(page)

    await page.screenshot('party-check-fr-640')
    await page.resetViewport()
    await pause(300)
    await page.press('Escape')
    await pause(400)
    page.check(
        'in French, the party\'s level shows whole over the party check, in a 640 × 400 window too, and on no card of the walk',
        [labels, smallLabels, onWalkCards],
        [[['Niveau 1', true]], [['Niveau 1', true]], false],
    )
}

/**
 * The interface switched to English in the game's settings, during the walk: the menus speak English at once, the story
 * and the lines the game writes among it, the walk's and the compass's, stay French, as the note under the menu says.
 */
async function switchToEnglishWhileWalking(page) {
    await page.evaluate(`[...document.querySelectorAll('.viewport .quick-button')].find(button => button.textContent.trim() === 'Paramètres').click()`)
    await pause(500)
    await page.evaluate(`(() => {
    const select = document.querySelector('.viewport select.language')
    select.value = 'en'
    select.dispatchEvent(new Event('change'))
  })()`)
    await pause(400)
    page.check(
        'switching to English in a game\'s settings, the note under the menu says the story stays French until a new game',
        await page.evaluate(`document.querySelector('.viewport .language-note')?.textContent.trim()`),
        'Menus change at once. The story stays in French until a new game.',
    )
    await page.evaluate(`document.querySelector('.viewport .language-note').scrollIntoView({ block: 'center' })`)
    await pause(200)
    await page.screenshot('settings-language-note')
    await page.press('Escape')
    await pause(400)
    await page.press('ArrowLeft')
    await pause(600)
    page.check('the menus then speak English, the walk\'s lines, its place and its compass French', [
        await page.evaluate(`[...document.querySelectorAll('.viewport .quick-button')].some(button => button.textContent.trim() === 'Settings')`),
        await page.evaluate(`document.querySelector('.viewport .walk-caption')?.textContent.trim()`),
        await placeName(page),
        await page.evaluate(`[...document.querySelectorAll('.viewport .walk-place .compass-letter')].map(letter => letter.textContent.trim()).join('')`),
    ], [true, 'Vous tournez à gauche.', 'Les caves', 'NESO'])
}

/**
 * A new game, started over from the library, freeing Corin: down the west corridor to his cocoon, the moth guarding it
 * beaten, then back to the room's fight, where he picks his own move and throws his lamp oil, the moth burning.
 */
async function freeCorin(page, url) {
    await createProfile(page, url, 'Pascal')
    await addSample(page, CANDLEWICK)
    await openGame(page, CANDLEWICK)
    await startPinned(page)
    await page.waitFor('.viewport .text')
    await pause(600)
    // The first floor's check records the picks, the held buttons and the struck card: none are recorded here.
    const freeing = {
        pages: [], picks: [{}, {}, {}], held: true, struck: true, foesInside: true, cocoon: null, corinOptions: null,
        preferred: ['Corin throws lamp oil'], burning: null,
    }

    await playOn(page, freeing, isOnStreet)
    await page.press('ArrowUp')
    await pause(800)
    await playOn(page, freeing, isOnStreet)
    await face(page, 'The undercroft door')
    await page.press('ArrowUp')
    await pause(400)
    await playOn(page, freeing)
    await walk(page, COCOON_ROUTE, freeing)
    page.check('at the west corridor\'s dead end, the lamplighter hangs in a cocoon, to free or leave', freeing.cocoon, ['Cut him free', 'Leave him for now'])
    page.check('freed from the moth guarding him, Corin joins as a fourth card, filling the right column, weak from the silk', [
        // Two paragraphs, read over two pages.
        freeing.pages.join(' ').includes(
            'Corin joins the party, weak from his days in the silk: 12 of 20 HP. He carries three flasks of lamp oil; Hesper will fill them again.',
        ),
        (await cards(page)).map(card => card[0]),
        (await cards(page)).at(-1)?.[1],
    ], [true, ['Wren', 'Bryn', 'Garran', 'Corin'], '12 / 20'])
    await page.screenshot('party-four')
    await walk(page, BACK_TO_ROOM, freeing)
    page.check(
        'in the room\'s fight, Corin strikes with his pole or throws lamp oil',
        freeing.corinOptions,
        ['Corin strikes', 'Corin throws lamp oil (3 left)', 'Back to Garran'],
    )
    page.check('Corin\'s oil sets the moth alight, flames laid on its card', freeing.burning, ['Moth'])
}
