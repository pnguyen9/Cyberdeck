import { pureRules } from './clock.mjs'
import { hostGlobals, pageOnlyGlobals } from './hostGlobals.mjs'

// The browser objects the stage and the applications reach only through ports: adapters in `platform/` implement them,
// and the composition roots (`index.ts` for the stage, `App.vue` and `main.ts` for an application) hand them to the
// code that needs them, which keeps that code testable without a browser. Every host global is one, `globalThis`
// included, but for the pure ones below.
const adapterMessage = 'Browser APIs belong in platform/; take them through a port the composition root injects.'
// The values and codecs that read nothing outside their arguments, and the element classes the screens test what a
// template ref or an event target is against.
const pureHostGlobals = new Set([
    'URL',
    'AbortController',
    'TextEncoder',
    'TextDecoder',
    'atob',
    'btoa',
    'Element',
    'HTMLElement',
    'HTMLInputElement',
    'HTMLSelectElement',
    'SVGElement',
])

// Outside the adapters, the time and chance come from the clock and the seed source the composition root provides.
const clockMessage = 'Screens and models are pure; take the time from the clock the composition root provides.'
const chanceMessage = 'Screens and models are pure; take the seed from the source the composition root provides.'

const appRoots = ['platform/**', 'App.vue', 'main.ts'].map((path) => `packages/{cyberdeck,datajack}/src/${path}`)
const stageRoots = ['packages/stage/src/platform/**', 'packages/stage/src/index.ts']

// The desktop shell runs in Node: the main process, and the preload, which only hands the page the bridge. The page's
// side of the channels takes that bridge as a parameter. Node's own modules come in through imports.
const desktopMessage = 'Desktop code runs where there is no page; the page\'s side takes what it needs as a parameter.'
// The bridge contracts are read by the page and by the main process alike, so they lean on neither.
const sharedMessage = 'Shared by the page and the main process; keep to ECMAScript and take the rest as a parameter.'

/** The `local/no-host-globals` areas: the stage and the applications outside their adapters, desktop code and the bridge contracts. */
export const hostGlobalAreas = {
    screens: {
        banned: new Set([...hostGlobals, 'globalThis'].filter((name) => !pureHostGlobals.has(name))),
        messageOf: () => adapterMessage,
    },
    desktop: { banned: new Set(pageOnlyGlobals), messageOf: () => desktopMessage },
    shared: { banned: new Set(hostGlobals), messageOf: () => sharedMessage },
}

export default [
    {
        files: ['packages/{stage,cyberdeck,datajack}/src/**'],
        ignores: [...stageRoots, ...appRoots],
        rules: { 'local/no-host-globals': ['error', 'screens'], ...pureRules(clockMessage, chanceMessage) },
    },
    {
        files: ['packages/desktop/src/**', 'packages/{cyberdeck,datajack}/electron/**'],
        rules: { 'local/no-host-globals': ['error', 'desktop'] },
    },
    {
        files: ['packages/{cyberdeck,datajack}/shared/**'],
        rules: { 'local/no-host-globals': ['error', 'shared'] },
    },
]
