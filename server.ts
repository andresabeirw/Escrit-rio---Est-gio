import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const app = express();
app.use(express.json({ limit: '512kb' }));

interface DeadlineItem {
  title: string;
  processNumber?: string;
  client?: string;
  dueDate: string;
  type?: string;
  status?: string;
  urgency: string;
}

interface MovementItem {
  movementTitle: string;
  processNumber?: string;
  partyName?: string;
  court?: string;
  requestedDate: string;
  priority: string;
  status: string;
}

interface TaskItem {
  title: string;
  category: string;
  scheduledDate: string;
  scheduledTime?: string;
  priority: string;
  completed: boolean;
}

interface EventItem {
  summary: string;
  startLabel: string;
  location?: string;
}

interface EmailItem {
  subject: string;
  from: string;
  date: string;
}

interface BriefingRequestBody {
  userName?: string;
  dateLabel?: string;
  deadlines?: DeadlineItem[];
  movements?: MovementItem[];
  tasks?: TaskItem[];
  events?: EventItem[];
  emails?: EmailItem[];
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post('/api/briefing/generate', async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'Chave da API Gemini não configurada no servidor.',
    });
    return;
  }

  const body = (req.body || {}) as BriefingRequestBody;
  const userName = typeof body.userName === 'string' ? body.userName.slice(0, 80) : 'você';
  const dateLabel = typeof body.dateLabel === 'string' ? body.dateLabel.slice(0, 40) : 'hoje';

  const deadlines = Array.isArray(body.deadlines) ? body.deadlines.slice(0, 40) : [];
  const movements = Array.isArray(body.movements) ? body.movements.slice(0, 40) : [];
  const tasks = Array.isArray(body.tasks) ? body.tasks.slice(0, 40) : [];
  const events = Array.isArray(body.events) ? body.events.slice(0, 25) : [];
  const emails = Array.isArray(body.emails) ? body.emails.slice(0, 15) : [];

  const contextPayload = {
    destinataria: userName,
    data: dateLabel,
    prazosDaPlanilha: deadlines,
    solicitacoesDeMovimentacao: movements,
    funcoesDoDia: tasks,
    compromissosAgenda: events,
    emailsRecentesRelevantes: emails,
  };

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'Você é um assistente pessoal e jurídico brasileiro, direto, organizado e cordial. ' +
        'Escreva sempre em português do Brasil natural. ' +
        'Gere resumos executivos baseados EXCLUSIVAMENTE nos dados fornecidos pelo usuário. ' +
        'Nunca invente números de processo, prazos, nomes de clientes ou horários que não estejam no JSON de entrada. ' +
        'No texto de WhatsApp, use formatação simples do WhatsApp (*negrito*, quebras de linha limpas, marcadores com "•" ou "-") e mantenha conciso e fácil de ler no celular. ' +
        'No texto de e-mail, seja claro, escaneável e objetivo. ' +
        'Na notificação push, limite pushTitle a 55 caracteres e pushBody a 140 caracteres.',
      input:
        'Monte o resumo matinal completo com base nestes dados reais de hoje:\n' +
        JSON.stringify(contextPayload, null, 2),
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            whatsappText: {
              type: 'string',
              description: 'Mensagem completa e escaneável formatada para envio no WhatsApp.',
            },
            emailSubject: {
              type: 'string',
              description: 'Assunto claro do e-mail de resumo diário.',
            },
            emailBody: {
              type: 'string',
              description: 'Corpo do e-mail em texto simples bem organizado em seções.',
            },
            pushTitle: {
              type: 'string',
              description: 'Título curto para notificação no celular (máx 55 caracteres).',
            },
            pushBody: {
              type: 'string',
              description: 'Texto curto da notificação com o principal prazo ou função (máx 140 caracteres).',
            },
            focusTips: {
              type: 'array',
              items: { type: 'string' },
              description: 'Até 3 orientações práticas curtas para priorizar o dia.',
            },
          },
          required: [
            'whatsappText',
            'emailSubject',
            'emailBody',
            'pushTitle',
            'pushBody',
            'focusTips',
          ],
        },
      },
      store: false,
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'Resposta vazia ao gerar o resumo matinal.' });
      return;
    }

    const parsed = JSON.parse(raw);
    res.json(parsed);
  } catch (err: unknown) {
    console.error('Erro ao gerar resumo matinal:', err);
    const message =
      err instanceof Error ? err.message : 'Falha inesperada ao gerar resumo matinal.';
    res.status(500).json({ error: message });
  }
});

async function start() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Pauta server running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
