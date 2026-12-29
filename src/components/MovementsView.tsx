import React, { useMemo, useState } from 'react';
import {
  CalendarCheck,
  CalendarPlus,
  Check,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { MovementStatus, Priority, ProcessMovement } from '../types';
import { formatDateBR, getTodayIso } from '../lib/dates';
import { downloadCalendarIcs } from '../lib/calendarExport';

interface Props {
  movements: ProcessMovement[];
  onCreate: (input: {
    processNumber: string;
    partyName: string;
    movementTitle: string;
    court: string;
    requestedDate: string;
    priority: Priority;
    notes: string;
  }) => void;
  onUpdateDetails: (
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
  ) => void;
  onChangeStatus: (movement: ProcessMovement, next: MovementStatus) => void;
  onAddToCalendar: (movement: ProcessMovement) => void;
  onDelete: (movement: ProcessMovement) => void;
  onNotify: (msg: string) => void;
}

type StatusFilter = 'abertas' | 'concluidas' | 'todas';

export const MovementsView: React.FC<Props> = ({
  movements,
  onCreate,
  onUpdateDetails,
  onChangeStatus,
  onAddToCalendar,
  onDelete,
  onNotify,
}) => {
  const [filter, setFilter] = useState<StatusFilter>('abertas');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [processNumber, setProcessNumber] = useState('');
  const [partyName, setPartyName] = useState('');
  const [movementTitle, setMovementTitle] = useState('');
  const [court, setCourt] = useState('');
  const [requestedDate, setRequestedDate] = useState(getTodayIso());
  const [priority, setPriority] = useState<Priority>('media');
  const [notes, setNotes] = useState('');

  const resetForm = () => {
    setEditingId(null);
    setProcessNumber('');
    setPartyName('');
    setMovementTitle('');
    setCourt('');
    setRequestedDate(getTodayIso());
    setPriority('media');
    setNotes('');
  };

  const startEdit = (m: ProcessMovement) => {
    setEditingId(m.id);
    setProcessNumber(m.processNumber);
    setPartyName(m.partyName);
    setMovementTitle(m.movementTitle);
    setCourt(m.court);
    setRequestedDate(m.requestedDate);
    setPriority(m.priority);
    setNotes(m.notes);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (movementTitle.trim().length < 2 || !requestedDate) return;
    const payload = {
      processNumber: processNumber.trim(),
      partyName: partyName.trim(),
      movementTitle: movementTitle.trim(),
      court: court.trim(),
      requestedDate,
      priority,
      notes: notes.trim(),
    };
    if (editingId) {
      onUpdateDetails(editingId, payload);
    } else {
      onCreate(payload);
    }
    resetForm();
  };

  const filtered = useMemo(() => {
    return movements.filter((m) => {
      if (filter === 'abertas') {
        return m.status === 'pendente' || m.status === 'em_andamento';
      }
      if (filter === 'concluidas') {
        return m.status === 'concluida' || m.status === 'cancelada';
      }
      return true;
    });
  }, [movements, filter]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, ProcessMovement[]>();
    for (const item of filtered) {
      const key = item.requestedDate || 'sem-data';
      const arr = map.get(key) || [];
      arr.push(item);
      map.set(key, arr);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const openCount = movements.filter(
    (m) => m.status === 'pendente' || m.status === 'em_andamento'
  ).length;
  const doneCount = movements.filter(
    (m) => m.status === 'concluida' || m.status === 'cancelada'
  ).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Solicitações de movimentação
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Área separada da planilha de prazos para organizar pedidos de
          movimentação pela data que você escolher e agendar no Google Calendar.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              {editingId ? 'Editar solicitação' : 'Nova solicitação'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-slate-500 hover:text-slate-900 inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                Cancelar
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              O que solicitar / movimentar
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={200}
              value={movementTitle}
              onChange={(e) => setMovementTitle(e.target.value)}
              placeholder="Ex.: Pedir expedição de alvará"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Data definida
              </label>
              <input
                type="date"
                required
                value={requestedDate}
                onChange={(e) => setRequestedDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Prioridade
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="alta">Alta</option>
                <option value="media">Média</option>
                <option value="baixa">Baixa</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Número do processo
            </label>
            <input
              type="text"
              maxLength={64}
              value={processNumber}
              onChange={(e) => setProcessNumber(e.target.value)}
              placeholder="0000000-00.2026.8.26.0000"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
            />
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-1 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Cliente / parte
              </label>
              <input
                type="text"
                maxLength={160}
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder="Nome da parte ou cliente"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Vara / tribunal
              </label>
              <input
                type="text"
                maxLength={120}
                value={court}
                onChange={(e) => setCourt(e.target.value)}
                placeholder="Ex.: 4ª Vara Cível · TJSP"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Observações
            </label>
            <textarea
              rows={3}
              maxLength={1200}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalhes do despacho, contato do cartório ou próximo passo..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] transition-colors"
          >
            <Plus className="w-4 h-4" />
            {editingId ? 'Salvar alterações' : 'Registrar solicitação'}
          </button>
        </form>

        <div className="lg:col-span-8 space-y-4">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(
              [
                ['abertas', `Abertas (${openCount})`],
                ['concluidas', `Finalizadas (${doneCount})`],
                ['todas', `Todas (${movements.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                  filter === key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {groupedByDate.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-2">
              <p className="text-base font-medium text-slate-900">
                Nenhuma solicitação neste filtro
              </p>
              <p className="text-sm text-slate-600">
                Use o formulário ao lado para separar suas solicitações de
                movimentação com data definida.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {groupedByDate.map(([dateKey, items]) => (
                <section
                  key={dateKey}
                  className="bg-white border border-slate-200 rounded-lg overflow-hidden"
                >
                  <header className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-800 font-mono tabular-nums">
                      {dateKey === 'sem-data'
                        ? 'Sem data'
                        : formatDateBR(dateKey)}
                    </h3>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {items.length} item(ns)
                    </span>
                  </header>
                  <ul className="divide-y divide-slate-200">
                    {items.map((m) => {
                      const isDone =
                        m.status === 'concluida' || m.status === 'cancelada';
                      return (
                        <li
                          key={m.id}
                          className="px-5 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-slate-50 transition-colors"
                        >
                          <div className="min-w-0 space-y-1">
                            <p
                              className={`text-sm font-medium ${
                                isDone
                                  ? 'line-through text-slate-500'
                                  : 'text-slate-900'
                              }`}
                            >
                              {m.movementTitle}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                              {m.processNumber && (
                                <span className="font-mono tabular-nums">
                                  {m.processNumber}
                                </span>
                              )}
                              {m.processNumber && (m.partyName || m.court) && (
                                <span aria-hidden="true">·</span>
                              )}
                              {m.partyName && <span>{m.partyName}</span>}
                              {m.partyName && m.court && (
                                <span aria-hidden="true">·</span>
                              )}
                              {m.court && <span>{m.court}</span>}
                            </div>
                            <p className="text-xs text-slate-600">
                              {m.status === 'concluida'
                                ? 'Concluída'
                                : m.status === 'cancelada'
                                  ? 'Cancelada'
                                  : m.status === 'em_andamento'
                                    ? 'Em andamento'
                                    : 'Pendente'}
                              {' · '}Prioridade{' '}
                              <span
                                className={
                                  m.priority === 'alta'
                                    ? 'text-[#B91C1C] font-medium'
                                    : m.priority === 'media'
                                      ? 'text-[#B45309] font-medium'
                                      : 'text-slate-600'
                                }
                              >
                                {m.priority === 'alta'
                                  ? 'alta'
                                  : m.priority === 'baixa'
                                    ? 'baixa'
                                    : 'média'}
                              </span>
                              {m.calendarEventId && (
                                <span className="text-[#15803D]">
                                  {' · '}No Google Calendar
                                </span>
                              )}
                            </p>
                            {m.notes && (
                              <p className="text-xs text-slate-600 pt-1 leading-relaxed">
                                {m.notes}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {!isDone ? (
                              <>
                                {m.status === 'pendente' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onChangeStatus(m, 'em_andamento')
                                    }
                                    className="px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-100 whitespace-nowrap"
                                  >
                                    Iniciar
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onChangeStatus(m, 'concluida')}
                                  title="Concluir solicitação"
                                  className="p-2 text-[#15803D] hover:bg-emerald-50 rounded-md transition-colors"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                                {m.calendarEventId ? (
                                  <span
                                    title="Já adicionado ao Google Calendar"
                                    className="p-2 text-[#15803D]"
                                  >
                                    <CalendarCheck className="w-4 h-4" />
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => onAddToCalendar(m)}
                                    title="Adicionar ao Google Calendar"
                                    className="p-2 text-slate-600 hover:text-[#0F4C5C] hover:bg-slate-100 rounded-md transition-colors"
                                  >
                                    <CalendarPlus className="w-4 h-4" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    downloadCalendarIcs({
                                      title: `Movimentação: ${m.movementTitle}`,
                                      dateIso: m.requestedDate,
                                      location: m.court,
                                      description: [
                                        m.processNumber
                                          ? `Processo: ${m.processNumber}`
                                          : '',
                                        m.partyName
                                          ? `Cliente: ${m.partyName}`
                                          : '',
                                        m.notes,
                                      ]
                                        .filter(Boolean)
                                        .join('\n'),
                                    });
                                    onNotify(
                                      'Arquivo .ics baixado para adicionar à sua agenda.'
                                    );
                                  }}
                                  title="Baixar arquivo .ics"
                                  className="p-2 text-slate-400 hover:text-[#0F4C5C] hover:bg-slate-100 rounded-md transition-colors"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => startEdit(m)}
                                  title="Editar"
                                  className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onChangeStatus(m, 'pendente')}
                                title="Reabrir solicitação"
                                className="p-2 text-slate-500 hover:text-[#0F4C5C] hover:bg-slate-100 rounded-md transition-colors"
                              >
                                <RotateCcw className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDelete(m)}
                              title="Excluir"
                              className="p-2 text-slate-500 hover:text-[#B91C1C] hover:bg-red-50 rounded-md transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
