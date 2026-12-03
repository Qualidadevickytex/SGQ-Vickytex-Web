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
  Loader2
} from 'lucide-react';
import { compressImage } from '../../utils/imageCompressor';
import {
  analyzeFiveSEvidenceClient,
  type FiveSEvaluationSuggestion,
  type FiveSRequirementInput,
  type SingleEvidenceAnalysisResult
} from '../../services/fiveSAI.service';

export interface FiveSCameraAiSuggestion {
  avaliacao: FiveSEvaluationSuggestion;
  observacao: string;
  acaoSugerida?: string;
}

export interface FiveSCameraExistingPhoto {
  url: string;
  legend: string;
  index: number;
}

interface FiveSCameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (
    base64Image: string,
    legend: string,
    aiSuggestion?: FiveSCameraAiSuggestion,
    existingPhotoIndex?: number
  ) => void;
  title?: string;
  defaultLegend?: string;
  aiContext?: {
    sectorName: string;
    requirement: FiveSRequirementInput;
  };
  existingPhotos?: FiveSCameraExistingPhoto[];
  initialPhotoIndex?: number | null;
  resolveImageUrl?: (url: string) => Promise<string>;
}

export const FiveSCameraModal: React.FC<FiveSCameraModalProps> = ({
  isOpen,
  onClose,
  onCapture,
  title = "Capturar Evidência Fotográfica",
  defaultLegend = "Evidência fotográfica",
  aiContext,
  existingPhotos,
  initialPhotoIndex = null,
  resolveImageUrl
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [legend, setLegend] = useState<string>(defaultLegend);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);
  const [isLoadingExistingPhoto, setIsLoadingExistingPhoto] = useState<boolean>(false);
  const [activeExistingIndex, setActiveExistingIndex] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // AI Analysis State
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [aiResult, setAiResult] = useState<SingleEvidenceAnalysisResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [applyAiSuggestion, setApplyAiSuggestion] = useState<boolean>(true);

  const resetAiState = () => {
    setIsAnalyzing(false);
    setAiResult(null);
    setAiError(null);
    setApplyAiSuggestion(true);
  };

  const loadExistingPhotoByIndex = async (photoIdx: number) => {
    const target = existingPhotos?.find(p => p.index === photoIdx) ?? existingPhotos?.[photoIdx];
    if (!target) {
      startCamera();
      return;
    }

    stopCamera();
    resetAiState();
    setCameraError(null);
    setIsInitializing(false);
    setActiveExistingIndex(target.index);
    setLegend(target.legend || defaultLegend);
    setIsLoadingExistingPhoto(true);

    try {
      const resolved = resolveImageUrl ? await resolveImageUrl(target.url) : target.url;
      setCapturedPhoto(resolved);
    } catch (err: any) {
      setCapturedPhoto(null);
      setActiveExistingIndex(null);
      setAiError(err?.message || 'Não foi possível carregar a foto anexada para análise.');
    } finally {
      setIsLoadingExistingPhoto(false);
    }
  };

  // Iniciar câmera ou carregar foto já anexada quando o modal abrir
  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setCapturedPhoto(null);
      setCameraError(null);
      setActiveExistingIndex(null);
      setIsLoadingExistingPhoto(false);
      resetAiState();
      return;
    }

    if (initialPhotoIndex !== null && initialPhotoIndex !== undefined && existingPhotos && existingPhotos.length > 0) {
      void loadExistingPhotoByIndex(initialPhotoIndex);
      return () => {
        stopCamera();
      };
    }

    setActiveExistingIndex(null);
    setLegend(defaultLegend);
    setCapturedPhoto(null);
    resetAiState();
    startCamera();

    return () => {
      stopCamera();
    };
  }, [isOpen, facingMode, initialPhotoIndex]);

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
          videoRef.current?.play().catch(e => console.warn("Erro ao dar play no vídeo:", e));
        };
      }
      setIsInitializing(false);
    } catch (err: any) {
      console.warn("Não foi possível acessar a câmera em tempo real:", err);
      setCameraError(
        err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError'
          ? "Permissão de câmera negada. Permita o acesso nas configurações do seu navegador ou escolha um arquivo."
          : "Câmera não detectada ou indisponível. Você pode carregar uma foto diretamente do seu dispositivo."
      );
      setIsInitializing(false);
    }
  };

  // Alternar entre câmera traseira e frontal
  const handleToggleFacingMode = () => {
    setFacingMode(prev => (prev === 'environment' ? 'user' : 'environment'));
  };

  // Capturar o quadro atual do feed de vídeo em tempo real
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

    // Se estiver usando câmera frontal, espelhar para parecer natural
    if (facingMode === 'user') {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(video, 0, 0, width, height);
    const rawDataUrl = canvas.toDataURL('image/jpeg', 0.85);

    resetAiState();
    try {
      const compressed = await compressImage(rawDataUrl, 1200, 1200, 0.75);
      setCapturedPhoto(compressed);
      stopCamera();
    } catch {
      setCapturedPhoto(rawDataUrl);
      stopCamera();
    }
  };

  // Upload por arquivo ou galeria
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    resetAiState();
    try {
      const compressed = await compressImage(file, 1200, 1200, 0.75);
      setCapturedPhoto(compressed);
      stopCamera();
    } catch (err) {
      console.error("Erro ao comprimir arquivo:", err);
    } finally {
      e.target.value = '';
    }
  };

  // Análise de evidência com IA no servidor
  const handleAnalyzeWithAI = async () => {
    if (!capturedPhoto || !aiContext) return;
    setIsAnalyzing(true);
    setAiError(null);

    try {
      const res = await analyzeFiveSEvidenceClient({
        mode: 'single',
        imageBase64: capturedPhoto,
        sectorName: aiContext.sectorName,
        requirements: [aiContext.requirement]
      });

      if (res?.mode === 'single') {
        setAiResult(res);
        setApplyAiSuggestion(true);
        if (!legend.trim() || legend.trim() === defaultLegend.trim()) {
          setLegend(res.legenda);
        }
      } else {
        throw new Error('O servidor retornou uma resposta inesperada para a análise da foto.');
      }
    } catch (err: any) {
      setAiError(err?.message || "Não foi possível analisar a imagem no servidor.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Confirmar e enviar a foto (ou aplicar análise/legenda em foto já anexada)
  const handleConfirm = () => {
    if (!capturedPhoto) return;
    const suggestion =
      aiResult && applyAiSuggestion
        ? {
            avaliacao: aiResult.avaliacao,
            observacao: aiResult.observacao,
            acaoSugerida: aiResult.acaoSugerida
          }
        : undefined;
    onCapture(
      capturedPhoto,
      legend.trim() || "Evidência fotográfica",
      suggestion,
      activeExistingIndex !== null ? activeExistingIndex : undefined
    );
    onClose();
  };

  // Retirar foto / tentar novamente
  const handleRetake = () => {
    setActiveExistingIndex(null);
    setCapturedPhoto(null);
    resetAiState();
    startCamera();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full overflow-hidden border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-[#0B3A63] text-white px-4 py-3 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2 min-w-0">
            <Camera className="w-5 h-5 text-amber-400 shrink-0" />
            <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider truncate">{title}</h3>
          </div>
          <button 
            type="button" 
            onClick={onClose} 
            className="p-1 rounded-lg hover:bg-white/10 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Camera Viewfinder / Preview Area */}
        <div className="relative bg-black flex-1 min-h-[260px] sm:min-h-[320px] flex items-center justify-center overflow-hidden">
          {isLoadingExistingPhoto ? (
            <div className="flex flex-col items-center justify-center text-white space-y-2 p-6">
              <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
              <span className="text-xs font-bold text-slate-300">Carregando foto anexada...</span>
            </div>
          ) : capturedPhoto ? (
            /* Foto Capturada ou Anexada (Preview Imediato) */
            <div className="relative w-full h-full flex items-center justify-center bg-slate-950">
              <img 
                src={capturedPhoto} 
                alt="Foto Capturada" 
                className="max-h-[340px] w-full object-contain"
              />
              <div className={`absolute top-3 left-3 text-white text-[10px] font-black uppercase px-2.5 py-1 rounded-full shadow-md flex items-center space-x-1 ${
                activeExistingIndex !== null ? 'bg-indigo-600' : 'bg-emerald-500'
              }`}>
                <Check className="w-3.5 h-3.5" />
                <span>{activeExistingIndex !== null ? `Foto Anexada #${activeExistingIndex + 1}` : 'Foto Pronta'}</span>
              </div>
              {activeExistingIndex !== null && existingPhotos && existingPhotos.length > 1 && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-slate-900/85 backdrop-blur-xs px-2.5 py-1 rounded-full border border-white/15">
                  {existingPhotos.map(ep => (
                    <button
                      key={ep.index}
                      type="button"
                      onClick={() => void loadExistingPhotoByIndex(ep.index)}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-colors cursor-pointer ${
                        ep.index === activeExistingIndex
                          ? 'bg-indigo-500 text-white'
                          : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      Foto {ep.index + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* Live Stream da Câmera em Tempo Real */
            <>
              {isInitializing && !cameraError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black text-white space-y-2 z-10">
                  <RefreshCw className="w-8 h-8 text-amber-400 animate-spin" />
                  <span className="text-xs font-bold text-slate-300">Conectando câmera em tempo real...</span>
                </div>
              )}

              {cameraError ? (
                <div className="p-6 text-center text-white space-y-4 max-w-sm">
                  <div className="w-12 h-12 bg-amber-500/20 text-amber-400 rounded-full flex items-center justify-center mx-auto">
                    <AlertCircle className="w-6 h-6" />
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs px-4 py-2.5 rounded-xl transition-all shadow-lg flex items-center justify-center space-x-2 mx-auto cursor-pointer"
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
                    className="w-full h-full object-cover min-h-[260px] sm:min-h-[320px]"
                  />

                  {/* Grid Lines Overlay */}
                  <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3 opacity-25">
                    <div className="border-r border-b border-white" />
                    <div className="border-r border-b border-white" />
                    <div className="border-b border-white" />
                    <div className="border-r border-b border-white" />
                    <div className="border-r border-b border-white" />
                    <div className="border-b border-white" />
                    <div className="border-r border-white" />
                    <div className="border-r border-white" />
                    <div />
                  </div>

                  {/* Live Status Badge */}
                  <div className="absolute top-3 left-3 bg-red-600/90 text-white text-[10px] font-black uppercase px-2 py-0.5 rounded-full flex items-center space-x-1.5 shadow-md">
                    <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                    <span>Câmera ao Vivo</span>
                  </div>

                  {/* Switch Camera Button */}
                  <button
                    type="button"
                    onClick={handleToggleFacingMode}
                    className="absolute top-3 right-3 bg-black/60 hover:bg-black/80 text-white p-2 rounded-full backdrop-blur-xs border border-white/20 transition-all cursor-pointer"
                    title="Alternar Câmera (Traseira/Frontal)"
                  >
                    <SwitchCamera className="w-4 h-4" />
                  </button>
                </>
              )}
            </>
          )}

          {/* Hidden File Input for Gallery / Local Files */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {/* Bottom Controls / AI Result / Legend Input */}
        <div className="p-4 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 space-y-3 shrink-0 overflow-y-auto max-h-[45vh]">
          {capturedPhoto && aiContext && (
            <div className="space-y-2">
              {!aiResult && (
                <button
                  type="button"
                  onClick={handleAnalyzeWithAI}
                  disabled={isAnalyzing}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold text-xs px-3.5 py-2.5 rounded-xl transition-all shadow-xs flex items-center justify-center space-x-2 cursor-pointer"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Analisando evidência pelo requisito {aiContext.requirement.codigo}...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>Analisar Evidência com IA ({aiContext.requirement.codigo})</span>
                    </>
                  )}
                </button>
              )}

              {aiError && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{aiError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAnalyzeWithAI}
                    disabled={isAnalyzing}
                    className="shrink-0 px-2 py-1 rounded bg-rose-100 hover:bg-rose-200 dark:bg-rose-900/60 dark:hover:bg-rose-900 text-rose-800 dark:text-rose-200 font-bold text-[10px] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${isAnalyzing ? 'animate-spin' : ''}`} />
                    <span>Tentar</span>
                  </button>
                </div>
              )}

              {aiResult && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-indigo-200 dark:border-indigo-900/60 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Parecer da IA · Confiança {aiResult.confianca}</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                        aiResult.avaliacao === 'Atende Totalmente'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                          : aiResult.avaliacao === 'Atende Parcialmente'
                            ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                            : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                      }`}
                    >
                      {aiResult.avaliacao}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                    {aiResult.observacao}
                  </p>

                  {aiResult.acaoSugerida && (
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1.5">
                      <strong className="text-slate-700 dark:text-slate-200">Sugestão corretiva:</strong> {aiResult.acaoSugerida}
                    </p>
                  )}

                  <label className="flex items-center gap-2 pt-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={applyAiSuggestion}
                      onChange={(e) => setApplyAiSuggestion(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Aplicar avaliação e observação ao item do checklist</span>
                  </label>
                </div>
              )}
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-[10px] font-black text-slate-400 uppercase">
              Legenda da Evidência
            </label>
            <input
              type="text"
              placeholder="Ex: Garrafa fora do local padronizado no setor"
              value={legend}
              onChange={(e) => setLegend(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            {capturedPhoto ? (
              <>
                <button
                  type="button"
                  onClick={handleRetake}
                  className="px-3 py-2 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center space-x-1.5 transition-all cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Tirar Outra</span>
                </button>

                <button
                  type="button"
                  onClick={handleConfirm}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs px-4 py-2.5 rounded-xl transition-all shadow-md flex items-center justify-center space-x-2 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {activeExistingIndex !== null
                      ? aiResult && applyAiSuggestion
                        ? 'Aplicar Parecer ao Item'
                        : 'Atualizar Legenda'
                      : aiResult && applyAiSuggestion
                        ? 'Confirmar e Aplicar Parecer'
                        : 'Confirmar e Inserir Evidência'}
                  </span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-2 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center space-x-1.5 transition-all cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Galeria / Arquivo</span>
                </button>

                <button
                  type="button"
                  onClick={handleTakeSnapshot}
                  disabled={Boolean(cameraError) || isInitializing}
                  className="flex-1 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-xs px-4 py-2.5 rounded-xl transition-all shadow-md flex items-center justify-center space-x-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Capturar Foto em Tempo Real</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
