import { cyclesIn, folderGraphOf } from './importGraph.mjs'
import { repositoryRoot } from './repositoryLayout.mjs'
import { readImportGraph, sourceRootsOf } from './sourceImports.mjs'

// Part of `npm run lint`: fails when files, or the folders holding them, import each other in a loop.
const fileGraph = readImportGraph(repositoryRoot)
const folderGraph = folderGraphOf(fileGraph, sourceRootsOf(repositoryRoot))
const report = (kind, cycles) => cycles.map((group) => `${kind} import cycle: ${group.join(', ')}`)
const problems = [...report('File', cyclesIn(fileGraph)), ...report('Folder', cyclesIn(folderGraph))]

for (const problem of problems) console.error(problem)

process.exitCode = problems.length > 0 ? 1 : 0
