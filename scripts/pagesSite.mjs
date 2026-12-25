// Assembles the site GitHub Pages publishes, https://pnguyen9.github.io/Cyberdeck/, into site/: both
// applications' web builds in cyberdeck/ and datajack/, the guide in guide/, the sample stories in
// sample/ (each a text per language and the zip of its files, linked from the guide), and at the root a page
// sending players to Datajack.
// The applications are built first, unless --no-build says their dist/ folders are ready.
//   npm run pages
// The workflow .github/workflows/pages.yml runs it on each release tag, then publishes site/.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { guideFolder, isPublishedGuideFile } from './guideLayout.mjs'
import { repositoryRoot as root } from './repositoryLayout.mjs'
import { isPublishedSampleFile } from './sampleFiles.mjs'
import { APPLICATIONS, runWorkspaceScript } from './workspaces.mjs'

const site = join(root, 'site')
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

if (!process.argv.includes('--no-build')) {
    for (const { workspace } of APPLICATIONS) {
        runWorkspaceScript('build', workspace)
    }
}

rmSync(site, { recursive: true, force: true })
mkdirSync(site, { recursive: true })

for (const { workspace } of APPLICATIONS) {
    cpSync(join(root, 'packages', workspace, 'dist'), join(site, workspace), { recursive: true })
}
cpSync(join(root, guideFolder), join(site, 'guide'), { recursive: true, filter: isPublishedGuideFile })
cpSync(join(root, 'docs', 'sample'), join(site, 'sample'), { recursive: true, filter: isPublishedSampleFile })
writeFileSync(join(site, 'index.html'), rootRedirect())
console.log(`The site of ${version} is in ${site}`)

// The site's root sends players straight to Datajack: Cyberdeck is for authors, who find its address
// in the README. A meta refresh, since GitHub Pages has no redirects; the link is for when it is off.
function rootRedirect() {
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; base-uri 'none'; form-action 'none'">
<meta http-equiv="refresh" content="0; url=datajack/">
<title>Datajack</title>
<link rel="icon" href="datajack/icon.svg" type="image/svg+xml">
</head>
<body>
<p><a href="datajack/">Datajack</a></p>
</body>
</html>
`
}
