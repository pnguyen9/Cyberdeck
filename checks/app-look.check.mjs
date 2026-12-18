// The apps' own look: cyberpunk by default, a preset or a look of one's own, chosen with the keyboard
// as with the mouse and kept; the preview's stage, like Datajack's games, keeps its own.
import { createProfile, createProjectWithSample, pause } from './harness.mjs'

const rootVariable = name => `getComputedStyle(document.documentElement).getPropertyValue(${JSON.stringify(name)}).trim()`
const colourOf = (selector, property = 'color') =>
    `getComputedStyle(document.querySelector(${JSON.stringify(selector)}))[${JSON.stringify(property)}]`
/** Types a colour into the hex field `fieldExpression` gives, then leaves it, as a person would. */
const typeHex = (fieldExpression, value) => `(() => {
  const field = ${fieldExpression}
  field.value = ${JSON.stringify(value)}
  field.dispatchEvent(new Event('input'))
  field.dispatchEvent(new Event('change', { bubbles: true }))
})()`

async function cyberpunkByDefault(page, url) {
    await page.navigate(url)
    await page.waitFor('.page-header')
    page.check(
        'Cyberdeck is cyberpunk by default',
        await page.evaluate(`[document.documentElement.dataset.look, ${rootVariable('--look-accent')}, ${colourOf('h1')}]`),
        ['cyberpunk', '#9eeaff', 'rgb(158, 234, 255)'],
    )
    page.check(
        'as it always was',
        await page.evaluate(
            `[${colourOf('html', 'backgroundColor')}, ${colourOf('.button', 'borderTopColor')}, ${colourOf('.button', 'backgroundColor')}]`,
        ),
        ['rgb(11, 13, 18)', 'rgb(44, 52, 66)', 'rgb(17, 21, 29)'],
    )
    await page.screenshot('cyberdeck-default')
}

// With the keyboard: the button takes the focus, Space opens the setting, which holds the focus.
async function choosingWithTheKeyboard(page) {
    await page.evaluate(
        `[...document.querySelectorAll('.page-header .button')].find(button => button.textContent.trim() === 'Appearance').focus()`,
    )
    await page.press(' ')
    await page.waitFor('dialog.app-look[open]')
    page.check(
        'the setting opens over the screen, the focus in it',
        await page.evaluate(`document.querySelector('dialog.app-look').contains(document.activeElement)`),
        true,
    )
    page.check(
        'it says games keep their own look',
        await page.evaluate(`document.querySelector('dialog.app-look p').textContent.includes('A game keeps the look its author gave it')`),
        true,
    )
    page.check(
        'the current preset is pressed',
        await page.evaluate(`document.querySelector('.preset[aria-pressed=true]').dataset.preset`),
        'cyberpunk',
    )
    await page.evaluate(`document.querySelector('.preset[data-preset=paper]').focus()`)
    await page.press(' ')
    await page.checkSoon(
        'a preset changes the look at once',
        () => page.evaluate(`[document.documentElement.dataset.look, ${colourOf('h1')}, ${colourOf('html', 'backgroundColor')}]`),
        ['paper', 'rgb(26, 82, 150)', 'rgb(247, 244, 236)'],
    )
    await page.checkSoon(
        'its contrast is told',
        () => page.evaluate(`document.querySelector('.contrast')?.textContent.trim()`),
        'Contrast: text 14.4:1, titles 7.1:1. Borders 2:1.',
    )
    await page.screenshot('cyberdeck-paper-setting')
    await page.press('Escape')
    await pause(200)
    page.check('Escape closes it', await page.evaluate(`!!document.querySelector('dialog.app-look')`), false)
    await page.screenshot('cyberdeck-paper')
}

