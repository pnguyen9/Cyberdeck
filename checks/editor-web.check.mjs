// The editor end to end: projects, import, problems, cast and files, details, chapters, preview,
// reload, partial export, backup and restore; then the partial export installed in Datajack.
import { readdirSync } from 'node:fs'
import { createProfile, createProject, focusStoryCard, installGame, openGame, pause, showStory, shownStep } from './harness.mjs'

const titlesShown = `[...document.querySelectorAll('.story-level .chapter:not(.scene) .title')].map(title => title.textContent).join(' | ')`

/** Reads the story's chapters and acts on them. */
function storyChapters(page) {
    const chapterTitles = () => page.evaluate(titlesShown)
    /** Clicks an action of the story's panel for the chapter of that title. */
    const chapterAction = async (title, label) => {
        await focusStoryCard(page, title)
        await page.evaluate(`[...document.querySelectorAll('.story-level .inspector .button')]
      .find(button => button.textContent.trim().startsWith(${JSON.stringify(label)}))
      .click()`)
    }

    return { chapterTitles, chapterAction }
}

async function startsOnTheProjects(page, url) {
    await page.navigate(url)
    await page.waitFor('.new-project')
    // The list says it is empty once the projects are read, a moment after the screen shows.
    page.check(
        'Cyberdeck starts on the projects',
        await page.waitUntil(`[...document.querySelectorAll('.muted')].some(line => line.textContent.startsWith('No project yet'))`, 4000),
        true,
    )
    await createProject(page, url, 'The Letter')
    await page.watchViolations()
    page.check(
        'a new project opens on the import',
        await page.evaluate(`document.querySelector('.tab.current')?.textContent.trim()`),
        'Import',
    )
}

/** Rename from the keyboard: the focus goes into the name field, Escape cancels, and the focus comes back to Rename. */
async function renamingFromTheKeyboard(page) {
    const focused = () => page.evaluate(`(() => {
    const element = document.activeElement
    const isRenameField = element?.matches('.rename input') ?? false
    const selected = isRenameField ? element.value.slice(element.selectionStart, element.selectionEnd) : null

    return isRenameField ? 'name field, selected: ' + selected : element?.textContent.trim() ?? null
  })()`)
    const title = () => page.evaluate(`document.querySelector('.title-row h1')?.firstChild.textContent.trim() ?? null`)

    await page.evaluate(`document.querySelector('.title-row h1 .link-button').focus()`)
    await page.press('Enter', { text: '\r' })
    await pause(200)
    page.check('Rename puts the focus in the name field, its text selected', await focused(), 'name field, selected: The Letter')
    await page.press('Escape')
    await pause(200)
    page.check('Escape cancels the renaming, the focus back on Rename', [await title(), await focused()], ['The Letter', 'Rename'])
    await page.press('Enter', { text: '\r' })
    await pause(200)
    await page.typeText('The Night Letter')
    await page.press('Enter', { text: '\r' })
    await page.checkSoon('Enter renames, the focus back on Rename', async () => [await title(), await focused()], ['The Night Letter', 'Rename'])
    await page.press('Enter', { text: '\r' })
    await pause(200)
    await page.typeText('The Letter')
    await page.press('Enter', { text: '\r' })
    await page.checkSoon('and the project takes its name again', title, 'The Letter')
}

async function importingChapters(page, { chapterTitles }) {
    await page.clickButton('Use the sample story')
    await page.checkSoon(
        'the import summarises the text',
        async () => (await page.evaluate(`[...document.querySelectorAll('.import p.muted')].map(paragraph => paragraph.textContent).join()`))?.includes(
            '1 chapter (Chapter 1 — The Letter)',
        ),
        true,
    )
    await page.waitFor('.import-actions .button:not([disabled])')
    await page.clickButton('Import', '.import-actions .button')
    await page.checkSoon('importing reports the chapters', page.statusText, 'Imported 1 chapter: Chapter 1 — The Letter.')
    await page.checkSoon('and shows the story, its chapters as cards', chapterTitles, 'Chapter 1 — The Letter')
    await page.checkSoon(
        'a chapter tells where it came from',
        async () => (await page.evaluate(`document.querySelector('.story-level .inspector')?.textContent`))?.includes('Imported on'),
        true,
    )

    await page.clickButton('Import', '.tab')
    await page.waitFor('.import .source')
    await page.setValue(
        '.source',
        [
            '# Chapter 2 — The Rooftop',
            '[bg: rooftop]',
            '[enter: marie]',
            '— Marie: Here again.',
            '[if: Answer is Truth]',
            'She smiled.',
            '[end]',
        ].join('\n'),
    )
    // The summary names the chapter once the text is read, a moment after it changes.
    await page.waitUntil(`[...document.querySelectorAll('.import p.muted')].some(paragraph => paragraph.textContent.includes('Chapter 2 — The Rooftop'))`)
    page.check('a second chapter knows the names of the first', await page.evaluate(`document.querySelectorAll('.problems li').length`), 0)
    await page.clickButton('Import', '.import-actions .button')
    await page.checkSoon('two chapters now', chapterTitles, 'Chapter 1 — The Letter | Chapter 2 — The Rooftop')
}

