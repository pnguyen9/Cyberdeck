// Drives headless Chrome, or an Electron application, through the DevTools Protocol, without dependencies: what the browser checks share.
import { spawn } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

export const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))

/** `CHECKS_PORT_OFFSET` shifts every port, so that runs from several copies of the repository can share a machine. */
const PORT_OFFSET = Number(process.env.CHECKS_PORT_OFFSET ?? 0)

/** A port of the checks, shifted by the offset: each copy of the repository has ten, from `base`'s. */
export function portOf(base) {
    return base + PORT_OFFSET * 10
}

/** The middle of the element an expression gives, in the page's pixels. */
export function middleOfElement(page, expression) {
    return page.evaluate(`(() => {
    const rect = (${expression}).getBoundingClientRect()
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
  })()`)
}

/** The middle of the first element matching a selector. */
export function middleOf(page, selector) {
    return middleOfElement(page, `document.querySelector(${JSON.stringify(selector)})`)
}

const KEY_CODES = {
    Backspace: 8,
    Tab: 9,
    Enter: 13,
    Escape: 27,
    ' ': 32,
    PageDown: 34,
    End: 35,
    Home: 36,
    ArrowLeft: 37,
    ArrowUp: 38,
    ArrowRight: 39,
    ArrowDown: 40,
    Delete: 46,
    '?': 191,
}
/** `KeyboardEvent.code` of the keys that are neither letters nor named keys: the player reads codes. */
const PHYSICAL_CODES = { ' ': 'Space', '?': 'Slash' }

/** Waits for the first page of a DevTools endpoint and connects to it; null if none comes. */
async function connect(port, attempts) {
    let targets = []

    for (let attempt = 0; attempt < attempts && targets.length === 0; attempt++) {
        await pause(200)

        try {
            targets = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).filter(target => target.type === 'page')
        } catch {
            // The browser is still starting.
        }
    }

    if (targets.length === 0) {
        return null
    }
    const socket = new WebSocket(targets[0].webSocketDebuggerUrl)

    await new Promise(resolve => socket.addEventListener('open', resolve))
    let nextId = 1
    const pending = new Map()

    socket.addEventListener('message', event => {
        const message = JSON.parse(event.data)

        pending.get(message.id)?.(message)
    })
    const send = (method, params = {}) => new Promise(resolve => {
        const id = nextId++

        pending.set(id, resolve)
        socket.send(JSON.stringify({ id, method, params }))
    })

    await send('Page.enable')
    await send('DOM.enable')
    return { socket, send }
}

/** Whether a value read is the one expected, compared as JSON. */
const isSame = (actual, expected) => JSON.stringify(actual) === JSON.stringify(expected)

