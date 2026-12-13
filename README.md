# 🌍 World Conflict – Grand Strategy (React + TypeScript)

A real-time grand strategy game on a realistic Earth. Play **any country** in one of four eras,
manage a real-world-inspired economy and politics, build cities, research technology, raise
armies, navies and air forces – and, if you dare, launch nuclear missiles.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build
```

## Features

| Area | What you get |
|---|---|
| **Maps / eras** | Modern Day (2026), Cold War (1962), World War II (1939), World War I (1914) with historical nations, borders, alliances and wars. |
| **World** | Real country borders (Natural Earth), 0.5° tiles, oceans, lakes (Caspian, Great Lakes, Baikal…), straits & canals, 12 biomes, seasons with moving snow lines, ~2,000 provinces, 430+ real cities. |
| **Economy** | GDP from provinces & cities, growth, taxes, civilian budget, military upkeep, debt & interest, inflation, unemployment, puppet tribute, population growth, manpower. |
| **Politics** | Stability (drifts to a target), 7 government types, 4 law groups, decisions (print money, austerity, martial law, elections, regime change…), war exhaustion, riots and **civil wars** with rebel nations. |
| **Crime** | Per-city crime, police stations, police & SWAT units. Zoom in to watch cops chase criminals among civilians. |
| **Cities** | 5 tiers (Town → Megacity). Higher tiers = more building slots, more GDP and manpower, and bigger buildings on the map and in the skyline view. 11 building types. |
| **Military** | Infantry, artillery, tanks, missile launchers, police, SWAT, fighters, bombers, destroyers, submarines, battleships, aircraft carriers. Land units entering the sea automatically become transport ships. Terrain, fortifications, winter attrition, aircraft range. |
| **Weapons** | Conventional missiles, missile silos, ICBMs, nuclear warheads with fallout, global outrage and AI retaliation. |
| **Research** | 44 technologies in 8 categories; researching ahead of history costs more. |
| **Diplomacy** | Declare war (alliances join in), alliances, relations, peace deals: white peace, take occupied land, puppet, annex. Fully occupied nations must accept any terms. |
| **Formable nations** | e.g. modern Germany → **German Empire**, Turkey → Ottoman Empire, Italy → Roman Empire, Russia → Soviet Union / Russian Empire, and 20 more. |
| **Life** | Animals per biome (lions in savanna, polar bears on ice, whales at sea), people, cops, SWAT and criminals in cities. |

## Controls

* **Left-drag** pan, **wheel** zoom, **click** select province / city / your units
* **Shift + drag** box-select units, **right-click** move / attack
* **Space** pause, **1–5** speed, **Esc** clear selection

## Code structure

See [`AGENTS.md`](./AGENTS.md) for the architecture and the clean-code (DRY) rules every change must follow.

```
src/core     pure helpers (grid, rng, heap, math, emitter)
src/data     static game data (nations, cities, scenarios, units, techs, laws…)
src/engine   game rules (no React): world generation, systems, commands, store
src/render   canvas map renderer (terrain, borders, cities, units, effects, life)
src/ui       React components (screens, panels, primitives) – CSS Modules + theme tokens
```
