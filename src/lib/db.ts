import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { readEnvironment } from "./environment";

let db: PrismaClient | undefined;

export function getDatabase() {
  db ??= new PrismaClient({ adapter: new PrismaPg(readEnvironment().pool) });
  return db;
}
