import vue from '@vitejs/plugin-vue'
import { defineConfig, mergeConfig } from 'vite'
import { webApp } from '../../webBuild'

/**
 * The store a desktop build is packaged for, as `DATAJACK_STORE=steam` or `itch` names it when building: the Steam
 * build links to no other place to get Datajack or its stories. Any other build names none.
 */
const store = ['steam', 'itch'].find(name => name === process.env.DATAJACK_STORE) ?? 'none'
const app = { name: 'Datajack', description: 'The player of visual novels made with Cyberdeck.', folder: import.meta.dirname }

export default defineConfig(({ mode }) => mergeConfig({
    plugins: [vue()],
    define: { __DATAJACK_STORE__: JSON.stringify(store) },
}, webApp(app, mode)))
