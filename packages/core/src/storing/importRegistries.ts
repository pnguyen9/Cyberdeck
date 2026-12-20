import type { Environment, FoeStats } from '../format/storyFormat'
import type { CounterRegistry } from './counterRegistry'
import type { DecisionRegistry } from './decisionRegistry'
import type { ListReading } from './listReading'
import type { AskedNameRegistry, NameRegistry } from './nameRegistries'
import type { StageRegistry } from './stageRegistry'
import type { StyleRegistry } from './styleRegistry'

/** The project's named entries with those an import adds, each found by name while the import's nodes are stored. */
export interface ImportRegistries {
    decisions: DecisionRegistry
    counters: CounterRegistry
    reading: ListReading
    askedNames: AskedNameRegistry
    stage: StageRegistry
    styles: StyleRegistry
    endings: NameRegistry
    memories: NameRegistry
    /** The project's stats of foes with those the import declares, a character declared again taking the import's. */
    foeStats: FoeStats[]
}

/** What storing a node needs: the registries, identifiers, and every scene's identifier by normalized name. */
export interface NodeStoring extends ImportRegistries {
    environment: Environment
    sceneIds: ReadonlyMap<string, string>
    /** Every dungeon's identifier by normalized name, the project's and the import's, for the walks. */
    dungeonIds: ReadonlyMap<string, string>
}
