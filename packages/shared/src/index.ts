/** Stable contracts shared by Wivah applications. Never export Prisma models. */
export type ApiEnvelope<T> = {
  data: T;
  meta: Record<string, unknown>;
};

export type ApiError = {
  error: {
    code: string;
    message: string;
    details: unknown[];
  };
};
