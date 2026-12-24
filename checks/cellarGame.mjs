// A small dungeon game the walk checks share, written here with its pictures: Hollin Farm's yard turned past as a
// street, then a cellar of corridors and a 3 × 3 room walked square by square. Two views are drawn for it, the others
// composed from the stone wall set; a barrel stands in a corridor, a rusty key on its nail until taken; a door, a key that opens the iron door before the
// stairs out, a loose flagstone dropping the party further on, three rats fought on their cards, and a camp.
//
//   column  1 2 3 4 5 6 7
//   row 1   # # # # # # #
//   row 2   # S . . + C #
//   row 3   # . # # # K #
//   row 4   # R # X # . #
//   row 5   # P # L # B #
//   row 6   # . . . . . #
//   row 7   # # G # # # #
//   row 8   # . H . # # #
//   row 9   # . . . # # #
//   row 10  # . . . # # #
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createProfile, createProject, exportGame, installGame, openGame, pause } from './harness.mjs'
import { untilWalking } from './walking.mjs'

export const CELLAR_STORY = `[import: story en]

[style: Ending = gold, large, fade-in]

[decision: Key = Lost | Found]

[shown: Key]

[counter: Steps]
[counter: Linnet HP = 12]
[counter: Rats left = 3]

[dungeon: Cellar, walls of stone, map top right, named The cider cellar]
# # # # # # #
# S . . + C #
# . # # # K #
# R # X # . #
# P # L # B #
# . . . . . #
# # G # # # #
# . H . # # #
# . . . # # #
# . . . # # #
# # # # # # #
[end]
[at C: "Something has been gnawing the apple crates here. {Steps} steps from the stairs."]
[at K: play Old key, once, show rusty key only if Key is not Found]
[at R: play Rats, once]
[at P: play Loose flagstone, once]
[at L: door, locked until Key is Found]
[at X: way out = Stairs, shown on the map]
[at B: show barrel]
[at G: named The cider cellar]
[at H: named The apple store, "Someone has scratched a tally into the wall: forty marks, and an apple drawn beside them." when observed]
[every step: add Steps]
[view: Cellar 2,2 facing east = cellar-corridor]
[view: Cellar 4,6 facing north = iron-door]

# The cellar
[game mode]
Hollin Farm is quiet at dusk. Every morning the cider barrels stand a little emptier, and whatever drinks them lives in the cellar.
[loop]
[choice: Visit as a street of farmyard]
> The cellar door = Cellar
> The press house = Press
> The old well = Well
[if: Visit is Press]
Old Hollin looks up from the apple press. "Something down there is at my cider. Take the lantern, and mind the rats."
[else if: Visit is Well]
You lean over the old well. Far below, the water gives your lantern back to you.
[else]
[break]
[end]
[end]
[party: Linnet]
[gauge: Linnet HP / 12 on Linnet = HP]
You go down into the cellar with a lantern. The stairs up to the orchard are behind an iron door, and the iron door is locked.
[walk: Cellar from S facing east, menu Camp]
[party: none]
[if: Cellar is Stairs]
The iron door swings open on the stairs. You climb out into the orchard, lantern still burning.
[ending: Out into the orchard]
[end]

# Scene: Old key
[set: Key = Found]
An old iron key hangs on a nail, red with rust. You take it.

# Scene: Rats
[set: Rats left = 3]
[foes: Rat, Rat, Rat]
Something squeaks. Three rats scramble out of the dark, teeth bared.
[loop]
[choice: Action]
> Attack = Attack
> Wave the lantern = Scare
[if: Action is Scare]
You wave the lantern at them. The rats squeal and scatter into the dark.
[break]
[end]
[choice: Target on foes]
> Rat A = Rat A
> Rat B = Rat B
> Rat C = Rat C
> Back = Back [cancel]
[if: Target is not Back]
[if: Target is Rat A]
[flash: red on Rat A]
[foes: remove Rat A]
[else if: Target is Rat B]
[flash: red on Rat B]
[foes: remove Rat B]
[else]
[flash: red on Rat C]
[foes: remove Rat C]
[end]
[add: Rats left -1]
Your boot catches {Target}. It squeals and flees.
[if: Rats left < 1]
[break]
[end]
[shake: Linnet]
[add: Linnet HP -1]
A rat nips your ankle.
[end]
[end]
[foes: none]

# Scene: Camp
You set the lantern down on a flagstone and rest a moment.
[loop]
[choice: Camp menu]
> Party = Party
> Items = Items
> Look around = Look
> Close = Close [cancel]
[if: Camp menu is Party]
[check party]
[else if: Camp menu is Look]
[observe: otherwise "Nothing here but dust and the smell of old cider."]
[else if: Camp menu is Items]
[if: Key is Found]
A lantern, and an old iron key red with rust.
[else]
A lantern, burning low.
[end]
[else]
[break]
[end]
[end]

# Scene: Loose flagstone
A flagstone tips under your foot. You slide down a chute in the dark, and tumble out at the far end of the cellar.
[place party: Cellar 6,6 facing west]
`

