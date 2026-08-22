# Civilization creation support

This file is a supporting reference for the main project skill: [../.claude/skills/civ7-advanced-modding.md](../.claude/skills/civ7-advanced-modding.md).

Use this only when you need deeper guidance on creating new civilizations and leaders in Civilization VII.

## What this guide adds

This reference covers the game-design and content rules behind civ creation:

- civilizations are age-specific, not all-game objects
- leaders persist across ages while civilizations vary by age
- civ identity is usually expressed through traits, modifiers, unique units, and unique buildings
- art, localization, and consistent IDs are part of a complete civ package

## How it connects to this repo

When implementing a civ in code, the repo workflow is:

1. create a `CivilizationBuilder`
2. assign the correct `ACTION_GROUP_BUNDLE[AGE.*]`
3. define its traits and localizations
4. bind units, modifiers, buildings, or progression unlocks
5. add it to `Mod` and call `mod.build()`

This is the same structure the master skill file describes.

## Main ideas to remember

- Match civ identity to an age and a trait system
- Use unique IDs consistently across types and localisation keys
- Prefer modifiers over hacking base-game data
- Treat leaders and civilizations as related but distinct systems
- Keep custom assets and localization organized with the civ package

## When to use this file

Use this guide when you are specifically designing:

- a custom civilization
- a custom leader
- civ/leader historical pairings
- unique civ traits or modifiers
- art and localization requirements for a civ package

## Source

https://civ7community.mintlify.app/community/reference/modding-guide-civs-leaders

## Next step

Return to [../.claude/skills/civ7-advanced-modding.md](../.claude/skills/civ7-advanced-modding.md) for the repo-specific builder workflow and implementation pattern.

5. **Documentation:** Comment complex XML sections for maintainability
6. **Testing:** Verify in various scenarios including age transitions and mixed leader-civ combinations
7. **AI Compatibility:** Ensure AI can effectively use custom units and abilities

## Additional Resources

The guide references CivFanatics Forums' "Civ7 Creation & Customization" section as primary community resource, along with official update notes detailing post-launch DLC content organization. Steam Workshop support and official mod tools remain in development.
