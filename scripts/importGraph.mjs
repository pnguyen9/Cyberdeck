import path from 'node:path'

/**
 * Import cycles in a graph of files, and in the graph of the folders that hold them. A cycle, even of types alone,
 * means two modules or two folders share a notion that belongs in a third one both can import.
 */

/**
 * The node a file counts as in the folder graph: its folder, or the file itself when it sits directly in one of the
 * source roots, whose loose files are each a leaf or a composition root of their own.
 */
export function folderNodeOf(file, sourceRoots) {
    const folder = path.posix.dirname(file)

    return sourceRoots.includes(folder) ? file : folder
}

/**
 * The folder graph of a file graph: an edge between two folders when a file of one imports a file of the other, the
 * loose files of the source roots counting as nodes of their own.
 */
export function folderGraphOf(fileGraph, sourceRoots) {
    const folderGraph = new Map()
    const folderOf = (file) => folderNodeOf(file, sourceRoots)

    for (const [file, imported] of fileGraph) {
        const from = folderOf(file)
        const targets = folderGraph.get(from) ?? new Set()

        for (const importedFile of imported) {
            const target = folderOf(importedFile)

            if (target !== from) targets.add(target)
        }

        folderGraph.set(from, targets)
    }

    return folderGraph
}

/**
 * The groups of nodes that reach each other, each sorted, found by Tarjan's algorithm; a node alone is a group only
 * when it imports itself.
 */
export function cyclesIn(graph) {
    const indexOf = new Map()
    const lowLinkOf = new Map()
    const stack = []
    const onStack = new Set()
    const cycles = []
    const visit = (node) => {
        indexOf.set(node, indexOf.size)
        lowLinkOf.set(node, indexOf.get(node))
        stack.push(node)
        onStack.add(node)

        for (const target of graph.get(node) ?? []) {
            if (!indexOf.has(target)) {
                visit(target)
                lowLinkOf.set(node, Math.min(lowLinkOf.get(node), lowLinkOf.get(target)))
            } else if (onStack.has(target)) {
                lowLinkOf.set(node, Math.min(lowLinkOf.get(node), indexOf.get(target)))
            }
        }

        if (lowLinkOf.get(node) !== indexOf.get(node)) return

        const group = []
        let member

        do {
            member = stack.pop()
            onStack.delete(member)
            group.push(member)
        } while (member !== node)

        const importsItself = graph.get(node)?.has(node) === true

        if (group.length > 1 || importsItself) cycles.push(group.sort())
    }

    for (const node of graph.keys()) {
        if (!indexOf.has(node)) visit(node)
    }

    return cycles
}
