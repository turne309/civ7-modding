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

## TypeScript-only policy — always reference this

Everything produced in this repo must be authored in TypeScript, including low-level/custom scripts that the Civ VII engine ultimately loads as plain `.js` (e.g. custom map scripts imported via `ImportFiles`, like `X-jackMod/maps/clover-map.js`). `X-jackMod` was hand-written in plain JavaScript — that was a one-off external mod, not the pattern to repeat here.

- Write the source as `.ts`, then compile/transpile it to the `.js` the mod package ships. This repo's root [tsconfig.json](../../tsconfig.json) targets `CommonJS`/`src` for the builder library itself and is not the right config for this — a runtime script like a map generator needs a type-stripped compile that preserves native ESM `import`/`export` syntax (the Civ VII engine resolves paths like `/base-standard/maps/...` itself; do not bundle these).
- This applies to every kind of output: builder-driven content (already TS via `src/builders/*`), custom builders, and any raw/low-level script or node content that isn't covered by a builder.
- If a builder abstraction covers the content, still prefer the builder (see the core workflow below) — the TS-only rule is about how anything hand-written gets authored, not a reason to reach for low-level nodes more often.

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
