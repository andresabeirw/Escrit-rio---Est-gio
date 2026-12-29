import * as XLSX from 'xlsx';
import { ColumnMapping, SheetDeadline, StoredSpreadsheetData } from '../types';
import {
  classifyUrgency,
  diffDaysFromToday,
  parseFlexibleDateToIso,
} from './dates';

function normalizeHeader(h: string): string {
  return h
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function autoDetectColumnMapping(headers: string[]): ColumnMapping {
  const find = (keywords: string[]): string => {
    for (const kw of keywords) {
      const match = headers.find((h) => normalizeHeader(h).includes(kw));
      if (match) return match;
    }
    return '';
  };

  return {
    colDate: find(['prazo', 'vencimento', 'data fatal', 'data limite', 'data']),
    colProcess: find(['processo', 'cnj', 'autos', 'numero', 'nº']),
    colTitle: find([
      'manifestacao',
      'providencia',
      'tarefa',
      'ato',
      'descricao',
      'objeto',
      'titulo',
      'assunto',
    ]),
    colClient: find(['cliente', 'parte', 'autor', 'reu', 'interessado', 'nome']),
    colType: find(['tipo', 'categoria', 'classe', 'natureza', 'vara', 'tribunal']),
    colStatus: find(['status', 'situacao', 'etapa', 'cumprido']),
  };
}

export async function parseSpreadsheetFile(
  file: File,
  preferredTab?: string
): Promise<{
  workbook: XLSX.WorkBook;
  data: StoredSpreadsheetData;
  mapping: ColumnMapping;
}> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  const tabs = workbook.SheetNames.filter(Boolean);
  if (tabs.length === 0) {
    throw new Error('O arquivo não possui abas válidas.');
  }
  const tabName =
    preferredTab && tabs.includes(preferredTab) ? preferredTab : tabs[0];
  const extracted = extractTabData(workbook, file.name, tabName);
  const mapping = autoDetectColumnMapping(extracted.headers);
  return { workbook, data: extracted, mapping };
}

export function extractTabData(
  workbook: XLSX.WorkBook,
  fileName: string,
  tabName: string
): StoredSpreadsheetData {
  const sheet = workbook.Sheets[tabName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
  });
  if (!matrix || matrix.length === 0) {
    return {
      fileName,
      tabName,
      tabs: workbook.SheetNames,
      headers: [],
      rows: [],
    };
  }
  const headers = (matrix[0] || []).map((cell, i) => {
    const text = String(cell ?? '').trim();
    return text || `Coluna ${i + 1}`;
  });
  const rows = matrix
    .slice(1)
    .map((r) => headers.map((_, i) => String((r || [])[i] ?? '').trim()))
    .filter((r) => r.some((cell) => cell !== ''))
    .slice(0, 600);

  return {
    fileName,
    tabName,
    tabs: workbook.SheetNames,
    headers,
    rows,
  };
}

export function parseDeadlinesFromTable(
  headers: string[],
  rows: string[][],
  mapping: ColumnMapping
): SheetDeadline[] {
  const idx = (name: string) => (name ? headers.indexOf(name) : -1);
  const iDate = idx(mapping.colDate);
  const iProcess = idx(mapping.colProcess);
  const iTitle = idx(mapping.colTitle);
  const iClient = idx(mapping.colClient);
  const iType = idx(mapping.colType);
  const iStatus = idx(mapping.colStatus);

  const deadlines: SheetDeadline[] = rows.map((row, rowIndex) => {
    const dueDateRaw = iDate >= 0 ? String(row[iDate] ?? '').trim() : '';
    const dueDateIso = parseFlexibleDateToIso(dueDateRaw);
    const daysDiff = dueDateIso ? diffDaysFromToday(dueDateIso) : null;
    const status = iStatus >= 0 ? String(row[iStatus] ?? '').trim() : '';
    const urgency = classifyUrgency(daysDiff, status);
    const processNumber = iProcess >= 0 ? String(row[iProcess] ?? '').trim() : '';
    const rawTitle = iTitle >= 0 ? String(row[iTitle] ?? '').trim() : '';
    const fallbackTitle =
      rawTitle ||
      row.find((c, cIdx) => cIdx !== iDate && String(c || '').trim().length > 2) ||
      `Linha ${rowIndex + 2}`;

    return {
      id: `sheet-${rowIndex + 2}`,
      rowIndex: rowIndex + 2,
      dueDateIso,
      dueDateRaw,
      daysDiff,
      urgency,
      processNumber,
      title: String(fallbackTitle).trim(),
      client: iClient >= 0 ? String(row[iClient] ?? '').trim() : '',
      type: iType >= 0 ? String(row[iType] ?? '').trim() : '',
      status,
      isManual: false,
    };
  });

  return deadlines.sort((a, b) => {
    if (a.dueDateIso && b.dueDateIso) {
      return a.dueDateIso.localeCompare(b.dueDateIso);
    }
    if (a.dueDateIso) return -1;
    if (b.dueDateIso) return 1;
    return a.rowIndex - b.rowIndex;
  });
}

export function refreshDeadlineUrgencies(items: SheetDeadline[]): SheetDeadline[] {
  return items
    .map((d) => {
      const daysDiff = d.dueDateIso ? diffDaysFromToday(d.dueDateIso) : null;
      return {
        ...d,
        daysDiff,
        urgency: classifyUrgency(daysDiff, d.status),
      };
    })
    .sort((a, b) => {
      if (a.dueDateIso && b.dueDateIso) {
        return a.dueDateIso.localeCompare(b.dueDateIso);
      }
      if (a.dueDateIso) return -1;
      if (b.dueDateIso) return 1;
      return a.rowIndex - b.rowIndex;
    });
}
