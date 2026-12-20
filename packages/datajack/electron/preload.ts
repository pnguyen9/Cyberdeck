import { exposeChannels } from '@cyberdeck/desktop/preload'
import { DESKTOP_BRIDGE_NAME, type DesktopChannel } from '../shared/bridge.js'

const CHANNELS: Record<DesktopChannel, true> = {
    'profiles:list': true,
    'profiles:defaultSaveFolder': true,
    'profiles:chooseFolder': true,
    'profiles:create': true,
    'profiles:rename': true,
    'profiles:remove': true,
    'profiles:use': true,
    'profiles:changeSaveFolder': true,
    'saves:read': true,
    'saves:write': true,
    'saves:eraseAll': true,
    'saves:erase': true,
    'saves:games': true,
    'library:listManifests': true,
    'library:readManifest': true,
    'library:writeManifest': true,
    'library:readChapter': true,
    'library:writeChapter': true,
    'library:hasAsset': true,
    'library:writeAsset': true,
    'library:readAsset': true,
    'library:removeGame': true,
    'library:removeAssetsExcept': true,
    'library:listAllManifests': true,
    'library:removeLibrary': true,
    'library:listEarlierManifests': true,
    'library:readEarlierChapter': true,
    'library:removeEarlierGame': true,
    'gamesFolder:scan': true,
    'gamesFolder:read': true,
    'gamesFolder:open': true,
    'gamesFolder:trash': true,
}

exposeChannels(DESKTOP_BRIDGE_NAME, CHANNELS)
