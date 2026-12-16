/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Camera,
  SwitchCamera,
  X,
  Check,
  RefreshCw,
  Upload,
  Sparkles,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Images
} from 'lucide-react';
import type { Requisito5S } from '../../types/fiveS';
import { compressImage } from '../../utils/imageCompressor';
import {
  analyzeFiveSEvidenceClient,
  type ChecklistEvidenceAnalysisResult,
  type FiveSEvaluationSuggestion
} from '../../services/fiveSAI.service';

export interface SmartCaptureEditableFinding {
  requisitoId: string;
  requisitoCodigo: string;
  requisitoNome: string;
  avaliacao: FiveSEvaluationSuggestion;
  observacao: string;
  acaoSugerida: string;
  confianca: 'Alta' | 'Média' | 'Baixa';
  selected: boolean;
}

export interface SmartCaptureExistingPhoto {
  id: string;
  reqId: string;
  reqCode: string;
  reqName: string;
  legend: string;
  url: string;
  photoIndex?: number;
}

interface FiveSSmartCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  sectorName: string;
  requirements: Requisito5S[];
  existingAuditPhotos?: SmartCaptureExistingPhoto[];
  resolveImageUrl?: (url: string) => Promise<string>;
  onApplyFindings: (payload: {
    photoBase64: string;
    legend: string;
    attachPhotoToSelected: boolean;
    sourcePhoto?: {
      reqId: string;
      index: number;
    };
    findings: {
      requisitoId: string;
      avaliacao: FiveSEvaluationSuggestion;
      observacao: string;
      acaoSugerida?: string;
    }[];
  }) => void;
}

