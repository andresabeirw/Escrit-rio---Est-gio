import { addDaysIso } from './dates';

function escapeIcsText(text: string): string {
  return (text || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

function toCompactDate(isoDate: string): string {
  return isoDate.replace(/-/g, '');
}

function toCompactDateTime(isoDate: string, hhmm: string): string {
  return `${toCompactDate(isoDate)}T${hhmm.replace(':', '')}00`;
}

function addOneHour(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const nextH = Math.min(23, h + 1);
  return `${String(nextH).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function downloadCalendarIcs(params: {
  title: string;
  dateIso: string; // YYYY-MM-DD
  startTime?: string; // optional HH:MM
  location?: string;
  description?: string;
}): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(params.dateIso)) return;

  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
  const eventUid = `pauta-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@local`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Pauta//Assistente Pessoal//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${eventUid}`,
    `DTSTAMP:${stamp}`,
  ];

  if (params.startTime && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(params.startTime)) {
    lines.push(`DTSTART:${toCompactDateTime(params.dateIso, params.startTime)}`);
    lines.push(
      `DTEND:${toCompactDateTime(params.dateIso, addOneHour(params.startTime))}`
    );
  } else {
    lines.push(`DTSTART;VALUE=DATE:${toCompactDate(params.dateIso)}`);
    lines.push(`DTEND;VALUE=DATE:${toCompactDate(addDaysIso(params.dateIso, 1))}`);
  }

  lines.push(`SUMMARY:${escapeIcsText(params.title)}`);
  if (params.location) {
    lines.push(`LOCATION:${escapeIcsText(params.location)}`);
  }
  if (params.description) {
    lines.push(`DESCRIPTION:${escapeIcsText(params.description)}`);
  }

  lines.push(
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(params.title)}`,
    'TRIGGER:-PT30M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  );

  const blob = new Blob([lines.join('\r\n')], {
    type: 'text/calendar;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pauta-${params.dateIso}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
