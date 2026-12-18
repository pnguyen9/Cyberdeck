import { isAbsolute, join, relative, resolve } from 'node:path'

/** The host of the page's private address: `<scheme>://app/…`. */
const PAGE_HOST = 'app'

/**
 * What a request to the page's address asks for:
 * - `route`: the first route whose prefix starts the path, with the rest of the path, decoded;
 * - `page`: a file of the page's folder, its `index.html` for the folder itself;
 * - `none`: anything else, a path outside the page's folder or another host included.
 */
export type AppRequest<Route>
    = { kind: 'route'; route: Route; rest: string }
        | { kind: 'page'; path: string }
        | { kind: 'none' }

/** Which route or file of the page's folder an address of the page names. Reads nothing on the disk. */
export function resolveAppRequest<Route extends { prefix: string }>(url: string, pageFolder: string, routes: readonly Route[]): AppRequest<Route> {
    const address = new URL(url)

    if (address.host !== PAGE_HOST) {
        return { kind: 'none' }
    }
    const route = routes.find(candidate => address.pathname.startsWith(candidate.prefix))

    if (route !== undefined) {
        const rest = decodedPath(address.pathname.slice(route.prefix.length))

        return rest === null ? { kind: 'none' } : { kind: 'route', route, rest }
    }
    const pathname = decodedPath(address.pathname)

    if (pathname === null) {
        return { kind: 'none' }
    }
    const path = resolve(pageFolder, `.${pathname}`)
    const pathInFolder = relative(pageFolder, path)

    if (pathInFolder.startsWith('..') || isAbsolute(pathInFolder)) {
        return { kind: 'none' }
    }
    return { kind: 'page', path: path === resolve(pageFolder) ? join(path, 'index.html') : path }
}

/** A path with its escapes decoded, `%2F` and `%5C` included, so the folder check sees them. Null when malformed. */
function decodedPath(pathname: string): string | null {
    try {
        return decodeURIComponent(pathname)
    } catch {
        return null
    }
}
