# CIV VII advanced modding skill

This is the working skill file for advanced Civilization VII mod creation in this repo. Use it as the primary reference whenever a question involves builder architecture, bindings, age-specific content, custom generation, or advanced TypeScript patterns.

## Support docs

Use this file first. Only jump to the supporting guides below when you need a deeper topic-specific reference:

- [../../md-files/creating-civs.md](../../md-files/creating-civs.md) — civ/leader creation and age-specific design
- [../../md-files/file-structure.md](../../md-files/file-structure.md) — game and mod directory layout
- [../../md-files/mechanics.md](../../md-files/mechanics.md) — gameplay systems and modding constraints
- [../../md-files/mod-ref.md](../../md-files/mod-ref.md) — database/schema reference map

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
