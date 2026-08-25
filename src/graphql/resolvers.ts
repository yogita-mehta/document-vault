import { GraphQLContext } from '../server';
import { validateNonEmptyString, validateSlug, validateTake } from '../validation';
import { ConflictError, NotFoundError } from '../errors';

interface CreateCollectionArgs {
  input: {
    name: string;
    slug: string;
  };
}

interface CreateDocumentArgs {
  input: {
    title: string;
    content: string;
    tags?: string[] | null;
    collectionId: string;
  };
}

interface UpdateDocumentArgs {
  id: string;
  input: {
    title?: string | null;
    content?: string | null;
    tags?: string[] | null;
    isArchived?: boolean | null;
  };
}

interface DeleteDocumentArgs {
  id: string;
}

interface MoveDocumentArgs {
  id: string;
  collectionId: string;
}

interface CollectionArgs {
  id: string;
}

interface DocumentsArgs {
  collectionId?: string | null;
  search?: string | null;
  isArchived?: boolean | null;
  take?: number | null;
  cursor?: string | null;
}

interface CollectionParent {
  id: string;
  name: string;
  slug: string;
  createdAt: Date | string;
  updatedAt: Date | string;
}

interface DocumentParent {
  id: string;
  title: string;
  content: string;
  tags: string[];
  collectionId: string;
  isArchived: boolean;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export const resolvers = {
  Query: {
    collections: async (
      _parent: unknown,
      _args: unknown,
      context: GraphQLContext
    ) => {
      return context.prisma.collection.findMany({
        orderBy: { createdAt: 'desc' },
      });
    },

    collection: async (
      _parent: unknown,
      args: CollectionArgs,
      context: GraphQLContext
    ) => {
      return context.prisma.collection.findUnique({
        where: { id: args.id },
      });
    },

    documents: async (
      _parent: unknown,
      args: DocumentsArgs,
      context: GraphQLContext
    ) => {
      const take = validateTake(args.take ?? 10);
      const { collectionId, search, isArchived, cursor } = args;

      // Construct where clause
      const where: {
        collectionId?: string;
        isArchived?: boolean;
        OR?: Array<{
          title?: { contains: string; mode: 'insensitive' };
          content?: { contains: string; mode: 'insensitive' };
        }>;
      } = {};

      if (collectionId) {
        where.collectionId = collectionId;
      }
      if (isArchived !== undefined && isArchived !== null) {
        where.isArchived = isArchived;
      }
      if (search) {
        const cleanSearch = search.trim();
        if (cleanSearch.length > 0) {
          where.OR = [
            { title: { contains: cleanSearch, mode: 'insensitive' } },
            { content: { contains: cleanSearch, mode: 'insensitive' } },
          ];
        }
      }

      // Query limit + 1 items to see if there is a next page
      const limit = take;
      const prismaParams: {
        where: typeof where;
        orderBy: { id: 'asc' };
        take: number;
        cursor?: { id: string };
        skip?: number;
      } = {
        where,
        orderBy: { id: 'asc' },
        take: limit + 1,
      };

      if (cursor) {
        prismaParams.cursor = { id: cursor };
        prismaParams.skip = 1;
      }

      const docs = await context.prisma.document.findMany(prismaParams);

      const hasNextPage = docs.length > limit;
      const slicedDocs = docs.slice(0, limit);

      const edges = slicedDocs.map((doc) => ({
        cursor: doc.id,
        node: doc,
      }));

      const endCursor = edges.length > 0 ? edges[edges.length - 1].cursor : null;
      const totalCount = await context.prisma.document.count({ where });

      return {
        edges,
        pageInfo: {
          hasNextPage,
          endCursor,
        },
        totalCount,
      };
    },
  },

  Mutation: {
    createCollection: async (
      _parent: unknown,
      args: CreateCollectionArgs,
      context: GraphQLContext
    ) => {
      const name = validateNonEmptyString(args.input.name, 'name');
      const slug = validateSlug(args.input.slug);

      const existing = await context.prisma.collection.findUnique({
        where: { slug },
      });
      if (existing) {
        throw new ConflictError(`Collection with slug '${slug}' already exists.`);
      }

      return context.prisma.collection.create({
        data: { name, slug },
      });
    },

    createDocument: async (
      _parent: unknown,
      args: CreateDocumentArgs,
      context: GraphQLContext
    ) => {
      const title = validateNonEmptyString(args.input.title, 'title');
      const content = validateNonEmptyString(args.input.content, 'content');
      const tags = args.input.tags ?? [];
      const collectionId = args.input.collectionId;

      const collection = await context.prisma.collection.findUnique({
        where: { id: collectionId },
      });
      if (!collection) {
        throw new NotFoundError(`Collection with ID '${collectionId}' not found.`);
      }

      return context.prisma.document.create({
        data: {
          title,
          content,
          tags,
          collectionId,
        },
      });
    },

    updateDocument: async (
      _parent: unknown,
      args: UpdateDocumentArgs,
      context: GraphQLContext
    ) => {
      const { id, input } = args;

      const document = await context.prisma.document.findUnique({
        where: { id },
      });
      if (!document) {
        throw new NotFoundError(`Document with ID '${id}' not found.`);
      }

      const updateData: {
        title?: string;
        content?: string;
        tags?: string[];
        isArchived?: boolean;
      } = {};

      if (input.title !== undefined) {
        updateData.title = validateNonEmptyString(input.title, 'title');
      }
      if (input.content !== undefined) {
        updateData.content = validateNonEmptyString(input.content, 'content');
      }
      if (input.tags !== undefined && input.tags !== null) {
        updateData.tags = input.tags;
      }
      if (input.isArchived !== undefined && input.isArchived !== null) {
        updateData.isArchived = input.isArchived;
      }

      return context.prisma.document.update({
        where: { id },
        data: updateData,
      });
    },

    deleteDocument: async (
      _parent: unknown,
      args: DeleteDocumentArgs,
      context: GraphQLContext
    ) => {
      const { id } = args;

      const document = await context.prisma.document.findUnique({
        where: { id },
      });
      if (!document) {
        throw new NotFoundError(`Document with ID '${id}' not found.`);
      }

      return context.prisma.document.delete({
        where: { id },
      });
    },

    moveDocument: async (
      _parent: unknown,
      args: MoveDocumentArgs,
      context: GraphQLContext
    ) => {
      const { id, collectionId } = args;

      const document = await context.prisma.document.findUnique({
        where: { id },
      });
      if (!document) {
        throw new NotFoundError(`Document with ID '${id}' not found.`);
      }

      const collection = await context.prisma.collection.findUnique({
        where: { id: collectionId },
      });
      if (!collection) {
        throw new NotFoundError(`Collection with ID '${collectionId}' not found.`);
      }

      return context.prisma.document.update({
        where: { id },
        data: { collectionId },
      });
    },
  },

  Collection: {
    documents: async (
      parent: CollectionParent,
      _args: unknown,
      context: GraphQLContext
    ) => {
      return context.prisma.document.findMany({
        where: { collectionId: parent.id },
      });
    },
    createdAt: (parent: CollectionParent) => new Date(parent.createdAt).toISOString(),
    updatedAt: (parent: CollectionParent) => new Date(parent.updatedAt).toISOString(),
  },

  Document: {
    collection: async (
      parent: DocumentParent,
      _args: unknown,
      context: GraphQLContext
    ) => {
      const coll = await context.prisma.collection.findUnique({
        where: { id: parent.collectionId },
      });
      if (!coll) {
        throw new NotFoundError(`Collection with ID '${parent.collectionId}' not found for document.`);
      }
      return coll;
    },
    createdAt: (parent: DocumentParent) => new Date(parent.createdAt).toISOString(),
    updatedAt: (parent: DocumentParent) => new Date(parent.updatedAt).toISOString(),
  },
};
