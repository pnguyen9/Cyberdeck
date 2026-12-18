import { domRestrictions } from './domRestrictions.mjs'
import { clockRestrictions, newDateRestriction } from './clock.mjs'
import { hostGlobals, pageOnlyGlobals } from './hostGlobals.mjs'

// The browser objects the stage and the applications reach only through ports: adapters in `platform/` implement them,
// and the composition roots (`index.ts` for the stage, `App.vue` and `main.ts` for an application) hand them to the
// code that needs them, which keeps that code testable without a browser.
const adapterMessage = 'Browser APIs belong in platform/; take them through a port the composition root injects.'
const stageAdapterGlobals = [
    'window',
    'self',
    'globalThis',
    'document',
    'navigator',
    'screen',
    'history',
    'localStorage',
    'sessionStorage',
    'indexedDB',
    'caches',
    'matchMedia',
    'getComputedStyle',
    'getSelection',
    'devicePixelRatio',
    'innerWidth',
    'innerHeight',
    'addEventListener',
    'removeEventListener',
    'fetch',
    'setTimeout',
    'setInterval',
    'clearTimeout',
    'clearInterval',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'requestIdleCallback',
    'cancelIdleCallback',
    'queueMicrotask',
    'ResizeObserver',
    'IntersectionObserver',
    'MutationObserver',
    'performance',
    'atob',
    'btoa',
    'speechSynthesis',
    'alert',
    'confirm',
    'prompt',
    'open',
    'print',
    'process',
    'Buffer',
]
const appAdapterGlobals = [...stageAdapterGlobals, 'crypto', 'location']
const adapterRestrictions = (names) => ['error', ...names.map((name) => ({ name, message: adapterMessage }))]

// Outside the adapters, the time and chance come from the clock and the seed source the composition root provides.
const clockMessage = 'Screens and models are pure; take the time from the clock the composition root provides.'
const chanceMessage = 'Screens and models are pure; take the seed from the source the composition root provides.'
const pureRules = {
    'no-restricted-properties': ['error', ...domRestrictions, ...clockRestrictions(clockMessage, chanceMessage)],
    'no-restricted-syntax': ['error', newDateRestriction(clockMessage)],
}

const appRoots = ['platform/**', 'App.vue', 'main.ts'].map((path) => `packages/{cyberdeck,datajack}/src/${path}`)

// The desktop shell runs in Node: the main process, and the preload, which only hands the page the bridge. The page's
// side of the channels takes that bridge as a parameter. Node's own modules come in through imports.
const desktopMessage = 'Desktop code runs where there is no page; the page\'s side takes what it needs as a parameter.'
// The bridge contracts are read by the page and by the main process alike, so they lean on neither.
const sharedMessage = 'Shared by the page and the main process; keep to ECMAScript and take the rest as a parameter.'

export default [
    {
        files: ['packages/stage/src/**'],
        ignores: ['packages/stage/src/platform/**', 'packages/stage/src/index.ts'],
        rules: { 'no-restricted-globals': adapterRestrictions(stageAdapterGlobals), ...pureRules },
    },
    {
        files: ['packages/{cyberdeck,datajack}/src/**'],
        ignores: appRoots,
        rules: { 'no-restricted-globals': adapterRestrictions(appAdapterGlobals), ...pureRules },
    },
    {
        files: ['packages/desktop/src/**', 'packages/{cyberdeck,datajack}/electron/**'],
        rules: { 'no-restricted-globals': ['error', ...pageOnlyGlobals.map((name) => ({ name, message: desktopMessage }))] },
    },
    {
        files: ['packages/{cyberdeck,datajack}/shared/**'],
        rules: { 'no-restricted-globals': ['error', ...hostGlobals.map((name) => ({ name, message: sharedMessage }))] },
    },
]
