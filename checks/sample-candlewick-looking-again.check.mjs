// The Candlewick Undercroft sample played in Datajack for what lies on its floors: in the first floor's room, the trail
// of wax drips runs east whichever way the party faces, and Look around at camp tells where it leads.
import { addSample, createProfile, pause } from './harness.mjs'
import { viewLayers } from './walking.mjs'
import { CANDLEWICK, enterUndercroft, lookAround, startAtStreet, walk } from './candlewickGame.mjs'

export const app = 'datajack'

export default async function check(page, { url }) {
    await createProfile(page, url, 'Pascal')
    await addSample(page, CANDLEWICK)
    const seen = await startAtStreet(page)

    await enterUndercroft(page, seen)
    // South to the room's door, opened, then into its doorway.
    await walk(page, ['ArrowUp', 'ArrowUp', 'ArrowLeft', 'ArrowUp', 'ArrowUp'], seen)
    await pause(600)
    page.check(
        'the trail of wax lies on the floor past the door, drawn from its file',
        (await viewLayers(page)).filter(layer => layer.includes('standing')),
        ['floor standing 1 0'],
    )
    await page.screenshot('trail-from-door')
    await walk(page, ['ArrowUp'], seen)

    for (const facing of ['east', 'south', 'west', 'north']) {
        await pause(600)
        await page.screenshot(`trail-facing-${facing}`)
        await page.press('ArrowRight')
        await pause(500)
    }
    page.check(
        'looking around tells where the trail leads',
        (await lookAround(page, seen)).startsWith('Garran kneels, knees creaking, by a trail of wax drips'),
        true,
    )
}
