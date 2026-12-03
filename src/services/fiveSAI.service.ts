import { ConfigurationService } from './configuration.service';
import type {
  AnalyzeFiveSRequest,
  AnalyzeFiveSResponse,
  ChecklistEvidenceAnalysisResult,
  ChecklistFindingItem,
  FiveSEvaluationSuggestion,
  FiveSRequirementInput,
  SingleEvidenceAnalysisResult,
} from '../../server/fiveSAnalyzer';

export type {
  AnalyzeFiveSRequest,
  AnalyzeFiveSResponse,
  ChecklistEvidenceAnalysisResult,
  ChecklistFindingItem,
  FiveSEvaluationSuggestion,
  FiveSRequirementInput,
  SingleEvidenceAnalysisResult,
};

function resolveCandidateEndpoints(): string[] {
  const configuredApiUrl = ConfigurationService.getConfig().apiUrl?.trim();
  const relativeEndpoint = '/api/5s/analyze-evidence';

  if (configuredApiUrl && /^https?:\/\//i.test(configuredApiUrl)) {
    const customEndpoint = `${configuredApiUrl.replace(/\/$/, '')}/api/5s/analyze-evidence`;
    if (typeof window !== 'undefined' && customEndpoint === `${window.location.origin}${relativeEndpoint}`) {
      return [relativeEndpoint];
    }
    return [customEndpoint, relativeEndpoint];
  }

  return [relativeEndpoint];
}

async function postAnalyzeRequest(
  endpoint: string,
  payload: AnalyzeFiveSRequest
): Promise<{
  ok: boolean;
  status: number;
  isJsonResponse: boolean;
  data: unknown;
}> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const rawText = await response.text();
  let data: unknown = null;
  let parsedAsJson = false;

  if (rawText) {
    try {
      data = JSON.parse(rawText);
      parsedAsJson = true;
    } catch {
      data = null;
    }
  }

  const isJsonResponse =
    parsedAsJson &&
    (!contentType || contentType.includes('application/json') || contentType.includes('+json'));

  return {
    ok: response.ok,
    status: response.status,
    isJsonResponse,
    data,
  };
}

function isValidAnalyzeResponse(data: unknown): data is AnalyzeFiveSResponse {
  if (!data || typeof data !== 'object') return false;
  const mode = (data as { mode?: unknown }).mode;
  return mode === 'single' || mode === 'checklist';
}

export async function analyzeFiveSEvidenceClient(
  payload: AnalyzeFiveSRequest
): Promise<AnalyzeFiveSResponse> {
  const endpoints = resolveCandidateEndpoints();
  let lastError: Error | null = null;

  for (let i = 0; i < endpoints.length; i++) {
    const endpoint = endpoints[i];
    const hasFallback = i < endpoints.length - 1;

    try {
      const res = await postAnalyzeRequest(endpoint, payload);

      if (!res.ok) {
        const msg =
          res.data && typeof res.data === 'object' && typeof (res.data as { error?: unknown }).error === 'string'
            ? (res.data as { error: string }).error
            : `Erro ao analisar evidência (HTTP ${res.status}).`;

        if (hasFallback && (res.status === 404 || !res.isJsonResponse)) {
          lastError = new Error(msg);
          continue;
        }
        throw new Error(msg);
      }

      if (!res.isJsonResponse || !isValidAnalyzeResponse(res.data)) {
        const invalidMsg =
          'A rota de análise de IA retornou uma resposta inválida (não JSON). Recarregue a página ou aguarde alguns segundos e tente novamente.';
        if (hasFallback) {
          lastError = new Error(invalidMsg);
          continue;
        }
        throw new Error(invalidMsg);
      }

      return res.data;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error('Falha de comunicação com o servidor de análise.');
      if (!hasFallback) {
        throw lastError;
      }
    }
  }

  throw lastError || new Error('Não foi possível concluir a análise da imagem.');
}
