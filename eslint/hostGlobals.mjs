import globals from 'globals'

// The globals a host gives beyond ECMAScript, from the `globals` package's lists of browser and Node globals.
const ecmaScriptGlobals = new Set(Object.keys(globals.builtin))
const nodeGlobalNames = new Set(Object.keys(globals.node))

export const browserGlobals = Object.keys(globals.browser).filter((name) => !ecmaScriptGlobals.has(name))
export const nodeGlobals = [...nodeGlobalNames].filter((name) => !ecmaScriptGlobals.has(name))
export const hostGlobals = [...new Set([...browserGlobals, ...nodeGlobals])]
/** What a page has and Node has not: the window, the document, the page's storage and the like. */
export const pageOnlyGlobals = browserGlobals.filter((name) => !nodeGlobalNames.has(name))
