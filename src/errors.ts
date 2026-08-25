import { GraphQLError } from 'graphql';

export class UserInputError extends GraphQLError {
  constructor(message: string) {
    super(message, {
      extensions: {
        code: 'BAD_USER_INPUT',
        http: { status: 400 },
      },
    });
    Object.setPrototypeOf(this, UserInputError.prototype);
  }
}

export class NotFoundError extends GraphQLError {
  constructor(message: string) {
    super(message, {
      extensions: {
        code: 'NOT_FOUND',
        http: { status: 404 },
      },
    });
    Object.setPrototypeOf(this, NotFoundError.prototype);
  }
}

export class ConflictError extends GraphQLError {
  constructor(message: string) {
    super(message, {
      extensions: {
        code: 'CONFLICT',
        http: { status: 409 },
      },
    });
    Object.setPrototypeOf(this, ConflictError.prototype);
  }
}
