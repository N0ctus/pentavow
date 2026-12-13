# Graph Report - Tessera_legacy  (2026-12-13)

## Corpus Check
- 184 files · ~264,668 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: .example 1, (none) 1, .css 1)

## Summary
- 2030 nodes · 3804 edges · 140 communities (129 shown, 11 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 6 edges (avg confidence: 0.87)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `420f6387`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- audioManager.ts
- BattleArena.tsx
- SoundManager
- pmdTileEngine.ts
- buried-relic-3
- TopHud.tsx
- package.json
- extract_pmd_tiles.cjs
- ColosseumModal.tsx
- deploy.yml
- WorldAtlasBigMapModal.tsx
- combatUtils.ts
- ground
- ref_fs
- useGameStore.ts
- generate_authentic_pixel_tiles.js
- lootUtils.ts
- Game Design & Technical Architecture Document
- pil
- darknight-relic
- murky-cave
- build_pmd_game_assets.js
- generate_enhanced_props.py
- frosty-forest
- ref_zlib
- process_map_assets.cjs
- generate_pixel_bamboo.js
- generate_pixel_crater_assets.js
- compilerOptions
- ⚔️ Pentavow
- SpriteRenderer.tsx
- buried-relic-2
- great-canyon
- ElementType
- generate_hd_torii.cjs
- 3. Core Systems & Architecture
- weapons.ts
- mt-freeze
- desert-region
- coopMultiplayer.ts
- howling-forest-1
- howling-forest-2
- bigMaps.ts
- joyous-tower
- lapis-cave
- lightning-field
- magma-cavern-1
- RealmTravelModal.tsx
- meteor-cave
- mt-blaze
- buried-relic-1
- mt-steel-1
- mt-steel-2
- mt-thunder
- mt-thunder-peak
- extract_swords.py
- generate_hd_bamboo_and_jizo.cjs
- extract_single_tileset
- find_straw_in_assets.js
- split_reg2.js
- realms.ts
- extract_suikoden_monsters.py
- numpy
- PmdWeatherOverlay.tsx
- omggif
- extract_shorelines.cjs
- make_perfect_pmd_tiles.js
- verify_canonical_blob.cjs
- crop_endless_zoom.js
- find_y_lines.cjs
- build_portal_spritesheets.js
- extract_all_portals.js
- find_grid_lines.cjs
- inspect_water_colors.cjs
- make_progression_preview.js
- test_palette_extract.cjs
- measure_torii.js
- jpeg-js
- blizzard
- embers
- hail
- rain
- snow
- snowDungeon
- sunny
- crop_clean_river_zoom.js
- OverworldMap.tsx
- extract_arcane_transparent.js
- electric-maze
- find_header_groups.cjs
- generate_water_tile.js
- inspect_buried_relic.cjs
- test_tiled_previews.js
- test_seamless.js
- realmGates.ts
- extract_arcane_grid.js
- extract_assets.js
- accountSyncService.ts
- generate_grand_taiko_bridge.js
- crop_east_edge.js
- crop_lantern_zoom.js
- performanceMode.ts
- deploy_pure_sakura.js
- extract_pmd_assets.js
- extract_pmd_clean.js
- extract_pure_tiles.js
- extract_tileset_candidates.js
- ice-maze
- decode_legend_bitmasks.cjs
- generate_taiko_bridge.js
- tilesets
- crop_preview_clean.js
- inspect_headers.cjs
- crop_pmd_zoom.js
- mt-faraway-1
- inspect_tileset_full.js
- DungeonModal.tsx
- inspect_legend.cjs
- pmd_weather/manifest.json
- fog
- sandstorm
- generate_pixel_torii.js
- crop_pure_sakura.js
- generate_lantern.js
- inspect_palette_grid.cjs
- vercel.json
- mt-faraway-2
- magma-cavern-2
- verify_group_tiles.cjs
- test_shoreline_assembly.cjs
- inspect_groups_8_9.cjs

## God Nodes (most connected - your core abstractions)
1. `SoundManager` - 84 edges
2. `OverworldMap()` - 43 edges
3. `useGameStore()` - 41 edges
4. `react` - 41 edges
5. `BattleArena()` - 34 edges
6. `ElementType` - 28 edges
7. `tilesets` - 28 edges
8. `ground` - 26 edges
9. `wall` - 26 edges
10. `water` - 26 edges

## Surprising Connections (you probably didn't know these)
- `3.1 State Management (`src/state/useGameStore.ts`)` --references--> `BattleInstance`  [INFERRED]
  PROJECT_ADVANCEMENT.md → src/types/game.ts
- `AnimeElementalSlashProps` --references--> `ElementType`  [EXTRACTED]
  src/components/battle/AnimeElementalSlash.tsx → src/types/game.ts
- `Quest` --references--> `JobType`  [EXTRACTED]
  src/data/quests.ts → src/types/game.ts
- `AnimeElementalSlash()` --calls--> `getElementColor()`  [EXTRACTED]
  src/components/battle/AnimeElementalSlash.tsx → src/utils/combatUtils.ts
- `BattleArena()` --calls--> `ClassIcon()`  [EXTRACTED]
  src/components/battle/BattleArena.tsx → src/components/common/ClassIcon.tsx

## Import Cycles
- None detected.

## Communities (140 total, 11 thin omitted)

### Community 0 - "audioManager.ts"
Cohesion: 0.08
Nodes (49): lucide-react, react, Props, State, AstralSummonsAltar(), AstralSummonsAltarProps, CLASS_CONFIGS, ClassConfig (+41 more)

### Community 1 - "BattleArena.tsx"
Cohesion: 0.12
Nodes (30): AFFLICTION_BADGE_MAP, BattleArena(), BattleArenaProps, CASTER_WEAPON_CATS, computeBasicAttackPower(), computeDefMitigation(), getUnarmedFallbackWeapon(), isTankJobRole() (+22 more)

### Community 3 - "pmdTileEngine.ts"
Cohesion: 0.17
Nodes (19): PmdTilemapCanvas(), init(), AutotiledCell, computeAutotileGrid(), imageCache, loadImageCached(), loadPmdManifest(), MAP_GRID_COLS (+11 more)

### Community 4 - "buried-relic-3"
Cohesion: 0.13
Nodes (15): atlasUrl, category, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames, sparkleIndices (+7 more)

### Community 5 - "TopHud.tsx"
Cohesion: 0.13
Nodes (28): AccountChoiceModal, ColosseumModal, HuntersCodexModal, ProfileModal, QuickGuideModal, SettingsModal, TopHud(), ProfileModal() (+20 more)

### Community 6 - "package.json"
Cohesion: 0.07
Nodes (38): dependencies, lucide-react@^1.16.0, react@^18.3.1, react-dom@^18.3.1, trystero@^0.27.0, devDependencies, autoprefixer@^10.4.20, isomorphic-git@^1.44.19 (+30 more)

### Community 7 - "extract_pmd_tiles.cjs"
Cohesion: 0.05
Nodes (32): atlasBuf, atlasPath, baseSparkleRgb, baseWaterRgb, bitmaskToTileIndex, extractedRegistry, fs, getPixel() (+24 more)

### Community 8 - "ColosseumModal.tsx"
Cohesion: 0.13
Nodes (17): ArenaOpponent, ColosseumModal(), ColosseumModalProps, ColosseumView, getRankBadge(), LobbyTab, MatchPayoutSummary, OPPONENT_NAMES (+9 more)

### Community 9 - "deploy.yml"
Cohesion: 0.07
Nodes (30): runs-on, steps, concurrency, cancel-in-progress, group, environment, needs, runs-on (+22 more)

### Community 10 - "WorldAtlasBigMapModal.tsx"
Cohesion: 0.22
Nodes (12): getElementIcon(), WorldAtlasBigMapModalProps, CONTINENT_HIGHWAYS, CONTINENT_MAP_NODES, CONTINENT_PROVINCES, ContinentProvinceId, RealmGate, BIOME_PALETTES (+4 more)

### Community 11 - "combatUtils.ts"
Cohesion: 0.14
Nodes (19): AnimeElementalSlash(), AnimeElementalSlashProps, AttackArchetype, InventorySortField, LoadoutModal(), ANIME_ELEMENTS, ComputedBattleRewards, DissolveYield (+11 more)

### Community 12 - "ground"
Cohesion: 0.28
Nodes (19): colors, colors, ground, wall, water, colors, colors, colors (+11 more)

### Community 13 - "ref_fs"
Cohesion: 0.08
Nodes (15): pngRefs, searchPngs(), code, lines, content, fs, notFound, content (+7 more)

### Community 14 - "useGameStore.ts"
Cohesion: 0.05
Nodes (53): 3.1 State Management (`src/state/useGameStore.ts`), NoviceGuideTrackerProps, ALL_CUSTOMIZATION_PARTS, CustomizationPart, DEFAULT_UNLOCKED_PARTS, PART_MAP, PartCategory, NOVICE_GUIDE_STEPS (+45 more)

### Community 15 - "generate_authentic_pixel_tiles.js"
Cohesion: 0.09
Nodes (21): abyssGrid, abyssLookup, abyssPNG, AP, cobbleGrid, cobbleLookup, cobblePNG, CP (+13 more)

### Community 16 - "lootUtils.ts"
Cohesion: 0.18
Nodes (12): BOSS_PITY_THRESHOLD, CORNER_PITY_THRESHOLD, EncounterLootKind, EnemyMaterialFamily, getEnemyMaterialFamily(), getMaterialIdForFamily(), getRealmChestRewards(), HAWK_FAMILY_IDS (+4 more)

### Community 17 - "Game Design & Technical Architecture Document"
Cohesion: 0.09
Nodes (22): 1. Google Antigravity Master Execution Prompt, 2. Core Concept & Gameplay Loop, 3.1 Overworld Map: *The Whispering Glade*, 3.2 Autonomous AI Players & Drop-In System, 3. World, Map & Seamless Co-op Mechanics, 4.1 No-Mana Weapon Hotbar, 4.2 Elemental Affinity Matrix, 4.3 Boss Threat (Aggro) & Role Synergy (+14 more)

### Community 18 - "pil"
Cohesion: 0.13
Nodes (6): extract_one(), find_bands(), main(), place_on_canvas(), slice_row_cells(), fix_portal_sheet()

### Community 19 - "darknight-relic"
Cohesion: 0.12
Nodes (16): atlasUrl, category, colors, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames (+8 more)

### Community 20 - "murky-cave"
Cohesion: 0.12
Nodes (16): atlasUrl, category, colors, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames (+8 more)

### Community 21 - "build_pmd_game_assets.js"
Cohesion: 0.17
Nodes (9): grass24, grass48, img, lilyBuf, lotusBuf, reedBuf, water24, water48 (+1 more)

### Community 22 - "generate_enhanced_props.py"
Cohesion: 0.38
Nodes (20): gen_brazier_fire(), gen_cactus(), gen_crater_boulder(), gen_dead_tree(), gen_desert_pillar(), gen_fox_statue(), gen_ice_crystal(), gen_jizo_statue() (+12 more)

### Community 23 - "frosty-forest"
Cohesion: 0.13
Nodes (15): atlasUrl, category, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames, sparkleIndices (+7 more)

### Community 24 - "ref_zlib"
Cohesion: 0.07
Nodes (16): img, findExact(), readPNG(), target, matchInImage(), readPNG(), target, grass (+8 more)

### Community 25 - "process_map_assets.cjs"
Cohesion: 0.11
Nodes (16): cluster1, cluster2, crc32(), crcTable, encodePng(), makeChunk(), fs, lotusKeyed (+8 more)

### Community 26 - "generate_pixel_bamboo.js"
Cohesion: 0.11
Nodes (16): bambooGrid, bambooLookup, bambooPNG, BP, clusterGrid, clusterLeaves, clusterPNG, createPNG() (+8 more)

### Community 27 - "generate_pixel_crater_assets.js"
Cohesion: 0.11
Nodes (16): boulderGrid, boulderLookup, boulderPNG, BP, circlePNG, corePNG, CP, createPNG() (+8 more)

### Community 28 - "compilerOptions"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+9 more)

### Community 29 - "⚔️ Pentavow"
Cohesion: 0.12
Nodes (16): 1. ⚔️ Hero Onboarding & 3 Archetype Classes, 2. 🌾 Zero-Weapon Start & Equipment Farming, 3. 🌐 Real-Time P2P Co-op Multiplayer (Zero Server Cost), 4. ☁️ Google Cloud Save Sync & Guest Mode, 🌐 **Backup Mirror:**, 🕹️ Controls, 🌟 Game Inspiration & AI Architecture, 🎮 Gameplay Heritage (+8 more)

### Community 30 - "SpriteRenderer.tsx"
Cohesion: 0.15
Nodes (21): AnimatedBossSprite(), AnimatedCharacterSprite(), AnimatedEnemySprite(), BOSS_CONFIGS, BossConfig, ENEMY_CONFIGS, EnemyConfig, normalizeJobKey() (+13 more)

### Community 31 - "buried-relic-2"
Cohesion: 0.12
Nodes (16): atlasUrl, category, colors, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames (+8 more)

### Community 32 - "great-canyon"
Cohesion: 0.13
Nodes (15): atlasUrl, category, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames, sparkleIndices (+7 more)

### Community 33 - "ElementType"
Cohesion: 0.16
Nodes (10): BossStrikeData, ELEMENT_PALETTES, SpriteCastHitProps, BattlegroundDefinition, ContinentNode, ElementType, AnimeElementInfo, ELEMENT_VFX_PALETTES (+2 more)

### Community 34 - "generate_hd_torii.cjs"
Cohesion: 0.16
Nodes (15): buf, crc32(), crcTable, CX, encodePng(), makeChunk(), fillRect(), fs (+7 more)

### Community 35 - "3. Core Systems & Architecture"
Cohesion: 0.13
Nodes (14): 1. Executive Summary & Vision, 2. Directory Structure & File Map, 3.2 Combat System (`src/components/battle/BattleArena.tsx`), 3.3 Overworld & Tilemap Engine (`src/utils/pmdTileEngine.ts`), 3.4 Job & Evolution System (`src/data/jobs.ts`), 3.5 Weapons & Forge System (`src/data/weapons.ts` & `src/components/modals/LoadoutModal.tsx`), 3.6 Audio Engine (`src/utils/audioManager.ts`), 3.7 P2P Co-op & Cloud Sync (`src/services/coopMultiplayer.ts`) (+6 more)

### Community 36 - "weapons.ts"
Cohesion: 0.21
Nodes (10): AnimatedWeaponIconProps, EXTRA_FIVE_STAR_SWORDS, MYTHIC_CLASS_WEAPONS, MYTHIC_STARTER_IDS, MYTHIC_WEAPON_BY_JOB, SUMMON_NIGHT_WEAPONS, ALL_WEAPONS, CORE_WEAPONS (+2 more)

### Community 37 - "mt-freeze"
Cohesion: 0.12
Nodes (16): atlasUrl, category, colors, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames (+8 more)

### Community 38 - "desert-region"
Cohesion: 0.12
Nodes (16): atlasUrl, category, colors, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames (+8 more)

### Community 39 - "coopMultiplayer.ts"
Cohesion: 0.10
Nodes (24): AuthMode, CoopBattleHealEvent, CoopBattleHitEvent, CoopDuelEvent, CoopDuelEventKind, CoopEmoteEvent, CoopState, duelListeners (+16 more)

### Community 40 - "howling-forest-1"
Cohesion: 0.13
Nodes (15): atlasUrl, category, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames, sparkleIndices (+7 more)

### Community 41 - "howling-forest-2"
Cohesion: 0.13
Nodes (15): atlasUrl, category, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames, sparkleIndices (+7 more)

### Community 42 - "bigMaps.ts"
Cohesion: 0.11
Nodes (19): AUTUMN_GOLD_TILESETS, buildBigMap(), COASTAL_AQUA_TILESETS, CORE_REALM_SPECS, COSMIC_VIOLET_TILESETS, createRng(), DESERT_GOLD_TILESETS, FROST_TILESETS (+11 more)

### Community 43 - "joyous-tower"
Cohesion: 0.13
Nodes (15): atlasUrl, category, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames, sparkleIndices (+7 more)

### Community 44 - "lapis-cave"
Cohesion: 0.12
Nodes (16): atlasUrl, category, colors, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames (+8 more)

### Community 45 - "lightning-field"
Cohesion: 0.12
Nodes (16): atlasUrl, category, colors, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames (+8 more)

### Community 46 - "magma-cavern-1"
Cohesion: 0.13
Nodes (15): atlasUrl, category, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames, sparkleIndices (+7 more)

### Community 47 - "RealmTravelModal.tsx"
Cohesion: 0.20
Nodes (13): RealmPortal(), RealmPortalProps, CATEGORIES, RealmTravelModal(), RealmTravelModalProps, WorldAtlasBigMapModal(), ENEMY_TEMPLATES, getEffectivePlayerLevel() (+5 more)

### Community 48 - "meteor-cave"
Cohesion: 0.12
Nodes (16): atlasUrl, category, colors, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames (+8 more)

### Community 49 - "mt-blaze"
Cohesion: 0.13
Nodes (15): atlasUrl, category, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames, sparkleIndices (+7 more)

### Community 50 - "buried-relic-1"
Cohesion: 0.13
Nodes (15): atlasUrl, category, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames, sparkleIndices (+7 more)

### Community 51 - "mt-steel-1"
Cohesion: 0.13
Nodes (15): atlasUrl, category, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames, sparkleIndices (+7 more)

### Community 52 - "mt-steel-2"
Cohesion: 0.13
Nodes (15): atlasUrl, category, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames, sparkleIndices (+7 more)

### Community 53 - "mt-thunder"
Cohesion: 0.13
Nodes (15): atlasUrl, category, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames, sparkleIndices (+7 more)

### Community 54 - "mt-thunder-peak"
Cohesion: 0.12
Nodes (16): atlasUrl, category, colors, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames (+8 more)

### Community 55 - "extract_swords.py"
Cohesion: 0.26
Nodes (10): extract_sn2_sheet(), extract_sn3_axes(), extract_sn3_bows(), extract_sn3_spears(), extract_sn3_swords(), find_y_bands(), flood_fill_black_to_alpha(), format_as_32x32_icon() (+2 more)

### Community 56 - "generate_hd_bamboo_and_jizo.cjs"
Cohesion: 0.14
Nodes (11): BAMBOO, clusterBuf, crc32(), crcTable, encodePng(), makeChunk(), fs, JIZO (+3 more)

### Community 57 - "extract_single_tileset"
Cohesion: 0.13
Nodes (12): apply_palette_frame(), clean_tile(), detect_grid(), detect_palette_tables(), extract_single_tileset(), main(), match_palette_table(), extract_pmd_tiles() (+4 more)

### Community 58 - "find_straw_in_assets.js"
Cohesion: 0.18
Nodes (9): readPNG(), scanDir(), scanPng(), strawPixels, target, readPNG(), scanDir(), getAllPngs() (+1 more)

### Community 59 - "split_reg2.js"
Cohesion: 0.25
Nodes (6): buf, decoded, greenCols, greenRows, redCols, redRows

### Community 60 - "realms.ts"
Cohesion: 0.13
Nodes (20): PmdTilemapCanvasProps, ALL_BATTLEGROUNDS, BATTLEGROUND_MAP, getBattlegroundById(), getBattlegroundForCombat(), MapArchetype, PmdTilesetId, PropTheme (+12 more)

### Community 61 - "extract_suikoden_monsters.py"
Cohesion: 0.24
Nodes (4): clean_frame(), get_sorted_anim_frames(), measure_fg_rgb(), pack_monster()

### Community 62 - "numpy"
Cohesion: 0.23
Nodes (12): extract_row_frames(), flood_fill_black_to_alpha(), main(), render_aligned_32x32_strip(), extract_embers(), extract_fog(), extract_hail(), extract_misc() (+4 more)

### Community 63 - "PmdWeatherOverlay.tsx"
Cohesion: 0.24
Nodes (11): buildParticles(), imageCache, loadWeatherImage(), PetalOrSpark, PmdWeatherOverlay(), PmdWeatherOverlayProps, tileImage(), tileSpriteSheetFrame() (+3 more)

### Community 64 - "omggif"
Cohesion: 0.06
Nodes (25): omggif@^1.0.10, omggif, buf, canvas, reader, buf, canvas, phases (+17 more)

### Community 65 - "extract_shorelines.cjs"
Cohesion: 0.22
Nodes (10): buf, crc32(), crcTable, crop(), encodePng(), makeChunk(), fs, jpeg (+2 more)

### Community 66 - "make_perfect_pmd_tiles.js"
Cohesion: 0.18
Nodes (7): grass24, grass48, img, lotusBuf, water24, water48, writePNG()

### Community 67 - "verify_canonical_blob.cjs"
Cohesion: 0.20
Nodes (8): bitmaskSet, canonicalSet, fs, getPixel(), img, legendMap, sampleBlock(), zlib

### Community 68 - "crop_endless_zoom.js"
Cohesion: 0.20
Nodes (7): cropBuf, cropH, cropW, cropX0, cropY0, img, writePNG()

### Community 69 - "find_y_lines.cjs"
Cohesion: 0.29
Nodes (4): fs, img, yLines, zlib

### Community 70 - "build_portal_spritesheets.js"
Cohesion: 0.22
Nodes (6): buf, canvas, elements, frames, reader, savePNG()

### Community 71 - "extract_all_portals.js"
Cohesion: 0.22
Nodes (6): buf, canvas, elements, frames, reader, savePNG()

### Community 72 - "find_grid_lines.cjs"
Cohesion: 0.33
Nodes (3): fs, img, zlib

### Community 73 - "inspect_water_colors.cjs"
Cohesion: 0.22
Nodes (6): colorsG8_T0, colorsG8_T4, colorsG9_T0, fs, img, zlib

### Community 74 - "make_progression_preview.js"
Cohesion: 0.22
Nodes (6): buf, canvas, frames, reader, sampleFrames, savePNG()

### Community 75 - "test_palette_extract.cjs"
Cohesion: 0.22
Nodes (5): fs, img, sparklePalette, waterPalette, zlib

### Community 76 - "measure_torii.js"
Cohesion: 0.33
Nodes (4): leftPosts, midY, rightPosts, { width, height, pixels }

### Community 77 - "jpeg-js"
Cohesion: 0.25
Nodes (6): jpeg-js@^0.4.4, jpeg-js, buf, colActivity, decoded, spans

### Community 78 - "blizzard"
Cohesion: 0.25
Nodes (8): blizzard, cols, fh, file, fps, frames, fw, rows

### Community 79 - "embers"
Cohesion: 0.25
Nodes (8): embers, cols, fh, file, fps, frames, fw, rows

### Community 80 - "hail"
Cohesion: 0.25
Nodes (8): hail, cols, fh, file, fps, frames, fw, rows

### Community 81 - "rain"
Cohesion: 0.25
Nodes (8): rain, cols, fh, file, fps, frames, fw, rows

### Community 82 - "snow"
Cohesion: 0.25
Nodes (8): snow, cols, fh, file, fps, frames, fw, rows

### Community 83 - "snowDungeon"
Cohesion: 0.25
Nodes (8): snowDungeon, cols, fh, file, fps, frames, fw, rows

### Community 84 - "sunny"
Cohesion: 0.25
Nodes (8): sunny, cols, fh, file, fps, frames, fw, rows

### Community 85 - "crop_clean_river_zoom.js"
Cohesion: 0.25
Nodes (5): cropBuf, cropH, cropW, img, writePNG()

### Community 86 - "OverworldMap.tsx"
Cohesion: 0.15
Nodes (26): NoviceGuideTracker(), AccountChoiceModal, ColosseumModal, CoopModal, DashTrailFx, DungeonModal, FootstepFx, GachaModal (+18 more)

### Community 87 - "extract_arcane_transparent.js"
Cohesion: 0.25
Nodes (5): buf, canvas, frames, reader, savePNG()

### Community 88 - "electric-maze"
Cohesion: 0.13
Nodes (15): atlasUrl, category, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames, sparkleIndices (+7 more)

### Community 89 - "find_header_groups.cjs"
Cohesion: 0.25
Nodes (5): colStarts, fs, headerSeparators, img, zlib

### Community 90 - "generate_water_tile.js"
Cohesion: 0.25
Nodes (6): createPNG(), flowerPNG, koiPNG, lotusPNG, waterPal, waterPNG

### Community 91 - "inspect_buried_relic.cjs"
Cohesion: 0.25
Nodes (5): colorCounts, fs, img, sorted, zlib

### Community 92 - "test_tiled_previews.js"
Cohesion: 0.22
Nodes (6): grassTile, img, preview192, water192, waterTile, writePNG()

### Community 93 - "test_seamless.js"
Cohesion: 0.32
Nodes (5): buf, createPNG(), getMasterPx(), makeSeamlessTile(), { width, height, data }

### Community 94 - "realmGates.ts"
Cohesion: 0.14
Nodes (14): buildUnifiedContinentWorld(), CATEGORY_TO_PROVINCE, ContinentHighway, ContinentProvinceMeta, CORE_REALM_DEFS, CORE_REALM_GATES, GateDirection, getTierAnchorForLevel() (+6 more)

### Community 95 - "extract_arcane_grid.js"
Cohesion: 0.29
Nodes (5): buf, canvas, frames, reader, savePNG()

### Community 96 - "extract_assets.js"
Cohesion: 0.38
Nodes (5): buf, decoded, extractBox(), getPx(), writePNG()

### Community 97 - "accountSyncService.ts"
Cohesion: 0.05
Nodes (77): AccountChoiceModal, App(), BattleArena, GachaModal, HeroOnboardingModal, JobModal, LoadoutModal, ViewLoadingFallback() (+69 more)

### Community 98 - "generate_grand_taiko_bridge.js"
Cohesion: 0.33
Nodes (5): bridgePNG, createPNG(), deckY(), P, postXList

### Community 99 - "crop_east_edge.js"
Cohesion: 0.33
Nodes (3): cropPixels, current, writePNG()

### Community 100 - "crop_lantern_zoom.js"
Cohesion: 0.33
Nodes (3): cropPixels, current, writePNG()

### Community 101 - "performanceMode.ts"
Cohesion: 0.22
Nodes (13): GameSettings, PerformanceMode, applyDomClasses(), computePerformanceProfile(), currentSettingsSnapshot, detectPhoneViewport(), detectPoorHardware(), getPerformanceProfile() (+5 more)

### Community 102 - "deploy_pure_sakura.js"
Cohesion: 0.33
Nodes (3): savePNG(), unwanted, { width, height, pixels }

### Community 103 - "extract_pmd_assets.js"
Cohesion: 0.40
Nodes (3): crop(), img, writePNG()

### Community 104 - "extract_pmd_clean.js"
Cohesion: 0.40
Nodes (3): crop(), img, writePNG()

### Community 105 - "extract_pure_tiles.js"
Cohesion: 0.40
Nodes (4): buf, createPNG(), cropTile(), { width, height, data }

### Community 106 - "extract_tileset_candidates.js"
Cohesion: 0.40
Nodes (4): buf, createPNG(), cropTile(), { width, height, data }

### Community 107 - "ice-maze"
Cohesion: 0.13
Nodes (15): atlasUrl, category, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames, sparkleIndices (+7 more)

### Community 108 - "decode_legend_bitmasks.cjs"
Cohesion: 0.29
Nodes (6): fs, getPixel(), img, legendTiles, sampleBlock(), zlib

### Community 109 - "generate_taiko_bridge.js"
Cohesion: 0.40
Nodes (4): bridgePNG, createPNG(), deckY(), P

### Community 110 - "tilesets"
Cohesion: 0.29
Nodes (6): category, id, name, tilesets, normal-maze, tileSize

### Community 111 - "crop_preview_clean.js"
Cohesion: 0.40
Nodes (3): crop(), img, writePNG()

### Community 112 - "inspect_headers.cjs"
Cohesion: 0.33
Nodes (3): fs, img, zlib

### Community 113 - "crop_pmd_zoom.js"
Cohesion: 0.20
Nodes (7): cropBuf, cropH, cropW, cropX0, cropY0, img, writePNG()

### Community 114 - "mt-faraway-1"
Cohesion: 0.12
Nodes (16): atlasUrl, category, colors, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames (+8 more)

### Community 115 - "inspect_tileset_full.js"
Cohesion: 0.40
Nodes (4): buf, createPNG(), cropToPNG(), { width, height, data }

### Community 116 - "DungeonModal.tsx"
Cohesion: 0.36
Nodes (6): DungeonModal(), DungeonModalProps, DUNGEONS, DungeonDefinition, calculateBattleRewards(), getDungeonMinEntryLevel()

### Community 117 - "inspect_legend.cjs"
Cohesion: 0.33
Nodes (3): fs, img, zlib

### Community 118 - "pmd_weather/manifest.json"
Cohesion: 0.40
Nodes (4): cloudShadows, fh, file, fw

### Community 119 - "fog"
Cohesion: 0.40
Nodes (5): fog, darkFile, fh, fw, lightFile

### Community 120 - "sandstorm"
Cohesion: 0.40
Nodes (5): sandstorm, darkFile, fh, fw, lightFile

### Community 121 - "generate_pixel_torii.js"
Cohesion: 0.22
Nodes (8): C, createPNG(), grid, kasagiTopY, pngBuffer, ropeY, setSymmetric(), setTexel()

### Community 123 - "generate_lantern.js"
Cohesion: 0.40
Nodes (3): createPNG(), lanternPNG, P

### Community 124 - "inspect_palette_grid.cjs"
Cohesion: 0.33
Nodes (3): fs, img, zlib

### Community 125 - "vercel.json"
Cohesion: 0.40
Nodes (4): buildCommand, framework, outputDirectory, rewrites

### Community 126 - "mt-faraway-2"
Cohesion: 0.13
Nodes (15): atlasUrl, category, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames, sparkleIndices (+7 more)

### Community 127 - "magma-cavern-2"
Cohesion: 0.13
Nodes (15): atlasUrl, category, groundAlt1Indices, groundAlt2Indices, id, name, sparkleFrames, sparkleIndices (+7 more)

### Community 128 - "verify_group_tiles.cjs"
Cohesion: 0.29
Nodes (6): fs, getPixel(), groupNames, img, isTilePresent(), zlib

### Community 138 - "test_shoreline_assembly.cjs"
Cohesion: 0.40
Nodes (3): content, fs, zlib

### Community 143 - "inspect_groups_8_9.cjs"
Cohesion: 0.33
Nodes (3): fs, img, zlib

## Knowledge Gaps
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `audioManager.ts` to `accountSyncService.ts`, `ElementType`, `BattleArena.tsx`, `pmdTileEngine.ts`, `TopHud.tsx`, `package.json`, `performanceMode.ts`, `ColosseumModal.tsx`, `WorldAtlasBigMapModal.tsx`, `combatUtils.ts`, `useGameStore.ts`, `RealmTravelModal.tsx`, `DungeonModal.tsx`, `OverworldMap.tsx`, `SpriteRenderer.tsx`, `PmdWeatherOverlay.tsx`?**
  _High betweenness centrality (0.154) - this node is a cross-community bridge._
- **Should `audioManager.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08085317460317461 - nodes in this community are weakly interconnected._
- **Why does `omggif` connect `omggif` to `build_portal_spritesheets.js`, `package.json`, `extract_all_portals.js`, `make_progression_preview.js`, `extract_arcane_transparent.js`, `extract_arcane_grid.js`?**
  _High betweenness centrality (0.129) - this node is a cross-community bridge._
- **Should `BattleArena.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12436974789915967 - nodes in this community are weakly interconnected._
- **Why does `jpeg-js` connect `jpeg-js` to `extract_assets.js`, `extract_shorelines.cjs`, `package.json`, `extract_pure_tiles.js`, `extract_tileset_candidates.js`, `inspect_tileset_full.js`, `split_reg2.js`, `test_seamless.js`?**
  _High betweenness centrality (0.086) - this node is a cross-community bridge._
- **Should `SoundManager` be split into smaller, more focused modules?**
  _Cohesion score 0.09941829719725014 - nodes in this community are weakly interconnected._
- **Should `buried-relic-3` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._