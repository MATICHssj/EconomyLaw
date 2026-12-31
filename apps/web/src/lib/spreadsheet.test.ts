import { readFileSync } from 'node:fs';
import readXlsxFile from 'read-excel-file/node';
import { expect, it } from 'vitest';
import { findPots } from '@fina/core';
import { repairWorkbook } from './spreadsheet';

it('lee hojas con celdas vacías marcadas como texto', async () => {
  const raw = readFileSync('e2e/fixtures/pagos-inventados.xlsx');
  await expect(readXlsxFile(raw)).rejects.toThrow();
  const fixed = await repairWorkbook(
    raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer,
  );
  const rows = (await readXlsxFile(Buffer.from(fixed))) as unknown[][];
  expect(findPots([{ name: 'Pagos', rows }]).map((p) => [p.name, p.paidCents])).toEqual([
    ['Viaje inventado', 400000],
    ['Sala inventada', 50000],
  ]);
});
