import { rmSync } from "node:fs";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const cache = resolve(fileURLToPath(new URL("../../.cache", import.meta.url)));
const out = resolve(cache, "web-site");
if (!out.startsWith(cache + sep)) throw new Error("Refusing to clean outside .cache");
rmSync(out, { recursive: true, force: true });