/** What a check does with a page, over a connection that restarting an application replaces. */
function createPage(outputDirectory, connection, stop) {
    const results = []
    const send = (method, params) => connection.send(method, params)
    const page = {
        send,
        results,
        evaluate: async expression =>
            (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value,
        check: (name, actual, expected) => {
            const isPassed = isSame(actual, expected)

            results.push(
                `${isPassed ? 'PASS' : 'FAIL'} ${name}: ${JSON.stringify(actual)}${isPassed ? '' : ` (expected ${JSON.stringify(expected)})`}`,
            )
        },
        /**
         * Checks a value the page is still settling: reads it again until it is the one expected or the
         * time runs out, then records the last value read.
         */
        checkSoon: async (name, read, expected, timeoutMilliseconds = 15000) => {
            let actual = await read()

            for (let waited = 0; waited < timeoutMilliseconds && !isSame(actual, expected); waited += 100) {
                await pause(100)
                actual = await read()
            }
            page.check(name, actual, expected)
        },
        navigate: async url => {
            await send('Page.navigate', { url })
            await pause(1500)
        },
        reload: async () => {
            await send('Page.reload')
            await pause(1500)
        },
        /** Whether an expression (a promise's value too) comes true within the time. */
        waitUntil: async (expression, timeoutMilliseconds = 15000) => {
            for (let waited = 0; waited < timeoutMilliseconds; waited += 100) {
                if (await page.evaluate(expression)) {
                    return true
                }
                await pause(100)
            }
            return false
        },
        /** Waits until an element matches, for pages still loading or reloading. */
        waitFor: async (selector, timeoutMilliseconds = 15000) => {
            if (await page.waitUntil(`!!document.querySelector(${JSON.stringify(selector)})`, timeoutMilliseconds)) {
                return true
            }
            throw new Error(`Nothing matches ${selector}`)
        },
        typeText: text => send('Input.insertText', { text }),
        /**
         * A key as the keyboard sends it, to the element that has the focus. `commands` are the editing
         * commands Chrome runs for the key, such as `undo`, which synthetic key events do not trigger.
         * `text`: the character the key types, for a key with a name: `\r` makes Enter click a focused button.
         */
        press: async (key, { ctrl = false, shift = false, alt = false, commands = [], text: typed } = {}) => {
            const modifiers = (alt ? 1 : 0) | (ctrl ? 2 : 0) | (shift ? 8 : 0)
            const windowsVirtualKeyCode = KEY_CODES[key] ?? key.toUpperCase().charCodeAt(0)
            const code = PHYSICAL_CODES[key] ?? (key.length === 1 ? `Key${key.toUpperCase()}` : key)
            const text = typed ?? (key.length === 1 && !ctrl ? key : undefined)

            await send('Input.dispatchKeyEvent', {
                type: 'keyDown',
                key,
                code,
                windowsVirtualKeyCode,
                modifiers,
                ...(text === undefined ? {} : { text }),
                ...(commands.length === 0 ? {} : { commands }),
            })
            await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode, modifiers })
            await pause(150)
        },
        /** Sizes the page as a screen of this many CSS pixels, each drawn with `scale` device pixels. */
        setViewport: (width, height, scale = 1) =>
            send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false }),
        resetViewport: () => send('Emulation.clearDeviceMetricsOverride'),
        /** Moves the mouse to the middle of an element, pressing nothing: the pointer hovers it. */
        hover: async selector => {
            const point = await middleOf(page, selector)

            await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x, y: point.y, button: 'none', clickCount: 0 })
        },
        /** Clicks the middle of an element with the mouse, as a real click: pointer capture and all. */
        clickAt: async selector => {
            const point = await middleOf(page, selector)

            for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
                await send('Input.dispatchMouseEvent', {
                    type,
                    x: point.x,
                    y: point.y,
                    button: type === 'mouseMoved' ? 'none' : 'left',
                    clickCount: type === 'mouseMoved' ? 0 : 1,
                })
            }
        },
        /** Drags an element onto another, by the events a mouse drag fires; `side` picks the half of the target dropped on. */
        drag: async (sourceSelector, targetSelector, side = 'before') => {
            await page.evaluate(`(() => {
        const source = document.querySelector(${JSON.stringify(sourceSelector)})
        const target = document.querySelector(${JSON.stringify(targetSelector)})
        const rect = target.getBoundingClientRect()
        const clientX = ${JSON.stringify(side)} === 'before' ? rect.left + 2 : rect.right - 2
        const dataTransfer = new DataTransfer()
        const fire = (element, type) => element.dispatchEvent(
          new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer, clientX, clientY: rect.top + 2 }),
        )
        fire(source, 'dragstart')
        fire(target, 'dragover')
        fire(target, 'drop')
        fire(source, 'dragend')
      })()`)
            await pause(300)
        },
        setFiles: async (selector, files) => {
            const { result: { root } } = await send('DOM.getDocument', { depth: -1 })
            const { result: { nodeId } } = await send('DOM.querySelector', { nodeId: root.nodeId, selector })

            await send('DOM.setFileInputFiles', { nodeId, files })
        },
        /** Sets a field as typing would, firing `input` or the event named. */
        setValue: (selector, value, eventName = 'input') => page.evaluate(`(() => {
      const field = document.querySelector(${JSON.stringify(selector)})
      field.value = ${JSON.stringify(value)}
      field.dispatchEvent(new Event(${JSON.stringify(eventName)}))
      return true
    })()`),
        clickButton: (text, selector = 'button') => page.evaluate(`(() => {
      const button = [...document.querySelectorAll(${JSON.stringify(selector)})]
        .find(candidate => candidate.textContent.trim() === ${JSON.stringify(text)})
      button?.click()
      return button !== undefined
    })()`),
        statusText: () =>
            page.evaluate(`document.querySelector('[role=status]')?.textContent ?? document.querySelector('[role=alert]')?.textContent ?? null`),
        /** Saves what the last link matching the selector offers to download, and returns its path. */
        saveDownload: async (fileName, selector = '.download') => {
            const base64 = await page.evaluate(`fetch([...document.querySelectorAll(${JSON.stringify(selector)})].at(-1).href)
        .then(response => response.arrayBuffer())
        .then(buffer => {
          const bytes = new Uint8Array(buffer)
          let text = ''
          for (let index = 0; index < bytes.length; index += 8192) text += String.fromCharCode(...bytes.subarray(index, index + 8192))
          return btoa(text)
        })`)
            const path = `${outputDirectory}/${fileName}`

            writeFileSync(path, Buffer.from(base64, 'base64'))
            return path
        },
        /** Starts noting the content security policy violations of the page, until it is left. */
        watchViolations: () => page.evaluate(`
      window.violations ??= []
      document.addEventListener(
        'securitypolicyviolation',
        event => window.violations.push(event.violatedDirective + ' ' + event.blockedURI),
      )
      true
    `),
        violations: () => page.evaluate(`JSON.stringify(window.violations ?? null)`),
        /** What the page shows inside `clip` ({ x, y, width, height }, in CSS pixels), as base64 PNG: to compare frames. */
        capture: async clip => (await send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 } })).result.data,
        screenshot: async name => {
            const { result } = await send('Page.captureScreenshot', { format: 'png' })

            writeFileSync(`${outputDirectory}/${name}.png`, Buffer.from(result.data, 'base64'))
        },
        close: async () => {
            writeFileSync(`${outputDirectory}/results.txt`, results.join('\n') + '\n')
            connection.socket.close()
            await stop()
        },
    }

    return page
}

