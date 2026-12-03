import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export type FiveSEvaluationSuggestion =
  | 'Atende Totalmente'
  | 'Atende Parcialmente'
  | 'Não Atende';

export interface FiveSRequirementInput {
  id: string;
  codigo: string;
  nome: string;
  descricao: string;
  sensoId?: string;
}

export interface AnalyzeFiveSRequest {
  mode: 'single' | 'checklist';
  imageBase64: string;
  sectorName?: string;
  requirements: FiveSRequirementInput[];
}

export interface SingleEvidenceAnalysisResult {
  mode: 'single';
  avaliacao: FiveSEvaluationSuggestion;
  legenda: string;
  observacao: string;
  acaoSugerida: string;
  confianca: 'Alta' | 'Média' | 'Baixa';
  resumoVisual: string;
}

export interface ChecklistFindingItem {
  requisitoId: string;
  requisitoCodigo: string;
  requisitoNome: string;
  avaliacao: FiveSEvaluationSuggestion;
  observacao: string;
  acaoSugerida: string;
  confianca: 'Alta' | 'Média' | 'Baixa';
}

export interface ChecklistEvidenceAnalysisResult {
  mode: 'checklist';
  resumoGeral: string;
  legendaFoto: string;
  apontamentos: ChecklistFindingItem[];
}

export type AnalyzeFiveSResponse =
  | SingleEvidenceAnalysisResult
  | ChecklistEvidenceAnalysisResult;

export class AnalyzerHttpError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BASE64_BYTES = 8 * 1024 * 1024;
const ALLOWED_EVALUATIONS = new Set<FiveSEvaluationSuggestion>([
  'Atende Totalmente',
  'Atende Parcialmente',
  'Não Atende',
]);

function parseImagePayload(rawInput: unknown): { mimeType: string; data: string } {
  if (typeof rawInput !== 'string' || !rawInput.trim()) {
    throw new AnalyzerHttpError(400, 'Imagem inválida ou não informada.');
  }

  const trimmed = rawInput.trim();
  if (trimmed.length > MAX_IMAGE_BASE64_BYTES) {
    throw new AnalyzerHttpError(413, 'A imagem enviada excede o limite máximo permitido (8 MB).');
  }

  const dataUrlMatch = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\r\n]+)$/.exec(trimmed);
  if (!dataUrlMatch) {
    throw new AnalyzerHttpError(400, 'Formato de imagem inválido. Utilize JPEG, PNG ou WebP.');
  }

  let mimeType = dataUrlMatch[1].toLowerCase();
  if (mimeType === 'image/jpg') {
    mimeType = 'image/jpeg';
  }
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    throw new AnalyzerHttpError(400, 'Tipo de imagem não suportado. Utilize JPEG, PNG ou WebP.');
  }

  const base64Data = dataUrlMatch[2].replace(/[\r\n]/g, '');
  if (!base64Data) {
    throw new AnalyzerHttpError(400, 'Conteúdo da imagem vazio.');
  }

  return { mimeType, data: base64Data };
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeRequirements(rawList: unknown): FiveSRequirementInput[] {
  if (!Array.isArray(rawList) || rawList.length === 0) {
    throw new AnalyzerHttpError(400, 'Lista de requisitos do checklist 5S é obrigatória.');
  }

  const cleaned: FiveSRequirementInput[] = [];
  for (const item of rawList.slice(0, 60)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = sanitizeText(obj.id, 120);
    const codigo = sanitizeText(obj.codigo, 40);
    const nome = sanitizeText(obj.nome, 160);
    const descricao = sanitizeText(obj.descricao, 400);
    const sensoId = sanitizeText(obj.sensoId, 20);
    if (id && codigo && (nome || descricao)) {
      cleaned.push({ id, codigo, nome, descricao, sensoId });
    }
  }

  if (cleaned.length === 0) {
    throw new AnalyzerHttpError(400, 'Nenhum requisito válido foi informado para análise.');
  }

  return cleaned;
}

