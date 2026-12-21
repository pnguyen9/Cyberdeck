// A story in two languages: written in English, a French text laid over it, chapters matched by their
// place and the one not translated yet hollow; the language shown switched in the editor; the game
// exported with both once complete, then played in French in Datajack, the prompt of its choice on cards in French
// under an English interface, its ending named in French and counted in English too.
import { advanceUntil, createProfile, createProjectWithStory, exportGame, installGame, openGame, pause, showStory, shownStep } from './harness.mjs'

const ENGLISH = `[import: story en]
# The Letter
The classroom was empty.
[foes: Rat]
[choice: Target on foes]
> Rat = Rat
[foes: none]
# The Roof
The wind was cold.
[ending: The Empty Room]`

const FRENCH = `[import: story fr]
# La Lettre
La salle était vide.
[foes: Rat]
[choice: Target on foes]
> Rat = Rat
[foes: none]`

const FRENCH_ROOF = `[import: chapter fr]
# Le Toit
Le vent était froid.
[ending: The Empty Room = La Chambre vide]`

export default async function check(page, { url, serve }) {
    await createProjectWithStory(page, url, 'Letter', ENGLISH)
    const cards = () => page.evaluate(`[...document.querySelectorAll('.story-level .card.chapter')]
    .map(card => card.querySelector('.title').textContent + (card.classList.contains('hollow') ? ' (hollow)' : ''))`)

    await showStory(page)
    page.check('the story is in English', await cards(), ['The Letter', 'The Roof'])

    // A French text, imported as the Import tab says it is: its chapter takes the first place.
    await page.clickButton('Import', '.tab')
    await page.waitFor('.import .source')
    await page.setValue('.import .source', FRENCH)
    await pause(600)
    page.check(
        'the text says its own language',
        await page.evaluate(
            `[...document.querySelectorAll('.said-language > span')].map(span => span.textContent.replace(/\\s+/g, ' ').trim())`,
        ),
        ['Language of the text', 'French — français (fr) · as its first line says'],
    )
    await page.clickButton('Import', '.import-actions .button')
    await pause(800)
    await showStory(page)
    page.check('the story is now shown in French, the roof hollow, its English title standing in', await cards(), [
        'La Lettre',
        'The Roof (hollow)',
    ])
    page.check(
        'and the header says which language is shown',
        await page.evaluate(`document.querySelector('.story-language .button.primary')?.textContent.trim()`),
        'French',
    )
    page.check('and that the story is now shown in it', (await page.statusText()).endsWith('The story is now shown in French.'), true)
    await page.screenshot('french')

    // Exporting: French cannot go while a chapter is hollow in it.
    await page.clickButton('Export', '.tab')
    await page.waitFor('.export')
    page.check(
        'the Export tab says which chapter French still lacks',
        await page.evaluate(`[...document.querySelectorAll('.export .chapter')]
      .map(label => label.textContent.replace(/\\s+/g, ' ').trim())
      .filter(text => text.includes('français'))`),
        ['French — français (fr) · not written yet in it: The Roof. Translate it, or untick it above, for this language to be in the game'],
    )

    await page.clickButton('Import', '.tab')
    await page.waitFor('.import .source')
    await page.setValue('.import .source', FRENCH_ROOF)
    await pause(600)
    await page.evaluate(`(() => {
    const select = [...document.querySelectorAll('.destination select')][0]
    select.value = 'replaceChapter'
    select.dispatchEvent(new Event('change'))
  })()`)
    await pause(200)
    await page.evaluate(`(() => {
    const select = [...document.querySelectorAll('.destination select')][1]
    select.value = [...select.options].find(option => option.textContent === 'The Roof').value
    select.dispatchEvent(new Event('change'))
  })()`)
    await pause(400)
    await page.clickButton('Import', '.import-actions .button')
    await pause(800)
    await showStory(page)
    page.check('the roof translated in its place', await cards(), ['La Lettre', 'Le Toit'])

    // Back to English: nothing of French shows.
    await page.clickButton('English', '.story-language .button')
    await pause(600)
    page.check('switching back shows the English chapters as they were', await cards(), ['The Letter', 'The Roof'])

    // A language added from the header, every chapter waiting for its text, then taken out again.
    await page.clickButton('Add a language…', '.story-language .link-button')
    await pause(300)
    page.check(
        'adding a language opens a field to pick it, ready to type in',
        await page.evaluate(`document.activeElement?.closest('.add-language') !== null`),
        true,
    )
    await page.typeText('Spanish — español (es)')
    await pause(200)
    await page.clickButton('Add this language', '.add-language .button')
    await pause(600)
    page.check(
        'the story is shown in it, every chapter hollow',
        [await page.evaluate(`document.querySelector('.story-language .button.primary')?.textContent.trim()`), await cards()],
        ['Spanish', ['The Letter (hollow)', 'The Roof (hollow)']],
    )
    await page.clickButton('Remove this language', '.story-language .link-button')
    await pause(600)
    page.check(
        'a language with no text yet can be taken out again',
        await page.evaluate(`[...document.querySelectorAll('.story-language .button')].map(button => button.textContent.trim())`),
        ['English', 'French'],
    )

    const archive = await exportGame(page, 'letter.zip')

    await createProfile(page, await serve('datajack'), 'Pascal')
    await installGame(page, archive)
    await openGame(page)
    // A library longer than the window scrolls, its last game within reach: shown here by a window too short for one.
    await page.setViewport(1000, 300)
    await pause(300)
    page.check('a library taller than the window scrolls to its last game', await page.evaluate(`(() => {
    const scroller = document.scrollingElement
    scroller.scrollTop = scroller.scrollHeight
    // The grid's bottom: its last row of cards, or the panel unfolded below it.
    const last = document.querySelector('.games').getBoundingClientRect()
    return [scroller.scrollHeight > scroller.clientHeight, last.bottom <= window.innerHeight + 1]
  })()`), [true, true])
    await page.resetViewport()
    await pause(300)
    page.check(
        'the library offers both languages',
        await page.evaluate(`[...document.querySelectorAll('.story-language option')].map(option => option.textContent)`),
        ['English', 'français'],
    )
    await page.evaluate(`(() => {
    const select = document.querySelector('.story-language select')
    select.value = 'fr'
    select.dispatchEvent(new Event('change'))
  })()`)
    await pause(200)
    await page.clickButton('Play', '.button')
    await page.waitFor('.viewport .text')
    await pause(800)
    page.check('the game plays in French', await shownStep(page), 'La salle était vide.')
    // Datajack's settings, the language included, are taller than the screen: they scroll to their end.
    await page.press('o')
    await pause(300)
    page.check('the settings scroll to the language, their last setting', await page.evaluate(`(() => {
    const category = document.querySelector('.overlay .category')
    category.scrollTop = category.scrollHeight
    const last = category.lastElementChild.getBoundingClientRect()
    return [
      category.scrollHeight > category.clientHeight,
      last.bottom <= category.getBoundingClientRect().bottom + 1,
      category.lastElementChild.querySelector('select') !== null
    ]
  })()`), [true, true, true])
    await page.press('Escape')
    await pause(300)

    await page.press(' ')
    await pause(500)
    page.check(
        'a choice on cards prompts in the story’s language, the interface speaking English',
        await page.evaluate(`document.querySelector('.viewport .target-prompt')?.textContent.trim()`),
        'Choisissez avec les flèches et Entrée, ou d’un clic.',
    )
    await page.press('Enter')
    await pause(500)
    await advanceUntil(page, text => text.includes('La Chambre vide'), 6)
    page.check('its ending named in French', (await shownStep(page)).includes('La Chambre vide'), true)

    // The ending reached in French is reached in English too.
    await page.evaluate(`document.querySelector('.leave-button').click()`)
    await pause(800)
    await page.evaluate(`(() => {
    const select = document.querySelector('.story-language select')
    select.value = 'en'
    select.dispatchEvent(new Event('change'))
  })()`)
    await pause(300)
    page.check(
        'switched to English, the card counts the ending reached in French',
        await page.evaluate(`document.querySelector('.chapters')?.textContent.trim().endsWith('endings reached: 1 of 1')`),
        true,
    )
}
