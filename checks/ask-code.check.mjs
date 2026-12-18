// A code asked of the player: the field takes a code pasted in, up to 64 characters with spaces around
// them, and says when it is longer; it puts no capital first and corrects nothing; it refuses an empty one,
// a wrong code lets the story's loop ask again, a right one opens the door whatever its case and spaces,
// and the log says a code was entered and whether it was right, never what was typed. The page before
// the code stays in the text box while it is typed.
import { createProjectWithStory, pause, pickOption, shownStep } from './harness.mjs'

const STORY = `[loop]
A keypad glows beside the vault door.
[ask code: Vault door = swordfish | sword fish]
[if: Vault door is right]
The door swings open.
[break]
[end]
Nothing happens.
[choice: Again]
> Try again = Retry
> Give up = Leave
[if: Again is Leave]
[break]
[end]
[end]
The end.`

const field = page => page.evaluate(`[
    document.querySelector('.viewport .ask-label')?.textContent.trim(),
    document.querySelector('.viewport .ask-button')?.disabled,
    ['autocapitalize', 'autocorrect', 'spellcheck'].map(name => document.querySelector('.viewport #asked-code')?.getAttribute(name)),
]`)
const pasted = async (page, code) => {
    await page.setValue('.viewport #asked-code', code)
    await pause(150)
    return page.evaluate(`[
    document.querySelector('.viewport #asked-code').value.trim().length,
    document.querySelector('.viewport .ask-button').disabled,
    document.querySelector('.viewport .ask-note')?.textContent.trim() ?? null,
]`)
}

async function enterCode(page, typed) {
    await page.evaluate(`document.querySelector('.viewport #asked-code').focus()`)
    await page.typeText(typed)
    await pause(150)
    await page.press('Enter')
    await pause(800)
}

export default async function check(page, { url }) {
    await createProjectWithStory(page, url, 'Vault', STORY)
    const keptPage = () => page.evaluate(`document.querySelector('.viewport .text')?.textContent`)

    page.check(
        'the story imports without problems',
        await page.evaluate(`[...document.querySelectorAll('.import .problems li')].map(item => item.textContent)`),
        [],
    )
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport .text')
    await pause(500)
    await page.press(' ')
    await page.press(' ')
    await page.waitFor('.viewport #asked-code')
    await pause(500)
    page.check('the field bears the code\'s name, nothing typed cannot be given, and it changes nothing typed', await field(page), [
        'Vault door',
        true,
        ['off', 'off', 'false'],
    ])
    page.check('the page before the code stays in view', await keptPage(), 'A keypad glows beside the vault door.')
    await page.screenshot('asked')
    page.check('a code of 64 characters pasted with spaces around it is taken whole', await pasted(page, ` ${'x'.repeat(64)} `), [64, false, null])
    page.check('a longer one is refused, saying why', await pasted(page, 'x'.repeat(65)), [
        65,
        true,
        'Too long: an answer has 64 characters at most',
    ])
    await page.setValue('.viewport #asked-code', '')
    await pause(150)
    await enterCode(page, 'salmon')
    page.check('a wrong code plays the story\'s wrong branch', await shownStep(page), 'Nothing happens.')
    await page.press(' ')
    await pause(500)
    await pickOption(page, 'Try again')
    await page.waitFor('.viewport .text')
    await pause(300)
    await page.press(' ')
    await page.press(' ')
    await page.waitFor('.viewport #asked-code')
    await pause(300)
    await enterCode(page, '  Sword Fish ')
    page.check('a right code opens, case and spaces aside', await shownStep(page), 'The door swings open.')
    await page.evaluate(
        `[...document.querySelectorAll('.viewport .quick-button')].find(button => button.textContent.trim().startsWith('Log')).click()`,
    )
    await pause(400)
    const logged = await page.evaluate(`[...document.querySelectorAll('.lines .line')].map(line => line.textContent.trim())`)

    page.check('the log says each code entered, right or wrong, never what was typed', logged, [
        'A keypad glows beside the vault door.',
        '▸ Vault door: wrong answer',
        'Nothing happens.',
        '▸ Try again',
        'A keypad glows beside the vault door.',
        '▸ Vault door: right answer',
    ])
    await page.screenshot('log')
}
