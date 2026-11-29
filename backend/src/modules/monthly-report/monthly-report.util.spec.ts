import { formatDuration, monthRange, parseRecipients, previousMonth } from './monthly-report.util';

describe('monthly-report.util', () => {
  it('previousMonth usa la hora de Mendoza', () => {
    expect(previousMonth(new Date('2026-12-01T11:00:00Z'))).toBe('2026-11');
    expect(previousMonth(new Date('2027-01-01T11:00:00Z'))).toBe('2026-12');
    // 1/1 a las 01:00 UTC todavía es 31/12 en Mendoza → el mes anterior es noviembre
    expect(previousMonth(new Date('2027-01-01T01:00:00Z'))).toBe('2026-11');
  });

  it('monthRange cubre el mes local completo (UTC-3)', () => {
    const r = monthRange('2026-02');
    expect(r.from).toBe('2026-02-01T03:00:00.000Z');
    expect(r.to).toBe('2026-03-01T02:59:59.999Z');
    expect(r.label).toBe('febrero de 2026');
    expect(monthRange('2026-12').to).toBe('2027-01-01T02:59:59.999Z');
  });

  it('monthRange rechaza formatos inválidos', () => {
    expect(() => monthRange('2026-13')).toThrow();
    expect(() => monthRange('hoy')).toThrow();
  });

  it('formatDuration', () => {
    expect(formatDuration(null)).toBe('—');
    expect(formatDuration(45)).toBe('45 s');
    expect(formatDuration(125)).toBe('2 min 5 s');
    expect(formatDuration(600)).toBe('10 min');
    expect(formatDuration(3700)).toBe('1 h 1 min');
  });

  it('parseRecipients acepta coma/punto y coma y descarta inválidos', () => {
    expect(parseRecipients('a@x.com, b@y.com; nada ,c@z.org')).toEqual(['a@x.com', 'b@y.com', 'c@z.org']);
    expect(parseRecipients(undefined)).toEqual([]);
  });
});
