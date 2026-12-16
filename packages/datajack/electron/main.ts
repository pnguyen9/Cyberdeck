import { startSecureApp, type ChannelContext, type ChannelHandlers } from '@cyberdeck/desktop/app'
import { inDialogLanguage } from '@cyberdeck/desktop/dialogLanguage'
import { app } from 'electron'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTALLED_ASSETS_PATH, type DesktopChannels } from '../shared/bridge.js'
import { LibraryFiles, mediaTypeOfAsset } from './libraryFiles.js'
import { ProfileFiles } from './profileFiles.js'

startSecureApp({
    name: 'Datajack',
    scheme: 'datajack',
    pageFolder: fileURLToPath(new URL('../dist/', import.meta.url)),
    preloadPath: fileURLToPath(new URL('./preload.cjs', import.meta.url)),
    backgroundColor: '#000000',
    start: context => {
        const libraryFiles = new LibraryFiles(join(app.getPath('userData'), 'library'))
        const profileFiles = new ProfileFiles({
            settingsFolder: app.getPath('userData'),
            documentsFolder: app.getPath('documents'),
            createId: randomUUID,
            now: () => new Date().toISOString(),
        })

        return {
            channels: channelsOf(profileFiles, libraryFiles, context),
            routes: [{
                prefix: INSTALLED_ASSETS_PATH,
                // A name the library refuses rejects the promise, which the route answers as not found.
                find: fileName => new Promise(resolve => {
                    const mediaType = mediaTypeOfAsset(fileName)

                    resolve(mediaType === null ? null : { path: libraryFiles.assetPath(fileName), mediaType })
                }),
            }],
        }
    },
})

const FOLDER_DIALOG_TITLES = {
    en: 'Where to keep the saves',
    fr: 'Où conserver les sauvegardes',
}

/** The player's channels: profiles and their saves, and the library of installed games; save folders only as picked. */
function channelsOf(profileFiles: ProfileFiles, libraryFiles: LibraryFiles, { chooseFolder, pickedFolder }: ChannelContext): ChannelHandlers<DesktopChannels> {
    return {
        'profiles:list': async () => profileFiles.list(),
        'profiles:defaultSaveFolder': async (_event, name) => profileFiles.defaultSaveFolder(name),
        'profiles:chooseFolder': async (event, language) => chooseFolder(event, inDialogLanguage(FOLDER_DIALOG_TITLES, language)),
        'profiles:create': async (_event, name, saveFolder) =>
            profileFiles.create(name, saveFolder === null ? null : pickedFolder(saveFolder)),
        'profiles:rename': async (_event, profileId, name) => profileFiles.rename(profileId, name),
        'profiles:remove': async (_event, profileId) => profileFiles.remove(profileId),
        'profiles:use': async (_event, profileId) => profileFiles.use(profileId),
        'profiles:changeSaveFolder': async (_event, profileId, saveFolder) =>
            profileFiles.changeSaveFolder(profileId, pickedFolder(saveFolder)),
        'saves:read': async (_event, profileId, gameId, slot) => profileFiles.readSave(profileId, gameId, slot),
        'saves:write': async (_event, profileId, gameId, slot, text) => profileFiles.writeSave(profileId, gameId, slot, text),
        'saves:eraseAll': async (_event, profileId) => profileFiles.eraseSaves(profileId),
        'saves:erase': async (_event, profileId, gameId, slots) => profileFiles.eraseGameSlots(profileId, gameId, slots),
        'saves:games': async (_event, profileId) => profileFiles.savedGames(profileId),
        'library:listManifests': async (_event, profileId) => libraryFiles.listManifests(profileId),
        'library:listAllManifests': async () => libraryFiles.listAllManifests(),
        'library:readManifest': async (_event, profileId, gameId) => libraryFiles.readManifest(profileId, gameId),
        'library:writeManifest': async (_event, profileId, gameId, text) => libraryFiles.writeManifest(profileId, gameId, text),
        'library:readChapter': async (_event, profileId, gameId, chapterId) => libraryFiles.readChapter(profileId, gameId, chapterId),
        'library:writeChapter': async (_event, profileId, gameId, chapterId, text) =>
            libraryFiles.writeChapter(profileId, gameId, chapterId, text),
        'library:hasAsset': async (_event, fileName) => libraryFiles.hasAsset(fileName),
        'library:writeAsset': async (_event, fileName, bytes) => libraryFiles.writeAsset(fileName, bytes),
        'library:readAsset': async (_event, fileName) => libraryFiles.readAsset(fileName),
        'library:removeGame': async (_event, profileId, gameId) => libraryFiles.removeGame(profileId, gameId),
        'library:removeLibrary': async (_event, profileId) => libraryFiles.removeLibrary(profileId),
        'library:removeAssetsExcept': async (_event, fileNames) => libraryFiles.removeAssetsExcept(fileNames),
        'library:listEarlierManifests': async () => libraryFiles.listEarlierManifests(),
        'library:readEarlierChapter': async (_event, gameId, chapterId) => libraryFiles.readEarlierChapter(gameId, chapterId),
        'library:removeEarlierGame': async (_event, gameId) => libraryFiles.removeEarlierGame(gameId),
    }
}
