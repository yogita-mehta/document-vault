import { expect, test, describe, beforeAll, afterAll, beforeEach } from 'bun:test';
import { yoga, prisma } from '../../src/server';

async function executeGraphQL(query: string, variables?: Record<string, unknown>) {
  const response = await yoga.fetch('http://localhost:4000/graphql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      query,
      variables,
    }),
  });

  return response.json();
}

describe('GraphQL API Integration Tests', () => {
  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.document.deleteMany({});
    await prisma.collection.deleteMany({});
  });

  test('should create a collection successfully', async () => {
    const mutation = `
      mutation CreateCollection($input: CreateCollectionInput!) {
        createCollection(input: $input) {
          id
          name
          slug
        }
      }
    `;

    const variables = {
      input: {
        name: 'Technical Specs',
        slug: 'tech-specs',
      },
    };

    const res = await executeGraphQL(mutation, variables);
    expect(res.errors).toBeUndefined();
    expect(res.data?.createCollection).toBeDefined();
    expect(res.data.createCollection.name).toBe('Technical Specs');
    expect(res.data.createCollection.slug).toBe('tech-specs');
    expect(res.data.createCollection.id).toBeString();
  });

  test('should trigger duplicate slug error (ConflictError)', async () => {
    const mutation = `
      mutation CreateCollection($input: CreateCollectionInput!) {
        createCollection(input: $input) {
          id
          name
          slug
        }
      }
    `;

    const variables = {
      input: {
        name: 'Technical Specs',
        slug: 'tech-specs',
      },
    };

    const res1 = await executeGraphQL(mutation, variables);
    expect(res1.errors).toBeUndefined();

    const res2 = await executeGraphQL(mutation, variables);
    expect(res2.data).toBeNull();
    expect(res2.errors).toBeDefined();
    expect(res2.errors[0].message).toContain("already exists");
    expect(res2.errors[0].extensions?.code).toBe('CONFLICT');
  });

  test('should create and retrieve a document', async () => {
    const coll = await prisma.collection.create({
      data: {
        name: 'Engineering',
        slug: 'engineering',
      },
    });

    const createDocMutation = `
      mutation CreateDoc($input: CreateDocumentInput!) {
        createDocument(input: $input) {
          id
          title
          content
          tags
          collection {
            id
            name
          }
        }
      }
    `;

    const variables = {
      input: {
        title: 'Prisma Integration Guide',
        content: 'Learn how to integrate Prisma with GraphQL Yoga.',
        tags: ['prisma', 'graphql', 'yoga'],
        collectionId: coll.id,
      },
    };

    const res = await executeGraphQL(createDocMutation, variables);
    expect(res.errors).toBeUndefined();
    expect(res.data.createDocument.title).toBe('Prisma Integration Guide');
    expect(res.data.createDocument.collection.name).toBe('Engineering');
    expect(res.data.createDocument.tags).toEqual(['prisma', 'graphql', 'yoga']);
  });

  test('should search documents case-insensitively', async () => {
    const coll = await prisma.collection.create({
      data: { name: 'Wiki', slug: 'wiki' },
    });

    await prisma.document.createMany({
      data: [
        { title: 'Typescript Handbook', content: 'Detailed TS guidelines', tags: [], collectionId: coll.id },
        { title: 'Rust Cookbook', content: 'Safe concurrency guides', tags: [], collectionId: coll.id },
        { title: 'Typescript Tips', content: 'Advanced type tricks', tags: [], collectionId: coll.id },
      ],
    });

    const searchQuery = `
      query Search($search: String) {
        documents(search: $search) {
          totalCount
          edges {
            node {
              title
            }
          }
        }
      }
    `;

    const res = await executeGraphQL(searchQuery, { search: 'tYpEsCrIpT' });
    expect(res.errors).toBeUndefined();
    expect(res.data.documents.totalCount).toBe(2);
    expect(res.data.documents.edges[0].node.title).toContain('Typescript');
    expect(res.data.documents.edges[1].node.title).toContain('Typescript');
  });

  test('should test cursor-based pagination', async () => {
    const coll = await prisma.collection.create({
      data: { name: 'Logs', slug: 'logs' },
    });

    const docData = Array.from({ length: 5 }).map((_, idx) => ({
      title: `Doc ${idx + 1}`,
      content: `Content of doc ${idx + 1}`,
      tags: [],
      collectionId: coll.id,
    }));

    const docs = [];
    for (const data of docData) {
      docs.push(await prisma.document.create({ data }));
    }

    const paginatedQuery = `
      query Paginate($take: Int, $cursor: ID) {
        documents(take: $take, cursor: $cursor) {
          totalCount
          edges {
            cursor
            node {
              title
            }
          }
          pageInfo {
            hasNextPage
            endCursor
          }
        }
      }
    `;

    const sortedDocs = [...docs].sort((a, b) => a.id.localeCompare(b.id));

    const res1 = await executeGraphQL(paginatedQuery, { take: 2 });
    expect(res1.errors).toBeUndefined();
    expect(res1.data.documents.edges).toHaveLength(2);
    expect(res1.data.documents.pageInfo.hasNextPage).toBe(true);
    expect(res1.data.documents.edges[0].node.title).toBe(sortedDocs[0].title);
    expect(res1.data.documents.edges[1].node.title).toBe(sortedDocs[1].title);

    const endCursor = res1.data.documents.pageInfo.endCursor;
    expect(endCursor).toBe(res1.data.documents.edges[1].cursor);

    const res2 = await executeGraphQL(paginatedQuery, { take: 2, cursor: endCursor });
    expect(res2.errors).toBeUndefined();
    expect(res2.data.documents.edges).toHaveLength(2);
    expect(res2.data.documents.pageInfo.hasNextPage).toBe(true);
    expect(res2.data.documents.edges[0].node.title).toBe(sortedDocs[2].title);
    expect(res2.data.documents.edges[1].node.title).toBe(sortedDocs[3].title);

    const endCursor2 = res2.data.documents.pageInfo.endCursor;

    const res3 = await executeGraphQL(paginatedQuery, { take: 2, cursor: endCursor2 });
    expect(res3.errors).toBeUndefined();
    expect(res3.data.documents.edges).toHaveLength(1);
    expect(res3.data.documents.pageInfo.hasNextPage).toBe(false);
    expect(res3.data.documents.edges[0].node.title).toBe(sortedDocs[4].title);
  });
});
