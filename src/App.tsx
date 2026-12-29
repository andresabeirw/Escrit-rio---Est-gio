import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import * as XLSX from 'xlsx';
import {
  Calendar,
  FileSpreadsheet,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  X,
} from 'lucide-react';
import {
  BriefingChannel,
  BriefingLog,
  CalendarEventItem,
  ColumnMapping,
  ConfirmDialogState,
  DailyTask,
  DriveSpreadsheet,
  GeneratedBriefing,
  GmailSnippetItem,
  MovementStatus,
  NavSection,
  Priority,
  ProcessMovement,
  SheetDeadline,
  StoredSpreadsheetData,
  TaskCategory,
  UserProfile,
} from './types';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './lib/firebaseAuth';
import {
  autoDetectColumnMapping,
  createCalendarEvent,
  deleteCalendarEvent,
  getSheetRawRows,
  getSpreadsheetMeta,
  listCalendarEvents,
  listDriveSpreadsheets,
  listRecentEmails,
  parseGoogleSheetDeadlines,
  sendGmailMessage,
  WorkspaceAuthError,
} from './lib/googleWorkspace';
import {
  exportFullBackupJson,
  importFullBackupJson,
  loadLogs,
  loadManualDeadlines,
  loadMovements,
  loadProfile,
  loadSpreadsheetData,
  loadTasks,
  saveLogs,
  saveManualDeadlines,
  saveMovements,
  saveProfile,
  saveSpreadsheetData,
  saveTasks,
  uid,
} from './lib/localStore';
import {
  extractTabData,
  parseDeadlinesFromTable,
  parseSpreadsheetFile,
  refreshDeadlineUrgencies,
} from './lib/spreadsheetImport';
import {
  buildFallbackPlainDigest,
  generateMorningBriefing,
  requestAndShowNotification,
} from './lib/briefing';
import {
  classifyUrgency,
  diffDaysFromToday,
  formatDateBR,
  getTodayIso,
} from './lib/dates';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { SignedOutLanding } from './components/SignedOutLanding';
import { OverviewView } from './components/OverviewView';
import { DeadlinesView } from './components/DeadlinesView';
import { MovementsView } from './components/MovementsView';
import { TasksAgendaView } from './components/TasksAgendaView';
import { BriefingSettingsView } from './components/BriefingSettingsView';
import { ConfirmModal } from './components/ConfirmModal';
import { PWAInstallButton } from './components/PWAInstallButton';

interface ToastState {
  message: string;
  tone: 'neutral' | 'error' | 'success';
}

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'hoje', label: 'Hoje', icon: LayoutDashboard },
  { id: 'prazos', label: 'Planilha de prazos', icon: FileSpreadsheet },
  { id: 'movimentacoes', label: 'Movimentações', icon: FolderKanban },
  { id: 'agenda', label: 'Funções e agenda', icon: Calendar },
  { id: 'resumo', label: 'Resumo e ajustes', icon: MessageSquare },
];

