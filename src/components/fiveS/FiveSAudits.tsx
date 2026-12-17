import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, 
  Search, 
  Trash2, 
  Edit2, 
  Save, 
  X, 
  Info, 
  CheckCircle, 
  AlertTriangle, 
  FileText, 
  Calendar,
  Camera,
  Check,
  Eye,
  Download,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Clock,
  User,
  Image as ImageIcon,
  Sparkles,
  Printer,
  ArrowRightLeft
} from 'lucide-react';
import { 
  Setor5S, 
  Requisito5S, 
  Classificacao5S, 
  Configuracao5S, 
  CicloAuditoria, 
  ItemAuditado, 
  Fotografia5S, 
  PlanoAcao5S,
  Auditoria5S,
  Senso5S
} from '../../types/fiveS';
import {
  calculateAuditScore,
  getClassificationForIndex,
  checkReincidencia,
  resolveDominantEvaluationForItem,
  isLegacyFivePointScaleAudit,
  normalizeFiveSScoreValue,
  getLocalTodayIso
} from '../../utils/fiveSStore';
import { useAuth } from '../../contexts/AuthContext';
import { googleDriveService, base64ToBlob } from '../../services/google/drive.service';
import { compressImage } from '../../utils/imageCompressor';
import { FiveSCameraModal, type FiveSCameraAiSuggestion } from './FiveSCameraModal';
import { FiveSSmartCaptureModal } from './FiveSSmartCaptureModal';
import type { FiveSEvaluationSuggestion } from '../../services/fiveSAI.service';

interface TempPhotoItem {
  file: string;
  legend: string;
  avaliacao?: FiveSEvaluationSuggestion;
  observacao?: string;
  sugestaoCorretiva?: string;
}

const appendTextSegment = (existingText: string, segmentToAdd?: string): string => {
  const cleanAdd = (segmentToAdd || '').trim();
  if (!cleanAdd) return existingText;
  const current = (existingText || '').trim();
  if (!current) return cleanAdd;
  const parts = current.split(/\s*\|\s*/).map(p => p.trim()).filter(Boolean);
  if (parts.includes(cleanAdd) || current.includes(cleanAdd)) return existingText;
  return `${current} | ${cleanAdd}`;
};

const removeTextSegment = (
  existingText: string,
  segmentToRemove?: string,
  remainingSegments: Array<string | undefined> = []
): string => {
  const cleanRemove = (segmentToRemove || '').trim();
  if (!cleanRemove) return existingText;

  const stillUsedByRemaining = remainingSegments.some(s => (s || '').trim() === cleanRemove);
  if (stillUsedByRemaining) return existingText;

  const current = (existingText || '').trim();
  if (!current) return '';
  if (current === cleanRemove) return '';

  const parts = current.split(/\s*\|\s*/).map(p => p.trim()).filter(Boolean);
  const filteredParts = parts.filter(p => p !== cleanRemove);
  if (filteredParts.length !== parts.length) {
    return filteredParts.join(' | ');
  }

  if (current.includes(cleanRemove)) {
    return current
      .replace(cleanRemove, '')
      .split(/\s*\|\s*/)
      .map(p => p.trim())
      .filter(Boolean)
      .join(' | ');
  }

  return existingText;
};

interface ActivePriorPlanInfo {
  plan: PlanoAcao5S;
  audit: Auditoria5S;
  prazoIso: string;
  prazoFormatted: string;
  auditDateFormatted: string;
  isAuditDateToday: boolean;
  daysRemaining: number;
  desvioTexto: string;
  observacaoAnterior: string;
  acaoTexto: string;
  photos: { url: string; legenda: string }[];
}

const normalizeDeadlineToIso = (raw?: string): string => {
  const clean = (raw || '').trim();
  if (!clean) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  const brMatch = clean.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (brMatch) {
    return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  }
  return '';
};

const formatIsoToBrDate = (iso?: string): string => {
  const clean = (iso || '').trim();
  if (!clean) return '-';
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return clean.split('-').reverse().join('/');
  }
  return clean;
};

const calculateDaysBetweenIso = (fromIso: string, toIso: string): number => {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return 0;
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86400000);
};


interface FiveSAuditsProps {
  auditorias: Auditoria5S[];
  setores: Setor5S[];
  sensos: Senso5S[];
  requisitos: Requisito5S[];
  classificacoes: Classificacao5S[];
  config: Configuracao5S;
  ciclos: CicloAuditoria[];
  itens: ItemAuditado[];
  fotos: Fotografia5S[];
  planos: PlanoAcao5S[];
  onUpdateAudits: (data: Auditoria5S[]) => void;
  onUpdateItens: (data: ItemAuditado[]) => void;
  onUpdateFotos: (data: Fotografia5S[]) => void;
  onUpdatePlanos: (data: PlanoAcao5S[]) => void;
  onAddLog: (action: string, details: string) => void;
  canModify?: boolean;
  canCreateAudit?: boolean;
  canEditAudit?: boolean;
  canDeleteAudit?: boolean;
  currentUserEmail?: string;
  currentUserName?: string;
}

