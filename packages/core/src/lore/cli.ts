/** `pnpm lore:check [dir]`: validates the lore folder and prints a summary. */
import { resolve } from 'node:path';
import { importLore, LoreImportError } from './importer';
import { estimateTokens } from './tokens';

const dir = resolve(process.argv[2] ?? 'lore');
try {
  const bible = importLore(dir);
  const counts = new Map<string, number>();
  let words = 0;
  for (const e of bible.entries.values()) {
    counts.set(e.type, (counts.get(e.type) ?? 0) + 1);
    words += `${e.short} ${e.full} ${e.secret ?? ''}`.split(/\s+/).filter(Boolean).length;
  }
  console.log(
    `Lore OK: "${bible.manifest.title}" version ${bible.manifest.version}${bible.manifest.canon ? '' : ' (NOT CANON)'}`,
  );
  console.log(`${bible.entries.size} entries, about ${words} words`);
  for (const [type, n] of [...counts].sort()) console.log(`  ${type}: ${n}`);
  const world = [...bible.entries.values()].find((e) => e.type === 'world');
  if (world)
    console.log(
      `Core world summary: about ${estimateTokens(`${world.short}\n${world.full}`)} tokens`,
    );
} catch (err) {
  if (err instanceof LoreImportError) {
    console.error(err.message);
    process.exit(1);
  }
  throw err;
}
