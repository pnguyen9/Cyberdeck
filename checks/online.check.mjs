// Both applications online, as GitHub Pages serves them: the site of `npm run pages` under /Cyberdeck/,
// each application's version and About panel, the note that a browser may erase what a site keeps,
// storage names apart, the service worker keeping each application offline, a new version offered and
// taken. Also: no service worker on the development server, nor in the double-click build.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, extname, join, normalize } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createProfile, createProject, pause, portOf } from './harness.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const site = join(root, 'site')
const PORT = portOf(4179)

/** The site's build writes each application's dist/ folder, as a desktop build does: run.mjs keeps them apart. */
export const writesBuilds = true
const MEDIA_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.webmanifest': 'application/manifest+json',
    '.json': 'application/json',
    '.md': 'text/markdown',
    '.webp': 'image/webp',
    '.jpg': 'image/jpeg',
}

/** A static host like GitHub Pages: the site under /Cyberdeck/, folders answered by their index.html. */
function startHost() {
    const server = createServer((request, response) => {
        const path = decodeURIComponent(new URL(request.url, 'http://host').pathname)

        if (!path.startsWith('/Cyberdeck/')) {
            response.writeHead(404).end()
            return
        }
        const relativePath = normalize(path.slice('/Cyberdeck/'.length))
        const file = join(site, relativePath.endsWith('/') || relativePath === '.' ? join(relativePath, 'index.html') : relativePath)

        if (!file.startsWith(site)) {
            response.writeHead(404).end()
            return
        }

        try {
            const body = readFileSync(file)

            response.writeHead(200, { 'Content-Type': MEDIA_TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'max-age=600' })
            response.end(body)
        } catch {
            response.writeHead(404).end()
        }
    })

    return new Promise(resolve => server.listen(PORT, '127.0.0.1', () => resolve(server)))
}

// The development server: the version and the note, but no service worker, whose files would go stale.
async function developmentServer(page, url, version) {
    await page.navigate(url)
    await page.waitFor('.about-app')
    page.check(
        'the development server shows the version',
        await page.evaluate(`document.querySelector('.about-app .version')?.textContent`),
        `Cyberdeck ${version}`,
    )
    page.check(
        'and registers no service worker',
        await page.evaluate(`navigator.serviceWorker.getRegistrations().then(list => list.length)`),
        0,
    )
}

async function siteRootAndGuide(page, siteUrl) {
    await page.navigate(siteUrl)
    await page.waitFor('.about-app')
    page.check('the site\'s root sends players to Datajack', await page.evaluate(`location.pathname`), '/Cyberdeck/datajack/')
    await page.navigate(`${siteUrl}guide/`)
    page.check('the guide is online', await page.evaluate(`document.title`), 'Cyberdeck Guide')
}

// Cyberdeck, from its folder: relative paths, its version, the note, its service worker.
async function cyberdeckUnderItsFolder(page, siteUrl, version) {
    await page.navigate(`${siteUrl}cyberdeck/`)
    await page.watchViolations()
    page.check('Cyberdeck opens under a folder', await page.waitFor('.about-app'), true)
    page.check(
        'with its version',
        await page.evaluate(`document.querySelector('.about-app .version')?.textContent`),
        `Cyberdeck ${version}`,
    )
    page.check(
        'saying a browser may erase its data, and to back up',
        await page.evaluate(`document.querySelector('.may-erase')?.textContent`),
        'Your browser may erase this app’s data. Safari does so after about seven days without a visit, unless the app is installed. Keep a backup of each project (“Back up”, at the top of the project).',
    )
    page.check(
        'in a note to read, its first sentence in bold',
        await page.evaluate(`(() => {
    const note = document.querySelector('.may-erase')
    const style = getComputedStyle(note)
    return [
      parseFloat(style.fontSize) >= 14,
      style.borderTopStyle !== 'none',
      note.querySelector('strong')?.textContent.startsWith('Your browser may erase'),
    ]
  })()`),
        [true, true, true],
    )
    page.check(
        'its manifest is linked',
        await page.evaluate(`fetch(document.querySelector('link[rel=manifest]').href)
    .then(response => response.json())
    .then(manifest => [manifest.name, manifest.start_url, manifest.icons.length])`),
        ['Cyberdeck', './', 4],
    )
    page.check(
        'its service worker takes the page’s folder',
        await page.waitUntil(`navigator.serviceWorker.ready.then(registration => registration.active !== null)`),
        true,
    )
    page.check(
        'scoped to the folder',
        await page.evaluate(`navigator.serviceWorker.getRegistration().then(registration => new URL(registration.scope).pathname)`),
        '/Cyberdeck/cyberdeck/',
    )
    await page.screenshot('cyberdeck')
}

