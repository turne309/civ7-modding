"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ActionGroupNode = void 0;
const node_crypto_1 = require("node:crypto");
const BaseNode_1 = require("./BaseNode");
const CriteriaNode_1 = require("./CriteriaNode");
class ActionGroupNode extends BaseNode_1.BaseNode {
    id = (0, node_crypto_1.randomUUID)();
    scope = 'game';
    criteria = new CriteriaNode_1.CriteriaNode();
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.ActionGroupNode = ActionGroupNode;
//# sourceMappingURL=ActionGroupNode.js.map