// The fight pieces in the preview: `[party: …]` draws the party's cards in a row along the bottom edge of the stage,
// under the text box and the menu, each with its name, its picture or its initial, and the gauges standing on it,
// `[gauge: … on Bryn]`, while a gauge of its own stays in its corner; a frame drawn around a character on the stage
// and on a card; `[sort]` orders the turns by speed; a shake and a flash aimed at one member move its card alone,
// never the scene; a save and a load keep the row; `[party: none]` takes it away. `at the top` runs the row along the
// top edge, the gauges under it; in a walk, the cards stand in two columns beside the framed view, clear of the view,
// the menu, the message box and the corner gauge at 100 %, 150 % and on a phone, and the Party key shows them full
// screen until Escape: four cards on one line, each name and gauge inside the screen, whatever the window and the
// interface's size. A gauge `on the party` shows over the checked cards alone; there, Enter, the arrows and a drag set
// the party in another order, as a finger's drag and taps and the mouse's drag do, which the columns beside the view follow;
// where the cards overflow a screen too small for them, a finger moving up scrolls them and one moving sideways drags.
import { advanceUntil, createProjectWithStory, pause, shownStep } from './harness.mjs'

const STORY = `[dungeon: Hall]
# # # # # #
# S . . . #
# # # # # #
[end]
[list: Names = Bryn | Ash | Wren]
[list: Speed = 4 | 7 | 5]
[list: Turns]
[counter: Bryn HP = 24]
[counter: Ash HP = 30]
[counter: Wren HP = 9]
[counter: Kit HP = 15]
[counter: Gold = 5]
[counter: First = 0]
[counter: XP = 3]
[party: Bryn, Ash, Wren]
[gauge: Bryn HP / 30 numbers on Bryn = HP]
[gauge: Ash HP / 30 numbers on Ash = HP]
[gauge: Wren HP / 30 numbers on Wren = HP]
[gauge: Kit HP / 30 numbers on Kit = HP]
[gauge: Gold / 10 gold top right]
[gauge: XP / 10 blue numbers on the party = Level 1]
[enter: Wisp center]
[frame: Gilded on Wisp]
[frame: Gilded on Ash]
[sort: Turns = places of Speed, highest first]
[set: First = {Turns 1}]
A wisp drifts out of the dark. First to act: {Names First}.
[shake: strong Bryn] [flash: red on Bryn]
The wisp strikes Bryn.
[party: none]
The party rests.
[party: Bryn, Ash, Wren at the top]
The party sets off.
[party: Bryn, Ash, Wren]
[exit: Wisp]
Kit joins the party.
[party: Bryn, Ash, Wren, Kit]
Down into the hall.
[walk: Hall from S facing east]`

/** Where the row stands, against the stage's edges, the text box and the menu. */
const rowPlace = page => page.evaluate(`(() => {
    const box = selector => document.querySelector('.viewport ' + selector)?.getBoundingClientRect() ?? null
    const row = box('.party')
    const screen = box('.screen')
    const text = box('.textbox')
    const menu = box('.quick-menu')
    const edge = screen.height * 0.05
    return {
      alongBottom: screen.bottom - row.bottom < edge,
      alongTop: row.top - screen.top < edge,
      underTextBox: text === null || row.top >= text.bottom - 1,
      underMenu: row.top >= menu.bottom - 1,
    }
  })()`)

/**
 * Whether the row, or each column of cards beside a walk's view, keeps within the stage, clear of the text box, the
 * menu, the gauges and a walk's view, box and buttons.
 */
const rowIsClear = page => page.evaluate(`(() => {
    const box = element => element.getBoundingClientRect()
    const rows = [...document.querySelectorAll('.viewport .party')].map(box)
    const screen = box(document.querySelector('.viewport .screen'))
    const others = [...document.querySelectorAll(
      '.viewport :is(.textbox, .quick-menu, .gauges .corner, .walk-frame, .walk-message, .walk-pad)'
    )].map(box)
    const overlaps = (row, other) => row.left < other.right - 1 && other.left < row.right - 1 && row.top < other.bottom - 1 && other.top < row.bottom - 1
    const within = row => row.left >= screen.left - 1 && row.right <= screen.right + 1 && row.top >= screen.top - 1 && row.bottom <= screen.bottom + 1
    return rows.length > 0 && others.length > 1 && rows.every(row => within(row) && !others.some(other => overlaps(row, other)))
  })()`)

