import type { SeedSource } from '@cyberdeck/core'

/** The seeds of new games drawn from `Math.random`: each game draws differently. */
export const randomSeed: SeedSource = () => Math.floor(Math.random() * 2 ** 32)