async function importProblems(page) {
    await page.clickButton('Import', '.tab')
    await page.waitFor('.import .source')
    await page.setValue('.source', '[if: Mood is Happy]\nHello.\n[end]')
    await page.checkSoon(
        'errors are listed',
        async () => (await page.evaluate(`document.querySelector('.problems li.error')?.textContent`))?.startsWith('Line 1'),
        true,
    )
    page.check(
        'importing waits for them to be fixed',
        await page.evaluate(
            `[...document.querySelectorAll('.import-actions .button')].find(button => button.textContent.trim() === 'Import').disabled`,
        ),
        true,
    )
    await page.setValue('.source', '')
}

async function castAndFiles(page, assets) {
    await page.clickButton('Cast & files', '.tab')
    await page.waitFor('.drop-zone .file-input')
    await page.setFiles('.drop-zone .file-input', readdirSync(assets).map(fileName => `${assets}/${fileName}`))
    // The status appears once every file is stored.
    await page.waitFor('.message[role=status]', 30000)
    const castReport = await page.statusText()

    page.check(
        'files go to the entries named like them',
        castReport?.includes('Marie-Smile.svg → Marie, smile') && castReport?.includes('Rooftop.svg → Background rooftop'),
        true,
    )
    // The sample story names no sound: the test knock is one more file of no entry.
    page.check('files of no entry are reported', castReport?.includes('Not used, no entry of that name: door.wav and street.svg.'), true)
    await page.checkSoon(
        'thumbnails show the files',
        () => page.evaluate(`[...document.querySelectorAll('img.thumbnail')].filter(image => image.complete && image.naturalWidth > 0).length >= 5`),
        true,
    )
    await page.setValue('.drawn-facing select', 'right', 'change')
    await pause(400)
    await page.screenshot('editor-cast')
}

async function detailsAndCover(page, assets) {
    await page.clickButton('Details', '.tab')
    await page.waitFor('.details textarea')
    await page.setValue('.details textarea', 'An empty classroom, a letter, and a choice.', 'input')
    await page.setValue('.details textarea', 'An empty classroom, a letter, and a choice.', 'change')
    await pause(400)
    await page.setFiles('.cover-actions input[type=file]', [`${assets}/Rooftop.svg`])
    await page.checkSoon(
        'the cover is shown',
        () => page.evaluate(
            `(() => { const image = document.querySelector('.cover img'); return image !== null && image.complete && image.naturalWidth > 0 })()`,
        ),
        true,
    )
}

async function movingAndPreviewingChapters(page, { chapterTitles, chapterAction }) {
    await showStory(page)
    await focusStoryCard(page, 'Chapter 2 — The Rooftop')
    await page.press('ArrowLeft', { ctrl: true, shift: true })
    await page.checkSoon('a chapter moves as a card does', chapterTitles, 'Chapter 2 — The Rooftop | Chapter 1 — The Letter')
    await page.press('ArrowRight', { ctrl: true, shift: true })
    await page.waitUntil(`${titlesShown} === 'Chapter 1 — The Letter | Chapter 2 — The Rooftop'`)
    await chapterAction('Chapter 2 — The Rooftop', 'Preview from here')
    await page.waitFor('.viewport .text')
    await page.checkSoon('previewing from a chapter plays it', () => shownStep(page), 'Here again.')
    await page.checkSoon(
        'with the background given',
        () => page.evaluate(`[...document.querySelectorAll('.viewport .background img')].some(picture => picture.src.includes('blob:'))`),
        true,
    )
    await page.screenshot('editor-preview')
    await page.evaluate(`document.querySelector('.leave-button').click()`)
    await page.checkSoon(
        'leaving the preview comes back to the same tab',
        () => page.evaluate(`document.querySelector('.tab.current')?.textContent.trim()`),
        'Storyboard',
    )
    page.check('no content security violation', await page.violations(), '[]')
}