function normalizeEvaluation(val: unknown): FiveSEvaluationSuggestion {
  if (typeof val === 'string' && ALLOWED_EVALUATIONS.has(val as FiveSEvaluationSuggestion)) {
    return val as FiveSEvaluationSuggestion;
  }
  return 'Atende Parcialmente';
}

function normalizeConfidence(val: unknown): 'Alta' | 'Média' | 'Baixa' {
  if (val === 'Alta' || val === 'Média' || val === 'Baixa') {
    return val;
  }
  return 'Média';
}

function isTransientModelError(err: unknown): boolean {
  const errObj = err as { status?: number; code?: number; message?: string } | undefined;
  const status = errObj?.status || errObj?.code;
  const msg = String(errObj?.message || err || '');
  return (
    status === 503 ||
    status === 500 ||
    status === 429 ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('high demand') ||
    msg.includes('INTERNAL')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function generateStructuredAnalysis(
  ai: GoogleGenAI,
  params: {
    parts: Array<{ inlineData: { mimeType: string; data: string } } | { text: string }>;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  }
): Promise<Record<string, unknown>> {
  const attempts: Array<{ model: string; useThinkingLow: boolean; delayMs: number }> = [
    { model: 'gemini-4-hydrogen', useThinkingLow: true, delayMs: 0 },
    { model: 'gemini-3.1-flash-lite', useThinkingLow: false, delayMs: 400 },
  ];

  let lastErr: unknown;

  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }

    try {
      const config: Record<string, unknown> = {
        systemInstruction: params.systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: params.responseSchema,
      };
      if (attempt.useThinkingLow) {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }

      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: { parts: params.parts },
        config,
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new AnalyzerHttpError(500, 'A IA retornou uma resposta vazia. Tente novamente.');
      }

      const parsed = JSON.parse(rawText);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new AnalyzerHttpError(500, 'A IA retornou um formato inesperado. Tente novamente.');
      }

      return parsed as Record<string, unknown>;
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      console.warn(`[5S AI Analyzer] Attempt with model "${attempt.model}" failed:`, errMsg.slice(0, 300));
      lastErr = err;
      if (!isTransientModelError(err)) {
        throw err;
      }
    }
  }

  throw lastErr;
}

function mapGeminiError(err: unknown): AnalyzerHttpError {
  if (err instanceof AnalyzerHttpError) {
    return err;
  }

  const errObj = err as { status?: number; code?: number; message?: string } | undefined;
  const msg = String(errObj?.message || err || 'Erro ao processar imagem com a IA.');
  const status = errObj?.status || errObj?.code;

  if (status === 403 || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID') || (status === 400 && msg.includes('API key'))) {
    return new AnalyzerHttpError(500, 'Chave GEMINI_API_KEY inválida ou sem permissão no servidor.');
  }
  if (status === 503 || msg.includes('UNAVAILABLE') || msg.includes('high demand')) {
    return new AnalyzerHttpError(429, 'O serviço de análise visual está temporariamente congestionado. Aguarde alguns segundos e tente novamente.');
  }
  if (status === 429 || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('quota')) {
    return new AnalyzerHttpError(
      429,
      'Cota temporária da chave gratuita da IA atingida. Aguarde alguns instantes, vincule uma chave com faturamento ativo nas configurações de segredos do ambiente ou teste pelo deploy no Netlify com sua chave própria.'
    );
  }
  if (status === 404 || msg.includes('NOT_FOUND')) {
    return new AnalyzerHttpError(500, 'Modelo de análise visual indisponível no momento.');
  }

  return new AnalyzerHttpError(500, `Falha na análise inteligente da imagem: ${msg.slice(0, 180)}`);
}

