import {
  CalendarEventItem,
  ColumnMapping,
  DriveSpreadsheet,
  GmailSnippetItem,
  SheetDeadline,
  SpreadsheetMeta,
} from '../types';
import {
  addDaysIso,
  classifyUrgency,
  diffDaysFromToday,
  getTodayIso,
  parseFlexibleDateToIso,
} from './dates';
import { autoDetectColumnMapping } from './spreadsheetImport';

export { autoDetectColumnMapping };

export class WorkspaceAuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function wsFetch(
  url: string,
  token: string,
  init?: RequestInit
): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new WorkspaceAuthError(
      'Sua sessão do Google expirou. Conecte novamente para acessar seus dados.',
      401
    );
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new WorkspaceAuthError(
      errText
        ? `Erro na API do Google (${res.status}): ${errText.slice(0, 220)}`
        : `Erro na API do Google (${res.status}).`,
      res.status
    );
  }
  return res;
}

export async function listDriveSpreadsheets(
  token: string
): Promise<DriveSpreadsheet[]> {
  const params = new URLSearchParams({
    q: "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false",
    fields: 'files(id,name,modifiedTime)',
    orderBy: 'modifiedTime desc',
    pageSize: '30',
  });
  const res = await wsFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    token
  );
  const data = await res.json();
  return Array.isArray(data.files) ? data.files : [];
}

export async function getSpreadsheetMeta(
  token: string,
  spreadsheetId: string
): Promise<SpreadsheetMeta> {
  const params = new URLSearchParams({
    fields: 'spreadsheetId,properties.title,sheets.properties.title',
  });
  const res = await wsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?${params.toString()}`,
    token
  );
  const data = await res.json();
  const sheets: string[] = Array.isArray(data.sheets)
    ? data.sheets
        .map((s: { properties?: { title?: string } }) => s.properties?.title || '')
        .filter(Boolean)
    : [];
  return {
    spreadsheetId: data.spreadsheetId || spreadsheetId,
    title: data.properties?.title || 'Planilha sem título',
    sheets,
  };
}

export async function getSheetRawRows(
  token: string,
  spreadsheetId: string,
  tabName: string
): Promise<{ headers: string[]; rows: string[][] }> {
  const safeTab = tabName.replace(/'/g, "''");
  const range = encodeURIComponent(`'${safeTab}'!A1:Z500`);
  const res = await wsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${range}?valueRenderOption=FORMATTED_VALUE`,
    token
  );
  const data = await res.json();
  const values: string[][] = Array.isArray(data.values) ? data.values : [];
  if (values.length === 0) return { headers: [], rows: [] };
  const headers = values[0].map((h, i) =>
    String(h || '').trim() || `Coluna ${i + 1}`
  );
  const rows = values
    .slice(1)
    .filter((r) => r.some((cell) => String(cell || '').trim() !== ''));
  return { headers, rows };
}

export function parseGoogleSheetDeadlines(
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

  return rows
    .map((row, rowIndex): SheetDeadline => {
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
        id: `gsheet-${rowIndex + 2}`,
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
        source: 'google_sheets',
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

export async function listCalendarEvents(
  token: string,
  daysAhead = 14
): Promise<CalendarEventItem[]> {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start.getTime() + daysAhead * 86400000);

  const params = new URLSearchParams({
    singleEvents: 'true',
    orderBy: 'startTime',
    timeMin: start.toISOString(),
    timeMax: end.toISOString(),
    maxResults: '40',
  });

  const res = await wsFetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    token
  );
  const data = await res.json();
  const items = Array.isArray(data.items) ? data.items : [];

  return items.map(
    (ev: {
      id: string;
      summary?: string;
      description?: string;
      location?: string;
      htmlLink?: string;
      start?: { date?: string; dateTime?: string };
      end?: { date?: string; dateTime?: string };
    }) => ({
      id: ev.id,
      summary: ev.summary || '(Sem título)',
      description: ev.description || '',
      location: ev.location || '',
      startIso: ev.start?.dateTime || ev.start?.date || '',
      endIso: ev.end?.dateTime || ev.end?.date || '',
      isAllDay: Boolean(ev.start?.date && !ev.start?.dateTime),
      htmlLink: ev.htmlLink,
    })
  );
}

function addOneHour(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const nextH = Math.min(23, h + 1);
  return `${String(nextH).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export async function createCalendarEvent(
  token: string,
  payload: {
    summary: string;
    description?: string;
    location?: string;
    dateIso: string;
    startTime?: string;
  }
): Promise<CalendarEventItem> {
  const timeZone =
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo';
  const body = payload.startTime
    ? {
        summary: payload.summary,
        description: payload.description || '',
        location: payload.location || '',
        start: {
          dateTime: `${payload.dateIso}T${payload.startTime}:00`,
          timeZone,
        },
        end: {
          dateTime: `${payload.dateIso}T${addOneHour(payload.startTime)}:00`,
          timeZone,
        },
      }
    : {
        summary: payload.summary,
        description: payload.description || '',
        location: payload.location || '',
        start: { date: payload.dateIso },
        end: { date: addDaysIso(payload.dateIso, 1) },
      };

  const res = await wsFetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }
  );
  const ev = await res.json();
  return {
    id: ev.id,
    summary: ev.summary || payload.summary,
    description: ev.description || '',
    location: ev.location || '',
    startIso: ev.start?.dateTime || ev.start?.date || payload.dateIso,
    endIso: ev.end?.dateTime || ev.end?.date || '',
    isAllDay: !payload.startTime,
    htmlLink: ev.htmlLink,
  };
}

export async function deleteCalendarEvent(
  token: string,
  eventId: string
): Promise<void> {
  await wsFetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
      eventId
    )}`,
    token,
    { method: 'DELETE' }
  );
}