export const FiveSSmartCaptureModal: React.FC<FiveSSmartCaptureModalProps> = ({
  isOpen,
  onClose,
  sectorName,
  requirements,
  existingAuditPhotos = [],
  resolveImageUrl,
  onApplyFindings
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [isLoadingExistingPhoto, setIsLoadingExistingPhoto] = useState<boolean>(false);

  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [analysisSummary, setAnalysisSummary] = useState<string>('');
  const [legend, setLegend] = useState<string>('Evidência 5S analisada por IA');
  const [findings, setFindings] = useState<SmartCaptureEditableFinding[]>([]);
  const [hasAnalyzed, setHasAnalyzed] = useState<boolean>(false);
  const [attachPhotoToSelected, setAttachPhotoToSelected] = useState<boolean>(true);
  const [selectedExistingSource, setSelectedExistingSource] = useState<{ reqId: string; index: number } | null>(null);

  const resetAnalysis = () => {
    setIsAnalyzing(false);
    setAiError(null);
    setAnalysisSummary('');
    setLegend('Evidência 5S analisada por IA');
    setFindings([]);
    setHasAnalyzed(false);
    setAttachPhotoToSelected(true);
    setSelectedExistingSource(null);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setCapturedPhoto(null);
      setCameraError(null);
      setIsLoadingExistingPhoto(false);
      resetAnalysis();
      return;
    }

    setCapturedPhoto(null);
    setIsLoadingExistingPhoto(false);
    resetAnalysis();
    startCamera();

    return () => {
      stopCamera();
    };
  }, [isOpen, facingMode]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        try {
          track.stop();
        } catch {}
      });
      streamRef.current = null;
    }
  };

  const startCamera = async () => {
    stopCamera();
    setIsInitializing(true);
    setCameraError(null);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Seu navegador ou ambiente não suporta acesso direto à câmera.");
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: false
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play().catch(() => {});
        };
      }
      setIsInitializing(false);
    } catch (err: any) {
      setCameraError(
        err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError'
          ? "Permissão de câmera negada. Permita o acesso ou selecione uma imagem do dispositivo."
          : "Câmera não detectada. Você pode enviar uma foto da galeria ou do computador."
      );
      setIsInitializing(false);
    }
  };

  const handleTakeSnapshot = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (facingMode === 'user') {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(video, 0, 0, width, height);
    const rawDataUrl = canvas.toDataURL('image/jpeg', 0.85);

    resetAnalysis();
    try {
      const compressed = await compressImage(rawDataUrl, 1200, 1200, 0.75);
      setCapturedPhoto(compressed);
      stopCamera();
    } catch {
      setCapturedPhoto(rawDataUrl);
      stopCamera();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    resetAnalysis();
    try {
      const compressed = await compressImage(file, 1200, 1200, 0.75);
      setCapturedPhoto(compressed);
      stopCamera();
    } catch (err) {
      console.error("Erro ao comprimir foto:", err);
    } finally {
      e.target.value = '';
    }
  };

  const handleRetake = () => {
    setCapturedPhoto(null);
    resetAnalysis();
    startCamera();
  };

  const handleSelectExistingPhoto = async (photo: SmartCaptureExistingPhoto) => {
    resetAnalysis();
    setIsLoadingExistingPhoto(true);
    try {
      const resolved = resolveImageUrl ? await resolveImageUrl(photo.url) : photo.url;
      stopCamera();
      setCapturedPhoto(resolved);
      setLegend(photo.legend || 'Evidência 5S analisada por IA');
      setAttachPhotoToSelected(false);
      setSelectedExistingSource({
        reqId: photo.reqId,
        index: photo.photoIndex ?? 0
      });
    } catch (err: any) {
      setAiError(err?.message || 'Não foi possível carregar a foto anexada para análise.');
    } finally {
      setIsLoadingExistingPhoto(false);
    }
  };

  const handleRunChecklistAnalysis = async () => {
    if (!capturedPhoto || requirements.length === 0) return;
    setIsAnalyzing(true);
    setAiError(null);

    try {
      const res = await analyzeFiveSEvidenceClient({
        mode: 'checklist',
        imageBase64: capturedPhoto,
        sectorName,
        requirements: requirements.map(r => ({
          id: r.id,
          codigo: r.codigo,
          nome: r.nome,
          descricao: r.descricao,
          sensoId: r.sensoId
        }))
      });

      if (res?.mode === 'checklist') {
        const result = res as ChecklistEvidenceAnalysisResult;
        setAnalysisSummary(result.resumoGeral);
        setLegend(result.legendaFoto || 'Evidência 5S analisada por IA');
        setFindings(
          (Array.isArray(result.apontamentos) ? result.apontamentos : []).map(item => ({
            ...item,
            selected: true
          }))
        );
        setHasAnalyzed(true);
      } else {
        throw new Error('O servidor retornou uma resposta inesperada para a análise do checklist.');
      }
    } catch (err: any) {
      setAiError(err?.message || "Erro ao analisar a imagem com IA.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleApply = () => {
    if (!capturedPhoto) return;
    const selectedFindings = findings
      .filter(f => f.selected)
      .map(f => ({
        requisitoId: f.requisitoId,
        avaliacao: f.avaliacao,
        observacao: f.observacao.trim(),
        ...(f.avaliacao !== 'Atende Totalmente' && f.acaoSugerida?.trim()
          ? { acaoSugerida: f.acaoSugerida.trim() }
          : {})
      }));

    if (selectedFindings.length === 0) return;

    onApplyFindings({
      photoBase64: capturedPhoto,
      legend: legend.trim() || 'Evidência 5S analisada por IA',
      attachPhotoToSelected,
      ...(selectedExistingSource ? { sourcePhoto: selectedExistingSource } : {}),
      findings: selectedFindings
    });
    onClose();
  };

  if (!isOpen) return null;

  const selectedCount = findings.filter(f => f.selected).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full overflow-hidden border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-[#0B3A63] text-white px-4 py-3 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2 min-w-0">
            <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider truncate">
                Captura Rápida Inteligente 5S
              </h3>
              <p className="text-[10px] text-slate-200 truncate">
                Setor: {sectorName} · {requirements.length} requisitos ativos no checklist
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/10 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Camera / Image Preview */}
          <div className="relative bg-black rounded-xl overflow-hidden min-h-[240px] flex items-center justify-center border border-slate-200 dark:border-slate-800">
            {isLoadingExistingPhoto ? (
              <div className="flex flex-col items-center justify-center text-white space-y-2 p-6">
                <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
                <span className="text-xs font-bold text-slate-300">Carregando foto da auditoria...</span>
              </div>
            ) : capturedPhoto ? (
              <div className="relative w-full flex items-center justify-center bg-slate-950">
                <img
                  src={capturedPhoto}
                  alt="Foto para análise 5S"
                  className="max-h-[280px] w-full object-contain"
                />
                <button
                  type="button"
                  onClick={handleRetake}
                  className="absolute top-3 right-3 bg-slate-900/85 hover:bg-slate-800 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg border border-white/15 flex items-center gap-1.5 shadow cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Trocar Foto</span>
                </button>
              </div>
            ) : (
              <>
                {isInitializing && !cameraError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black text-white space-y-2 z-10">
                    <RefreshCw className="w-8 h-8 text-amber-400 animate-spin" />
                    <span className="text-xs font-bold text-slate-300">Conectando câmera...</span>
                  </div>
                )}

                {cameraError ? (
                  <div className="p-6 text-center text-white space-y-3 max-w-sm">
                    <div className="w-11 h-11 bg-amber-500/20 text-amber-400 rounded-full flex items-center justify-center mx-auto">
                      <AlertCircle className="w-5 h-5" />
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{cameraError}</p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs px-4 py-2 rounded-xl transition-all shadow flex items-center justify-center space-x-2 mx-auto cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Selecionar Foto do Dispositivo</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover min-h-[240px] max-h-[300px]"
                    />
                    <div className="absolute top-3 left-3 bg-red-600/90 text-white text-[10px] font-black uppercase px-2 py-0.5 rounded-full flex items-center space-x-1.5 shadow">
                      <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                      <span>Câmera ao Vivo</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFacingMode(prev => (prev === 'environment' ? 'user' : 'environment'))}
                      className="absolute top-3 right-3 bg-black/60 hover:bg-black/80 text-white p-2 rounded-full border border-white/20 cursor-pointer"
                      title="Alternar Câmera"
                    >
                      <SwitchCamera className="w-4 h-4" />
                    </button>
                  </>
                )}
              </>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {/* Camera capture buttons before photo */}
          {!capturedPhoto && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-2.5 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Galeria / Arquivo</span>
                </button>
                <button
                  type="button"
                  onClick={handleTakeSnapshot}
                  disabled={Boolean(cameraError) || isInitializing}
                  className="flex-1 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-xs px-4 py-2.5 rounded-xl shadow flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Capturar Foto para Análise</span>
                </button>
              </div>

              {existingAuditPhotos.length > 0 && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase text-slate-500 flex items-center gap-1.5">
                      <Images className="w-3.5 h-3.5 text-indigo-500" />
                      <span>Ou analisar foto já anexada na auditoria ({existingAuditPhotos.length})</span>
                    </span>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {existingAuditPhotos.map(photo => (
                      <button
                        key={photo.id}
                        type="button"
                        disabled={isLoadingExistingPhoto}
                        onClick={() => void handleSelectExistingPhoto(photo)}
                        className="group relative w-24 shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden hover:border-indigo-500 transition-all text-left cursor-pointer disabled:opacity-50"
                        title={`${photo.reqCode} - ${photo.legend}`}
                      >
                        <div className="h-14 w-full bg-slate-900 flex items-center justify-center overflow-hidden">
                          {photo.url.startsWith('data:image/') ? (
                            <img
                              src={photo.url}
                              alt={photo.legend}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                          ) : (
                            <Camera className="w-5 h-5 text-slate-400" />
                          )}
                        </div>
                        <div className="p-1.5">
                          <span className="block font-mono text-[9px] font-black text-indigo-600 dark:text-indigo-400 truncate">
                            {photo.reqCode}
                          </span>
                          <span className="block text-[9px] text-slate-500 dark:text-slate-400 truncate">
                            {photo.legend}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Analyze Trigger */}
          {capturedPhoto && !hasAnalyzed && (
            <button
              type="button"
              onClick={handleRunChecklistAnalysis}
              disabled={isAnalyzing || requirements.length === 0}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-black text-xs px-4 py-3 rounded-xl shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Identificando itens e desvios do checklist 5S ({requirements.length} critérios)...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>Identificar Itens do Checklist com IA</span>
                </>
              )}
            </button>
          )}

          {aiError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">Não foi possível concluir a análise</p>
                  <p>{aiError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRunChecklistAnalysis}
                disabled={isAnalyzing}
                className="shrink-0 px-2.5 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 dark:bg-rose-900/60 dark:hover:bg-rose-900 text-rose-800 dark:text-rose-200 font-bold text-[11px] flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${isAnalyzing ? 'animate-spin' : ''}`} />
                <span>Tentar Novamente</span>
              </button>
            </div>
          )}

          {/* Results Review */}
          {hasAnalyzed && (
            <div className="space-y-3">
              {analysisSummary && (
                <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/50 space-y-1">
                  <span className="text-[10px] font-black uppercase text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Diagnóstico Geral da Cena</span>
                  </span>
                  <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">{analysisSummary}</p>
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-[10px] font-black text-slate-400 uppercase">
                  Legenda da Evidência
                </label>
                <input
                  type="text"
                  value={legend}
                  onChange={(e) => setLegend(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-slate-500">
                    Apontamentos Identificados ({findings.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleRunChecklistAnalysis}
                    disabled={isAnalyzing}
                    className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${isAnalyzing ? 'animate-spin' : ''}`} />
                    <span>Reanalisar</span>
                  </button>
                </div>

                {findings.length === 0 ? (
                  <p className="text-xs text-slate-500 italic bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                    A IA não encontrou evidências suficientemente claras para vincular a um requisito específico. Tente fotografar mais de perto ou escolha o item manualmente.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {findings.map((finding, idx) => (
                      <div
                        key={finding.requisitoId}
                        className={`p-3 rounded-xl border transition-all space-y-2 ${
                          finding.selected
                            ? 'bg-white dark:bg-slate-900 border-indigo-200 dark:border-indigo-800 shadow-2xs'
                            : 'bg-slate-50/60 dark:bg-slate-950/40 border-slate-200 dark:border-slate-800 opacity-65'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <label className="flex items-start gap-2 cursor-pointer flex-1 min-w-0">
                            <input
                              type="checkbox"
                              checked={finding.selected}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setFindings(prev =>
                                  prev.map((it, i) => (i === idx ? { ...it, selected: checked } : it))
                                );
                              }}
                              className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                                  {finding.requisitoCodigo}
                                </span>
                                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                                  {finding.requisitoNome}
                                </span>
                                <span className="text-[10px] text-slate-400">· Confiança {finding.confianca}</span>
                              </div>
                            </div>
                          </label>

                          <select
                            value={finding.avaliacao}
                            onChange={(e) => {
                              const nextEval = e.target.value as FiveSEvaluationSuggestion;
                              setFindings(prev =>
                                prev.map((it, i) => (i === idx ? { ...it, avaliacao: nextEval } : it))
                              );
                            }}
                            className={`text-[10px] font-bold rounded-lg px-2 py-1 border cursor-pointer shrink-0 ${
                              finding.avaliacao === 'Atende Totalmente'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                : finding.avaliacao === 'Atende Parcialmente'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                                  : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                            }`}
                          >
                            <option value="Atende Totalmente">Atende Totalmente</option>
                            <option value="Atende Parcialmente">Atende Parcialmente</option>
                            <option value="Não Atende">Não Atende</option>
                          </select>
                        </div>

                        <textarea
                          rows={2}
                          value={finding.observacao}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFindings(prev =>
                              prev.map((it, i) => (i === idx ? { ...it, observacao: val } : it))
                            );
                          }}
                          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] leading-relaxed"
                        />

                        {finding.acaoSugerida && finding.avaliacao !== 'Atende Totalmente' && (
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            <strong className="text-slate-600 dark:text-slate-300">Sugestão corretiva:</strong> {finding.acaoSugerida}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {findings.length > 0 && (
                  <label className="flex items-center gap-2 pt-1 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={attachPhotoToSelected}
                      onChange={(e) => setAttachPhotoToSelected(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Anexar esta foto como evidência nos itens selecionados</span>
                  </label>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancelar
          </button>
          {hasAnalyzed && findings.length > 0 && (
            <button
              type="button"
              onClick={handleApply}
              disabled={selectedCount === 0}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Aplicar ao Checklist ({selectedCount})</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
