import React, { useMemo, useRef, useState } from 'react';
import {
  CalendarPlus,
  Download,
  FileSpreadsheet,
  Link2,
  Mail,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ColumnMapping,
  DriveSpreadsheet,
  SheetDeadline,
  StoredSpreadsheetData,
  UserProfile,
} from '../types';
import {
  extractSpreadsheetId,
  formatDateBR,
  formatRelativeDayLabel,
  getTodayIso,
} from '../lib/dates';
import { buildWhatsAppLink } from '../lib/briefing';
import { downloadCalendarIcs } from '../lib/calendarExport';

interface Props {
  profile: UserProfile;
  driveFiles: DriveSpreadsheet[];
  loadingDrive: boolean;
  googleSheetTabs: string[];
  googleSheetHeaders: string[];
  loadingSheet: boolean;
  spreadsheetData: StoredSpreadsheetData | null;
  deadlines: SheetDeadline[];
  onRefreshDrive: () => void;
  onConnectGoogleSheet: (spreadsheetId: string, name?: string) => Promise<void>;
  onSelectGoogleTab: (tabName: string) => Promise<void>;
  onSyncGoogleSheet: () => Promise<void>;
  onDisconnectGoogleSheet: () => void;
  onImportFile: (file: File) => Promise<void>;
  onSelectLocalTab: (tabName: string) => void;
  onSaveMapping: (mapping: ColumnMapping) => void;
  onClearLocalSpreadsheet: () => void;
  onAddManualDeadline: (input: {
    dueDateIso: string;
    title: string;
    processNumber: string;
    client: string;
    type: string;
    status: string;
  }) => void;
  onDeleteManualDeadline: (deadline: SheetDeadline) => void;
  onAddDeadlineToCalendar: (deadline: SheetDeadline) => void;
  onSendDeadlineEmail: (deadline: SheetDeadline) => void;
  onNotify: (msg: string) => void;
}

type UrgencyFilter = 'todos' | 'vencido' | 'hoje' | 'semana';

