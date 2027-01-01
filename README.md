# Lanzhou 3D

Local Three.js viewer for map 17. Source only. Game assets and vendor runtime excluded. To run, supply the original offline prototype assets/ and vendor/ directories, mini.png and world.js alongside index.html. build.py rebuilds world.js using a local Map.pak and ../moxiang-format-research/map-index.json with NumPy and Pillow.

The build also requires ~/Downloads/客户端/resource/map/17.ttb. The 1024² little-endian uint16 grid begins at byte 8. We treat 1 as blocked and overlay steep STM triangles near ground level. Movement checks a 0.5-unit footprint in steps of at most 0.08 units, sliding along free axes. Run `node test.cjs` with a rebuilt world.js to check gate traversal and wall blocking.

All 137 GX_OBJECT placements are rendered as static meshes. Effect animation, original lighting, and exact material mapping remain incomplete.

Left-click the scene to walk. Shift speeds up travel. Direction keys, a new destination, reset or minimap teleport interrupt the current route. A* searches eight neighbours on a 0.5-unit grid in frame batches. Straight shortcuts check every crossed 0.1-unit mask cell with the same footprint as manual movement. Blocked or disconnected goals display 無法到達. Narrow openings can be missed by the search grid. Routes use walkability and distance without street labels or road weighting.
