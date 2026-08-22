---
name: civ7-advanced-typescript-modding
description: >
    Advanced Civilization VII TypeScript modding patterns, architecture, and repo-specific implementation guidance for this project.
version: 1.0
when_to_use:
    - When working on complex Civilization VII mod content in this repo
    - When creating or extending builders, bindings, age-specific content, or custom XML nodes
    - When planning project structure, modularity, or production-scale mod generation
    - When answering implementation questions about the repo's TypeScript modding API
priority: high
---

# CIV VII TypeScript Advanced Techniques: Repo Memory for Claude

This file is a durable project memory for advanced TypeScript modding in this repository. It consolidates the patterns from the upstream "Advanced Techniques" guide and adapts them to the actual architecture and conventions used in this codebase.

Treat this as a working skill file: when asked to reason about mod architecture, builders, bindings, age-specific content, or advanced generation flow, use this document as the canonical reference.

## 1. What this repo is doing

This project is not a normal TypeScript package. It is a domain-specific mod-generation layer for Civilization VII. The core idea is:

- define game entities as builder objects
- assign them to age/action groups
- bind related entities together
- add them to a `Mod`
- emit XML/database files via `build()`

The actual project structure reflects that:

- `src/core/Mod.ts`: aggregate root; manages builders and explicit files; writes modinfo and generated files
- `src/builders/`: reusable builder classes for civilizations, units, constructibles, progression trees, modifiers, etc.
- `src/core/ActionGroupBundle.ts`: groups action criteria for shell/always/current/persist phases
- `src/constants/ACTION_GROUP_BUNDLE.ts`: predefined age-specific bundles for Antiquity, Exploration, Modern
- `src/index.ts`: top-level public export surface
- `src/nodes/`: lower-level XML/database node types
- `src/files/`: file wrapper objects such as `XmlFile`

The important architectural distinction is:

- Builders are the ergonomic, high-level API
- Nodes are the low-level XML/database representation
- `Mod` orchestrates both into a generated mod package

## 2. Core API patterns to remember

### `Mod`

`Mod` is the orchestrator. It keeps two collections:

- `builders`: generated entity builders
- `files`: explicit XML file objects

`Mod.add()` accepts either a single builder or an array, and `Mod.addFiles()` does the same for raw files.

The crucial build flow is:

1. Build each builder into files
2. Merge in additional files
3. Deduplicate by action group criteria
4. Create the generated `.modinfo` XML
5. Write all files to the output directory

This matters because advanced mods frequently combine multiple builder outputs and direct XML injections in the same build.

### `BaseBuilder`

Every builder subclasses `BaseBuilder` and follows this lifecycle:

- `constructor(payload)`
- `fill(payload)` to assign properties
- optional `migrate()` for normalization or derived state
- `build()` returns generated file objects

The repo uses pattern-based property assignment rather than complex schema validation. Builders often carry internal node slices such as `_current`, `_shell`, `_legacy`, and `_gameEffects`.

### `ActionGroupBundle`

Action group bundles assign entities to different lifecycle windows:

- `shell`: shell-stage content
- `always`: always-loaded content
- `current`: age-current content
- `persist`: persisted age state

The constants file exposes predefined bundles:

- `ACTION_GROUP_BUNDLE[AGE.ANTIQUITY]`
- `ACTION_GROUP_BUNDLE[AGE.EXPLORATION]`
- `ACTION_GROUP_BUNDLE[AGE.MODERN]`

This is the main mechanism for age-specific content.

## 3. Binding related entities

This is the most important advanced feature in the guide and in this repo. The concept is straightforward:

- one entity may logically belong to another
- the builder should update cross-references and shared metadata
- generated XML stays consistent without manual wiring

The repo uses binding directly in builder classes. For example, `CivilizationBuilder.bind()` accepts a list of related builders and wires them into the civilization’s trait and item nodes.

### In practice

Use binding when a civilization owns or unlocks:

- units
- constructibles/buildings/improvements
- progression trees
- modifiers
- unique quarters
- civilization unlocks / leader unlocks

Example repo pattern:

```ts
const mod = new Mod({ id: "dacia-mod", version: "1.0" });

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
    },
});

const bonus = new ModifierBuilder({
    // ... modifier config
});

dacia.bind([falxWarrior, bonus]);
mod.add([dacia, falxWarrior, bonus]);
mod.build("./dist");
```

### Binding rules of thumb

