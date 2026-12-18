import { describe, expect, it } from 'vitest'
import { dialogMessages } from '../src/dialogLanguage.js'

describe('the shell\'s own words', () => {
    it('come from its message files, in the language asked for', () => {
        expect(dialogMessages('fr').unsavedChanges.close).toBe('Fermer sans enregistrer')
        expect(dialogMessages('fr').folderDialog.saves).toBe('Où conserver les sauvegardes')
        expect(dialogMessages('en').folderDialog.projects).toBe('Where to keep the projects')
    })

    it('are in English for a language the shell does not know, or no language', () => {
        expect(dialogMessages('de').folderDialog.saves).toBe('Where to keep the saves')
        expect(dialogMessages('toString').folderDialog.saves).toBe('Where to keep the saves')
        expect(dialogMessages(null).folderDialog.saves).toBe('Where to keep the saves')
    })
})
