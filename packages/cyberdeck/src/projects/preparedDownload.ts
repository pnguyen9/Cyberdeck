import { safeFileName as fileNameFor } from '@cyberdeck/core'
import type { Locale } from '@cyberdeck/stage'
import { onScopeDispose, shallowRef } from 'vue'
import { commonMessages } from '../i18n/commonMessages'
import type { DownloadLinks } from './editorSurroundings'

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
    const text = commonMessages[locale]

    return byteSize < 1024 * 1024 ? text.kilobytes(Math.max(1, Math.round(byteSize / 1024))) : text.megabytes(byteSize / 1024 / 1024)
}

/** A name every system accepts for a downloaded file. */
export function safeFileName(name: string, locale: Locale): string {
    return fileNameFor(name, commonMessages[locale].untitled)
}