async function keptAfterAReload(page, { chapterTitles }) {
    await page.reload()
    await page.waitFor('.open-project')
    page.check(
        'the project is listed after a reload',
        await page.evaluate(`document.querySelector('.project-name')?.textContent`),
        'The Letter',
    )
    await page.evaluate(`document.querySelector('.open-project').click()`)
    await page.waitFor('.chapter')
    page.check('its chapters are kept', await chapterTitles(), 'Chapter 1 — The Letter | Chapter 2 — The Rooftop')
    await page.clickButton('Cast & files', '.tab')
    await page.checkSoon('its files are kept', () => page.evaluate(`document.querySelectorAll('.present').length >= 6`), true)
    page.check('and the way a sprite is drawn', await page.evaluate(`document.querySelector('.drawn-facing select').value`), 'right')
}

/** Exports the second chapter alone, and returns the saved archive. */
async function partialExport(page) {
    await page.clickButton('Export', '.tab')
    await page.waitFor('.export .chapters input[type=checkbox]')
    await page.evaluate(`document.querySelector('.export .chapters input[type=checkbox]').click()`)
    await page.checkSoon(
        'leaving a chapter out asks what players see of it, by default only how many',
        () => page.evaluate(`[...document.querySelectorAll('.export .left-out label')]
      .map(label => (label.querySelector('input').checked ? '● ' : '○ ') + label.textContent.trim())`),
        [
            '○ Their titles, shown as missing chapters',
            '● Only how many there are, nothing of what they hold',
            '○ Nothing: their game seems whole, for a story still being written or kept a mystery',
        ],
    )
    await page.clickButton('Export', '.export .button')
    await page.waitFor('.export .download')
    page.check(
        'exporting some chapters names them',
        await page.evaluate(`document.querySelector('.export .download')?.getAttribute('download')`),
        'The Letter 1.0 - Chapter 2 — The Rooftop.zip',
    )
    return page.saveDownload('update.zip', '.export .download')
}

async function backupAndRestore(page, { chapterTitles }) {
    await page.clickButton('Back up')
    await page.waitFor('.backup .download')
    page.check(
        'a backup is offered',
        await page.evaluate(`document.querySelector('.backup .download')?.getAttribute('download')`),
        'The Letter backup.zip',
    )
    const backup = await page.saveDownload('backup.zip', '.backup .download')

    await page.clickButton('← Projects')
    await pause(800)
    await page.clickButton('Delete', '.link-button')
    await pause(200)
    await page.clickButton('Delete', '.button')
    await page.checkSoon(
        'deleting empties the list',
        async () => (await page.evaluate(`document.querySelector('.muted')?.textContent`))?.startsWith('No project yet'),
        true,
    )
    await page.setFiles('.file-button input[type=file]', [backup])
    await page.checkSoon('restoring a backup reports it', page.statusText, 'The Letter was restored.')
    await page.evaluate(`document.querySelector('.open-project').click()`)
    await page.waitFor('.chapter')
    page.check('the restored project has its chapters', await chapterTitles(), 'Chapter 1 — The Letter | Chapter 2 — The Rooftop')
}

async function partialExportInDatajack(page, serve, archive) {
    await createProfile(page, await serve('datajack'), 'Pascal')
    await installGame(page, archive)
    await openGame(page)
    await page.checkSoon('Datajack installs the update', page.statusText, 'The Letter 1.0 installed.')
    await page.checkSoon(
        'and counts the chapter it lacks, without naming it',
        () => page.evaluate(`document.querySelector('.chapters')?.textContent.trim()`),
        '1 of 2 chapters',
    )
    await page.screenshot('datajack-partial')
}

export default async function check(page, { url, assets, serve }) {
    const chapters = storyChapters(page)

    await startsOnTheProjects(page, url)
    await renamingFromTheKeyboard(page)
    await importingChapters(page, chapters)
    await importProblems(page)
    await castAndFiles(page, assets)
    await detailsAndCover(page, assets)
    await movingAndPreviewingChapters(page, chapters)
    await keptAfterAReload(page, chapters)
    const archive = await partialExport(page)

    await backupAndRestore(page, chapters)
    await partialExportInDatajack(page, serve, archive)
}
