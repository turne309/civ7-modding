"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BaseFile = void 0;
const utils_1 = require("../utils");
const constants_1 = require("../constants");
class BaseFile {
    path = '/';
    name = 'file.txt';
    content = null;
    actionGroups = [];
    actionGroupActions = [constants_1.ACTION_GROUP_ACTION.UPDATE_DATABASE];
    constructor(payload = {}) {
        this.fill(payload);
    }
    fill = (utils_1.fill);
    get isEmpty() {
        return !this.content;
    }
    get modInfoPath() {
        if (this.path.startsWith('/')) {
            return `${this.path}${this.name}`.slice(1);
        }
        return `${this.path}${this.name}`;
    }
    write(dist) {
    }
}
exports.BaseFile = BaseFile;
//# sourceMappingURL=BaseFile.js.map