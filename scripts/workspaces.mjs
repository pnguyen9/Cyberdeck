import { execFileSync } from 'node:child_process'
import { repositoryRoot } from './repositoryLayout.mjs'

/** The two applications, by their product name and their workspace's folder under `packages/`. */
export const APPLICATIONS = [{ product: 'Cyberdeck', workspace: 'cyberdeck' }, { product: 'Datajack', workspace: 'datajack' }]

/**
 * Runs an npm script of a workspace, `npm run <script> -w @cyberdeck/<workspace>`, from the repository's root. Run
 * through `npm run`, it uses the npm and the Node that started it, whatever the shell's; run otherwise, the npm of
 * the PATH.
 */
export function runWorkspaceScript(script, workspace) {
    console.log(`· ${workspace}: ${script}`)
    const environment = { ...process.env }

    // VS Code's terminal sets it, which would turn Electron into plain Node.
    delete environment.ELECTRON_RUN_AS_NODE
    const npmCli = process.env.npm_execpath
    const [command, prefix] = npmCli === undefined ? ['npm', []] : [process.execPath, [npmCli]]

    execFileSync(command, [...prefix, 'run', script, '-w', `@cyberdeck/${workspace}`], {
        cwd: repositoryRoot,
        stdio: 'inherit',
        env: environment,
        shell: npmCli === undefined && process.platform === 'win32',
    })
}