/** Opens a page in a new Chrome with an empty profile, kept in the output folder of the check. */
export async function openBrowser(outputDirectory, port) {
    rmSync(`${outputDirectory}/profile`, { recursive: true, force: true })
    mkdirSync(outputDirectory, { recursive: true })
    const chrome = spawn(
        process.env.CHROME ?? 'google-chrome',
        [
            '--headless=new',
            `--remote-debugging-port=${port}`,
            '--window-size=1280,720',
            '--hide-scrollbars',
            '--mute-audio',
            `--user-data-dir=${outputDirectory}/profile`,
            'about:blank',
        ],
        { stdio: 'ignore' },
    )
    const connection = await connect(port, 50)

    if (connection === null) {
        chrome.kill()
        throw new Error(`Chrome did not answer on port ${port}`)
    }
    return createPage(outputDirectory, connection, async () => {
        chrome.kill()
    })
}

/** WebDriver's codes for the keys that are not characters, as BiDi wants them. */
const BIDI_KEYS = {
    Enter: '', Escape: '', Tab: '', Backspace: '', Delete: '', Home: '', End: '',
    ArrowLeft: '', ArrowUp: '', ArrowRight: '', ArrowDown: '', PageUp: '', PageDown: '',
    F2: '', F11: '',
}
const BIDI_MODIFIERS = [[1, ''], [2, ''], [8, '']]

