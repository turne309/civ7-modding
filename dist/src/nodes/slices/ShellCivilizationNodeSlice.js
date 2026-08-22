"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShellCivilizationNodeSlice = void 0;
const BaseNode_1 = require("../BaseNode");
class ShellCivilizationNodeSlice extends BaseNode_1.BaseNode {
    domain = null;
    civilizationType = null;
    civilizationName = null;
    civilizationFullName = null;
    civilizationDescription = null;
    civilizationIcon = null;
    constructor(payload = {}) {
        super();
        this.fill(payload);
    }
    static from(civilization) {
        return new ShellCivilizationNodeSlice({
            ...civilization,
            civilizationIcon: civilization.civilizationType,
            civilizationName: civilization.name,
            civilizationFullName: civilization.fullName,
            civilizationDescription: civilization.description
        });
    }
}
exports.ShellCivilizationNodeSlice = ShellCivilizationNodeSlice;
//# sourceMappingURL=ShellCivilizationNodeSlice.js.map