- Bind related objects as close to creation time as possible
- Prefer builder-level binding over manually editing generated nodes
- Keep civilization ownership explicit in `civilizationItems` and related trait metadata
- Use `bind()` to maintain relationships across generated files, not just in memory

### Chain binding

The guide’s concept of chain binding is valid here too:

- bind modifiers to units
- bind units to civilizations
- bind progression trees to civs or leaders
- bind unlocks as part of a larger gameplay model

The same principle applies: a relationship is not a one-off; it becomes part of the generated data structure.

## 4. Age-specific content

This is a core mechanic in Civilization VII. The repo explicitly models age transitions through `ACTION_GROUP_BUNDLE` and `ActionGroupBundle`.

### The actual mechanism

The key is not arbitrary naming. Each entity should usually use the correct age bundle:

- Antiquity: `ACTION_GROUP_BUNDLE[AGE.ANTIQUITY]`
- Exploration: `ACTION_GROUP_BUNDLE[AGE.EXPLORATION]`
- Modern: `ACTION_GROUP_BUNDLE[AGE.MODERN]`

This influences which XML/action groups are emitted, and which age phase the content belongs to.

### Best practice

When creating age-specific variants of the same conceptual unit or civilization:

- keep the same logical identity when appropriate
- vary the age-specific properties and action group bundle
- ensure the generated type names are coherent and consistent
- keep transitions from one age to the next intentional and balanced

Example pattern:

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

mod.add([antiquityWarrior, explorationWarrior, modernWarrior]);
```

### Civilizations across ages

A civilization can also exist in multiple age states. The red flag to avoid is treating age-specific civilizations as completely unrelated objects. Instead, keep the same civilization identity but update its properties and traits per age.

This is exactly how the repo’s builders are structured: `CivilizationBuilder` has a `civilization` payload plus trait metadata, and `ActionGroupBundle` chooses the correct age-stage nodes.

## 5. Working with multiple files

The upstream guide strongly recommends splitting a mod into logical component files. This project supports it naturally.

### Recommended project layout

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
├── assets/
│   ├── civ-icon.png
│   └── unit-icons/
├── build.ts
├── package.json
└── README.md
```

### Good repo pattern

- create dedicated factory functions for each entity type
- keep each entity module focused and reusable
- return builder instances from helper functions
- import them in a central `build.ts` or mod orchestration file

Example pattern:

```ts
// src/civilizations/dacia.ts
import { CivilizationBuilder, ACTION_GROUP_BUNDLE, AGE } from "civ7-modding-tools";

export function createDacianCivilization() {
    return new CivilizationBuilder({
        actionGroupBundle: ACTION_GROUP_BUNDLE[AGE.ANTIQUITY],
        civilization: {
            civilizationType: "CIVILIZATION_DACIA",
            domain: "AntiquityAgeCivilizations",
        },
    });
}
```

```ts
// build.ts
import { Mod } from "civ7-modding-tools";
import { createDacianCivilization } from "./src/civilizations/dacia";
import { createFalxWarrior } from "./src/units/falx-warrior";

const mod = new Mod({ id: "dacia-mod", version: "1.0" });
const dacia = createDacianCivilization();
const falxWarrior = createFalxWarrior();

dacia.bind([falxWarrior]);
mod.add([dacia, falxWarrior]);
mod.build("./dist");
```

### Why this approach matters

This keeps the mod maintainable and collaborative. It also makes it easier to:

- test individual builders
- isolate content generation
- reuse components across projects
- keep logic readable as the mod grows

## 6. Low-level node API and XML control

The guide emphasizes that builders are the ergonomic layer, but the project also exposes lower-level node APIs for precise control when needed.

This repository includes:

- `src/nodes/`
- `DatabaseNode`
- `TypeNode`
- `UnitNode`
- `XmlFile`
- `ActionGroupNode`

The low-level API is useful when:

- a builder does not exist for the required object
- custom database tables or XML shapes are needed
- a feature is experimental or still under active development
- the generated mod requires exact XML interoperability

### When to choose the low-level path

Use low-level nodes only when the builder abstraction is insufficient. Do not default to it for normal content because it increases engineering overhead and makes the mod harder to maintain.

### Repo-specific principle

The project clearly separates user-friendly builders from underlying XML concepts. This is a design signal: prefer high-level builders until a limiting requirement appears.

## 7. Creating custom builders

The guide’s advanced pattern is creating a builder subclass for unsupported elements. This repo supports that pattern well because `BaseBuilder` is simple and compositional.

