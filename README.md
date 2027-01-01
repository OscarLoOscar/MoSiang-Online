# MoSiang Online

Local Three.js viewer for map 17. Source only. Game assets and vendor runtime excluded. To run, supply the original offline prototype assets/ and vendor/ directories, mini.png, npc-data.js and world.js alongside index.html. build.py rebuilds world.js using a local Map.pak and ../moxiang-format-research/map-index.json with NumPy and Pillow.

The build also requires ~/Downloads/客户端/resource/map/17.ttb. The 1024² little-endian uint16 grid begins at byte 8. We treat 1 as blocked and overlay steep STM triangles near ground level. Movement checks a 0.5-unit footprint in steps of at most 0.08 units, sliding along free axes. Run `node test.cjs` with a rebuilt world.js to check gate traversal and wall blocking.

All 137 GX_OBJECT placements are rendered as static meshes. Effect animation, original lighting, and exact material mapping remain incomplete.

Left-click the scene to walk. Shift speeds up travel. Direction keys, a new destination, reset or minimap teleport interrupt the current route. A* searches eight neighbours on a 0.5-unit grid in frame batches. Straight shortcuts check every crossed 0.1-unit mask cell with the same footprint as manual movement. Blocked or disconnected goals display 無法到達. Narrow openings can be missed by the search grid. Routes use walkability and distance without street labels or road weighting.

## Lanzhou NPCs

Click a character, nameplate or entry in 尋找人物. The player follows A* until within 1.85 units with a clear approach. Move manually or press Escape to cancel. The dialogue shows the first two message entries from each NPC script. Quest logic is outside this demo.

Run `python3 npc.py` with NumPy, SciPy and Pillow to rebuild npc-data.js. It reads npc.pak and character.pak from ~/Downloads/客户端/image/pak and existing text exports in ../moxiang-format-research/decoded-bin (resource/staticnpc.txt, resource/npclist.txt, resource/client/npcchxlist.txt, image/npc_msg.txt and image/interfacescript/npc_script.txt). Only source code is tracked. The 11 named characters use map 17 placements and the first CHX animation sampled every other frame. Flags, travel markers and portals are excluded. Run `node test.cjs` with both local data bundles.

## Shops and local inventory

Run python3 items.py from this directory before starting or testing. It uses the sibling moxiang-3d rig.py and source-samples, the existing character index and decoded itemlist, image_item_path and image_path tables, plus the local client's 2D sheets and character.pak. Generated items-data.js is local only.

NPCs 71–74 offer a curated starter selection, using itemlist columns 5 and 6 (zero-based) for purchase and resale. The offline starting balance is 50,000. Equipped items remain counted in the bag. Weapons use the original Bone_R attachment in the three movement clips. Clothes and shoes replace the base geometry with skinned MOD meshes. Headwear follows Bip01 Head. Accessories affect stats only.

The browser stores silver, quantities and equipped IDs in localStorage under mosiang.lanzhou.inventory.v1 on each transaction. Keep the same browser profile and URL. File URL storage may vary by browser. Blocked storage disables transactions.

## Attributes and recovery

The offline demo starts at HP 800/1200 and MP 300/600 so recovery is immediately testable. Legacy saves receive those current values when missing. Gear bonuses are computed from equipped IDs on load, never added to the stored base. Removing gear clamps current pools without granting healing on re-equip.

Base stats and the field interpretation are prototype choices. Zero-based itemlist columns 9, 10, 12–15, 33–34 and 43 map to strength, agility, vitality, HP, MP, stamina, attack range and defense. This is a subset of item fields, not a verified combat formula. Recovery uses flat HP (50), rounded percentage of maximum HP (51), or flat MP (52). At full capacity the item stays in the bag. There is no combat or spell expenditure yet.
