import { yoga } from './server';

const server = Bun.serve({
  port: 4000,
  fetch: (request) => yoga.handle(request),
});

console.log(`🚀 Server is running on http://localhost:${server.port}/graphql`);