/** Sets the interface's size in the Settings panel's Accessibility category. */
async function chooseInterfaceSize(page, size) {
    await page.press('o')
    await page.evaluate(
        `[...document.querySelectorAll('.overlay .category-button')].find(button => button.textContent.trim() === 'Accessibility').click()`,
    )
    await pause(100)
    await page.evaluate(`[...document.querySelectorAll('.overlay [aria-label="Interface size"] .choice-button')]
    .find(button => button.textContent.trim() === ${JSON.stringify(size)})
    .click()`)
    await pause(150)
    await page.press('Escape')
    await pause(400)
}

/** The row stays clear of the rest with the interface drawn half as large again, and on a phone held upright. */
async function staysClear(page, where, screenshot) {
    page.check(`${where}, the row covers nothing`, await rowIsClear(page), true)
    await chooseInterfaceSize(page, '150%')
    page.check(`${where}, the row covers nothing with the interface at 150 %`, await rowIsClear(page), true)
    await page.screenshot(`${screenshot}-150`)
    await page.setViewport(390, 844, 2)
    await pause(400)
    page.check(`${where}, the row covers nothing on a phone held upright`, await rowIsClear(page), true)
    await page.resetViewport()
    await chooseInterfaceSize(page, '100%')
}

const cards = page => page.evaluate(`[...document.querySelectorAll('.viewport .party .card')].map(card => ({
  name: card.querySelector('.plate').textContent.trim(),
  initial: card.querySelector('.initial')?.textContent ?? null,
  gauges: [...card.querySelectorAll('.gauge')].map(gauge => gauge.querySelector('.numbers').textContent),
  framed: card.querySelector('.frame') !== null,
}))`)

export default async function check(page, { url }) {
    await createProjectWithStory(page, url, 'Party', STORY)
    page.check('the import accepts every piece', await page.evaluate(`document.querySelectorAll('.problems li').length`), 0)
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport')
    await pause(900)

    page.check('the party shows as cards in order, each with its gauges and the frame laid on it', await cards(page), [
        { name: 'Bryn', initial: 'B', gauges: ['24 / 30'], framed: false },
        { name: 'Ash', initial: 'A', gauges: ['30 / 30'], framed: true },
        { name: 'Wren', initial: 'W', gauges: ['9 / 30'], framed: false },
    ])
    page.check(
        'a gauge of its own stays in its corner',
        await page.evaluate(`[...document.querySelectorAll('.viewport .gauges .gauge .label')].map(label => label.textContent)`),
        ['Gold'],
    )
    page.check('the character on the stage wears its frame', await page.evaluate(`document.querySelectorAll('.viewport .character .frame').length`), 1)
    page.check('the turns are sorted by speed, the quickest first', await shownStep(page), 'A wisp drifts out of the dark. First to act: Ash.')
    page.check('the row runs along the bottom edge, under the text box and the menu, covering neither', await rowPlace(page), {
        alongBottom: true,
        alongTop: false,
        underTextBox: true,
        underMenu: true,
    })
    await page.screenshot('party-row')
    await staysClear(page, 'along the bottom', 'party-row')

    // Every animation the player starts is noted: the element it moves, and how long it lasts.
    await page.evaluate(`(() => {
    window.animations = []
    const animate = Element.prototype.animate
    Element.prototype.animate = function (keyframes, options) {
      window.animations.push(this.className + ' ' + (typeof options === 'number' ? options : options?.duration))
      return animate.call(this, keyframes, options)
    }
  })()`)
    await page.press(' ')
    await page.press(' ')
    await page.waitUntil(`document.querySelector('.viewport .text')?.textContent === 'The wisp strikes Bryn.'`, 2000)
    await pause(900)
    page.check(
        'the shake and the flash aimed at Bryn move its card alone, never the scene',
        await page.evaluate(`window.animations.filter(animation => /^(card|scene|flash|turn) /.test(animation))`),
        ['card 500', 'card 300'],
    )
    await page.screenshot('party-struck')

    await page.clickButton('Save', '.quick-button')
    await pause(400)
    await page.evaluate(`document.querySelectorAll('.slot')[0].click()`)
    await pause(600)
    await page.press(' ')
    await page.waitUntil(`document.querySelector('.viewport .text')?.textContent === 'The party rests.'`, 2000)
    await pause(300)
    page.check('the party taken away, its row goes', await page.evaluate(`document.querySelectorAll('.viewport .party').length`), 0)
    await page.clickButton('Load', '.quick-button')
    await pause(400)
    await page.evaluate(`[...document.querySelectorAll('.slot')].find(slot => slot.textContent.includes('Slot 1')).click()`)
    await pause(900)
    page.check('a save keeps the row, as it stood', (await cards(page)).map(card => card.name), ['Bryn', 'Ash', 'Wren'])
    await atTheTop(page)
    await besideTheView(page)
}