// In depth: a gradient, white text on it, the box keeping it readable, double borders, a monospaced font.
async function aLookInDepth(page) {
    await page.clickButton('Appearance', '.page-header .button')
    await page.waitFor('dialog.app-look[open]')
    await page.evaluate(`[...document.querySelectorAll('.app-look input[type=radio]')][1].click()`)
    await pause(100)
    const corners = ['#ff8a00', '#ffe066', '#e52e71', '#ffffff']

    for (const [index, corner] of corners.entries()) {
        await page.evaluate(typeHex(`document.querySelectorAll('.app-look .corners .hex')[${index}]`, corner))
    }
    const textField = `[...document.querySelectorAll('.app-look .colour-field')]
    .find(field => field.textContent.includes('Text colour'))
    .querySelector('.hex')`

    await page.evaluate(typeHex(textField, 'ffffff'))
    await page.checkSoon(
        'white text on a bright gradient is warned about',
        () => page.evaluate(`document.querySelector('.contrast')?.classList.contains('low')`),
        true,
    )
    await page.evaluate(`document.querySelector('.app-look input[type=checkbox]').click()`)
    // The box mends the white text; the titles keep this look's dark accent, which no box dark enough
    // for white text can make readable, so the warning stays.
    await page.checkSoon(
        'the box under the text, dark under white text, mends the text',
        () => page.evaluate(`Number(document.querySelector('.contrast')?.textContent.match(/text ([\\d.]+):1/)?.[1]) >= 4.5`),
        true,
    )
    page.check(
        'the titles too dark for the box are still warned about',
        await page.evaluate(`document.querySelector('.contrast').classList.contains('low')`),
        true,
    )
    await page.evaluate(typeHex(textField, '#2a1a10'))
    await page.checkSoon(
        'dark text on the light box reads',
        () => page.evaluate(`document.querySelector('.contrast')?.textContent.includes('hard to read for many people')`),
        false,
    )
    await page.evaluate(`(() => {
    const select = [...document.querySelectorAll('.app-look select')]
    select[0].value = 'mono'
    select[0].dispatchEvent(new Event('change'))
    select[1].value = 'double'
    select[1].dispatchEvent(new Event('change'))
  })()`)
    await page.checkSoon(
        "a look of one's own is no preset",
        () => page.evaluate(`[
      document.documentElement.dataset.look,
      [...document.querySelectorAll('.preset[aria-pressed=true]')].map(preset => preset.dataset.preset)
    ]`),
        ['custom', ['custom']],
    )
    page.check('on a bright background, the box is light', await page.evaluate(`${rootVariable('--look-scheme')}`), 'light')
    await page.screenshot('cyberdeck-gradient-setting')
    await page.evaluate(`document.querySelector('.look-footer .primary').click()`)
    await page.checkSoon(
        'the page lies in the box, its borders double',
        () => page.evaluate(`[
      ${colourOf('.editor-page', 'backgroundColor')} !== 'rgba(0, 0, 0, 0)',
      ${colourOf('.button', 'borderTopStyle')},
      ${colourOf('.editor-page', 'fontFamily')}.startsWith('ui-monospace')
    ]`),
        [true, 'double', true],
    )
    await page.screenshot('cyberdeck-gradient')
    // The look is written down once it rests (400 ms).
    await page.waitUntil(`JSON.parse(localStorage.getItem('cyberdeck:look') ?? 'null')?.borderKind === 'double'`)
    await page.reload()
    await page.waitFor('.page-header')
    page.check(
        'the look is kept',
        await page.evaluate(`[document.documentElement.dataset.look, JSON.parse(localStorage.getItem('cyberdeck:look')).borderKind]`),
        ['custom', 'double'],
    )
}

async function thePreviewKeepsTheStageLook(page, url) {
    // The preview plays as Datajack shows it: the stage keeps its own look.
    await createProjectWithSample(page, url, 'Looks')
    await page.screenshot('cyberdeck-editor')
    await page.evaluate(`[...document.querySelectorAll('.header-tools > .button.primary')]
    .find(button => button.textContent.trim().startsWith('Preview'))
    .click()`)
    await page.waitFor('.viewport .text')
    await pause(500)
    page.check(
        "the preview's stage keeps its look",
        await page.evaluate(`[
      ${colourOf('.viewport', 'backgroundColor')},
      ${colourOf('.viewport .text')},
      ${colourOf('.viewport .text', 'fontFamily')}.includes('monospace')
    ]`),
        ['rgb(0, 0, 0)', 'rgb(242, 244, 248)', false],
    )
    await page.screenshot('cyberdeck-preview')
}

// Datajack has its own, each profile's: before one is chosen, the last profile's shows.
async function datajackHasItsOwn(page, serve) {
    const datajack = await serve('datajack')

    await page.navigate(datajack)
    await page.waitFor('.profiles-header')
    page.check('Datajack keeps a look apart from Cyberdeck\'s', await page.evaluate(`document.documentElement.dataset.look`), 'cyberpunk')
    await createProfile(page, datajack, 'Pascal')
    await page.waitFor('.library')
    await page.clickButton('Appearance', '.header-tools .button')
    await page.waitFor('dialog.app-look[open]')
    await page.evaluate(`document.querySelector('.preset[data-preset=dusk]').click()`)
    // The look is written down once it rests (400 ms).
    await pause(600)
    page.check(
        'Datajack takes a preset',
        await page.evaluate(`[document.documentElement.dataset.look, JSON.parse(localStorage.getItem('datajack:look')).backgroundKind]`),
        ['dusk', 'gradient'],
    )
    await page.screenshot('datajack-dusk-setting')
    await page.press('Escape')
    await pause(200)
    await page.screenshot('datajack-dusk')
}

