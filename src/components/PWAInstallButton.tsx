import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#0F4C5C] border border-[#0F4C5C]/30 bg-[#0F4C5C]/5 rounded-md hover:bg-[#0F4C5C]/10 transition-colors whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5" />
        Instalar no celular
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#0F4C5C] border border-[#0F4C5C]/30 bg-[#0F4C5C]/5 rounded-md hover:bg-[#0F4C5C]/10 transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          Instalar no iPhone
        </button>
        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
            <div className="w-full max-w-sm bg-white border border-slate-200 rounded-lg p-6">
              <h3 className="text-base font-semibold text-slate-900">
                Adicionar à tela de início
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                1. Toque no botão <strong>Compartilhar</strong> na barra do
                Safari.
                <br />
                2. Role para baixo e selecione{' '}
                <strong>Adicionar à Tela de Início</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] transition-colors"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