/** `at the top`: the row runs along the top edge, the gauge of the corner under it, the text box and the menu clear. */
async function atTheTop(page) {
    await advanceUntil(page, step => step === 'The party sets off.')
    await pause(900)
    page.check('at the top, the row runs along the top edge, the text box and the menu clear', await rowPlace(page), {
        alongBottom: false,
        alongTop: true,
        underTextBox: false,
        underMenu: false,
    })
    page.check('at the top, the gauge of the corner stands under the row', await page.evaluate(`(() => {
    const row = document.querySelector('.viewport .party').getBoundingClientRect()
    const gauge = document.querySelector('.viewport .gauges .gauge').getBoundingClientRect()
    const text = document.querySelector('.viewport .textbox').getBoundingClientRect()
    return gauge.top >= row.bottom && text.top >= row.bottom
  })()`), true)
    await page.screenshot('party-row-top')
    await staysClear(page, 'at the top', 'party-row-top')
}

/** The lines the checked party's cards stand on, and whether each card, its name and its gauges keep inside the screen. */
const checkedCards = page => page.evaluate(`(() => {
    const screen = document.querySelector('.viewport .screen').getBoundingClientRect()
    const within = element => {
      const box = element.getBoundingClientRect()
      return box.height > 0 && box.left >= screen.left - 1 && box.right <= screen.right + 1 && box.top >= screen.top - 1 && box.bottom <= screen.bottom + 1
    }
    const cards = [...document.querySelectorAll('.viewport [role=dialog] .card')]
    return {
      lines: new Set(cards.map(card => Math.round(card.getBoundingClientRect().top))).size,
      inside: cards.every(card => [card, card.querySelector('.plate'), ...card.querySelectorAll('.card-gauge')].every(within)),
      scrolls: (list => list.scrollHeight > list.clientHeight + 1)(document.querySelector('.viewport [role=dialog] .cards')),
    }
  })()`)

/** Four checked cards fit on one line, never cut off, in a short wide window, a large one, a tall one, and at 150 %. */
async function partyCheckFits(page) {
    const windows = [[1280, 633, 'short'], [1920, 1080, 'large'], [800, 1000, 'tall']]

    for (const [width, height, name] of windows) {
        await page.setViewport(width, height)
        await pause(400)
        page.check(`four checked cards fit on one line in a ${name} window`, await checkedCards(page), { lines: 1, inside: true, scrolls: false })
        await page.screenshot(`party-check-${name}`)
    }
    await page.resetViewport()
    await page.press('Escape')
    await pause(400)
    await chooseInterfaceSize(page, '150%')
    await page.press('p')
    await pause(500)
    page.check('four checked cards fit on one line with the interface at 150 %', await checkedCards(page), { lines: 1, inside: true, scrolls: false })
    await page.screenshot('party-check-150')
    await page.press('Escape')
    await pause(400)
    await chooseInterfaceSize(page, '100%')
    await page.press('p')
    await pause(500)
}

