import { letteredName } from '../format/cardNames'
import { normalizeName } from '../format/names'
import { pictureNameOf, valueNamedIn, valuePictureIn } from '../format/valueTags'
import type { PictureWords, PositionWord, StageInstruction } from '../importer/stageInstruction'
import type {
    Decision,
    Background,
    Character,
    CardRef,
    CharacterPicture,
    Environment,
    Expression,
    MusicTrack,
    SoundEffect,
    Illustration,
    VideoClip,
    Placement,
    PositionPreset,
    ProjectDocument,
    StageCommand,
    ValueAround,
} from '../format/storyFormat'

/** What an import added to the registry, for the import preview: a typo shows up here as an unexpected entry. */
export interface RegistryCreations {
    characters: string[]
    expressions: { character: string; expression: string }[]
    backgrounds: string[]
    music: string[]
    sounds: string[]
    illustrations: string[]
    videos: string[]
}

/** Expression of a character entering without one: `[enter: marie left]`. */
const DEFAULT_EXPRESSION = 'normal'

/**
 * The project's characters, backgrounds, music, sounds, illustrations and videos plus those an import creates, found by name
 * ignoring case. Works on copies: the project given is left untouched.
 */
export class StageRegistry {
    readonly characters: Character[]
    readonly backgrounds: Background[]
    readonly music: MusicTrack[]
    readonly sounds: SoundEffect[]
    readonly positions: readonly PositionPreset[]
    readonly illustrations: Illustration[]
    readonly videos: VideoClip[]
    readonly created: RegistryCreations = {
        characters: [],
        expressions: [],
        backgrounds: [],
        music: [],
        sounds: [],
        illustrations: [],
        videos: [],
    }

    /**
     * `decisionNamed` finds the decision a tag names in braces, as in `[card1: {Drawn}]`, whose values
     * name the pictures it may show. Without it, the name in braces is taken as written.
     */
    constructor(
        project: ProjectDocument,
        private readonly environment: Environment,
        private readonly decisionNamed: (name: string) => Decision | undefined = () => undefined,
    ) {
        this.characters = project.characters.map(character => ({ ...character, expressions: [...character.expressions] }))
        this.backgrounds = [...project.backgrounds]
        this.music = [...project.music]
        this.sounds = [...project.sounds]
        this.illustrations = [...project.illustrations]
        this.videos = [...project.videos]
        this.positions = project.positions
    }

    vocabulary() {
        return { characterNames: this.characters.map(character => character.name), positionNames: this.positions.map(preset => preset.name) }
    }

    character(name: string): Character {
        let character = findNamed(this.characters, name)

        if (character === undefined) {
            character = { id: this.environment.createId(), name, expressions: [], drawnFacing: null }
            this.characters.push(character)
            this.created.characters.push(name)
        }
        return character
    }

    expression(character: Character, name: string): Expression {
        // A character showing another's pictures names them on the lender too, where their files go.
        const lender = this.characters.find(candidate => candidate.id === character.picturesFrom)

        if (lender !== undefined && lender !== character) {
            this.expression(lender, name)
        }
        let expression = findNamed(character.expressions, name)

        if (expression === undefined) {
            expression = { id: this.environment.createId(), name, assetId: null }
            character.expressions.push(expression)
            this.created.expressions.push({ character: character.name, expression: name })
        }
        return expression
    }

    background(name: string): Background {
        let background = findNamed(this.backgrounds, name)

        if (background === undefined) {
            background = { id: this.environment.createId(), name, assetId: null }
            this.backgrounds.push(background)
            this.created.backgrounds.push(name)
        }
        return background
    }

    musicTrack(name: string): MusicTrack {
        let track = findNamed(this.music, name)

        if (track === undefined) {
            track = { id: this.environment.createId(), name, assetId: null }
            this.music.push(track)
            this.created.music.push(name)
        }
        return track
    }

    illustration(name: string): Illustration {
        let illustration = findNamed(this.illustrations, name)

        if (illustration === undefined) {
            illustration = { id: this.environment.createId(), name, assetId: null }
            this.illustrations.push(illustration)
            this.created.illustrations.push(name)
        }
        return illustration
    }

    video(name: string): VideoClip {
        let video = findNamed(this.videos, name)

        if (video === undefined) {
            video = { id: this.environment.createId(), name, assetId: null }
            this.videos.push(video)
            this.created.videos.push(name)
        }
        return video
    }

    soundEffect(name: string): SoundEffect {
        let sound = findNamed(this.sounds, name)

        if (sound === undefined) {
            sound = { id: this.environment.createId(), name, assetId: null }
            this.sounds.push(sound)
            this.created.sounds.push(name)
        }
        return sound
    }

