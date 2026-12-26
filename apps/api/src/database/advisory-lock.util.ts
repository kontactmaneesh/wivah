import { Prisma } from '@prisma/client';

/**
 * Acquire a transaction-scoped PostgreSQL advisory lock while returning a
 * Prisma-supported result type. The lock function itself returns PostgreSQL
 * `void`, which the pg Prisma adapter cannot deserialize as a query result.
 */
export async function acquireAdvisoryTransactionLock(
  tx: Prisma.TransactionClient,
  key: string,
): Promise<void> {
  await tx.$queryRaw<Array<{ acquired: number }>>(Prisma.sql`
    WITH lock_acquired AS MATERIALIZED (
      SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))
    )
    SELECT 1::integer AS acquired FROM lock_acquired
  `);
}