export const DeadlinesView: React.FC<Props> = ({
  profile,
  driveFiles,
  loadingDrive,
  googleSheetTabs,
  googleSheetHeaders,
  loadingSheet,
  spreadsheetData,
  deadlines,
  onRefreshDrive,
  onConnectGoogleSheet,
  onSelectGoogleTab,
  onSyncGoogleSheet,
  onDisconnectGoogleSheet,
  onImportFile,
  onSelectLocalTab,
  onSaveMapping,
  onClearLocalSpreadsheet,
  onAddManualDeadline,
  onDeleteManualDeadline,
  onAddDeadlineToCalendar,
  onSendDeadlineEmail,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);
  const [filter, setFilter] = useState<UrgencyFilter>('todos');
  const [searchTerm, setSearchTerm] = useState('');
  const [showMapping, setShowMapping] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const [showConnectPanel, setShowConnectPanel] = useState(
    !profile.spreadsheetId && !spreadsheetData
  );
  const [sheetUrlInput, setSheetUrlInput] = useState('');

  const [manualDate, setManualDate] = useState(getTodayIso());
  const [manualTitle, setManualTitle] = useState('');
  const [manualProcess, setManualProcess] = useState('');
  const [manualClient, setManualClient] = useState('');
  const [manualType, setManualType] = useState('Manifestação');
  const [manualStatus, setManualStatus] = useState('Pendente');

  const [draftMapping, setDraftMapping] = useState<ColumnMapping>({
    colDate: profile.colDate,
    colProcess: profile.colProcess,
    colTitle: profile.colTitle,
    colClient: profile.colClient,
    colType: profile.colType,
    colStatus: profile.colStatus,
  });

  React.useEffect(() => {
    setDraftMapping({
      colDate: profile.colDate,
      colProcess: profile.colProcess,
      colTitle: profile.colTitle,
      colClient: profile.colClient,
      colType: profile.colType,
      colStatus: profile.colStatus,
    });
  }, [
    profile.colDate,
    profile.colProcess,
    profile.colTitle,
    profile.colClient,
    profile.colType,
    profile.colStatus,
  ]);

  const counts = useMemo(
    () => ({
      todos: deadlines.length,
      vencido: deadlines.filter((d) => d.urgency === 'vencido').length,
      hoje: deadlines.filter((d) => d.urgency === 'hoje').length,
      semana: deadlines.filter((d) =>
        ['hoje', 'amanha', 'semana'].includes(d.urgency)
      ).length,
    }),
    [deadlines]
  );

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return deadlines.filter((d) => {
      if (filter === 'vencido' && d.urgency !== 'vencido') return false;
      if (filter === 'hoje' && d.urgency !== 'hoje') return false;
      if (
        filter === 'semana' &&
        !['hoje', 'amanha', 'semana'].includes(d.urgency)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.processNumber.toLowerCase().includes(q) ||
        d.client.toLowerCase().includes(q) ||
        d.type.toLowerCase().includes(q)
      );
    });
  }, [deadlines, filter, searchTerm]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      await onImportFile(file);
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  const handleConnectByUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(sheetUrlInput);
    if (!id) return;
    await onConnectGoogleSheet(id);
    setSheetUrlInput('');
    setShowConnectPanel(false);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim() || !manualDate) return;
    onAddManualDeadline({
      dueDateIso: manualDate,
      title: manualTitle.trim(),
      processNumber: manualProcess.trim(),
      client: manualClient.trim(),
      type: manualType.trim(),
      status: manualStatus.trim(),
    });
    setManualTitle('');
    setManualProcess('');
    setManualClient('');
    setShowManualForm(false);
  };

  const handleSaveMapping = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveMapping(draftMapping);
    setShowMapping(false);
  };

  const isGoogleConnected = Boolean(profile.spreadsheetId);
  const activeHeaders = isGoogleConnected
    ? googleSheetHeaders
    : spreadsheetData?.headers || [];
  const activeTabs = isGoogleConnected
    ? googleSheetTabs
    : spreadsheetData?.tabs || [];
  const activeTabName = isGoogleConnected
    ? profile.sheetTabName
    : spreadsheetData?.tabName || '';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Planilha de prazos
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isGoogleConnected
              ? `Google Sheets: ${profile.spreadsheetName || profile.spreadsheetId}${profile.sheetTabName ? ` · Aba: ${profile.sheetTabName}` : ''}${profile.lastImportedAt ? ` · Sincronizada em ${profile.lastImportedAt}` : ''}`
              : spreadsheetData
                ? `Arquivo local: ${spreadsheetData.fileName} · Aba: ${spreadsheetData.tabName}`
                : 'Conecte sua planilha do Google Sheets ou importe um arquivo Excel/CSV.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => setShowManualForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Novo prazo
          </button>
          {activeHeaders.length > 0 && (
            <button
              type="button"
              onClick={() => setShowMapping((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Colunas
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowConnectPanel((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            {isGoogleConnected ? 'Trocar planilha' : 'Google Sheets'}
          </button>
          {isGoogleConnected && (
            <button
              type="button"
              onClick={() => {
                void onSyncGoogleSheet();
              }}
              disabled={loadingSheet}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingSheet ? 'animate-spin' : ''}`}
              />
              {loadingSheet ? 'Sincronizando...' : 'Sincronizar'}
            </button>
          )}
          {!isGoogleConnected && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <Upload className="w-3.5 h-3.5" />
              {importing ? 'Importando...' : 'Importar Excel / CSV'}
            </button>
          )}
        </div>
      </div>

      {/* Google Sheets Connect Panel */}
      {showConnectPanel && (
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Conectar planilha do Google Sheets
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Escolha uma planilha recente do seu Google Drive ou cole o link
                direto dela.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onRefreshDrive}
                disabled={loadingDrive}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F4C5C] hover:underline whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loadingDrive ? 'animate-spin' : ''}`}
                />
                Atualizar Drive
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:underline whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Ou enviar Excel/CSV
              </button>
            </div>
          </div>

          <form
            onSubmit={handleConnectByUrl}
            className="flex flex-col sm:flex-row gap-2"
          >
            <div className="relative flex-1">
              <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={sheetUrlInput}
                onChange={(e) => setSheetUrlInput(e.target.value)}
                placeholder="Cole a URL ou o ID da planilha do Google Sheets..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
              />
            </div>
            <button
              type="submit"
              disabled={!sheetUrlInput.trim() || loadingSheet}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] whitespace-nowrap disabled:opacity-60"
            >
              Conectar link
            </button>
          </form>

          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-700">
              Suas planilhas no Google Drive
            </p>
            {loadingDrive ? (
              <p className="text-xs text-slate-500">
                Buscando planilhas na sua conta...
              </p>
            ) : driveFiles.length === 0 ? (
              <p className="text-xs text-slate-500">
                Nenhuma planilha encontrada ainda. Você pode colar a URL acima
                ou clicar em "Atualizar Drive".
              </p>
            ) : (
              <ul className="border border-slate-200 rounded-md divide-y divide-slate-200 max-h-56 overflow-y-auto">
                {driveFiles.map((file) => {
                  const selected = file.id === profile.spreadsheetId;
                  return (
                    <li
                      key={file.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {file.name}
                        </p>
                        {file.modifiedTime && (
                          <p className="text-[11px] font-mono tabular-nums text-slate-500">
                            Atualizada em{' '}
                            {formatDateBR(file.modifiedTime.slice(0, 10))}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await onConnectGoogleSheet(file.id, file.name);
                          setShowConnectPanel(false);
                        }}
                        disabled={loadingSheet}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                          selected
                            ? 'bg-emerald-50 text-[#15803D] border border-emerald-200'
                            : 'text-[#0F4C5C] border border-[#0F4C5C]/30 hover:bg-[#0F4C5C]/5'
                        }`}
                      >
                        {selected ? 'Conectada' : 'Usar planilha'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* Quick manual deadline form */}
      {showManualForm && (
        <form
          onSubmit={handleManualSubmit}
          className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Adicionar prazo manualmente
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Data do prazo
              </label>
              <input
                type="date"
                required
                value={manualDate}
                onChange={(e) => setManualDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Manifestação / providência
              </label>
              <input
                type="text"
                required
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                placeholder="Ex.: Réplica à contestação"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Número do processo
              </label>
              <input
                type="text"
                value={manualProcess}
                onChange={(e) => setManualProcess(e.target.value)}
                placeholder="0000000-00.2026.8.26.0000"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Cliente / parte
              </label>
              <input
                type="text"
                value={manualClient}
                onChange={(e) => setManualClient(e.target.value)}
                placeholder="Nome do cliente"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tipo
                </label>
                <input
                  type="text"
                  value={manualType}
                  onChange={(e) => setManualType(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Status
                </label>
                <input
                  type="text"
                  value={manualStatus}
                  onChange={(e) => setManualStatus(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47]"
            >
              Salvar prazo
            </button>
          </div>
        </form>
      )}

      {/* Column Mapping */}
      {showMapping && activeHeaders.length > 0 && (
        <form
          onSubmit={handleSaveMapping}
          className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Mapeamento de colunas
              </h2>
              <p className="text-xs text-slate-500">
                Ajuste se os títulos da sua planilha forem diferentes.
              </p>
            </div>
            {isGoogleConnected ? (
              <button
                type="button"
                onClick={onDisconnectGoogleSheet}
                className="text-xs text-[#B91C1C] hover:underline self-start"
              >
                Desconectar planilha do Google Sheets
              </button>
            ) : (
              <button
                type="button"
                onClick={onClearLocalSpreadsheet}
                className="text-xs text-[#B91C1C] hover:underline self-start"
              >
                Remover planilha importada
              </button>
            )}
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(
              [
                ['colDate', 'Data do prazo'],
                ['colTitle', 'Manifestação / providência'],
                ['colProcess', 'Número do processo'],
                ['colClient', 'Cliente / parte'],
                ['colType', 'Tipo / vara'],
                ['colStatus', 'Status'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {label}
                </label>
                <select
                  value={draftMapping[key]}
                  onChange={(e) =>
                    setDraftMapping((prev) => ({
                      ...prev,
                      [key]: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="">(Não usar)</option>
                  {activeHeaders.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowMapping(false)}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47]"
            >
              Aplicar mapeamento
            </button>
          </div>
        </form>
      )}

      {/* Filter bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start overflow-x-auto max-w-full">
          {(
            [
              ['todos', `Todos (${counts.todos})`],
              ['vencido', `Vencidos (${counts.vencido})`],
              ['hoje', `Hoje (${counts.hoje})`],
              ['semana', `7 dias (${counts.semana})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                filter === key
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {activeTabs.length > 1 && (
            <select
              value={activeTabName}
              onChange={(e) => {
                if (isGoogleConnected) {
                  void onSelectGoogleTab(e.target.value);
                } else {
                  onSelectLocalTab(e.target.value);
                }
              }}
              aria-label="Aba da planilha"
              className="px-3 py-2 text-xs border border-slate-200 rounded-md bg-white text-slate-700"
            >
              {activeTabs.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          )}
          <div className="relative flex-1 md:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar processo, cliente..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {deadlines.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-base font-medium text-slate-900">
              Nenhum prazo carregado ainda
            </p>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Conecte sua planilha do Google Sheets acima para ler prazos em
              tempo real, importe um arquivo .xlsx/.csv ou cadastre prazos
              manualmente.
            </p>
            <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setShowConnectPanel(true)}
                className="px-4 py-2 text-xs font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47]"
              >
                Conectar Google Sheets
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Importar Excel / CSV
              </button>
              <button
                type="button"
                onClick={() => setShowManualForm(true)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Adicionar manual
              </button>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-base font-medium text-slate-900">
              Nenhum prazo corresponde ao filtro
            </p>
            <p className="text-sm text-slate-600">
              Altere a busca ou clique em "Colunas" para ajustar a coluna de
              data.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4 whitespace-nowrap">Data</th>
                  <th className="py-3 px-4">Manifestação / providência</th>
                  <th className="py-3 px-4 whitespace-nowrap">Processo</th>
                  <th className="py-3 px-4">Cliente / status</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((d) => {
                  const dateText = d.dueDateIso
                    ? formatDateBR(d.dueDateIso)
                    : d.dueDateRaw;
                  const alertText = [
                    `*Lembrete de prazo — Pauta*`,
                    `• *${d.title}*`,
                    d.processNumber ? `• Processo: ${d.processNumber}` : null,
                    d.client ? `• Cliente: ${d.client}` : null,
                    `• Data: ${dateText}`,
                  ]
                    .filter(Boolean)
                    .join('\n');

                  return (
                    <tr
                      key={d.id}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <p className="font-mono text-xs tabular-nums text-slate-900">
                          {dateText || '—'}
                        </p>
                        <p
                          className={`text-xs mt-0.5 font-medium ${
                            d.urgency === 'vencido'
                              ? 'text-[#B91C1C]'
                              : d.urgency === 'hoje'
                                ? 'text-[#B45309]'
                                : 'text-slate-500'
                          }`}
                        >
                          {formatRelativeDayLabel(d.daysDiff)}
                        </p>
                      </td>
                      <td className="py-3 px-4 align-top max-w-sm">
                        <p className="font-medium text-slate-900">{d.title}</p>
                        {d.type && (
                          <p className="text-xs text-slate-500 mt-0.5">
                            {d.type}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <span className="font-mono text-xs tabular-nums text-slate-700">
                          {d.processNumber || '—'}
                        </span>
                      </td>
                      <td className="py-3 px-4 align-top">
                        <p className="text-xs text-slate-800">
                          {d.client || '—'}
                        </p>
                        {d.status && (
                          <p className="text-xs text-slate-500 mt-0.5">
                            {d.status}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {d.dueDateIso && (
                            <>
                              <button
                                type="button"
                                onClick={() => onAddDeadlineToCalendar(d)}
                                title="Adicionar ao Google Calendar"
                                className="p-2 text-slate-600 hover:text-[#0F4C5C] hover:bg-slate-100 rounded-md transition-colors"
                              >
                                <CalendarPlus className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  downloadCalendarIcs({
                                    title: `Prazo: ${d.title}`,
                                    dateIso: d.dueDateIso,
                                    description: [
                                      d.processNumber
                                        ? `Processo: ${d.processNumber}`
                                        : '',
                                      d.client ? `Cliente: ${d.client}` : '',
                                    ]
                                      .filter(Boolean)
                                      .join('\n'),
                                  });
                                  onNotify('Arquivo .ics baixado.');
                                }}
                                title="Baixar arquivo de agenda (.ics)"
                                className="p-2 text-slate-400 hover:text-[#0F4C5C] hover:bg-slate-100 rounded-md transition-colors"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => onSendDeadlineEmail(d)}
                            title="Enviar alerta por Gmail"
                            className="p-2 text-slate-600 hover:text-[#0F4C5C] hover:bg-slate-100 rounded-md transition-colors"
                          >
                            <Mail className="w-4 h-4" />
                          </button>
                          <a
                            href={buildWhatsAppLink(
                              profile.whatsappNumber,
                              alertText
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Enviar lembrete no WhatsApp"
                            className="p-2 text-slate-600 hover:text-[#15803D] hover:bg-slate-100 rounded-md transition-colors"
                          >
                            <MessageSquare className="w-4 h-4" />
                          </a>
                          {d.isManual && (
                            <button
                              type="button"
                              onClick={() => onDeleteManualDeadline(d)}
                              title="Excluir prazo manual"
                              className="p-2 text-slate-400 hover:text-[#B91C1C] hover:bg-red-50 rounded-md transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