    /** Preset names were checked by the import, which only recognizes the project's presets. */
    placement(position: PositionWord): Placement {
        if (position.type === 'exact') {
            return { type: 'exact', x: position.x }
        }
        const preset = findNamed([...this.positions], position.name)

        if (preset === undefined) {
            throw new Error(`Unknown position "${position.name}"`)
        }
        return { type: 'preset', presetId: preset.id }
    }

    /** Has a character show another's pictures, making either when the story names it first here. */
    sharePictures(name: string, from: string) {
        const lender = this.character(from)
        const borrower = this.character(name)

        this.characters[this.characters.indexOf(borrower)] = { ...borrower, picturesFrom: lender.id }
    }

    /**
     * The decision a name in braces stands for, as in `{Drawn}` or `attack-{Foe}`, with each of its values' picture
     * names and what the command keeps of it. Undefined for an ordinary name.
     */
    private valueDecision(name: string): { names: string[]; chosen: { from: string; around?: ValueAround } } | undefined {
        const picture = valuePictureIn(name)
        const decision = picture === null ? undefined : this.decisionNamed(picture.decision)

        if (picture === null || decision === undefined) {
            return undefined
        }
        const { around } = picture
        const isAlone = around.before === '' && around.after === ''

        return {
            names: decision.values.map(value => pictureNameOf(value.name, isAlone ? undefined : around)),
            chosen: { from: decision.id, ...(isAlone ? {} : { around }) },
        }
    }

    /** An expression named, or with `{Decision}`, one per value, the first shown until the tag plays. */
    private expressionChosen(character: Character, name: string): { expressionId: string; from?: string; around?: ValueAround } {
        const decision = this.valueDecision(name)

        if (decision === undefined) {
            return { expressionId: this.expression(character, name).id }
        }
        const expressions = decision.names.map(pictureName => this.expression(character, pictureName))

        return { expressionId: expressions[0]?.id ?? this.expression(character, DEFAULT_EXPRESSION).id, ...decision.chosen }
    }

    /** The command for an instruction, creating the entries it names. */
    resolve(instruction: StageInstruction): StageCommand {
        switch (instruction.type) {
            case 'background':
                return this.backgroundCommand(instruction.background)
            case 'transition':
                return { type: 'transition', name: instruction.name, durationMs: instruction.durationMs }
            case 'shake':
                return this.aimedCommand({ type: 'shake', strength: instruction.strength, durationMs: instruction.durationMs }, instruction.character)
            case 'flash':
                return this.aimedCommand({ type: 'flash', color: instruction.color, durationMs: instruction.durationMs }, instruction.character)
            case 'party':
                return {
                    type: 'party',
                    members: instruction.members.map(member => this.picture(member)),
                    ...(instruction.atTop ? { atTop: true as const } : {}),
                    ...(instruction.hiddenWhileWalking ? { hiddenWhileWalking: true as const } : {}),
                }
            case 'frame':
                return { type: 'frame', ...this.aimedCard(instruction.character), picture: this.pictureOrNone(instruction.picture) }
            case 'overlay':
                return {
                    type: 'overlay',
                    ...this.aimedCard(instruction.character),
                    picture: this.pictureOrNone(instruction.picture),
                    ...(instruction.behind ? { behind: true as const } : {}),
                }
            case 'foes':
                return { type: 'foes', members: instruction.members.map(member => this.picture(member)) }
            case 'removeFoes': {
                const cardsFrom = instruction.foes.flatMap(name => this.cardDecision(name) ?? [])
                const foes = instruction.foes.filter(name => this.cardDecision(name) === undefined).map(name => this.card(name))

                return { type: 'removeFoes', foes, ...(cardsFrom.length === 0 ? {} : { cardsFrom }) }
            }
            case 'addFoe':
                return this.addFoeCommand(instruction.member)
            case 'illustration':
                return this.illustrationCommand(instruction.illustration)
            case 'music': {
                const musicId = instruction.track === null ? null : this.musicTrack(instruction.track).id

                return { type: 'music', musicId, ...(musicId !== null && instruction.once === true ? { once: true as const } : {}) }
            }
            case 'sound':
            case 'voice':
                return { type: instruction.type, soundId: this.soundEffect(instruction.sound).id }
            case 'video':
                return { type: 'video', videoId: this.video(instruction.video).id }
            case 'enter':
                return this.enterCommand(instruction)
            case 'exit':
                return { type: 'exit', characterId: this.character(instruction.character).id, animation: instruction.animation }
            case 'move':
                return this.moveCommand(instruction)
            case 'expression':
                return this.expressionCommand(instruction)
            case 'wait':
                return { type: 'wait', seconds: instruction.seconds }
            default:
                // Fades, tints, modes, the place and a party check name nothing to create: their command is as read.
                return instruction
        }
    }

    /** An effect on the whole stage, or aimed at the character named. */
    private aimedCommand(command: Extract<StageCommand, { type: 'shake' | 'flash' }>, character: string | null): StageCommand {
        return character === null ? command : { ...command, ...this.aimedCard(character) }
    }

