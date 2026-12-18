import { describe, expect, it } from 'vitest'
import { createTurnQueue } from '../src/turnQueue.js'

describe('operations in turn', () => {
    it('run one after another, in the order given', async () => {
        const inTurn = createTurnQueue()
        const steps: string[] = []
        let finishFirst: () => void = () => undefined
        const first = inTurn(() => new Promise<string>(resolve => {
            steps.push('first starts')
            finishFirst = () => {
                steps.push('first ends')
                resolve('first')
            }
        }))
        const second = inTurn(() => {
            steps.push('second starts')
            return Promise.resolve('second')
        })

        await Promise.resolve()
        expect(steps).toEqual(['first starts'])
        finishFirst()
        expect(await Promise.all([first, second])).toEqual(['first', 'second'])
        expect(steps).toEqual(['first starts', 'first ends', 'second starts'])
    })

    it('give a failure to its caller and still run the next ones', async () => {
        const inTurn = createTurnQueue()
        const failing = inTurn(() => Promise.reject(new Error('disk full')))
        const next = inTurn(() => Promise.resolve('written'))

        await expect(failing).rejects.toThrow('disk full')
        expect(await next).toBe('written')
    })

    it('are kept apart between queues', async () => {
        const blocked = createTurnQueue()
        const free = createTurnQueue()

        void blocked(() => new Promise(() => undefined))
        expect(await free(() => Promise.resolve('done'))).toBe('done')
    })
})