### Custom builder shape

A custom builder should:

- extend `BaseBuilder`
- define its own typed payload fields
- optionally call `super()` and `fill(payload)`
- implement `migrate()` if derived values are needed
- implement `build()` to emit `BaseFile[]`

Example approach:

```ts
import { BaseBuilder, ACTION_GROUP_BUNDLE, AGE } from "civ7-modding-tools";

export class ReligionBuilder extends BaseBuilder {
    religion: any;

    constructor(payload: any = {}) {
        super();
        this.fill(payload);
    }

    migrate() {
        this.actionGroupBundle ??= ACTION_GROUP_BUNDLE[AGE.ANTIQUITY];
    }

    build() {
        // create custom nodes, XML content, and files
        return [];
    }
}
```

The point is not that every project must build custom classes, but that the architecture deliberately supports extension.

### Use custom builders when

- you need a bespoke game element type
- you want the same lifecycle and generation conventions as the repo
- you need to encapsulate custom XML behavior while retaining mod-level orchestration

## 8. Performance and maintainability optimization

The guide’s performance section is important for larger mods. In this repo, the relevant concerns are:

### Reuse components

Create shared config objects and reusable builder factories. For example, a common unit template can be expanded by `...baseWarrior` and then specialized per variant.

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

### Lazy-load large modules

If a mod has many large component sets, do not import everything eagerly. Lazy-load only when needed. This is especially useful for large content libraries or optional expansion packs.

### Keep the mod build centralized

A central build file is not just neat; it is a performance and maintainability feature. It makes it easy to review all generated entities, group them, and avoid hidden duplication.

## 9. Repo-specific workflow

When working in this project, the expected workflow is:

1. Define the conceptual entity
2. Choose the right builder or custom builder
3. Assign `actionGroupBundle`
4. Bind related objects
5. Add builders to `Mod`
6. Generate the output with `mod.build()`

This pattern is the backbone of most advanced mod generation work in the repo.

## 10. Practical guidelines for this project

### Prefer builder-first composition

The repo architecture favors builder-based composition over bespoke XML editing unless a case truly requires it.

### Use age bundles intentionally

Every major entity is linked to age progression. Treat `ACTION_GROUP_BUNDLE` as a first-class design input, not a later cleanup task.

### Keep `Mod` as the orchestration layer

Do not manually write out all XML or file generation logic in ad hoc scripts. Let `Mod` and the builder classes handle the integration points.

### Keep cross-references explicit

If an entity belongs to a civilization, leader, tree, or modifier, encode that relationship using `bind()` and relevant node data instead of implicit side effects.

### Prefer modular files over giant one-off files

The repo and the guide both point in the same direction: complex mods remain readable and maintainable when broken into smaller, named components.

## 11. High-value mental model

The fundamental mental model for this project is:

- Builders are the authoring surface
- `Mod` is the assembly tool
- Nodes are the underlying representation
- `ActionGroupBundle` controls age/stage behavior
- `bind()` encodes game relationships

If you think in those terms, the advanced modding patterns become much easier to reason about.

## 12. When to ask, “should I use a builder or a node?”

Use a builder when:

- the content is a standard mod entity
- the repo already has a corresponding builder
- the entity can be described with high-level config

Use a low-level node when:

- a builder is missing
- a custom database schema is required
- you need exact XML-level shaping

Use a custom builder when:

- the content is a repeated pattern in your mod
- the builder would make the code clearer and safer
- you want to preserve the repo’s architecture while adding custom logic

## 13. Final rules

- Do not fight the repo’s builder architecture unless the requirement truly demands it.
- Do not ignore action groups when creating age-specific content.
- Do not skip binding for ownership or relationship-heavy content.
- Do not keep giant monolithic mod files when the repo encourages modularity.
- Do not use raw XML unless there is a specific need for exact low-level control.

## 14. Canonical quick example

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

This example is the distilled essence of the repo’s advanced workflow: build, bind, assemble, generate.

---

## Summary

The project’s advanced TypeScript workflow is built around high-level builders, binding, age-aware action bundles, modular file organization, and the occasional escape hatch into low-level XML and custom builder classes. This is the right abstraction level for serious mod development in this repo.

When asked about advanced patterns in this project, answer using this structure:

1. identify the builder involved
2. decide whether a relationship needs binding
3. assign the correct action group bundle for age content
4. assemble via `Mod`
5. emit files through the repo’s generation flow

This is the project-specific answer to the upstream advanced techniques guide.
