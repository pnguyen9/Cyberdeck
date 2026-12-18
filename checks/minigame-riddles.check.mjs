// The riddles sample in docs/sample/minigames: its text imports without a problem, its sounds, given as
// the zip they come in, each find their entry; played, a wrong answer lets the player think again, a right
// one in other words passes, and the gate gives a pass code. While the answer is typed, the riddle stays in view. In the next game, the pass code typed exactly
// opens the gate at once, and only once.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { advanceUntil, createProject, isEnded, pause, pickOption, playUntilStop, shownStep } from './harness.mjs'

const sample = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'sample', 'minigames', 'riddles')

const PASS_CODE = 'c3BoaW54'

const isAsked = page => page.evaluate(`!!document.querySelector('.viewport #asked-code')`)

/** Presses Space until the code field shows. */
async function untilAsked(page) {
    for (let press = 0; press < 10 && !await isAsked(page); press++) {
        await page.press(' ')
        await pause(400)
    }
}

/** Presses Space until the code field shows, then types the code and gives it. */
async function answer(page, typed) {
    await untilAsked(page)
    await page.evaluate(`document.querySelector('.viewport #asked-code').focus()`)
    await page.typeText(typed)
    await pause(150)
    await page.press('Enter')
    await pause(800)
}

/** From the end screen, starts a new game, which asks first. */
async function newGame(page) {
    await page.clickButton('New game', '.end-button')
    await pause(300)
    await page.clickButton('New game', '.end-button')
    await page.waitUntil(`document.querySelector('.viewport .text')?.textContent.startsWith('A stone sphinx') === true`, 4000)
    await pause(400)
}

const endingName = page => page.evaluate(`document.querySelector('.ending-name')?.textContent.trim()`)

export default async function check(page, { url }) {
    await createProject(page, url, 'Riddles')
    await page.setValue('.import .source', readFileSync(join(sample, 'riddles.txt'), 'utf8'))
    await pause(1000)
    page.check(
        'the sample imports without problems',
        await page.evaluate(`[...document.querySelectorAll('.import .problems li')].map(item => item.textContent)`),
        [],
    )
    await page.clickButton('Import', '.import-actions .button')
    await pause(1000)

    await page.clickButton('Cast & files', '.tab')
    await page.waitFor('.drop-zone .file-input')
    await page.setFiles('.drop-zone .file-input', [join(sample, 'riddles-assets.zip')])
    await page.waitFor('.message[role=status]', 30000)
    await pause(500)
    const report = await page.statusText()

    page.check(
        'every sound of the zip finds its entry',
        ['win', 'lose', 'reveal'].every(name => report.includes(`${name}.ogg → Sound ${name}`)),
        true,
    )
    page.check('and no entry is left without a file', await page.evaluate(`document.querySelectorAll('.cast .missing-count').length`), 0)

    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport .text')
    await pause(800)
    await untilAsked(page)
    page.check('the riddle stays in the text box while the answer is typed', await page.evaluate(`[
    document.querySelector('.viewport .text')?.textContent,
    document.querySelector('.viewport #asked-code')?.placeholder,
]`), ['"What has keys, but opens no lock?"', 'Type your answer'])
    await page.screenshot('riddle-asked')
    await answer(page, 'a door')
    page.check('a wrong answer is refused', await shownStep(page), '"No." The sphinx yawns.')
    await playUntilStop(page)
    page.check('and the player may think again or walk away', await page.evaluate(
        `[...document.querySelectorAll('.viewport .option')].map(option => option.textContent.trim())`,
    ), ['Think again', 'Walk away'])
    await pickOption(page, 'Think again')
    await pause(500)
    await answer(page, '  A Keyboard ')
    page.check('another of the answers, in its own capitals and spaces, is right', await shownStep(page), '"Indeed." The sphinx nods, once.')
    await answer(page, 'towel')
    await advanceUntil(page, step => step.startsWith('The gate grinds open'))
    page.check('the gate opens, counting the tries', await shownStep(page), 'The gate grinds open. It took you 3 tries.')
    await advanceUntil(page, step => step.includes(PASS_CODE))
    page.check('and the sphinx gives a pass code', (await shownStep(page)).endsWith(`walk straight in: ${PASS_CODE}"`), true)
    await playUntilStop(page)
    page.check('the game ends through the gate', await endingName(page), 'Through the gate')

    await newGame(page)
    await playUntilStop(page)
    await pickOption(page, 'Give a pass code')
    await pause(500)
    await answer(page, PASS_CODE)
    page.check('in the next game, the pass code opens the gate', await shownStep(page), 'The sphinx bows. A pass code opens the gate once, and only once.')
    await playUntilStop(page)
    page.check('at once', [await isEnded(page), await endingName(page)], [true, 'Waved through'])
    await page.screenshot('waved-through')

    await newGame(page)
    await playUntilStop(page)
    await pickOption(page, 'Give a pass code')
    await pause(500)
    await answer(page, PASS_CODE)
    page.check('and only once', await shownStep(page), 'The sphinx frowns: that pass code has been used already. Riddles, then.')
}
