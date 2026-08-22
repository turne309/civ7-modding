"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TagNode = void 0;
const BaseNode_1 = require("./BaseNode");
class TagNode extends BaseNode_1.BaseNode {
    tag = 'TAG';
    category = 'CATEGORY';
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.TagNode = TagNode;
//# sourceMappingURL=TagNode.js.map