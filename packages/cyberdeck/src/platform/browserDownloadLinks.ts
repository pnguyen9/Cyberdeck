import type { DownloadLinks } from '../projects/session/preparedDownload'

/** Files made in the page as the browser offers them: object URLs over blobs, text written as UTF-8. */
export const browserDownloadLinks: DownloadLinks = {
    create: (content, mediaType) => {
        const blob = new Blob([content], { type: mediaType })

        return { url: URL.createObjectURL(blob), byteSize: blob.size }
    },
    revoke: url => URL.revokeObjectURL(url),
}
