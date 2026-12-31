import { dungeonSquare, dungeonsOf, squarePlaceText, type SquarePlace } from '../format/dungeons'
import { dungeonSightReach, squaresMadeOut, type DungeonSightReach } from '../format/wallSets'
import { normalizeName } from '../format/names'
import { wordsIn } from '../format/wordsByLanguage'
import type {
    ProjectDocument,
    StoredCondition,
    StoredDungeon,
    StoredObserve,
    StoredPage,
    StoredPlaceParty,
    StoredStopWalking,
    StoredWalk,
    WalkFacing,
} from '../format/storyFormat'
import { linePageId, pagesSaying, type TextAhead } from './observedPages'
import { textPages } from '../format/textPages'
import type { PlaythroughValues } from './playthroughValues'
import { playValueNodes } from './valueNodes'
import { omit } from '../shared/omit'
import { required } from '../shared/required'
import {
    arrivalAt,
    everyStepArrival,
    isLockedDoor,
    markReached,
    marksOffered,
    moveParty,
    observedAt,
    placedParty,
    startingState,
    withPlayed,
    withSightSeen,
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
    /** What the playthrough holds, read and changed: conditions, counters, decisions. */
    readonly values: PlaythroughValues
    /** Stops at a step, recorded with what the log tells of it. */
    stopAt(step: PlayerStep, walkEvent?: WalkEvent): void
    /** Plays a scene a mark or the Menu button plays, the walk played again once it is over. */
    playMarkScene(sceneId: string, walkId: string): void
    /** A text with the values it shows, `{Candle}`, as they stand. */
    withValues(text: string): string
    /**
     * The innermost walk whose scene is playing: its identifier, null outside a walk. With `passes`, the walk is passed, so
     * that the story goes on after it once the scene is over.
     */
    walkPlaying(passes: boolean): string | null
    /** Plays a scene `[observe]` found, as `[play]` would, the scene it is in going on once it is over. */
    playObservedScene(sceneId: string, observeId: string): void
    /** Stops at the first page of a text, as the story's own are shown, the others then its closing following it. */
    showText(text: TextAhead): void
    /** Whether a saved playthrough is resuming: the stop it was saved at plays again. */
    resumes(): boolean
    /** The player acted: what follows plays its cues. */
    moveOn(): void
    /** Plays on to the next stop. */
    playUntilStop(): void
}

/** The walks of a story as they play: entering one, the player's commands, and what arriving on a mark does. */
export class WalkPlay {
    /** What the square just stepped onto plays: held until `arriveNow`. Null when nothing waits. */
    private heldArrival: Arrival | null = null

    constructor(private readonly host: WalkHost) {}

    /**
     * Stops at a walk: where it starts, or, coming back to it from a mark's scene, where the party stands. A
     * walk whose dungeon is gone is passed: false. `line`: what its box says as it is reached, the last page of a longer line.
     */
    enter(walk: StoredWalk, line?: string): boolean {
        const dungeon = dungeonsOf(this.host.project).find(candidate => candidate.id === walk.dungeonId)

        if (dungeon === undefined) {
            return false
        }
        const previous = this.host.snapshot().dungeons?.[dungeon.id]
        const isResumed = previous?.walkId === walk.id
        const { squares: sight, fraction: sightFraction } = this.sightIn(dungeon)
        // Coming back from a scene, the party sees as far as its sight reaches now: a candle lit in the scene shows more at once.
        const madeOut = this.madeOutIn(dungeon)

        // Resuming on a page of a longer line: it was not read to its end, so the line kept with the party is said again.
        if (isResumed && this.host.resumes() && previous.said !== undefined && textPages(previous.said).length > 1) {
            this.host.showText(walkText(walk, dungeon, previous.square, previous.said, this.host.project))
            return true
        }
        const party = isResumed ? withSightSeen(dungeon, omit(previous, 'said'), madeOut) : startingState(dungeon, walk, previous, madeOut)

        this.withParty(dungeon, party)
        const marks = marksOffered(dungeon, party, condition => this.holds(condition))
        const said = line === undefined ? {} : { line: this.host.withValues(line) }

        this.host.stopAt({ type: 'walk', walk, dungeon, marksOffered: marks, sight, sightFraction, ...said }, isResumed ? undefined : 'enter')
        return true
    }

    /** Whether what a square plays waits for `arriveNow`. */
    get isArriving(): boolean {
        return this.heldArrival !== null
    }

