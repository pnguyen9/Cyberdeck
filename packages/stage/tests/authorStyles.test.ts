import { checkAuthorCss } from '@cyberdeck/core'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { useAuthorStyles, type AuthorStylesPort } from '../src/player/authorStyles'
import { inScope, stopScopes } from './effectScopes'

/** A page that records the stylesheets it is given, what each is set to, and the fonts asked for. */
function fakePage() {
    const sheets: { css: string[]; fonts: string[]; isRemoved: boolean }[] = []
    const port: AuthorStylesPort = () => {
        const sheet = { css: [] as string[], fonts: [] as string[], isRemoved: false }

        sheets.push(sheet)
        return {
            setCss: css => sheet.css.push(css),
            loadFonts: fonts => {
                sheet.fonts.push(...fonts.map(font => font.name))
                return Promise.resolve()
            },
            remove: () => {
                sheet.isRemoved = true
            },
        }
    }

    return { sheets, port }
}

const FONTS = [{ name: 'Fancy', url: 'fancy.woff2' }]

/** Runs `useAuthorStyles` as a player's setup would, until `stopScopes`. */
function playing(...parameters: Parameters<typeof useAuthorStyles>) {
    inScope(() => {
        useAuthorStyles(...parameters)
        return true
    })
}

describe('the author\'s styles', () => {
    afterEach(stopScopes)

    it('give the page the game\'s CSS once checked, and its fonts', () => {
        const { sheets, port } = fakePage()
        const css = '@import url("elsewhere.css"); .shout { font-size: 1.4em }'

        playing(port, () => css, FONTS)

        expect(sheets).toHaveLength(1)
        expect(sheets[0]?.css).toEqual([checkAuthorCss(css).css])
        expect(sheets[0]?.fonts).toEqual(['Fancy'])
    })

    it('follow the story\'s CSS as it changes', async () => {
        const { sheets, port } = fakePage()
        const css = ref('.a { color: red }')

        playing(port, () => css.value, [])

        css.value = '.a { color: blue }'
        await nextTick()
        expect(sheets[0]?.css).toEqual([checkAuthorCss('.a { color: red }').css, checkAuthorCss('.a { color: blue }').css])
    })

    it('are taken away with the story', () => {
        const { sheets, port } = fakePage()

        playing(port, () => '', FONTS)
        expect(sheets[0]?.isRemoved).toBe(false)

        stopScopes()
        expect(sheets[0]?.isRemoved).toBe(true)
    })
})
