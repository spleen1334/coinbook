export function csvEscape(v) {
  let s = String(v == null ? '' : v);
  // Neutralize spreadsheet formula injection (Excel/Sheets execute cells starting with these chars).
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

export class CsvSyntaxError extends Error {
  constructor(row, reason) {
    super(`Malformed CSV at row ${row}: ${reason}`);
    this.row = row;
  }
}

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cur = '';
  let inQ = false;
  let quotedField = false;

  for (let i = text.startsWith('\uFEFF') ? 1 : 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"' && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQ = false;
      } else cur += ch;
    } else if (ch === '"') {
      if (cur || quotedField) throw new CsvSyntaxError(rows.length + 1, 'unexpected quote in a field');
      inQ = true;
      quotedField = true;
    } else if (ch === ',') {
      row.push(cur);
      cur = '';
      quotedField = false;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cur);
      if (row.length > 1 || quotedField || cur.trim()) rows.push(row);
      row = [];
      cur = '';
      quotedField = false;
      if (ch === '\r' && text[i + 1] === '\n') i++;
    } else {
      if (quotedField) throw new CsvSyntaxError(rows.length + 1, 'unexpected text after a closing quote');
      cur += ch;
    }
  }

  if (inQ) throw new CsvSyntaxError(rows.length + 1, 'unterminated quoted field');
  row.push(cur);
  if (row.length > 1 || quotedField || cur.trim()) rows.push(row);
  return rows;
}
