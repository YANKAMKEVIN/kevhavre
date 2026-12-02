import { describe, expect, it } from 'vitest';
import { defaultFoundation } from '../src/ui/title';

describe('fondation en un toucher (premier lancement)', () => {
  it('le delta, la difficulté prévue et un nom de ville', () => {
    const f = defaultFoundation(() => 0.5);
    expect(f).toMatchObject({ mapId: 'delta', difficulty: 'normal', seed: 500000 });
    expect(f.cityName.length).toBeGreaterThan(2);
  });
  it('deux fondations tirent deux vallées différentes', () => {
    let k = 0;
    const r = (): number => [0.1, 0.2, 0.7, 0.4][k++ % 4]!;
    expect(defaultFoundation(r).seed).not.toBe(defaultFoundation(r).seed);
  });
});
