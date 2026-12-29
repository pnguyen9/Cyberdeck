import { pause } from './harness.mjs'

/** A phone of 844 × 390 CSS pixels, or of the size given, its longer side first, sideways or upright, whose screen is touched rather than pointed at. */
export async function emulatePhone(page, orientation, [long, short] = [844, 390]) {
    const isLandscape = orientation === 'landscape'

    await page.send('Emulation.setDeviceMetricsOverride', {
        width: isLandscape ? long : short,
        height: isLandscape ? short : long,
        deviceScaleFactor: 2,
        mobile: true,
        screenOrientation: isLandscape ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 },
    })
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    await page.send('Emulation.setEmulatedMedia', {
        features: [
            { name: 'hover', value: 'none' },
            { name: 'pointer', value: 'coarse' },
            { name: 'any-hover', value: 'none' },
            { name: 'any-pointer', value: 'coarse' },
        ],
    })
    await pause(400)
}

/** The parts of the screen that must not stand over one another, by name: an element each. The foes' cards belong over the view. */
const PARTS = {
    'gauges': '.viewport .gauges .corner',
    'map': '.viewport .corner-map',
    'cards': '.viewport .party:not(.foes) .card',
    'view': '.viewport .walk-frame',
    'menu': '.viewport .quick-button',
    'pad': '.viewport .walk-button',
    'text': '.viewport .textbox',
    'message': '.viewport .walk-message',
    'options': '.viewport .choice-menu .option',
}

/** The pairs of parts standing over one another by more than a pixel, and the parts reaching out of the screen. */
export function clashes(page) {
    return page.evaluate(`(() => {
    const parts = Object.entries(${JSON.stringify(PARTS)}).flatMap(([name, selector]) =>
      [...document.querySelectorAll(selector)].map(element => ({ name, box: element.getBoundingClientRect() })))
      .filter(({ box }) => box.width > 0 && box.height > 0)
    const over = (one, other) => Math.min(one.right, other.right) - Math.max(one.left, other.left) > 1
      && Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top) > 1
    const pairs = parts.flatMap((one, index) => parts.slice(index + 1).filter(other => over(one.box, other.box))
      .map(other => one.name + ' over ' + other.name))
    const outside = parts.filter(({ box }) => box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1)
      .map(({ name }) => name + ' outside')
    return [...new Set([...pairs, ...outside])]
  })()`)
}

/** The parts drawn, by name, so that one missing is not taken for one standing clear. */
export function drawnParts(page) {
    return page.evaluate(`Object.entries(${JSON.stringify(PARTS)}).filter(([, selector]) => document.querySelector(selector) !== null).map(([name]) => name)`)
}

export async function chooseSizes(page, interfaceSize, textSize) {
    await page.clickButton('Settings', '.viewport .quick-button')
    await pause(300)
    await page.clickButton('Accessibility', '.category-button')
    await pause(200)
    await page.clickButton(interfaceSize, '.overlay [aria-label="Interface size"] .choice-button')
    await page.clickButton(textSize, '.overlay [aria-label="Text size"] .choice-button')
    await pause(200)
    await page.evaluate(`document.querySelector('.overlay .close-button').click()`)
    await pause(500)
}

/** The elements whose words must fit in them. */
const FITTING = ['.walk-caption', '.textbox .text', '.option', '.street-sign', '.walk-button', '.quick-button']
    .map(selector => `.viewport ${selector}`).join(', ')

/**
 * The words reaching out of the box or the view that holds them by more than a pixel, and the words too wide or too high for
 * their own element, a place's name apart, which ends in an ellipsis.
 */
function overflows(page) {
    return page.evaluate(`(() => {
    const holders = [
      ['.walk-message', '.walk-caption, .walk-place-name, .walk-compass'],
      ['.walk-frame', '.street-sign'],
      ['.textbox', '.text'],
    ]
    const found = holders.flatMap(([holder, held]) => [...document.querySelectorAll('.viewport ' + holder)].flatMap(box => {
      const outer = box.getBoundingClientRect()
      return [...box.querySelectorAll(held)].filter(element => {
        const inner = element.getBoundingClientRect()
        return inner.left < outer.left - 1 || inner.right > outer.right + 1 || inner.top < outer.top - 1 || inner.bottom > outer.bottom + 1
      }).map(element => element.classList[0] + ' out of ' + holder)
    }))
    const cut = [...document.querySelectorAll(${JSON.stringify(FITTING)})]
      .filter(element => element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1)
      .map(element => element.className + ' cut')
    return [...new Set([...found, ...cut])]
  })()`)
}

const PERCENTS = ['100%', '125%', '150%']
/** Every interface size with every text size. */
const EVERY_SIZE = PERCENTS.flatMap(interfaceSize => PERCENTS.map(textSize => [interfaceSize, textSize]))

/** At each interface and text size given, the words reaching out of their box and the parts standing over one another, sizes without either left out. */
export async function troublesAtEverySize(page, name, sizes = EVERY_SIZE) {
    const found = {}

    for (const [interfaceSize, textSize] of sizes) {
        await chooseSizes(page, interfaceSize, textSize)
        const troubles = [...await overflows(page), ...await clashes(page)]

        if (troubles.length > 0) {
            found[`${interfaceSize}, text ${textSize}`] = troubles
        }
        await page.screenshot(`${name}-${interfaceSize.slice(0, -1)}-text-${textSize.slice(0, -1)}`)
    }
    return found
}
