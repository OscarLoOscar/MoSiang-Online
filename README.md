# MoSiang Online

Local Three.js viewer for map 17. Source only. Game assets and vendor runtime excluded. To run, supply the original offline prototype assets/ and vendor/ directories, mini.png, npc-data.js and world.js alongside index.html. build.py rebuilds world.js using a local Map.pak and ../moxiang-format-research/map-index.json with NumPy and Pillow.

The build also requires ~/Downloads/客户端/resource/map/17.ttb. The 1024² little-endian uint16 grid begins at byte 8. We treat 1 as blocked and overlay steep STM triangles near ground level. Movement checks a 0.5-unit footprint in steps of at most 0.08 units, sliding along free axes. Run `node test.cjs` with a rebuilt world.js to check gate traversal and wall blocking.

All 137 GX_OBJECT placements are rendered as static meshes. Effect animation, original lighting, and exact material mapping remain incomplete.

Left-click the scene to walk. Shift speeds up travel. Direction keys, a new destination, reset or minimap teleport interrupt the current route. A* searches eight neighbours on a 0.5-unit grid in frame batches. Straight shortcuts check every crossed 0.1-unit mask cell with the same footprint as manual movement. Blocked or disconnected goals display 無法到達. Narrow openings can be missed by the search grid. Routes use walkability and distance without street labels or road weighting.

## Lanzhou NPCs

Click a character, nameplate or entry in 尋找人物. The player follows A* until within 1.85 units with a clear approach. Move manually or press Escape to cancel. The dialogue shows the first two message entries from each NPC script. Trading and quest logic are outside this demo.

Run `python3 npc.py` with NumPy, SciPy and Pillow to rebuild npc-data.js. It reads npc.pak and character.pak from ~/Downloads/客户端/image/pak and existing text exports in ../moxiang-format-research/decoded-bin (resource/staticnpc.txt, resource/npclist.txt, resource/client/npcchxlist.txt, image/npc_msg.txt and image/interfacescript/npc_script.txt). Only source code is tracked. The 11 named characters use map 17 placements and the first CHX animation sampled every other frame. Flags, travel markers and portals are excluded. Run `node test.cjs` with both local data bundles.
