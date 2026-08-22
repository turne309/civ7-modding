"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StartBiasFeatureClassNode = void 0;
const constants_1 = require("../constants");
const BaseNode_1 = require("./BaseNode");
class StartBiasFeatureClassNode extends BaseNode_1.BaseNode {
    civilizationType = null;
    leaderType = null;
    featureClassType = constants_1.FEATURE_CLASS.VEGETATED;
    score = 5;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.StartBiasFeatureClassNode = StartBiasFeatureClassNode;
//# sourceMappingURL=StartBiasFeatureClassNode.js.map