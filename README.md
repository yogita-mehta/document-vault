# Document Vault GraphQL API

A production-minded Document Vault GraphQL API built with Bun, TypeScript, GraphQL Yoga, PostgreSQL, and Prisma.

## Tech Stack

* **Runtime:** [Bun](https://bun.sh/)
* **Language:** [TypeScript](https://www.typescriptlang.org/) (Strict Mode)
* **GraphQL Server:** [GraphQL Yoga](https://the-guild.dev/graphql/yoga-server) (Schema-first approach)
* **Database:** [PostgreSQL 16](https://www.postgresql.org/) (via Docker Compose)
* **ORM:** [Prisma](https://www.prisma.io/)

---

## Getting Started

### Prerequisites

* Docker & Docker Compose
* Bun (or Node.js/npm)

### Quick Start (One-Command Setup)

Spin up the database, install dependencies, run Prisma migrations, regenerate the Prisma client, and launch the development server:

```bash
docker compose up -d && bun install && bun run gendb && bun run dev
```

> **Windows/PowerShell note:** If script execution permissions prevent using `bun`, use `bun.cmd` instead.

The GraphQL playground will be available at:

👉 **http://localhost:4000/graphql**

---

## NPM Scripts

* `bun run dev`: Start the server with hot-reloading.
* `bun run gendb`: Apply Prisma migrations and regenerate the Prisma client.
* `bun run lint`: Run ESLint checks.
* `bun run typecheck`: Run TypeScript type checking with `tsc --noEmit`.
* `bun run test`: Run unit tests for validation and GraphQL resolver logic.
* `bun run test:integration`: Run integration tests against the Dockerized PostgreSQL database.
* `bun run sanity`: Run linting, type checking, and the complete test suite.

---

## Architecture & Tradeoffs

### 1. Cursor-Based Pagination

The API uses cursor-based pagination for document listing, following a Relay-style connection structure.

* **Why:** Cursor pagination avoids the increasing database work associated with large offset values and provides more stable pagination when records are inserted or deleted while a client is navigating through results.
* **Implementation:** Prisma's `take` and cursor-based querying are used to fetch the requested page plus an additional record to determine whether another page exists.
* **Tradeoff:** Cursor pagination does not provide direct navigation to arbitrary page numbers such as "Page 15." This trades random page access for more stable and efficient pagination.

### 2. Validation & Custom Error Handling

Input validation is performed before unnecessary database operations.

* Empty titles and document contents are rejected.
* Slugs must follow the format `/^[a-z0-9]+(?:-[a-z0-9]+)*$/`.
* The `take` parameter is restricted to `1..100` to prevent excessively large queries.
* Custom error classes (`UserInputError`, `NotFoundError`, and `ConflictError`) provide predictable GraphQL errors with meaningful error codes instead of exposing raw database exceptions.

This keeps client-facing errors consistent and prevents malformed input from reaching the database unnecessarily.

### 3. Schema-First GraphQL Design

The GraphQL API follows a schema-first approach using the SDL definition in:

```text
src/graphql/schema.graphql
```

* **Why:** The GraphQL schema acts as a clear API contract between clients and the backend while keeping the API definition independent of the ORM implementation.
* **Tradeoff:** Hand-written SDL can potentially drift from TypeScript resolver types. Strict TypeScript interfaces and tests are used to keep the resolver implementation aligned with the schema.

### 4. Application-Level Validation

Validation is intentionally handled at the resolver/application layer rather than relying entirely on database constraints.

This allows the API to return specific GraphQL errors for invalid input, such as malformed slugs or empty document fields, before performing unnecessary database operations.

---

## Testing

The project includes both unit and integration tests.

### Unit Tests

Resolver unit tests use mocked Prisma context objects to verify important application-level behaviors, including:

* Creating collections with valid input
* Rejecting duplicate collection slugs
* Rejecting document creation when the target collection does not exist
* Moving documents between collections
* Rejecting moves to non-existent collections

Validation utilities are also covered by unit tests.

### Integration Tests

Integration tests exercise the GraphQL API against a PostgreSQL database running in Docker, covering database-backed behavior such as collections, documents, search, filtering, and pagination.

Run the complete local verification suite with:

```bash
bun run sanity
```

The same sanity checks are also executed automatically through GitHub Actions for pull requests.

---

## Future Extensions

The current implementation intentionally focuses on the requirements in the assignment. Possible future extensions include:

1. **Authentication & Authorization:** Add JWT-based authentication and role-based permissions if the application requires multiple user access levels.
2. **Full-Text Search:** Use PostgreSQL Full-Text Search or a dedicated search engine for ranking, fuzzy matching, and highlighting.
3. **Soft Deletes:** Introduce a `deletedAt` field when auditability or document recovery becomes a requirement.
4. **File Attachments:** Store document attachments in object storage such as Amazon S3 while keeping file metadata in PostgreSQL.
5. **Observability:** Add structured logging, metrics, and tracing for production monitoring and debugging.

---

## Project Scope

This implementation intentionally does **not** include authentication, RBAC, caching, GraphQL Federation, or deployment infrastructure, as these were explicitly out of scope for the assignment.

The focus is on a clean, maintainable GraphQL API with strong validation, database modeling, testing, pagination, and clear separation between the GraphQL schema, resolver logic, and persistence layer.
