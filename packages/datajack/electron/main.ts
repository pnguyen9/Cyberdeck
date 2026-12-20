import { startSecureApp, type ChannelContext, type ChannelHandlers } from '@cyberdeck/desktop/app'
import { dialogMessages } from '@cyberdeck/desktop/dialogLanguage'
import { app, shell } from 'electron'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INSTALLED_ASSETS_PATH, type DesktopChannels } from '../shared/bridge.js'
import { gamesFolderPlaces, GamesFolders, installFolderOf, STEAM_APP_ID } from './gamesFolders.js'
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
        const gamesFolders = new GamesFolders({
            places: gamesFolderPlaces(app.getPath('userData'), installFolderOf(app.getPath('exe')), STEAM_APP_ID),
            openFolder: path => shell.openPath(path),
            trash: path => shell.trashItem(path),
        })

        return {
            channels: channelsOf({ profileFiles, libraryFiles, gamesFolders }, context),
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

/** What the player's channels reach on the disk. */
interface PlayerFiles {
    profileFiles: ProfileFiles
    libraryFiles: LibraryFiles
    gamesFolders: GamesFolders
}

/**
 * The player's channels: profiles and their saves, the library of installed games and the games folders it installs
 * from; save folders only as picked.
 */
function channelsOf(files: PlayerFiles, { chooseFolder, pickedFolder }: ChannelContext): ChannelHandlers<DesktopChannels> {
    const { profileFiles, libraryFiles, gamesFolders } = files

    return {
        'profiles:list': async () => profileFiles.list(),
        'profiles:defaultSaveFolder': async (_event, name) => profileFiles.defaultSaveFolder(name),
        'profiles:chooseFolder': async (event, language) => chooseFolder(event, dialogMessages(language).folderDialog.saves),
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
        'gamesFolder:scan': async () => gamesFolders.scan(),
        'gamesFolder:read': async (_event, source, path) => gamesFolders.read(source, path),
        'gamesFolder:open': async () => gamesFolders.open(),
        'gamesFolder:trash': async (_event, path) => gamesFolders.trashOwnFile(path),
    }
}
