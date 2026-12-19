import { describe, expect, it } from 'vitest'
import { messagesIn } from '../src/i18n/messages'
import { padButtons, padTitle } from '../src/player/padButtons'

describe('the movement buttons beside a framed view', () => {
    it('are titled with what they do and the key doing it too, which they carry, in the order given', () => {
        const keys: Partial<Record<string, string>> = { walkForward: '↑', turnLeft: '←' }
        const buttons = padButtons({ forward: 'Step forward', turnLeft: 'Turn left', back: 'Step back' }, action => keys[action] ?? '', messagesIn('en').player)

        expect(buttons.map(button => [button.command, button.glyph, button.title, button.key])).toEqual([
            ['forward', '▲', 'Step forward (↑)', '↑'],
            ['turnLeft', '↶', 'Turn left (←)', '←'],
            ['back', '▼', 'Step back', ''],
        ])
        expect(padTitle('Menu', 'E', messagesIn('fr').player)).toBe('Menu (E)')
    })
})
