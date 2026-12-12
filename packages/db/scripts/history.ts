import { parseArgs } from 'node:util';
import { eq, or } from 'drizzle-orm';
import { createDatabase } from '../src/client.ts';
import { readLocalDatabaseUrl } from '../src/database-url.ts';
import { boxUsers, boxes } from '../src/schema/index.ts';
import { withBoxScope, withSystemScope } from '../src/scope.ts';
import { seedHistory } from '../src/seed/history.ts';

/**
 * Fills a local box with weeks of past classes, attendance, turnstile passes
 * and months of fees, for demos and screenshots of Reportes:
 * `pnpm --filter @guaranix/db db:history --box "Calistenia" --weeks 12 --months 5`
 */
const { values } = parseArgs({
  options: {
    box: { type: 'string', default: 'box-demo-asuncion' },
    weeks: { type: 'string', default: '12' },
    months: { type: 'string', default: '5' },
  },
});
const database = createDatabase(readLocalDatabaseUrl(process.env, 'The demo history'));

try {
  const box = await withSystemScope(database, async (transaction) => {
    const [row] = await transaction
      .select({ id: boxes.id, name: boxes.name })
      .from(boxes)
      .where(or(eq(boxes.slug, values.box), eq(boxes.name, values.box)));
    if (!row) throw new Error(`No box with slug or name "${values.box}"`);
    const [owner] = await transaction
      .select({ userId: boxUsers.userId })
      .from(boxUsers)
      .where(eq(boxUsers.boxId, row.id))
      .limit(1);
    return { ...row, userId: owner?.userId ?? null };
  });
  const result = await withBoxScope(
    database,
    { boxId: box.id, userId: box.userId },
    (transaction) =>
      seedHistory(transaction, {
        boxId: box.id,
        weeks: Number(values.weeks),
        months: Number(values.months),
      }),
  );
  console.log(`History for ${box.name}:`, result);
} finally {
  await database.$client.end();
}
