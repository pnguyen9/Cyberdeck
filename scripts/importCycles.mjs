import path from 'node:path'
import { cyclesIn, folderGraphOf, folderNodeOf } from './importGraph.mjs'
import { readImportGraph, sourceRootsOf } from './sourceImports.mjs'

// Part of `npm run lint`: fails when files, or the folders holding them, import each other in a loop.
const repositoryRoot = path.resolve(import.meta.dirname, '..')
const fileGraph = readImportGraph(repositoryRoot)
const sourceRoots = sourceRootsOf(repositoryRoot)
const folderGraph = folderGraphOf(fileGraph, (file) => folderNodeOf(file, sourceRoots))
const report = (kind, cycles) => cycles.map((group) => `${kind} import cycle: ${group.join(', ')}`)
const problems = [...report('File', cyclesIn(fileGraph)), ...report('Folder', cyclesIn(folderGraph))]

for (const problem of problems) console.error(problem)

process.exitCode = problems.length > 0 ? 1 : 0
