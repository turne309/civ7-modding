# Claude project instructions for this repo

This repository is a Civilization VII mod-generation toolkit built around TypeScript builders, action-group bundles, and XML/database generation.

## Primary project memory

Use the skill file at [.claude/skills/civ7-advanced-modding.md](./skills/civ7-advanced-modding.md) for the detailed implementation guidance.

## Core mental model

- `Mod` is the orchestration layer. It collects builders and raw files and writes the output package.
- Builders are the ergonomic API for creating civs, units, modifiers, progression trees, etc.
- `ActionGroupBundle` is the age/stage mechanism for Antiquity, Exploration, and Modern content.
- `bind()` is how related entities are connected without manual XML wiring.
- Low-level nodes are a fallback for unsupported or custom structures, not the default approach.

## Always prefer this workflow

1. Choose the right builder for the entity.
2. Assign the correct `actionGroupBundle` for its age.
3. Bind related entities when they belong together.
4. Add them to `Mod`.
5. Call `mod.build()` to generate files.

## Repo-specific references

- [src/core/Mod.ts](../src/core/Mod.ts)
- [src/builders/BaseBuilder.ts](../src/builders/BaseBuilder.ts)
- [src/core/ActionGroupBundle.ts](../src/core/ActionGroupBundle.ts)
- [src/constants/ACTION_GROUP_BUNDLE.ts](../src/constants/ACTION_GROUP_BUNDLE.ts)
- [src/builders/CivilizationBuilder.ts](../src/builders/CivilizationBuilder.ts)

## Do this when answering code questions

- Use the repo’s actual builder patterns rather than generic TypeScript advice.
- Prefer the project’s age-aware model (`ACTION_GROUP_BUNDLE[AGE.*]`).
- Whenever a civ owns units, modifiers, constructibles, or trees, think in terms of `bind()`.
- Keep modularization in mind: split large mods into component files and a single build entry point.
- Only use low-level nodes when the builder abstraction is insufficient.

## Avoid

- Hand-editing generated XML unless you truly need low-level control.
- Ignoring age bundles.
- Creating large monolithic one-off scripts when the repo expects a modular builder-based flow.
- Treating ownership relationships as implicit instead of explicit builder binding.
