import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ExternalLink,
  Mail,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  CalendarEventItem,
  DailyTask,
  GmailSnippetItem,
  Priority,
  TaskCategory,
} from '../types';
import {
  formatCalendarEventTime,
  formatDateBR,
  getTodayIso,
} from '../lib/dates';

interface Props {
  tasks: DailyTask[];
  events: CalendarEventItem[];
  emails: GmailSnippetItem[];
  loadingWorkspace: boolean;
  onRefreshWorkspace: () => void;
  onCreateTask: (input: {
    title: string;
    category: TaskCategory;
    scheduledDate: string;
    scheduledTime: string;
    priority: Priority;
    notes: string;
  }) => void;
  onToggleTask: (task: DailyTask) => void;
  onDeleteTask: (task: DailyTask) => void;
  onCreateCalendarEvent: (input: {
    summary: string;
    dateIso: string;
    startTime: string;
    location: string;
    description: string;
  }) => void;
  onDeleteCalendarEvent: (ev: CalendarEventItem) => void;
}

const CATEGORY_LABEL: Record<TaskCategory, string> = {
  juridico: 'Jurídico',
  administrativo: 'Administrativo',
  reuniao: 'Reunião',
  pessoal: 'Pessoal',
};

export const TasksAgendaView: React.FC<Props> = ({
  tasks,
  events,
  emails,
  loadingWorkspace,
  onRefreshWorkspace,
  onCreateTask,
  onToggleTask,
  onDeleteTask,
  onCreateCalendarEvent,
  onDeleteCalendarEvent,
}) => {
  const [taskTitle, setTaskTitle] = useState('');
  const [taskCategory, setTaskCategory] = useState<TaskCategory>('juridico');
  const [taskDate, setTaskDate] = useState(getTodayIso());
  const [taskTime, setTaskTime] = useState('');
  const [taskPriority, setTaskPriority] = useState<Priority>('media');
  const [taskNotes, setTaskNotes] = useState('');

  const [evSummary, setEvSummary] = useState('');
  const [evDate, setEvDate] = useState(getTodayIso());
  const [evTime, setEvTime] = useState('09:00');
  const [evLocation, setEvLocation] = useState('');
  const [evDesc, setEvDesc] = useState('');

  const handleTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onCreateTask({
      title: taskTitle.trim(),
      category: taskCategory,
      scheduledDate: taskDate,
      scheduledTime: taskTime,
      priority: taskPriority,
      notes: taskNotes.trim(),
    });
    setTaskTitle('');
    setTaskTime('');
    setTaskNotes('');
  };

  const handleEventSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evSummary.trim() || !evDate) return;
    onCreateCalendarEvent({
      summary: evSummary.trim(),
      dateIso: evDate,
      startTime: evTime,
      location: evLocation.trim(),
      description: evDesc.trim(),
    });
    setEvSummary('');
    setEvLocation('');
    setEvDesc('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Funções do dia, agenda e Gmail
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Gerencie suas tarefas diárias, crie compromissos diretamente no
            Google Calendar e acompanhe e-mails sinalizados da caixa de entrada.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefreshWorkspace}
          disabled={loadingWorkspace}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap self-start sm:self-auto disabled:opacity-60"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loadingWorkspace ? 'animate-spin' : ''}`}
          />
          Atualizar Calendar e Gmail
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-5">
          <form
            onSubmit={handleTaskSubmit}
            className="bg-white border border-slate-200 rounded-lg p-5 space-y-3.5"
          >
            <h2 className="text-base font-semibold text-slate-900">
              Nova função do dia
            </h2>
            <input
              type="text"
              required
              maxLength={180}
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Ex.: Revisar minuta de contestação"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <input
                type="date"
                required
                value={taskDate}
                onChange={(e) => setTaskDate(e.target.value)}
                className="col-span-2 sm:col-span-1 px-2.5 py-2 text-xs border border-slate-300 rounded-md tabular-nums"
              />
              <input
                type="time"
                value={taskTime}
                onChange={(e) => setTaskTime(e.target.value)}
                aria-label="Horário"
                className="px-2.5 py-2 text-xs border border-slate-300 rounded-md tabular-nums"
              />
              <select
                value={taskCategory}
                onChange={(e) => setTaskCategory(e.target.value as TaskCategory)}
                className="px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white"
              >
                <option value="juridico">Jurídico</option>
                <option value="administrativo">Administrativo</option>
                <option value="reuniao">Reunião</option>
                <option value="pessoal">Pessoal</option>
              </select>
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as Priority)}
                className="px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white"
              >
                <option value="alta">Alta</option>
                <option value="media">Média</option>
                <option value="baixa">Baixa</option>
              </select>
            </div>
            <input
              type="text"
              maxLength={800}
              value={taskNotes}
              onChange={(e) => setTaskNotes(e.target.value)}
              placeholder="Nota rápida (opcional)"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Adicionar função
            </button>
          </form>

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Lista de funções
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {tasks.filter((t) => !t.completed).length} pendente(s)
              </span>
            </div>
            {tasks.length === 0 ? (
              <div className="p-6 text-sm text-slate-600">
                Nenhuma função cadastrada ainda.
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {tasks.map((t) => (
                  <li
                    key={t.id}
                    className="px-5 py-3.5 flex items-start justify-between gap-3 hover:bg-slate-50 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTask(t)}
                      className="flex items-start gap-3 text-left min-w-0 flex-1"
                    >
                      <CheckCircle2
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          t.completed ? 'text-[#15803D]' : 'text-slate-300'
                        }`}
                      />
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium ${
                            t.completed
                              ? 'line-through text-slate-400'
                              : 'text-slate-900'
                          }`}
                        >
                          {t.title}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          <span className="font-mono tabular-nums">
                            {formatDateBR(t.scheduledDate)}
                            {t.scheduledTime ? ` · ${t.scheduledTime}` : ''}
                          </span>
                          {' · '}
                          {CATEGORY_LABEL[t.category]}
                          {' · '}
                          {t.priority === 'alta'
                            ? 'Alta'
                            : t.priority === 'baixa'
                              ? 'Baixa'
                              : 'Média'}
                        </p>
                        {t.notes && (
                          <p className="text-xs text-slate-600 mt-1">
                            {t.notes}
                          </p>
                        )}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(t)}
                      title="Excluir função"
                      className="p-1.5 text-slate-400 hover:text-[#B91C1C] rounded-md shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="lg:col-span-6 space-y-5">
          <form
            onSubmit={handleEventSubmit}
            className="bg-white border border-slate-200 rounded-lg p-5 space-y-3.5"
          >
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#0F4C5C]" />
              <h2 className="text-base font-semibold text-slate-900">
                Novo compromisso no Google Calendar
              </h2>
            </div>
            <input
              type="text"
              required
              value={evSummary}
              onChange={(e) => setEvSummary(e.target.value)}
              placeholder="Ex.: Audiência de conciliação"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                required
                value={evDate}
                onChange={(e) => setEvDate(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
              />
              <input
                type="time"
                value={evTime}
                onChange={(e) => setEvTime(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
              />
            </div>
            <input
              type="text"
              value={evLocation}
              onChange={(e) => setEvLocation(e.target.value)}
              placeholder="Local ou link da reunião (opcional)"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <input
              type="text"
              value={evDesc}
              onChange={(e) => setEvDesc(e.target.value)}
              placeholder="Detalhes (opcional)"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Criar no Google Calendar
            </button>
          </form>

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Google Calendar (próximos 14 dias)
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {events.length} evento(s)
              </span>
            </div>
            {events.length === 0 ? (
              <div className="p-6 text-sm text-slate-600">
                {loadingWorkspace
                  ? 'Carregando agenda...'
                  : 'Nenhum compromisso encontrado nos próximos 14 dias.'}
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {events.map((ev) => (
                  <li
                    key={ev.id}
                    className="px-5 py-3.5 flex items-start justify-between gap-3 hover:bg-slate-50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">
                        {ev.summary}
                      </p>
                      <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                        {formatCalendarEventTime(ev.startIso, ev.isAllDay)}
                        {ev.location ? ` · ${ev.location}` : ''}
                      </p>
                      {ev.description && (
                        <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                          {ev.description}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {ev.htmlLink && (
                        <a
                          href={ev.htmlLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Abrir no Google Calendar"
                          className="p-1.5 text-slate-500 hover:text-[#0F4C5C] rounded-md"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteCalendarEvent(ev)}
                        title="Remover evento do Google Calendar"
                        className="p-1.5 text-slate-400 hover:text-[#B91C1C] rounded-md"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#0F4C5C]" />
                <h2 className="text-sm font-semibold text-slate-900">
                  E-mails recentes (Gmail)
                </h2>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                {emails.filter((e) => e.isLegalRelevant).length} sinalizado(s)
              </span>
            </div>
            {emails.length === 0 ? (
              <div className="p-6 text-sm text-slate-600">
                {loadingWorkspace
                  ? 'Carregando e-mails...'
                  : 'Nenhum e-mail recente na caixa de entrada.'}
              </div>
            ) : (
              <ul className="divide-y divide-slate-200 max-h-80 overflow-y-auto">
                {emails.map((em) => (
                  <li key={em.id} className="px-5 py-3 space-y-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {em.subject}
                      </p>
                      <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                        {em.date}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 truncate">
                      {em.from}
                      {em.isLegalRelevant && (
                        <span className="text-[#0F4C5C] font-medium">
                          {' · '}Prazo / processo
                        </span>
                      )}
                    </p>
                    {em.snippet && (
                      <p className="text-xs text-slate-600 line-clamp-1">
                        {em.snippet}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
