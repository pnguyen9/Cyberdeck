/** What moving a profile's saves to another folder did. Shared by the desktop files and the page's profile store. */
export interface SaveFolderChange {
    moved: number
    /** Saves already in the new folder for the same game and slot, kept instead of the moved ones. */
    keptInNewFolder: number
}

/**
 * The main process's answer when another profile already saves in the folder asked for, as paths
 * resolved there compare. An answer, as errors reach the page without their kind.
 */
export interface FolderTaken {
    refused: 'folderTaken'
}

export const FOLDER_TAKEN: FolderTaken = { refused: 'folderTaken' }

/** Whether the main process refused the folder. */
export function isFolderTaken(answer: object): answer is FolderTaken {
    return 'refused' in answer
}
