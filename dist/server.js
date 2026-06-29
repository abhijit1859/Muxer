"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const commander_1 = require("commander");
const config_1 = require("./config");
async function main() {
    commander_1.program.option('--config <path>');
    commander_1.program.parse();
    const options = commander_1.program.opts();
    if (options && 'config' in options) {
        const validatedConfig = await (0, config_1.validateConfig)(await (0, config_1.parseYAMLConfig)(options.config));
        console.log(validatedConfig);
    }
}
main();