    /** Plays what the last command held back. Nothing happens when nothing waits. */
    arriveNow() {
        const arrival = this.heldArrival

        this.heldArrival = null
        this.arrive(arrival)
    }

    /** What a square was to play is given up: the story moved elsewhere. */
    forgetArrival() {
        this.heldArrival = null
    }

    /**
     * Plays a command of the walk shown. Null, and nothing done, when no walk is shown. With `holdsArrival`, the walk
     * shows the party on the square it stepped onto, and the scene or the way out there waits for `arriveNow`. A locked
     * door, which the party does not move to, plays its scene at once.
     */
    command(command: WalkCommand, holdsArrival = false): WalkOutcome | null {
        this.arriveNow()
        const walking = this.walking()

        if (walking === null) {
            return null
        }
        const holds = (condition: StoredCondition) => this.holds(condition)
        const moved = moveParty(walking.dungeon, walking.party, command, mark => isLockedDoor(mark, holds), this.madeOutIn(walking.dungeon))
        const isBump = moved.outcome === 'locked'
        const isStep = moved.outcome === 'stepped'

        this.host.moveOn()
        this.withParty(walking.dungeon, moved.state)
        this.say(undefined)

        if (isStep) {
            this.host.setSnapshot(playValueNodes(this.host.values, this.host.snapshot(), walking.dungeon.everyStep?.changes ?? []))
            // The squares seen from the new square are those in the sight the step's changes leave, a candle burnt down included.
            this.withParty(walking.dungeon, withSightSeen(walking.dungeon, { ...moved.state, seen: walking.party.seen }, this.madeOutIn(walking.dungeon)))
            this.seeAsFarAsNow(walking.dungeon)
        }

        if (isStep || isBump) {
            // The square's mark first: the dungeon's every step plays only where the square does nothing of its own.
            const arrival = arrivalAt(walking.dungeon, moved.state, moved.target, holds, isBump)
                ?? (isStep ? everyStepArrival(walking.dungeon, moved.target, holds) : null)

            if (holdsArrival && isStep && arrival !== null && this.stopsWalk(arrival)) {
                this.heldArrival = arrival
            } else {
                this.arrive(arrival)
            }
        }
        return moved.outcome
    }

    /**
     * Plays the scene of the Menu button of the walk shown, the walk resuming where the party stands once it is over: a
     * stop the log does not tell, which going back returns to. False, and nothing done, without a walk or its menu.
     */
    openMenu(): boolean {
        this.arriveNow()
        const walking = this.walking()
        const sceneId = walking?.walk.menuSceneId

        if (walking === null || sceneId === undefined) {
            return false
        }
        this.host.moveOn()
        this.say(undefined)
        this.host.stopAt(this.host.snapshot().step)
        this.host.playMarkScene(sceneId, walking.walk.id)
        this.host.playUntilStop()
        return true
    }

    /**
     * Plays a node of walks: a walk, entered as `enter` does, or what a scene moves the party with, `[stop walking]` and
     * `[place party]`. Whether the story stops there.
     */
    play(node: StoredWalk | StoredStopWalking | StoredPlaceParty | StoredObserve): boolean {
        if (node.type === 'walk') {
            return this.enter(node)
        }

        if (node.type === 'observe') {
            return this.observe(node)
        }
        const walkId = node.type === 'stopWalking' ? this.host.walkPlaying(true) : null

        if (node.type === 'placeParty') {
            this.placeParty(node)
        } else if (walkId !== null) {
            this.stop(walkId, node.value)
        }
        return false
    }

    /**
     * `[observe]`, in a scene a walk plays: the party observes its square. A mark there played when observed plays
     * its scene now, or has its line said at once, on a page of the scene; elsewhere that page says the `otherwise` line,
     * when there is one. Nothing happens outside a walk. Whether the story stops there, at the line's page.
     */
    private observe(node: StoredObserve): boolean {
        const walkId = this.host.walkPlaying(false)
        const walked = walkId === null ? null : this.walkedIn(walkId)

        if (walked === null) {
            return false
        }
        const { dungeon, party } = walked

        // Resuming on the line's page: a once mark was played as its line was said, so the line kept with the party is said again.
        if (this.host.resumes() && party.said !== undefined) {
            this.host.showText({ pages: observedPages(node, dungeon, party.square, party.said) })
            return true
        }
        const played = observedAt(dungeon, party, condition => this.holds(condition))
        const kept = omit(played?.once === true ? withPlayed(party, party.square) : party, 'said')
        const line = played?.type === 'line' ? wordsIn(played.line, this.host.project) : played === null ? node.otherwise : undefined

        this.withParty(dungeon, line === undefined ? kept : { ...kept, said: line })

        if (played?.type === 'scene') {
            this.host.playObservedScene(played.sceneId, node.id)
        }

        if (line !== undefined) {
            this.host.showText({ pages: observedPages(node, dungeon, party.square, line) })
        }
        return line !== undefined
    }