export const FiveSAudits: React.FC<FiveSAuditsProps> = ({
  auditorias,
  setores,
  sensos,
  requisitos,
  classificacoes,
  config,
  ciclos,
  itens,
  fotos,
  planos,
  onUpdateAudits,
  onUpdateItens,
  onUpdateFotos,
  onUpdatePlanos,
  onAddLog,
  canModify = false,
  canCreateAudit,
  canEditAudit,
  canDeleteAudit,
  currentUserEmail = 'qualidade@vickytex.com.br',
  currentUserName = 'Mariana Silva'
}) => {
  const allowCreate = canCreateAudit ?? canModify;
  const allowEdit = canEditAudit ?? canModify;
  const allowDelete = canDeleteAudit ?? canModify;

  const [activeTab, setActiveTab] = useState<'nova' | 'andamento' | 'historico'>('historico');
  const { accessToken, googleOAuthToken } = useAuth();
  const [isUploadingToDrive, setIsUploadingToDrive] = useState(false);

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSector, setSelectedSector] = useState('TODOS');
  const [selectedCycle, setSelectedCycle] = useState('TODOS');

  // Detailed view / Report
  const [viewingAudit, setViewingAudit] = useState<Auditoria5S | null>(null);

  // Form State
  const [selectedSectorId, setSelectedSectorId] = useState('');
  const [selectedCycleId, setSelectedCycleId] = useState('');
  const [auditorName, setAuditorName] = useState(currentUserName);
  const [auditDate, setAuditDate] = useState(new Date().toISOString().split('T')[0]);
  const [generalObs, setGeneralObs] = useState('');
  
  // Requirement Evaluations state for the form
  const [evaluations, setEvaluations] = useState<Record<string, 'Atende Totalmente' | 'Atende Parcialmente' | 'Não Atende' | 'Não Aplicável'>>({});
  const [obsMap, setObsMap] = useState<Record<string, string>>({});
  const [suggestedActionMap, setSuggestedActionMap] = useState<Record<string, string>>({});
  const [tempPhotos, setTempPhotos] = useState<Record<string, TempPhotoItem[]>>({});
  const [cameraModal, setCameraModal] = useState<{
    isOpen: boolean;
    reqId: string;
    reqName: string;
    initialPhotoIndex?: number | null;
  }>({
    isOpen: false,
    reqId: '',
    reqName: '',
    initialPhotoIndex: null
  });

  // Editing Audit ID
  const [editingAuditId, setEditingAuditId] = useState<string | null>(null);
  const [photosEdited, setPhotosEdited] = useState(false);
  const [loadedWithFallback, setLoadedWithFallback] = useState(false);
  const [movingPhoto, setMovingPhoto] = useState<{ fromReqId: string; index: number } | null>(null);
  const [isSmartCaptureOpen, setIsSmartCaptureOpen] = useState(false);
  const [collapsedActivePlans, setCollapsedActivePlans] = useState<Record<string, boolean>>({});

  // Lightbox
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Custom Modals & Feedback (for iframe-proof interactions)
  const [deletingAudit, setDeletingAudit] = useState<{ id: string; code: string } | null>(null);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showNotification = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ type, text });
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  // Pre-fill active cycle
  useEffect(() => {
    const activeCycle = ciclos.find(c => c.ativo);
    if (activeCycle) {
      setSelectedCycleId(activeCycle.id);
    }
    if (setores.length > 0) {
      if (!selectedSectorId) {
        setSelectedSectorId(setores[0].id);
      }
    }
  }, [ciclos, setores]);

  // Helper: resolve requirement ID reliably from a Fotografia5S record
  const resolvePhotoReqId = (
    p: Fotografia5S,
    auditItens: ItemAuditado[]
  ): string => {
    if (p.requisitoId) {
      const byIdOrCode = requisitos.find(
        r => r.id === p.requisitoId || r.codigo === p.requisitoId
      );
      if (byIdOrCode) return byIdOrCode.id;
    }
    if (p.itemAuditadoId) {
      const matchedItem = auditItens.find(it => it.id === p.itemAuditadoId);
      if (matchedItem?.requisitoId) {
        const byItemReq = requisitos.find(
          r => r.id === matchedItem.requisitoId || r.codigo === matchedItem.requisitoId
        );
        return byItemReq ? byItemReq.id : matchedItem.requisitoId;
      }
    }
    return p.requisitoId || '';
  };

  // Helper: build photo map per requirement for an audit
  const buildPhotosMapForAudit = (editAudit: Auditoria5S, auditItens: ItemAuditado[]) => {
    const auditPhotos = fotos.filter(
      f => f.auditoriaId === editAudit.id || (editAudit.codigo && f.auditoriaId === editAudit.codigo)
    );
    const phtMap: Record<string, TempPhotoItem[]> = {};
    const seenKeys = new Set<string>();

    auditPhotos.forEach(p => {
      const reqKey = resolvePhotoReqId(p, auditItens);
      if (reqKey && p.url) {
        if (!phtMap[reqKey]) phtMap[reqKey] = [];
        phtMap[reqKey].push({
          file: p.url,
          legend: p.legenda || 'Evidência fotográfica',
          ...(p.avaliacao ? { avaliacao: p.avaliacao } : {}),
          ...(p.observacoes?.trim() ? { observacao: p.observacoes.trim() } : {}),
          ...(p.sugestaoCorretiva?.trim() ? { sugestaoCorretiva: p.sugestaoCorretiva.trim() } : {})
        });
        seenKeys.add(`${reqKey}::${p.url}`);
      }
    });

    // Complementa com o mapa de requisitos salvo na própria auditoria (fotosMapa), caso exista
    if (editAudit.fotosMapa && editAudit.fotosMapa.length > 0 && editAudit.fotos && editAudit.fotos.length > 0) {
      editAudit.fotosMapa.forEach(entry => {
        const url = editAudit.fotos?.[entry.index];
        if (!url) return;
        const matchedReq = requisitos.find(r => r.id === entry.requisitoId || r.codigo === entry.requisitoId);
        const reqKey = matchedReq ? matchedReq.id : entry.requisitoId;
        if (reqKey && !seenKeys.has(`${reqKey}::${url}`)) {
          if (!phtMap[reqKey]) phtMap[reqKey] = [];
          phtMap[reqKey].push({
            file: url,
            legend: entry.legenda || 'Evidência fotográfica',
            ...(entry.avaliacao ? { avaliacao: entry.avaliacao } : {}),
            ...(entry.observacoes?.trim() ? { observacao: entry.observacoes.trim() } : {}),
            ...(entry.sugestaoCorretiva?.trim() ? { sugestaoCorretiva: entry.sugestaoCorretiva.trim() } : {})
          });
          seenKeys.add(`${reqKey}::${url}`);
        }
      });
    }

    let usedFallback = false;
    // Fallback legado: somente se não houver registros na coleção fives_photos nem em fotosMapa
    if (Object.keys(phtMap).length === 0 && editAudit.fotos && editAudit.fotos.length > 0) {
      const nonConfReq = auditItens.find(it => it.avaliacao !== 'Atende Totalmente' || it.observacoes?.trim());
      const targetReqId = nonConfReq ? nonConfReq.requisitoId : (requisitos.find(r => r.ativo)?.id || '');
      if (targetReqId) {
        usedFallback = true;
        phtMap[targetReqId] = editAudit.fotos.map((url, idx) => ({
          file: url,
          legend: `Evidência fotográfica ${idx + 1}`
        }));
      }
    }

    return { phtMap, usedFallback };
  };

  // Mapeia planos de ação anteriores ainda dentro do prazo para o setor/data da auditoria atual
  const inDeadlinePlansByReqId = useMemo<Record<string, ActivePriorPlanInfo[]>>(() => {
    const map: Record<string, ActivePriorPlanInfo[]> = {};
    if (!selectedSectorId || planos.length === 0) return map;

    const todayIso = getLocalTodayIso();
    const comparisonDate = normalizeDeadlineToIso(auditDate) || todayIso;
    const comparisonDateFormatted = formatIsoToBrDate(comparisonDate);
    const isAuditDateToday = comparisonDate === todayIso;
    const selectedSectorObj = setores.find(s => s.id === selectedSectorId);
    const selectedSectorNameLower = (selectedSectorObj?.nome || '').trim().toLowerCase();
    const auditById = new Map<string, Auditoria5S>(auditorias.map(a => [a.id, a]));

    planos.forEach(plan => {
      if (plan.status === 'Concluído') return;

      const prazoIso = normalizeDeadlineToIso(plan.prazo);
      if (!prazoIso || prazoIso < comparisonDate) return;

      const originAudit = auditById.get(plan.auditoriaId);
      if (!originAudit) return;
      if (editingAuditId && originAudit.id === editingAuditId) return;

      const sameSector =
        originAudit.setorId === selectedSectorId ||
        (selectedSectorNameLower !== '' && (originAudit.setor || '').trim().toLowerCase() === selectedSectorNameLower);
      if (!sameSector) return;

      const originDateIso = normalizeDeadlineToIso(originAudit.dataAuditoria);
      if (originDateIso && comparisonDate && originDateIso > comparisonDate) return;

      const matchedReq = requisitos.find(r => r.id === plan.requisitoId || r.codigo === plan.requisitoId);
      const reqId = matchedReq?.id || plan.requisitoId;
      const reqCode = matchedReq?.codigo || '';
      if (!reqId) return;

      const auditItem = itens.find(
        it =>
          (it.auditoriaId === originAudit.id || (originAudit.codigo && it.auditoriaId === originAudit.codigo)) &&
          (it.requisitoId === reqId || (reqCode && it.requisitoId === reqCode))
      );

      const observacaoAnterior = (auditItem?.observacoes || '').trim();
      const autoPrefix = 'Desvio identificado no requisito ';
      let desvioTexto = (plan.desvioApontado || '').trim();
      let acaoTexto = (plan.acaoCorretiva || '').trim();

      if (!desvioTexto && plan.descricao) {
        if (plan.descricao.startsWith(autoPrefix)) {
          desvioTexto = plan.descricao.trim();
        } else if (!acaoTexto) {
          acaoTexto = plan.descricao.trim();
        }
      }

      // Resolve fotos da auditoria anterior vinculadas a este requisito
      const seenUrls = new Set<string>();
      const prevPhotos: { url: string; legenda: string }[] = [];

      fotos.forEach(f => {
        const sameAudit = f.auditoriaId === originAudit.id || (originAudit.codigo && f.auditoriaId === originAudit.codigo);
        if (!sameAudit || !f.url) return;
        const sameReq =
          f.requisitoId === reqId ||
          (reqCode && f.requisitoId === reqCode) ||
          (auditItem && f.itemAuditadoId === auditItem.id);
        if (sameReq && !seenUrls.has(f.url)) {
          seenUrls.add(f.url);
          prevPhotos.push({ url: f.url, legenda: f.legenda || 'Evidência anterior' });
        }
      });

      if (prevPhotos.length === 0 && originAudit.fotosMapa && originAudit.fotosMapa.length > 0 && originAudit.fotos && originAudit.fotos.length > 0) {
        originAudit.fotosMapa.forEach(m => {
          if (m.requisitoId === reqId || (reqCode && m.requisitoId === reqCode)) {
            const url = originAudit.fotos?.[m.index];
            if (url && !seenUrls.has(url)) {
              seenUrls.add(url);
              prevPhotos.push({ url, legenda: m.legenda || 'Evidência anterior' });
            }
          }
        });
      }

      const anyOriginPhotosInTable = fotos.some(
        f => f.auditoriaId === originAudit.id || (originAudit.codigo && f.auditoriaId === originAudit.codigo)
      );
      if (
        prevPhotos.length === 0 &&
        !anyOriginPhotosInTable &&
        (!originAudit.fotosMapa || originAudit.fotosMapa.length === 0) &&
        originAudit.fotos &&
        originAudit.fotos.length > 0
      ) {
        const auditActiveReqs = requisitos.filter(
          r => r.ativo && (r.setoresAplicaveis.includes('TODOS') || r.setoresAplicaveis.includes(originAudit.setorId || ''))
        );
        const nonConfOrObsReqs = auditActiveReqs.filter(r => {
          const itm = itens.find(
            i =>
              (i.auditoriaId === originAudit.id || (originAudit.codigo && i.auditoriaId === originAudit.codigo)) &&
              (i.requisitoId === r.id || i.requisitoId === r.codigo)
          );
          return itm && (itm.observacoes?.trim() || itm.avaliacao !== 'Atende Totalmente');
        });
        const reqIdx = nonConfOrObsReqs.findIndex(r => r.id === reqId || (reqCode && r.codigo === reqCode));
        if (nonConfOrObsReqs.length <= 1) {
          originAudit.fotos.forEach((url, idx) => {
            if (url && !seenUrls.has(url)) {
              seenUrls.add(url);
              prevPhotos.push({ url, legenda: `Evidência anterior ${idx + 1}` });
            }
          });
        } else if (reqIdx >= 0 && nonConfOrObsReqs.length === originAudit.fotos.length) {
          const url = originAudit.fotos[reqIdx];
          if (url && !seenUrls.has(url)) {
            seenUrls.add(url);
            prevPhotos.push({ url, legenda: 'Evidência anterior' });
          }
        }
      }

      if (!map[reqId]) map[reqId] = [];
      map[reqId].push({
        plan,
        audit: originAudit,
        prazoIso,
        prazoFormatted: formatIsoToBrDate(prazoIso),
        auditDateFormatted: comparisonDateFormatted,
        isAuditDateToday,
        daysRemaining: calculateDaysBetweenIso(comparisonDate, prazoIso),
        desvioTexto,
        observacaoAnterior,
        acaoTexto,
        photos: prevPhotos
      });
    });

    Object.keys(map).forEach(reqId => {
      map[reqId].sort((a, b) => {
        const auditCmp = (b.audit.dataAuditoria || '').localeCompare(a.audit.dataAuditoria || '');
        if (auditCmp !== 0) return auditCmp;
        return b.prazoIso.localeCompare(a.prazoIso);
      });
    });

    return map;
  }, [planos, auditorias, itens, fotos, setores, requisitos, selectedSectorId, auditDate, editingAuditId]);

  // Se o formulário abriu usando fallback antes do Firestore terminar de carregar 'fives_photos',
  // redistribui automaticamente assim que os registros reais chegarem (se o usuário ainda não editou fotos)
  useEffect(() => {
    if (activeTab !== 'nova' || !editingAuditId || !loadedWithFallback || photosEdited) return;
    const editAudit = auditorias.find(a => a.id === editingAuditId);
    if (!editAudit) return;
    const realPhotos = fotos.filter(
      f => f.auditoriaId === editAudit.id || (editAudit.codigo && f.auditoriaId === editAudit.codigo)
    );
    if (realPhotos.length > 0) {
      const auditItens = itens.filter(it => it.auditoriaId === editAudit.id);
      const { phtMap, usedFallback } = buildPhotosMapForAudit(editAudit, auditItens);
      setTempPhotos(phtMap);
      setLoadedWithFallback(usedFallback);
    }
  }, [fotos, activeTab, editingAuditId, loadedWithFallback, photosEdited]);

  // Handle opening New Audit Form
  const handleStartNewAudit = (editAudit?: Auditoria5S) => {
    if (editAudit && !allowEdit) {
      showNotification("Você não possui permissão para editar auditorias.", "error");
      return;
    }
    if (!editAudit && !allowCreate) {
      showNotification("Você não possui permissão para iniciar novas auditorias.", "error");
      return;
    }

    setPhotosEdited(false);
    setMovingPhoto(null);

    if (editAudit) {
      setEditingAuditId(editAudit.id);
      setSelectedSectorId(editAudit.setorId);
      setSelectedCycleId(editAudit.cicloId);
      setAuditorName(editAudit.auditor);
      setAuditDate(editAudit.dataAuditoria);
      setGeneralObs(editAudit.observacoes);

      // Extract existing evaluations
      const auditItens = itens.filter(it => it.auditoriaId === editAudit.id);
      const evals: typeof evaluations = {};
      const obss: typeof obsMap = {};
      const suggestedActions: Record<string, string> = {};
      auditItens.forEach(it => {
        evals[it.requisitoId] = it.avaliacao;
        obss[it.requisitoId] = it.observacoes;
        if (it.sugestaoCorretiva) {
          suggestedActions[it.requisitoId] = it.sugestaoCorretiva;
        }
      });
      setEvaluations(evals);
      setObsMap(obss);
      setSuggestedActionMap(suggestedActions);

      // Extract photos preserving each photo's exact requisitoId
      const { phtMap, usedFallback } = buildPhotosMapForAudit(editAudit, auditItens);
      setTempPhotos(phtMap);
      setLoadedWithFallback(usedFallback);
    } else {
      setEditingAuditId(null);
      setAuditorName(currentUserName);
      setAuditDate(new Date().toISOString().split('T')[0]);
      setGeneralObs('');
      
      // Default evaluations
      const defaultEvals: typeof evaluations = {};
      const activeReqs = requisitos.filter(r => r.ativo);
      activeReqs.forEach(r => {
        defaultEvals[r.id] = 'Atende Totalmente';
      });
      setEvaluations(defaultEvals);
      setObsMap({});
      setSuggestedActionMap({});
      setTempPhotos({});
      setLoadedWithFallback(false);
    }
    setActiveTab('nova');
  };

  // Helper: convert attached base64, Drive, or URL photo into compressed JPEG base64 for AI analysis
  const resolveStoredPhotoToBase64 = async (url: string): Promise<string> => {
    if (!url) {
      throw new Error('Foto inválida ou vazia.');
    }
    if (url.startsWith('data:image/')) {
      return await compressImage(url, 1200, 1200, 0.75);
    }
    if (url.startsWith('gdrive://')) {
      const fileId = url.replace('gdrive://', '');
      const validToken =
        googleOAuthToken && googleDriveService.isGoogleAccessToken(googleOAuthToken)
          ? googleOAuthToken
          : googleDriveService.isGoogleAccessToken(accessToken)
            ? accessToken
            : null;
      if (!validToken) {
        throw new Error('Conecte sua conta do Google Drive para carregar e analisar esta foto.');
      }
      const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
        headers: { Authorization: `Bearer ${validToken}` }
      });
      if (!response.ok) {
        throw new Error('Não foi possível baixar a foto do Google Drive para análise.');
      }
      const blob = await response.blob();
      return await compressImage(blob, 1200, 1200, 0.75);
    }

    const resp = await fetch(url);
    if (!resp.ok) {
      throw new Error('Não foi possível carregar a foto para análise.');
    }
    const blob = await resp.blob();
    return await compressImage(blob, 1200, 1200, 0.75);
  };

  // Live Camera Snapshot / Existing Photo Inspection Handler
  const handleCapturePhotoFromModal = (
    base64Image: string,
    legend: string,
    aiSuggestion?: FiveSCameraAiSuggestion,
    existingPhotoIndex?: number
  ) => {
    if (!cameraModal.reqId) return;
    const reqId = cameraModal.reqId;
    setPhotosEdited(true);

    const currentList = [...(tempPhotos[reqId] || [])];
    const prevPhoto = existingPhotoIndex !== undefined ? currentList[existingPhotoIndex] : undefined;
    const nextObs = aiSuggestion?.observacao?.trim() || undefined;
    const nextSug =
      aiSuggestion && aiSuggestion.avaliacao !== 'Atende Totalmente'
        ? (aiSuggestion.acaoSugerida?.trim() || undefined)
        : undefined;

    if (existingPhotoIndex !== undefined) {
      if (currentList[existingPhotoIndex]) {
        currentList[existingPhotoIndex] = aiSuggestion
          ? {
              file: currentList[existingPhotoIndex].file,
              legend,
              avaliacao: aiSuggestion.avaliacao,
              ...(nextObs ? { observacao: nextObs } : {}),
              ...(nextSug ? { sugestaoCorretiva: nextSug } : {})
            }
          : {
              ...currentList[existingPhotoIndex],
              legend
            };
      }
    } else {
      currentList.push({
        file: base64Image,
        legend,
        ...(aiSuggestion ? { avaliacao: aiSuggestion.avaliacao } : {}),
        ...(nextObs ? { observacao: nextObs } : {}),
        ...(nextSug ? { sugestaoCorretiva: nextSug } : {})
      });
    }

    setTempPhotos(prev => ({
      ...prev,
      [reqId]: currentList
    }));

    if (aiSuggestion) {
      const otherPhotos =
        existingPhotoIndex !== undefined
          ? currentList.filter((_, idx) => idx !== existingPhotoIndex)
          : currentList.slice(0, -1);

      const dominant = resolveDominantEvaluationForItem(currentList.map(p => p.avaliacao)) || aiSuggestion.avaliacao;
      setEvaluations(prev => ({ ...prev, [reqId]: dominant }));

      setObsMap(prev => {
        let updated = prev[reqId] || '';
        if (prevPhoto?.observacao) {
          updated = removeTextSegment(updated, prevPhoto.observacao, otherPhotos.map(p => p.observacao));
        }
        if (nextObs) {
          updated = appendTextSegment(updated, nextObs);
        }
        return { ...prev, [reqId]: updated };
      });

      setSuggestedActionMap(prev => {
        let updated = prev[reqId] || '';
        if (prevPhoto?.sugestaoCorretiva) {
          updated = removeTextSegment(
            updated,
            prevPhoto.sugestaoCorretiva,
            otherPhotos.map(p => p.sugestaoCorretiva)
          );
        }
        if (nextSug) {
          updated = appendTextSegment(updated, nextSug);
        }
        return { ...prev, [reqId]: updated };
      });

      if (dominant !== aiSuggestion.avaliacao) {
        showNotification(
          `Parecer da foto (${aiSuggestion.avaliacao}) registrado! No item prevalece "${dominant}" pelas evidências.`
        );
      } else {
        showNotification(
          existingPhotoIndex !== undefined
            ? `Parecer da IA (${dominant}) aplicado à foto anexada!`
            : `Evidência inserida e parecer da IA (${dominant}) aplicado!`
        );
      }
    } else if (existingPhotoIndex !== undefined) {
      showNotification('Legenda da evidência atualizada!');
    }
  };

  // Smart Multi-Item Capture Handler
  const handleApplySmartCapture = (payload: {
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
  }) => {
    if (payload.findings.length === 0) return;

    const nextTempPhotos: Record<string, TempPhotoItem[]> = {
      ...tempPhotos
    };
    let didUpdateTempPhotos = false;
    let replacedSourcePhoto: { reqId: string; prevPhoto: TempPhotoItem; otherPhotos: TempPhotoItem[] } | null = null;

    if (payload.attachPhotoToSelected) {
      didUpdateTempPhotos = true;
      payload.findings.forEach(f => {
        const cleanObs = f.observacao.trim();
        const cleanSug = f.avaliacao !== 'Atende Totalmente' ? (f.acaoSugerida?.trim() || '') : '';
        const list = nextTempPhotos[f.requisitoId] || [];
        nextTempPhotos[f.requisitoId] = [
          ...list,
          {
            file: payload.photoBase64,
            legend: payload.legend,
            avaliacao: f.avaliacao,
            ...(cleanObs ? { observacao: cleanObs } : {}),
            ...(cleanSug ? { sugestaoCorretiva: cleanSug } : {})
          }
        ];
      });
    } else if (payload.sourcePhoto) {
      const sourceFinding = payload.findings.find(f => f.requisitoId === payload.sourcePhoto?.reqId);
      const sourceList = [...(nextTempPhotos[payload.sourcePhoto.reqId] || [])];
      const prevPhoto = sourceList[payload.sourcePhoto.index];
      if (sourceFinding && prevPhoto) {
        const cleanObs = sourceFinding.observacao.trim();
        const cleanSug =
          sourceFinding.avaliacao !== 'Atende Totalmente' ? (sourceFinding.acaoSugerida?.trim() || '') : '';
        replacedSourcePhoto = {
          reqId: payload.sourcePhoto.reqId,
          prevPhoto,
          otherPhotos: sourceList.filter((_, idx) => idx !== payload.sourcePhoto!.index)
        };
        sourceList[payload.sourcePhoto.index] = {
          file: prevPhoto.file,
          legend: prevPhoto.legend,
          avaliacao: sourceFinding.avaliacao,
          ...(cleanObs ? { observacao: cleanObs } : {}),
          ...(cleanSug ? { sugestaoCorretiva: cleanSug } : {})
        };
        nextTempPhotos[payload.sourcePhoto.reqId] = sourceList;
        didUpdateTempPhotos = true;
      }
    }

    if (didUpdateTempPhotos) {
      setPhotosEdited(true);
      setTempPhotos(nextTempPhotos);
    }

    setEvaluations(prev => {
      const next = { ...prev };
      payload.findings.forEach(f => {
        const photoRatings = (nextTempPhotos[f.requisitoId] || [])
          .map(p => p.avaliacao)
          .filter((ev): ev is FiveSEvaluationSuggestion => Boolean(ev));

        const alreadyIncludedInPhotos =
          payload.attachPhotoToSelected ||
          (payload.sourcePhoto?.reqId === f.requisitoId &&
            Boolean(nextTempPhotos[f.requisitoId]?.[payload.sourcePhoto.index]));

        const pool = alreadyIncludedInPhotos ? photoRatings : [...photoRatings, f.avaliacao];
        next[f.requisitoId] = resolveDominantEvaluationForItem(pool) || f.avaliacao;
      });
      return next;
    });

    setObsMap(prev => {
      const next = { ...prev };
      if (replacedSourcePhoto?.prevPhoto.observacao) {
        next[replacedSourcePhoto.reqId] = removeTextSegment(
          next[replacedSourcePhoto.reqId] || '',
          replacedSourcePhoto.prevPhoto.observacao,
          replacedSourcePhoto.otherPhotos.map(p => p.observacao)
        );
      }
      payload.findings.forEach(f => {
        const obs = f.observacao.trim();
        if (!obs) return;
        next[f.requisitoId] = appendTextSegment(next[f.requisitoId] || '', obs);
      });
      return next;
    });

    setSuggestedActionMap(prev => {
      const next = { ...prev };
      if (replacedSourcePhoto?.prevPhoto.sugestaoCorretiva) {
        next[replacedSourcePhoto.reqId] = removeTextSegment(
          next[replacedSourcePhoto.reqId] || '',
          replacedSourcePhoto.prevPhoto.sugestaoCorretiva,
          replacedSourcePhoto.otherPhotos.map(p => p.sugestaoCorretiva)
        );
      }
      payload.findings.forEach(f => {
        if (f.avaliacao === 'Atende Totalmente') return;
        const action = f.acaoSugerida?.trim();
        if (!action) return;
        next[f.requisitoId] = appendTextSegment(next[f.requisitoId] || '', action);
      });
      return next;
    });

    showNotification(`IA aplicou ${payload.findings.length} apontamento(s) no checklist 5S!`);
  };

  // Upload Photo handler (using client-side compression fallback)
  const handleUploadPhoto = async (reqId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      // Comprime a foto no navegador/celular reduzindo de ~8MB para ~60-100KB com alta nitidez
      const compressedBase64 = await compressImage(file, 1200, 1200, 0.75);
      setPhotosEdited(true);
      setTempPhotos(prev => {
        const currentList = prev[reqId] || [];
        return {
          ...prev,
          [reqId]: [...currentList, { file: compressedBase64, legend: "Evidência fotográfica" }]
        };
      });
    } catch (err) {
      console.error("Erro ao comprimir e carregar imagem:", err);
      showNotification("Não foi possível carregar a imagem. Tente novamente.", "error");
    } finally {
      e.target.value = '';
    }
  };

  // Remove uploaded photo
  const handleRemovePhoto = (reqId: string, index: number) => {
    setPhotosEdited(true);
    const currentList = [...(tempPhotos[reqId] || [])];
    const [removed] = currentList.splice(index, 1);

    setTempPhotos(prev => ({
      ...prev,
      [reqId]: currentList
    }));

    if (removed?.observacao) {
      setObsMap(prev => ({
        ...prev,
        [reqId]: removeTextSegment(
          prev[reqId] || '',
          removed.observacao,
          currentList.map(p => p.observacao)
        )
      }));
    }

    if (removed?.sugestaoCorretiva) {
      setSuggestedActionMap(prev => ({
        ...prev,
        [reqId]: removeTextSegment(
          prev[reqId] || '',
          removed.sugestaoCorretiva,
          currentList.map(p => p.sugestaoCorretiva)
        )
      }));
    }

    if (removed?.avaliacao) {
      const dominant = resolveDominantEvaluationForItem(currentList.map(p => p.avaliacao));
      if (dominant) {
        setEvaluations(prev => ({ ...prev, [reqId]: dominant }));
      }
    }
  };

  // Move photo from one requirement item to another
  const handleMovePhoto = (fromReqId: string, index: number, toReqId: string) => {
    if (!toReqId || fromReqId === toReqId) {
      setMovingPhoto(null);
      return;
    }
    const sourceList = [...(tempPhotos[fromReqId] || [])];
    const [moved] = sourceList.splice(index, 1);
    if (!moved) {
      setMovingPhoto(null);
      return;
    }
    const targetList = [...(tempPhotos[toReqId] || []), moved];

    setPhotosEdited(true);
    setTempPhotos(prev => ({
      ...prev,
      [fromReqId]: sourceList,
      [toReqId]: targetList
    }));

    if (moved.observacao) {
      setObsMap(prev => ({
        ...prev,
        [fromReqId]: removeTextSegment(
          prev[fromReqId] || '',
          moved.observacao,
          sourceList.map(p => p.observacao)
        ),
        [toReqId]: appendTextSegment(prev[toReqId] || '', moved.observacao)
      }));
    }

    if (moved.sugestaoCorretiva) {
      setSuggestedActionMap(prev => ({
        ...prev,
        [fromReqId]: removeTextSegment(
          prev[fromReqId] || '',
          moved.sugestaoCorretiva,
          sourceList.map(p => p.sugestaoCorretiva)
        ),
        [toReqId]: appendTextSegment(prev[toReqId] || '', moved.sugestaoCorretiva)
      }));
    }

    if (moved.avaliacao) {
      const fromDominant = resolveDominantEvaluationForItem(sourceList.map(p => p.avaliacao));
      const toDominant = resolveDominantEvaluationForItem(targetList.map(p => p.avaliacao));
      if (fromDominant || toDominant) {
        setEvaluations(prev => ({
          ...prev,
          ...(fromDominant ? { [fromReqId]: fromDominant } : {}),
          ...(toDominant ? { [toReqId]: toDominant } : {})
        }));
      }
    }

    setMovingPhoto(null);
    const destReq = requisitos.find(r => r.id === toReqId);
    showNotification(`Evidência movida para ${destReq ? `${destReq.codigo} - ${destReq.nome}` : 'o item selecionado'}.`);
  };

  // Submit Audit Form
  const handleSaveAudit = async (status: 'Rascunho' | 'Finalizada') => {
    if (!selectedSectorId || !selectedCycleId) {
      alert("Por favor, selecione o Setor e o Ciclo!");
      return;
    }

    const sectorMatched = setores.find(s => s.id === selectedSectorId);
    if (!sectorMatched) return;

    const auditId = editingAuditId || `aud5s-${Date.now()}`;
    const auditCode = editingAuditId 
      ? (auditorias.find(a => a.id === editingAuditId)?.codigo || `AUD5S-${Date.now().toString().slice(-4)}`)
      : `AUD5S-${sectorMatched.nome.slice(0,3).toUpperCase()}-${(auditorias.length + 1).toString().padStart(3, '0')}`;

    // Perform calculated scores
    const scores = calculateAuditScore(
      auditId,
      evaluations,
      requisitos,
      selectedSectorId,
      auditDate,
      auditorias,
      itens,
      config
    );

    const classification = getClassificationForIndex(scores.indiceConformidade, classificacoes);

    // Google Drive Sync Flow (Opcional - caso haja token OAuth do Google Drive ativo)
    let uploadedTempPhotos: Record<string, TempPhotoItem[]> = {};
    const driveToken = (googleOAuthToken && googleDriveService.isGoogleAccessToken(googleOAuthToken)) 
      ? googleOAuthToken 
      : (googleDriveService.isGoogleAccessToken(accessToken) ? accessToken : null);

    if (driveToken) {
      setIsUploadingToDrive(true);
      try {
        const rootFolderId = localStorage.getItem('sgq_vickytex_gdrive_folder_id') || '1Vick_Official_QMS_Drive_Folder';
        // 1. Encontrar ou criar a pasta 'Auditorias_5S'
        const mainFolderId = await googleDriveService.findOrCreateFolder('Auditorias_5S', rootFolderId, driveToken);
        // 2. Encontrar ou criar a pasta desta auditoria específica
        const auditFolderId = await googleDriveService.findOrCreateFolder(auditCode, mainFolderId, driveToken);

        // 3. Fazer upload de cada nova foto
        for (const [reqId, rawPhotoList] of Object.entries(tempPhotos)) {
          const photoList = rawPhotoList as TempPhotoItem[];
          uploadedTempPhotos[reqId] = [];
          for (let pIdx = 0; pIdx < photoList.length; pIdx++) {
            const photo = photoList[pIdx];
            if (photo.file.startsWith('data:image/')) {
              const { blob, mimeType } = base64ToBlob(photo.file);
              const fileName = `foto_${reqId}_${pIdx + 1}.${mimeType.split('/')[1] || 'jpg'}`;
              const driveFileId = await googleDriveService.uploadFile(blob, fileName, mimeType, auditFolderId, driveToken);
              uploadedTempPhotos[reqId].push({
                file: `gdrive://${driveFileId}`,
                legend: photo.legend,
                ...(photo.avaliacao ? { avaliacao: photo.avaliacao } : {}),
                ...(photo.observacao ? { observacao: photo.observacao } : {}),
                ...(photo.sugestaoCorretiva ? { sugestaoCorretiva: photo.sugestaoCorretiva } : {})
              });
            } else {
              uploadedTempPhotos[reqId].push(photo);
            }
          }
        }
        showNotification("Fotos sincronizadas com sucesso no Google Drive!", "success");
      } catch (err: any) {
        console.warn("Google Drive upload não disponível ou expirado, persistindo fotos com compressão no Firestore:", err);
        uploadedTempPhotos = tempPhotos;
      } finally {
        setIsUploadingToDrive(false);
      }
    } else {
      // Salva direto no Firestore / LocalStorage com compressão de alta performance
      uploadedTempPhotos = tempPhotos;
    }

    // Coleta fotos com mapeamento exato de requisito (respeitando limite seguro de ~650KB no doc da auditoria;
    // 100% das fotos são persistidas individualmente na coleção 'fives_photos')
    const allAuditPhotoUrls: string[] = [];
    const fotosMapa: {
      requisitoId: string;
      index: number;
      legenda?: string;
      fotoId?: string;
      avaliacao?: FiveSEvaluationSuggestion;
      observacoes?: string;
      sugestaoCorretiva?: string;
    }[] = [];
    let embeddedBytes = 0;
    const MAX_EMBEDDED_BYTES = 650_000;

    Object.entries(uploadedTempPhotos).forEach(([reqId, rawList]) => {
      const pList = rawList as TempPhotoItem[];
      pList.forEach((p, pIdx) => {
        if (p && p.file) {
          const approxBytes = p.file.length;
          if (!p.file.startsWith('data:image/') || embeddedBytes + approxBytes <= MAX_EMBEDDED_BYTES) {
            const index = allAuditPhotoUrls.length;
            allAuditPhotoUrls.push(p.file);
            embeddedBytes += approxBytes;
            fotosMapa.push({
              requisitoId: reqId,
              index,
              legenda: p.legend || 'Evidência fotográfica',
              fotoId: `foto-${auditId}-${reqId}-${pIdx}`,
              ...(p.avaliacao ? { avaliacao: p.avaliacao } : {}),
              ...(p.observacao ? { observacoes: p.observacao } : {}),
              ...(p.sugestaoCorretiva ? { sugestaoCorretiva: p.sugestaoCorretiva } : {})
            });
          }
        }
      });
    });

    const newAudit: Auditoria5S = {
      id: auditId,
      codigo: auditCode,
      setor: sectorMatched.nome as any,
      setorId: selectedSectorId,
      cicloId: selectedCycleId,
      auditor: auditorName,
      dataAuditoria: auditDate,
      seiri: scores.seiri,
      seiton: scores.seiton,
      seiso: scores.seiso,
      seiketsu: scores.seiketsu,
      shitsuke: scores.shitsuke,
      mediaGeral: scores.indiceConformidade,
      observacoes: generalObs.trim(),
      status: status,
      pontuacaoMaxima: scores.pontuacaoMaxima,
      pontuacaoObtida: scores.pontuacaoObtida,
      totalPenalidades: scores.totalPenalidades,
      indiceConformidade: scores.indiceConformidade,
      classificacaoId: classification.id,
      fotos: allAuditPhotoUrls,
      fotosMapa
    };

    // Save evaluated items
    const existingPlansById = new Map(planos.filter(p => p.auditoriaId === auditId).map(p => [p.id, p]));
    let updatedItens = [...itens].filter(it => it.auditoriaId !== auditId);
    let updatedFotos = [...fotos].filter(f => f.auditoriaId !== auditId && f.auditoriaId !== auditCode);
    let updatedPlanos = [...planos].filter(p => p.auditoriaId !== auditId);

    scores.calculatedItems.forEach(calcItem => {
      const itemId = `item-${auditId}-${calcItem.requisitoId}`;
      const sugestaoCorretiva = (suggestedActionMap[calcItem.requisitoId!] || '').trim();
      const itemToSave: ItemAuditado = {
        id: itemId,
        auditoriaId: auditId,
        requisitoId: calcItem.requisitoId!,
        avaliacao: calcItem.avaliacao!,
        pontos: calcItem.pontos!,
        observacoes: obsMap[calcItem.requisitoId!] || '',
        ...(sugestaoCorretiva ? { sugestaoCorretiva } : {}),
        reincidenciaCount: calcItem.reincidenciaCount || 0,
        penalidadeAplicada: calcItem.penalidadeAplicada || 0,
        planoAcaoId: undefined
      };

      // Handle photos for this requirement
      const reqPhotos = uploadedTempPhotos[calcItem.requisitoId!] || [];
      reqPhotos.forEach((pht, pIdx) => {
        const photoId = `foto-${auditId}-${calcItem.requisitoId}-${pIdx}`;
        updatedFotos.push({
          id: photoId,
          itemAuditadoId: itemId,
          requisitoId: calcItem.requisitoId!,
          auditoriaId: auditId,
          url: pht.file,
          legenda: pht.legend,
          data: auditDate,
          usuario: auditorName,
          ...(pht.observacao ? { observacoes: pht.observacao } : {}),
          ...(pht.avaliacao ? { avaliacao: pht.avaliacao } : {}),
          ...(pht.sugestaoCorretiva ? { sugestaoCorretiva: pht.sugestaoCorretiva } : {})
        });
      });

      // Handle automatic action plan creation for Finalized audits
      if (status === 'Finalizada' && (itemToSave.avaliacao === 'Não Atende' || itemToSave.avaliacao === 'Atende Parcialmente')) {
        const planoId = `plano5s-${auditId}-${calcItem.requisitoId}`;
        itemToSave.planoAcaoId = planoId;

        const existingPlan = existingPlansById.get(planoId);
        if (existingPlan) {
          updatedPlanos.push(existingPlan);
        } else {
          const reqMatched = requisitos.find(r => r.id === calcItem.requisitoId);
          const cycleMatched = ciclos.find(c => c.id === selectedCycleId) ||
            ciclos.find(c => c.dataInicio && c.dataFim && auditDate >= c.dataInicio && auditDate <= c.dataFim);
          const reqLabel = reqMatched ? `${reqMatched.codigo}${reqMatched.nome ? ` - ${reqMatched.nome}` : ''}` : 'Não identificado';
          const cycleLabel = cycleMatched?.nome || (selectedCycleId === 'ciclo-1' ? 'Ciclo Padrão' : 'Sem Ciclo');
          const findingText = `Desvio identificado no requisito ${reqMatched?.codigo}: ${reqMatched?.descricao}. Observação: ${itemToSave.observacoes || 'Sem observações'}`;
          updatedPlanos.push({
            id: planoId,
            auditoriaId: auditId,
            requisitoId: calcItem.requisitoId!,
            descricao: findingText,
            desvioApontado: findingText,
            acaoCorretiva: '',
            responsavel: '',
            prazo: '',
            status: 'Pendente',
            fotosCorrecao: [],
            comentarios: ["Plano de ação corretivo gerado automaticamente pelo sistema de auditoria 5S."],
            historico: [
              {
                data: auditDate,
                usuario: auditorName,
                acao: "Criação",
                detalhes: "Criado automaticamente por desvio em auditoria",
                requisito: reqLabel,
                ciclo: cycleLabel
              }
            ]
          });
        }
      }

      updatedItens.push(itemToSave);
    });

    // Update parent audits state
    let updatedAudits = [...auditorias];
    if (editingAuditId) {
      updatedAudits = updatedAudits.map(a => a.id === editingAuditId ? newAudit : a);
    } else {
      updatedAudits = [newAudit, ...updatedAudits.filter(a => a.id !== newAudit.id && a.codigo !== newAudit.codigo)];
    }

    onUpdateAudits(updatedAudits);
    onUpdateItens(updatedItens);
    onUpdateFotos(updatedFotos);
    onUpdatePlanos(updatedPlanos);

    onAddLog('Auditorias 5S', `${editingAuditId ? 'Editou' : 'Lançou'} auditoria ${auditCode} no setor ${sectorMatched.nome} (${status}) com índice ${scores.indiceConformidade}%`);

    showNotification(status === 'Rascunho' ? "Rascunho de auditoria salvo com sucesso!" : "Auditoria finalizada e homologada com sucesso! Planos de ação gerados para não-conformidades.");
    setActiveTab('historico');
  };

  // Delete Audit
  const handleDeleteAudit = (id: string, code: string) => {
    if (!allowDelete) {
      showNotification("Você não possui permissão para excluir auditorias.", "error");
      return;
    }
    setDeletingAudit({ id, code });
  };

  const confirmDeleteAudit = () => {
    if (!deletingAudit || !allowDelete) return;
    const { id, code } = deletingAudit;
    
    onUpdateAudits(auditorias.filter(a => a.id !== id));
    onUpdateItens(itens.filter(it => it.auditoriaId !== id));
    onUpdateFotos(fotos.filter(f => f.auditoriaId !== id));
    onUpdatePlanos(planos.filter(p => p.auditoriaId !== id));
    onAddLog('Auditorias 5S', `Excluiu auditoria 5S ${code}`);
    
    setDeletingAudit(null);
    showNotification(`Auditoria ${code} excluída com sucesso!`);
  };

  // Render score colors
  const getScoreColorClass = (score: number) => {
    if (score >= 90) return 'text-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200';
    if (score >= 80) return 'text-blue-500 bg-blue-50 dark:bg-blue-950/40 border-blue-200';
    if (score >= 70) return 'text-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200';
    if (score >= 60) return 'text-amber-500 bg-amber-50 dark:bg-amber-950/40 border-amber-200';
    return 'text-rose-500 bg-rose-50 dark:bg-rose-950/40 border-rose-200';
  };

  // Filtered lists
  const normalizedAudits = auditorias.map(a => {
    // 1. Resolve sector ID dynamically if missing
    let setorId = a.setorId;
    if (!setorId && a.setor) {
      const sectorMatched = setores.find(s => s.nome.toLowerCase() === a.setor.toLowerCase());
      if (sectorMatched) setorId = sectorMatched.id;
    }
    
    // 2. Resolve cycle ID dynamically if missing
    const cicloId = a.cicloId || 'ciclo-1';

    const isLegacy = isLegacyFivePointScaleAudit(a);
    const rawIndice = a.indiceConformidade !== undefined ? a.indiceConformidade : a.mediaGeral;

    return {
      ...a,
      setorId,
      cicloId,
      seiri: normalizeFiveSScoreValue(a.seiri, isLegacy),
      seiton: normalizeFiveSScoreValue(a.seiton, isLegacy),
      seiso: normalizeFiveSScoreValue(a.seiso, isLegacy),
      seiketsu: normalizeFiveSScoreValue(a.seiketsu, isLegacy),
      shitsuke: normalizeFiveSScoreValue(a.shitsuke, isLegacy),
      mediaGeral: normalizeFiveSScoreValue(a.mediaGeral, isLegacy),
      indiceConformidade: normalizeFiveSScoreValue(rawIndice, isLegacy)
    };
  });

  const filteredAudits = normalizedAudits.filter(a => {
    const matchSearch = a.codigo.toLowerCase().includes(searchTerm.toLowerCase()) || 
                        a.auditor.toLowerCase().includes(searchTerm.toLowerCase());
    const matchSector = selectedSector === 'TODOS' || 
                        a.setorId === selectedSector ||
                        a.setor === selectedSector ||
                        (setores.find(s => s.id === selectedSector)?.nome.toLowerCase() === (a.setor || '').toLowerCase());
    const matchCycle = selectedCycle === 'TODOS' || a.cicloId === selectedCycle;
    const matchStatus = activeTab === 'andamento' ? a.status === 'Rascunho' : a.status === 'Finalizada';

    return matchSearch && matchSector && matchCycle && matchStatus;
  });

  return (
    <div className="space-y-6">
      
      {/* Visual Navigation Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 p-1.5 gap-2 bg-slate-50 dark:bg-slate-950 rounded-xl">
        <button
          onClick={() => { setActiveTab('historico'); setViewingAudit(null); }}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
            activeTab === 'historico' && !viewingAudit
              ? 'bg-[#0B3A63] text-white shadow-xs'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-850'
          }`}
        >
          Histórico de Auditorias
        </button>
        <button
          onClick={() => { setActiveTab('andamento'); setViewingAudit(null); }}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
            activeTab === 'andamento'
              ? 'bg-[#0B3A63] text-white shadow-xs'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-850'
          }`}
        >
          Auditorias em Andamento (Rascunhos)
        </button>
        {allowCreate && (
          <button
            onClick={() => { handleStartNewAudit(); }}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center space-x-1 ${
              activeTab === 'nova'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-850'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova Auditoria</span>
          </button>
        )}
      </div>

      {/* --- REPORT VIEW MODAL --- */}
      {viewingAudit && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-850 pb-4">
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400">Relatório da Auditoria 5S</span>
              <h2 className="text-lg font-black text-slate-800 dark:text-slate-100">{viewingAudit.codigo} — {viewingAudit.setor}</h2>
            </div>
            <div className="flex space-x-2">
              <button 
                onClick={() => { window.focus(); window.print(); }}
                className="p-2 bg-slate-100 dark:bg-slate-800 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition-colors flex items-center space-x-1.5 text-xs font-bold"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimir</span>
              </button>
              <button 
                onClick={() => setViewingAudit(null)}
                className="p-2 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-500 hover:bg-slate-50 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-100 dark:border-slate-850">
            <div>
              <span className="text-[9px] uppercase font-bold text-slate-400">Auditor Responsável</span>
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mt-0.5">{viewingAudit.auditor}</p>
            </div>
            <div>
              <span className="text-[9px] uppercase font-bold text-slate-400">Data Realizada</span>
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mt-0.5 font-mono">{viewingAudit.dataAuditoria}</p>
            </div>
            <div>
              <span className="text-[9px] uppercase font-bold text-slate-400">Ciclo Associado</span>
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mt-0.5">{ciclos.find(c => c.id === viewingAudit.cicloId)?.nome || viewingAudit.cicloId}</p>
            </div>
            <div>
              <span className="text-[9px] uppercase font-bold text-slate-400">Índice de Conformidade</span>
              <div className="flex items-center space-x-2 mt-0.5">
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-black border font-mono ${getScoreColorClass(viewingAudit.indiceConformidade)}`}>
                  {viewingAudit.indiceConformidade}%
                </span>
                <span className="text-[10px] font-bold text-slate-500">
                  {getClassificationForIndex(viewingAudit.indiceConformidade, classificacoes).nome}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-3.5 pt-2">
            {[
              { name: 'S1', label: 'Utilização', score: viewingAudit.seiri, col: 'text-blue-500 bg-blue-50 dark:bg-blue-950/40' },
              { name: 'S2', label: 'Organização', score: viewingAudit.seiton, col: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-950/40' },
              { name: 'S3', label: 'Limpeza', score: viewingAudit.seiso, col: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-950/40' },
              { name: 'S4', label: 'Padronização', score: viewingAudit.seiketsu, col: 'text-pink-500 bg-pink-50 dark:bg-pink-950/40' },
              { name: 'S5', label: 'Disciplina', score: viewingAudit.shitsuke, col: 'text-amber-500 bg-amber-50 dark:bg-amber-950/40' },
            ].map(s => (
              <div key={s.name} className="border border-slate-100 dark:border-slate-800 p-3 rounded-lg flex items-center justify-between">
                <div>
                  <span className="text-[9px] font-bold text-slate-400 uppercase font-mono">{s.name} - {s.label}</span>
                  <span className="block text-sm font-black text-slate-800 dark:text-slate-200 mt-0.5 font-mono">{s.score}%</span>
                </div>
                <div className={`w-2.5 h-8 rounded-sm ${s.col.split(' ')[0]}`} />
              </div>
            ))}
          </div>

          {/* Galeria de Fotos Geral da Auditoria */}
          {(() => {
            const linkedPhotos = fotos.filter(f => f.auditoriaId === viewingAudit.id || f.auditoriaId === viewingAudit.codigo);
            const rawAuditPhotos = [
              ...linkedPhotos,
              ...(viewingAudit.fotos || []).filter(url => !linkedPhotos.some(f => f.url === url)).map((url, idx) => ({
                id: `audit-photo-${idx}`,
                auditoriaId: viewingAudit.id,
                requisitoId: '',
                url,
                legenda: `Evidência Fotográfica ${idx + 1}`
              }))
            ];

            const uniquePhotosByUrl = new Map<string, (typeof rawAuditPhotos)[number]>();
            rawAuditPhotos.forEach(photo => {
              const key = (photo.url || '').trim();
              if (!key) return;
              const existing = uniquePhotosByUrl.get(key);
              if (!existing) {
                uniquePhotosByUrl.set(key, photo);
              } else {
                const isGenericExisting = !existing.legenda || /^evidência fotográfica(\s+\d+)?$/i.test(existing.legenda.trim());
                const isBetterNext = Boolean(photo.legenda && !/^evidência fotográfica(\s+\d+)?$/i.test(photo.legenda.trim()));
                if (isGenericExisting && isBetterNext) {
                  uniquePhotosByUrl.set(key, photo);
                }
              }
            });
            const allAuditPhotos = Array.from(uniquePhotosByUrl.values());

            if (allAuditPhotos.length === 0) return null;

            return (
              <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-amber-500" />
                    <span>Galeria Geral de Evidências Fotográficas ({allAuditPhotos.length})</span>
                  </h3>
                  <span className="text-[10px] text-slate-400 font-bold">Clique para ampliar</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                  {allAuditPhotos.map((photo, pIdx) => (
                    <div 
                      key={photo.id || pIdx} 
                      className="relative group cursor-pointer border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden bg-white dark:bg-slate-900 shadow-xs hover:border-amber-500 transition-all" 
                      onClick={() => setLightboxImage(photo.url)}
                    >
                      <DriveImage url={photo.url} accessToken={accessToken} googleOAuthToken={googleOAuthToken} className="w-full h-24 object-cover group-hover:scale-105 transition-all" alt={photo.legenda || "Evidência"} />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center">
                        <Eye className="w-5 h-5 text-white" />
                      </div>
                      <div className="absolute bottom-0 left-0 right-0 bg-slate-950/80 text-[9px] text-white p-1 truncate text-center font-medium">
                        {photo.legenda || `Foto ${pIdx + 1}`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          <div className="space-y-3">
            <h3 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider">Anotações do Item Auditado:</h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden text-xs">
              {requisitos.filter(r => r.ativo && (r.setoresAplicaveis.includes("TODOS") || r.setoresAplicaveis.includes(viewingAudit.setorId))).map(req => {
                const item = itens.find(it => (it.auditoriaId === viewingAudit.id || it.auditoriaId === viewingAudit.codigo) && (it.requisitoId === req.id || it.requisitoId === req.codigo));
                
                // Busca fotos vinculadas diretamente a este requisito na tabela de fotos
                let reqPhotos = fotos.filter(f => 
                  (f.auditoriaId === viewingAudit.id || f.auditoriaId === viewingAudit.codigo) && 
                  (f.requisitoId === req.id || f.requisitoId === req.codigo || (item && f.itemAuditadoId === item.id))
                );

                // Se houver fotosMapa na auditoria, complementa sem duplicar
                if (reqPhotos.length === 0 && viewingAudit.fotosMapa && viewingAudit.fotosMapa.length > 0 && viewingAudit.fotos) {
                  const mappedEntries = viewingAudit.fotosMapa.filter(
                    m => m.requisitoId === req.id || m.requisitoId === req.codigo
                  );
                  if (mappedEntries.length > 0) {
                    reqPhotos = mappedEntries
                      .map((m, idx) => {
                        const url = viewingAudit.fotos?.[m.index];
                        if (!url) return null;
                        return {
                          id: m.fotoId || `audit-map-photo-${viewingAudit.id}-${req.id}-${idx}`,
                          itemAuditadoId: item?.id || '',
                          requisitoId: req.id,
                          auditoriaId: viewingAudit.id,
                          url,
                          legenda: m.legenda || 'Evidência fotográfica',
                          data: viewingAudit.dataAuditoria,
                          usuario: viewingAudit.auditor
                        };
                      })
                      .filter(Boolean) as Fotografia5S[];
                  }
                }

                // Fallback legado apenas se não houver registros na tabela de fotos nem fotosMapa
                const anyAuditPhotosInTable = fotos.some(
                  f => f.auditoriaId === viewingAudit.id || f.auditoriaId === viewingAudit.codigo
                );
                if (
                  reqPhotos.length === 0 &&
                  !anyAuditPhotosInTable &&
                  (!viewingAudit.fotosMapa || viewingAudit.fotosMapa.length === 0) &&
                  viewingAudit.fotos &&
                  viewingAudit.fotos.length > 0
                ) {
                  const auditActiveReqs = requisitos.filter(r => r.ativo && (r.setoresAplicaveis.includes("TODOS") || r.setoresAplicaveis.includes(viewingAudit.setorId)));
                  const nonConformingOrObsReqs = auditActiveReqs.filter(r => {
                    const itm = itens.find(i => (i.auditoriaId === viewingAudit.id || i.auditoriaId === viewingAudit.codigo) && (i.requisitoId === r.id || i.requisitoId === r.codigo));
                    return itm && (itm.observacoes?.trim() || itm.avaliacao !== 'Atende Totalmente');
                  });
                  const reqNonConfIdx = nonConformingOrObsReqs.findIndex(r => r.id === req.id);

                  if (nonConformingOrObsReqs.length <= 1 && (item?.observacoes?.trim() || item?.avaliacao !== 'Atende Totalmente')) {
                    reqPhotos = viewingAudit.fotos.map((url, pIdx) => ({
                      id: `audit-req-photo-${viewingAudit.id}-${req.id}-${pIdx}`,
                      itemAuditadoId: item?.id || '',
                      requisitoId: req.id,
                      auditoriaId: viewingAudit.id,
                      url,
                      legenda: 'Evidência fotográfica',
                      data: viewingAudit.dataAuditoria,
                      usuario: viewingAudit.auditor
                    }));
                  } else if (reqNonConfIdx >= 0 && nonConformingOrObsReqs.length === viewingAudit.fotos.length) {
                    const url = viewingAudit.fotos[reqNonConfIdx];
                    reqPhotos = [{
                      id: `audit-req-photo-${viewingAudit.id}-${req.id}-${reqNonConfIdx}`,
                      itemAuditadoId: item?.id || '',
                      requisitoId: req.id,
                      auditoriaId: viewingAudit.id,
                      url,
                      legenda: 'Evidência fotográfica',
                      data: viewingAudit.dataAuditoria,
                      usuario: viewingAudit.auditor
                    }];
                  }
                }
                
                return (
                  <div key={req.id} className="p-4 bg-white dark:bg-slate-900 hover:bg-slate-50/20 transition-all space-y-3">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex items-center space-x-1.5">
                          <span className="font-mono font-bold text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">{req.codigo}</span>
                          <span className="font-bold text-slate-800 dark:text-slate-100">{req.nome}</span>
                        </div>
                        <p className="text-[11px] text-slate-400">{req.descricao}</p>
                      </div>
                      <div className="flex items-center space-x-2">
                        {item?.reincidenciaCount && item.reincidenciaCount > 0 ? (
                          <span className="bg-red-50 dark:bg-rose-950/30 border border-red-200 text-rose-500 text-[9px] px-2 py-0.5 rounded-full font-bold">
                            ⚠️ Reincidente ({item.reincidenciaCount}x)
                          </span>
                        ) : null}
                        <span className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border ${
                          item?.avaliacao === 'Atende Totalmente' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                          item?.avaliacao === 'Atende Parcialmente' ? 'bg-amber-50 text-amber-600 border-amber-100' :
                          item?.avaliacao === 'Não Atende' ? 'bg-rose-50 text-rose-600 border-rose-100' :
                          'bg-slate-100 text-slate-500 border-slate-200'
                        }`}>
                          {item?.avaliacao || 'Sem Avaliação'}
                        </span>
                      </div>
                    </div>

                    {item?.observacoes && (
                      <div className="p-2.5 bg-slate-50 dark:bg-slate-950/40 rounded-lg text-[11px] text-slate-600 dark:text-slate-400 border-l-2 border-slate-300">
                        <span className="font-bold uppercase text-[9px] text-slate-400 block mb-0.5">Observações do Auditor:</span>
                        {item.observacoes}
                      </div>
                    )}

                    {item?.sugestaoCorretiva && (
                      <div className="p-2.5 bg-indigo-50/70 dark:bg-indigo-950/30 rounded-lg text-[11px] text-slate-700 dark:text-slate-300 border-l-2 border-indigo-400">
                        <span className="font-bold uppercase text-[9px] text-indigo-600 dark:text-indigo-400 block mb-0.5">Sugestão Corretiva:</span>
                        {item.sugestaoCorretiva}
                      </div>
                    )}

                    {reqPhotos.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5 pt-1">
                        {reqPhotos.map(photo => (
                          <div key={photo.id} className="relative group cursor-pointer border border-slate-100 dark:border-slate-800 rounded-lg overflow-hidden" onClick={() => setLightboxImage(photo.url)}>
                            <DriveImage url={photo.url} accessToken={accessToken} googleOAuthToken={googleOAuthToken} className="w-full h-24 object-cover group-hover:scale-105 transition-all" alt="Evidência" />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center">
                              <Eye className="w-5 h-5 text-white" />
                            </div>
                            <div className="absolute bottom-0 left-0 right-0 bg-slate-950/80 text-[9px] text-white p-1 truncate text-center">
                              {photo.legenda}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* --- NOVA AUDITORIA FORM --- */}
      {activeTab === 'nova' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-850 pb-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-800 dark:text-slate-100">
                {editingAuditId ? 'Editar Auditoria 5S' : 'Lançar Auditoria 5S'}
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Preencha as avaliações por senso e insira evidências fotográficas.</p>
            </div>
            <button 
              onClick={() => setActiveTab('historico')} 
              className="p-1.5 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-100 dark:border-slate-850">
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase">Setor Auditado</label>
              <select
                value={selectedSectorId}
                onChange={(e) => setSelectedSectorId(e.target.value)}
                className="w-full mt-1.5 bg-white dark:bg-slate-800 text-xs font-bold border border-slate-200 dark:border-slate-700 rounded-lg p-2"
              >
                {setores.map(s => {
                  const parent = s.consolidaNoSetorId ? setores.find(p => p.id === s.consolidaNoSetorId) : null;
                  return (
                    <option key={s.id} value={s.id}>
                      {s.nome} {s.participaRanking === false && parent ? `(Consolida no ${parent.nome})` : ''}
                    </option>
                  );
                })}
              </select>
              {(() => {
                const currentSec = setores.find(s => s.id === selectedSectorId);
                if (currentSec?.participaRanking === false && currentSec?.consolidaNoSetorId) {
                  const parentName = setores.find(p => p.id === currentSec.consolidaNoSetorId)?.nome || 'Administrativo';
                  return (
                    <div className="mt-1.5 p-1.5 rounded-md bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-800/60 text-[10px] text-indigo-800 dark:text-indigo-300 font-medium leading-tight flex items-start space-x-1">
                      <span className="shrink-0">ℹ️</span>
                      <span>Área de apoio: checklist e nota próprios, consolidando a média no <strong>{parentName}</strong> para o Ranking 5S.</span>
                    </div>
                  );
                }
                return null;
              })()}
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase">Ciclo de Auditoria</label>
              <select
                value={selectedCycleId}
                onChange={(e) => setSelectedCycleId(e.target.value)}
                className="w-full mt-1.5 bg-white dark:bg-slate-800 text-xs font-bold border border-slate-200 dark:border-slate-700 rounded-lg p-2"
              >
                {ciclos.map(c => (
                  <option key={c.id} value={c.id}>{c.nome}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase">Auditor Responsável</label>
              <input
                type="text"
                value={auditorName}
                onChange={(e) => setAuditorName(e.target.value)}
                className="w-full mt-1.5 bg-white dark:bg-slate-800 text-xs border border-slate-200 dark:border-slate-700 rounded-lg p-2 font-bold"
              />
            </div>

            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase">Data da Auditoria</label>
              <input
                type="date"
                value={auditDate}
                onChange={(e) => setAuditDate(e.target.value)}
                className="w-full mt-1.5 bg-white dark:bg-slate-800 text-xs border border-slate-200 dark:border-slate-700 rounded-lg p-2 font-mono font-bold"
              />
            </div>
          </div>

          {/* Core evaluations checklist */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-xs font-black text-slate-800 dark:text-slate-200 uppercase tracking-wider">Itens de Avaliação 5S:</h3>
              <button
                type="button"
                onClick={() => setIsSmartCaptureOpen(true)}
                disabled={!selectedSectorId}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-black bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white shadow-xs transition-all cursor-pointer shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Captura Rápida com IA</span>
              </button>
            </div>
            
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden text-xs">
              {requisitos.filter(r => r.ativo && (r.setoresAplicaveis.includes("TODOS") || r.setoresAplicaveis.includes(selectedSectorId))).map((req) => {
                const evalVal = evaluations[req.id] || 'Atende Totalmente';
                
                // Automatic reincidência preview calculation
                const reinc = selectedSectorId 
                  ? checkReincidencia(selectedSectorId, req.id, auditDate, auditorias, itens)
                  : { count: 0 };

                return (
                  <div key={req.id} className="p-4 bg-white dark:bg-slate-900 space-y-4 hover:bg-slate-50/10 transition-colors">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="space-y-0.5 max-w-xl">
                        <div className="flex items-center space-x-1.5">
                          <span className="font-mono font-bold text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">{req.codigo}</span>
                          <span className="font-bold text-slate-800 dark:text-slate-100">{req.nome}</span>
                          {reinc.count > 0 && (
                            <span className="bg-red-50 dark:bg-rose-950/30 border border-red-200 text-rose-500 text-[9px] px-2 py-0.5 rounded-full font-bold">
                              ⚠️ Reincidente ({reinc.count}º ciclo)
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 leading-relaxed">{req.descricao}</p>
                      </div>

                      {/* Evaluations radios */}
                      <div className="flex flex-wrap gap-2">
                        {['Atende Totalmente', 'Atende Parcialmente', 'Não Atende', 'Não Aplicável'].map((ev) => (
                          <button
                            key={ev}
                            type="button"
                            onClick={() => setEvaluations(prev => ({ ...prev, [req.id]: ev as any }))}
                            className={`px-3 py-1.5 rounded-lg border text-[10px] font-bold transition-all ${
                              evalVal === ev 
                                ? ev === 'Atende Totalmente' ? 'bg-emerald-500 text-white border-emerald-600' :
                                  ev === 'Atende Parcialmente' ? 'bg-amber-500 text-slate-950 border-amber-600' :
                                  ev === 'Não Atende' ? 'bg-rose-500 text-white border-rose-600' :
                                  'bg-slate-600 text-white border-slate-700'
                                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {ev}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Cartão de Plano Anterior no Prazo */}
                    {(inDeadlinePlansByReqId[req.id] || []).length > 0 && (() => {
                      const activePlansForReq = inDeadlinePlansByReqId[req.id];
                      const primaryPlan = activePlansForReq[0];
                      const isCollapsed = Boolean(collapsedActivePlans[req.id]);
                      const formatDaysRelativeToAudit = (entry: ActivePriorPlanInfo) => {
                        if (entry.isAuditDateToday) {
                          if (entry.daysRemaining === 0) return 'Vence hoje';
                          return entry.daysRemaining === 1 ? '1 dia restante' : `${entry.daysRemaining} dias restantes`;
                        }
                        if (entry.daysRemaining === 0) {
                          return `Vencia na data da auditoria (${entry.auditDateFormatted})`;
                        }
                        const unit = entry.daysRemaining === 1 ? 'dia' : 'dias';
                        return `${entry.daysRemaining} ${unit} após a auditoria (${entry.auditDateFormatted})`;
                      };
                      const daysLabel = formatDaysRelativeToAudit(primaryPlan);

                      return (
                        <div className="rounded-xl border border-amber-300/90 dark:border-amber-700/60 bg-amber-50/75 dark:bg-amber-950/20 overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setCollapsedActivePlans(prev => ({ ...prev, [req.id]: !prev[req.id] }))}
                            className="w-full px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-amber-100/50 dark:hover:bg-amber-900/20 transition-colors cursor-pointer"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wide text-amber-800 dark:text-amber-300">
                                <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                Plano Anterior no Prazo
                                {activePlansForReq.length > 1 ? ` (${activePlansForReq.length})` : ''}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-[10px] font-bold font-mono text-amber-900 dark:text-amber-200">
                                Prazo: {primaryPlan.prazoFormatted} • {daysLabel}
                              </span>
                              <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                                primaryPlan.plan.status === 'Atrasado'
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                                  : primaryPlan.plan.status === 'Em Andamento'
                                    ? 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300'
                                    : 'bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              }`}>
                                {primaryPlan.plan.status === 'Atrasado' ? 'Status atual: Atrasado' : primaryPlan.plan.status}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 text-[10px] text-amber-800/80 dark:text-amber-300/80 font-semibold">
                              {primaryPlan.photos.length > 0 && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/70 dark:bg-slate-900/50 border border-amber-200 dark:border-amber-800/60">
                                  <ImageIcon className="w-3 h-3" />
                                  {primaryPlan.photos.length} {primaryPlan.photos.length === 1 ? 'foto anterior' : 'fotos anteriores'}
                                </span>
                              )}
                              <span className="font-mono hidden sm:inline">
                                {primaryPlan.audit.codigo} ({formatIsoToBrDate(primaryPlan.audit.dataAuditoria)})
                              </span>
                              {isCollapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                            </div>
                          </button>

                          {!isCollapsed && (
                            <div className="px-3 pb-3 pt-2 border-t border-amber-200/70 dark:border-amber-800/40 space-y-3">
                              {activePlansForReq.map((entry, idx) => {
                                const entryDaysLabel = formatDaysRelativeToAudit(entry);

                                return (
                                  <div
                                    key={entry.plan.id}
                                    className={`${idx > 0 ? 'pt-3 border-t border-amber-200/60 dark:border-amber-800/40' : ''} space-y-2.5`}
                                  >
                                    {activePlansForReq.length > 1 && (
                                      <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold text-amber-900 dark:text-amber-200">
                                        <span className="font-mono">{entry.audit.codigo} ({formatIsoToBrDate(entry.audit.dataAuditoria)})</span>
                                        <span>•</span>
                                        <span className="font-mono">Prazo: {entry.prazoFormatted} ({entryDaysLabel})</span>
                                        <span>•</span>
                                        <span>{entry.plan.status === 'Atrasado' ? 'Status atual: Atrasado' : entry.plan.status}</span>
                                      </div>
                                    )}

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
                                      <div className="bg-white/85 dark:bg-slate-900/70 border border-amber-200/80 dark:border-amber-800/50 rounded-lg p-2.5 space-y-1">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-[9px] font-black uppercase text-slate-400">Ocorrência / Desvio Anterior</span>
                                          <span className="text-[9px] font-mono text-slate-400">
                                            {entry.audit.codigo} • {formatIsoToBrDate(entry.audit.dataAuditoria)}
                                          </span>
                                        </div>
                                        <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                                          {entry.observacaoAnterior || entry.desvioTexto || 'Sem descrição detalhada do desvio.'}
                                        </p>
                                      </div>

                                      <div className="bg-white/85 dark:bg-slate-900/70 border border-amber-200/80 dark:border-amber-800/50 rounded-lg p-2.5 space-y-1">
                                        <div className="flex items-center justify-between gap-2">
                                          <span className="text-[9px] font-black uppercase text-slate-400">Ação Corretiva no Plano</span>
                                          {entry.plan.responsavel && (
                                            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-slate-500 dark:text-slate-400">
                                              <User className="w-2.5 h-2.5" />
                                              {entry.plan.responsavel}
                                            </span>
                                          )}
                                        </div>
                                        <p className={`leading-relaxed ${entry.acaoTexto ? 'text-slate-700 dark:text-slate-200' : 'text-slate-400 italic'}`}>
                                          {entry.acaoTexto || 'Ação corretiva ainda não preenchida no plano.'}
                                        </p>
                                      </div>
                                    </div>

                                    {entry.photos.length > 0 && (
                                      <div className="space-y-1">
                                        <span className="block text-[9px] font-bold uppercase text-amber-800/80 dark:text-amber-300/80">
                                          Evidências Anteriores (clique para ampliar e comparar)
                                        </span>
                                        <div className="flex flex-wrap gap-2">
                                          {entry.photos.map((photo, pIdx) => (
                                            <button
                                              key={`${entry.plan.id}-photo-${pIdx}`}
                                              type="button"
                                              onClick={() => setLightboxImage(photo.url)}
                                              className="relative group w-16 h-16 rounded-lg overflow-hidden border border-amber-300 dark:border-amber-700 bg-black shrink-0 shadow-xs cursor-pointer"
                                              title={`${photo.legenda} — clique para ampliar`}
                                            >
                                              <DriveImage
                                                url={photo.url}
                                                accessToken={accessToken}
                                                googleOAuthToken={googleOAuthToken}
                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                                alt={photo.legenda}
                                              />
                                              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                                                <Eye className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
                                              </div>
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}

                              <p className="text-[10px] text-amber-900/80 dark:text-amber-300/85 font-medium pt-0.5">
                                Compare com o cenário atual: se for a mesma ocorrência já tratada neste plano dentro do prazo, remova a evidência desta auditoria e ajuste a avaliação do requisito antes de finalizar.
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Observations & Corrective Suggestion fields */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                      <div className="space-y-2">
                        <div className="space-y-1">
                          <label className="block text-[9px] font-bold text-slate-400 uppercase">Observações do Requisito</label>
                          <input
                            type="text"
                            placeholder="Digite anotações ou desvios identificados..."
                            value={obsMap[req.id] || ''}
                            onChange={(e) => setObsMap(prev => ({ ...prev, [req.id]: e.target.value }))}
                            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-xs"
                          />
                        </div>
                        {(suggestedActionMap[req.id] || evalVal === 'Atende Parcialmente' || evalVal === 'Não Atende') && (
                          <div className="space-y-1">
                            <label className="block text-[9px] font-bold text-indigo-500 dark:text-indigo-400 uppercase">Sugestão Corretiva</label>
                            <input
                              type="text"
                              placeholder="Ação corretiva sugerida pela IA ou auditor..."
                              value={suggestedActionMap[req.id] || ''}
                              onChange={(e) => setSuggestedActionMap(prev => ({ ...prev, [req.id]: e.target.value }))}
                              className="w-full bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/80 dark:border-indigo-900/50 rounded-lg p-2 text-xs"
                            />
                          </div>
                        )}
                      </div>

                      {/* Evidence Photo upload & live camera */}
                      <div className="space-y-1">
                        <label className="block text-[9px] font-bold text-slate-400 uppercase">Evidências Fotográficas</label>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setCameraModal({
                              isOpen: true,
                              reqId: req.id,
                              reqName: `${req.codigo} - ${req.nome}`,
                              initialPhotoIndex: null
                            })}
                            className="cursor-pointer bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 px-3 py-2 rounded-lg text-[10px] font-black flex items-center justify-center space-x-1.5 border border-amber-500/30 transition-all shrink-0 shadow-xs"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>Câmera ao Vivo / Foto</span>
                          </button>

                          {(tempPhotos[req.id] || []).length > 0 && (
                            <button
                              type="button"
                              onClick={() => setCameraModal({
                                isOpen: true,
                                reqId: req.id,
                                reqName: `${req.codigo} - ${req.nome}`,
                                initialPhotoIndex: 0
                              })}
                              className="cursor-pointer bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 px-2.5 py-2 rounded-lg text-[10px] font-black flex items-center justify-center space-x-1 border border-indigo-200 dark:border-indigo-800 transition-all shrink-0 shadow-2xs"
                              title="Analisar foto já anexada deste item com IA"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-300" />
                              <span>Analisar Foto com IA</span>
                            </button>
                          )}

                          <div className="flex flex-wrap gap-2 overflow-x-auto py-1">
                            {(tempPhotos[req.id] || []).map((pht, pIdx) => (
                              <div
                                key={pIdx}
                                className="relative group w-14 h-14 rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700 bg-black shrink-0 shadow-xs"
                                title={
                                  pht.avaliacao
                                    ? `${pht.legend || `Foto ${pIdx + 1}`} • ${pht.avaliacao}`
                                    : (pht.legend || `Foto ${pIdx + 1}`)
                                }
                              >
                                <DriveImage
                                  url={pht.file}
                                  accessToken={accessToken}
                                  googleOAuthToken={googleOAuthToken}
                                  className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-all"
                                  alt={pht.legend || 'Evidência'}
                                  onClick={() => setLightboxImage(pht.file)}
                                />
                                <div className="absolute bottom-0 inset-x-0 bg-black/75 text-[8px] text-white font-medium px-1 py-0.5 truncate text-center pointer-events-none flex items-center justify-center gap-1">
                                  {pht.avaliacao && (
                                    <span
                                      className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${
                                        pht.avaliacao === 'Atende Totalmente'
                                          ? 'bg-emerald-400'
                                          : pht.avaliacao === 'Atende Parcialmente'
                                            ? 'bg-amber-400'
                                            : 'bg-rose-400'
                                      }`}
                                    />
                                  )}
                                  <span className="truncate">{pht.legend || `Foto ${pIdx + 1}`}</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setMovingPhoto({ fromReqId: req.id, index: pIdx });
                                  }}
                                  className="absolute top-1 left-1 bg-blue-600/90 hover:bg-blue-700 text-white rounded-full p-1 shadow-md opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                                  title="Mover foto para outro item"
                                >
                                  <ArrowRightLeft className="w-2.5 h-2.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleRemovePhoto(req.id, pIdx);
                                  }}
                                  className="absolute top-1 right-1 bg-rose-600 hover:bg-rose-700 text-white rounded-full p-1 shadow-md transition-all cursor-pointer"
                                  title="Remover foto"
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 pt-2">
            <label className="block text-[10px] font-black text-slate-500 uppercase">Observações Gerais da Auditoria</label>
            <textarea
              placeholder="Descreva as percepções gerais, comprometimento do setor, ou pontos de destaque..."
              value={generalObs}
              onChange={(e) => setGeneralObs(e.target.value)}
              rows={3}
              className="w-full bg-slate-50 dark:bg-slate-800 leading-relaxed border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-xs"
            />
          </div>

          {/* Action buttons */}
          <div className="flex justify-end space-x-3 border-t border-slate-100 dark:border-slate-850 pt-4">
            <button
              onClick={() => setActiveTab('historico')}
              disabled={isUploadingToDrive}
              className="px-4 py-2 border border-slate-200 dark:border-slate-800 text-slate-500 text-xs font-bold rounded-lg hover:bg-slate-50 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              onClick={() => handleSaveAudit('Rascunho')}
              disabled={isUploadingToDrive}
              className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-lg hover:bg-slate-200 disabled:opacity-50"
            >
              {isUploadingToDrive ? 'Sincronizando...' : 'Salvar como Rascunho'}
            </button>
            <button
              onClick={() => handleSaveAudit('Finalizada')}
              disabled={isUploadingToDrive}
              className="px-4 py-2 bg-amber-500 text-slate-950 text-xs font-bold rounded-lg hover:bg-amber-600 flex items-center space-x-1.5 disabled:opacity-50"
            >
              {isUploadingToDrive ? (
                <>
                  <svg className="animate-spin h-4 w-4 text-slate-950" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  <span>Enviando p/ Drive...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Finalizar e Homologar</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* --- AUDITS LIST --- */}
      {activeTab !== 'nova' && !viewingAudit && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          
          {/* SEARCH AND FILTERS */}
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar por código, auditor..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs border border-slate-200 dark:border-slate-700 rounded-lg pl-9 pr-3 py-2"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 shrink-0">
              <select
                value={selectedSector}
                onChange={(e) => setSelectedSector(e.target.value)}
                className="bg-slate-50 dark:bg-slate-800 text-[10px] border border-slate-200 dark:border-slate-700 rounded-lg p-2 font-bold cursor-pointer"
                title="Filtrar por Setor Auditado"
              >
                <option value="TODOS">Todos Setores</option>
                {setores.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.nome}
                  </option>
                ))}
              </select>

              <select
                value={selectedCycle}
                onChange={(e) => setSelectedCycle(e.target.value)}
                className="bg-slate-50 dark:bg-slate-800 text-[10px] border border-slate-200 dark:border-slate-700 rounded-lg p-2 font-bold"
              >
                <option value="TODOS">Todos Ciclos</option>
                {ciclos.map(c => (
                  <option key={c.id} value={c.id}>{c.nome}</option>
                ))}
              </select>
            </div>
          </div>

          {/* TABLE */}
          <div className="overflow-x-auto rounded-lg border border-slate-100 dark:border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 font-bold border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="p-3">Código</th>
                  <th className="p-3">Setor / Data</th>
                  <th className="p-3 text-center">Utilização (S1)</th>
                  <th className="p-3 text-center">Organização (S2)</th>
                  <th className="p-3 text-center">Limpeza (S3)</th>
                  <th className="p-3 text-center">Padronização (S4)</th>
                  <th className="p-3 text-center">Disciplina (S5)</th>
                  <th className="p-3 text-center">Índice Conformidade</th>
                  <th className="p-3 text-right no-print">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                {filteredAudits.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-slate-400 italic">
                      Nenhuma auditoria encontrada com os parâmetros informados.
                    </td>
                  </tr>
                ) : (
                    filteredAudits.map((item) => {
                      const existingPhotos = fotos.filter(f => f.auditoriaId === item.id || (item.codigo && f.auditoriaId === item.codigo));
                      const uniquePhotoUrls = new Set<string>();
                      existingPhotos.forEach(f => {
                        if (f.url?.trim()) uniquePhotoUrls.add(f.url.trim());
                      });
                      (item.fotos || []).forEach(url => {
                        if (url?.trim()) uniquePhotoUrls.add(url.trim());
                      });
                      const photoCount = uniquePhotoUrls.size;

                      return (
                        <tr key={item.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-800/10">
                          <td className="p-3 font-mono font-bold text-slate-500">
                            {item.codigo}
                          </td>
                          <td className="p-3 space-y-0.5">
                            <div className="flex items-center gap-2">
                              <p className="font-extrabold text-slate-800 dark:text-slate-200">
                                {setores.find(s => s.id === item.setorId)?.nome || item.setor}
                              </p>
                              {(() => {
                                const auditSector = setores.find(s => s.id === item.setorId || s.nome.toLowerCase() === (item.setor || '').toLowerCase());
                                if (auditSector?.participaRanking === false && auditSector?.consolidaNoSetorId) {
                                  const parentName = setores.find(p => p.id === auditSector.consolidaNoSetorId)?.nome || 'Administrativo';
                                  return (
                                    <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-xs bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 border border-indigo-200/60" title={`As notas desta auditoria consolidam na nota final do ${parentName} no ranking`}>
                                      Consolida no {parentName}
                                    </span>
                                  );
                                }
                                return null;
                              })()}
                              {photoCount > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setViewingAudit(item)}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200/50 hover:bg-amber-100 transition-colors"
                                  title="Ver fotos da auditoria"
                                >
                                  <Camera className="w-2.5 h-2.5" />
                                  <span>{photoCount} {photoCount === 1 ? 'foto' : 'fotos'}</span>
                                </button>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-400">
                              {item.dataAuditoria} — <span className="font-semibold">{item.auditor}</span>
                            </p>
                          </td>
                          <td className="p-3 text-center font-mono font-bold text-blue-500">{item.seiri}%</td>
                          <td className="p-3 text-center font-mono font-bold text-indigo-500">{item.seiton}%</td>
                          <td className="p-3 text-center font-mono font-bold text-emerald-500">{item.seiso}%</td>
                          <td className="p-3 text-center font-mono font-bold text-pink-500">{item.seiketsu}%</td>
                          <td className="p-3 text-center font-mono font-bold text-amber-500">{item.shitsuke}%</td>
                          <td className="p-3 text-center">
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-black border font-mono ${getScoreColorClass(item.indiceConformidade)}`}>
                              {item.indiceConformidade}%
                            </span>
                          </td>
                          <td className="p-3 text-right space-x-1.5 no-print">
                            <button 
                              onClick={() => setViewingAudit(item)}
                              className="p-1 text-slate-400 hover:text-[#0B3A63] dark:hover:text-sky-400 inline-flex items-center justify-center"
                              title="Ver Relatório Detalhado"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                            {allowEdit && (
                              <button 
                                onClick={() => handleStartNewAudit(item)}
                                className="p-1 text-slate-400 hover:text-blue-500 inline-flex items-center justify-center cursor-pointer"
                                title={item.status === 'Rascunho' ? "Continuar Rascunho" : "Editar Auditoria"}
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {allowDelete && (
                              <button 
                                onClick={() => handleDeleteAudit(item.id, item.codigo)}
                                className="p-1 text-slate-400 hover:text-rose-500 inline-flex items-center justify-center cursor-pointer"
                                title="Remover"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* --- LIGHTBOX --- */}
      {lightboxImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs no-print" onClick={() => setLightboxImage(null)}>
          <div className="relative max-w-3xl w-full max-h-[85vh] overflow-hidden flex items-center justify-center">
            <DriveImage url={lightboxImage} accessToken={accessToken} googleOAuthToken={googleOAuthToken} className="max-w-full max-h-full object-contain rounded-xl" alt="Evidence Large" />
            <button className="absolute top-4 right-4 bg-black/60 hover:bg-black/80 text-white rounded-full p-2" onClick={() => setLightboxImage(null)}>
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* --- CUSTOM DELETE CONFIRMATION MODAL --- */}
      {deletingAudit && (
        <div className="fixed inset-0 z-55 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs no-print">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/30 flex items-center justify-center text-rose-500 mx-auto">
                <Trash2 className="w-6 h-6" />
              </div>
              <h3 className="text-base font-black text-slate-800 dark:text-slate-100">Excluir Auditoria 5S</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Tem certeza que deseja excluir a auditoria <span className="font-bold font-mono text-slate-700 dark:text-slate-200">{deletingAudit.code}</span>? Todos os itens, avaliações e fotos vinculados serão deletados permanentemente. Esta ação não poderá ser desfeita.
              </p>
            </div>
            <div className="flex space-x-3 pt-2">
              <button
                onClick={() => setDeletingAudit(null)}
                className="flex-1 py-2 px-4 border border-slate-200 dark:border-slate-800 rounded-lg text-xs font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-850 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={confirmDeleteAudit}
                className="flex-1 py-2 px-4 bg-rose-500 hover:bg-rose-600 text-white rounded-lg text-xs font-bold transition-colors"
              >
                Sim, Excluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MOVE PHOTO TO ANOTHER ITEM MODAL --- */}
      {movingPhoto && (
        <div className="fixed inset-0 z-55 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs no-print" onClick={() => setMovingPhoto(null)}>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 max-w-md w-full shadow-2xl space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <ArrowRightLeft className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-black text-slate-800 dark:text-slate-100">Mover Evidência para Outro Item</h3>
              </div>
              <button onClick={() => setMovingPhoto(null)} className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
              {requisitos
                .filter(r => r.ativo && (r.setoresAplicaveis.includes("TODOS") || r.setoresAplicaveis.includes(selectedSectorId)))
                .map(req => {
                  const isCurrent = req.id === movingPhoto.fromReqId;
                  return (
                    <button
                      key={req.id}
                      type="button"
                      disabled={isCurrent}
                      onClick={() => handleMovePhoto(movingPhoto.fromReqId, movingPhoto.index, req.id)}
                      className={`w-full text-left px-3 py-2.5 text-xs flex items-center justify-between transition-colors ${
                        isCurrent
                          ? 'bg-slate-50 dark:bg-slate-800/50 text-slate-400 cursor-not-allowed'
                          : 'hover:bg-blue-50 dark:hover:bg-blue-950/30 text-slate-700 dark:text-slate-200 cursor-pointer'
                      }`}
                    >
                      <span className="truncate pr-2">
                        <strong className="font-mono mr-1.5">{req.codigo}</strong>
                        {req.nome}
                      </span>
                      {isCurrent && <span className="text-[10px] font-bold text-slate-400 shrink-0">Atual</span>}
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* --- FIVE S LIVE CAMERA MODAL --- */}
      <FiveSCameraModal
        isOpen={cameraModal.isOpen}
        onClose={() => setCameraModal({ isOpen: false, reqId: '', reqName: '', initialPhotoIndex: null })}
        onCapture={handleCapturePhotoFromModal}
        title={
          cameraModal.initialPhotoIndex !== null && cameraModal.initialPhotoIndex !== undefined
            ? `Analisar Evidência — ${cameraModal.reqName}`
            : `Câmera em Tempo Real — ${cameraModal.reqName}`
        }
        defaultLegend="Evidência fotográfica"
        existingPhotos={(tempPhotos[cameraModal.reqId] || []).map((p, idx) => ({
          url: p.file,
          legend: p.legend,
          index: idx
        }))}
        initialPhotoIndex={cameraModal.initialPhotoIndex ?? null}
        resolveImageUrl={resolveStoredPhotoToBase64}
        aiContext={(() => {
          const matchedReq = requisitos.find(r => r.id === cameraModal.reqId);
          if (!matchedReq) return undefined;
          const sectorName = setores.find(s => s.id === selectedSectorId)?.nome || 'Setor 5S';
          return {
            sectorName,
            requirement: {
              id: matchedReq.id,
              codigo: matchedReq.codigo,
              nome: matchedReq.nome,
              descricao: matchedReq.descricao,
              sensoId: matchedReq.sensoId
            }
          };
        })()}
      />

      {/* --- FIVE S SMART CHECKLIST CAPTURE MODAL --- */}
      <FiveSSmartCaptureModal
        isOpen={isSmartCaptureOpen}
        onClose={() => setIsSmartCaptureOpen(false)}
        sectorName={setores.find(s => s.id === selectedSectorId)?.nome || 'Setor 5S'}
        requirements={requisitos.filter(
          r => r.ativo && (r.setoresAplicaveis.includes("TODOS") || r.setoresAplicaveis.includes(selectedSectorId))
        )}
        existingAuditPhotos={Object.entries(tempPhotos).flatMap(([reqId, rawList]) => {
          const req = requisitos.find(r => r.id === reqId);
          const list = Array.isArray(rawList) ? rawList : [];
          if (!req || list.length === 0) return [];
          return list.map((p, idx) => ({
            id: `${reqId}-${idx}`,
            reqId,
            reqCode: req.codigo,
            reqName: req.nome,
            legend: p.legend || `Evidência ${req.codigo}`,
            url: p.file,
            photoIndex: idx
          }));
        })}
        resolveImageUrl={resolveStoredPhotoToBase64}
        onApplyFindings={handleApplySmartCapture}
      />

      {/* --- CUSTOM FEEDBACK TOAST --- */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-55 bg-slate-900 dark:bg-slate-800 text-white border border-slate-800 dark:border-slate-700 rounded-xl p-4 shadow-2xl flex items-center space-x-3 animate-in slide-in-from-bottom-5 max-w-sm no-print">
          <div className={`p-1.5 rounded-lg shrink-0 ${toastMessage.type === 'success' ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'}`}>
            <Check className="w-4 h-4" />
          </div>
          <p className="text-xs font-bold leading-tight">{toastMessage.text}</p>
        </div>
      )}
    </div>
  );
};

// Componente para exibir imagem com suporte a URLs gdrive:// e Base64
const DriveImage: React.FC<{ 
  url: string; 
  accessToken?: string | null; 
  googleOAuthToken?: string | null;
  className?: string; 
  alt?: string; 
  onClick?: () => void;
}> = ({ url, accessToken, googleOAuthToken, className, alt, onClick }) => {
  const [src, setSrc] = useState<string>(url || '');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<boolean>(false);

  useEffect(() => {
    if (!url) {
      setSrc('');
      return;
    }
    if (url.startsWith('gdrive://')) {
      const fileId = url.replace('gdrive://', '');
      const validToken = (googleOAuthToken && googleDriveService.isGoogleAccessToken(googleOAuthToken))
        ? googleOAuthToken
        : (googleDriveService.isGoogleAccessToken(accessToken) ? accessToken : null);

      if (!validToken) {
        setError(true);
        return;
      }
      setLoading(true);
      setError(false);
      googleDriveService.getFileBlobUrl(fileId, validToken)
        .then(blobUrl => {
          setSrc(blobUrl);
          setLoading(false);
        })
        .catch(err => {
          console.warn('[DriveImage] Error loading image from Google Drive:', err);
          setError(true);
          setLoading(false);
        });
    } else {
      setSrc(url);
      setLoading(false);
      setError(false);
    }
  }, [url, accessToken, googleOAuthToken]);

  if (loading) {
    return (
      <div className={`flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800/50 animate-pulse text-slate-400 p-2 ${className}`}>
        <span className="text-[9px] font-bold">Carregando foto...</span>
      </div>
    );
  }

  if (error || !src) {
    return (
      <div className={`flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800/60 text-slate-400 text-[9px] p-2 text-center border border-slate-200 dark:border-slate-750 ${className}`}>
        <span>Evidência</span>
      </div>
    );
  }

  return (
    <img 
      src={src} 
      alt={alt || "Evidência"} 
      className={className} 
      onClick={onClick} 
      onError={() => setError(true)}
      referrerPolicy="no-referrer"
    />
  );
};

