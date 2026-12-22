// A free prologue of a sample rich in scenes and dungeons: the Candlewick Undercroft with an afterword chapter
// playing one of its scenes, exported with only that chapter. The Export tab says the game carries that scene alone
// and leaves the four dungeons out; the archive holds that scene and no dungeon, nor the pictures of the rest; Datajack
// plays it, the story going on after it in the chapter left out.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createProfile, createProject, exportGame, installGame, openGame, pause, shownStep } from './harness.mjs'

const sample = join(dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'sample', 'candlewick')
const AFTERWORD = ['# Afterword', '[play: Heavy purse]', 'The lane sleeps.'].join('\n')

export default async function check(page, { url, serve }) {
    await createProject(page, url, 'Candlewick')
    await page.setValue('.import .source', `${readFileSync(join(sample, 'candlewick.txt'), 'utf8')}\n\n${AFTERWORD}`)
    await pause(2500)
    await page.clickButton('Import', '.import-actions .button')
    await pause(2500)
    await page.clickButton('Cast & files', '.tab')
    await page.waitFor('.drop-zone .file-input')
    await page.setFiles('.drop-zone .file-input', [join(sample, 'candlewick-assets.zip')])
    await page.waitFor('.message[role=status]', 30000)
    await pause(500)

    await page.clickButton('Export', '.tab')
    await pause(300)
    await page.evaluate(`[...document.querySelectorAll('.export .chapters input[type=checkbox]')][0].click()`)
    await pause(300)
    page.check(
        'the Export tab says the game carries the one scene the afterword plays, and leaves the dungeons out',
        await page.evaluate(`[...document.querySelector('.export .chapters').closest('fieldset').querySelectorAll('p.muted')]
            .map(paragraph => paragraph.textContent.trim())`),
        [
            'The game carries 1 of the 126 scenes, the one played by the chapters ticked (Heavy purse).',
            'The dungeons Undercroft, Deep, Halls and Hive stay out of the game: no chapter ticked walks them.',
        ],
    )
    await page.screenshot('export-tab')
    const archive = await exportGame(page, 'afterword.zip')
    const paths = execFileSync('unzip', ['-Z1', archive], { encoding: 'utf8' }).trim().split('\n')
    const manifest = JSON.parse(execFileSync('unzip', ['-p', archive, 'game.json'], { encoding: 'utf8' }))

    page.check('the archive holds the one scene the afterword plays', paths.filter(path => path.startsWith('scenes/')).length, 1)
    page.check(
        'its manifest names the scenes and dungeons left out, in the format older players refuse, the project without dungeons',
        [manifest.archiveFormat, manifest.leftOut.sceneIds.length, manifest.leftOut.dungeonIds.length, manifest.project.dungeons.length],
        [2, 125, 4, 0],
    )
    page.check(
        'and none of the backgrounds, characters, music or sounds of the scenes and dungeons left out',
        paths.filter(path => /^assets\/(backgrounds|characters|music|sounds)\//.test(path)),
        [],
    )

    await createProfile(page, await serve('datajack'), 'Pascal')
    await installGame(page, archive)
    await openGame(page)
    await page.clickButton('Play', '.button')
    await page.waitFor('.viewport')
    await pause(800)
    page.check('the afterword plays', await shownStep(page), 'The lane sleeps.')

    for (let press = 0; press < 5 && !await page.evaluate(`!!document.querySelector('.viewport .end-screen')`); press++) {
        await page.press(' ')
        await pause(300)
    }
    await pause(500)
    page.check('and the story goes on in the chapter left out', (await shownStep(page))?.startsWith('To be continued'), true)
    await page.screenshot('to-be-continued')
}
