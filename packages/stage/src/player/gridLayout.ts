/** The gap between a grid's tiles, in the interface's pixels. */
export const GRID_GAP = 6

/** The size of a grid's square tiles, as large as the area allows. */
export function gridTileSize(area: { width: number; height: number }, columns: number, rows: number): number {
    return Math.floor(Math.min((area.width - GRID_GAP * (columns - 1)) / columns, (area.height - GRID_GAP * (rows - 1)) / rows))
}
