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
| **Difficulty modes** | Easy (default), Medium, Hard, and Impossible — tunes combat strength, economy, political power, AI aggression, and disaster frequency. |
| **Maps / eras** | Modern Day (2026), Cold War (1962), World War II (1939), World War I (1914) with historical nations, borders, alliances and wars. |
| **World** | Smooth Natural Earth vector coastlines & 3D topographic relief shading, 42 named lakes (Great Lakes, Victoria, Baikal, Geneva, Balaton…), straits & canals, 12 biomes, seasons with moving snow lines, ~1,230 provinces, 435 real cities. |
| **Economy** | GDP from provinces & cities, growth, taxes, civilian budget, military upkeep, debt & interest, inflation, unemployment, puppet tribute, population growth, manpower. |
| **Politics & Political Power** | Rapid Political Power gain; justify war (50 PP) & declare war (25 PP); choose your ruling Political Party (**Democracy**, **Communism**, **Fascism**, plus Monarchies/Authoritarian/Theocracy); stability, 4 law groups, decisions, riots and **civil wars**. |
| **Disasters** | Natural disasters (earthquakes, volcanoes, tsunamis, hurricanes, wildfires, droughts, blizzards, floods) and man-made crises (meltdowns, blackouts, crashes, epidemics, oil spills, industrial blasts) with pulsing map alerts and Emergency Relief. |
| **3D Cities & Infrastructure** | 5 tiers (Town → Megacity) with 3D isometric skyscrapers & city skyline. Upgradeable **Train Railways** (with animated trains on map tracks), **Airports & Airbases**, **Naval Docks**, factories, hospitals, bunkers, missile silos and more. |
| **3D Military & Click-to-Move** | Large 3D isometric infantry, artillery, tanks, missile launchers, police, SWAT, fighters, bombers, destroyers, submarines, battleships, aircraft carriers, and 3D transport ships at sea. Click a unit, then click anywhere on the map to move/attack. |
| **Weapons** | Conventional missiles, missile silos, ICBMs, nuclear warheads with fallout, global outrage and AI retaliation. |
| **Research** | 52 technologies in 8 categories; researching ahead of history costs more. |
| **Diplomacy** | Justify & declare war (alliances join in), alliances, relations, peace deals: white peace, take occupied land, puppet, annex. Fully occupied nations must accept any terms. |
| **Formable nations** | e.g. modern Germany → **German Empire**, Turkey → Ottoman Empire, Italy → Roman Empire, Russia → Soviet Union / Russian Empire, and 19 more. |
| **Life** | Animals per biome (lions in savanna, polar bears on ice, whales at sea), people, cops, SWAT and criminals in cities. |

## Controls

* **Left-drag** pan, **wheel** zoom, **click** select province / city / your 3D units
* **Click unit → click anywhere on map** (or **right-click**) to move / attack · **Shift + drag** box-select units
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
