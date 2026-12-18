import { safeFileName as fileNameFor } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { onScopeDispose, shallowRef } from 'vue'
import { messagesIn } from '../../i18n/messages'

/** Links to files made in the page, which the author downloads by following them. */
export interface DownloadLinks {
    /** A link to a file holding `content`, of the media type given, with the file's size in bytes. */
    create: (content: Uint8Array<ArrayBuffer> | string, mediaType: string) => { url: string; byteSize: number }
    /** Lets go of the file a link held. */
    revoke: (url: string) => void
}

/** Word and Notepad recognise UTF-8 text by this mark. The import ignores it. */
const BYTE_ORDER_MARK = '\uFEFF'

/** A file made in the page, offered as a download link until replaced or the screen closes. */
export function usePreparedDownload(links: DownloadLinks) {
    const prepared = shallowRef<{ fileName: string; url: string; byteSize: number } | null>(null)

    function forget() {
        if (prepared.value !== null) {
            links.revoke(prepared.value.url)
            prepared.value = null
        }
    }

    /** Archives are bytes. Text is written as UTF-8. */
    function offer(fileName: string, content: Uint8Array<ArrayBuffer> | string) {
        forget()
        const link = typeof content === 'string'
            ? links.create(BYTE_ORDER_MARK + content, 'text/plain;charset=utf-8')
            : links.create(content, 'application/zip')

        prepared.value = { fileName, ...link }
    }

    onScopeDispose(forget)
    return { prepared, offer, forget }
}

export type PreparedDownload = ReturnType<typeof usePreparedDownload>

export function formatSize(byteSize: number, locale: Locale): string {
    const text = messagesIn(locale).common

    if (byteSize < 1024 * 1024) return text.kilobytes({ count: Math.max(1, Math.round(byteSize / 1024)) })
    const oneDecimal = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })

    return text.megabytes({ amount: oneDecimal.format(byteSize / 1024 / 1024) })
}

/** A name every system accepts for a downloaded file. */
export function safeFileName(name: string, locale: Locale): string {
    return fileNameFor(name, messagesIn(locale).common.untitled)
}
