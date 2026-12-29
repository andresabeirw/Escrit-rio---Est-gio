import {
  BriefingLog,
  DailyTask,
  LocalCalendarEvent,
  ProcessMovement,
  SheetDeadline,
  StoredSpreadsheetData,
  UserProfile,
} from '../types';

const KEYS = {
  profile: 'pauta_v2_profile',
  movements: 'pauta_v2_movements',
  tasks: 'pauta_v2_tasks',
  events: 'pauta_v2_events',
  logs: 'pauta_v2_logs',
  spreadsheet: 'pauta_v2_spreadsheet',
  manualDeadlines: 'pauta_v2_manual_deadlines',
} as const;

export const DEFAULT_PROFILE: UserProfile = {
  displayName: 'Andresa',
  email: '',
  whatsappNumber: '',
  morningTime: '07:30',
  emailDigestEnabled: true,
  pushEnabled: false,
  spreadsheetId: '',
  spreadsheetName: '',
  sheetTabName: '',
  lastImportedAt: '',
  colDate: '',
  colProcess: '',
  colTitle: '',
  colClient: '',
  colType: '',
  colStatus: '',
};

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error('Erro ao salvar no navegador:', err);
  }
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function loadProfile(): UserProfile {
  return { ...DEFAULT_PROFILE, ...readJson<Partial<UserProfile>>(KEYS.profile, {}) };
}

export function saveProfile(profile: UserProfile): void {
  writeJson(KEYS.profile, profile);
}

export function loadMovements(): ProcessMovement[] {
  return readJson<ProcessMovement[]>(KEYS.movements, []);
}

export function saveMovements(items: ProcessMovement[]): void {
  writeJson(KEYS.movements, items);
}

export function loadTasks(): DailyTask[] {
  return readJson<DailyTask[]>(KEYS.tasks, []);
}

export function saveTasks(items: DailyTask[]): void {
  writeJson(KEYS.tasks, items);
}

export function loadEvents(): LocalCalendarEvent[] {
  return readJson<LocalCalendarEvent[]>(KEYS.events, []);
}

export function saveEvents(items: LocalCalendarEvent[]): void {
  writeJson(KEYS.events, items);
}

export function loadLogs(): BriefingLog[] {
  return readJson<BriefingLog[]>(KEYS.logs, []);
}

export function saveLogs(items: BriefingLog[]): void {
  writeJson(KEYS.logs, items);
}

export function loadSpreadsheetData(): StoredSpreadsheetData | null {
  return readJson<StoredSpreadsheetData | null>(KEYS.spreadsheet, null);
}

export function saveSpreadsheetData(data: StoredSpreadsheetData | null): void {
  if (!data) {
    window.localStorage.removeItem(KEYS.spreadsheet);
    return;
  }
  writeJson(KEYS.spreadsheet, data);
}

export function loadManualDeadlines(): SheetDeadline[] {
  return readJson<SheetDeadline[]>(KEYS.manualDeadlines, []);
}

export function saveManualDeadlines(items: SheetDeadline[]): void {
  writeJson(KEYS.manualDeadlines, items);
}

export interface FullBackupPayload {
  version: 2;
  exportedAt: string;
  profile: UserProfile;
  movements: ProcessMovement[];
  tasks: DailyTask[];
  events: LocalCalendarEvent[];
  logs: BriefingLog[];
  spreadsheet: StoredSpreadsheetData | null;
  manualDeadlines: SheetDeadline[];
}

export function exportFullBackupJson(): string {
  const payload: FullBackupPayload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    profile: loadProfile(),
    movements: loadMovements(),
    tasks: loadTasks(),
    events: loadEvents(),
    logs: loadLogs(),
    spreadsheet: loadSpreadsheetData(),
    manualDeadlines: loadManualDeadlines(),
  };
  return JSON.stringify(payload, null, 2);
}

export function importFullBackupJson(raw: string): FullBackupPayload {
  const parsed = JSON.parse(raw) as Partial<FullBackupPayload>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Arquivo de backup inválido.');
  }
  const profile = { ...DEFAULT_PROFILE, ...(parsed.profile || {}) };
  const movements = Array.isArray(parsed.movements) ? parsed.movements : [];
  const tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
  const events = Array.isArray(parsed.events) ? parsed.events : [];
  const logs = Array.isArray(parsed.logs) ? parsed.logs : [];
  const spreadsheet = parsed.spreadsheet || null;
  const manualDeadlines = Array.isArray(parsed.manualDeadlines)
    ? parsed.manualDeadlines
    : [];

  saveProfile(profile);
  saveMovements(movements);
  saveTasks(tasks);
  saveEvents(events);
  saveLogs(logs);
  saveSpreadsheetData(spreadsheet);
  saveManualDeadlines(manualDeadlines);

  return {
    version: 2,
    exportedAt: parsed.exportedAt || new Date().toISOString(),
    profile,
    movements,
    tasks,
    events,
    logs,
    spreadsheet,
    manualDeadlines,
  };
}