async function cyberdeckAboutPanel(page, version) {
    await page.clickButton('About', '.about-button')
    await pause(300)
    page.check(
        'the About panel gives the version and how it runs',
        await page.evaluate(`[...document.querySelectorAll('.about-panel p')].slice(0, 3).map(paragraph => paragraph.textContent)`),
        [`Version ${version}`, 'Web page.', 'Your data stays in this browser, on this device.'],
    )
    page.check(
        'a web page tells how to install it, and to do so from an ordinary window',
        await page.evaluate(
            `[...document.querySelectorAll('.about-panel .install :is(p, li)')].map(line => line.textContent.split(':')[0].split('.')[0])`,
        ),
        [
            'You can install it as an app, with a window of its own',
            'Chrome or Edge',
            'Android',
            'iPhone or iPad',
            'Firefox on a computer can’t install web pages',
            'Install it from a normal window, not a private one',
        ],
    )
    page.check(
        'the license and the links, which say they open a new tab',
        await page.evaluate(`[...document.querySelectorAll('.about-panel a')].map(link => link.textContent + ' ' + link.href)`),
        [
            'MIT License(new tab) https://github.com/pnguyen9/Cyberdeck/blob/main/LICENSE',
            'Guide(new tab) https://pnguyen9.github.io/Cyberdeck/guide/',
            'Source code and downloads (GitHub)(new tab) https://github.com/pnguyen9/Cyberdeck',
        ],
    )
    page.check(
        'the panel is a modal dialog named by its title, with the focus',
        await page.evaluate(`(() => {
    const panel = document.querySelector('.about-panel')
    return [
      panel.matches(':modal'),
      document.getElementById(panel.getAttribute('aria-labelledby'))?.textContent,
      panel.contains(document.activeElement),
    ]
  })()`),
        [true, 'About Cyberdeck', true],
    )
    await page.screenshot('about')
    await page.press('Escape')
    await pause(200)
    page.check(
        'Escape closes it, the focus back on its button',
        await page.evaluate(`[document.querySelector('.about-panel') === null, document.activeElement?.classList.contains('about-button')]`),
        [true, true],
    )
    await page.clickButton('About', '.about-button')
    await pause(300)
    const clickAt = async (pageX, pageY) => {
        for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
            await page.send('Input.dispatchMouseEvent', {
                type,
                x: pageX,
                y: pageY,
                button: type === 'mouseMoved' ? 'none' : 'left',
                clickCount: type === 'mouseMoved' ? 0 : 1,
            })
        }
        await pause(200)
    }
    const box = await page.evaluate(`(() => {
  const rect = document.querySelector('.about-panel').getBoundingClientRect()
  return { left: rect.left, top: rect.top, bottom: rect.bottom }
})()`)

    await clickAt(box.left + 6, box.bottom - 6)
    page.check('a click on its padding keeps it open', await page.evaluate(`document.querySelector('.about-panel') !== null`), true)
    await clickAt(Math.max(2, box.left - 10), box.top + 20)
    page.check('a click on the shade around it closes it', await page.evaluate(`document.querySelector('.about-panel') === null`), true)
}

async function cyberdeckProjectAndStorage(page, siteUrl) {
    page.check('Cyberdeck broke no rule of its security policy', await page.violations(), '[]')
    await createProject(page, `${siteUrl}cyberdeck/`, 'Online story')
    page.check('a project is made online', await page.evaluate(`!!document.querySelector('.import .source')`), true)
    // Datajack, which the site's root opened first, keeps its own beside them: its library, read at start.
    page.check(
        'Cyberdeck’s storage names keep its prefix',
        await page.evaluate(`(async () => [
    ...Object.keys(localStorage).filter(key => !key.startsWith('cyberdeck:') && !key.startsWith('datajack:')),
    ...(await indexedDB.databases())
      .map(database => database.name)
      .filter(name => !name.startsWith('cyberdeck') && !name.startsWith('datajack')),
  ])()`),
        [],
    )
}

// Datajack beside it on the same site.
async function datajackBesideIt(page, siteUrl, version) {
    await createProfile(page, `${siteUrl}datajack/`, 'Pascal')
    await page.watchViolations()
    page.check(
        'Datajack opens under its folder, its library with its version',
        await page.evaluate(`document.querySelector('.library .about-app .version')?.textContent`),
        `Datajack ${version}`,
    )
    await page.clickButton('About', '.about-button')
    await pause(300)
    page.check(
        'its About panel, for players, links to nothing on the web, where it updates itself',
        await page.evaluate(
            `[document.querySelectorAll('.about-panel a').length, [...document.querySelectorAll('.about-panel p')].at(-1)?.textContent]`,
        ),
        [0, 'Under the MIT License. Anyone can use it, change it and share it, for anything, as long as they keep its license notice.'],
    )
    await page.press('Escape')
    await pause(200)
    page.check(
        'saying to export the profile to a file',
        (await page.evaluate(`document.querySelector('.may-erase')?.textContent`))?.endsWith(
            'Export your profile now and then (Export to a file, on the profiles screen): one file keeps your games, saves and progress.',
        ),
        true,
    )
    page.check(
        'its service worker is its own',
        await page.waitUntil(`navigator.serviceWorker.getRegistration().then(registration =>
    registration?.active !== null && new URL(registration.scope).pathname === '/Cyberdeck/datajack/')`),
        true,
    )
    page.check(
        'each application keeps its files in its own cache',
        await page.evaluate(`caches.keys().then(names => names.map(name => name.replace(/-[0-9a-f]{12}$/, '')).sort())`),
        [`cyberdeck-${version}`, `datajack-${version}`],
    )
    page.check(
        'storage names stay apart on the shared site',
        await page.evaluate(`(async () => {
    const keys = Object.keys(localStorage)
    const databases = (await indexedDB.databases()).map(database => database.name).sort()
    return [
      keys.every(key => key.startsWith('cyberdeck:') || key.startsWith('datajack:')),
      keys.some(key => key.startsWith('datajack:')),
      databases,
    ]
  })()`),
        [true, true, ['cyberdeck-projects', 'datajack-library']],
    )
    page.check('nor Datajack, its service worker running', await page.violations(), '[]')
    await page.screenshot('datajack')
}

