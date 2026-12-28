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