/** A value BiDi sends back from the page, as JavaScript. */
function fromRemote(remote) {
    switch (remote?.type) {
        case 'undefined':
            return undefined
        case 'null':
            return null
        case 'number':
            return typeof remote.value === 'string' ? Number(remote.value) : remote.value
        case 'array':
        case 'set':
            return remote.value.map(fromRemote)
        case 'object':
        case 'map':
            return Object.fromEntries(remote.value.map(([key, value]) => [typeof key === 'string' ? key : fromRemote(key), fromRemote(value)]))
        case 'date':
            return remote.value
        default:
            return 'value' in (remote ?? {}) ? remote.value : undefined
    }
}

/**
 * Opens a page in a new headless Firefox with an empty profile, driven through WebDriver BiDi. Its
 * `send` takes the Chrome commands the page methods use and does each the Firefox way, so that every
 * check runs there unchanged, as long as it only uses those.
 */
export async function openFirefox(outputDirectory, port) {
    const profile = `${outputDirectory}/firefox-profile`

    rmSync(profile, { recursive: true, force: true })
    mkdirSync(profile, { recursive: true })
    writeFileSync(
        `${profile}/user.js`,
        ['browser.shell.checkDefaultBrowser', 'datareporting.policy.dataSubmissionEnabled', 'toolkit.telemetry.reportingpolicy.firstRun']
            .map(name => `user_pref("${name}", false);`)
            .concat('user_pref("media.volume_scale", "0.0");')
            .join('\n') + '\n',
    )
    const firefox = spawn(
        process.env.FIREFOX ?? 'firefox',
        ['--headless', `--remote-debugging-port=${port}`, '--profile', profile, 'about:blank'],
        { stdio: 'ignore' },
    )
    let socket = null

    for (let attempt = 0; attempt < 50 && socket === null; attempt++) {
        await pause(200)
        socket = await new Promise(resolve => {
            const candidate = new WebSocket(`ws://127.0.0.1:${port}/session`)

            candidate.addEventListener('open', () => resolve(candidate))
            candidate.addEventListener('error', () => resolve(null))
        })
    }

    if (socket === null) {
        firefox.kill()
        throw new Error(`Firefox did not answer on port ${port}`)
    }
    let nextId = 1
    const pending = new Map()

    socket.addEventListener('message', event => {
        const message = JSON.parse(event.data)

        pending.get(message.id)?.(message)
    })
    const bidi = (method, params = {}) => new Promise(resolve => {
        const id = nextId++

        pending.set(id, resolve)
        socket.send(JSON.stringify({ id, method, params }))
    })

    await bidi('session.new', { capabilities: {} })
    const context = (await bidi('browsingContext.getTree', {})).result.contexts[0].context

    await bidi('browsingContext.setViewport', { context, viewport: { width: 1280, height: 720 } })
    const evaluate = async expression => {
        const answer = await bidi('script.evaluate', { expression, target: { context }, awaitPromise: true })

        return answer.result?.type === 'exception' ? undefined : fromRemote(answer.result?.result)
    }
    const keyActions = (key, modifiers, type) => {
        const value = BIDI_KEYS[key] ?? key
        const held = BIDI_MODIFIERS.filter(([bit]) => (modifiers & bit) !== 0).map(([, code]) => code)

        return type === 'keyDown'
            ? [...held.map(code => ({ type: 'keyDown', value: code })), { type: 'keyDown', value }]
            : [{ type: 'keyUp', value }, ...held.reverse().map(code => ({ type: 'keyUp', value: code }))]
    }
    const send = async (method, params = {}) => {
        switch (method) {
            case 'Runtime.evaluate':
                return { result: { result: { value: await evaluate(params.expression) } } }
            case 'Page.navigate':
                return bidi('browsingContext.navigate', { context, url: params.url, wait: 'complete' })
            case 'Page.reload':
                return bidi('browsingContext.reload', { context, wait: 'complete' })
            case 'Input.insertText':
                await evaluate(`document.execCommand('insertText', false, ${JSON.stringify(params.text)})`)
                return {}
            case 'Input.dispatchKeyEvent':
                return bidi('input.performActions', {
                    context,
                    actions: [{ type: 'key', id: 'keyboard', actions: keyActions(params.key, params.modifiers ?? 0, params.type) }],
                })
            case 'Input.dispatchMouseEvent':
                return bidi('input.performActions', {
                    context,
                    actions: [
                        {
                            type: 'pointer',
                            id: 'mouse',
                            actions: [
                                { type: 'pointerMove', x: Math.round(params.x), y: Math.round(params.y) },
                                ...(params.type === 'mousePressed'
                                    ? [{ type: 'pointerDown', button: 0 }]
                                    : params.type === 'mouseReleased'
                                        ? [{ type: 'pointerUp', button: 0 }]
                                        : []),
                            ],
                        },
                    ],
                })
            case 'Emulation.setDeviceMetricsOverride':
                return bidi('browsingContext.setViewport', {
                    context,
                    viewport: { width: params.width, height: params.height },
                    devicePixelRatio: params.deviceScaleFactor,
                })
            case 'Emulation.clearDeviceMetricsOverride':
                return bidi('browsingContext.setViewport', { context, viewport: { width: 1280, height: 720 }, devicePixelRatio: null })
            case 'DOM.getDocument':
                return { result: { root: { nodeId: 'document' } } }
            case 'DOM.querySelector':
                return { result: { nodeId: params.selector } }
            case 'DOM.setFileInputFiles': {
                const found = await bidi('script.evaluate', {
                    expression: `document.querySelector(${JSON.stringify(params.nodeId)})`,
                    target: { context },
                    awaitPromise: false,
                    resultOwnership: 'root',
                })

                return bidi('input.setFiles', { context, element: { sharedId: found.result.result.sharedId }, files: params.files })
            }
            case 'Page.captureScreenshot': {
                const clip =
                    params.clip === undefined
                        ? undefined
                        : { type: 'box', x: params.clip.x, y: params.clip.y, width: params.clip.width, height: params.clip.height }
                const shot = await bidi('browsingContext.captureScreenshot', { context, ...(clip === undefined ? {} : { clip }) })

                return { result: { data: shot.result?.data } }
            }
            case 'Page.enable':
            case 'DOM.enable':
                return {}
            default:
                throw new Error(`${method} is not done in Firefox yet: see openFirefox in checks/harness.mjs`)
        }
    }

    return createPage(outputDirectory, { socket, send }, async () => {
        const exited = new Promise(resolve => firefox.once('exit', resolve))

        firefox.kill()
        await exited
    })
}

