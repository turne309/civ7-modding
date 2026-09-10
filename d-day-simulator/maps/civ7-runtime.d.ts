// Ambient declarations for the Civilization VII map-script runtime.
//
// These globals and modules are injected by the game engine itself at load
// time (they do not exist as npm packages). Declaring them loosely as `any`
// lets this file be authored as real, type-checked TypeScript without having
// to hand-maintain exact signatures for the entire engine API surface.

declare const engine: any;
declare const TerrainBuilder: any;
declare const GameplayMap: any;
declare const AreaBuilder: any;
declare const Players: any;
declare const GameInfo: any;
declare const ResourceBuilder: any;
declare const ResourceTypes: any;
declare const LandmassRegion: any;
declare const Database: any;
declare const FertilityBuilder: any;
declare const DirectionTypes: any;

// NOTE: the engine's own map modules are imported by absolute in-game path
// (e.g. "/base-standard/maps/map-globals.js"). TypeScript's ambient module
// syntax categorically rejects a leading "/" as a "relative module name"
// (TS2436), so these cannot be declared here. Each import of one of these
// paths in d-day-simulator-map.ts carries a `@ts-ignore` for that reason -
// see the comment at the top of that file's import block.
