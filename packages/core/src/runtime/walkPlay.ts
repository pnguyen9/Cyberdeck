import { dungeonSquare, dungeonsOf, type SquarePlace } from '../format/dungeons'
import { dungeonSight } from '../format/wallSets'
import type { ProjectDocument, StoredCondition, StoredDungeon, StoredWalk, WalkFacing } from '../format/storyFormat'
import { omit } from '../shared/omit'
import {
    arrivalAt,
    isLockedDoor,
    markReached,
    marksOffered,
    moveParty,
    placedParty,
    startingState,
    withPlayed,
    type Arrival,
    type DungeonWalkState,
    type WalkCommand,
    type WalkOutcome,
} from './dungeonWalk'
import type { PlayerSnapshot, PlayerStep } from './playerSnapshot'
import type { WalkEvent } from './runtimeHistory'

/** What playing a walk reads and changes of the runtime playing the story. */
export interface WalkHost {
    readonly project: ProjectDocument
    snapshot(): PlayerSnapshot
    setSnapshot(snapshot: PlayerSnapshot): void
    holds(condition: StoredCondition): boolean
    /** What a counter holds, as a whole number. */
    countOf(counterId: string): number
    /** Stops at a step, recorded with what the log tells of it. */
    stopAt(step: PlayerStep, walkEvent?: WalkEvent): void
    decide(snapshot: PlayerSnapshot, decisionId: string, valueId: string): PlayerSnapshot
    /** Plays a scene a mark plays, the walk played again once it is over. */
    playMarkScene(sceneId: string, walkId: string): void
    /** The player acted: what follows plays its cues. */
    moveOn(): void
    /** Plays on to the next stop. */
    playUntilStop(): void
}

/** The walks of a story as they play: entering one, the player's commands, and what arriving on a mark does. */
export class WalkPlay {
    constructor(private readonly host: WalkHost) {}

    /**
     * Stops at a walk: where it starts, or, coming back to it from a mark's scene, where the party stands. A
     * walk whose dungeon is gone is passed: false.
     */
    enter(walk: StoredWalk): boolean {
        const dungeon = dungeonsOf(this.host.project).find(candidate => candidate.id === walk.dungeonId)

        if (dungeon === undefined) {
            return false
        }
        const previous = this.host.snapshot().dungeons?.[dungeon.id]
        const party = previous?.walkId === walk.id ? previous : startingState(dungeon, walk, previous, this.sightIn(dungeon))

        this.withParty(dungeon, party)
        const marks = marksOffered(dungeon, party, condition => this.host.holds(condition))

        const sight = this.sightIn(dungeon)

        this.host.stopAt({ type: 'walk', walk, dungeon, marksOffered: marks, sight }, party === previous ? undefined : 'enter')
        return true
    }

    /** Plays a command of the walk shown. Null, and nothing done, when no walk is shown. */
    command(command: WalkCommand): WalkOutcome | null {
        const walking = this.walking()

        if (walking === null) {
            return null
        }
        const holds = (condition: StoredCondition) => this.host.holds(condition)
        const moved = moveParty(walking.dungeon, walking.party, command, mark => isLockedDoor(mark, holds), this.sightIn(walking.dungeon))
        const isBump = moved.outcome === 'locked'

        this.host.moveOn()
        this.withParty(walking.dungeon, moved.state)

        if (moved.outcome === 'stepped' || isBump) {
            this.arrive(arrivalAt(walking.dungeon, moved.state, moved.target, holds, isBump))
        }
        return moved.outcome
    }

    /** Sends the party to a mark of the walk shown, as `markReached` finds it. Nothing happens when it does nothing. */
    reachMark(letter: string) {
        const walking = this.walking()
        const reached = walking === null ? null : markReached(walking.dungeon, walking.party, letter, condition => this.host.holds(condition))

        if (walking === null || reached === null) {
            return
        }
        this.host.moveOn()

        if (!reached.isBump) {
            this.withParty(walking.dungeon, placedParty(walking.dungeon, walking.party, reached.square, this.sightIn(walking.dungeon)))
        }
        this.arrive(reached.arrival)
    }

    /**
     * Puts the party of the walk shown on a floor square, facing a way, as an author testing the story may: nothing
     * plays there, and the squares in sight from there are seen. A square or a facing left out stays as it is. Nothing
     * happens on any other square, or when no walk is shown.
     */
    place(placed: { square?: SquarePlace; facing?: WalkFacing }) {
        const walking = this.walking()
        const square = placed.square ?? walking?.party.square

        if (walking !== null && square !== undefined && dungeonSquare(walking.dungeon, square).kind === 'floor') {
            const facing = placed.facing ?? walking.party.facing

            this.withParty(walking.dungeon, placedParty(walking.dungeon, { ...walking.party, facing }, square, this.sightIn(walking.dungeon)))
        }
    }

    /** How far the party sees in a dungeon now, a counter's count read as it stands. */
    private sightIn(dungeon: StoredDungeon): number {
        return dungeonSight(dungeon, counterId => this.host.countOf(counterId))
    }

    /** The walk shown, its dungeon and where the party stands in it. Null at any other stop. */
    private walking(): { walk: StoredWalk; dungeon: StoredDungeon; party: DungeonWalkState } | null {
        const snapshot = this.host.snapshot()
        const step = snapshot.step
        const party = step.type === 'walk' ? snapshot.dungeons?.[step.dungeon.id] : undefined

        return step.type === 'walk' && party !== undefined ? { walk: step.walk, dungeon: step.dungeon, party } : null
    }

    private withParty(dungeon: StoredDungeon, party: DungeonWalkState) {
        const snapshot = this.host.snapshot()

        this.host.setSnapshot({ ...snapshot, dungeons: { ...snapshot.dungeons, [dungeon.id]: party } })
    }

    /**
     * Arriving on a mark is a stop of its own, which the log tells and going back returns to. A scene then plays,
     * the walk played again once it is over; a way out gives the dungeon's decision its value, and the story goes on.
     */
    private arrive(arrival: Arrival | null) {
        const walking = this.walking()

        if (arrival === null || walking === null) {
            return
        }
        this.host.stopAt(this.host.snapshot().step, arrival.type === 'wayOut' ? 'leave' : 'mark')

        if (arrival.type === 'wayOut') {
            this.withParty(walking.dungeon, omit(walking.party, 'walkId'))
            this.host.setSnapshot(this.host.decide(this.host.snapshot(), walking.dungeon.decisionId, arrival.valueId))
        } else {
            this.withParty(walking.dungeon, arrival.once ? withPlayed(walking.party, arrival.square) : walking.party)
            this.host.playMarkScene(arrival.sceneId, walking.walk.id)
        }
        this.host.playUntilStop()
    }
}