const WIDTH = 1600
const HEIGHT = 900
/** How far the wall set's pieces reach, in squares: as far as the engine composes a view. */
const SIGHT = 3

/** A lane's cross-section at a depth, as the engine places a wall set's pieces: left, right, top, bottom. */
function section(depth, lane = 0) {
    const scale = 1 / (1 + depth * 0.85)
    const width = WIDTH * scale
    const left = WIDTH / 2 - width / 2 + lane * width

    return [left, left + width, HEIGHT / 2 * (1 - scale), HEIGHT / 2 * (1 + scale)]
}

const polygon = (points, fill) => `<polygon points="${points.map(([across, down]) => `${across.toFixed(1)},${down.toFixed(1)}`).join(' ')}" fill="${fill}"/>`
const fullStage = body => `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">${body}</svg>`
/** The cellar's dark ceiling above its stone floor, behind every view. */
const CEILING_AND_FLOOR = `<rect width="${WIDTH}" height="${HEIGHT / 2}" fill="#120d09"/>`
    + `<rect y="${HEIGHT / 2}" width="${WIDTH}" height="${HEIGHT / 2}" fill="#3b3128"/>`
const square = (size, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}</svg>`

function frontCorners(depth, lane) {
    const [left, right, top, bottom] = section(depth, lane)

    return [[left, top], [right, top], [right, bottom], [left, bottom]]
}

function leftSideCorners(depth, lane = 0) {
    const [nearLeft, , nearTop, nearBottom] = section(depth, lane)
    const [farLeft, , farTop, farBottom] = section(depth + 1, lane)

    return [[nearLeft, nearTop], [farLeft, farTop], [farLeft, farBottom], [nearLeft, nearBottom]]
}

/** A piece of stone wall, darker further away, with a door half its width standing on its foot for a door piece. */
function wallPiece(corners, depth, isDoor) {
    const shade = Math.round(0x6b * Math.max(0.25, 1 - depth * 0.2)).toString(16).padStart(2, '0')
    const [topLeft, topRight, bottomRight, bottomLeft] = corners
    const along = (start, end, share) => [start[0] + (end[0] - start[0]) * share, start[1] + (end[1] - start[1]) * share]
    const footLeft = along(bottomLeft, bottomRight, 0.25)
    const footRight = along(bottomLeft, bottomRight, 0.75)
    const door = [along(along(topLeft, topRight, 0.25), footLeft, 0.25), along(along(topLeft, topRight, 0.75), footRight, 0.25), footRight, footLeft]

    return fullStage(polygon(corners, `#${shade}${shade}${shade}`) + (isDoor ? polygon(door, '#7a4a24') : ''))
}

/** The wall set `stone`, its left-hand and middle pieces, walls and doors alike: the engine mirrors them for the right. */
function stonePieces() {
    const pieces = { 'stone-backdrop.svg': fullStage(CEILING_AND_FLOOR) }

    for (const [prefix, isDoor] of [['', false], ['door-', true]]) {
        for (let depth = 1; depth <= SIGHT; depth++) {
            pieces[`stone-${prefix}front-${String(depth)}.svg`] = wallPiece(frontCorners(depth, 0), depth, isDoor)
            pieces[`stone-${prefix}front-left-${String(depth)}.svg`] = wallPiece(frontCorners(depth, -1), depth, isDoor)

            if (depth >= 2) {
                pieces[`stone-${prefix}front-far-left-${String(depth)}.svg`] = wallPiece(frontCorners(depth, -2), depth, isDoor)
            }
        }

        for (let depth = 0; depth < SIGHT; depth++) {
            pieces[`stone-${prefix}left-${String(depth)}.svg`] = wallPiece(leftSideCorners(depth), depth + 0.5, isDoor)

            if (depth >= 1) {
                pieces[`stone-${prefix}far-left-${String(depth)}.svg`] = wallPiece(leftSideCorners(depth, -1), depth + 0.5, isDoor)
            }
        }
    }
    return pieces
}

