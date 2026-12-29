import React from 'react';
import {
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  Copy,
  Mail,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';
import {
  CalendarEventItem,
  DailyTask,
  GeneratedBriefing,
  GmailSnippetItem,
  NavSection,
  ProcessMovement,
  SheetDeadline,
  UserProfile,
} from '../types';
import {
  formatCalendarEventTime,
  formatDateBR,
  formatLongDatePT,
  formatRelativeDayLabel,
  getTodayIso,
} from '../lib/dates';
import { buildWhatsAppLink } from '../lib/briefing';

interface Props {
  profile: UserProfile;
  deadlines: SheetDeadline[];
  movements: ProcessMovement[];
  tasks: DailyTask[];
  events: CalendarEventItem[];
  emails: GmailSnippetItem[];
  loadingWorkspace: boolean;
  briefing: GeneratedBriefing | null;
  generatingBriefing: boolean;
  onRefreshAll: () => void;
  onGenerateBriefing: () => void;
  onSendBriefingEmail: (subject: string, body: string) => void;
  onTriggerNotification: () => void;
  onCopyText: (text: string, label: string) => void;
  onToggleTask: (task: DailyTask) => void;
  onNavigate: (section: NavSection) => void;
}

export const OverviewView: React.FC<Props> = ({
  profile,
  deadlines,
  movements,
  tasks,
  events,
  emails,
  loadingWorkspace,
  briefing,
  generatingBriefing,
  onRefreshAll,
  onGenerateBriefing,
  onSendBriefingEmail,
  onTriggerNotification,
  onCopyText,
  onToggleTask,
  onNavigate,
}) => {
  const todayIso = getTodayIso();

  const overdueDeadlines = deadlines.filter((d) => d.urgency === 'vencido');
  const todayDeadlines = deadlines.filter((d) => d.urgency === 'hoje');
  const upcomingDeadlines = deadlines
    .filter((d) => d.urgency === 'amanha' || d.urgency === 'semana')
    .slice(0, 6);

  const activeMovements = movements.filter(
    (m) => m.status === 'pendente' || m.status === 'em_andamento'
  );
  const dueMovements = activeMovements.filter(
    (m) => m.requestedDate <= todayIso
  );

  const pendingTasksToday = tasks.filter(
    (t) => !t.completed && t.scheduledDate <= todayIso
  );
  const todayTasksAll = tasks.filter((t) => t.scheduledDate === todayIso);

  const flaggedEmails = emails.filter((e) => e.isLegalRelevant);
  const visibleEmails = (
    flaggedEmails.length > 0 ? flaggedEmails : emails
  ).slice(0, 5);

  const nextEvents = events.slice(0, 5);

  const firstName =
    (profile.displayName || '').trim().split(/\s+/)[0] || 'você';

  const whatsappPreviewText =
    briefing?.whatsappText ||
    [
      `Bom dia, ${firstName}!`,
      `Resumo de ${formatLongDatePT(todayIso)}:`,
      overdueDeadlines.length > 0
        ? `• ${overdueDeadlines.length} prazo(s) atrasado(s)`
        : null,
      todayDeadlines.length > 0
        ? `• ${todayDeadlines.length} prazo(s) para hoje (${todayDeadlines[0].title})`
        : '• Nenhum prazo vencendo hoje na planilha',
      dueMovements.length > 0
        ? `• ${dueMovements.length} solicitação(ões) de movimentação até hoje`
        : null,
      pendingTasksToday.length > 0
        ? `• ${pendingTasksToday.length} função(ões) pendente(s)`
        : null,
      nextEvents.length > 0
        ? `• ${nextEvents.length} compromisso(s) próximo(s) no Google Calendar`
        : null,
      flaggedEmails.length > 0
        ? `• ${flaggedEmails.length} e-mail(s) jurídico(s) recente(s) no Gmail`
        : null,
    ]
      .filter(Boolean)
      .join('\n');

  const emailSubject =
    briefing?.emailSubject || `Resumo diário Pauta — ${formatDateBR(todayIso)}`;
  const emailBody = briefing?.emailBody || whatsappPreviewText;

  const whatsappHref = buildWhatsAppLink(
    profile.whatsappNumber,
    whatsappPreviewText
  );

  return (
    <div className="space-y-8">
      {/* Greeting Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 capitalize">
            {formatLongDatePT(todayIso)}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
            Bom dia, {firstName}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRefreshAll}
            disabled={loadingWorkspace}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loadingWorkspace ? 'animate-spin' : ''}`}
            />
            Atualizar Google
          </button>
          <button
            type="button"
            onClick={onGenerateBriefing}
            disabled={generatingBriefing}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] transition-colors whitespace-nowrap disabled:opacity-60"
          >
            {generatingBriefing ? 'Gerando resumo...' : 'Gerar resumo matinal'}
          </button>
        </div>
      </div>

      {/* 4-column summary strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <button
          type="button"
          onClick={() => onNavigate('prazos')}
          className="p-5 text-left hover:bg-slate-50 transition-colors"
        >
          <p className="text-xs text-slate-500">Prazos vencidos</p>
          <p
            className={`mt-2 text-3xl font-semibold tabular-nums ${
              overdueDeadlines.length > 0 ? 'text-[#B91C1C]' : 'text-slate-900'
            }`}
          >
            {overdueDeadlines.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {deadlines.length > 0
              ? `${deadlines.length} no total`
              : 'Conectar planilha'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('prazos')}
          className="p-5 text-left hover:bg-slate-50 transition-colors border-l border-slate-200 lg:border-l-0"
        >
          <p className="text-xs text-slate-500">Prazos de hoje</p>
          <p
            className={`mt-2 text-3xl font-semibold tabular-nums ${
              todayDeadlines.length > 0 ? 'text-[#B45309]' : 'text-slate-900'
            }`}
          >
            {todayDeadlines.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {upcomingDeadlines.length} nos próximos 7 dias
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('movimentacoes')}
          className="p-5 text-left hover:bg-slate-50 transition-colors"
        >
          <p className="text-xs text-slate-500">Movimentações</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900">
            {activeMovements.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {dueMovements.length} com data até hoje
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('agenda')}
          className="p-5 text-left hover:bg-slate-50 transition-colors border-l border-slate-200 lg:border-l-0"
        >
          <p className="text-xs text-slate-500">Funções pendentes</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-900">
            {pendingTasksToday.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {events.length} no Google Calendar · {flaggedEmails.length} e-mail(s)
          </p>
        </button>
      </section>

      {/* Main 2-column grid */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Deadlines panel */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Prazos prioritários
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {profile.spreadsheetName
                    ? `${profile.spreadsheetName}${profile.sheetTabName ? ` · ${profile.sheetTabName}` : ''}`
                    : 'Conecte sua planilha do Google Sheets ou importe Excel/CSV'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('prazos')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C5C] hover:underline whitespace-nowrap"
              >
                Ver todos
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {deadlines.length === 0 ? (
              <div className="p-6 text-sm text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p>
                  Selecione sua planilha de prazos de manifestação do Google
                  Drive (ou envie um arquivo .xlsx/.csv) para acompanhar tudo
                  automaticamente aqui.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('prazos')}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] transition-colors whitespace-nowrap shrink-0"
                >
                  Conectar planilha
                </button>
              </div>
            ) : overdueDeadlines.length === 0 &&
              todayDeadlines.length === 0 &&
              upcomingDeadlines.length === 0 ? (
              <div className="p-6 text-sm text-slate-600">
                Nenhum prazo atrasado ou previsto para os próximos 7 dias.
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {[...overdueDeadlines, ...todayDeadlines, ...upcomingDeadlines]
                  .slice(0, 8)
                  .map((d) => (
                    <li
                      key={d.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {d.title}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                          {d.processNumber && (
                            <span className="font-mono tabular-nums">
                              {d.processNumber}
                            </span>
                          )}
                          {d.processNumber && (d.client || d.type) && (
                            <span aria-hidden="true">·</span>
                          )}
                          {d.client && <span>{d.client}</span>}
                          {d.client && d.type && (
                            <span aria-hidden="true">·</span>
                          )}
                          {d.type && <span>{d.type}</span>}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p
                          className={`text-xs font-medium ${
                            d.urgency === 'vencido'
                              ? 'text-[#B91C1C]'
                              : d.urgency === 'hoje'
                                ? 'text-[#B45309]'
                                : 'text-slate-700'
                          }`}
                        >
                          {formatRelativeDayLabel(d.daysDiff)}
                        </p>
                        <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                          {d.dueDateIso
                            ? formatDateBR(d.dueDateIso)
                            : d.dueDateRaw}
                        </p>
                      </div>
                    </li>
                  ))}
              </ul>
            )}
          </section>

          {/* Process Movements */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Solicitações de movimentação
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Separadas pela data definida por você
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('movimentacoes')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C5C] hover:underline whitespace-nowrap"
              >
                Gerenciar
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {activeMovements.length === 0 ? (
              <div className="p-6 text-sm text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p>
                  Nenhuma solicitação pendente. Registre aqui para separar por
                  data e acompanhar à parte da planilha.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('movimentacoes')}
                  className="px-4 py-2 text-xs font-medium text-[#0F4C5C] border border-[#0F4C5C]/30 rounded-md hover:bg-[#0F4C5C]/5 transition-colors whitespace-nowrap shrink-0"
                >
                  Nova solicitação
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {activeMovements.slice(0, 6).map((m) => (
                  <li
                    key={m.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {m.movementTitle}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 truncate">
                        {m.processNumber && (
                          <span className="font-mono tabular-nums mr-1.5">
                            {m.processNumber}
                          </span>
                        )}
                        {m.partyName || m.court || 'Sem detalhes extras'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-mono tabular-nums text-slate-800">
                        {formatDateBR(m.requestedDate)}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {m.status === 'em_andamento'
                          ? 'Em andamento'
                          : 'Pendente'}
                        {' · '}
                        {m.priority === 'alta'
                          ? 'Alta'
                          : m.priority === 'baixa'
                            ? 'Baixa'
                            : 'Média'}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Daily tasks */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-slate-900">
                Funções de hoje
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('agenda')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C5C] hover:underline whitespace-nowrap"
              >
                Abrir funções e agenda
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {todayTasksAll.length === 0 ? (
              <div className="p-6 text-sm text-slate-600">
                Nenhuma função cadastrada para hoje.
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {todayTasksAll.map((t) => (
                  <li
                    key={t.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTask(t)}
                      className="flex items-center gap-3 text-left min-w-0 flex-1"
                    >
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          t.completed ? 'text-[#15803D]' : 'text-slate-300'
                        }`}
                      />
                      <span
                        className={`text-sm truncate ${
                          t.completed
                            ? 'line-through text-slate-400'
                            : 'text-slate-900'
                        }`}
                      >
                        {t.title}
                      </span>
                    </button>
                    <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                      {t.scheduledTime || 'Dia todo'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right column: Morning Summary + Google Calendar + Gmail */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Resumo matinal
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Lembrete diário às {profile.morningTime}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('resumo')}
                className="text-xs font-medium text-[#0F4C5C] hover:underline whitespace-nowrap"
              >
                Configurar
              </button>
            </div>

            <pre className="text-xs leading-relaxed text-slate-700 bg-slate-50 border border-slate-200 rounded-md p-3.5 whitespace-pre-wrap font-[var(--font-sans)] max-h-60 overflow-y-auto">
              {whatsappPreviewText}
            </pre>

            {briefing?.focusTips && briefing.focusTips.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-xs font-medium text-slate-700">
                  Sugestões de foco
                </p>
                <ul className="space-y-1 text-xs text-slate-600">
                  {briefing.focusTips.map((tip, i) => (
                    <li key={i}>• {tip}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#15803D] rounded-md hover:bg-[#166534] transition-colors whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Abrir WhatsApp
              </a>
              <button
                type="button"
                onClick={() => onSendBriefingEmail(emailSubject, emailBody)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Mail className="w-3.5 h-3.5" />
                Enviar por Gmail
              </button>
              <button
                type="button"
                onClick={onTriggerNotification}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Bell className="w-3.5 h-3.5" />
                Notificar celular
              </button>
              <button
                type="button"
                onClick={() =>
                  onCopyText(
                    whatsappPreviewText,
                    'Resumo copiado para a área de transferência.'
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                Copiar texto
              </button>
            </div>
          </section>

          {/* Google Calendar */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#0F4C5C]" />
                <h2 className="text-base font-semibold text-slate-900">
                  Google Calendar
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('agenda')}
                className="text-xs font-medium text-[#0F4C5C] hover:underline whitespace-nowrap"
              >
                Ver agenda
              </button>
            </div>
            {nextEvents.length === 0 ? (
              <div className="p-5 text-sm text-slate-600">
                {loadingWorkspace
                  ? 'Carregando compromissos...'
                  : 'Nenhum compromisso nos próximos 14 dias.'}
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {nextEvents.map((ev) => (
                  <li key={ev.id} className="px-5 py-3">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {ev.summary}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                      {formatCalendarEventTime(ev.startIso, ev.isAllDay)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Gmail Legal Signals */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#0F4C5C]" />
                <h2 className="text-base font-semibold text-slate-900">
                  {flaggedEmails.length > 0
                    ? 'E-mails jurídicos (Gmail)'
                    : 'Gmail recente'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('agenda')}
                className="text-xs font-medium text-[#0F4C5C] hover:underline whitespace-nowrap"
              >
                Ver todos
              </button>
            </div>
            {visibleEmails.length === 0 ? (
              <div className="p-5 text-sm text-slate-600">
                {loadingWorkspace
                  ? 'Verificando caixa de entrada...'
                  : 'Nenhum e-mail recente encontrado nos últimos 14 dias.'}
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {visibleEmails.map((em) => (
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
                      {em.isLegalRelevant ? ' · Relacionado a prazo/processo' : ''}
                    </p>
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
