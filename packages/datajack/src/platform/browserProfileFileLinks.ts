import type { ProfileFileLinks } from '../profiles/useProfileExport'

/** Profile files as the browser offers them to save: object URLs over zip blobs. */
export const browserProfileFileLinks: ProfileFileLinks = {
    urlOf: bytes => URL.createObjectURL(new Blob([bytes], { type: 'application/zip' })),
    free: url => URL.revokeObjectURL(url),
}
