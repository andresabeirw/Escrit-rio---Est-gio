import React, { useState } from 'react';
import { Calendar, FileSpreadsheet, Mail, MessageSquare } from 'lucide-react';

interface Props {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export const SignedOutLanding: React.FC<Props> = ({
  onSignIn,
  isSigningIn,
  notice,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#0F172A] flex flex-col">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-[#0F4C5C] whitespace-nowrap shrink-0 font-[var(--font-display)]">
            Pauta
          </span>
          <span className="hidden sm:inline text-xs text-slate-500 whitespace-nowrap shrink-0">
            Assistente pessoal e de prazos
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center">
        <div className="max-w-6xl mx-auto w-full px-6 py-12 lg:py-16 grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <section className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#0F4C5C] tracking-wide">
              Planilha de prazos · Agenda · Resumo matinal
            </p>
            <h1 className="mt-3 text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold leading-[1.12] tracking-tight text-slate-900">
              Seus prazos, processos e agenda organizados antes do dia começar.
            </h1>
            <p className="mt-5 text-[15px] leading-relaxed text-slate-600 max-w-xl">
              Conecte sua conta Google para ler sua planilha de prazos de
              manifestação no Google Sheets, acompanhar compromissos no Google
              Calendar, destacar intimações no Gmail e enviar alertas e resumos
              matinais para o seu WhatsApp e celular.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-4">
              <button
                type="button"
                className="gsi-material-button"
                onClick={onSignIn}
                disabled={isSigningIn}
              >
                <span className="gsi-material-button-icon">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    style={{ display: 'block', width: 18, height: 18 }}
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </span>
                <span>
                  {isSigningIn ? 'Conectando...' : 'Sign in with Google'}
                </span>
              </button>
              <span className="text-xs text-slate-500">
                Acesso somente com sua permissão.
              </span>
            </div>

            {notice && (
              <p
                role="alert"
                className="mt-4 text-sm text-[#B91C1C] bg-red-50 border border-red-200 rounded-md px-4 py-2.5"
              >
                {notice}
              </p>
            )}

            <div className="mt-10 pt-8 border-t border-slate-200 grid sm:grid-cols-2 gap-5 text-sm">
              <div className="flex items-start gap-3">
                <FileSpreadsheet className="w-4 h-4 text-[#0F4C5C] mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium text-slate-900">
                    Google Sheets e Drive
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Lê sua planilha de prazos de manifestação em tempo real.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Calendar className="w-4 h-4 text-[#0F4C5C] mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium text-slate-900">Google Calendar</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Exibe compromissos e cria lembretes de prazos e processos.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#0F4C5C] mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium text-slate-900">Gmail</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Destaca e-mails jurídicos e envia alertas diários para você.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MessageSquare className="w-4 h-4 text-[#0F4C5C] mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium text-slate-900">
                    WhatsApp e celular
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Gera resumo matinal pronto e alertas no navegador/PWA.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="lg:col-span-6 flex">
            <div className="w-full rounded-lg overflow-hidden border border-slate-200 bg-slate-200 relative min-h-[300px] lg:min-h-[480px]">
              {!imgFailed ? (
                <img
                  src="/src/assets/images/pauta_landing_desk_1798421539387.jpg"
                  alt="Mesa de trabalho organizada sob luz natural da manhã"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#0F4C5C] to-slate-800 flex items-center justify-center p-10 text-white">
                  <div className="text-center space-y-2">
                    <p className="text-2xl font-semibold">Pauta</p>
                    <p className="text-sm text-white/80">
                      Organização diária para prazos e processos
                    </p>
                  </div>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/75 via-slate-950/35 to-transparent p-6 text-white">
                <p className="text-sm font-medium">
                  Central única para o seu expediente
                </p>
                <p className="text-xs text-white/80 mt-1">
                  Após conectar, o painel carrega automaticamente sua planilha,
                  agenda e e-mails reais.
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
