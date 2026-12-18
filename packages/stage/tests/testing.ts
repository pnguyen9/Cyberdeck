/**
 * The test helpers other packages' tests share, as `@cyberdeck/stage/testing`. Only tests import
 * them: no application code does, so no build includes them.
 */
export { cutAround } from './cutAround'
export { inScope, stopScopes } from './effectScopes'
export { createFakeTimers, type FakeTimers } from './fakeTimers'
export { memoryStorage } from './memoryStorage'
export { storyFromText } from './storyFromText'
