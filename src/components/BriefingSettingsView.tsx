import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Copy,
  Download,
  Mail,
  MessageSquare,
  Trash2,
  Upload,
} from 'lucide-react';
import { BriefingLog, GeneratedBriefing, UserProfile } from '../types';
import { buildWhatsAppLink } from '../lib/briefing';
import { formatDateBR, getTodayIso } from '../lib/dates';

interface Props {
  profile: UserProfile;
  connectedEmail: string;
  briefing: GeneratedBriefing | null;
  generatingBriefing: boolean;
  logs: BriefingLog[];
  onSavePreferences: (prefs: {
    displayName: string;
    whatsappNumber: string;
    morningTime: string;
    emailDigestEnabled: boolean;
    pushEnabled: boolean;
  }) => void;
  onGenerateBriefing: () => void;
  onSendBriefingEmail: (subject: string, body: string) => void;
  onTriggerNotification: () => void;
  onCopyText: (text: string, label: string) => void;
  onDeleteLog: (log: BriefingLog) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

export const BriefingSettingsView: React.FC<Props> = ({
  profile,
  connectedEmail,
  briefing,
  generatingBriefing,
  logs,
  onSavePreferences,
  onGenerateBriefing,
  onSendBriefingEmail,
  onTriggerNotification,
  onCopyText,
  onDeleteLog,
  onExportBackup,
  onImportBackup,
}) => {
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [whatsappNumber, setWhatsappNumber] = useState(profile.whatsappNumber);
  const [morningTime, setMorningTime] = useState(profile.morningTime);
  const [emailDigestEnabled, setEmailDigestEnabled] = useState(
    profile.emailDigestEnabled
  );
  const [pushEnabled, setPushEnabled] = useState(profile.pushEnabled);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setWhatsappNumber(profile.whatsappNumber);
    setMorningTime(profile.morningTime);
    setEmailDigestEnabled(profile.emailDigestEnabled);
    setPushEnabled(profile.pushEnabled);
  }, [profile]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSavePreferences({
      displayName: displayName.trim() || 'Andresa',
      whatsappNumber: whatsappNumber.trim(),
      morningTime,
      emailDigestEnabled,
      pushEnabled,
    });
  };

  const notifStatus =
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported';

  const whatsappText =
    briefing?.whatsappText ||
    'Clique em "Gerar resumo agora" para montar a mensagem matinal com base na sua planilha de prazos, Google Calendar, Gmail e movimentações de hoje.';

  const emailSubject =
    briefing?.emailSubject ||
    `Resumo diário Pauta — ${formatDateBR(getTodayIso())}`;
  const emailBody = briefing?.emailBody || whatsappText;

  const whatsappHref = buildWhatsAppLink(whatsappNumber, whatsappText);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Resumo matinal e ajustes
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Configure seu WhatsApp, envio via Gmail, horário de notificação e
          backup local das suas movimentações e tarefas.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-5">
          <form
            onSubmit={handleSave}
            className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
          >
            <h2 className="text-base font-semibold text-slate-900">
              Canais e horário
            </h2>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Como deseja ser chamada(o)
              </label>
              <input
                type="text"
                maxLength={120}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Conta Google conectada (Gmail)
              </label>
              <input
                type="email"
                readOnly
                value={connectedEmail || profile.email}
                className="w-full px-3 py-2 text-sm bg-slate-50 text-slate-600 border border-slate-200 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                WhatsApp (com DDD)
              </label>
              <input
                type="tel"
                maxLength={24}
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="+55 11 99999-9999"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Horário do lembrete matinal
              </label>
              <input
                type="time"
                value={morningTime}
                onChange={(e) => setMorningTime(e.target.value)}
                className="w-full sm:w-40 px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
              />
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-200">
              <label className="flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={emailDigestEnabled}
                  onChange={(e) => setEmailDigestEnabled(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-[#0F4C5C] focus:ring-[#0F4C5C]"
                />
                <span>Habilitar envio rápido de resumo para meu Gmail</span>
              </label>
              <label className="flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pushEnabled}
                  onChange={(e) => setPushEnabled(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-[#0F4C5C] focus:ring-[#0F4C5C]"
                />
                <span>
                  Notificação no dispositivo no horário matinal (enquanto o app
                  estiver aberto)
                  <span className="block text-xs text-slate-500 mt-0.5">
                    Status no navegador:{' '}
                    {notifStatus === 'granted'
                      ? 'Permitido'
                      : notifStatus === 'denied'
                        ? 'Bloqueado'
                        : notifStatus === 'unsupported'
                          ? 'Indisponível'
                          : 'Aguardando permissão'}
                  </span>
                </span>
              </label>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] transition-colors"
            >
              Salvar preferências
            </button>
          </form>

          {/* Local Backup */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">
              Backup local (movimentações e tarefas)
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Sua planilha, agenda e e-mails vêm direto do Google. As
              movimentações, funções do dia e ajustes ficam salvos neste
              navegador e podem ser exportados em JSON.
            </p>
            <input
              ref={backupInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackup(file);
                e.target.value = '';
              }}
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar backup
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                <Upload className="w-3.5 h-3.5" />
                Restaurar backup
              </button>
            </div>
          </section>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Prévia do resumo matinal
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Montado com Google Sheets, Calendar, Gmail e suas tarefas.
                </p>
              </div>
              <button
                type="button"
                onClick={onGenerateBriefing}
                disabled={generatingBriefing}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] transition-colors whitespace-nowrap disabled:opacity-60"
              >
                {generatingBriefing ? 'Gerando...' : 'Gerar resumo agora'}
              </button>
            </div>

            <pre className="text-sm leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-md p-4 whitespace-pre-wrap font-[var(--font-sans)] max-h-80 overflow-y-auto">
              {whatsappText}
            </pre>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#15803D] rounded-md hover:bg-[#166534] transition-colors whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Enviar para meu WhatsApp
              </a>
              <button
                type="button"
                onClick={() => onSendBriefingEmail(emailSubject, emailBody)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Mail className="w-3.5 h-3.5" />
                Enviar por Gmail
              </button>
              <button
                type="button"
                onClick={onTriggerNotification}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Bell className="w-3.5 h-3.5" />
                Testar notificação
              </button>
              <button
                type="button"
                onClick={() =>
                  onCopyText(
                    whatsappText,
                    'Resumo copiado para a área de transferência.'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                Copiar
              </button>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Histórico de resumos
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {logs.length} registro(s)
              </span>
            </div>
            {logs.length === 0 ? (
              <div className="p-6 text-sm text-slate-600">
                Os resumos gerados e enviados ficam registrados aqui.
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {logs.map((log) => (
                  <li
                    key={log.id}
                    className="px-5 py-3.5 flex items-start justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-900">
                        {log.channel === 'email'
                          ? 'Gmail'
                          : log.channel === 'notificacao'
                            ? 'Notificação'
                            : 'WhatsApp'}
                        {' · '}
                        <span className="font-mono tabular-nums">
                          {formatDateBR(log.briefingDate)}
                        </span>
                        {log.createdAtLabel ? ` · ${log.createdAtLabel}` : ''}
                      </p>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2 whitespace-pre-line">
                        {log.summaryText}
                      </p>
                      <p className="text-xs text-slate-500 mt-1 tabular-nums">
                        {log.deadlinesCount} prazo(s) · {log.movementsCount}{' '}
                        movimentação(ões)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteLog(log)}
                      title="Remover registro"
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
      </div>
    </div>
  );
};
