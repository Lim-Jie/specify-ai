import "dotenv/config";
import { createDatabaseAdapter } from "./adapter";
import { createPrismaClient } from "./client";

const prisma = createPrismaClient(createDatabaseAdapter());

export { prisma };
