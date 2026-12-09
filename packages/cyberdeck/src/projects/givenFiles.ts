import type { GivenFile } from './openProject'

/** Reads the files the author picked or dropped. */
export async function readGivenFiles(fileList: FileList | null | undefined): Promise<GivenFile[]> {
  return Promise.all(
    [...(fileList ?? [])].map(async file => ({ name: file.name, mediaType: file.type, bytes: new Uint8Array(await file.arrayBuffer()) })),
  )
}
