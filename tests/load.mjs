/* Shared loader: evaluates the browser-tagged source IIFEs inside this Node
 * process so their `globalThis`-scoped `DA` namespace is available. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url)) + '/..';
const order = [
  'src/core/namespace.js',
  'src/core/prng.js',
  'src/core/math.js',
  'src/core/gameloop.js',
  'src/world/terrain.js',
  'src/world/roads.js',
  'src/vehicles/vehicle.js'
];
for (const rel of order) {
  const code = readFileSync(join(root, rel), 'utf8');
  // eslint-disable-next-line no-eval
  (0, eval)(code);
}
export const DA = globalThis.DA;
