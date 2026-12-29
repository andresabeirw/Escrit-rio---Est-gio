import { DeadlineUrgency } from '../types';

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(baseIso: string, days: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

export function parseFlexibleDateToIso(raw: string): string {
  const cleaned = (raw || '').trim();
  if (!cleaned) return '';

  // ISO format YYYY-MM-DD (optionally with time)
  const isoMatch = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (isValidCalendarDate(y, m, d)) {
      return formatIso(y, m, d);
    }
  }

  // Brazilian format DD/MM/YYYY or DD-MM-YY
  const brMatch = cleaned.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (brMatch) {
    const d = Number(brMatch[1]);
    const m = Number(brMatch[2]);
    let y = Number(brMatch[3]);
    if (y < 100) y += 2000;
    if (isValidCalendarDate(y, m, d)) {
      return formatIso(y, m, d);
    }
  }

  // Google Sheets serial date fallback (numeric days since 1899-12-30)
  if (/^\d{5}(\.\d+)?$/.test(cleaned)) {
    const serial = Math.floor(Number(cleaned));
    if (serial > 30000 && serial < 70000) {
      const utc = Date.UTC(1899, 11, 30) + serial * 86400000;
      const dt = new Date(utc);
      return formatIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
    }
  }

  return '';
}

function isValidCalendarDate(y: number, m: number, d: number): boolean {
  if (y < 1990 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function formatIso(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function diffDaysFromToday(isoDate: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const today = getTodayIso();
  const [ty, tm, td] = today.split('-').map(Number);
  const [y, m, d] = isoDate.split('-').map(Number);
  const utcToday = Date.UTC(ty, tm - 1, td);
  const utcTarget = Date.UTC(y, m - 1, d);
  return Math.round((utcTarget - utcToday) / 86400000);
}

export function classifyUrgency(daysDiff: number | null, statusText?: string): DeadlineUrgency {
  if (daysDiff === null) return 'sem_data';
  const normalizedStatus = (statusText || '').toLowerCase();
  if (
    normalizedStatus.includes('conclu') ||
    normalizedStatus.includes('cumprid') ||
    normalizedStatus.includes('protocol') ||
    normalizedStatus.includes('encerrad') ||
    normalizedStatus === 'ok'
  ) {
    return 'futuro';
  }
  if (daysDiff < 0) return 'vencido';
  if (daysDiff === 0) return 'hoje';
  if (daysDiff === 1) return 'amanha';
  if (daysDiff <= 7) return 'semana';
  return 'futuro';
}

export function formatDateBR(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || 'Sem data';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

export function formatLongDatePT(isoDate?: string): string {
  const target = isoDate || getTodayIso();
  const [y, m, d] = target.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dt);
}

export function formatRelativeDayLabel(daysDiff: number | null): string {
  if (daysDiff === null) return 'Sem data';
  if (daysDiff === 0) return 'Hoje';
  if (daysDiff === 1) return 'Amanhã';
  if (daysDiff === -1) return 'Ontem';
  if (daysDiff < -1) return `Atrasado ${Math.abs(daysDiff)}d`;
  return `Em ${daysDiff}d`;
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (match) return match[1];
  return trimmed.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function formatCalendarEventTime(startIso: string, isAllDay: boolean): string {
  if (!startIso) return '';
  if (isAllDay) {
    const datePart = startIso.slice(0, 10);
    return `${formatDateBR(datePart)} · Dia inteiro`;
  }
  const dt = new Date(startIso);
  if (Number.isNaN(dt.getTime())) return startIso;
  const dateStr = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  }).format(dt);
  const timeStr = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(dt);
  return `${dateStr} às ${timeStr}`;
}
