import React, { useState } from 'react';
import { X } from 'lucide-react';
import { ConfirmDialogState } from '../types';

interface Props {
  dialog: ConfirmDialogState | null;
  onClose: () => void;
}

export const ConfirmModal: React.FC<Props> = ({ dialog, onClose }) => {
  const [busy, setBusy] = useState(false);

  if (!dialog) return null;

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await dialog.onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <h2
            id="confirm-dialog-title"
            className="text-lg font-semibold text-slate-900 leading-snug"
          >
            {dialog.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Fechar"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="mt-3 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
          {dialog.description}
        </p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={busy}
            className={`px-4 py-2 text-sm font-medium text-white rounded-md transition-colors whitespace-nowrap disabled:opacity-60 ${
              dialog.danger
                ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                : 'bg-[#0F4C5C] hover:bg-[#0B3A47]'
            }`}
          >
            {busy ? 'Processando...' : dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
