"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ActionGroupBundle = void 0;
const nodes_1 = require("../nodes");
const utils_1 = require("../utils");
class ActionGroupBundle {
    shell = new nodes_1.ActionGroupNode();
    always = new nodes_1.ActionGroupNode();
    current = new nodes_1.ActionGroupNode();
    persist = new nodes_1.ActionGroupNode();
    constructor(payload = {}) {
        this.fill(payload);
    }
    fill = (utils_1.fill);
}
exports.ActionGroupBundle = ActionGroupBundle;
//# sourceMappingURL=ActionGroupBundle.js.map