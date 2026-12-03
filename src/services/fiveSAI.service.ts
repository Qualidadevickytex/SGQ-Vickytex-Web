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

function resolveAnalyzeEndpoint(): string {
  const configuredApiUrl = ConfigurationService.getConfig().apiUrl?.trim();
  if (configuredApiUrl && /^https?:\/\//i.test(configuredApiUrl)) {
    return `${configuredApiUrl.replace(/\/$/, '')}/api/5s/analyze-evidence`;
  }
  return '/api/5s/analyze-evidence';
}

export async function analyzeFiveSEvidenceClient(
  payload: AnalyzeFiveSRequest
): Promise<AnalyzeFiveSResponse> {
  const endpoint = resolveAnalyzeEndpoint();
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const msg =
      data && typeof data === 'object' && typeof data.error === 'string'
        ? data.error
        : `Erro ao analisar evidência (${response.status}).`;
    throw new Error(msg);
  }

  return data as AnalyzeFiveSResponse;
}
