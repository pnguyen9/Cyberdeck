// A story in two languages: written in English, a French text laid over it, chapters matched by their
// place and the one not translated yet hollow; the language shown switched in the editor; the game
// exported with both once complete, then played in French in Datajack, the prompt of its choice on cards in French
// under an English interface as its menus are, and as what its game mode refuses is told; its ending named in French and
// counted in English too; English picked in the game's own settings, which its new game and its card then take.
import { advanceUntil, createProfile, createProjectWithStory, exportGame, installGame, leaveGame, openGame, pause, shownStep, showStory } from './harness.mjs'

const ENGLISH = `[import: story en]
# The Letter
The classroom was empty.
[foes: Rat]
[choice: Target on foes]
> Rat = Rat
[foes: none]
# The Roof
[game mode]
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
[game mode]
Le vent était froid.
[ending: The Empty Room = La Chambre vide]`

/** Which is chosen in a game's settings: the profile's, its own. */
const ownSettingsChosen = page => page.evaluate(`[...document.querySelectorAll('.scope input')].map(input => input.checked)`)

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

    await playInDatajack(page, await serve('datajack'), await exportGame(page, 'letter.zip'))
}

/** In a part played as a game, the key going back, then the log, say in French why they do nothing. */
async function refusalsInFrench(page) {
    const refusal = 'Ce passage se joue comme un jeu\u00a0: ni retour en arrière, ni sauvegarde, ni chargement avant sa fin.'

    await advanceUntil(page, text => text.includes('Le vent'), 4)
    await page.press('ArrowLeft')
    await pause(300)
    page.check(
        'going back is refused in the game\'s language',
        await page.evaluate(`document.querySelector('.viewport .notice')?.textContent.trim() ?? null`),
        refusal,
    )
    await page.press('l')
    await pause(400)
    page.check('and so does the log', await page.evaluate(`document.querySelector('.overlay .hint')?.textContent`), refusal)
    await page.press('Escape')
    await pause(300)
}

/** The game played in French under an English interface, then in English, picked in its own settings and on its card. */
async function playInDatajack(page, url, archive) {
    await createProfile(page, url, 'Pascal')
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
    page.check(
        'the game\'s menus and settings speak French, the interface speaking English',
        await page.evaluate(`[
      document.documentElement.lang,
      document.querySelector('.viewport .overlay h2')?.textContent.trim(),
      [...document.querySelectorAll('.viewport .quick-button')].some(button => button.textContent.trim().startsWith('Sauvegarder')),
    ]`),
        ['fr', 'Paramètres', true],
    )
    page.check(
        'the settings offer the game\'s languages, the one picked on its card chosen',
        await page.evaluate(`(() => {
      const select = document.querySelector('.viewport select.language')
      return [select.value, [...select.options].map(option => option.textContent)]
    })()`),
        ['fr', ['English', 'français']],
    )
    await page.screenshot('game-settings-fr')
    await page.evaluate(`(() => {
    const select = document.querySelector('.viewport select.language')
    select.value = 'en'
    select.dispatchEvent(new Event('change'))
  })()`)
    await pause(200)
    page.check('the language picked gives the game settings of its own', await ownSettingsChosen(page), [false, true])
    await page.press('Escape')
    await pause(300)
    page.check('English picked there waits for a new game', await shownStep(page), 'La salle était vide.')

    await page.press(' ')
    await pause(500)
    page.check(
        'a choice on cards prompts in the story’s language, the interface speaking English',
        await page.evaluate(`document.querySelector('.viewport .target-prompt')?.textContent.trim()`),
        'Choisissez avec les flèches et Entrée, ou d’un clic.',
    )
    await page.press('Enter')
    await pause(500)
    await refusalsInFrench(page)
    await advanceUntil(page, text => text.includes('La Chambre vide'), 6)
    page.check('its ending named in French', (await shownStep(page)).includes('La Chambre vide'), true)

    const newGame = () => page.evaluate(`document.querySelector('.viewport .end-button').click()`)

    await newGame()
    await pause(300)
    await newGame()
    await page.waitUntil(`document.querySelector('.viewport .text')?.textContent.startsWith('The classroom') === true`, 4000)
    page.check(
        'its new game plays in English, menus included',
        await page.evaluate(`[
      document.documentElement.lang,
      [...document.querySelectorAll('.viewport .quick-button')].some(button => button.textContent.trim().startsWith('Save')),
    ]`),
        ['en', true],
    )

    // The ending reached in French is reached in English too.
    await leaveGame(page)
    await pause(800)
    page.check('its card shows English too', await page.evaluate(`document.querySelector('.story-language select').value`), 'en')
    await page.clickButton('Settings', '#game-panel button')
    await page.waitFor('.settings-screen select.language')
    await page.evaluate(`(() => {
    const select = document.querySelector('.settings-screen select.language')
    select.value = 'fr'
    select.dispatchEvent(new Event('change'))
  })()`)
    await pause(300)
    await page.screenshot('card-settings')
    const languageShown = () => page.evaluate(`document.querySelector('.settings-screen select.language').value`)
    const chooseSettings = async index => {
        await page.evaluate(`document.querySelectorAll('.settings-screen .scope input')[${index}].click()`)
        await pause(200)
        return [await ownSettingsChosen(page), await languageShown()]
    }

    page.check('back on the profile\'s settings, the game follows the profile\'s language', await chooseSettings(0), [[true, false], 'en'])
    page.check('its own settings bring back the language picked', await chooseSettings(1), [[false, true], 'fr'])
    await page.press('Escape')
    await pause(500)
    page.check(
        'French picked in the settings opened from the card shows on the card',
        await page.evaluate(`document.querySelector('.story-language select').value`),
        'fr',
    )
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
