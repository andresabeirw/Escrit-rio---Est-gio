import {
  CalendarEventItem,
  DailyTask,
  GeneratedBriefing,
  GmailSnippetItem,
  ProcessMovement,
  SheetDeadline,
} from '../types';
import { formatCalendarEventTime, formatLongDatePT } from './dates';

export async function generateMorningBriefing(params: {
  userName: string;
  dateIso: string;
  deadlines: SheetDeadline[];
  movements: ProcessMovement[];
  tasks: DailyTask[];
  events: CalendarEventItem[];
  emails: GmailSnippetItem[];
}): Promise<GeneratedBriefing> {
  const relevantDeadlines = params.deadlines
    .filter((d) =>
      ['vencido', 'hoje', 'amanha', 'semana'].includes(d.urgency)
    )
    .slice(0, 20)
    .map((d) => ({
      title: d.title,
      processNumber: d.processNumber,
      client: d.client,
      dueDate: d.dueDateIso || d.dueDateRaw,
      type: d.type,
      status: d.status,
      urgency: d.urgency,
    }));

  const relevantMovements = params.movements
    .filter((m) => m.status === 'pendente' || m.status === 'em_andamento')
    .slice(0, 20)
    .map((m) => ({
      movementTitle: m.movementTitle,
      processNumber: m.processNumber,
      partyName: m.partyName,
      court: m.court,
      requestedDate: m.requestedDate,
      priority: m.priority,
      status: m.status,
    }));

  const todayTasks = params.tasks
    .filter((t) => t.scheduledDate <= params.dateIso || !t.completed)
    .slice(0, 20)
    .map((t) => ({
      title: t.title,
      category: t.category,
      scheduledDate: t.scheduledDate,
      scheduledTime: t.scheduledTime,
      priority: t.priority,
      completed: t.completed,
    }));

  const upcomingEvents = params.events.slice(0, 12).map((ev) => ({
    summary: ev.summary,
    startLabel: formatCalendarEventTime(ev.startIso, ev.isAllDay),
    location: ev.location || '',
  }));

  const flaggedEmails = params.emails
    .filter((e) => e.isLegalRelevant)
    .slice(0, 8)
    .map((e) => ({
      subject: e.subject,
      from: e.from,
      date: e.date,
    }));

  const res = await fetch('/api/briefing/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userName: params.userName,
      dateLabel: formatLongDatePT(params.dateIso),
      deadlines: relevantDeadlines,
      movements: relevantMovements,
      tasks: todayTasks,
      events: upcomingEvents,
      emails: flaggedEmails,
    }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Falha ao gerar resumo (${res.status}).`);
  }

  return res.json();
}

export function buildWhatsAppLink(phone: string, text: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const encoded = encodeURIComponent(text);
  if (digits.length >= 10) {
    const normalized =
      digits.startsWith('55') || digits.length > 11 ? digits : `55${digits}`;
    return `https://wa.me/${normalized}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function buildMailtoLink(
  email: string,
  subject: string,
  body: string
): string {
  const params = new URLSearchParams({ subject, body });
  return `mailto:${encodeURIComponent(email || '')}?${params
    .toString()
    .replace(/\+/g, '%20')}`;
}

export function buildFallbackPlainDigest(params: {
  dateLabel: string;
  deadlinesToday: SheetDeadline[];
  deadlinesOverdue: SheetDeadline[];
  movementsToday: ProcessMovement[];
  tasksToday: DailyTask[];
}): { title: string; body: string } {
  const lines: string[] = [];
  if (params.deadlinesOverdue.length > 0) {
    lines.push(`${params.deadlinesOverdue.length} prazo(s) atrasado(s)`);
  }
  if (params.deadlinesToday.length > 0) {
    const first = params.deadlinesToday[0].title;
    lines.push(
      params.deadlinesToday.length === 1
        ? `Hoje: ${first}`
        : `${params.deadlinesToday.length} prazo(s) vencendo hoje (${first})`
    );
  }
  if (params.movementsToday.length > 0) {
    lines.push(
      `${params.movementsToday.length} solicitação(ões) de movimentação para hoje`
    );
  }
  if (params.tasksToday.length > 0) {
    lines.push(`${params.tasksToday.length} função(ões) pendente(s) hoje`);
  }
  return {
    title: `Pauta — ${params.dateLabel}`,
    body:
      lines.length > 0
        ? lines.join(' · ')
        : 'Nenhum prazo crítico ou tarefa pendente para hoje.',
  };
}

export async function requestAndShowNotification(
  title: string,
  body: string
): Promise<{ granted: boolean; reason?: string }> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      granted: false,
      reason: 'Este navegador não oferece suporte a notificações.',
    };
  }
  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return {
      granted: false,
      reason: 'Permissão de notificação bloqueada nas configurações do navegador.',
    };
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: 'pauta-daily-briefing',
        });
        return { granted: true };
      }
    }
    new Notification(title, { body, icon: '/pwa-192x192.png' });
    return { granted: true };
  } catch {
    new Notification(title, { body, icon: '/pwa-192x192.png' });
    return { granted: true };
  }
}
