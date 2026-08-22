Source: https://civ7community.mintlify.app/community/guides/modding-architecture

# Civilization VII Modding Architecture

Civilization VII employs a sophisticated modular design where "self-contained packages of content can be loaded independently," fundamentally restructuring how modders approach game customization compared to earlier titles.

## Core System Organization

The framework divides into three primary layers: Base Modules providing essential systems, Age Modules handling era-specific content, and Standard Modules defining core gameplay. This architecture treats "the base game itself a collection of interconnected mods," making extensibility a foundational principle rather than an afterthought.

## Module Composition

Each module contains standardized components: a `.modinfo` definition file, configuration directories, XML data files for game elements, localization folders, UI definitions using JavaScript (not Lua), and optional scripting resources. Notably, "Base-Standard contains the definitions folder with .civdb schema files," distinguishing it from age and DLC modules that focus primarily on content.

## Development Methodology

Modders typically follow a structured workflow: planning scope and dependencies, creating folder structures with proper `.modinfo` files, implementing XML/SQL modifications, testing thoroughly, iterating based on results, and packaging for distribution.

## Key Technical Principles

Most customization occurs through database operations: "Adding new rows to game tables (new civilizations, units, buildings)," modifying existing values, or replacing entries entirely. The documentation emphasizes using "unique identifiers for all content (prefixed with mod name)" and maintaining "consistent folder structure for easy navigation."