/**
 * Starts a built desktop application headless, with `home` as its home folder, where its settings
 * and documents land. `page.restart()` quits it and starts it again, as its user would.
 */
export async function openElectron(outputDirectory, port, { electron, appFolder, home }) {
    mkdirSync(outputDirectory, { recursive: true })
    mkdirSync(`${home}/Documents`, { recursive: true })
    mkdirSync(`${home}/.config`, { recursive: true })
    writeFileSync(`${home}/.config/user-dirs.dirs`, 'XDG_DOCUMENTS_DIR="$HOME/Documents"\n')
    // Inherited from VS Code's terminal, this setting would start Electron as plain Node.
    const environment = { ...process.env }

    delete environment.ELECTRON_RUN_AS_NODE
    let application = null
    const start = async () => {
        application = spawn(electron, [appFolder, '--ozone-platform=headless', '--mute-audio', `--remote-debugging-port=${port}`], {
            env: { ...environment, HOME: home, XDG_CONFIG_HOME: `${home}/.config`, XDG_DATA_HOME: `${home}/.local/share` },
            stdio: 'ignore',
        })
        const started = await connect(port, 75)

        if (started === null) {
            application.kill()
            throw new Error(`${appFolder} did not answer on port ${port}`)
        }
        await pause(1500)
        return started
    }
    const stop = async () => {
        if (application !== null && application.exitCode === null && application.signalCode === null) {
            const exited = new Promise(resolve => application.once('exit', resolve))

            application.kill()
            await exited
        }
    }
    const connection = { ...await start() }
    const page = createPage(outputDirectory, connection, stop)

    page.restart = async () => {
        connection.socket.close()
        await stop()
        Object.assign(connection, await start())
    }
    return page
}

