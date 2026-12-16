import { describe, expect, it } from 'vitest'
import { leaveGuardOf } from '../../src/projects/unsavedChanges'

describe('leave guard', () => {
    it('lets the author leave at once when nothing is unsaved, asking nothing', () => {
        const asked: (() => void)[] = []
        const guard = leaveGuardOf(() => false, proceed => asked.push(proceed))

        expect([guard(() => {}), asked.length]).toEqual([true, 0])
    })

    it('holds the author with unsaved changes and hands the question the way to leave', () => {
        const asked: (() => void)[] = []
        const left: string[] = []
        const guard = leaveGuardOf(() => true, proceed => asked.push(proceed))
        const allowed = guard(() => left.push('left'))

        asked.forEach(proceed => {
            proceed()
        })
        expect([allowed, asked.length, left]).toEqual([false, 1, ['left']])
    })
})
