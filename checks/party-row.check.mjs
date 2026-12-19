// The fight pieces in the preview: `[party: …]` draws the party's cards in a row along the bottom of the stage, each
// with its name, its picture or its initial, and the gauges standing on it, `[gauge: … on Bryn]`, while a gauge of
// its own stays in its corner; a frame drawn around a character on the stage and on a card; `[sort]` orders the turns
// by speed; a shake and a flash aimed at one member move its card alone, never the scene; a save and a load keep the
// row; `[party: none]` takes it away.
import { createProjectWithStory, pause, shownStep } from './harness.mjs'

const STORY = `[list: Names = Bryn | Ash | Wren]
[list: Speed = 4 | 7 | 5]
[list: Turns]
[counter: Bryn HP = 24]
[counter: Ash HP = 30]
[counter: Wren HP = 9]
[counter: Gold = 5]
[counter: First = 0]
[party: Bryn, Ash, Wren]
[gauge: Bryn HP / 30 numbers on Bryn = HP]
[gauge: Ash HP / 30 numbers on Ash = HP]
[gauge: Wren HP / 30 numbers on Wren = HP]
[gauge: Gold / 10 gold top right]
[enter: Wisp center]
[frame: Gilded on Wisp]
[frame: Gilded on Ash]
[sort: Turns = places of Speed, highest first]
[set: First = {Turns 1}]
A wisp drifts out of the dark. First to act: {Names First}.
[shake: strong Bryn] [flash: red on Bryn]
The wisp strikes Bryn.
[party: none]
The party rests.`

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
    page.check('the row stands along the bottom of the stage, above the menu', await page.evaluate(`(() => {
    const row = document.querySelector('.viewport .party').getBoundingClientRect()
    const menu = document.querySelector('.viewport .quick-menu').getBoundingClientRect()
    const viewport = document.querySelector('.viewport .screen').getBoundingClientRect()
    return row.bottom <= menu.top + 1 && row.top > viewport.top + viewport.height * 0.3
  })()`), true)
    await page.screenshot('party-row')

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
}