/** A view drawn whole: the dark ceiling and the stone floor, and what stands ahead. */
const drawnView = ahead => fullStage(CEILING_AND_FLOOR + ahead)
/** A building of the farmyard at dusk, on its cobbles. */
const building = (wall, roof) => fullStage(`<rect width="${WIDTH}" height="${HEIGHT}" fill="#1b2340"/>`
    + `<rect y="760" width="${WIDTH}" height="140" fill="#3a3632"/>`
    + `<polygon points="360,300 800,110 1240,300" fill="${roof}"/><rect x="400" y="300" width="800" height="460" fill="${wall}"/>`)

/** Every picture of the game, by file name. */
function pictures() {
    return {
        'cellar-corridor.svg': drawnView(polygon(frontCorners(3, 0), '#7a4a24')),
        'iron-door.svg': drawnView(polygon(frontCorners(1, 0), '#55606b')),
        'farmyard-press.svg': building('#8a8178', '#4d3a2c'),
        'farmyard-well.svg': building('#6f6a63', '#5a2e24'),
        'barrel.svg': '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="450" viewBox="0 0 400 450">'
            + '<path d="M90 120 Q60 280 90 440 L310 440 Q340 280 310 120 Z" fill="#7a4a24"/>'
            // A drip of cider that never stops: a picture moving by itself.
            + '<circle cx="200" cy="300" r="6" fill="#c98a3a"><animate attributeName="cy" values="300;430" dur="1.2s" repeatCount="indefinite"/>'
            + '</circle></svg>',
        'rat.svg': square(400, '<ellipse cx="200" cy="270" rx="110" ry="85" fill="#6d6a68"/><circle cx="160" cy="170" r="65" fill="#7b7876"/>'),
        'linnet.svg': square(
            400,
            '<path d="M60 400 Q65 260 190 250 Q300 255 320 400 Z" fill="#5b6f8c"/><ellipse cx="190" cy="170" rx="72" ry="84" fill="#d9a77c"/>',
        ),
        ...stonePieces(),
    }
}

/** Writes the game's pictures into `folder`, and gives their paths. */
function writePictures(folder) {
    mkdirSync(folder, { recursive: true })
    return Object.entries(pictures()).map(([fileName, content]) => {
        const path = join(folder, fileName)

        writeFileSync(path, content)
        return path
    })
}

/**
 * Makes the Cellar as a project of Cyberdeck, its story imported and its pictures written into `folder` and added,
 * leaving its Cast & files tab open.
 */
async function createCellarProject(page, cyberdeckUrl, folder) {
    await createProject(page, cyberdeckUrl, 'Cellar')
    await page.setValue('.import .source', CELLAR_STORY)
    await pause(800)
    await page.clickButton('Import', '.import-actions .button')
    await pause(1200)
    await page.clickButton('Cast & files', '.tab')
    await page.waitFor('.drop-zone .file-input')
    await page.setFiles('.drop-zone .file-input', writePictures(join(folder, 'cellar-pictures')))
    await pause(1500)
}

/** Starts the open project's preview, then plays on until the walk shows. */
export async function previewUntilWalking(page) {
    await page.clickButton('Preview ▶', '.button')
    await page.waitFor('.viewport .text')
    await pause(600)
    await untilWalking(page)
}

/** Makes the Cellar in Cyberdeck and previews it until the walk shows. */
export async function previewCellar(page, cyberdeckUrl, folder) {
    await createCellarProject(page, cyberdeckUrl, folder)
    await previewUntilWalking(page)
}

/** Opens the Cellar made earlier from Cyberdeck's projects page. */
export async function openCellarProject(page, cyberdeckUrl) {
    await page.navigate(cyberdeckUrl)
    await page.waitFor('.open-project')
    await page.evaluate(`[...document.querySelectorAll('.open-project')]
  .find(button => button.querySelector('.project-name').textContent === 'Cellar')
  .click()`)
    await page.waitFor('.tab')
    await pause(800)
}

/**
 * Makes the Cellar in Cyberdeck and exports it as a game, creates the profile Pascal in Datajack and adds the game to
 * its library, then plays it to its first page.
 */
export async function playCellar(page, { serve, output }) {
    await createCellarProject(page, await serve('cyberdeck'), output)
    const archive = await exportGame(page, 'Cellar 1.0.zip')

    await createProfile(page, await serve('datajack'), 'Pascal')
    await installGame(page, archive)
    await openGame(page, 'Cellar')
    await page.clickButton('Play', '.button')
    await page.waitFor('.viewport .text')
    await pause(600)
}