async function bothOffline(page, siteUrl) {
    await page.navigate(`${siteUrl}cyberdeck/`)
    page.check('offline, Cyberdeck opens from its service worker', await page.waitFor('.projects'), true)
    page.check('with its project', await page.evaluate(`document.querySelector('.project-name')?.textContent`), 'Online story')
    await page.navigate(`${siteUrl}datajack/`)
    page.check('offline, Datajack opens too', await page.waitFor('.library'), true)
    await page.screenshot('datajack-offline')
}

async function newVersionOffered(page, siteUrl, version) {
    await page.navigate(`${siteUrl}cyberdeck/`)
    page.check('a new version is offered', await page.waitFor('.new-version', 20000), true)
    page.check(
        'in words',
        await page.evaluate(`document.querySelector('.new-version span')?.textContent`),
        'A new version of Cyberdeck is online.',
    )
    page.check(
        'at the top of the first screen, in its flow, first to the keyboard',
        await page.evaluate(`(() => {
    const offer = document.querySelector('.new-version')
    return [
      getComputedStyle(offer).position,
      offer.getBoundingClientRect().top < document.querySelector('h1').getBoundingClientRect().top,
      document.querySelector('button') === offer.querySelector('button'),
    ]
  })()`),
        ['static', true, true],
    )
    await page.screenshot('new-version')
    await page.clickButton('Reload', '.new-version button')
    await pause(2500)
    await page.waitFor('.about-app')
    page.check('Reload takes it, without offering it again', await page.evaluate(`document.querySelector('.new-version') === null`), true)
    page.check(
        'its cache replaces the older one, Datajack’s untouched',
        await page.evaluate(`caches.keys().then(names => names.map(name => name.replace(/-[0-9a-f]{12}/, '')).sort())`),
        [`cyberdeck-${version}-next`, `datajack-${version}`],
    )
}

// The double-click build: no manifest, no service worker, no note, and it says how it runs.
async function doubleClickBuild(page) {
    execFileSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--mode', 'file'], {
        cwd: join(root, 'packages', 'cyberdeck'),
        stdio: 'ignore',
    })
    await page.navigate(pathToFileURL(join(root, 'packages', 'cyberdeck', 'dist-file', 'index.html')).href)
    page.check('the double-click build opens', await page.waitFor('.about-app'), true)
    page.check('without a manifest', await page.evaluate(`document.querySelector('link[rel=manifest]') === null`), true)
    page.check('nor the note of a web host', await page.evaluate(`document.querySelector('.may-erase') === null`), true)
    await page.clickButton('About', '.about-button')
    await pause(300)
    page.check(
        'it says it runs as files',
        await page.evaluate(`[...document.querySelectorAll('.about-panel .runs p')].map(paragraph => paragraph.textContent)`),
        ['Opened from files, in the browser.', 'Your data stays in this browser, on this computer.'],
    )
    page.check('with no install help', await page.evaluate(`document.querySelector('.about-panel .install') === null`), true)
    await page.screenshot('files-about')
}

export default async function check(page, { url }) {
    const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version

    await developmentServer(page, url, version)

    execFileSync(process.execPath, [join(root, 'scripts', 'pagesSite.mjs')], { cwd: root, stdio: 'ignore' })
    let host = await startHost()
    const siteUrl = `http://127.0.0.1:${PORT}/Cyberdeck/`

    try {
        await siteRootAndGuide(page, siteUrl)
        await cyberdeckUnderItsFolder(page, siteUrl, version)
        await cyberdeckAboutPanel(page, version)
        await cyberdeckProjectAndStorage(page, siteUrl)
        await datajackBesideIt(page, siteUrl, version)

        // Offline: the host gone, both still open, with what they keep.
        await new Promise(resolve => host.close(resolve))
        host.closeAllConnections?.()
        await bothOffline(page, siteUrl)

        // A new version online: offered, and taken on Reload.
        const workerPath = join(site, 'cyberdeck', 'sw.js')
        const worker = readFileSync(workerPath, 'utf8')
        const cacheName = /const CACHE_NAME = "([^"]+)"/.exec(worker)[1]

        writeFileSync(workerPath, worker.replace(`const CACHE_NAME = "${cacheName}"`, `const CACHE_NAME = "${cacheName}-next"`))
        host = await startHost()
        await newVersionOffered(page, siteUrl, version)
    } finally {
        await new Promise(resolve => host.close(resolve))
        host.closeAllConnections?.()
    }

    await doubleClickBuild(page)
}
