import { buildTrackingToken, parseTrackingToken } from './tracking-token';

describe('tracking-token', () => {
  it('ida y vuelta: el token devuelve el id del ticket', () => {
    for (const id of [1, 42, 99999, 2_000_000]) {
      expect(parseTrackingToken(buildTrackingToken(id))).toBe(id);
    }
  });

  it('rechaza un id cambiado a mano (no se pueden adivinar turnos ajenos)', () => {
    const [, signature] = buildTrackingToken(10).split('.');
    expect(parseTrackingToken(`${(11).toString(36)}.${signature}`)).toBeNull();
  });

  it('rechaza firma alterada, vacía o con formato inválido', () => {
    const token = buildTrackingToken(10);
    expect(parseTrackingToken(token.slice(0, -1) + (token.endsWith('a') ? 'b' : 'a'))).toBeNull();
    expect(parseTrackingToken('')).toBeNull();
    expect(parseTrackingToken('abc')).toBeNull();
    expect(parseTrackingToken('a.b.c')).toBeNull();
    expect(parseTrackingToken('ZZ.' + 'x'.repeat(22))).toBeNull();
    expect(parseTrackingToken('0.' + 'x'.repeat(22))).toBeNull();
    expect(parseTrackingToken('a'.repeat(100))).toBeNull();
  });

  it('el secreto cambia la firma', () => {
    const before = process.env.TRACKING_SECRET;
    process.env.TRACKING_SECRET = 'otro-secreto';
    const other = buildTrackingToken(7);
    delete process.env.TRACKING_SECRET;
    expect(other).not.toBe(buildTrackingToken(7));
    expect(parseTrackingToken(other)).toBeNull();
    if (before !== undefined) process.env.TRACKING_SECRET = before;
  });
});
