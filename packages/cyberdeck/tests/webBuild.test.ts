import { describe, expect, it } from 'vitest'
import { cacheNameOf, filesToKeep, manifestOf, serviceWorkerOf, versionOf, webApp } from '../../../webBuild'
import { SPLASH_ID } from '@cyberdeck/stage/splash'
import { messagesIn } from '@cyberdeck/stage/messages'

const folder = new URL('..', import.meta.url).pathname

describe('the web build', () => {
    it('uses relative paths and gives the page its version, in every build', () => {
        for (const mode of ['production', 'file']) {
            const config = webApp({ name: 'Cyberdeck', description: '', folder }, mode)

            expect(config.base).toBe('./')
            expect(config.define).toEqual({ __APP_VERSION__: JSON.stringify(versionOf(folder)) })
        }
        expect(versionOf(folder)).toMatch(/^\d+\.\d+\.\d+/)
    })

    it('is installable, except as files to double-click, which are built as such', () => {
        const plugins = (mode: string) =>
            (webApp({ name: 'Cyberdeck', description: '', folder }, mode).plugins ?? []).map(plugin => (plugin as { name: string }).name)

        expect(plugins('production')).toEqual(['built-in-samples', 'splash-screen', 'font-licences', 'installable-app'])
        expect(plugins('file')).toEqual(['built-in-samples', 'splash-screen', 'font-licences', 'classic-script'])
        expect(webApp({ name: 'Cyberdeck', description: '', folder }, 'file').build?.outDir).toBe('dist-file')
    })

    it('ships the bundled fonts\' licences in every build', () => {
        const emitted: { fileName: string; source: Uint8Array }[] = []

        for (const mode of ['production', 'file']) {
            const plugins = webApp({ name: 'Datajack', description: '', folder }, mode).plugins ?? []
            const plugin = plugins.find(candidate => (candidate as { name: string }).name === 'font-licences') as unknown as {
                generateBundle: (this: { emitFile: (file: { fileName: string; source: Uint8Array }) => void }) => void
            }

            plugin.generateBundle.call({ emitFile: file => emitted.push(file) })
        }
        expect(emitted.map(file => file.fileName)).toEqual([
            'fonts/AtkinsonHyperlegible-OFL.txt', 'fonts/Gelasio-OFL.txt', 'fonts/AtkinsonHyperlegible-OFL.txt', 'fonts/Gelasio-OFL.txt',
        ])
        expect(emitted.every(file => new TextDecoder().decode(file.source).includes('SIL OPEN FONT LICENSE Version 1.1'))).toBe(true)
    })

    it('writes a splash screen into the page, shown before any script runs', async () => {
        const plugins = webApp({ name: 'Datajack', description: '', folder }, 'production').plugins ?? []
        const plugin = plugins.find(candidate => (candidate as { name: string }).name === 'splash-screen') as unknown as {
            transformIndexHtml: (html: string) => Promise<string>
        }
        const html = await plugin.transformIndexHtml('<head><title>Datajack</title></head><body><div id="app"></div></body>')
        const splashAt = html.indexOf(`<div id="${SPLASH_ID}"`)

        expect(html.indexOf('<style>')).toBeLessThan(html.indexOf('</head>'))
        expect(splashAt).toBeGreaterThan(html.indexOf('<body>'))
        expect(splashAt).toBeLessThan(html.indexOf('<div id="app">'))
        expect(html).toContain('src="./icon.svg"')
        expect(html).toContain('<span>Datajack</span>')
        expect(html).toContain('<small lang="en">Still loading… If nothing appears, reload the page.</small><small lang="fr">Chargement en cours…')
        expect(html).toContain(`<small lang="fr">${messagesIn('fr').splash.stillLoading}</small>`)
    })

    it('has a manifest whose paths stay in the application’s folder', () => {
        const manifest = manifestOf({ name: 'Datajack', description: 'The player.' })

        expect(manifest).toMatchObject({ name: 'Datajack', start_url: './', scope: './', display: 'standalone' })
        expect(manifest.icons.map(icon => icon.src).every(source => !source.startsWith('/') && !source.includes(':'))).toBe(true)
        expect(manifest.icons.some(icon => icon.sizes === '512x512' && icon.purpose === 'maskable')).toBe(true)
    })

    it('keeps every file of the release but the worker, the samples’ scripts and source maps, with forward slashes', () => {
        expect(
            filesToKeep([
                'index.html',
                'sw.js',
                'assets/index-1.js',
                'assets/index-1.js.map',
                'icon.svg',
                'assets/index-1.js',
                'samples/knee-deep.0123456789ab.js',
                'samples/knee-deep.cover.0123456789ab.svg',
            ]),
        ).toEqual(['assets/index-1.js', 'icon.svg', 'index.html', 'samples/knee-deep.cover.0123456789ab.svg'])
    })

    it('names the cache by the application, its version and its files', () => {
        const files = new Map([['index.html', '<html>'], ['assets/a.js', 'one']])
        const name = cacheNameOf('Cyberdeck', '3.3.0', files)

        expect(name).toMatch(/^cyberdeck-3\.3\.0-[0-9a-f]{12}$/)
        expect(cacheNameOf('Cyberdeck', '3.3.0', new Map([...files].reverse()))).toBe(name)
        expect(cacheNameOf('Cyberdeck', '3.3.0', new Map([...files, ['assets/a.js', 'two']]))).not.toBe(name)
        expect(cacheNameOf('Cyberdeck', '3.3.1', files)).not.toBe(name)
    })

    it('writes the worker with what it keeps, its cache apart from the other application’s', () => {
        const code = serviceWorkerOf('datajack-3.3.0-abc', 'Datajack', ['./', 'index.html'], '// the code')

        expect(code.split('\n')).toEqual([
            'const CACHE_PREFIX = "datajack-"',
            'const CACHE_NAME = "datajack-3.3.0-abc"',
            'const FILES = ["./","index.html"]',
            'const TAKE_OVER = "take-over"',
            'const SAMPLES_FOLDER = "samples/"',
            '// the code',
        ])
    })
})
