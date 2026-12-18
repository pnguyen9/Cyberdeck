import type { ImportProblem } from '@cyberdeck/core'

/** A problem of a text as listed under it: its line, when it has one, and what is wrong, worded. */
export interface ProblemLine {
    severity: ImportProblem['severity']
    /** `Line 4`, or null for a problem of the whole text. */
    lineLabel: string | null
    text: string
}

/** The problems of a text, worded for the list under it. */
export function problemLines(
    problems: readonly ImportProblem[],
    describeProblem: (problem: ImportProblem) => string,
    lineLabel: (line: number) => string,
): ProblemLine[] {
    return problems.map(problem => ({
        severity: problem.severity,
        lineLabel: problem.line > 0 ? lineLabel(problem.line) : null,
        text: describeProblem(problem),
    }))
}
