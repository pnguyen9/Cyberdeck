// Slides in the preview start and end beyond the stage's side at every depth: near, middle and far
// characters at 10 % and 90 %, each sliding across the whole stage, from the side farther from it and
// out to that side, are drawn wholly off the stage at the slide's start and at its end. A slide goes
// the stage's width and half the sprite's, so each one's nearer edge is as far beyond the stage's side
// as the character stands from the other side: 192 pixels.
import { mkdirSync, writeFileSync } from 'node:fs'
import { createProjectWithStory, pause } from './harness.mjs'

/** Each character, where it stands and at which depth; one on the left slides from the right, one on the right from the left. */
const CHARACTERS = [
    { name: 'nella', x: 10, depth: 'near' },
    { name: 'nora', x: 90, depth: 'near' },
    { name: 'mila', x: 10, depth: 'middle' },
    { name: 'maud', x: 90, depth: 'middle' },
    { name: 'fanny', x: 10, depth: 'far' },
    { name: 'flora', x: 90, depth: 'far' },
]
const farSide = character => (character.x < 50 ? 'right' : 'left')
const SLIDE = '4s'

const STORY = [
    CHARACTERS.map(character => `[enter: ${character.name} ${character.x}% ${character.depth} slide-from-${farSide(character)} ${SLIDE}]`).join(' '),
    'They slide in.',
    CHARACTERS.map(character => `[exit: ${character.name} slide-to-${farSide(character)} ${SLIDE}]`).join(' '),
    'They slide out.',
].join('\n')

/** A sprite as wide as a full-body one may be drawn: 800 pixels. */
const WIDE_SPRITE = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="960">
  <rect x="0" y="0" width="800" height="960" fill="#3d5a80"/>
</svg>`

/**
 * Each character's sprite with its slide paused at `progress` of its time: how far beyond the stage's left
 * or right side its nearer edge is drawn, in stage pixels; negative while part of it is on the stage.
 */
function slideGaps(page, progress) {
    return page.evaluate(`(() => {
    const stage = document.querySelector('.viewport .stage').getBoundingClientRect()
    const toStage = value => Math.round((value - stage.left) / stage.width * 1920)
    return Object.fromEntries([...document.querySelectorAll('.viewport .character')].map(character => {
      const slide = character.getAnimations().find(animation => animation.effect.getKeyframes().some(keyframe => keyframe.transform !== undefined))
      if (slide !== undefined) {
        slide.pause()
        slide.currentTime = slide.effect.getTiming().duration * ${progress}
      }
      const box = character.querySelector('.sprite').getBoundingClientRect()
      const [left, right] = [toStage(box.left), toStage(box.right)]
      return [character.querySelector('.sprite').getAttribute('alt').split(',')[0], Math.max(-right, left - 1920)]
    }))
  })()`)
}

const fullyOff = Object.fromEntries(CHARACTERS.map(character => [character.name, 192]))

export default async function check(page, { url, output }) {
    const files = `${output}/sprites`

    mkdirSync(files, { recursive: true })
    CHARACTERS.forEach(character => { writeFileSync(`${files}/${character.name}.svg`, WIDE_SPRITE) })

    await createProjectWithStory(page, url, 'Slides', STORY)
    page.check('the import accepts the slides', await page.evaluate(`document.querySelectorAll('.problems li').length`), 0)
    await page.clickButton('Cast & files', '.tab')
    await page.waitFor('.drop-zone .file-input')
    await page.setFiles('.drop-zone .file-input', CHARACTERS.map(character => `${files}/${character.name}.svg`))
    await page.waitFor('.message[role=status]', 30000)
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport .character .sprite')
    await pause(300)

    const entering = await slideGaps(page, 0)

    page.check('at the start of a slide in, every sprite is wholly off the stage', entering, fullyOff)
    await page.evaluate(`document.querySelectorAll('.viewport .character')
    .forEach(character => character.getAnimations().forEach(animation => animation.finish()))`)
    await pause(300)
    await page.press(' ')
    await page.waitFor('.viewport .character .sprite')
    await pause(300)

    const leaving = await slideGaps(page, 0.999)

    page.check('at the end of a slide out, every sprite is wholly off the stage', leaving, fullyOff)
}
