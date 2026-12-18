import type { GivenFile } from './session/projectAssets'

/** A file the author picked or dropped, as the page hands it over: its name and media type, and what reads its bytes. */
export type PickedFile = Pick<Blob, 'type' | 'arrayBuffer'> & { name: string }

/** Reads the files the author picked or dropped. */
export async function readGivenFiles(files: Iterable<PickedFile>): Promise<GivenFile[]> {
    return Promise.all(
        [...files].map(async file => ({ name: file.name, mediaType: file.type, bytes: new Uint8Array(await file.arrayBuffer()) })),
    )
}
