import { exposeChannels } from '@cyberdeck/desktop/preload'
import { DESKTOP_BRIDGE_NAME, type DesktopChannel } from '../shared/bridge.js'

const CHANNELS: Record<DesktopChannel, true> = {
    'projects:folder': true,
    'projects:chooseFolder': true,
    'projects:list': true,
    'projects:readProject': true,
    'projects:writeProject': true,
    'projects:readChapters': true,
    'projects:writeChapter': true,
    'projects:deleteChapter': true,
    'projects:writeAsset': true,
    'projects:readAsset': true,
    'projects:deleteAsset': true,
    'projects:deleteProject': true,
}

exposeChannels(DESKTOP_BRIDGE_NAME, CHANNELS)
