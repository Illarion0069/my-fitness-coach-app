import { describe, expect, it } from 'vitest';
import { escapeCsvCell } from './csv';

describe('CSV spreadsheet safety', () => {
  it.each(['=HYPERLINK("https://evil.example")', '+CMD()', '-2+3', '@SUM(1)', '\t=1+1']) (
    'neutralizes formula input %s',
    (value) => expect(escapeCsvCell(value)).toBe(`"'${value.replace(/"/g, '""')}"`),
  );

  it('keeps ordinary names and quoting intact', () => {
    expect(escapeCsvCell('Илларион "Илюша"')).toBe('"Илларион ""Илюша"""');
  });
});
