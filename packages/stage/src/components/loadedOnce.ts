/**
 * What `load` gives for each address, loaded the first time it is asked for and kept for every later
 * ask. Null for an address that cannot be loaded.
 */
export function loadedOnce<Loaded>(load: (url: string) => Promise<Loaded>): (url: string) => Promise<Loaded | null> {
    const loading = new Map<string, Promise<Loaded | null>>()

    return url => {
        let loaded = loading.get(url)

        if (loaded === undefined) {
            loaded = load(url).catch(() => null)
            loading.set(url, loaded)
        }
        return loaded
    }
}
