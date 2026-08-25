import { describe, expect, test } from 'bun:test';
import { resolvers } from '../../src/graphql/resolvers';
import { ConflictError, NotFoundError } from '../../src/errors';

const createMockContext = (overrides = {}) =>
  ({
    prisma: {
      collection: {
        findMany: async () => [],
        findUnique: async () => null,
        create: async () => null,
      },
      document: {
        findMany: async () => [],
        findUnique: async () => null,
        create: async () => null,
        update: async () => null,
        delete: async () => null,
        count: async () => 0,
      },
    },
    ...overrides,
  }) as never;

const makeCollection = (
  overrides: Partial<{
    id: string;
    name: string;
    slug: string;
  }> = {}
) => ({
  id: 'collection-1',
  name: 'Work',
  slug: 'work',
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const makeDocument = (
  overrides: Partial<{
    id: string;
    title: string;
    content: string;
    tags: string[];
    collectionId: string;
    isArchived: boolean;
  }> = {}
) => ({
  id: 'document-1',
  title: 'Test Document',
  content: 'Test content',
  tags: [],
  collectionId: 'old-collection',
  isArchived: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('Resolver Unit Tests', () => {
  describe('Mutation.createCollection', () => {
    test('creates a collection with valid input', async () => {
      const createdCollection = makeCollection();
      const createCalls: unknown[] = [];

      const context = createMockContext({
        prisma: {
          collection: {
            findUnique: async () => null,
            create: async (args: unknown) => {
              createCalls.push(args);
              return createdCollection;
            },
          },
        },
      });

      const result = await resolvers.Mutation.createCollection(
        {},
        { input: { name: '  Work  ', slug: 'work' } },
        context
      );

      expect(result).toMatchObject({
        id: 'collection-1',
        name: 'Work',
        slug: 'work',
      });

      expect(createCalls).toEqual([
        { data: { name: 'Work', slug: 'work' } },
      ]);
    });

    test('rejects a duplicate collection slug', async () => {
      const context = createMockContext({
        prisma: {
          collection: {
            findUnique: async () =>
              makeCollection({
                name: 'Existing',
              }),
          },
        },
      });

      await expect(
        resolvers.Mutation.createCollection(
          {},
          { input: { name: 'Work', slug: 'work' } },
          context
        )
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('Mutation.createDocument', () => {
    test('rejects creation when the collection does not exist', async () => {
      const context = createMockContext({
        prisma: {
          collection: {
            findUnique: async () => null,
          },
        },
      });

      await expect(
        resolvers.Mutation.createDocument(
          {},
          {
            input: {
              title: 'Document',
              content: 'Some content',
              collectionId: 'missing-collection',
            },
          },
          context
        )
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('Mutation.moveDocument', () => {
    test('moves a document to an existing collection', async () => {
      const updateCalls: unknown[] = [];

      const context = createMockContext({
        prisma: {
          document: {
            findUnique: async () => makeDocument(),
            update: async (args: unknown) => {
              updateCalls.push(args);
              return makeDocument({
                collectionId: 'new-collection',
              });
            },
          },
          collection: {
            findUnique: async () =>
              makeCollection({
                id: 'new-collection',
                name: 'New Collection',
                slug: 'new-collection',
              }),
          },
        },
      });

      const result = await resolvers.Mutation.moveDocument(
        {},
        { id: 'document-1', collectionId: 'new-collection' },
        context
      );

      expect(result).toMatchObject({
        id: 'document-1',
        collectionId: 'new-collection',
      });

      expect(updateCalls).toEqual([
        {
          where: { id: 'document-1' },
          data: { collectionId: 'new-collection' },
        },
      ]);
    });

    test('rejects moving to a collection that does not exist', async () => {
      const context = createMockContext({
        prisma: {
          document: {
            findUnique: async () => makeDocument(),
          },
          collection: {
            findUnique: async () => null,
          },
        },
      });

      await expect(
        resolvers.Mutation.moveDocument(
          {},
          { id: 'document-1', collectionId: 'missing-collection' },
          context
        )
      ).rejects.toThrow(NotFoundError);
    });
  });
});
