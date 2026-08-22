# CIV VII advanced modding skill

This is the working skill file for advanced Civilization VII mod creation in this repo. Use it as the primary reference whenever a question involves builder architecture, bindings, age-specific content, custom generation, or advanced TypeScript patterns.

## Support docs

Use this file first. Only jump to the supporting guides below when you need a deeper topic-specific reference:

- [../../md-files/creating-civs.md](../../md-files/creating-civs.md) — civ/leader creation and age-specific design
- [../../md-files/file-structure.md](../../md-files/file-structure.md) — game and mod directory layout
- [../../md-files/mechanics.md](../../md-files/mechanics.md) — gameplay systems and modding constraints
- [../../md-files/mod-ref.md](../../md-files/mod-ref.md) — database/schema reference map

### General guides (community docs)

- [../../md-files/modding-architecture.md](../../md-files/modding-architecture.md) — high-level module architecture (base/age/standard modules)
- [../../md-files/base-standard-module.md](../../md-files/base-standard-module.md) — base-standard module structure and `.civdb` schema reference
- [../../md-files/database-schemas.md](../../md-files/database-schemas.md) — core database table/schema reference and relationships
- [../../md-files/mod-patterns.md](../../md-files/mod-patterns.md) — official DLC and community mod folder/organization patterns
- [../../md-files/general-modifying-content.md](../../md-files/general-modifying-content.md) — strategies for modifying/rebalancing existing civs, units, and buildings

### TypeScript how-to guides (civ7-modding-tools)

- [../../md-files/creating-civilizations.md](../../md-files/creating-civilizations.md) — `CivilizationBuilder` walkthrough
- [../../md-files/creating-units.md](../../md-files/creating-units.md) — `UnitBuilder` walkthrough
- [../../md-files/creating-buildings.md](../../md-files/creating-buildings.md) — `ConstructibleBuilder` for buildings and improvements
- [../../md-files/leaders-and-ages.md](../../md-files/leaders-and-ages.md) — `LeaderUnlockBuilder`/`CivilizationUnlockBuilder` and age-specific content
- [../../md-files/unique-quarters.md](../../md-files/unique-quarters.md) — `UniqueQuarterBuilder` walkthrough
- [../../md-files/traditions.md](../../md-files/traditions.md) — `TraditionBuilder` walkthrough
- [../../md-files/progression-trees.md](../../md-files/progression-trees.md) — `ProgressionTreeBuilder`/`ProgressionTreeNodeBuilder` walkthrough
- [../../md-files/modifiers-and-effects.md](../../md-files/modifiers-and-effects.md) — `ModifierBuilder` collections/effects/requirements reference
- [../../md-files/assets-and-icons.md](../../md-files/assets-and-icons.md) — `ImportFileBuilder` for icons and other custom assets
- [../../md-files/advanced-techniques.md](../../md-files/advanced-techniques.md) — binding, multi-file organization, low-level nodes, custom builders

## Database/SQL tooling — always reference this

For advanced mods that need to inspect the game's `.sqlite`/`.civdb` databases directly (schema exploration, checking existing rows before writing a builder config, debugging generated output), the recommended SQLite viewer is **Beekeeper Studio**: https://github.com/beekeeper-studio/beekeeper-studio/

Whenever a question involves databases, SQL, or querying/inspecting data (not just the schema reference docs in [../../md-files/database-schemas.md](../../md-files/database-schemas.md) and [../../md-files/base-standard-module.md](../../md-files/base-standard-module.md)), point to Beekeeper Studio as the tool to actually open and browse the database with.

## Finding ground-truth schema/data — always reference this

This repo's own docs (`md-files/*.md`) only *name* some schema files by path; they don't always paste the actual columns or a working XML example. Do not guess a schema, and do not assume a sample mod in this repo (e.g. `X-jackMod`) got it right — verify against the real, installed game files.

**Locate the install.** The Mods folder (`C:\Users\Jaydo\AppData\Local\Firaxis Games\Sid Meier's Civilization VII\Mods`, see "Local testing" below) is user data, not the game install — it has none of the schema/source files. To find the actual install directory (Steam), read `steamapps/libraryfolders.vdf` under each Steam install (commonly `C:\Program Files (x86)\Steam\steamapps\libraryfolders.vdf`) to enumerate every library path, then look for `<library>/steamapps/common/Sid Meier's Civilization VII`. On this machine it resolved to `V:\SteamLibrary\steamapps\common\Sid Meier's Civilization VII`, but always re-derive it — don't hardcode that path, libraries can change.

