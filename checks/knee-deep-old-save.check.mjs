// A Knee-Deep save made before 3.13 renamed its values (`MaxHP` → `Max HP`, `ToHit` → `To hit`, `AC` → `Armour class`),
// loaded into the sample of today: each renamed value comes back through the name it had, beside those that kept theirs (HP).
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { addSample, createProfile, openGame, pause } from './harness.mjs'

export const app = 'datajack'

const oldSave = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'knee-deep-3.12-save.json')

const options = page => page.evaluate(`[...document.querySelectorAll('.viewport .option')].map(option => option.textContent.trim())`)

export default async function check(page, { url }) {
    await createProfile(page, url, 'Pascal')
    await addSample(page, 'Knee-Deep')
    await openGame(page)
    await page.setFiles('.load-button .file-input', [oldSave])
    await page.waitFor('.viewport .option')
    await pause(600)

    page.check(
        'the save resumes in the town, the hero at 17 HP out of the 42 saved under MaxHP',
        await options(page),
        ["Grizelda's Everything Shop", 'The Tipsy Anvil, the tavern', 'Down into the Delve (17 of 42 HP)'],
    )
    await page.screenshot('town')
    await page.press('j')
    await pause(300)
    const journal = await page.evaluate(
        `[...document.querySelectorAll('.viewport .entry')].map(entry => entry.innerText.replace(/\\s+/g, ' ').trim())`,
    )

    page.check(
        'the journal shows the to-hit and the armour saved under their earlier names',
        ['To hit 5', 'Armour class 12'].map(entry => journal.includes(entry)),
        [true, true],
    )
    await page.screenshot('journal')
}