const LEGAL_KEYWORDS = [
  'prazo',
  'intimacao',
  'intimação',
  'processo',
  'manifestacao',
  'manifestação',
  'audiencia',
  'audiência',
  'publicacao',
  'publicação',
  'tribunal',
  'despacho',
  'sentenca',
  'sentença',
  'pje',
  'esaj',
  'tjsp',
  'trf',
];

export async function listRecentEmails(
  token: string,
  maxResults = 15
): Promise<GmailSnippetItem[]> {
  const params = new URLSearchParams({
    maxResults: String(maxResults),
    q: 'in:inbox newer_than:14d',
  });
  const listRes = await wsFetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`,
    token
  );
  const listData = await listRes.json();
  const messages: { id: string; threadId: string }[] = Array.isArray(
    listData.messages
  )
    ? listData.messages
    : [];

  const details = await Promise.all(
    messages.slice(0, maxResults).map(async (m) => {
      try {
        const msgRes = await wsFetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
            m.id
          )}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
          token
        );
        const msg = await msgRes.json();
        const headers: { name: string; value: string }[] =
          msg.payload?.headers || [];
        const getHeader = (name: string) =>
          headers.find((h) => h.name.toLowerCase() === name.toLowerCase())
            ?.value || '';

        const subject = getHeader('Subject') || '(Sem assunto)';
        const from = getHeader('From') || 'Remetente desconhecido';
        const date = getHeader('Date') || '';
        const snippet = msg.snippet || '';
        const haystack = `${subject} ${snippet} ${from}`.toLowerCase();
        const isLegalRelevant =
          LEGAL_KEYWORDS.some((kw) => haystack.includes(kw)) ||
          /\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}/.test(haystack);

        return {
          id: m.id,
          threadId: m.threadId,
          subject,
          from: cleanSender(from),
          date: formatEmailDate(date),
          snippet,
          isLegalRelevant,
        } satisfies GmailSnippetItem;
      } catch {
        return null;
      }
    })
  );

  return details.filter((d): d is GmailSnippetItem => d !== null);
}

function cleanSender(from: string): string {
  const match = from.match(/^"?([^"<]+)"?\s*</);
  if (match) return match[1].trim();
  return from.trim();
}

function formatEmailDate(raw: string): string {
  if (!raw) return '';
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return raw.slice(0, 16);
  const today = getTodayIso();
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  if (`${y}-${m}-${d}` === today) {
    return new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(dt);
  }
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  }).format(dt);
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeMimeHeaderUtf8(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

export async function sendGmailMessage(
  token: string,
  toEmail: string,
  subject: string,
  bodyText: string
): Promise<void> {
  const mime = [
    `To: ${toEmail}`,
    `Subject: ${encodeMimeHeaderUtf8(subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    btoa(
      Array.from(new TextEncoder().encode(bodyText), (b) =>
        String.fromCharCode(b)
      ).join('')
    ),
  ].join('\r\n');

  const raw = encodeBase64Url(mime);
  await wsFetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw }),
    }
  );
}
