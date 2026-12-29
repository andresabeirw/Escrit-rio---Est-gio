export type Priority = 'alta' | 'media' | 'baixa';

export type MovementStatus = 'pendente' | 'em_andamento' | 'concluida' | 'cancelada';

export type TaskCategory = 'juridico' | 'administrativo' | 'reuniao' | 'pessoal';

export type BriefingChannel = 'whatsapp' | 'email' | 'notificacao';

export type DeadlineUrgency =
  | 'vencido'
  | 'hoje'
  | 'amanha'
  | 'semana'
  | 'futuro'
  | 'sem_data';

export type NavSection = 'hoje' | 'prazos' | 'movimentacoes' | 'agenda' | 'resumo';

export interface UserProfile {
  displayName: string;
  email: string;
  whatsappNumber: string;
  morningTime: string;
  emailDigestEnabled: boolean;
  pushEnabled: boolean;
  spreadsheetId: string;
  spreadsheetName: string;
  sheetTabName: string;
  lastImportedAt: string;
  colDate: string;
  colProcess: string;
  colTitle: string;
  colClient: string;
  colType: string;
  colStatus: string;
}

export interface ProcessMovement {
  id: string;
  processNumber: string;
  partyName: string;
  movementTitle: string;
  court: string;
  requestedDate: string;
  priority: Priority;
  status: MovementStatus;
  notes: string;
  calendarEventId?: string;
}

export interface DailyTask {
  id: string;
  title: string;
  category: TaskCategory;
  scheduledDate: string;
  scheduledTime: string;
  priority: Priority;
  completed: boolean;
  notes: string;
}

export interface BriefingLog {
  id: string;
  briefingDate: string;
  channel: BriefingChannel;
  summaryText: string;
  deadlinesCount: number;
  movementsCount: number;
  createdAtLabel: string;
}

export interface ColumnMapping {
  colDate: string;
  colProcess: string;
  colTitle: string;
  colClient: string;
  colType: string;
  colStatus: string;
}

export interface SheetDeadline {
  id: string;
  rowIndex: number;
  dueDateIso: string;
  dueDateRaw: string;
  daysDiff: number | null;
  urgency: DeadlineUrgency;
  processNumber: string;
  title: string;
  client: string;
  type: string;
  status: string;
  isManual?: boolean;
  source?: 'google_sheets' | 'arquivo' | 'manual';
}

export interface StoredSpreadsheetData {
  fileName: string;
  tabName: string;
  tabs: string[];
  headers: string[];
  rows: string[][];
}

export interface DriveSpreadsheet {
  id: string;
  name: string;
  modifiedTime?: string;
}

export interface SpreadsheetMeta {
  spreadsheetId: string;
  title: string;
  sheets: string[];
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  startIso: string;
  endIso?: string;
  isAllDay: boolean;
  htmlLink?: string;
}

export interface GmailSnippetItem {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
  isLegalRelevant: boolean;
}

export interface LocalCalendarEvent {
  id: string;
  summary: string;
  description: string;
  location: string;
  dateIso: string;
  startTime: string;
}

export interface GeneratedBriefing {
  whatsappText: string;
  emailSubject: string;
  emailBody: string;
  pushTitle: string;
  pushBody: string;
  focusTips: string[];
}

export interface ConfirmDialogState {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}
