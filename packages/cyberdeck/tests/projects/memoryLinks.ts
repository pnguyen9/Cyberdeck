import type { DownloadLinks } from '../../src/projects/session/preparedDownload'

/** Links handed out as numbered addresses, with the files they hold while not let go of. */
export function memoryLinks() {
    const files = new Map<string, Uint8Array<ArrayBuffer> | string>()
    let linkCount = 0
    const links: DownloadLinks = {
        create: content => {
            linkCount++
            const url = `link:${String(linkCount)}`

            files.set(url, content)
            return { url, byteSize: content.length }
        },
        revoke: url => files.delete(url),
    }

    return { links, files }
}
