import type { Category } from "./site-content";
import type { FurnitureItem } from "./design-context";

/** Splits comma-separated text into rows. Quoted values may hold commas and new lines, and Excel's semicolons work too. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const first = clean.split(/\r?\n/, 1)[0].replace(/"[^"]*"/g, "");
  const count = (sign: string) => first.split(sign).length;
  const comma = [",", ";", "\t"].reduce((best, sign) => (count(sign) > count(best) ? sign : best));
  const rows: string[][] = [];
  let row: string[] = [], value = "", quoted = false;
  const endValue = () => { row.push(value.trim()); value = ""; };
  const endRow = () => { endValue(); if (row.some(Boolean)) rows.push(row); row = []; };
  for (let i = 0; i < clean.length; i++) {
    const sign = clean[i];
    if (quoted) {
      if (sign !== '"') value += sign;
      else if (clean[i + 1] === '"') { value += '"'; i++; } else quoted = false;
    } else if (sign === '"' && !value.trim()) { quoted = true; value = ""; } else if (sign === comma) endValue();
    else if (sign === "\n") endRow();
    else if (sign !== "\r") value += sign;
  }
  endRow();
  return rows;
}

const COLUMNS: Record<string, RegExp> = {
  name: /^(name|title|item)$/i, category: /^(category|type)$/i, width: /^width/i, depth: /^(depth|length)/i, height: /^height/i,
  estimate: /^(estimate|estimated price|price|cost)/i, description: /^(description|text)$/i, color: /^colou?r$/i,
};
export const SAMPLE_CSV = `Name,Category,Width (m),Depth (m),Height (m),Estimate,Description,Colour\r\nOak bench,Benches,1.4,0.4,0.45,180,"Solid oak, for two people",#B08D6A\r\n`;
export const MAX_ROWS = 400;

export interface CsvRow { /** Its line in the file */ line: number; name: string; problem?: string; item?: Omit<FurnitureItem, "id"> }

/** Reads furniture from a spreadsheet. Everything becomes a draft, because photos and models still have to be added. */
export function readFurniture(text: string, categories: Category[]): { rows: CsvRow[] } | { error: string } {
  const [head, ...lines] = parseCsv(text);
  if (!head || !lines.length) return { error: "The file is empty. The first row names the columns, and every row below it is a piece." };
  const column = Object.fromEntries(Object.entries(COLUMNS).map(([key, pattern]) => [key, head.findIndex(title => pattern.test(title))]));
  const missing = ["name", "category", "width", "depth", "height"].filter(key => column[key] < 0);
  if (missing.length) return { error: `The first row has no column for ${missing.join(", ")}.` };
  if (lines.length > MAX_ROWS) return { error: `The file has ${lines.length} pieces. Import at most ${MAX_ROWS} at a time.` };
  // "1,2" is how many countries write 1.2
  const number = (value: string) => Number(value.replace(/\s/g, "").replace(/^(\d+),(\d+)$/, "$1.$2"));
  return {
    rows: lines.map((cells, i) => {
      const read = (key: string) => (column[key] < 0 ? "" : cells[column[key]] ?? "");
      const name = read("name").slice(0, 80), line = i + 2;
      const wanted = read("category").toLowerCase(), category = categories.find(({ id, label }) => id.toLowerCase() === wanted || label.toLowerCase() === wanted);
      const [width, depth, height] = ["width", "depth", "height"].map(key => number(read(key)));
      const color = read("color"), estimate = read("estimate") ? number(read("estimate")) : 0;
      const problem = !name ? "It has no name"
        : !category ? `There is no category “${read("category")}”`
        : ![width, depth, height].every(side => side >= 0.01 && side <= 10) ? "Width, depth and height must be between 0.01 and 10 metres"
        : !(estimate >= 0) ? "The estimate isn't a number"
        : color && !/^#[0-9a-f]{6}$/i.test(color) ? "The colour must look like #A1B2C3" : undefined;
      if (problem || !category) return { line, name, problem };
      return { line, name, item: { name, type: category.id, width, depth, height, estimate, description: read("description").slice(0, 200), color: color || "#808080", hidden: true, imageUrl: "", modelUrl: "" } };
    }),
  };
}