// The preset for children: a bright gradient, the text on a light box, its borders dashed.
async function thePresetForChildren(page) {
    await page.clickButton('Appearance', '.header-tools .button')
    await page.waitFor('dialog.app-look[open]')
    await page.evaluate(`document.querySelector('.preset[data-preset=playground]').click()`)
    await pause(600)
    page.check(
        'Datajack takes the preset for children',
        await page.evaluate(`[
      document.documentElement.dataset.look,
      ${rootVariable('--look-scheme')},
      JSON.parse(localStorage.getItem('datajack:look')).readableBox
    ]`),
        ['playground', 'light', true],
    )
    page.check(
        'its text and titles read',
        await page.evaluate(`document.querySelector('.contrast').textContent.trim()`),
        'Contrast: text 12.3:1, titles 7.1:1. Borders 4:1.',
    )
    await page.screenshot('datajack-playground-setting')
    await page.press('Escape')
    await pause(200)
    page.check(
        'the library lies in a light box, its borders dashed',
        await page.evaluate(`[${colourOf('.library', 'color')}, ${colourOf('.header-tools .button', 'borderTopStyle')}]`),
        ['rgb(29, 43, 100)', 'dashed'],
    )
    await page.screenshot('datajack-playground')
    await page.clickButton('Settings', '.header-tools .button')
    await page.waitFor('.settings-screen .overlay')
    page.check(
        "the player's settings, drawn as in a game, keep their look",
        await page.evaluate(`${colourOf('.settings-screen', 'backgroundColor')}`),
        'rgb(5, 7, 12)',
    )

    await page.press('Escape')
    await pause(200)
}

// Each profile its own look and language; the profiles screen shows the last profile's, without the setting.
async function eachProfileItsOwnLook(page) {
    const lookOf = () => page.evaluate(`[document.documentElement.dataset.look, document.documentElement.lang]`)

    await page.evaluate(`document.querySelector('.profile-button').click()`)
    await page.waitFor('.profiles-header')
    page.check(
        "the profiles screen shows the last profile's look, and does not change it",
        [
            await lookOf(),
            await page.evaluate(
                `[...document.querySelectorAll('.profiles-header .button')].some(button => button.textContent.trim() === 'Appearance')`,
            ),
        ],
        [['playground', 'en'], false],
    )
    await page.evaluate(`document.querySelector('.new-profile .text-input').focus()`)
    await page.typeText('Kim')
    await page.evaluate(`document.querySelector('.new-profile button[type=submit]').click()`)
    await page.waitFor('.library')
    page.check('a new profile starts from it', await lookOf(), ['playground', 'en'])
    await page.clickButton('Appearance', '.header-tools .button')
    await page.waitFor('dialog.app-look[open]')
    await page.evaluate(`document.querySelector('.preset[data-preset=dusk]').click()`)
    await page.press('Escape')
    await page.evaluate(`(() => {
    const select = document.querySelector('.header-tools select')
    select.value = 'fr'
    select.dispatchEvent(new Event('change'))
  })()`)
    await pause(600)
    page.check('and chooses its own', await lookOf(), ['dusk', 'fr'])

    await page.evaluate(`document.querySelector('.profile-button').click()`)
    await page.waitFor('.profiles-header')
    page.check('the profiles screen follows the last profile', await lookOf(), ['dusk', 'fr'])
    await page.evaluate(`[...document.querySelectorAll('.play-profile')].find(button => button.textContent.includes('Pascal')).click()`)
    await page.waitFor('.library')
    page.check('the other profile kept its own', await lookOf(), ['playground', 'en'])
    await page.reload()
    await page.waitFor('.library')
    page.check('and keeps it after a reload', await lookOf(), ['playground', 'en'])
    await page.evaluate(`document.querySelector('.profile-button').click()`)
    await page.waitFor('.profiles-header')
    page.check('the profiles screen now shows it', await lookOf(), ['playground', 'en'])
}

export default async function check(page, { url, serve }) {
    await cyberpunkByDefault(page, url)
    await choosingWithTheKeyboard(page)
    await aLookInDepth(page)
    await thePreviewKeepsTheStageLook(page, url)
    await datajackHasItsOwn(page, serve)
    await thePresetForChildren(page)
    await eachProfileItsOwnLook(page)
}