/** In a walk, the cards stand in two columns beside the framed view, never over it; the Party key shows them full screen. */
async function besideTheView(page) {
    await advanceUntil(page, step => step === 'Kit joins the party.')
    await advanceUntil(page, step => step === 'Down into the hall.')
    await advanceUntil(page, step => step !== 'Down into the hall.')
    await page.waitFor('.viewport .walk-frame')
    await pause(900)
    const columns = await page.evaluate(`(() => {
    const box = selector => document.querySelector('.viewport ' + selector).getBoundingClientRect()
    const left = box('.party.beside.left')
    const right = box('.party.beside.right')
    const frame = box('.walk-frame')
    const menu = box('.quick-menu')
    const names = side => [...document.querySelectorAll('.viewport .party.beside.' + side + ' .card .plate')]
      .map(plate => plate.textContent.trim())
    return [left.right <= frame.left, right.left >= frame.right, Math.max(left.bottom, right.bottom) <= menu.top + 1, names('left'), names('right')]
  })()`)

    page.check(
        'in a walk, the cards stand in two columns beside the framed view, the first half of the party on the left, above the menu',
        columns,
        [true, true, true, ['Bryn', 'Ash'], ['Wren', 'Kit']],
    )
    await page.screenshot('party-row-walk')
    await staysClear(page, 'in a walk', 'party-row-walk')
    await page.press('p')
    await pause(500)
    page.check('the Party key shows the cards full screen, larger, every gauge on them', await page.evaluate(`[
  ...document.querySelectorAll('.viewport [role=dialog][aria-label="Party"] .card'),
].map(card => [card.querySelector('.plate').textContent.trim(), card.querySelectorAll('.card-gauge').length, card.getBoundingClientRect().width > 200])`), [
        ['Bryn', 1, true],
        ['Ash', 1, true],
        ['Wren', 1, true],
        ['Kit', 1, true],
    ])
    page.check(
        'the gauge on the party shows over the checked cards, on none of them',
        await page.evaluate(`[...document.querySelectorAll('.viewport [role=dialog] .party-gauges .gauge')]
  .map(gauge => [gauge.querySelector('.label').textContent, gauge.querySelector('.numbers').textContent])`),
        [['Level 1', '3 / 10']],
    )
    await page.screenshot('party-check')
    await partyCheckFits(page)
    await reordered(page)
    await scrolledUnderFinger(page)
    await page.press('Escape')
    await pause(400)
    page.check('Escape closes it, back to the walk', await page.evaluate(`[
  !!document.querySelector('.viewport [role=dialog]'),
  !!document.querySelector('.viewport .walk-pad'),
]`), [false, true])
    page.check('the columns beside the view follow the order set', await page.evaluate(`['left', 'right'].map(side => [
  ...document.querySelectorAll('.viewport .party.beside.' + side + ' .card .plate'),
].map(plate => plate.textContent.trim()))`), [['Kit', 'Wren'], ['Bryn', 'Ash']])
    await page.screenshot('party-row-reordered')
}

const checkedNames = page => page.evaluate(`[...document.querySelectorAll('.viewport [role=dialog] .card .plate')].map(plate => plate.textContent.trim())`)

/** The middle of a checked card, by its name, in the page's pixels. */
const checkedCardMiddle = (page, name) => page.evaluate(`(() => {
    const card = [...document.querySelectorAll('.viewport [role=dialog] .card')]
      .find(candidate => candidate.querySelector('.plate').textContent.trim() === ${JSON.stringify(name)})
    const box = card.getBoundingClientRect()
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
  })()`)

/** A finger down on one point, moved along to another in a few steps unless it stays, and lifted. */
async function finger(page, from, to = from) {
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from.x, y: from.y, id: 1 }] })

    for (let step = 1; step <= (to === from ? 0 : 6); step++) {
        await pause(16)
        const point = { x: from.x + (to.x - from.x) * step / 6, y: from.y + (to.y - from.y) * step / 6, id: 1 }

        await page.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] })
    }
    await pause(40)
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await pause(400)
}

/** The mouse pressed on one point, moved to another in a few steps, and let go of. */
async function mouseDrag(page, from, to) {
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from.x, y: from.y, button: 'none', clickCount: 0 })
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: from.x, y: from.y, button: 'left', clickCount: 1 })

    for (let step = 1; step <= 6; step++) {
        const point = { x: from.x + (to.x - from.x) * step / 6, y: from.y + (to.y - from.y) * step / 6 }

        await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point, button: 'left', buttons: 1, clickCount: 0 })
    }
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: to.x, y: to.y, button: 'left', clickCount: 1 })
    await pause(400)
}

