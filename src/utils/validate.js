import { roundAmount } from './money.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const HSL_COLOR_RE = /^hsla?\(\s*\d{1,3}\s*,\s*\d{1,3}%\s*,\s*\d{1,3}%\s*(,\s*(0|1|0?\.\d+)\s*)?\)$/;
export const MAX_NOTE_LENGTH = 300;
export const MAX_CATEGORY_NAME_LENGTH = 100;
const MAX_AMOUNT = 1e12;

export function isValidDateString(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function normalizeAmount(value, fallback = 0) {
  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value.trim())
        ? Number(value)
        : NaN;
  if (!Number.isFinite(num) || num <= 0 || num > MAX_AMOUNT) return fallback;
  return roundAmount(num) || fallback;
}

export class ImportError extends Error {
  constructor(key, row) {
    super(row === undefined ? key : `${key} (row ${row})`);
    this.key = key;
    this.row = row;
  }
}

export function validateImportedExpense(amount, date, row) {
  const value = typeof amount === 'string' && /^\d+(?:\.\d+)?$/.test(amount.trim()) ? Number(amount) : amount;
  const rounded = typeof value === 'number' ? normalizeAmount(value) : 0;
  if (!rounded) throw new ImportError('importInvalidAmount', row);
  if (!isValidDateString(date)) throw new ImportError('importInvalidDate', row);
  return { amount: rounded, date };
}

export function normalizeCategoryName(value) {
  return typeof value === 'string' ? value.trim().slice(0, MAX_CATEGORY_NAME_LENGTH) : '';
}

export function normalizeNote(value) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, MAX_NOTE_LENGTH);
}

export function isHexColor(value) {
  return typeof value === 'string' && HEX_COLOR_RE.test(value.trim());
}

export function normalizeColor(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) || HSL_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

export function normalizeIdString(value) {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}