export async function analyzeFiveSEvidence(rawBody: unknown): Promise<AnalyzeFiveSResponse> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AnalyzerHttpError(
      500,
      'A variável GEMINI_API_KEY não está configurada no servidor. Configure-a no painel de variáveis de ambiente para habilitar a análise por IA.'
    );
  }

  if (!rawBody || typeof rawBody !== 'object') {
    throw new AnalyzerHttpError(400, 'Corpo da requisição inválido.');
  }

  const body = rawBody as Record<string, unknown>;
  const mode = body.mode === 'checklist' ? 'checklist' : body.mode === 'single' ? 'single' : null;
  if (!mode) {
    throw new AnalyzerHttpError(400, 'Modo de análise inválido. Use "single" ou "checklist".');
  }

  const { mimeType, data } = parseImagePayload(body.imageBase64);
  const sectorName = sanitizeText(body.sectorName, 120) || 'Setor Industrial/Corporativo';
  const requirements = sanitizeRequirements(body.requirements);

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const imagePart = {
    inlineData: {
      mimeType,
      data,
    },
  };

  if (mode === 'single') {
    const req = requirements[0];
    const prompt = [
      `Setor auditado: ${sectorName}.`,
      `Requisito 5S avaliado:`,
      `- Código: ${req.codigo}`,
      `- Título: ${req.nome}`,
      `- Critério: ${req.descricao}`,
      ``,
      `Analise a foto enviada exclusivamente sob a ótica deste requisito 5S.`,
      `Classifique em "Atende Totalmente", "Atende Parcialmente" ou "Não Atende" (escolha apenas um desses três valores exatos).`,
      `Descreva de forma objetiva e técnica os elementos reais visíveis na cena.`,
      `Se houver desvio ("Atende Parcialmente" ou "Não Atende"), proponha uma ação corretiva prática e objetiva; se estiver "Atende Totalmente", retorne acaoSugerida vazia ("").`,
    ].join('\n');

    try {
      const parsed = await generateStructuredAnalysis(ai, {
        parts: [imagePart, { text: prompt }],
        systemInstruction:
          'Você é um auditor líder especialista no Programa 5S (Seiri, Seiton, Seiso, Seiketsu e Shitsuke) em ambiente fabril e administrativo têxtil. Seja objetivo, preciso, fiel ao que aparece na imagem e responda sempre em português do Brasil.',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            avaliacao: {
              type: Type.STRING,
              description: 'Valor exato: "Atende Totalmente", "Atende Parcialmente" ou "Não Atende".',
            },
            legenda: {
              type: Type.STRING,
              description: 'Legenda curta para a foto de evidência (máximo 90 caracteres).',
            },
            observacao: {
              type: Type.STRING,
              description: 'Descrição objetiva do que foi constatado na foto em relação ao critério avaliado.',
            },
            acaoSugerida: {
              type: Type.STRING,
              description: 'Ação corretiva sugerida caso exista desvio, ou string vazia se conforme.',
            },
            confianca: {
              type: Type.STRING,
              description: 'Grau de confiança da análise visual: "Alta", "Média" ou "Baixa".',
            },
            resumoVisual: {
              type: Type.STRING,
              description: 'Resumo curto em 1 frase dos elementos identificados na imagem.',
            },
          },
          required: ['avaliacao', 'legenda', 'observacao', 'acaoSugerida', 'confianca', 'resumoVisual'],
        },
      });

      const avaliacao = normalizeEvaluation(parsed.avaliacao);
      return {
        mode: 'single',
        avaliacao,
        legenda: sanitizeText(parsed.legenda, 110) || `Evidência ${req.codigo}`,
        observacao: sanitizeText(parsed.observacao, 500) || 'Análise visual concluída.',
        acaoSugerida: avaliacao === 'Atende Totalmente' ? '' : sanitizeText(parsed.acaoSugerida, 300),
        confianca: normalizeConfidence(parsed.confianca),
        resumoVisual: sanitizeText(parsed.resumoVisual, 220),
      };
    } catch (err) {
      throw mapGeminiError(err);
    }
  }

  // mode === 'checklist' (Captura Rápida)
  const reqListText = requirements
    .map(r => `- [${r.codigo}] ${r.nome}: ${r.descricao}`)
    .join('\n');

  const prompt = [
    `Setor auditado: ${sectorName}.`,
    `Requisitos 5S ativos aplicáveis a este setor:`,
    reqListText,
    ``,
    `Analise a foto geral do ambiente acima e identifique os requisitos do checklist acima que possuem evidência visual clara na imagem.`,
    `Priorize listar eventuais desvios ("Não Atende" ou "Atende Parcialmente") visíveis na cena.`,
    `Se o ambiente mostrado estiver claramente organizado e conforme, retorne de 1 a 3 requisitos principais diretamente verificáveis como "Atende Totalmente".`,
    `Retorne no máximo 8 apontamentos, utilizando EXCLUSIVAMENTE códigos exatos presentes na lista acima (campo requisitoCodigo).`,
  ].join('\n');

  try {
    const parsed = await generateStructuredAnalysis(ai, {
      parts: [imagePart, { text: prompt }],
      systemInstruction:
        'Você é um auditor líder especialista no Programa 5S em ambiente industrial e administrativo. Nunca invente códigos de requisitos fora da lista fornecida e nunca invente objetos que não estejam visíveis na foto. Responda sempre em português do Brasil.',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          resumoGeral: {
            type: Type.STRING,
            description: 'Resumo objetivo em 1 a 2 frases do estado geral observado na foto.',
          },
          legendaFoto: {
            type: Type.STRING,
            description: 'Legenda curta e descritiva para a foto capturada (máximo 90 caracteres).',
          },
          apontamentos: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                requisitoCodigo: {
                  type: Type.STRING,
                  description: 'Código exato do requisito da lista informada (ex: S1.1).',
                },
                avaliacao: {
                  type: Type.STRING,
                  description: 'Valor exato: "Atende Totalmente", "Atende Parcialmente" ou "Não Atende".',
                },
                observacao: {
                  type: Type.STRING,
                  description: 'Descrição objetiva do desvio ou conformidade constatada na foto.',
                },
                acaoSugerida: {
                  type: Type.STRING,
                  description: 'Sugestão prática de correção se houver desvio, ou vazio se Atende Totalmente.',
                },
                confianca: {
                  type: Type.STRING,
                  description: 'Grau de confiança: "Alta", "Média" ou "Baixa".',
                },
              },
              required: ['requisitoCodigo', 'avaliacao', 'observacao', 'acaoSugerida', 'confianca'],
            },
          },
        },
        required: ['resumoGeral', 'legendaFoto', 'apontamentos'],
      },
    });

    const reqByCode = new Map<string, FiveSRequirementInput>();
    requirements.forEach(r => reqByCode.set(r.codigo.trim().toUpperCase(), r));

    const rawApontamentos = Array.isArray(parsed.apontamentos) ? parsed.apontamentos : [];
    const seenReqIds = new Set<string>();
    const apontamentos: ChecklistFindingItem[] = [];

    for (const rawItem of rawApontamentos) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const item = rawItem as Record<string, unknown>;
      const codeKey = sanitizeText(item.requisitoCodigo, 40).toUpperCase();
      const matchedReq = reqByCode.get(codeKey);
      if (!matchedReq || seenReqIds.has(matchedReq.id)) continue;

      seenReqIds.add(matchedReq.id);
      const avaliacao = normalizeEvaluation(item.avaliacao);
      apontamentos.push({
        requisitoId: matchedReq.id,
        requisitoCodigo: matchedReq.codigo,
        requisitoNome: matchedReq.nome,
        avaliacao,
        observacao: sanitizeText(item.observacao, 450) || 'Constatado na análise visual da foto.',
        acaoSugerida: avaliacao === 'Atende Totalmente' ? '' : sanitizeText(item.acaoSugerida, 260),
        confianca: normalizeConfidence(item.confianca),
      });

      if (apontamentos.length >= 8) break;
    }

    return {
      mode: 'checklist',
      resumoGeral: sanitizeText(parsed.resumoGeral, 400) || 'Análise visual da evidência concluída.',
      legendaFoto: sanitizeText(parsed.legendaFoto, 110) || 'Evidência 5S analisada por IA',
      apontamentos,
    };
  } catch (err) {
    throw mapGeminiError(err);
  }
}
