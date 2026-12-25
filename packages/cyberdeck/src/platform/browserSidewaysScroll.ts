import type { SidewaysScroll, SidewaysScrollElements } from '../projects/sidewaysScroll'

/** Two elements scrolled sideways as one, over the browser's scroll positions. */
export function createBrowserSidewaysScroll({ content, bar }: SidewaysScrollElements): SidewaysScroll {
    /** The element moved to follow the other: the scroll event that move causes is not the author's, and moves nothing back. */
    let following: HTMLElement | null = null

    function follow(leader: HTMLElement | null, follower: HTMLElement | null) {
        if (leader === null || follower === null) {
            return
        }

        if (following === leader) {
            following = null
            return
        }
        const before = follower.scrollLeft

        follower.scrollLeft = leader.scrollLeft
        // Already there, or at its end, it does not move, and no event follows.
        following = follower.scrollLeft === before ? following : follower
    }

    return {
        contentScrolled: () => { follow(content(), bar()) },
        barScrolled: () => { follow(bar(), content()) },
    }
}
