/** What a grid's layout reads of it: its size, and whether its tiles touch. */
export interface GridShape {
    columns: number
    rows: number
    edgeToEdge?: true
}

/** The space between a grid's tiles, in the interface's pixels: none on a grid edge to edge. */
export function gridGap(grid: GridShape): number {
    return grid.edgeToEdge === true ? 0 : 6
}

/** The size of a grid's square tiles, as large as the area allows. */
export function gridTileSize(area: { width: number; height: number }, grid: GridShape): number {
    const gap = gridGap(grid)

    return Math.floor(Math.min((area.width - gap * (grid.columns - 1)) / grid.columns, (area.height - gap * (grid.rows - 1)) / grid.rows))
}
