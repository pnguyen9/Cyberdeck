/** What moving a profile's saves to another folder did. Shared by the desktop files and the page's profile store. */
export interface SaveFolderChange {
    moved: number
    /** Saves already in the new folder for the same game and slot, kept instead of the moved ones. */
    keptInNewFolder: number
}
