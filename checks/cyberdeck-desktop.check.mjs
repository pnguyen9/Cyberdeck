// Cyberdeck's desktop build: projects as folders in the documents folder, their files shown and
// previewed from there, kept across restarts, and deleted to the trash.
import { existsSync, readdirSync } from 'node:fs'
import { pause } from './harness.mjs'

export const app = 'cyberdeck-desktop'

export default async function check(page, { home, assets }) {
    const projectsFolder = `${home}/Documents/Cyberdeck`

    await page.checkSoon(
        'the projects screen says where projects are',
        () => page.evaluate(`document.querySelector('.folder code')?.textContent`),
        projectsFolder,
    )
    page.check(
        'and the version, without the note of a web host',
        await page.evaluate(`[
      document.querySelector('.about-app .version')?.textContent.startsWith('Cyberdeck '),
      document.querySelector('.may-erase') === null
    ]`),
        [true, true],
    )
    page.check(
        'the desktop build keeps no service worker',
        await page.evaluate(
            `navigator.serviceWorker === undefined ? 0 : navigator.serviceWorker.getRegistrations().then(list => list.length).catch(() => 0)`,
        ),
        0,
    )
    await page.clickButton('About', '.about-button')
    await pause(300)
    page.check(
        'its About panel says it runs as a desktop application',
        await page.evaluate(`[...document.querySelectorAll('.about-panel .runs p')].map(paragraph => paragraph.textContent)`),
        ['Desktop application.', 'Your data is kept in folders on this computer.'],
    )
    await page.screenshot('desktop-about')
    await page.clickButton('Close', '.about-panel button')
    await pause(200)
    await page.evaluate(`document.querySelector('.new-project .text-input').focus()`)
    await page.typeText('On disk')
    await page.clickButton('Create')
    await pause(1000)
    const projectIds = readdirSync(projectsFolder)

    page.check('a project is a folder named after its identifier', projectIds.length === 1 && /^[0-9a-f-]{36}$/.test(projectIds[0]), true)
    const projectFolder = `${projectsFolder}/${projectIds[0]}`

    page.check('holding project.json', existsSync(`${projectFolder}/project.json`), true)

    await page.clickButton('Use the sample story')
    await pause(400)
    await page.clickButton('Import', '.import-actions .button')
    await pause(1000)
    page.check('chapters are files in chapters/', readdirSync(`${projectFolder}/chapters`).length, 1)
    await page.clickButton('Cast & files', '.tab')
    await page.waitFor('.drop-zone .file-input')
    await page.setFiles('.drop-zone .file-input', readdirSync(assets).map(fileName => `${assets}/${fileName}`))
    await pause(1500)
    page.check('files are kept in assets/ under their identifier', readdirSync(`${projectFolder}/assets`).length >= 6, true)
    page.check(
        'and shown from there',
        await page.evaluate(`[...document.querySelectorAll('img.thumbnail')]
      .filter(image => image.src.startsWith('cyberdeck://app/project-assets/') && image.complete && image.naturalWidth > 0)
      .length >= 5`),
        true,
    )
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport .text')
    await pause(800)
    page.check(
        'the preview plays them',
        await page.evaluate(`[...document.querySelectorAll('.viewport .background img')]
      .some(picture => picture.src.includes('cyberdeck://app/project-assets/'))`),
        true,
    )
    await page.screenshot('desktop-preview')

    await page.restart()
    await page.checkSoon('the project is there after a restart', () => page.evaluate(`document.querySelector('.project-name')?.textContent`), 'On disk')
    await page.clickButton('Delete', '.link-button')
    await pause(200)
    page.check(
        'deleting says the folder goes to the trash',
        (await page.evaluate(`document.querySelector('.confirmation p')?.textContent`))?.includes('goes to the trash'),
        true,
    )
    await page.evaluate(`document.querySelector('.button.danger').click()`)
    await pause(1500)
    page.check('the folder leaves the projects', readdirSync(projectsFolder).length, 0)
    page.check('and is in the trash', existsSync(`${home}/.local/share/Trash/files/${projectIds[0]}/project.json`), true)
}
