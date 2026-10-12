import { readFile } from "node:fs/promises";

const schemaPaths = [
  new URL("../prisma/schema.prisma", import.meta.url),
  new URL("../prisma/worker/schema.prisma", import.meta.url),
];

const schemas = await Promise.all(
  schemaPaths.map((path) => readFile(path, "utf8")),
);

function modelDeclarations(schema) {
  return schema
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .replace(/generator client\s*\{[\s\S]*?\}\s*/, "")
    .replace(/datasource db\s*\{[\s\S]*?\}\s*/, "")
    .trim();
}

if (modelDeclarations(schemas[0]) !== modelDeclarations(schemas[1])) {
  console.error(
    "SQLite and Worker Prisma model declarations differ. Keep prisma/schema.prisma and prisma/worker/schema.prisma in sync before generating the Worker client.",
  );
  process.exitCode = 1;
} else {
  console.log("SQLite and Worker Prisma model declarations match.");
}
