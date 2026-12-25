import assert from 'node:assert/strict'
import test from 'node:test'
import { reachedBy, unusedMessages } from './unusedMessages.mjs'

test('a message is reached by its name, or by its group when a code picks it', () => {
    assert.equal(reachedBy('player.back'), 'back')
    assert.equal(reachedBy('about.install.steps.0'), 'steps')
    assert.equal(reachedBy('tagText.stageDirectives.fade-out'), 'stageDirectives')
    assert.equal(reachedBy('input.keys.numpadEnter'), 'keys')
})

test('every message is read by the code: one that is not is deleted, or its lost call restored', () => {
    assert.deepEqual(unusedMessages(), [])
})