/** How far each sprite's middle stands from its character's place, in stage pixels, within a pixel as 0. */
export function offCentre(page) {
    return page.evaluate(`(() => {
    const stage = document.querySelector('.viewport .stage').getBoundingClientRect()
    return Object.fromEntries([...document.querySelectorAll('.viewport .character')].map(character => {
      const sprite = character.querySelector('.sprite')
      const box = sprite.getBoundingClientRect()
      const offset = (box.left + box.width / 2 - stage.left) / stage.width * 1920 - parseFloat(character.style.left) / 100 * 1920
      return [sprite.getAttribute('alt').split(',')[0], Math.abs(offset) <= 1 ? 0 : Math.round(offset)]
    }))
  })()`)
}

/** Creates a project from the projects page, leaving its Import tab open. */
export async function createProject(page, url, name) {
    await page.navigate(url)
    await page.waitFor('.new-project .text-input')
    await page.evaluate(`document.querySelector('.new-project .text-input').focus()`)
    await page.typeText(name)
    await page.clickButton('Create')
    await page.waitFor('.import .source')
}

/** Creates a project from the projects page and imports a story into it, leaving the Import tab open. */
export async function createProjectWithStory(page, url, name, story) {
    await createProject(page, url, name)
    await page.evaluate(`document.querySelector('.import .source').focus()`)
    await page.typeText(story)
    await pause(500)
    await page.clickButton('Import', '.import-actions .button')
    await pause(800)
}

/** Creates a project holding the sample story Cyberdeck offers, leaving the story's level of the storyboard open. */
export async function createProjectWithSample(page, url, name) {
    await createProject(page, url, name)
    await page.clickButton('Use the sample story')
    await pause(400)
    await page.clickButton('Import', '.import-actions .button')
    await pause(800)
}

/** Exports the open project as a game from its Export tab, and returns the path of the archive. */
export async function exportGame(page, fileName) {
    await page.clickButton('Export', '.tab')
    await pause(300)
    await page.clickButton('Export', '.export .button')
    await page.waitFor('.export .download')
    return page.saveDownload(fileName, '.export .download')
}

/** Shows the story's level of the storyboard: every chapter and scene, the panel of the one focused. */
export async function showStory(page) {
    await page.clickButton('Storyboard', '.tab')
    await pause(300)

    if (await page.evaluate(`!!document.querySelector('.story-button')`)) {
        await page.evaluate(`document.querySelector('.story-button').click()`)
        await pause(300)
    }
    await page.waitFor('.story-level')
}

/** Opens the storyboard on a chapter: the one shown last, or from the story's level, the first. */
export async function openChapterBoard(page) {
    await page.clickButton('Storyboard', '.tab')
    await pause(300)

    if (await page.evaluate(`!!document.querySelector('.story-level')`)) {
        await page.evaluate(`document.querySelector('.story-level .inspector .button.primary').click()`)
        await pause(300)
    }
}

/** Focuses a chapter or scene of the story's level by its title, for its panel's actions. */
export async function focusStoryCard(page, title) {
    await page.evaluate(`[...document.querySelectorAll('.story-level .card')]
    .find(card => card.querySelector('.title')?.textContent.trim() === ${JSON.stringify(title)})
    ?.click()`)
    await pause(200)
}

/** Creates a profile on Datajack's first start, which opens the library. */
export async function createProfile(page, url, name) {
    await page.navigate(url)
    await page.waitFor('.new-profile .text-input')
    await newProfile(page, name)
}

/** Creates a profile from Datajack's profiles screen, which opens its library. */
export async function newProfile(page, name) {
    await page.evaluate(`document.querySelector('.new-profile .text-input').focus()`)
    await page.typeText(name)
    await pause(300)
    await page.evaluate(`document.querySelector('.new-profile button[type=submit]').click()`)
    await pause(800)
}

