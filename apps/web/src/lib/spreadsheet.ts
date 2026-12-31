import type { Cell, SheetRows } from '@fina/bank-profiles';

const EMPTY_INLINE = /<c\b[^>]*\bt="inlineStr"[^>]*(?:\/>|>\s*<\/c>)/g;

/**
 * Algunos programas guardan celdas vacías marcadas como texto y el lector no las entiende:
 * por una sola se perdía la hoja completa. Se quitan (no tienen nada adentro).
 */
export async function repairWorkbook(data: ArrayBuffer): Promise<ArrayBuffer> {
  const { strFromU8, strToU8, unzipSync, zipSync } = await import('fflate');
  const files = unzipSync(new Uint8Array(data));
  for (const [name, bytes] of Object.entries(files))
    if (/^xl\/worksheets\/[^/]+\.xml$/.test(name))
      files[name] = strToU8(strFromU8(bytes).replace(EMPTY_INLINE, ''));
  return zipSync(files, { level: 0 }).slice().buffer as ArrayBuffer;
}

/** Lee todas las hojas de un Excel (en tu teléfono: el archivo no se manda a ningún lado). */
export async function readSheets(file: File): Promise<SheetRows[]> {
  const { default: readXlsxFile, readSheetNames } = await import('read-excel-file');
  const names = await readSheetNames(file);
  const out: SheetRows[] = [];
  let repaired: ArrayBuffer | null = null;
  const read = async (from: File | ArrayBuffer, name: string) => {
    out.push({ name, rows: (await readXlsxFile(from, { sheet: name })) as unknown as Cell[][] });
  };
  // Una por una para no llenar la memoria del teléfono.
  for (const name of names.slice(0, 40)) {
    try {
      await read(repaired ?? file, name);
    } catch {
      if (repaired) continue;
      try {
        repaired = await repairWorkbook(await file.arrayBuffer());
        await read(repaired, name);
      } catch {
        // Una hoja con solo gráficas o dañada no impide leer las demás.
      }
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
