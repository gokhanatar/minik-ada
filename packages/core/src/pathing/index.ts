/**
 * Yol bulma (docs/20 §3.4). `grid`, `astar`, `cache`, `reach` saf ve aktarılabilirdir
 * (worker'a taşınabilir); `island` durumdan ızgara türetir.
 */
export { BOUNDS_1_0, canStep, cellIx, cellXZ, COST, createGrid, DIAG_U, diagCost, octile, PARCEL_CELLS, setCost, STEP_U, walkable, walkableAt, type Cell, type GridBounds, type NavGrid } from "./grid";
export { findPath, lineOfSight, type Path } from "./astar";
export { PATH_CACHE_SIZE, PathCache } from "./cache";
export { componentOf, components, reachable, stillConnected } from "./reach";
export { buildIslandNav, isShore, islandFootprints, nearestWalkable, objectCellCost, refreshIslandNav, setIslandWater, shoreCells, type Footprint, type IslandNav, type IslandNavOptions } from "./island";
