import { createHash } from 'node:crypto';
export { buildFixedPrefix, findUnknownIds, importLore, OmenSchema } from '../src';
export const hashForSnapshot = (parts: string[]) =>
  createHash('sha256').update(parts.join('\u0000')).digest('hex');
