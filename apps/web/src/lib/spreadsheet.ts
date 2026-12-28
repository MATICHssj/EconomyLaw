import type { Cell, SheetRows } from '@fina/bank-profiles';

/** Lee todas las hojas de un Excel (en tu teléfono: el archivo no se manda a ningún lado). */
export async function readSheets(file: File): Promise<SheetRows[]> {
  const { default: readXlsxFile, readSheetNames } = await import('read-excel-file');
  const names = await readSheetNames(file);
  const out: SheetRows[] = [];
  // Una por una para no llenar la memoria del teléfono.
  for (const name of names.slice(0, 40)) {
    try {
      out.push({ name, rows: (await readXlsxFile(file, { sheet: name })) as unknown as Cell[][] });
    } catch {
      // Una hoja con solo gráficas o dañada no impide leer las demás.
    }
  }
  return out;
}

export const asText = (rows: Cell[][]): string[][] =>
  rows.map((r) =>
    r.map((c) =>
      c instanceof Date
        ? c.toISOString().slice(0, 10)
        : c === null || c === undefined
          ? ''
          : String(c),
    ),
  );
