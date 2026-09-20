/** 注册 TypeScript 解析钩子，让 node --experimental-strip-types 能直接跑 src/ 源码。 */
import { register } from "node:module";
import { pathToFileURL } from "node:url";

register("./ts-resolve-loader.mjs", pathToFileURL(`${import.meta.dirname}/`));
