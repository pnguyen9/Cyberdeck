// The lane of the Candlewick Undercroft at every interface and text size, in a window and on a phone held sideways: the
// message box holds its words, the building's sign stays in the view, and nothing stands over anything else.
import { addSample, createProfile } from './harness.mjs'
import { CANDLEWICK, face, startAtStreet } from './candlewickGame.mjs'
import { drawnParts, emulatePhone, troublesAtEverySize } from './phone.mjs'

export const app = 'datajack'

export default async function check(page, { url }) {
    await createProfile(page, url, 'Pascal')
    await addSample(page, CANDLEWICK)
    await startAtStreet(page)
    await face(page, 'The undercroft door')
    page.check('the message box shows under the street', (await drawnParts(page)).includes('message'), true)
    page.check('along the street, everything holds its words and stands clear, at any size', await troublesAtEverySize(page, 'street'), {})
    await emulatePhone(page, 'landscape')
    page.check('on a phone too', await troublesAtEverySize(page, 'phone'), {})
}