/** The games of Datajack's library, title and release, joined by commas. */
export function libraryGames(page) {
    return page.evaluate(`[...document.querySelectorAll('.games .card-name')].map(name => name.textContent.trim()).join()`)
}

/** Leaves the game or the preview played by its ← button, answering the question asked first, if one is. */
export async function leaveGame(page) {
    await page.evaluate(`document.querySelector('.leave-button')?.click()`)
    await pause(200)
    await page.evaluate(`document.querySelector('.leave-question .leave')?.click()`)
}

/**
 * In Datajack's library, unfolds the card of the game whose name starts with `name` (the first game
 * when none is named), showing its panel and buttons. A card already unfolded stays so.
 */
export async function openGame(page, name = '') {
    const isClicked = await page.evaluate(`(() => {
    const card = [...document.querySelectorAll('.games .game-card')]
      .find(candidate => candidate.querySelector('.card-name').textContent.trim().startsWith(${JSON.stringify(name)}))
    if (card?.getAttribute('aria-expanded') !== 'false') {
      return false
    }
    card.click()
    return true
  })()`)

    if (isClicked) {
        await page.waitFor('#game-panel')
    }
}

/**
 * On the Samples shelf of Datajack's library, adds the sample of that name and waits for the shelf to
 * report it installed or updated, the library listed again and the report focused; gives the report.
 */
export async function addSample(page, name) {
    await page.waitFor('.shelf .sample')
    await page.evaluate(`[...document.querySelectorAll('.shelf .sample')]
    .find(card => card.querySelector('h3').textContent === ${JSON.stringify(name)})
    .querySelector('button')
    .click()`)
    await page.waitUntil(`(() => {
    const report = document.querySelector('.shelf .sample [role=status]')
    return report?.textContent.includes(${JSON.stringify(name)}) && document.activeElement === report
  })()`)
    return page.evaluate(`document.querySelector('.shelf .sample [role=status]')?.textContent`)
}

/** From Datajack's library, back to the profiles screen. */
export async function switchProfile(page) {
    await page.evaluate(`document.querySelector('.profile-button').click()`)
    await pause(500)
}

/** On Datajack's profiles screen, opens the profile of that name (a PIN, if it has one, is then asked). */
export async function playProfile(page, name) {
    await page.evaluate(`[...document.querySelectorAll('.play-profile')]
    .find(button => button.querySelector('.profile-name').textContent === ${JSON.stringify(name)})
    .click()`)
    await pause(800)
}

/** From Datajack's library, opens the library of another profile, creating it when there is none of that name. */
export async function switchTo(page, name) {
    await switchProfile(page)
    const exists = await page.evaluate(
        `[...document.querySelectorAll('.profile-name')].some(element => element.textContent === ${JSON.stringify(name)})`,
    )

    if (exists) {
        await playProfile(page, name)
    } else {
        await newProfile(page, name)
    }
}

/** The hint of Datajack's PIN dialog, saying what the PIN is asked for; null while the dialog is closed. */
export function pinHint(page) {
    return page.evaluate(`document.querySelector('.pin-dialog #pin-hint')?.textContent.trim() ?? null`)
}

/** Types a PIN on the keyboard, in the field that has the focus, then sends it with Enter. */
export async function typePin(page, pin) {
    await page.typeText(pin)
    await pause(200)
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' })
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
    await pause(600)
}

/** On Datajack's profiles screen, clicks one of a profile's links, by its label: `Rename`, `Remove`… */
export async function profileAction(page, name, action) {
    await page.evaluate(`(() => {
    const profile = [...document.querySelectorAll('.profile')]
      .find(candidate => candidate.querySelector('.profile-name')?.textContent === ${JSON.stringify(name)})
    ;[...profile.querySelectorAll('.actions .link-button')].find(button => button.textContent.trim() === ${JSON.stringify(action)}).click()
  })()`)
    await pause(500)
}

