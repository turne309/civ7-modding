"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConstructibleValidResourceNode = void 0;
const constants_1 = require("../constants");
const BaseNode_1 = require("./BaseNode");
class ConstructibleValidResourceNode extends BaseNode_1.BaseNode {
    constructibleType = 'BUILDING_';
    resourceType = constants_1.RESOURCE.GOLD;
    rate = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.ConstructibleValidResourceNode = ConstructibleValidResourceNode;
//# sourceMappingURL=ConstructibleValidResourceNode.js.map