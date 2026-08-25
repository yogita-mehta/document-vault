# Document Vault GraphQL API

A complete, production-ready Document Vault GraphQL API built from scratch.

## Tech Stack
- **Runtime**: [Bun](https://bun.sh/)
- **Language**: [TypeScript](https://www.typescriptlang.org/) (Strict Mode)
- **GraphQL Server**: [GraphQL Yoga](https://the-guild.dev/graphql/yoga-server) (Schema-first approach)
- **Database**: [PostgreSQL 16](https://www.postgresql.org/) (via Docker Compose)
- **ORM**: [Prisma](https://www.prisma.io/)

---

## Getting Started

### Prerequisites
- Docker & Docker Compose
- Bun (or Node.js/npm)

### Quick Start (One-Command Setup)
Spin up the database, install dependencies, run migrations, and launch the development server:

```bash
docker compose up -d && bun install && bun run gendb && bun run dev
```

*Note for Windows/PowerShell environments without script execution permissions: use `bun.cmd` instead of `bun`.*

The GraphQL playground will be available at:
👉 **[http://localhost:4000/graphql](http://localhost:4000/graphql)**

---

## NPM Scripts

- `bun run dev`: Start the server with hot-reloading.
- `bun run gendb`: Run Prisma database migrations and regenerate the client.
- `bun run lint`: Run ESLint checks.
- `bun run typecheck`: Run type safety validation via TypeScript compiler (`tsc --noEmit`).
- `bun run test`: Run unit tests (validation logic).
- `bun run test:integration`: Run integration tests against the live database container.
- `bun run sanity`: Runs all code quality checks (lint -> typecheck -> unit tests).

---

## Architecture & Tradeoffs

### 1. Cursor-Based Pagination
For listing documents, the API implements a **Relay-compliant cursor-based pagination** pattern. 
- **Why**: Traditional limit-offset pagination degrades in performance as the offset increases (the database must scan and discard all preceding rows). Furthermore, offset pagination is prone to duplicate or missing items if documents are inserted or deleted while a client is paginating.
- **Tradeoff**: Cursor pagination does not support skipping directly to arbitrary page numbers (e.g., "Page 15"). We trade arbitrary jumps for query speed, database efficiency, and real-time pagination stability.

### 2. Validation & Custom Error System
Input validations are executed before any database query is launched (Phase 4).
- Empty strings are rejected for core fields.
- Slugs are validated with `/^[a-z0-9]+(?:-[a-z0-9]+)*$/` (lowercase alphanumeric and single hyphens, no leading/trailing hyphens).
- The `take` parameter is restricted to `1..100` to prevent DDoS or memory exhaustion queries.
- Errors are mapped to custom classes (`UserInputError`, `NotFoundError`, `ConflictError`) derived from `GraphQLError` to return accurate HTTP status codes (e.g., `400`, `404`, `409`) and standardized error extensions, avoiding raw `500 Internal Server Error` responses.

### 3. Schema-First Design
The GraphQL API follows a **Schema-First** paradigm, importing the schema from `src/graphql/schema.graphql`.
- **Why**: Defining the schema in SDL (Schema Definition Language) provides a clear, framework-agnostic contract between front-end and back-end developers. Resolvers are structured to mirror this schema.
- **Tradeoff**: Hand-written SDL definitions can occasionally drift from TypeScript types. We mitigate this by using strict TypeScript interface definitions for resolvers and arguments.

---

## Future Extensions

1. **Authentication & Authorization**: Implement JWT-based authentication and role-based permissions (e.g., viewer, editor, admin) on collections and documents.
2. **Full-Text Search**: Integrate PostgreSQL native Full-Text Search (TSVector) or Elasticsearch for advanced fuzzy matching, ranking, and highlighting.
3. **Soft Deletes**: Replace cascade hard deletes with soft deletes (e.g., setting a `deletedAt` field) for audit trail compliance.
4. **S3 File Uploads**: Support document attachments stored on AWS S3 or compatible Object Storage, storing metadata (URLs, size, mimeType) in the database.
