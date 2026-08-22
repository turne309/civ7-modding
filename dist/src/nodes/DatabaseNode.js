"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.DatabaseNode = void 0;
const lodash = __importStar(require("lodash"));
const BaseNode_1 = require("./BaseNode");
class DatabaseNode extends BaseNode_1.BaseNode {
    _name = 'Database';
    kinds = [];
    types = [];
    tags = [];
    typeTags = [];
    traits = [];
    traitModifiers = [];
    civilizations = [];
    civilizationItems = [];
    civilizationTags = [];
    civilizationTraits = [];
    civilizationUnlocks = [];
    legacyCivilizationTraits = [];
    legacyCivilizations = [];
    leaderUnlocks = [];
    leaderCivilizationBias = [];
    buildings = [];
    improvements = [];
    constructibles = [];
    constructibleMaintenances = [];
    constructibleValidDistricts = [];
    constructibleValidBiomes = [];
    constructibleValidFeatures = [];
    constructibleValidTerrains = [];
    constructibleValidResources = [];
    constructibleYieldChanges = [];
    adjacencyYieldChanges = [];
    constructibleAdjacencies = [];
    warehouseYieldChanges = [];
    constructibleWarehouseYields = [];
    constructiblePlunders = [];
    cityNames = [];
    districtFreeConstructibles = [];
    progressionTreeAdvisories = [];
    progressionTrees = [];
    progressionTreeNodes = [];
    progressionTreeNodeUnlocks = [];
    progressionTreePrereqs = [];
    traditions = [];
    traditionModifiers = [];
    units = [];
    unitCosts = [];
    unitReplaces = [];
    unitUpgrades = [];
    unitStats = [];
    unitAdvisories = [];
    englishText = [];
    iconDefinitions = [];
    visualRemaps = [];
    uniqueQuarters = [];
    uniqueQuarterModifiers = [];
    gameModifiers = [];
    unlocks = [];
    unlockRewards = [];
    unlockRequirements = [];
    unlockConfigurationValues = [];
    requirementSets = [];
    requirements = [];
    requirementArguments = [];
    requirementSetRequirements = [];
    startBiasBiomes = [];
    startBiasResources = [];
    startBiasTerrains = [];
    startBiasRivers = [];
    startBiasFeatureClasses = [];
    startBiasAdjacentToCoasts = [];
    visArtCivilizationBuildingCultures = [];
    visArtCivilizationUnitCultures = [];
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
    toXmlElement() {
        //check if all nodes is empty
        if (Object.keys(this).filter(key => Array.isArray(this[key])).every(key => this[key].length === 0)) {
            return null;
        }
        const except = [];
        const additionalMapping = {
            constructibleMaintenances: 'Constructible_Maintenances',
            constructibleValidDistricts: 'Constructible_ValidDistricts',
            constructibleValidBiomes: 'Constructible_ValidBiomes',
            constructibleValidFeatures: 'Constructible_ValidFeatures',
            constructibleValidTerrains: 'Constructible_ValidTerrains',
            constructibleValidResources: 'Constructible_ValidResources',
            constructibleYieldChanges: 'Constructible_YieldChanges',
            constructibleAdjacencies: 'Constructible_Adjacencies',
            constructiblePlunders: 'Constructible_Plunders',
            districtFreeConstructibles: 'District_FreeConstructibles',
            adjacencyYieldChanges: 'Adjacency_YieldChanges',
            warehouseYieldChanges: 'Warehouse_YieldChanges',
            constructibleWarehouseYields: 'Constructible_WarehouseYields',
            progressionTreeAdvisories: 'ProgressionTree_Advisories',
            visArtCivilizationBuildingCultures: 'VisArt_CivilizationBuildingCultures',
            visArtCivilizationUnitCultures: 'VisArt_CivilizationUnitCultures',
            unitCosts: 'Unit_Costs',
            unitStats: 'Unit_Stats',
            unitAdvisories: 'Unit_Advisories',
        };
        const data = Object.keys(this)
            .filter(key => !except.includes(key))
            .reduce((prev, current) => {
            if (Array.isArray(this[current])) {
                if (this[current].length === 0) {
                    return prev;
                }
                let key = additionalMapping[current]
                    ? additionalMapping[current]
                    : lodash.startCase(current).replace(/ /g, "");
                return {
                    ...prev,
                    [key]: this[current].map(item => item.toXmlElement())
                };
            }
            return prev;
        }, {});
        return {
            Database: {
                ...data,
            }
        };
    }
}
exports.DatabaseNode = DatabaseNode;
//# sourceMappingURL=DatabaseNode.js.map