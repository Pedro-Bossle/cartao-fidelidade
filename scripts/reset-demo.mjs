// Apaga o banco local. Na próxima vez que o projeto abrir, a demo volta ao início.
import { rmSync } from "node:fs";
rmSync(new URL("../.data/db", import.meta.url), { recursive: true, force: true });
console.log("Demo zerada. Rode: npm run dev");