/** On Datajack's profiles screen, asks to remove a profile: its confirmation shows, or its PIN is asked. */
export const askProfileRemoval = (page, name) => profileAction(page, name, 'Remove')

/** Adds a game archive to Datajack's library. */
export async function installGame(page, archivePath) {
    await page.setFiles('.add-button .file-input', [archivePath])
    await pause(2000)
}

/** What the player shows: the text of the page, `CHOICE` for options, the end screen's text, or `NONE`. */
export function shownStep(page) {
    // A choice on cards keeps the page asking it in the text box.
    return page.evaluate(`document.querySelector('.viewport .end-screen')?.innerText
    ?? (document.querySelector('.viewport .choice-menu.on-cards') ? 'CHOICE' : null)
    ?? document.querySelector('.viewport .text')?.textContent
    ?? (document.querySelector('.viewport .option') ? 'CHOICE' : 'NONE')`)
}

/** What the typewriter has shown of the page so far: the text box's runs not hidden yet. */
export function visibleText(page) {
    return page.evaluate(`[...document.querySelectorAll('.viewport .text span:not(.not-yet-shown)')].map(run => run.textContent).join('')`)
}

/** Presses Space in the player until the condition holds for what it shows, at most `limit` times. */
export async function advanceUntil(page, condition, limit = 20) {
    for (let press = 0; press < limit && !condition(await shownStep(page)); press++) {
        await page.press(' ')
    }
}

/** Clicks the option of the player's menu whose text holds `text`; 'missing' when there is none. */
export function pickOption(page, text) {
    return page.evaluate(`[...document.querySelectorAll('.viewport .option')]
    .find(option => option.textContent.includes(${JSON.stringify(text)}))
    ?.click() ?? 'missing'`)
}

/** Whether the player shows its end screen. */
export const isEnded = page => page.evaluate(`!!document.querySelector('.viewport .end-screen')`)

/** Presses Space in the player until a choice or the end screen, then waits for the options to take clicks. */
export async function playUntilStop(page) {
    for (let press = 0; press < 20; press++) {
        if (await shownStep(page) === 'CHOICE' || await isEnded(page)) {
            break
        }
        await page.press(' ')
    }
    await pause(500)
}

/** Imports Sakura Week into a new project, previews it and opens its map of every path. */
export async function openEveryPathMap(page, url) {
    await createProject(page, url, 'Sakura Week')
    await page.setValue('.import .source', readFileSync(new URL('../docs/sample/sakura-week/sakura-week.txt', import.meta.url), 'utf8'))
    await pause(1500)
    await page.clickButton('Import', '.import-actions .button')
    await pause(1500)
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport')
    await pause(2500)
    await page.clickButton('Map', '.viewport .quick-button')
    await page.waitFor('.map-screen')
    await pause(400)
    await page.clickButton('Every path', '.switch-button')
    await page.waitFor('.map-screen .node', 30000)
    await pause(1500)
}

/**
 * Makes "The Letter" in Cyberdeck, in a Chrome of its own: the sample story with the test assets and
 * Rooftop.svg as its cover, exported as a game. Returns the path of the archive.
 */
export async function exportSampleGame(outputDirectory, cyberdeckUrl, assets, port = portOf(9338)) {
    const browser = await openBrowser(outputDirectory, port)

    try {
        await createProjectWithSample(browser, cyberdeckUrl, 'The Letter')
        await browser.clickButton('Cast & files', '.tab')
        await browser.waitFor('.drop-zone .file-input')
        await browser.setFiles('.drop-zone .file-input', readdirSync(assets).map(fileName => `${assets}/${fileName}`))
        await pause(1000)
        await browser.clickButton('Details', '.tab')
        await browser.waitFor('.cover-actions input[type=file]')
        await browser.setFiles('.cover-actions input[type=file]', [`${assets}/Rooftop.svg`])
        await pause(800)
        return await exportGame(browser, 'The Letter 1.0.zip')
    } finally {
        await browser.close()
    }
}
