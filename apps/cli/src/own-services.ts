import { mkdir } from 'node:fs/promises';

import { findPersonalFile, listServices, readConfig, writeServices } from '@udon/config';
import type { Service } from '@udon/config';

/** The services in the file of the developer. */
export async function readServices(home: string): Promise<readonly Service[]> {
  const { services } = await readConfig(home);
  return listServices(services);
}

/** Writes these services into the file of the developer, or takes them out with `undefined`. */
export async function changeServices(
  home: string,
  changes: Parameters<typeof writeServices>[1],
): Promise<void> {
  const file = Bun.file(findPersonalFile(home));
  const before = (await file.exists()) ? await file.text() : '';
  const after = writeServices(before, changes);
  await mkdir(home, { mode: 0o700, recursive: true });
  await file.write(after);
}
