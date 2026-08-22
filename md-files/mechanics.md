# Mechanics support

This is a supporting reference for [../.claude/skills/civ7-advanced-modding.md](../.claude/skills/civ7-advanced-modding.md).

Use this file when you need the game-rule context behind a builder or a design choice. It explains which systems are active, which ones are deprecated, and which are safe to model through the repo’s builder architecture.

## What this guide adds

This reference explains the gameplay systems that your content may need to map to:

- civilizations and leaders
- traits, modifiers, and requirement-driven effects
- units, buildings, quarters, and improvements
- resource and yield logic
- civics, traditions, and age transitions
- mechanics that are intentionally absent or not safe to assume

## Important repo mapping

The master skill file tells you to start with a builder. This guide tells you what that builder should represent in-game.

Examples:

- a civ-related bonus usually maps to a `ModifierBuilder`
- a unique unit maps to a `UnitBuilder`
- civ ownership and unlock flow maps to `bind()`
- age-specific effects should align with `ACTION_GROUP_BUNDLE[AGE.*]`

This is the bridge between game semantics and repo implementation.

## Safe systems to build around

These are the mechanics that fit the repo’s mod pattern well:

- civilization and leader traits
- unit and constructible bonuses
- yield and modifier-driven effects
- civics and traditions when represented as builder-driven content
- terrain and city-based conditional effects

## Systems to avoid assuming are available

The guide is also useful because it flags systems that are deprecated or not safe to rely on:

- Faith as a universal yield
- Tourism as a separate yield
- loyalty mechanics
- Great Person point systems
- other Civ VI-era systems that do not map cleanly to Civ VII

## When to use this guide

Use this support file when you are deciding:

- whether a mechanic belongs in a builder or a custom node
- what a civ/leader/unit ability should do in-game
- what to avoid because the underlying mechanic is not supported
- how a design feature should map to the repo’s generation pipeline

## Source

https://civ7community.mintlify.app/community/reference/gameplay-mechanics

## Next step

Return to [../.claude/skills/civ7-advanced-modding.md](../.claude/skills/civ7-advanced-modding.md) for the actual implementation path in this codebase.
