// Rename on an Index entry: a counter and a decision's value renamed, the text following them, a name refused with
// its reason, a value naming a picture noted as leaving it named as it is; a preview save made before the renaming still
// loads both values, and the old name goes back by Undo.
import { advanceUntil, createProjectWithStory, openChapterBoard, pause, shownStep } from './harness.mjs'

export const app = 'cyberdeck'

const STORY = `[counter: Gold = 3]
[decision: Mood = Happy | Sad]
# Market
[add: Gold 2]
[set: Mood = Sad]
[bg: {Mood}]
You have {Gold} gold.
Still here.
[if: Mood is Sad]
You feel low, with {Gold} gold.
[else]
You feel fine.
[end]`

/** Long enough for a page, a tab or a change to show. */
const STEP_PAUSE = 400

export default async function check(page, { url }) {
    await createProjectWithStory(page, url, 'Market', STORY)
    await page.watchViolations()

    // A save made in the preview, before any renaming: Gold holds 5, Mood holds Sad.
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport .text')
    await pause(800)
    await page.press(' ')
    await page.checkSoon('the preview reaches the second page', () => shownStep(page), 'Still here.')
    await page.clickButton('Save', '.quick-button')
    await pause(300)
    await page.evaluate(`document.querySelectorAll('.slot')[0].click()`)
    await page.checkSoon('saved in slot 1', () => page.evaluate(`document.querySelector('.notice')?.textContent`), 'Saved in slot 1.')
    await page.evaluate(`document.querySelector('.leave-button').click()`)
    await pause(STEP_PAUSE)

    /** Opens an entry, and the section it is listed in, folded until opened. */
    const openEntry = async name => {
        await page.evaluate(`[...document.querySelectorAll('details.names')].forEach(section => { section.open = true })`)
        await pause(200)
        await page.evaluate(`[...document.querySelectorAll('.name-header')]
      .find(header => header.querySelector('.name-title')?.textContent.trim() === ${JSON.stringify(name)})
      ?.click()`)
        await pause(200)
    }
    const renameTo = async name => {
        await page.setValue('.rename-form input', name)
        await page.evaluate(`document.querySelector('.rename-form .button.primary').click()`)
        await pause(STEP_PAUSE)
    }
    const message = () => page.evaluate(`document.querySelector('.message')?.textContent.trim()`)

    await page.clickButton('Index', '.tab')
    await page.waitFor('.index')
    await openEntry('Gold')
    await page.evaluate(`document.querySelector('.name-entry.open .rename').click()`)
    await pause(200)
    page.check(
        'Rename opens a field with the name selected, the keyboard in it',
        await page.evaluate(`(() => {
      const field = document.activeElement
      return field?.matches('.rename-form input') ? field.value.slice(field.selectionStart, field.selectionEnd) : field?.outerHTML.slice(0, 80)
    })()`),
        'Gold',
    )
    await renameTo('Mood')
    page.check(
        'a name another entry bears is refused, saying why',
        await page.evaluate(`document.querySelector('.rename-problem')?.textContent.trim()`),
        'A decision is already named “Mood”.',
    )
    await page.screenshot('refused')
    await renameTo('Coins')
    page.check('the counter is renamed', await message(), 'Gold is now Coins. The text follows, and saves made before still find it.')

    await openEntry('Mood')
    await page.evaluate(`[...document.querySelectorAll('.name-entry.open .value-button')].find(button => button.textContent.trim() === 'Sad')?.click()`)
    await pause(200)
    page.check(
        'a value naming a picture says the picture keeps its name',
        await page.evaluate(`document.querySelector('.rename-pictures')?.textContent.trim()`),
        'The picture Sad is named after this value: it keeps its name, and the story will stop finding it unless you rename it too.',
    )
    await page.screenshot('picture-note')
    await renameTo('Gloomy')
    page.check(
        'the value is renamed, among the decision\'s values',
        await page.evaluate(`[...document.querySelectorAll('.name-entry.open .value-button')].map(button => button.textContent.trim())`),
        ['Happy', 'Gloomy'],
    )
    const undoText = () => page.evaluate(`document.querySelector('.undo-renaming .button')?.textContent.trim()`)

    page.check('Undo offers the last renaming back', await undoText(), 'Undo: Gloomy back to Sad')
    await page.screenshot('renamed')

    await openChapterBoard(page)
    await page.waitFor('.grid')
    await pause(STEP_PAUSE)
    const cardTexts = await page.evaluate(`[...document.querySelectorAll('.grid .element')].map(element => element.textContent.replace(/\\s+/g, ' ').trim())`)

    page.check('the text shows the counter by its new name', cardTexts.filter(text => text.includes('{Coins}')).length, 2)
    page.check('no text names the old one', cardTexts.some(text => text.includes('{Gold}')), false)
    page.check('the tags follow the value\'s new name', cardTexts.some(text => text.includes('Gloomy')), true)
    await page.screenshot('storyboard')

    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport .text')
    await pause(800)
    await page.clickButton('Load', '.quick-button')
    await pause(300)
    await page.evaluate(`[...document.querySelectorAll('.slot')].find(slot => slot.textContent.includes('Slot 1')).click()`)
    await page.checkSoon('the earlier save resumes at its page', () => shownStep(page), 'Still here.')
    await advanceUntil(page, text => text !== 'Still here.', 3)
    await page.checkSoon(
        'it gave Coins its 5 gold and Mood its renamed value',
        () => shownStep(page),
        'You feel low, with 5 gold.',
    )
    await page.evaluate(`document.querySelector('.leave-button').click()`)
    await pause(STEP_PAUSE)

    await page.clickButton('Index', '.tab')
    await page.waitFor('.index')
    await page.evaluate(`document.querySelector('.undo-renaming .button').click()`)
    await pause(STEP_PAUSE)
    page.check('Undo gives the value its name back', await message(), 'Sad has its name back.')
    page.check('the next Undo offers the counter\'s', await undoText(), 'Undo: Coins back to Gold')
    page.check('no content security violation', await page.violations(), '[]')
}
