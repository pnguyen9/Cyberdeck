import type { PictureMeasurer } from '../projects/editorSurroundings'

/** A picture's size as the browser reads it from its file, without drawing it. Null for a file that it cannot read. */
export const browserPictureSize: PictureMeasurer = bytes => {
    const url = URL.createObjectURL(new Blob([bytes]))
    const image = new Image()

    return new Promise(resolve => {
        const answer = (size: Awaited<ReturnType<PictureMeasurer>>) => {
            URL.revokeObjectURL(url)
            resolve(size)
        }

        image.onload = () => {
            answer({ width: image.naturalWidth, height: image.naturalHeight })
        }
        image.onerror = () => {
            answer(null)
        }
        image.src = url
    })
}
