# Coding Instructions – World Conflict (React + TypeScript)

These rules keep the code base clean and DRY. Every contributor (human or AI) must follow them.

## 1. Architecture (strict layering)

```
src/
  core/     Pure helpers with zero game knowledge (math, rng, grid, heap, format).
  data/     Read-only, serialisable configuration (nations, cities, units, techs...).
  engine/   Game rules. Plain TypeScript, NO React, NO DOM.
    world/    World generation (raster map, biomes, provinces).
    systems/  One file per game system (economy, combat, movement...).
  render/   Canvas drawing of the map. Reads engine state, never mutates it.
  ui/       React components. Reads state through hooks, mutates ONLY via engine/commands.ts.
```

Allowed imports: `ui → render → engine → data → core`. Never import "upwards"
(e.g. `engine` must never import from `ui` or `render`).

## 2. Single sources of truth

| Concern | Lives in | Rule |
|---|---|---|
| Unit stats | `data/units.ts` | Never hard-code unit numbers elsewhere. |
| Buildings | `data/buildings.ts` | Effects described as data (`modifiers`, `effects`). |
| Technologies | `data/technologies.ts` | Unlocks + modifiers only, no logic. |
| Laws / decisions | `data/laws.ts`, `data/decisions.ts` | Decisions declare `canTake`/`apply`, nothing else. |
| Modifiers | `engine/modifiers.ts` | The ONLY place that sums modifiers (`getModifier`). |
| Player actions | `engine/commands.ts` | UI calls commands; commands validate + mutate. |
| Balance constants | `data/balance.ts` | Magic numbers go here, named. |
| Styling tokens | `ui/styles/theme.css` | Colours/spacing via CSS variables only. |

If you need a number or a rule twice, extract it. Copy/paste is a bug.

## 3. Engine rules

- Game state is a mutable object owned by `GameStore`; systems mutate it in `tick()`.
- After a mutation that the UI must see, call `store.emit()` (commands do this for you).
- Systems are pure functions `(state: GameState, ...) => void` – no classes with hidden state.
- Randomness only via `state.rng` (seeded) so games are reproducible.
- Tiles are addressed by a single integer index (`core/grid.ts`), never by `[x][y]` arrays.
- Heavy per-tile data uses typed arrays (`Uint8Array`, `Int32Array`).

## 4. React rules

- Function components + hooks only. One component per file, file name = component name.
  Exception: tiny stateless primitives (`Section`, `Card`, `Row`, …) live together in `ui/components/Layout.tsx`.
- Read engine state with `useGame(selector)`; never keep copies of engine state in `useState`.
- Shared UI building blocks live in `ui/components` (`Panel`, `Button`, `Stat`, `Layout`). Reuse them.
- Non-component helpers used by components go in plain `.ts` files (e.g. `ui/tone.ts`) so Fast Refresh keeps working.
- UI-only state (selection, open tab, map mode, targeting) lives in `ui/uiStore.ts`, never in the engine.
- No inline styles except dynamic values (colours, sizes computed at runtime).

## 5. CSS

- CSS Modules (`*.module.css`) per component + global design tokens in `ui/styles/theme.css`.
- Use variables (`var(--panel-bg)`) instead of raw colours; class names in camelCase.

## 6. TypeScript

- `strict` mode, no `any`. Prefer `type` unions over enums (TS `erasableSyntaxOnly`).
- Use `import type` for type-only imports.
- Data ids are string literal unions (`UnitTypeId`, `TechId`) so typos fail to compile.

## 7. Adding content (checklist)

- **New unit:** add to `data/units.ts` (+ unlock in a tech). Rendering & UI pick it up automatically.
- **New building:** add to `data/buildings.ts`.
- **New tech:** add to `data/technologies.ts` with `year`, `cost`, `requires`, `modifiers`/`unlocks`.
- **New scenario:** add to `data/scenarios.ts` (nations + region ownership + wars).
- **New formable nation:** add to `data/formables.ts` (`from`, `requiredCities`).

## 8. Before you commit

`npm run build` must pass with zero TypeScript errors and `npm run lint` must be clean.