/**
 * In the party check, Enter lifts the card focused, an arrow moves it and Enter sets it down; on a touch screen, a
 * finger drags a card onto another's place, the page not scrolling, and a tap lifts a card that a second tap drops in
 * the place of the card tapped; the mouse drags a card too.
 */
async function reordered(page) {
    await page.press('ArrowRight')
    await page.press('Enter')
    await page.press('ArrowRight')
    await pause(200)
    page.check('Enter lifts the card focused and an arrow moves it one place on', await checkedNames(page), ['Ash', 'Bryn', 'Wren', 'Kit'])

    for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowLeft', 'ArrowRight', 'ArrowRight', 'ArrowLeft']) {
        await page.press(key)
        await pause(100)
    }
    page.check(
        'moved right and left in turn, the card keeps the focus and the party check stays open',
        [
            await checkedNames(page),
            await page.evaluate(`document.activeElement?.closest('.card')?.querySelector('.plate')?.textContent.trim() ?? null`),
        ],
        [['Ash', 'Bryn', 'Wren', 'Kit'], 'Bryn'],
    )
    await page.press('Enter')
    await pause(200)
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    const scrolled = () => page.evaluate(`document.querySelector('.viewport [role=dialog] .cards').scrollTop`)

    await finger(page, await checkedCardMiddle(page, 'Kit'), await checkedCardMiddle(page, 'Ash'))
    page.check('a finger drags a card onto another\'s place, the list not scrolling', [await checkedNames(page), await scrolled()], [
        ['Kit', 'Ash', 'Bryn', 'Wren'], 0,
    ])
    await finger(page, await checkedCardMiddle(page, 'Wren'))
    page.check(
        'a tap lifts a card',
        await page.evaluate(`document.querySelector('.viewport [role=dialog] .card.lifted .plate')?.textContent.trim() ?? null`),
        'Wren',
    )
    await page.screenshot('party-check-lifted')
    await finger(page, await checkedCardMiddle(page, 'Ash'))
    page.check('a second tap drops it in the place of the card tapped', await checkedNames(page), ['Kit', 'Wren', 'Ash', 'Bryn'])
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: false })
    await mouseDrag(page, await checkedCardMiddle(page, 'Bryn'), await checkedCardMiddle(page, 'Kit'))
    page.check('the mouse drags a card onto another\'s place too', await checkedNames(page), ['Bryn', 'Kit', 'Wren', 'Ash'])
    await page.screenshot('party-check-reordered')
}

/**
 * On a screen too small for the checked cards, their room cut short here, they overflow: a finger moving up scrolls
 * them, moving no card, and a finger moving sideways first still drags one onto another's place.
 */
async function scrolledUnderFinger(page) {
    await page.evaluate(`document.querySelector('.viewport [role=dialog] .cards-room').style.flex = '0 0 120px'`)
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    await pause(400)
    page.check('on a screen too small for them, the checked cards overflow their room', (await checkedCards(page)).scrolls, true)
    const scrolled = () => page.evaluate(`document.querySelector('.viewport [role=dialog] .cards').scrollTop`)
    const kit = await checkedCardMiddle(page, 'Kit')

    await finger(page, kit, { x: kit.x, y: kit.y - 60 })
    page.check('a finger moving up scrolls the cards, moving none', [await checkedNames(page), await scrolled() > 0], [
        ['Bryn', 'Kit', 'Wren', 'Ash'], true,
    ])
    await page.screenshot('party-check-overflowing')
    // Scrolled back up, where the cards' boxes stand in their room.
    await page.evaluate(`document.querySelector('.viewport [role=dialog] .cards').scrollTop = 0`)
    await pause(300)
    const bryn = await checkedCardMiddle(page, 'Bryn')
    const wren = await checkedCardMiddle(page, 'Wren')

    await finger(page, bryn, { x: wren.x, y: bryn.y })
    page.check('a finger moving sideways still drags a card there', await checkedNames(page), ['Kit', 'Wren', 'Bryn', 'Ash'])
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: false })
    await page.evaluate(`document.querySelector('.viewport [role=dialog] .cards-room').style.flex = ''`)
}