**Where the ground truth lives, once found:**
- `Base/Assets/schema/frontend/schema-frontend-*.sql` — the actual frontend/configuration database table definitions (`CREATE TABLE ...`), e.g. the `Maps` table (columns: `Domain` default `'StandardMaps'`, `File`, `Name`, `Description`, `Image`, `StaticMap`, `WorldBuilderOnly`, `SortIndex`; primary key `(Domain, File)`).
- `Base/modules/base-standard/config/config.xml` — real, working examples of rows in those tables, e.g. how the stock map types (Continents Plus, Fractal, etc.) actually register themselves: `<Database><Maps><Row File="{base-standard}maps/continents-plus.js" Name="LOC_MAP_CONTINENTS_PLUS_NAME" Description="LOC_MAP_CONTINENTS_PLUS_DESCRIPTION" SortIndex="10"/></Maps></Database>`. Note the `{modId}relative/path` convention for `File` — for a mod with `<Mod id="my-mod">`, that's `{my-mod}maps/my-script.js`.
- `Base/modules/base-standard/text/en_us/ConfigText.xml` — the `LocalizedText`/`EnglishText` row format for whatever `LOC_...` keys a config row like the above references (`<Database><EnglishText><Row Tag="LOC_...">​<Text>...</Text></Row></EnglishText></Database>`, loaded via `<UpdateText>`).
- `Base/modules/<module>/data/*.xml` — gameplay data tables (e.g. `base-standard/data/maps.xml` has the *different*, gameplay-DB `Maps` table keyed by `MapSizeType`, i.e. `GameInfo.Maps` as referenced in map scripts — don't confuse it with the frontend `Maps` table above; same table name, different table, different database).
- Grep the relevant `<module>.modinfo` for which `ActionGroup`/`scope` actually loads a given config/data/text file (e.g. `grep -n "UpdateDatabase\|UpdateText\|scope=" base-standard.modinfo`) to confirm the right scope, rather than assuming.

**Known trap:** `X-jackMod/config/config.xml` looks like it registers a `Maps` row (its own comments say so), but it's actually a byte-for-byte duplicate of the `.modinfo` file — no `<Database>` block at all. Copying that pattern produces a mod whose map script is importable but never appears in the in-game Map Type dropdown. If a new map mod needs to show up in that dropdown, it needs the real `<Database><Maps><Row .../></Maps></Database>` registration plus a matching `<UpdateText>` for the localized Name/Description — verified working pattern is in `better-clover/config/config.xml` and `better-clover/text/en_us/BetterCloverMapText.xml`.

## TypeScript-only policy — always reference this

Everything produced in this repo must be authored in TypeScript, including low-level/custom scripts that the Civ VII engine ultimately loads as plain `.js` (e.g. custom map scripts imported via `ImportFiles`, like `X-jackMod/maps/clover-map.js`). `X-jackMod` was hand-written in plain JavaScript — that was a one-off external mod, not the pattern to repeat here.

- Write the source as `.ts`, then compile/transpile it to the `.js` the mod package ships. This repo's root [tsconfig.json](../../tsconfig.json) targets `CommonJS`/`src` for the builder library itself and is not the right config for this — a runtime script like a map generator needs a type-stripped compile that preserves native ESM `import`/`export` syntax (the Civ VII engine resolves paths like `/base-standard/maps/...` itself; do not bundle these).
- This applies to every kind of output: builder-driven content (already TS via `src/builders/*`), custom builders, and any raw/low-level script or node content that isn't covered by a builder.
- If a builder abstraction covers the content, still prefer the builder (see the core workflow below) — the TS-only rule is about how anything hand-written gets authored, not a reason to reach for low-level nodes more often.

**Concrete recipe for a map script (or any hand-authored engine script), verified working end-to-end in `better-clover/`:**

1. **The engine's absolute-path imports can't be typed with an ambient `declare module`.** A map script imports the engine's own modules by in-game absolute path, e.g. `import { addFeatures } from '/base-standard/maps/feature-biome-generator.js'`. TypeScript's ambient module syntax categorically rejects a specifier starting with `/` as a "relative module name" (`TS2436`) — this is a language rule, not a config knob, so there is no tsconfig fix for it. The working pattern: declare ordinary engine globals (`TerrainBuilder`, `GameplayMap`, etc.) as loose `declare const ...: any` in a `.d.ts` (fine, these aren't module imports), and put a `// @ts-ignore` directly above each of the absolute-path import lines, with a comment explaining why. Everything else in the file still gets full strict type-checking. See `better-clover/maps/civ7-runtime.d.ts` and the top of `better-clover/maps/better-clover-map.ts`.
2. **Compile the shipped `.js` with esbuild's single-file `transform`, not `tsc` and not a bundler.** `tsc` will refuse to emit anything for a file with unresolvable imports even with `@ts-ignore` suppressing the *diagnostic* (emit still depends on module resolution succeeding). esbuild's `transformSync`/`transform` (already available in this repo via the `esbuild` package that `tsup` depends on) strips types on a single file without resolving or touching import specifiers at all — exactly what's needed, since the engine's absolute paths must reach the shipped `.js` byte-for-byte untouched. Do not use a bundler (`tsup`, `esbuild.build`, webpack, etc.) for this file — bundling would try to resolve/inline those imports and fail, or silently produce a broken bundle. See `better-clover/build-map.ts`.
3. **The map script's own tsconfig needs `"types": []`** (no `node`, no `dom` beyond what's needed) so Node/browser ambient globals don't leak into a file that only ever runs inside the Civ VII engine — but add `"lib": ["ES2022", "DOM"]` anyway just to get the `console` global typed (the engine provides `console`, but only `lib.dom.d.ts` declares it; nothing else from DOM is actually used). See `better-clover/maps/tsconfig.json`.
4. **Any Node-side build/tooling script (like the `build-map.ts` that drives step 2) needs a *separate* tsconfig with `"types": ["node"]`.** It is plain Node code (`fs`, `path`, `__dirname`), so it must NOT be covered by the map script's tsconfig from point 3 (which deliberately excludes Node types) and typically also isn't covered by this repo's root `tsconfig.json` (`include: ["src"]` doesn't reach a mod's own directory). Without its own tsconfig, VS Code's TS server falls back to an inferred single-file project and reports `Cannot find name 'fs'` (or `path`, `__dirname`) even though `@types/node` is already installed at the repo root. Fix: add a small tsconfig scoped to just that build script (`"include": ["build-map.ts"]`, `"types": ["node"]`) sitting next to it, separate from the map script's own tsconfig. See `better-clover/tsconfig.json` alongside `better-clover/maps/tsconfig.json` — two tsconfigs, one per runtime environment, is the pattern for any mod that ships both an engine script and a Node build script for it.

## Local testing (install a built mod) — always reference this

To playtest any mod produced in this repo, copy the mod's output folder — the folder containing the `.modinfo` file — directly into the game's Mods directory:

```
C:\Users\Jaydo\AppData\Local\Firaxis Games\Sid Meier's Civilization VII\Mods
```

That's it — no packaging, zipping, or installer step. Drop the folder in as-is and it's playable.

- `mod.build(outputDir)` (see [src/core/Mod.ts](../../src/core/Mod.ts)) writes the finished package to `outputDir` (e.g. `./example-generated-mod`, `./dist`) — that output folder is what gets copied into `Mods\`.
- The folder name inside `Mods\` doesn't need to match the mod id, but keep it identifiable.
- Confirmed working end-to-end: `X-jackMod` (a hand-authored map mod, not built via this repo's TS builders) was copied into this path and multiple people played it successfully with no extra steps.
- This is the standard, expected way to test any mod from this repo — always suggest/use this path when the user wants to try out a generated mod, not a packaging or distribution workflow.

## 1. Project purpose

This project is not a generic TypeScript library. It is a Civilization VII mod-generation toolkit that turns high-level TypeScript objects into XML/database packages.

The important abstraction layers are:

- `Mod`: orchestrates the generated mod and writes output files.
- Builder classes: represent high-level game entities.
- `ActionGroupBundle`: maps content to lifecycle windows and age stages.
- Nodes: low-level XML/database structures used under the hood.
- `XmlFile`/`BaseFile`: file output wrapper objects.

## 2. Repo structure that matters

Relevant files:

- [src/core/Mod.ts](../../src/core/Mod.ts)
- [src/builders/BaseBuilder.ts](../../src/builders/BaseBuilder.ts)
- [src/core/ActionGroupBundle.ts](../../src/core/ActionGroupBundle.ts)
- [src/constants/ACTION_GROUP_BUNDLE.ts](../../src/constants/ACTION_GROUP_BUNDLE.ts)
- [src/builders/CivilizationBuilder.ts](../../src/builders/CivilizationBuilder.ts)
- [src/index.ts](../../src/index.ts)

### Core flow

The build lifecycle in this repo is:

1. Create one or more builder instances.
2. Bind related entities when appropriate.
3. Add builders to a `Mod` instance.
4. Call `mod.build()`.
5. Output XML and modinfo are generated in the target directory.

The actual `Mod.build()` flow is:

- collect builders and raw files
- build files from all builders
- merge them with explicit files
- deduplicate by action-group criteria
- generate the main `.modinfo` file
- write all file outputs

## 3. Builder patterns

Every builder in this repo follows the same general pattern:

- subclass `BaseBuilder`
- define typed config fields
- optionally use `fill(payload)` in the constructor
- normalize values in `migrate()` if needed
- return generated files in `build()`

The base class is intentionally lightweight, which makes custom builders straightforward to add.

### Example pattern

```ts
const dacia = new CivilizationBuilder({
    actionGroupBundle: ACTION_GROUP_BUNDLE[AGE.ANTIQUITY],
    civilization: {
        civilizationType: "CIVILIZATION_DACIA",
        domain: "AntiquityAgeCivilizations",
    },
});

const warrior = new UnitBuilder({
    actionGroupBundle: ACTION_GROUP_BUNDLE[AGE.ANTIQUITY],
    unit: {
        unitType: "UNIT_FALX_WARRIOR",
        name: "Falx Warrior",
    },
});

const mod = new Mod({ id: "dacia-mod", version: "1.0" });
dacia.bind([warrior]);
mod.add([dacia, warrior]);
mod.build("./dist");
```

## 4. Binding related entities

Binding is the most important advanced pattern in this repo.

### Why binding matters

When a civilization owns or unlocks related entities, those relationships should be encoded in the generated data, not just kept in memory.

The repo’s actual binding examples live in `CivilizationBuilder.bind()`, which handles:

- units
- modifiers
- unique quarters
- constructibles and improvements
- progression tree effects
- unlock-related entities

### Good use cases for `bind()`

- civilization + units
- civilization + modifiers
- civilization + unique quarters
- civilization + progression trees
- modifier chains on units or civs
- nested progression unlock relationships

### Binding rules

- Prefer binding at creation time.
- Keep the relationship in the generated data model, not only in a local variable.
- Use `bind()` when ownership or gameplay linkage is part of the content design.
- Do not manually duplicate relationship data if the builder already supports it.

### Chain binding

The guide’s advanced concept of chain binding applies here too: if one object leads to another, treat the relationship as a linked chain rather than a disconnected set of objects.

## 5. Age-specific content

This is a first-class concept in Civilization VII and in this repo.

### Age bundles

The repo exposes these built-in age bundles:

- `ACTION_GROUP_BUNDLE[AGE.ANTIQUITY]`
- `ACTION_GROUP_BUNDLE[AGE.EXPLORATION]`
- `ACTION_GROUP_BUNDLE[AGE.MODERN]`

The implementation lives in [src/constants/ACTION_GROUP_BUNDLE.ts](../../src/constants/ACTION_GROUP_BUNDLE.ts) and [src/core/ActionGroupBundle.ts](../../src/core/ActionGroupBundle.ts).

### Best practice

When creating multiple versions of the same conceptual entity:

- keep the identity coherent
- vary the config per age
- assign the correct `actionGroupBundle`
- ensure the generated types and metadata remain consistent

### Example

```ts
const antiquityWarrior = new UnitBuilder({
    actionGroupBundle: ACTION_GROUP_BUNDLE[AGE.ANTIQUITY],
    unit: {
        unitType: "UNIT_WARRIOR",
        name: "Warrior",
        combatStrength: 15,
    },
});

const explorationWarrior = new UnitBuilder({
    actionGroupBundle: ACTION_GROUP_BUNDLE[AGE.EXPLORATION],
    unit: {
        unitType: "UNIT_WARRIOR",
        name: "Warrior",
        combatStrength: 25,
    },
});

const modernWarrior = new UnitBuilder({
    actionGroupBundle: ACTION_GROUP_BUNDLE[AGE.MODERN],
    unit: {
        unitType: "UNIT_WARRIOR",
        name: "Warrior",
        combatStrength: 35,
    },
});
```

## 6. Multi-file organization

Large mods should be split by domain, not written as one giant script.

### Recommended layout

```text
my-mod/
├── src/
│   ├── civilizations/
│   │   └── dacia.ts
│   ├── units/
│   │   ├── falx-warrior.ts
│   │   └── mountain-scout.ts
│   ├── buildings/
│   │   └── dacian-fortress.ts
│   ├── modifiers/
│   │   └── dacian-warfare.ts
│   └── index.ts
├── build.ts
├── package.json
└── README.md
```

### Good practice

- Create dedicated factory functions for each game element.
- Do not keep dozens of related entities in one file unless it is truly one concept.
- Centralize assembly in a build/orchestration file.
- Keep each module focused and reusable.

## 7. Low-level node API

The repo supports low-level XML and database manipulation via the `nodes` layer.

Use it when:

- the builder does not cover the required game object
- exact XML/database customization is needed
- an experimental feature requires custom internals
- custom tables or nonstandard schema are required

### Rule

Prefer builders first. Use nodes only when the abstraction is insufficient.

This project clearly separates high-level builder usage from low-level node generation; follow that design pattern.

## 8. Custom builders

The build system is designed to support custom builder subclasses.

### When to create a custom builder

- a gameplay element is new and unsupported by the built-ins
- multiple mod pieces share the same custom generation pattern
- you want to preserve the project architecture while adding a bespoke object

### Custom builder shape

```ts
class ReligionBuilder extends BaseBuilder {
    religion: any;

    constructor(payload: any = {}) {
        super();
        this.fill(payload);
    }

    migrate() {
        this.actionGroupBundle ??= ACTION_GROUP_BUNDLE[AGE.ANTIQUITY];
    }

    build() {
        return [];
    }
}
```

The important part is that the custom builder still follows the same generation lifecycle as the rest of the repo.

## 9. Performance and maintainability

For larger mods, optimize via:

- reusing base config objects
- composing variants from common templates
- lazy-loading large modules when necessary
- keeping a single build orchestration file

### Example

```ts
const baseWarrior = {
    domain: "DOMAIN_LAND",
    baseMoves: 2,
    baseSightRange: 2,
};

const meleeWarrior = new UnitBuilder({
    unit: {
        ...baseWarrior,
        unitType: "UNIT_MELEE_WARRIOR",
        name: "Melee Warrior",
        combatStrength: 15,
    },
});
```

This pattern reduces duplication while keeping configs readable.

## 10. Best-practice workflow for this repo

When working on mod content in this project:

1. Identify the game concept.
2. Choose the proper builder.
3. Set the correct `actionGroupBundle`.
4. Bind related entities.
5. Add everything to a `Mod` instance.
6. Build the output package.
7. To test it, copy the built output folder into `C:\Users\Jaydo\AppData\Local\Firaxis Games\Sid Meier's Civilization VII\Mods` (see "Local testing" above).

This workflow is the default answer to advanced modding questions in this repo.

## 11. Decision guide

Choose a builder when:

- the object is a standard civ/mod content type
- the repo already supports that object
- you want the normal generation lifecycle

Choose a low-level node when:

- no builder exists
- exact XML structure matters
- custom database schemas are required

Choose a custom builder when:

- the project pattern should be reused
- you want a reusable abstraction for a custom concept
- the builder API is still the right architecture even with custom logic

## 12. Final rules

- Prefer builders over manual XML.
- Always consider action groups and age bundles.
- Treat binding as part of content design, not cleanup.
- Keep project structure modular.
- Use `Mod` as the orchestration point.
- Only drop down to nodes when necessary.
- To test any mod, copy its output folder straight into `C:\Users\Jaydo\AppData\Local\Firaxis Games\Sid Meier's Civilization VII\Mods` — that's the confirmed, standard install path for this repo.

## 13. Canonical example

```ts
import { ACTION_GROUP_BUNDLE, AGE, CivilizationBuilder, Mod, UnitBuilder } from "civ7-modding-tools";

const mod = new Mod({ id: "demo-mod", version: "1.0" });

const dacia = new CivilizationBuilder({
    actionGroupBundle: ACTION_GROUP_BUNDLE[AGE.ANTIQUITY],
    civilization: {
        civilizationType: "CIVILIZATION_DACIA",
        domain: "AntiquityAgeCivilizations",
    },
});

const falxWarrior = new UnitBuilder({
    actionGroupBundle: ACTION_GROUP_BUNDLE[AGE.ANTIQUITY],
    unit: {
        unitType: "UNIT_FALX_WARRIOR",
        name: "Falx Warrior",
        combatStrength: 15,
    },
});

dacia.bind([falxWarrior]);
mod.add([dacia, falxWarrior]);
mod.build("./dist");
```

This is the direct distilled pattern for advanced work in this repo.
