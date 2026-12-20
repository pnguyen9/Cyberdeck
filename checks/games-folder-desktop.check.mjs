// The games folder of Datajack's desktop build: the archives in it install when a profile opens and when the player
// asks; a changed file installs again, a game the player removed stays out and is listed until installed again, and
// removing a game that came from the folder offers to move its file to the trash. What a profile took is remembered
// after a restart.
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { createProjectWithStory, exportGame, libraryGames, newProfile, openBrowser, openGame, pause, portOf } from './harness.mjs'

export const app = 'datajack-desktop'

/** Exports three small games from the editor, and a second export of one, which differs from the first by its date. */
async function exportGames(outputDirectory, cyberdeckUrl) {
    const browser = await openBrowser(outputDirectory, portOf(9338))
    const exportOne = async name => {
        await createProjectWithStory(browser, cyberdeckUrl, name, `# Start\n${name} grows by the wall.`)
        return exportGame(browser, `${name}.zip`)
    }

    try {
        const fern = await exportOne('Fern')
        const reed = await exportOne('Reed')
        const moss = await exportOne('Moss')

        await pause(1100)
        await browser.clickButton('Export', '.export .button')
        await pause(800)
        return { fern, reed, moss, newMoss: await browser.saveDownload('Moss 2.zip', '.export .download') }
    } finally {
        await browser.close()
    }
}

export default async function check(page, { home, output, serve }) {
    const archives = await exportGames(`${output}/cyberdeck`, await serve('cyberdeck'))
    const gamesFolder = `${home}/.config/Datajack/Games`
    const problemText = () => page.evaluate(`document.querySelector('.library [role=alert]')?.textContent.trim() ?? null`)
    const removedText = () => page.evaluate(`[...document.querySelectorAll('.removed-game span')].map(line => line.textContent.trim())`)
    const remove = async name => {
        await openGame(page, name)
        await page.clickButton('Remove', '.link-button')
        await pause(200)
        await page.evaluate(`document.querySelector('.game .confirmation .button.danger').click()`)
        await pause(1000)
    }

    mkdirSync(gamesFolder, { recursive: true })
    copyFileSync(archives.moss, `${gamesFolder}/Moss.zip`)
    copyFileSync(archives.reed, `${gamesFolder}/Reed.zip`)
    await newProfile(page, 'Pascal')
    await pause(1500)
    page.check(
        'a profile opening its library installs the games of the folder',
        [await libraryGames(page), await page.statusText()],
        ['Moss 1.0,Reed 1.0', '2 games installed from the games folders.'],
    )

    await remove('Reed')
    page.check(
        'removing a game that came from the player\'s folder offers to move its file to the trash',
        await page.evaluate(`document.querySelector('.trash-question p')?.textContent.trim()`),
        'Reed came from your games folder. Move its file to the trash too?',
    )
    await page.clickButton('Keep the file', '.trash-question .button')
    await pause(300)
    page.check('keeping it leaves the file', existsSync(`${gamesFolder}/Reed.zip`), true)

    copyFileSync(archives.fern, `${gamesFolder}/Fern.zip`)
    copyFileSync(archives.newMoss, `${gamesFolder}/Moss.zip`)
    writeFileSync(`${gamesFolder}/Broken.zip`, 'not a game')
    await page.clickButton('Look for new games', '.look-button')
    await pause(2500)
    page.check(
        'looking again installs the new game and the changed one, and names the file that is no game',
        [await libraryGames(page), await page.statusText(), await problemText()],
        ['Fern 1.0,Moss 1.0', '2 games installed from the games folders.', 'This file of the games folders couldn’t be installed: Broken.zip.'],
    )
    page.check('the game removed stays out, listed', await removedText(), ['Reed is in the games folders, but you removed it.'])
    await page.evaluate('window.scrollTo(0, 0)')
    await page.screenshot('games-folder')

    await page.restart()
    await pause(1500)
    page.check(
        'after a restart, the profile takes nothing it already has, and still lists the game removed',
        [await libraryGames(page), await page.evaluate(`document.querySelector('.library [role=status]')?.textContent ?? null`), await removedText()],
        ['Fern 1.0,Moss 1.0', null, ['Reed is in the games folders, but you removed it.']],
    )

    await page.clickButton('Install again', '.install-again')
    await pause(1500)
    page.check('Install again brings it back', [await libraryGames(page), await removedText()], ['Fern 1.0,Moss 1.0,Reed 1.0', []])

    await remove('Reed')
    await page.clickButton('Move to the trash', '.trash-question .button')
    await pause(800)
    page.check(
        'moving its file to the trash takes it out of the folder',
        [existsSync(`${gamesFolder}/Reed.zip`), await page.statusText(), await removedText()],
        [false, 'The file of Reed was moved to the trash.', []],
    )
}