    /** The dungeon the party is in during the walk of `walkId`, and where it stands there. Null when it is in none. */
    private walkedIn(walkId: string): { dungeon: StoredDungeon; party: DungeonWalkState } | null {
        const states = this.host.snapshot().dungeons
        const dungeon = dungeonsOf(this.host.project).find(candidate => states?.[candidate.id]?.walkId === walkId)
        const party = dungeon === undefined ? undefined : states?.[dungeon.id]

        return dungeon === undefined || party === undefined ? null : { dungeon, party }
    }

    /** Whether a condition holds, as the playthrough stands. */
    private holds(condition: StoredCondition): boolean {
        return this.host.values.holds(this.host.snapshot(), condition)
    }

    /**
     * Ends the walk of `walkId`, as `[stop walking: Fled]` asks in a scene it plays: the party is no longer in it, and its
     * dungeon's decision holds its value named like `value`, when it has one.
     */
    private stop(walkId: string, value: string) {
        const walked = this.walkedIn(walkId)

        if (walked === null) {
            return
        }
        const { dungeon, party } = walked

        this.withParty(dungeon, omit(party, 'walkId'))
        const valueId = this.host.project.decisions.find(decision => decision.id === dungeon.decisionId)?.values
            .find(candidate => normalizeName(candidate.name) === normalizeName(value))?.id

        if (valueId !== undefined) {
            this.host.setSnapshot(this.host.values.decide(this.host.snapshot(), dungeon.decisionId, valueId))
        }
    }

    /**
     * `[place party: Undercroft 6,2 facing west]`: the party stands on a floor square of the dungeon, facing that way or
     * as it faced (north in a dungeon it never entered), nothing playing there; a walk of that dungeon resumes there.
     * Nothing happens on any other square.
     */
    private placeParty(node: StoredPlaceParty) {
        const dungeon = dungeonsOf(this.host.project).find(candidate => candidate.id === node.dungeonId)
        const [column = 0, row = 0] = node.square.split(',').map(Number)

        if (dungeon !== undefined) {
            this.placeIn(dungeon, { square: { column, row }, ...(node.facing === undefined ? {} : { facing: node.facing }) })
        }
    }

