import { describe, expect, it } from 'vitest'
import { join, resolve } from 'node:path'
import { resolveAppRequest } from '../src/appRequest.js'

const pageFolder = resolve('/apps', 'Cyberdeck', 'app')
const assetsRoute = { prefix: '/project-assets/', name: 'assets' }
const routes = [assetsRoute]

function requestFor(path: string) {
    return resolveAppRequest(`cyberdeck://app${path}`, pageFolder, routes)
}

describe('a request for a file of the page', () => {
    it('names the file under the page folder', () => {
        expect(requestFor('/index.html')).toEqual({ kind: 'page', path: join(pageFolder, 'index.html') })
        expect(requestFor('/assets/main.js')).toEqual({ kind: 'page', path: join(pageFolder, 'assets', 'main.js') })
    })

    it('names the folder\'s index for the folder itself', () => {
        expect(requestFor('/')).toEqual({ kind: 'page', path: join(pageFolder, 'index.html') })
    })

    it('decodes the path', () => {
        expect(requestFor('/images/a%20cover.png')).toEqual({ kind: 'page', path: join(pageFolder, 'images', 'a cover.png') })
    })

    it('stays in the folder when the address climbs above its root', () => {
        // The address parser removes dot segments, plain or escaped, and stops at the root.
        expect(requestFor('/../../etc/passwd')).toEqual({ kind: 'page', path: join(pageFolder, 'etc', 'passwd') })
        expect(requestFor('/%2e%2e/%2E%2E/etc/passwd')).toEqual({ kind: 'page', path: join(pageFolder, 'etc', 'passwd') })
    })

    it('treats a path that starts with two slashes as under the folder', () => {
        expect(requestFor('/%2Fetc/passwd')).toEqual({ kind: 'page', path: join(pageFolder, 'etc', 'passwd') })
        expect(requestFor('//etc/passwd')).toEqual({ kind: 'page', path: join(pageFolder, 'etc', 'passwd') })
    })
})

describe('a request outside the page folder', () => {
    it('is refused when escaped separators climb out of it', () => {
        expect(requestFor('/..%2F..%2Fetc%2Fpasswd')).toEqual({ kind: 'none' })
        expect(requestFor('/assets/..%2F..%2F..%2Fsecret')).toEqual({ kind: 'none' })
        expect(requestFor('/%2E%2E%2Fsecret')).toEqual({ kind: 'none' })
    })

    it('is refused for a sibling folder whose name starts with the page folder\'s', () => {
        expect(requestFor('/..%2Fapp-evil%2Findex.html')).toEqual({ kind: 'none' })
    })

    it('is refused for the folder above, and served when it climbs back into the page folder', () => {
        expect(requestFor('/..%2F')).toEqual({ kind: 'none' })
        expect(requestFor('/..%2Fapp%2Findex.html')).toEqual({ kind: 'page', path: join(pageFolder, 'index.html') })
    })

    it('is refused for an escaped path that cannot be decoded', () => {
        expect(requestFor('/%E0%A4%A')).toEqual({ kind: 'none' })
    })

    it('is refused for any other host', () => {
        expect(resolveAppRequest('cyberdeck://elsewhere/index.html', pageFolder, routes)).toEqual({ kind: 'none' })
        expect(resolveAppRequest('cyberdeck://app.evil/index.html', pageFolder, routes)).toEqual({ kind: 'none' })
    })
})

describe('a request under a route', () => {
    it('goes to the route with the rest of the path, decoded', () => {
        expect(requestFor('/project-assets/cover%20image.png')).toEqual({ kind: 'route', route: assetsRoute, rest: 'cover image.png' })
    })

    it('leaves to the route what the rest names, escaped separators included', () => {
        expect(requestFor('/project-assets/..%2F..%2Fsecret')).toEqual({ kind: 'route', route: assetsRoute, rest: '../../secret' })
    })

    it('matches the prefix as written in the address, not decoded', () => {
        expect(requestFor('/project%2Dassets/cover.png')).toEqual({ kind: 'page', path: join(pageFolder, 'project-assets', 'cover.png') })
    })

    it('goes to the first route whose prefix starts the path', () => {
        const firstRoute = { prefix: '/files/', name: 'first' }
        const secondRoute = { prefix: '/files/', name: 'second' }

        expect(resolveAppRequest('cyberdeck://app/files/a', pageFolder, [firstRoute, secondRoute]))
            .toEqual({ kind: 'route', route: firstRoute, rest: 'a' })
    })

    it('is refused when the rest cannot be decoded', () => {
        expect(requestFor('/project-assets/%ZZ')).toEqual({ kind: 'none' })
    })
})
