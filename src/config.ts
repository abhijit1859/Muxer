import fs from "node:fs/promises";
import {parse} from "yaml"
import { rootConfigSchema } from "./config-schema"


export async function parseYAMLConfig(filePath:string){
    const configFileContent=await fs.readFile(filePath,'utf8')

    const configParsed=parse(configFileContent)
    return JSON.stringify(configParsed)
}

//if schema is not valid then it will throw error during runtime and the server crashes
export async function validateConfig(config:string){
    const validatedConfig=await rootConfigSchema.parse(JSON.parse(config))
    return validatedConfig
}