// What is played of a story counts in all its languages: Sakura Week played in French to its first choice and past
// it, a save made there; then in English, the map shows that choice and the option taken, skipping read text passes
// what was read in French, and the French save resumes at its page, in English.
import { addSample, createProfile, leaveGame, openGame, pause, pickOption, shownStep } from './harness.mjs'

export const app = 'datajack'

/** Long enough for a page, a choice or a screen to show. */
const STEP_PAUSE = 400

export default async function check(page, { url }) {
    const chooseLanguage = async language => {
        await page.evaluate(`(() => {
      const select = document.querySelector('.story-language select')
      select.value = ${JSON.stringify(language)}
      select.dispatchEvent(new Event('change'))
    })()`)
        await pause(300)
    }
    const isAsked = () => page.evaluate(`!!document.querySelector('.viewport .ask-button')`)
    /** Space until a choice, the hero's name taken as offered on the way. */
    const playToChoice = async () => {
        for (let press = 0; press < 30 && await shownStep(page) !== 'CHOICE'; press++) {
            if (await isAsked()) {
                await page.evaluate(`document.querySelector('.viewport .ask-button').click()`)
            } else {
                await page.press(' ')
            }
            await pause(150)
        }
    }

    await createProfile(page, url, 'Pascal')
    await addSample(page, 'Sakura Week')
    await openGame(page, 'Sakura Week')
    await chooseLanguage('fr')
    await page.clickButton('Play', '.game .button')
    await page.waitFor('.viewport')
    await pause(800)
    await playToChoice()
    page.check('played in French, the first choice is reached', await shownStep(page), 'CHOICE')
    // The options take clicks once they are shown.
    await pause(500)
    await pickOption(page, 'Des tartines')
    await pause(STEP_PAUSE)
    page.check('the page after it is in French', await shownStep(page), 'Un peu trop de confiture sur la tartine. Aucun regret.')
    await page.clickButton('Sauvegarder', '.quick-button')
    await pause(300)
    await page.evaluate(`document.querySelectorAll('.slot')[0].click()`)
    await pause(300)
    page.check(
        'saved there, as the game says in French',
        await page.evaluate(`document.querySelector('.notice')?.textContent`),
        'Partie sauvegardée dans l’emplacement 1.',
    )
    await page.press(' ')
    await pause(STEP_PAUSE)
    await leaveGame(page)
    await pause(800)

    await chooseLanguage('en')
    await page.clickButton('New game', '.game .button')
    await pause(200)
    await page.clickButton('Start over', '.button')
    await page.waitFor('.viewport')
    await pause(800)
    await page.clickButton('Routes', '.viewport .quick-button')
    await page.waitFor('.map-screen')
    await pause(STEP_PAUSE)
    page.check(
        'in English, the map shows the choice reached in French, the option taken there in English',
        await page.evaluate(`[...document.querySelectorAll('.options li')].map(item => item.textContent.trim())`),
        ['› Toast with strawberry jam', '? Rice and miso soup', '? No time, I\'ll run'],
    )
    await page.screenshot('map')
    await page.clickButton('← Game', '.close-button')
    await pause(1200)

    // Skipping goes on through the pages read: those read in French count, up to the hero's name, then the choice.
    for (let skip = 0; skip < 3 && await shownStep(page) !== 'CHOICE'; skip++) {
        await page.clickButton('Skip ⏩', '.quick-button')
        await pause(1500)

        if (await isAsked()) {
            await page.evaluate(`document.querySelector('.viewport .ask-button').click()`)
            await pause(STEP_PAUSE)
        }
    }
    page.check('skipping read text in English passes what was read in French, to the choice', await shownStep(page), 'CHOICE')

    await page.clickButton('Load', '.quick-button')
    await pause(300)
    await page.evaluate(`[...document.querySelectorAll('.slot')].find(slot => slot.textContent.includes('Slot 1')).click()`)
    await pause(800)
    page.check('the save made in French resumes at its page, in English', await shownStep(page), 'The jam is a little too generous. You regret nothing.')
    await page.screenshot('loaded')
}
