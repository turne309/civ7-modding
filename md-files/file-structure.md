# File structure support

This is a supporting reference for [../.claude/skills/civ7-advanced-modding.md](../.claude/skills/civ7-advanced-modding.md).

Use this guide when the question is about layout, folder structure, install locations, or where generated content belongs in a Civ VII mod.

## What this doc covers

- where game and mod files live on disk
- how age modules and base modules are organized
- the expected mod directory shape
- how generated TypeScript output maps to a mod package

## Practical takeaway for this repo

This project generates a mod package from builder output rather than hand-writing the full mod folder layout. The repository’s `Mod.build()` method writes files into a target output directory, and your game mod structure should still follow the conventions below:

- modinfo at the root
- data or generated XML under organized folders
- text/localization separated from generation logic
- imported assets in a dedicated content folder

## Structure to keep in mind

```text
my-mod/
├── my-mod.modinfo
├── civilizations/
├── units/
├── constructibles/
├── unlocks/
├── text/
├── imports/
└── assets/
```

The important point is not to treat the repo as a game install folder; it is a content-generation project that emits mod files in a game-compatible layout.

## When to use this guide

Use this support doc when you are asking questions like:

- where should generated files go?
- what is the expected mod directory layout?
- how does the game’s install structure relate to my generated output?
- how should I organize civ, unit, and constructible files?

## Source

https://civ7community.mintlify.app/community/reference/file-paths-reference

## Next step

Go back to the master skill in [../.claude/skills/civ7-advanced-modding.md](../.claude/skills/civ7-advanced-modding.md) for implementation patterns and the repo-specific build workflow.
