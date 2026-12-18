// A code asked of the player: the field takes a code pasted in, up to 64 characters, refuses an empty one,
// a wrong code lets the story's loop ask again, a right one opens the door whatever its case and spaces,
// and the log says a code was entered and whether it was right, never what was typed.
import { createProjectWithStory, pause, pickOption, shownStep } from './harness.mjs'

const STORY = `[loop]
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
    document.querySelector('.viewport #asked-code')?.maxLength,
    document.querySelector('.viewport .ask-button')?.disabled,
]`)

async function enterCode(page, typed) {
    await page.evaluate(`document.querySelector('.viewport #asked-code').focus()`)
    await page.typeText(typed)
    await pause(150)
    await page.press('Enter')
    await pause(800)
}

export default async function check(page, { url }) {
    await createProjectWithStory(page, url, 'Vault', STORY)
    page.check(
        'the story imports without problems',
        await page.evaluate(`[...document.querySelectorAll('.import .problems li')].map(item => item.textContent)`),
        [],
    )
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport #asked-code')
    await pause(500)
    page.check('the field bears the code\'s name, takes 64 characters, and nothing typed cannot be given', await field(page), [
        'Vault door',
        64,
        true,
    ])
    await page.screenshot('asked')
    await enterCode(page, 'salmon')
    page.check('a wrong code plays the story\'s wrong branch', await shownStep(page), 'Nothing happens.')
    await page.press(' ')
    await pause(500)
    await pickOption(page, 'Try again')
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
        '▸ Vault door: code entered, wrong',
        'Nothing happens.',
        '▸ Try again',
        '▸ Vault door: code entered, right',
    ])
    await page.screenshot('log')
}