    /** The decision whose value names a card, `{Aim}`. Undefined for a card named as such. */
    private cardDecision(name: string): string | undefined {
        const decision = valueNamedIn(name)

        return decision === null ? undefined : this.decisionNamed(decision)?.id
    }

    /** The card an effect, a frame, an overlay or a gauge is aimed at: named, or a decision's value, `on {Aim}`, read as it plays. */
    aimedCard(name: string): { characterId: string; letter?: string; cardFrom?: string } {
        const cardFrom = this.cardDecision(name)

        return cardFrom === undefined ? this.card(name) : { characterId: '', cardFrom }
    }

    /** `[foes: add Rat]`, or `[foes: add {Kind}]` with each value's character, the first value's until the tag plays. */
    private addFoeCommand(member: PictureWords): StageCommand {
        const decisionName = valueNamedIn(member.character)
        const decision = decisionName === null ? undefined : this.decisionNamed(decisionName)

        if (decision === undefined) {
            return { type: 'addFoe', member: this.picture(member) }
        }
        const members = decision.values.map(value => [value.id, this.picture({ ...member, character: value.name })] as const)
        const [first] = members

        return {
            type: 'addFoe',
            member: first?.[1] ?? this.picture(member),
            byValue: { decisionId: decision.id, members: Object.fromEntries(members) },
        }
    }

    /**
     * The card a name names: a character named so whole, else, for `Rat A`, the foe lettered A of the character Rat,
     * created when the story has neither.
     */
    card(name: string): CardRef {
        const lettered = findNamed(this.characters, name) === undefined ? letteredName(name) : null

        return lettered === null ? { characterId: this.character(name).id } : { characterId: this.character(lettered.name).id, letter: lettered.letter }
    }

    /** A character's picture, its `normal` one unless another is named. */
    private picture(words: PictureWords): CharacterPicture {
        const character = this.character(words.character)

        return { characterId: character.id, expressionId: this.expression(character, words.expression ?? DEFAULT_EXPRESSION).id }
    }

    private pictureOrNone(words: PictureWords | null): CharacterPicture | null {
        return words === null ? null : this.picture(words)
    }

    /** A background named, or with `{Decision}`, one per value, the first shown until the tag plays. */
    private backgroundCommand(name: string): StageCommand {
        const decision = this.valueDecision(name)

        if (decision !== undefined) {
            const backgrounds = decision.names.map(pictureName => this.background(pictureName))

            return { type: 'background', backgroundId: backgrounds[0]?.id ?? this.background(name).id, ...decision.chosen }
        }
        return { type: 'background', backgroundId: this.background(name).id }
    }

    /** As a background, with none for `[illustration: none]`. */
    private illustrationCommand(name: string | null): StageCommand {
        const decision = name === null ? undefined : this.valueDecision(name)

        if (decision !== undefined) {
            const [first] = decision.names.map(pictureName => this.illustration(pictureName))

            return { type: 'illustration', illustrationId: first?.id ?? null, ...decision.chosen }
        }
        return { type: 'illustration', illustrationId: name === null ? null : this.illustration(name).id }
    }

    private enterCommand(instruction: Extract<StageInstruction, { type: 'enter' }>): StageCommand {
        const character = this.character(instruction.character)
        const chosen = this.expressionChosen(character, instruction.expression ?? DEFAULT_EXPRESSION)

        return {
            type: 'enter',
            characterId: character.id,
            expressionId: chosen.expressionId,
            ...(chosen.from === undefined ? {} : { from: chosen.from }),
            ...(chosen.around === undefined ? {} : { around: chosen.around }),
            placement: instruction.position === null ? { type: 'auto' } : this.placement(instruction.position),
            facing: instruction.facing,
            depth: instruction.depth,
            animation: instruction.animation,
        }
    }

    private moveCommand(instruction: Extract<StageInstruction, { type: 'move' }>): StageCommand {
        return {
            type: 'move',
            characterId: this.character(instruction.character).id,
            placement: instruction.position === null ? null : this.placement(instruction.position),
            depth: instruction.depth,
            animation: instruction.animation,
        }
    }

    private expressionCommand(instruction: Extract<StageInstruction, { type: 'expression' }>): StageCommand {
        const character = this.character(instruction.character)
        const chosen = this.expressionChosen(character, instruction.expression)

        return {
            type: 'expression',
            characterId: character.id,
            expressionId: chosen.expressionId,
            ...(chosen.from === undefined ? {} : { from: chosen.from }),
            ...(chosen.around === undefined ? {} : { around: chosen.around }),
            ...(instruction.turn === null ? {} : { turn: instruction.turn }),
        }
    }
}

function findNamed<Entry extends { name: string }>(entries: Entry[], name: string): Entry | undefined {
    return entries.find(entry => normalizeName(entry.name) === normalizeName(name))
}