    /** Sends the party to a mark of the walk shown, as `markReached` finds it. Nothing happens when it does nothing. */
    reachMark(letter: string) {
        const walking = this.walking()
        const reached = walking === null ? null : markReached(walking.dungeon, walking.party, letter, condition => this.holds(condition))

        if (walking === null || reached === null) {
            return
        }
        this.host.moveOn()

        if (!reached.isBump) {
            this.withParty(walking.dungeon, placedParty(walking.dungeon, walking.party, reached.square, this.madeOutIn(walking.dungeon)))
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

        if (walking !== null) {
            this.placeIn(walking.dungeon, placed)
        }
    }

    /** Puts the party on a floor square of a dungeon, facing a way; a square or a facing left out stays as it is. */
    private placeIn(dungeon: StoredDungeon, placed: { square?: SquarePlace; facing?: WalkFacing }) {
        const party = this.host.snapshot().dungeons?.[dungeon.id]
        const square = placed.square ?? party?.square

        if (square !== undefined && dungeonSquare(dungeon, square).kind === 'floor') {
            const facing = placed.facing ?? party?.facing ?? 'north'

            this.withParty(dungeon, placedParty(dungeon, { ...party, seen: party?.seen ?? '', square, facing }, square, this.madeOutIn(dungeon)))
        }
    }

    /** What the walk shown says in the box under the view, until the party moves again: nothing, when undefined. */
    private say(line: string | undefined) {
        const snapshot = this.host.snapshot()
        const step = snapshot.step

        if (step.type === 'walk' && step.line !== line) {
            this.host.setSnapshot({ ...snapshot, step: line === undefined ? omit(step, 'line') : { ...step, line } })
        }
    }

    /** Whether what a square plays takes over from the walk: all but a line of one page, which the walk's own box says. */
    private stopsWalk(arrival: Arrival): boolean {
        return arrival.type !== 'line' || textPages(wordsIn(arrival.line, this.host.project) ?? '').length > 1
    }

    /**
     * Says a mark's line: in the box of the walk shown, or, for a longer one, on pages of its own first, a stop like a
     * scene's, the walk shown again saying the last of them.
     */
    private sayLine(
        arrival: Extract<Arrival, { type: 'line' }>,
        { walk, dungeon, party }: { walk: StoredWalk; dungeon: StoredDungeon; party: DungeonWalkState },
    ) {
        const line = wordsIn(arrival.line, this.host.project)
        const played = arrival.once ? withPlayed(party, arrival.square) : party

        if (line === undefined || textPages(line).length < 2) {
            this.withParty(dungeon, played)
            this.say(line === undefined ? undefined : this.host.withValues(line))
            return
        }
        this.host.stopAt(this.host.snapshot().step, 'mark')
        // Kept until its last page is reached: a playthrough saved before says the line again.
        this.withParty(dungeon, { ...played, said: line })
        this.host.showText(walkText(walk, dungeon, arrival.square, line, this.host.project))
    }

    /** The walk shown seeing as far as its dungeon's sight reaches now: a candle its every step burns narrows the view at once. */
    private seeAsFarAsNow(dungeon: StoredDungeon) {
        const snapshot = this.host.snapshot()
        const step = snapshot.step
        const { squares: sight, fraction: sightFraction } = this.sightIn(dungeon)

        if (step.type === 'walk' && (step.sight !== sight || step.sightFraction !== sightFraction)) {
            this.host.setSnapshot({ ...snapshot, step: { ...step, sight, sightFraction } })
        }
    }

    /** How far the party sees in a dungeon now, a counter's count read as it stands, its decimals kept. */
    private sightIn(dungeon: StoredDungeon): DungeonSightReach {
        return dungeonSightReach(dungeon, counterId => this.host.values.amountOf(this.host.snapshot(), counterId))
    }

    /** How many squares on the party makes out in a dungeon now, which its map marks as seen. */
    private madeOutIn(dungeon: StoredDungeon): number {
        return squaresMadeOut(this.sightIn(dungeon))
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
     * A line of one page is no stop: the walk shown says it.
     */
    private arrive(arrival: Arrival | null) {
        const walking = this.walking()

        if (arrival === null || walking === null) {
            return
        }

        if (arrival.type === 'line') {
            this.sayLine(arrival, walking)
            return
        }
        this.host.stopAt(this.host.snapshot().step, arrival.type === 'wayOut' ? 'leave' : 'mark')

        if (arrival.type === 'wayOut') {
            this.withParty(walking.dungeon, omit(walking.party, 'walkId'))
            this.host.setSnapshot(this.host.values.decide(this.host.snapshot(), walking.dungeon.decisionId, arrival.valueId))
        } else {
            this.withParty(walking.dungeon, arrival.once ? withPlayed(walking.party, arrival.square) : walking.party)
            this.host.playMarkScene(arrival.sceneId, walking.walk.id)
        }
        this.host.playUntilStop()
    }
}

/**
 * The pages an observation says a line on: narrations, under an identifier of the observation, the dungeon and the
 * square, so that the line of each square is read, and kept on a screen, on its own.
 */
function observedPages(node: StoredObserve, dungeon: StoredDungeon, square: SquarePlace, line: string): StoredPage[] {
    return pagesSaying(textPages(line), linePageId(node.id, `${dungeon.id}:${squarePlaceText(square)}`))
}

/**
 * A line longer than a page said during a walk, the walk's box saying the last of it. Its pages' identifier holds the
 * walk, the square, and the letter of the mark saying it or `step` for every step: each line is read on its own.
 */
function walkText(walk: StoredWalk, dungeon: StoredDungeon, square: SquarePlace, line: string, project: ProjectDocument): TextAhead {
    const mark = dungeonSquare(dungeon, square).mark
    const saidBy = mark?.line !== undefined && wordsIn(mark.line, project) === line ? mark.letter : 'step'
    const texts = textPages(line)

    return {
        pages: pagesSaying(texts.slice(0, -1), linePageId(walk.id, `${dungeon.id}:${squarePlaceText(square)}:${saidBy}`)),
        closing: { type: 'walk', walk, line: required(texts.at(-1)) },
    }
}
