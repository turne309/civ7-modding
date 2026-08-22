"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UniqueQuarterNode = void 0;
const BaseNode_1 = require("./BaseNode");
class UniqueQuarterNode extends BaseNode_1.BaseNode {
    uniqueQuarterType = 'QUARTER_';
    buildingType1 = null;
    buildingType2 = null;
    name = null;
    description = null;
    traitType = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.UniqueQuarterNode = UniqueQuarterNode;
//# sourceMappingURL=UniqueQuarterNode.js.map