export default function App() {
  const isOnline = useOnlineStatus();

  // Auth state
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<User | null>(null);

  const [activeNav, setActiveNav] = useState<NavSection>('hoje');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Local persisted state
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [movements, setMovements] = useState<ProcessMovement[]>(() =>
    loadMovements()
  );
  const [tasks, setTasks] = useState<DailyTask[]>(() => loadTasks());
  const [logs, setLogs] = useState<BriefingLog[]>(() => loadLogs());
  const [spreadsheetData, setSpreadsheetData] =
    useState<StoredSpreadsheetData | null>(() => loadSpreadsheetData());
  const [manualDeadlines, setManualDeadlines] = useState<SheetDeadline[]>(() =>
    loadManualDeadlines()
  );

  // Live Google Workspace state (never stored in localStorage)
  const [driveFiles, setDriveFiles] = useState<DriveSpreadsheet[]>([]);
  const [loadingDrive, setLoadingDrive] = useState(false);
  const [googleSheetTabs, setGoogleSheetTabs] = useState<string[]>([]);
  const [googleSheetHeaders, setGoogleSheetHeaders] = useState<string[]>([]);
  const [googleSheetRows, setGoogleSheetRows] = useState<string[][]>([]);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);
  const [emails, setEmails] = useState<GmailSnippetItem[]>([]);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  // Keep current session workbook in memory for switching Excel tabs
  const workbookRef = useRef<XLSX.WorkBook | null>(null);
  const profileRef = useRef<UserProfile>(profile);
  profileRef.current = profile;

  const [briefing, setBriefing] = useState<GeneratedBriefing | null>(null);
  const [generatingBriefing, setGeneratingBriefing] = useState(false);

  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(
    null
  );
  const [toast, setToast] = useState<ToastState | null>(null);
  const lastAutoNotifDateRef = useRef<string>('');

  const showToast = useCallback(
    (message: string, tone: ToastState['tone'] = 'neutral') => {
      setToast({ message, tone });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const updateProfile = useCallback((next: UserProfile) => {
    setProfile(next);
    profileRef.current = next;
    saveProfile(next);
  }, []);

  const handleWorkspaceError = useCallback(
    (err: unknown, fallbackMsg: string) => {
      if (err instanceof WorkspaceAuthError && err.status === 401) {
        clearAccessToken();
        setNeedsAuth(true);
        setAuthNotice(
          'Sua sessão do Google expirou. Clique em "Sign in with Google" para reconectar.'
        );
        return;
      }
      const msg = err instanceof Error ? err.message : fallbackMsg;
      showToast(msg, 'error');
    },
    [showToast]
  );

  const loadDriveList = useCallback(
    async (token: string) => {
      setLoadingDrive(true);
      try {
        const files = await listDriveSpreadsheets(token);
        setDriveFiles(files);
      } catch (err) {
        handleWorkspaceError(
          err,
          'Não foi possível listar planilhas do Google Drive.'
        );
      } finally {
        setLoadingDrive(false);
      }
    },
    [handleWorkspaceError]
  );

  const loadCalendarAndGmail = useCallback(
    async (token: string) => {
      setLoadingWorkspace(true);
      try {
        const [evRes, emRes] = await Promise.allSettled([
          listCalendarEvents(token, 14),
          listRecentEmails(token, 15),
        ]);

        if (evRes.status === 'fulfilled') {
          setCalendarEvents(evRes.value);
        } else {
          handleWorkspaceError(
            evRes.reason,
            'Erro ao carregar Google Calendar.'
          );
        }

        if (emRes.status === 'fulfilled') {
          setEmails(emRes.value);
        } else {
          handleWorkspaceError(emRes.reason, 'Erro ao carregar Gmail.');
        }
      } finally {
        setLoadingWorkspace(false);
      }
    },
    [handleWorkspaceError]
  );

  const fetchGoogleSheet = useCallback(
    async (
      token: string,
      spreadsheetId: string,
      preferredTab?: string,
      explicitName?: string
    ) => {
      setLoadingSheet(true);
      try {
        const meta = await getSpreadsheetMeta(token, spreadsheetId);
        const tabName =
          preferredTab && meta.sheets.includes(preferredTab)
            ? preferredTab
            : meta.sheets[0] || '';

        setGoogleSheetTabs(meta.sheets);
        if (!tabName) {
          setGoogleSheetHeaders([]);
          setGoogleSheetRows([]);
          return;
        }

        const { headers, rows } = await getSheetRawRows(
          token,
          spreadsheetId,
          tabName
        );
        setGoogleSheetHeaders(headers);
        setGoogleSheetRows(rows);

        const curr = profileRef.current;
        const headersChanged =
          curr.spreadsheetId !== spreadsheetId ||
          curr.sheetTabName !== tabName ||
          (!curr.colDate && !curr.colTitle);
        const mapping = headersChanged
          ? autoDetectColumnMapping(headers)
          : {
              colDate: curr.colDate,
              colProcess: curr.colProcess,
              colTitle: curr.colTitle,
              colClient: curr.colClient,
              colType: curr.colType,
              colStatus: curr.colStatus,
            };

        const stamp = new Intl.DateTimeFormat('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date());

        updateProfile({
          ...curr,
          spreadsheetId,
          spreadsheetName: explicitName || meta.title || curr.spreadsheetName,
          sheetTabName: tabName,
          lastImportedAt: stamp,
          ...mapping,
        });
      } catch (err) {
        handleWorkspaceError(
          err,
          'Não foi possível ler a planilha do Google Sheets.'
        );
      } finally {
        setLoadingSheet(false);
      }
    },
    [handleWorkspaceError, updateProfile]
  );

  const hydrateWorkspace = useCallback(
    async (user: User, token: string) => {
      const curr = profileRef.current;
      const syncedName =
        curr.displayName && curr.displayName !== 'Andresa'
          ? curr.displayName
          : user.displayName || curr.displayName || 'Andresa';
      if (user.email && (curr.email !== user.email || curr.displayName !== syncedName)) {
        updateProfile({
          ...curr,
          email: user.email,
          displayName: syncedName,
        });
      }
      await Promise.all([
        loadDriveList(token),
        loadCalendarAndGmail(token),
        curr.spreadsheetId
          ? fetchGoogleSheet(token, curr.spreadsheetId, curr.sheetTabName)
          : Promise.resolve(),
      ]);
    },
    [fetchGoogleSheet, loadCalendarAndGmail, loadDriveList, updateProfile]
  );

  // Firebase Auth listener
  useEffect(() => {
    const unsub = initAuth(
      (user, token) => {
        setAuthUser(user);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        setAuthNotice(null);
        void hydrateWorkspace(user, token);
      },
      () => {
        setAuthUser(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return () => unsub();
  }, [hydrateWorkspace]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const { user, accessToken } = await googleSignIn();
      setAuthUser(user);
      setNeedsAuth(false);
      await hydrateWorkspace(user, accessToken);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível conectar com o Google.';
      setAuthNotice(msg);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setAuthUser(null);
    setNeedsAuth(true);
    setDriveFiles([]);
    setGoogleSheetTabs([]);
    setGoogleSheetHeaders([]);
    setGoogleSheetRows([]);
    setCalendarEvents([]);
    setEmails([]);
    setBriefing(null);
    setMobileMenuOpen(false);
  };

  // Combine deadlines from Google Sheets (if connected), else local Excel/CSV, plus manual deadlines
  const deadlines = useMemo<SheetDeadline[]>(() => {
    const mapping: ColumnMapping = {
      colDate: profile.colDate,
      colProcess: profile.colProcess,
      colTitle: profile.colTitle,
      colClient: profile.colClient,
      colType: profile.colType,
      colStatus: profile.colStatus,
    };
    const fromSource = profile.spreadsheetId
      ? parseGoogleSheetDeadlines(googleSheetHeaders, googleSheetRows, mapping)
      : spreadsheetData
        ? parseDeadlinesFromTable(
            spreadsheetData.headers,
            spreadsheetData.rows,
            mapping
          ).map((d) => ({ ...d, source: 'arquivo' as const }))
        : [];
    return refreshDeadlineUrgencies([...fromSource, ...manualDeadlines]);
  }, [
    profile.spreadsheetId,
    profile.colDate,
    profile.colProcess,
    profile.colTitle,
    profile.colClient,
    profile.colType,
    profile.colStatus,
    googleSheetHeaders,
    googleSheetRows,
    spreadsheetData,
    manualDeadlines,
  ]);

  const appendLog = useCallback(
    (channel: BriefingChannel, summaryText: string) => {
      const todayIso = getTodayIso();
      const entry: BriefingLog = {
        id: uid(),
        briefingDate: todayIso,
        channel,
        summaryText: summaryText.slice(0, 3500),
        deadlinesCount: deadlines.filter((d) =>
          ['vencido', 'hoje', 'amanha', 'semana'].includes(d.urgency)
        ).length,
        movementsCount: movements.filter(
          (m) => m.status === 'pendente' || m.status === 'em_andamento'
        ).length,
        createdAtLabel: new Intl.DateTimeFormat('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date()),
      };
      setLogs((prev) => {
        const next = [entry, ...prev].slice(0, 40);
        saveLogs(next);
        return next;
      });
    },
    [deadlines, movements]
  );

  // Scheduled local morning notification while app is open
  useEffect(() => {
    if (!profile.pushEnabled || needsAuth) return;
    const interval = window.setInterval(() => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const todayIso = getTodayIso();
      if (
        `${hh}:${mm}` === profile.morningTime &&
        lastAutoNotifDateRef.current !== todayIso &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        lastAutoNotifDateRef.current = todayIso;
        const digest = buildFallbackPlainDigest({
          dateLabel: formatDateBR(todayIso),
          deadlinesToday: deadlines.filter((d) => d.urgency === 'hoje'),
          deadlinesOverdue: deadlines.filter((d) => d.urgency === 'vencido'),
          movementsToday: movements.filter(
            (m) =>
              (m.status === 'pendente' || m.status === 'em_andamento') &&
              m.requestedDate <= todayIso
          ),
          tasksToday: tasks.filter(
            (t) => !t.completed && t.scheduledDate === todayIso
          ),
        });
        requestAndShowNotification(digest.title, digest.body);
      }
    }, 30000);
    return () => window.clearInterval(interval);
  }, [
    profile.pushEnabled,
    profile.morningTime,
    needsAuth,
    deadlines,
    movements,
    tasks,
  ]);

  const requireToken = useCallback((): string | null => {
    const token = getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      setAuthNotice('Conecte sua conta Google novamente para continuar.');
      return null;
    }
    return token;
  }, []);

  // Refresh handlers
  const handleRefreshAll = async () => {
    const token = requireToken();
    if (!token) return;
    await Promise.all([
      loadDriveList(token),
      loadCalendarAndGmail(token),
      profile.spreadsheetId
        ? fetchGoogleSheet(token, profile.spreadsheetId, profile.sheetTabName)
        : Promise.resolve(),
    ]);
    showToast('Dados do Google atualizados.', 'success');
  };

  const handleRefreshDrive = () => {
    const token = requireToken();
    if (!token) return;
    void loadDriveList(token);
  };

  const handleRefreshWorkspace = () => {
    const token = requireToken();
    if (!token) return;
    void loadCalendarAndGmail(token);
  };

  // Google Sheets handlers
  const handleConnectGoogleSheet = async (
    spreadsheetId: string,
    name?: string
  ) => {
    const token = requireToken();
    if (!token) return;
    await fetchGoogleSheet(token, spreadsheetId, undefined, name);
    showToast('Planilha do Google Sheets conectada.', 'success');
  };

  const handleSelectGoogleTab = async (tabName: string) => {
    const token = requireToken();
    if (!token || !profile.spreadsheetId) return;
    await fetchGoogleSheet(token, profile.spreadsheetId, tabName);
    showToast(`Aba "${tabName}" sincronizada.`, 'success');
  };

  const handleSyncGoogleSheet = async () => {
    const token = requireToken();
    if (!token || !profile.spreadsheetId) return;
    await fetchGoogleSheet(token, profile.spreadsheetId, profile.sheetTabName);
    showToast('Planilha sincronizada com o Google Sheets.', 'success');
  };

  const handleDisconnectGoogleSheet = () => {
    setConfirmDialog({
      title: 'Desconectar planilha do Google Sheets?',
      description:
        'A leitura automática será encerrada. Sua planilha no Google Drive não será alterada.',
      confirmLabel: 'Desconectar',
      danger: true,
      onConfirm: () => {
        setGoogleSheetTabs([]);
        setGoogleSheetHeaders([]);
        setGoogleSheetRows([]);
        updateProfile({
          ...profile,
          spreadsheetId: '',
          spreadsheetName: '',
          sheetTabName: '',
          lastImportedAt: '',
        });
        showToast('Planilha desconectada.', 'neutral');
      },
    });
  };

  // Local Excel / CSV import fallback
  const handleImportFile = async (file: File) => {
    try {
      const { workbook, data, mapping } = await parseSpreadsheetFile(file);
      workbookRef.current = workbook;
      setSpreadsheetData(data);
      saveSpreadsheetData(data);
      const stamp = new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date());
      updateProfile({
        ...profile,
        spreadsheetId: '',
        spreadsheetName: data.fileName,
        sheetTabName: data.tabName,
        lastImportedAt: stamp,
        ...mapping,
      });
      showToast(
        `${data.rows.length} linha(s) importada(s) de "${data.fileName}".`,
        'success'
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível ler o arquivo da planilha.';
      showToast(msg, 'error');
    }
  };

  const handleSelectLocalTab = (tabName: string) => {
    if (!workbookRef.current || !spreadsheetData) {
      showToast(
        'Reimporte o arquivo Excel para trocar para outra aba.',
        'neutral'
      );
      return;
    }
    const extracted = extractTabData(
      workbookRef.current,
      spreadsheetData.fileName,
      tabName
    );
    setSpreadsheetData(extracted);
    saveSpreadsheetData(extracted);
    updateProfile({ ...profile, sheetTabName: tabName });
    showToast(`Aba "${tabName}" carregada.`, 'success');
  };

  const handleSaveMapping = (mapping: ColumnMapping) => {
    updateProfile({ ...profile, ...mapping });
    showToast('Mapeamento de colunas aplicado.', 'success');
  };

  const handleClearLocalSpreadsheet = () => {
    setConfirmDialog({
      title: 'Remover planilha importada?',
      description:
        'Os prazos da planilha local serão removidos deste dispositivo. Seus prazos manuais e movimentações serão mantidos.',
      confirmLabel: 'Remover',
      danger: true,
      onConfirm: () => {
        workbookRef.current = null;
        setSpreadsheetData(null);
        saveSpreadsheetData(null);
        updateProfile({
          ...profile,
          spreadsheetName: '',
          sheetTabName: '',
          lastImportedAt: '',
        });
        showToast('Planilha local removida.', 'neutral');
      },
    });
  };

  // Manual deadlines
  const handleAddManualDeadline = (input: {
    dueDateIso: string;
    title: string;
    processNumber: string;
    client: string;
    type: string;
    status: string;
  }) => {
    const daysDiff = diffDaysFromToday(input.dueDateIso);
    const created: SheetDeadline = {
      id: `manual-${uid()}`,
      rowIndex: 0,
      dueDateIso: input.dueDateIso,
      dueDateRaw: formatDateBR(input.dueDateIso),
      daysDiff,
      urgency: classifyUrgency(daysDiff, input.status),
      processNumber: input.processNumber,
      title: input.title,
      client: input.client,
      type: input.type,
      status: input.status,
      isManual: true,
      source: 'manual',
    };
    const next = [created, ...manualDeadlines];
    setManualDeadlines(next);
    saveManualDeadlines(next);
    showToast('Prazo salvo.', 'success');
  };

  const handleDeleteManualDeadline = (deadline: SheetDeadline) => {
    setConfirmDialog({
      title: 'Excluir prazo manual?',
      description: `Remover "${deadline.title}" da sua lista?`,
      confirmLabel: 'Excluir',
      danger: true,
      onConfirm: () => {
        const next = manualDeadlines.filter((d) => d.id !== deadline.id);
        setManualDeadlines(next);
        saveManualDeadlines(next);
        showToast('Prazo excluído.', 'neutral');
      },
    });
  };

  // Mutating Google Workspace calls — ALWAYS confirmed via ConfirmModal
  const connectedEmail = authUser?.email || profile.email;

  const confirmSendEmail = (
    subject: string,
    body: string,
    logAfterSend = false
  ) => {
    if (!connectedEmail) {
      showToast('Nenhum e-mail vinculado à conta Google.', 'error');
      return;
    }
    setConfirmDialog({
      title: 'Enviar e-mail pelo Gmail?',
      description: `Enviar "${subject}" para ${connectedEmail} usando sua conta Gmail conectada?`,
      confirmLabel: 'Enviar e-mail',
      onConfirm: async () => {
        const token = requireToken();
        if (!token) return;
        try {
          await sendGmailMessage(token, connectedEmail, subject, body);
          if (logAfterSend) {
            appendLog('email', `${subject}\n\n${body}`);
          }
          showToast('E-mail enviado via Gmail.', 'success');
        } catch (err) {
          handleWorkspaceError(err, 'Falha ao enviar e-mail via Gmail.');
        }
      },
    });
  };

  const handleAddDeadlineToCalendar = (deadline: SheetDeadline) => {
    if (!deadline.dueDateIso) return;
    setConfirmDialog({
      title: 'Adicionar prazo ao Google Calendar?',
      description: `Criar evento de dia inteiro "Prazo: ${deadline.title}" em ${formatDateBR(deadline.dueDateIso)} na sua agenda principal?`,
      confirmLabel: 'Criar evento',
      onConfirm: async () => {
        const token = requireToken();
        if (!token) return;
        try {
          const created = await createCalendarEvent(token, {
            summary: `Prazo: ${deadline.title}`,
            dateIso: deadline.dueDateIso,
            description: [
              deadline.processNumber
                ? `Processo: ${deadline.processNumber}`
                : '',
              deadline.client ? `Cliente: ${deadline.client}` : '',
              deadline.type ? `Tipo: ${deadline.type}` : '',
            ]
              .filter(Boolean)
              .join('\n'),
          });
          setCalendarEvents((prev) =>
            [...prev, created].sort((a, b) =>
              a.startIso.localeCompare(b.startIso)
            )
          );
          showToast('Prazo adicionado ao Google Calendar.', 'success');
        } catch (err) {
          handleWorkspaceError(
            err,
            'Erro ao criar evento no Google Calendar.'
          );
        }
      },
    });
  };

  const handleSendDeadlineEmail = (deadline: SheetDeadline) => {
    const dateText = deadline.dueDateIso
      ? formatDateBR(deadline.dueDateIso)
      : deadline.dueDateRaw;
    const body = [
      'Lembrete de prazo — Pauta',
      '',
      `Manifestação: ${deadline.title}`,
      deadline.processNumber ? `Processo: ${deadline.processNumber}` : null,
      deadline.client ? `Cliente: ${deadline.client}` : null,
      deadline.type ? `Tipo: ${deadline.type}` : null,
      `Data do prazo: ${dateText}`,
    ]
      .filter((line): line is string => line !== null)
      .join('\n');
    confirmSendEmail(`Alerta de prazo: ${deadline.title}`, body, false);
  };

  // Movements handlers
  const handleCreateMovement = (input: {
    processNumber: string;
    partyName: string;
    movementTitle: string;
    court: string;
    requestedDate: string;
    priority: Priority;
    notes: string;
  }) => {
    const created: ProcessMovement = {
      id: uid(),
      ...input,
      status: 'pendente',
    };
    const next = [...movements, created].sort((a, b) =>
      a.requestedDate.localeCompare(b.requestedDate)
    );
    setMovements(next);
    saveMovements(next);
    showToast('Solicitação registrada.', 'success');
  };

  const handleUpdateMovementDetails = (
    id: string,
    input: {
      processNumber: string;
      partyName: string;
      movementTitle: string;
      court: string;
      requestedDate: string;
      priority: Priority;
      notes: string;
    }
  ) => {
    const next = movements
      .map((m) => (m.id === id ? { ...m, ...input } : m))
      .sort((a, b) => a.requestedDate.localeCompare(b.requestedDate));
    setMovements(next);
    saveMovements(next);
    showToast('Solicitação atualizada.', 'success');
  };

  const handleChangeMovementStatus = (
    movement: ProcessMovement,
    status: MovementStatus
  ) => {
    const next = movements.map((m) =>
      m.id === movement.id ? { ...m, status } : m
    );
    setMovements(next);
    saveMovements(next);
    showToast('Status atualizado.', 'success');
  };

  const handleAddMovementToCalendar = (movement: ProcessMovement) => {
    setConfirmDialog({
      title: 'Agendar movimentação no Google Calendar?',
      description: `Criar evento "Movimentação: ${movement.movementTitle}" em ${formatDateBR(movement.requestedDate)} na sua agenda principal?`,
      confirmLabel: 'Criar evento',
      onConfirm: async () => {
        const token = requireToken();
        if (!token) return;
        try {
          const created = await createCalendarEvent(token, {
            summary: `Movimentação: ${movement.movementTitle}`,
            dateIso: movement.requestedDate,
            location: movement.court,
            description: [
              movement.processNumber
                ? `Processo: ${movement.processNumber}`
                : '',
              movement.partyName ? `Cliente: ${movement.partyName}` : '',
              movement.notes,
            ]
              .filter(Boolean)
              .join('\n'),
          });
          const next = movements.map((m) =>
            m.id === movement.id ? { ...m, calendarEventId: created.id } : m
          );
          setMovements(next);
          saveMovements(next);
          setCalendarEvents((prev) =>
            [...prev, created].sort((a, b) =>
              a.startIso.localeCompare(b.startIso)
            )
          );
          showToast('Movimentação agendada no Google Calendar.', 'success');
        } catch (err) {
          handleWorkspaceError(
            err,
            'Erro ao criar evento no Google Calendar.'
          );
        }
      },
    });
  };

  const handleDeleteMovement = (movement: ProcessMovement) => {
    setConfirmDialog({
      title: 'Excluir solicitação?',
      description: `Remover "${movement.movementTitle}" da sua lista?`,
      confirmLabel: 'Excluir',
      danger: true,
      onConfirm: () => {
        const next = movements.filter((m) => m.id !== movement.id);
        setMovements(next);
        saveMovements(next);
        showToast('Solicitação excluída.', 'neutral');
      },
    });
  };

  // Tasks handlers
  const handleCreateTask = (input: {
    title: string;
    category: TaskCategory;
    scheduledDate: string;
    scheduledTime: string;
    priority: Priority;
    notes: string;
  }) => {
    const created: DailyTask = {
      id: uid(),
      ...input,
      completed: false,
    };
    const next = [...tasks, created].sort((a, b) => {
      const cmp = a.scheduledDate.localeCompare(b.scheduledDate);
      if (cmp !== 0) return cmp;
      return (a.scheduledTime || '99:99').localeCompare(
        b.scheduledTime || '99:99'
      );
    });
    setTasks(next);
    saveTasks(next);
    showToast('Função adicionada.', 'success');
  };

  const handleToggleTask = (task: DailyTask) => {
    const next = tasks.map((t) =>
      t.id === task.id ? { ...t, completed: !t.completed } : t
    );
    setTasks(next);
    saveTasks(next);
  };

  const handleDeleteTask = (task: DailyTask) => {
    const next = tasks.filter((t) => t.id !== task.id);
    setTasks(next);
    saveTasks(next);
    showToast('Função removida.', 'neutral');
  };

  // Google Calendar create / delete (confirmed)
  const handleCreateCalendarEvent = (input: {
    summary: string;
    dateIso: string;
    startTime: string;
    location: string;
    description: string;
  }) => {
    setConfirmDialog({
      title: 'Criar evento no Google Calendar?',
      description: `Adicionar "${input.summary}" em ${formatDateBR(input.dateIso)}${input.startTime ? ` às ${input.startTime}` : ''} na sua agenda principal?`,
      confirmLabel: 'Criar evento',
      onConfirm: async () => {
        const token = requireToken();
        if (!token) return;
        try {
          const created = await createCalendarEvent(token, input);
          setCalendarEvents((prev) =>
            [...prev, created].sort((a, b) =>
              a.startIso.localeCompare(b.startIso)
            )
          );
          showToast('Evento criado no Google Calendar.', 'success');
        } catch (err) {
          handleWorkspaceError(
            err,
            'Erro ao criar evento no Google Calendar.'
          );
        }
      },
    });
  };

  const handleDeleteCalendarEvent = (ev: CalendarEventItem) => {
    setConfirmDialog({
      title: 'Remover evento do Google Calendar?',
      description: `Excluir permanentemente "${ev.summary}" da sua agenda Google?`,
      confirmLabel: 'Excluir evento',
      danger: true,
      onConfirm: async () => {
        const token = requireToken();
        if (!token) return;
        try {
          await deleteCalendarEvent(token, ev.id);
          setCalendarEvents((prev) => prev.filter((e) => e.id !== ev.id));
          showToast('Evento removido do Google Calendar.', 'neutral');
        } catch (err) {
          handleWorkspaceError(
            err,
            'Erro ao excluir evento do Google Calendar.'
          );
        }
      },
    });
  };

  // Morning briefing handlers
  const handleGenerateBriefing = async () => {
    setGeneratingBriefing(true);
    try {
      const result = await generateMorningBriefing({
        userName: profile.displayName,
        dateIso: getTodayIso(),
        deadlines,
        movements,
        tasks,
        events: calendarEvents,
        emails,
      });
      setBriefing(result);
      appendLog('whatsapp', result.whatsappText);
      showToast('Resumo matinal gerado.', 'success');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Erro ao gerar resumo matinal.';
      showToast(msg, 'error');
    } finally {
      setGeneratingBriefing(false);
    }
  };

  const handleSendBriefingEmail = (subject: string, body: string) => {
    confirmSendEmail(subject, body, true);
  };

  const handleTriggerNotification = async () => {
    const todayIso = getTodayIso();
    const fallback = buildFallbackPlainDigest({
      dateLabel: formatDateBR(todayIso),
      deadlinesToday: deadlines.filter((d) => d.urgency === 'hoje'),
      deadlinesOverdue: deadlines.filter((d) => d.urgency === 'vencido'),
      movementsToday: movements.filter(
        (m) =>
          (m.status === 'pendente' || m.status === 'em_andamento') &&
          m.requestedDate <= todayIso
      ),
      tasksToday: tasks.filter(
        (t) => !t.completed && t.scheduledDate <= todayIso
      ),
    });

    const title = briefing?.pushTitle || fallback.title;
    const body = briefing?.pushBody || fallback.body;
    const res = await requestAndShowNotification(title, body);
    if (!res.granted) {
      showToast(res.reason || 'Permissão de notificação negada.', 'error');
      return;
    }
    appendLog('notificacao', `${title} — ${body}`);
    showToast('Notificação enviada para este dispositivo.', 'success');
  };

  const handleSavePreferences = async (prefs: {
    displayName: string;
    whatsappNumber: string;
    morningTime: string;
    emailDigestEnabled: boolean;
    pushEnabled: boolean;
  }) => {
    if (
      prefs.pushEnabled &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'default'
    ) {
      await Notification.requestPermission();
    }
    updateProfile({ ...profile, ...prefs });
    showToast('Preferências salvas.', 'success');
  };

  const handleDeleteLog = (log: BriefingLog) => {
    const next = logs.filter((l) => l.id !== log.id);
    setLogs(next);
    saveLogs(next);
  };

  const handleCopyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(label, 'success');
    } catch {
      showToast('Não foi possível copiar automaticamente.', 'error');
    }
  };

  const handleExportBackup = () => {
    const json = exportFullBackupJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pauta-backup-${getTodayIso()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Backup JSON baixado.', 'success');
  };

  const handleImportBackup = async (file: File) => {
    try {
      const raw = await file.text();
      const restored = importFullBackupJson(raw);
      setProfile(restored.profile);
      profileRef.current = restored.profile;
      setMovements(restored.movements);
      setTasks(restored.tasks);
      setLogs(restored.logs);
      setSpreadsheetData(restored.spreadsheet);
      setManualDeadlines(restored.manualDeadlines);
      showToast('Backup restaurado com sucesso.', 'success');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Arquivo de backup inválido.';
      showToast(msg, 'error');
    }
  };

  // Auth loading state
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <p className="text-sm text-slate-600">Carregando Pauta...</p>
      </div>
    );
  }

  // Signed-out gate (no fake/mocked Workspace data)
  if (needsAuth) {
    return (
      <SignedOutLanding
        onSignIn={() => {
          void handleSignIn();
        }}
        isSigningIn={isSigningIn}
        notice={authNotice}
      />
    );
  }

  const currentNavLabel =
    NAV_ITEMS.find((n) => n.id === activeNav)?.label || 'Hoje';

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
        <span className="text-lg font-bold tracking-tight text-[#0F4C5C] font-[var(--font-display)]">
          Pauta
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900"
          aria-label="Fechar menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-1">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeNav === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setActiveNav(id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#0F4C5C] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 space-y-3">
        <PWAInstallButton />
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-900 truncate">
              {profile.displayName || authUser?.displayName || 'Conta Google'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {connectedEmail || 'Google conectado'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void handleLogout();
            }}
            title="Sair da conta Google"
            aria-label="Sair da conta Google"
            className="p-1.5 text-slate-500 hover:text-[#B91C1C] hover:bg-red-50 rounded-md shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#0F172A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] bg-white border-r border-slate-200 h-full z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 -ml-2"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm text-slate-500 whitespace-nowrap hidden sm:inline">
              Pauta
            </span>
            <span className="text-sm text-slate-300 hidden sm:inline">/</span>
            <span className="text-sm font-semibold text-slate-900 truncate">
              {currentNavLabel}
            </span>
          </div>

          <button
            type="button"
            onClick={handleGenerateBriefing}
            disabled={generatingBriefing}
            className="px-3.5 py-2 text-xs font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {generatingBriefing ? 'Gerando...' : 'Resumo matinal'}
          </button>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {activeNav === 'hoje' ? (
            <OverviewView
              profile={profile}
              deadlines={deadlines}
              movements={movements}
              tasks={tasks}
              events={calendarEvents}
              emails={emails}
              loadingWorkspace={loadingWorkspace}
              briefing={briefing}
              generatingBriefing={generatingBriefing}
              onRefreshAll={() => {
                void handleRefreshAll();
              }}
              onGenerateBriefing={handleGenerateBriefing}
              onSendBriefingEmail={handleSendBriefingEmail}
              onTriggerNotification={handleTriggerNotification}
              onCopyText={handleCopyText}
              onToggleTask={handleToggleTask}
              onNavigate={setActiveNav}
            />
          ) : activeNav === 'prazos' ? (
            <DeadlinesView
              profile={profile}
              driveFiles={driveFiles}
              loadingDrive={loadingDrive}
              googleSheetTabs={googleSheetTabs}
              googleSheetHeaders={googleSheetHeaders}
              loadingSheet={loadingSheet}
              spreadsheetData={spreadsheetData}
              deadlines={deadlines}
              onRefreshDrive={handleRefreshDrive}
              onConnectGoogleSheet={handleConnectGoogleSheet}
              onSelectGoogleTab={handleSelectGoogleTab}
              onSyncGoogleSheet={handleSyncGoogleSheet}
              onDisconnectGoogleSheet={handleDisconnectGoogleSheet}
              onImportFile={handleImportFile}
              onSelectLocalTab={handleSelectLocalTab}
              onSaveMapping={handleSaveMapping}
              onClearLocalSpreadsheet={handleClearLocalSpreadsheet}
              onAddManualDeadline={handleAddManualDeadline}
              onDeleteManualDeadline={handleDeleteManualDeadline}
              onAddDeadlineToCalendar={handleAddDeadlineToCalendar}
              onSendDeadlineEmail={handleSendDeadlineEmail}
              onNotify={(msg) => showToast(msg, 'success')}
            />
          ) : activeNav === 'movimentacoes' ? (
            <MovementsView
              movements={movements}
              onCreate={handleCreateMovement}
              onUpdateDetails={handleUpdateMovementDetails}
              onChangeStatus={handleChangeMovementStatus}
              onAddToCalendar={handleAddMovementToCalendar}
              onDelete={handleDeleteMovement}
              onNotify={(msg) => showToast(msg, 'success')}
            />
          ) : activeNav === 'agenda' ? (
            <TasksAgendaView
              tasks={tasks}
              events={calendarEvents}
              emails={emails}
              loadingWorkspace={loadingWorkspace}
              onRefreshWorkspace={handleRefreshWorkspace}
              onCreateTask={handleCreateTask}
              onToggleTask={handleToggleTask}
              onDeleteTask={handleDeleteTask}
              onCreateCalendarEvent={handleCreateCalendarEvent}
              onDeleteCalendarEvent={handleDeleteCalendarEvent}
            />
          ) : (
            <BriefingSettingsView
              profile={profile}
              connectedEmail={connectedEmail}
              briefing={briefing}
              generatingBriefing={generatingBriefing}
              logs={logs}
              onSavePreferences={handleSavePreferences}
              onGenerateBriefing={handleGenerateBriefing}
              onSendBriefingEmail={handleSendBriefingEmail}
              onTriggerNotification={handleTriggerNotification}
              onCopyText={handleCopyText}
              onDeleteLog={handleDeleteLog}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
            />
          )}
        </main>
      </div>

      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 px-3.5 py-2 text-xs font-medium text-white bg-[#B45309] rounded-md shadow-sm">
          Sem conexão — integrações Google pausadas.
        </div>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-50 max-w-sm px-4 py-2.5 text-xs font-medium rounded-md shadow-sm border ${
            toast.tone === 'error'
              ? 'bg-red-50 text-[#B91C1C] border-red-200'
              : toast.tone === 'success'
                ? 'bg-emerald-50 text-[#15803D] border-emerald-200'
                : 'bg-slate-900 text-white border-slate-900'
          }`}
        >
          {toast.message}
        </div>
      )}

      <ConfirmModal
        dialog={confirmDialog}
        onClose={() => setConfirmDialog(null)}
      />
    </div>
  );
}
