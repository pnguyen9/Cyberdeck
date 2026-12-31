import type {
    ChoiceNode,
    ConditionNode,
    Directive,
    DungeonDeclaration,
    GridNode,
    ImportedChapter,
    ImportProblem,
    ImportResult,
    LoopNode,
    StoryNode,
} from './importTypes'

/** A control directive alone on its line, as the import reads it. */
export interface WrittenControl {
    directive: Directive
    /** The text after the colon, as `argumentText` gives it. */
    text: string
    line: number
}

/** A condition or a loop, open until its `[end]`. */
export type OpenBlock = ConditionNode | LoopNode

/** What the reading of a control directive may see and change of the import under way. */
export interface ControlContext {
    /** What the import has read so far: declarations go straight into it. */
    readonly result: ImportResult
    addProblem(severity: ImportProblem['severity'], code: ImportProblem['code'], line: number, subject?: string, suggestion?: string): void
    /** Adds a node where the text is: in the innermost open block, else in the current chapter. */
    addNode(node: StoryNode): void
    /** Adds a node below the stage directives written above it, which become a stage node first. */
    addNodeAfterStage(node: StoryNode): void
    /** Turns the stage directives written above into a stage node, so that what follows comes after them. */
    flushPendingDirectives(): void
    /** The chapter the text is in, an untitled one opened when there is none. */
    ensureChapter(line: number): ImportedChapter
    /** Opens a choice: the `> …` lines right under it are its options. */
    openChoice(choice: ChoiceNode): void
    hasOpenChoice(): boolean
    /** A grid just read, which the `> …` line right under it may give a caption. */
    awaitCaption(grid: GridNode): void
    /** A text said outside the story's pages, cut like them, its page breaks marked in it: in the text box, or during a walk. */
    cutInPages(text: string, box: 'textBox' | 'walk'): string
    /** Whether the project or the text names this decision or counter. */
    isValueKnown(name: string): boolean
    /** Adds a condition or a loop below the stage directives above it, then opens it: what follows goes into it. */
    openBlock(block: OpenBlock): void
    innermostBlock(): OpenBlock | undefined
    /** Closes the innermost open block, below the stage directives written above. */
    closeBlock(): void
    /** Whether a `[break]` written here has a loop to leave: an open one, or the one the text is edited in. */
    isInsideLoop(): boolean
    /** Opens a dungeon's map: the lines up to `[end]` are its rows. */
    openDungeon(dungeon: DungeonDeclaration): void
}

export type ControlHandler = (written: WrittenControl, context: ControlContext) => void

/** The text after the colon as a problem's subject: none when nothing is written there. */
export function subjectOf(text: string): string | undefined {
    return text === '' ? undefined : text
}
