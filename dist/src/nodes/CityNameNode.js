"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CityNameNode = void 0;
const BaseNode_1 = require("./BaseNode");
class CityNameNode extends BaseNode_1.BaseNode {
    civilizationType = 'CIVILIZATION_';
    cityName = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
}
exports.CityNameNode = CityNameNode;
//# sourceMappingURL=CityNameNode.js.map