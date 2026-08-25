import { createYoga, createSchema } from 'graphql-yoga';
import { PrismaClient } from '@prisma/client';
import { resolvers } from './graphql/resolvers';
import { readFileSync } from 'fs';
import { join } from 'path';

export const prisma = new PrismaClient();

export interface GraphQLContext {
  prisma: PrismaClient;
}

// Load the schema from the file system
const schemaPath = join(__dirname, 'graphql', 'schema.graphql');
const typeDefs = readFileSync(schemaPath, 'utf-8');

export const yoga = createYoga<GraphQLContext>({
  schema: createSchema({
    typeDefs,
    resolvers,
  }),
  context: () => ({
    prisma,
  }),
  // Prevent stack traces in production errors (Yoga handles this but can be customized)
  maskedErrors: false,
});
