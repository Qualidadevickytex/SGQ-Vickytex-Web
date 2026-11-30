import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { UserRepository } from '../../services/database/repositories/user.repository';
import { UserAccount } from '../../types/user';
import { 
  Search, 
  X, 
  AlertTriangle, 
  FileText, 
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Eye,
  User,
  Plus,
  RefreshCw,
  FolderOpen,
  MessageSquare,
  LayoutList,
  LayoutGrid,
  Trash2,
  History,
  ZoomIn,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon
} from 'lucide-react';
import { 
  Setor5S, 
  Requisito5S, 
  ItemAuditado, 
  Fotografia5S, 
  PlanoAcao5S,
  Auditoria5S,
  Senso5S,
  CicloAuditoria
} from '../../types/fiveS';
import { compressImage } from '../../utils/imageCompressor';
import { getCiclos, getEffectivePlanStatus, getFotografias, getLocalTodayIso } from '../../utils/fiveSStore';
import { FiveSCameraModal } from './FiveSCameraModal';

interface FiveSActionPlansProps {
  planos: PlanoAcao5S[];
  itens: ItemAuditado[];
  auditorias: Auditoria5S[];
  setores: Setor5S[];
  requisitos: Requisito5S[];
  ciclos?: CicloAuditoria[];
  fotos?: Fotografia5S[];
  onUpdatePlanos: (data: PlanoAcao5S[]) => void;
  onAddLog: (action: string, details: string) => void;
  canModify: boolean;
  currentUserName?: string;
}

export const FiveSActionPlans: React.FC<FiveSActionPlansProps> = ({
  planos,
  itens,
  auditorias,
  setores,
  requisitos,
  ciclos: propCiclos,
  fotos: propFotos,
  onUpdatePlanos,
  onAddLog,
  canModify,
  currentUserName = 'Mariana Silva'
}) => {
  const { user } = useAuth();
  const [activeSubTab, setActiveSubTab] = useState<'planos' | 'ncs' | 'reincidencias'>('planos');

  // Search/Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('TODOS');
  const [filterSector, setFilterSector] = useState('TODOS');
  const [filterOnlyMySectors, setFilterOnlyMySectors] = useState(false);
  const [viewMode, setViewMode] = useState<'lista' | 'cards'>('lista');

  // Editing Action Plan modal
  const [registeredUsers, setRegisteredUsers] = useState<UserAccount[]>([]);
  const [editingPlan, setEditingPlan] = useState<PlanoAcao5S | null>(null);
  const [planDesvio, setPlanDesvio] = useState('');
  const [planAction, setPlanAction] = useState('');
  const [planResp, setPlanResp] = useState('');
  const [planRespId, setPlanRespId] = useState('');
  const [planRespEmail, setPlanRespEmail] = useState('');
  const [planDeadline, setPlanDeadline] = useState('');
  const [planStatus, setPlanStatus] = useState<'Pendente' | 'Em Andamento' | 'Concluído' | 'Atrasado'>('Pendente');
  const [planConclusionDate, setPlanConclusionDate] = useState('');
  const [newComment, setNewComment] = useState('');
  const [correctionPhotos, setCorrectionPhotos] = useState<string[]>([]);
  const [isLiveCameraOpen, setIsLiveCameraOpen] = useState(false);
  const [photoPreviewState, setPhotoPreviewState] = useState<{
    items: { url: string; legenda?: string; origem: string }[];
    index: number;
  } | null>(null);

  useEffect(() => {
    UserRepository.findAll().then((res) => {
      if (res.success && Array.isArray(res.data)) {
        setRegisteredUsers(res.data);
      }
    }).catch(() => {});

    const unsub = UserRepository.subscribe((items) => {
      if (Array.isArray(items)) {
        setRegisteredUsers(items);
      }
    });
    return () => unsub();
  }, []);

  const selectableUsers = useMemo(() => {
    return [...registeredUsers]
      .filter(u => u && u.status !== 'Inativo' && (u.name || u.email))
      .sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email, 'pt-BR'));
  }, [registeredUsers]);

  const findMatchedUser = (plan: PlanoAcao5S): UserAccount | undefined => {
    const respLower = (plan.responsavel || '').trim().toLowerCase();
    const emailLower = (plan.responsavelEmail || '').trim().toLowerCase();
    return registeredUsers.find(u =>
      (plan.responsavelId && u.id === plan.responsavelId) ||
      (emailLower && u.email?.trim().toLowerCase() === emailLower) ||
      (respLower && (u.email?.trim().toLowerCase() === respLower || u.name?.trim().toLowerCase() === respLower))
    );
  };

  const resolvePlanOwnerDisplay = (plan: PlanoAcao5S) => {
    const matched = findMatchedUser(plan);
    const name = matched?.name || plan.responsavel || '';
    const email = plan.responsavelEmail || matched?.email || (plan.responsavel?.includes('@') ? plan.responsavel : '');
    return {
      name,
      email: email && email.toLowerCase() !== name.toLowerCase() ? email : ''
    };
  };

  const resolvePlanTexts = (plan: PlanoAcao5S) => {
    const autoPrefix = 'Desvio identificado no requisito ';
    if (plan.desvioApontado !== undefined || plan.acaoCorretiva !== undefined) {
      return {
        desvio: plan.desvioApontado || plan.descricao,
        acao: plan.acaoCorretiva ?? ''
      };
    }
    if ((plan.descricao || '').startsWith(autoPrefix)) {
      return {
        desvio: plan.descricao,
        acao: ''
      };
    }
    const req = requisitos.find(r => r.id === plan.requisitoId);
    const auditItem = itens.find(it => it.auditoriaId === plan.auditoriaId && it.requisitoId === plan.requisitoId);
    if (req) {
      const reconstructed = `Desvio identificado no requisito ${req.codigo}: ${req.descricao}. Observação: ${auditItem?.observacoes || 'Sem observações'}`;
      return {
        desvio: reconstructed,
        acao: plan.descricao || ''
      };
    }
    return {
      desvio: plan.descricao,
      acao: ''
    };
  };

  const getLocalDateTimeStamp = (): string => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
  };

  const formatLogDateDisplay = (raw: string): string => {
    if (!raw) return '-';
    const [datePart, timePart] = raw.trim().split(' ');
    const formattedDate = datePart.includes('-') ? datePart.split('-').reverse().join('/') : datePart;
    return timePart ? `${formattedDate} · ${timePart}` : formattedDate;
  };

  const formatDeadlineForLog = (raw?: string): string => {
    if (!raw || !raw.trim()) return 'Sem prazo definido';
    return raw.includes('-') ? raw.split('-').reverse().join('/') : raw;
  };

  const truncateForLog = (text: string, max = 120): string => {
    const clean = text.trim();
    if (clean.length <= max) return clean;
    return `${clean.slice(0, max).trim()}...`;
  };

  const actorName = user?.name || user?.email || currentUserName;
  const availableCiclos = useMemo(
    () => (Array.isArray(propCiclos) && propCiclos.length > 0 ? propCiclos : getCiclos()),
    [propCiclos]
  );
  const availableFotos = useMemo(
    () => (Array.isArray(propFotos) ? propFotos : getFotografias()),
    [propFotos]
  );

  const getAuditPhotosForPlan = (plan: PlanoAcao5S | null): { url: string; legenda: string }[] => {
    if (!plan) return [];
    const audit = auditorias.find(a => a.id === plan.auditoriaId);
    if (!audit) return [];

    const req = requisitos.find(r => r.id === plan.requisitoId || r.codigo === plan.requisitoId);
    const reqId = req?.id || plan.requisitoId;
    const reqCode = req?.codigo || '';
    const auditItem = itens.find(
      it => (it.auditoriaId === audit.id || (audit.codigo && it.auditoriaId === audit.codigo)) &&
            (it.requisitoId === reqId || (reqCode && it.requisitoId === reqCode))
    );

    const seenUrls = new Set<string>();
    const result: { url: string; legenda: string }[] = [];

    availableFotos.forEach(f => {
      const sameAudit = f.auditoriaId === audit.id || (audit.codigo && f.auditoriaId === audit.codigo);
      if (!sameAudit || !f.url) return;
      const sameReq =
        f.requisitoId === reqId ||
        (reqCode && f.requisitoId === reqCode) ||
        (auditItem && f.itemAuditadoId === auditItem.id);
      if (sameReq && !seenUrls.has(f.url)) {
        seenUrls.add(f.url);
        result.push({ url: f.url, legenda: f.legenda || 'Evidência fotográfica da auditoria' });
      }
    });

    if (result.length === 0 && audit.fotosMapa && audit.fotosMapa.length > 0 && audit.fotos && audit.fotos.length > 0) {
      audit.fotosMapa.forEach(m => {
        if (m.requisitoId === reqId || (reqCode && m.requisitoId === reqCode)) {
          const url = audit.fotos?.[m.index];
          if (url && !seenUrls.has(url)) {
            seenUrls.add(url);
            result.push({ url, legenda: m.legenda || 'Evidência fotográfica da auditoria' });
          }
        }
      });
    }

    const anyAuditPhotosInTable = availableFotos.some(
      f => f.auditoriaId === audit.id || (audit.codigo && f.auditoriaId === audit.codigo)
    );
    if (
      result.length === 0 &&
      !anyAuditPhotosInTable &&
      (!audit.fotosMapa || audit.fotosMapa.length === 0) &&
      audit.fotos &&
      audit.fotos.length > 0
    ) {
      const auditActiveReqs = requisitos.filter(
        r => r.ativo && (r.setoresAplicaveis.includes('TODOS') || r.setoresAplicaveis.includes(audit.setorId || ''))
      );
      const nonConfOrObsReqs = auditActiveReqs.filter(r => {
        const itm = itens.find(
          i => (i.auditoriaId === audit.id || (audit.codigo && i.auditoriaId === audit.codigo)) &&
               (i.requisitoId === r.id || i.requisitoId === r.codigo)
        );
        return itm && (itm.observacoes?.trim() || itm.avaliacao !== 'Atende Totalmente');
      });
      const reqIdx = nonConfOrObsReqs.findIndex(r => r.id === reqId || (reqCode && r.codigo === reqCode));
      if (nonConfOrObsReqs.length <= 1) {
        audit.fotos.forEach((url, idx) => {
          if (url && !seenUrls.has(url)) {
            seenUrls.add(url);
            result.push({ url, legenda: `Evidência fotográfica ${idx + 1}` });
          }
        });
      } else if (reqIdx >= 0 && nonConfOrObsReqs.length === audit.fotos.length) {
        const url = audit.fotos[reqIdx];
        if (url && !seenUrls.has(url)) {
          seenUrls.add(url);
          result.push({ url, legenda: 'Evidência fotográfica da auditoria' });
        }
      }
    }

    return result;
  };

  const resolvePlanRequisitoCiclo = (plan: PlanoAcao5S | null) => {
    if (!plan) return { requisito: '-', ciclo: '-' };
    const req = requisitos.find(r => r.id === plan.requisitoId);
    const reqLabel = req ? `${req.codigo}${req.nome ? ` - ${req.nome}` : ''}` : 'Não identificado';

    const audit = auditorias.find(a => a.id === plan.auditoriaId);
    let cycleMatch = audit?.cicloId ? availableCiclos.find(c => c.id === audit.cicloId) : undefined;
    if (!cycleMatch && audit?.dataAuditoria) {
      cycleMatch = availableCiclos.find(
        c => c.dataInicio && c.dataFim && audit.dataAuditoria >= c.dataInicio && audit.dataAuditoria <= c.dataFim
      );
    }
    const cycleLabel = cycleMatch?.nome || (audit?.cicloId === 'ciclo-1' ? 'Ciclo Padrão' : 'Sem Ciclo');
    return { requisito: reqLabel, ciclo: cycleLabel };
  };

  // Setores atrelados ao usuário logado (setor primário, setores adicionais e matriz de acessos 5S)
  const userTiedSectors = React.useMemo(() => {
    const list = new Set<string>();
    if (user?.sector) list.add(user.sector.trim().toLowerCase());
    if (Array.isArray(user?.setoresAdicionais)) {
      user.setoresAdicionais.forEach(s => s && list.add(s.trim().toLowerCase()));
    }
    const fiveSPerm = user?.customPermissions?.['5s'];
    if (fiveSPerm?.setoresPermitidos && Array.isArray(fiveSPerm.setoresPermitidos)) {
      fiveSPerm.setoresPermitidos.forEach(s => s && list.add(s.trim().toLowerCase()));
    }
    return Array.from(list);
  }, [user]);

  const isSuperUser = user?.role === 'Administrador' || user?.role === 'Qualidade';
  const hasGlobalScope = isSuperUser || user?.customPermissions?.['5s']?.escopoSetor === 'todos';

  // Nomes legíveis dos setores do usuário para mensagens e badges
  const userTiedSectorNames = React.useMemo(() => {
    if (hasGlobalScope) return ['Todos os Setores (Global)'];
    const names = new Set<string>();
    if (user?.sector) names.add(user.sector);
    if (Array.isArray(user?.setoresAdicionais)) {
      user.setoresAdicionais.forEach(s => s && names.add(s));
    }
    const fiveSPerm = user?.customPermissions?.['5s'];
    if (fiveSPerm?.setoresPermitidos && Array.isArray(fiveSPerm.setoresPermitidos)) {
      fiveSPerm.setoresPermitidos.forEach(s => s && names.add(s));
    }
    return Array.from(names);
  }, [user, hasGlobalScope]);

  // Informações de setor vinculadas ao plano de ação
  const getPlanSectorInfo = (plan: PlanoAcao5S | null) => {
    if (!plan) return { id: '', nome: 'Setor Não Informado' };
    const audit = auditorias.find(a => a.id === plan.auditoriaId);
    let sectorName = audit?.setor || '';
    let sectorId = audit?.setorId || '';

    if (sectorId && !sectorName) {
      const match = setores.find(s => s.id === sectorId);
      if (match) sectorName = match.nome;
    } else if (sectorName && !sectorId) {
      const match = setores.find(s => s.nome.toLowerCase() === sectorName.toLowerCase());
      if (match) sectorId = match.id;
    }

    return {
      id: sectorId,
      nome: sectorName || 'Geral'
    };
  };

  // Verifica se o plano pertence a um setor atrelado ao usuário (ou se o usuário tem escopo global)
  const isPlanSectorTiedToUser = (plan: PlanoAcao5S | null): boolean => {
    if (!plan) return false;
    if (hasGlobalScope) return true;
    if (userTiedSectors.length === 0) return false;

    const { id, nome } = getPlanSectorInfo(plan);
    const idLower = id.trim().toLowerCase();
    const nomeLower = nome.trim().toLowerCase();

    return userTiedSectors.some(s => s === idLower || s === nomeLower);
  };

  const auditOfEditingPlan = editingPlan ? auditorias.find(a => a.id === editingPlan.auditoriaId) : null;
  const editingPlanSectorInfo = getPlanSectorInfo(editingPlan);
  // O usuário pode editar e salvar se for dos setores atrelados ou superusuário
  const hasAccessToFillEditingPlan = isPlanSectorTiedToUser(editingPlan);

  const [confirmDeleteCommentIdx, setConfirmDeleteCommentIdx] = useState<number | null>(null);

  const handleOpenPlanModal = (plan: PlanoAcao5S) => {
    const { desvio, acao } = resolvePlanTexts(plan);
    setEditingPlan(plan);
    setPlanDesvio(desvio);
    setPlanAction(acao);

    const matched = findMatchedUser(plan);
    if (matched) {
      setPlanRespId(matched.id || matched.email);
      setPlanResp(matched.name || plan.responsavel);
      setPlanRespEmail(matched.email || plan.responsavelEmail || '');
    } else if (plan.responsavel?.trim()) {
      setPlanRespId(`legacy:${plan.responsavel}`);
      setPlanResp(plan.responsavel);
      setPlanRespEmail(plan.responsavelEmail || (plan.responsavel.includes('@') ? plan.responsavel : ''));
    } else {
      setPlanRespId('');
      setPlanResp('');
      setPlanRespEmail('');
    }

    const todayIso = getLocalTodayIso();
    setPlanDeadline(plan.prazo || '');
    setPlanStatus(getEffectivePlanStatus(plan, todayIso));
    setPlanConclusionDate(plan.dataConclusao || '');
    setCorrectionPhotos(plan.fotosCorrecao || []);
    setNewComment('');
    setConfirmDeleteCommentIdx(null);
  };

  const handleDeadlineChange = (newDeadline: string) => {
    setPlanDeadline(newDeadline);
    const todayIso = getLocalTodayIso();
    if (planStatus !== 'Concluído') {
      if (newDeadline && newDeadline < todayIso) {
        setPlanStatus('Atrasado');
      } else if (planStatus === 'Atrasado' && (!newDeadline || newDeadline >= todayIso)) {
        setPlanStatus(planAction.trim() ? 'Em Andamento' : 'Pendente');
      }
    }
  };

  const handleDeleteComment = (idxToDelete: number) => {
    if (!editingPlan) return;
    const removedComment = editingPlan.comentarios[idxToDelete];
    const updatedComentarios = editingPlan.comentarios.filter((_, i) => i !== idxToDelete);
    const planContext = resolvePlanRequisitoCiclo(editingPlan);
    const updatedPlan: PlanoAcao5S = {
      ...editingPlan,
      comentarios: updatedComentarios,
      historico: [
        ...(Array.isArray(editingPlan.historico) ? editingPlan.historico : []),
        {
          data: getLocalDateTimeStamp(),
          usuario: actorName,
          acao: "Exclusão de Comentário",
          detalhes: removedComment
            ? `Comentário removido: "${truncateForLog(removedComment, 100)}"`
            : "Comentário removido do histórico do plano de ação 5S.",
          requisito: planContext.requisito,
          ciclo: planContext.ciclo
        }
      ]
    };
    setEditingPlan(updatedPlan);
    const updatedList = planos.map(p => p.id === editingPlan.id ? updatedPlan : p);
    onUpdatePlanos(updatedList);
    onAddLog('Excluiu Comentário', `Comentário excluído do plano de ação 5S #${editingPlan.id} (Requisito: ${planContext.requisito} | Ciclo: ${planContext.ciclo})`);
    setConfirmDeleteCommentIdx(null);
  };

  const handleUploadCorrectionPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const compressed = await compressImage(file, 1000, 1000, 0.7);
      setCorrectionPhotos(prev => [...prev, compressed]);
    } catch (err) {
      console.error("Erro ao comprimir foto de correção:", err);
    } finally {
      e.target.value = '';
    }
  };

  const handleRemoveCorrectionPhoto = (idx: number) => {
    setCorrectionPhotos(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSavePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;

    if (!isPlanSectorTiedToUser(editingPlan)) {
      alert(`Acesso negado. A edição e o salvamento deste plano de ação são restritos a colaboradores do setor correspondente (${editingPlanSectorInfo.nome}).`);
      return;
    }

    const todayIso = getLocalTodayIso();
    const isOverdueOnSave = planStatus !== 'Concluído' && !!planDeadline && planDeadline < todayIso;
    const finalStatus: PlanoAcao5S['status'] = isOverdueOnSave ? 'Atrasado' : planStatus;

    if (finalStatus === 'Concluído' && !planAction.trim()) {
      alert("Por favor, preencha a Ação Corretiva Descrita antes de concluir o plano.");
      return;
    }

    if (!planResp.trim()) {
      alert("Por favor, selecione o responsável pela ação.");
      return;
    }

    const trimmedEmail = planRespEmail.trim();
    const resolvedUserId = planRespId && !planRespId.startsWith('legacy:') ? planRespId : undefined;
    const prevTexts = resolvePlanTexts(editingPlan);
    const fixedDesvio = planDesvio || prevTexts.desvio;
    const nextAction = planAction.trim();
    const nextResp = planResp.trim();
    const nextConclusionDate = finalStatus === 'Concluído' ? (planConclusionDate || todayIso) : undefined;
    const trimmedComment = newComment.trim();

    const changeDetails: string[] = [];
    if (prevTexts.acao.trim() !== nextAction) {
      if (!prevTexts.acao.trim() && nextAction) {
        changeDetails.push(`Ação corretiva descrita registrada: "${truncateForLog(nextAction)}"`);
      } else if (prevTexts.acao.trim() && !nextAction) {
        changeDetails.push('Ação corretiva descrita removida.');
      } else {
        changeDetails.push(`Ação corretiva descrita alterada para: "${truncateForLog(nextAction)}"`);
      }
    }

    const prevOwnerDisplay = resolvePlanOwnerDisplay(editingPlan).name || editingPlan.responsavel || '';
    if (prevOwnerDisplay.trim() !== nextResp) {
      changeDetails.push(`Responsável alterado de "${prevOwnerDisplay || 'Não definido'}" para "${nextResp}".`);
    }

    if ((editingPlan.prazo || '') !== planDeadline) {
      changeDetails.push(`Prazo limite alterado de "${formatDeadlineForLog(editingPlan.prazo)}" para "${formatDeadlineForLog(planDeadline)}".`);
    }

    const prevEffectiveStatus = getEffectivePlanStatus(editingPlan, todayIso);
    if (editingPlan.status !== finalStatus || prevEffectiveStatus !== finalStatus) {
      changeDetails.push(`Status alterado de "${editingPlan.status}" para "${finalStatus}".`);
    }

    if (finalStatus === 'Concluído' && (editingPlan.dataConclusao || '') !== (nextConclusionDate || '')) {
      changeDetails.push(`Data de conclusão definida para ${formatDeadlineForLog(nextConclusionDate)}.`);
    }

    const prevPhotoCount = Array.isArray(editingPlan.fotosCorrecao) ? editingPlan.fotosCorrecao.length : 0;
    const nextPhotoCount = correctionPhotos.length;
    if (prevPhotoCount !== nextPhotoCount) {
      const diff = nextPhotoCount - prevPhotoCount;
      changeDetails.push(
        diff > 0
          ? `Adicionada(s) ${diff} foto(s) de evidência (total: ${nextPhotoCount}).`
          : `Removida(s) ${Math.abs(diff)} foto(s) de evidência (total: ${nextPhotoCount}).`
      );
    }

    if (trimmedComment) {
      changeDetails.push(`Comentário adicionado: "${truncateForLog(trimmedComment, 100)}"`);
    }

    const logSummary = changeDetails.length > 0
      ? changeDetails.map(d => `• ${d}`).join('\n')
      : '• Registro conferido e salvo novamente sem alterações nos campos.';

    const planContext = resolvePlanRequisitoCiclo(editingPlan);

    const updatedPlan: PlanoAcao5S = {
      ...editingPlan,
      descricao: fixedDesvio,
      desvioApontado: fixedDesvio,
      acaoCorretiva: nextAction,
      responsavel: nextResp,
      responsavelId: resolvedUserId,
      responsavelEmail: trimmedEmail || undefined,
      prazo: planDeadline,
      status: finalStatus,
      dataConclusao: nextConclusionDate,
      fotosCorrecao: correctionPhotos,
      comentarios: trimmedComment ? [...editingPlan.comentarios, trimmedComment] : editingPlan.comentarios,
      historico: [
        ...(Array.isArray(editingPlan.historico) ? editingPlan.historico : []),
        {
          data: getLocalDateTimeStamp(),
          usuario: actorName,
          acao: changeDetails.length > 0 ? "Atualização" : "Revalidação",
          detalhes: logSummary,
          requisito: planContext.requisito,
          ciclo: planContext.ciclo
        }
      ]
    };

    const updatedList = planos.map(p => p.id === editingPlan.id ? updatedPlan : p);
    onUpdatePlanos(updatedList);

    onAddLog('Plano de Ação 5S', `Atualizou plano de ação ${editingPlan.id} | Requisito: ${planContext.requisito} | Ciclo: ${planContext.ciclo} (${finalStatus})`);
    alert("Plano de Ação atualizado com sucesso!");
    setEditingPlan(null);
  };

  // --- FILTERS LOGIC ---

  const filteredPlanos = planos.filter(p => {
    const audit = auditorias.find(a => a.id === p.auditoriaId);
    if (!audit) return false;

    const req = requisitos.find(r => r.id === p.requisitoId);
    const reqCode = req?.codigo || '';
    const sectorName = audit.setor || '';
    const owner = resolvePlanOwnerDisplay(p);
    const texts = resolvePlanTexts(p);

    const matchSearch = texts.desvio.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        texts.acao.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        p.responsavel.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        owner.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        owner.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        reqCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        sectorName.toLowerCase().includes(searchTerm.toLowerCase());
    
    const effectiveStatus = getEffectivePlanStatus(p);
    const matchStatus = filterStatus === 'TODOS' || effectiveStatus === filterStatus;
    const matchSector = filterSector === 'TODOS' || 
                        audit.setorId === filterSector ||
                        audit.setor === filterSector ||
                        (setores.find(s => s.id === filterSector)?.nome.toLowerCase() === (audit.setor || '').toLowerCase());
    const matchMySector = !filterOnlyMySectors || isPlanSectorTiedToUser(p);

    return matchSearch && matchStatus && matchSector && matchMySector;
  });

  // NC list (non-conformities that might or might not have action plans)
  const nonConformities = itens.filter(it => {
    const audit = auditorias.find(a => a.id === it.auditoriaId && a.status === 'Finalizada');
    if (!audit) return false;

    const matchNC = it.avaliacao === 'Não Atende' || it.avaliacao === 'Atende Parcialmente';
    const matchSector = filterSector === 'TODOS' || 
                        audit.setorId === filterSector ||
                        audit.setor === filterSector ||
                        (setores.find(s => s.id === filterSector)?.nome.toLowerCase() === (audit.setor || '').toLowerCase());
    
    const req = requisitos.find(r => r.id === it.requisitoId);
    const matchSearch = req?.codigo.toLowerCase().includes(searchTerm.toLowerCase()) || 
                        req?.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        it.observacoes.toLowerCase().includes(searchTerm.toLowerCase());

    return matchNC && matchSector && matchSearch;
  });

  // Reincidências (items that have reincidenciaCount > 0 in their latest final audit)
  const activeReincidencias = itens.filter(it => {
    const audit = auditorias.find(a => a.id === it.auditoriaId && a.status === 'Finalizada');
    if (!audit) return false;

    const matchReinc = (it.reincidenciaCount || 0) > 0;
    const matchSector = filterSector === 'TODOS' || 
                        audit.setorId === filterSector ||
                        audit.setor === filterSector ||
                        (setores.find(s => s.id === filterSector)?.nome.toLowerCase() === (audit.setor || '').toLowerCase());

    const req = requisitos.find(r => r.id === it.requisitoId);
    const matchSearch = req?.codigo.toLowerCase().includes(searchTerm.toLowerCase()) || 
                        req?.nome.toLowerCase().includes(searchTerm.toLowerCase());

    return matchReinc && matchSector && matchSearch;
  });

  return (
    <div className="space-y-6">
      
      {/* Visual Navigation Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 p-1.5 gap-2 bg-slate-50 dark:bg-slate-950 rounded-xl">
        <button
          onClick={() => setActiveSubTab('planos')}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
            activeSubTab === 'planos'
              ? 'bg-[#0B3A63] text-white shadow-xs'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-850'
          }`}
        >
          Planos de Ação Ativos ({planos.length})
        </button>
        <button
          onClick={() => setActiveSubTab('ncs')}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
            activeSubTab === 'ncs'
              ? 'bg-[#0B3A63] text-white shadow-xs'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-850'
          }`}
        >
          Lista de Não Conformidades ({nonConformities.length})
        </button>
        <button
          onClick={() => setActiveSubTab('reincidencias')}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
            activeSubTab === 'reincidencias'
              ? 'bg-[#0B3A63] text-white shadow-xs'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-850'
          }`}
        >
          Reincidências Críticas ({activeReincidencias.length})
        </button>
      </div>

      {/* SEARCH AND FILTERS */}
      <div className="flex flex-col md:flex-row gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por descrição, responsável, código..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-800 text-xs border border-slate-200 dark:border-slate-700 rounded-lg pl-9 pr-3 py-2"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={filterSector}
            onChange={(e) => setFilterSector(e.target.value)}
            className="bg-slate-50 dark:bg-slate-800 text-[10px] border border-slate-200 dark:border-slate-700 rounded-lg p-2 font-bold cursor-pointer"
          >
            <option value="TODOS">Todos Setores</option>
            {setores.map(s => (
              <option key={s.id} value={s.id}>{s.nome}</option>
            ))}
          </select>

          {activeSubTab === 'planos' && (
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="bg-slate-50 dark:bg-slate-800 text-[10px] border border-slate-200 dark:border-slate-700 rounded-lg p-2 font-bold"
            >
              <option value="TODOS">Todos Status</option>
              <option value="Pendente">Pendente</option>
              <option value="Em Andamento">Em Andamento</option>
              <option value="Concluído">Concluído</option>
              <option value="Atrasado">Atrasado</option>
            </select>
          )}

          {!hasGlobalScope && userTiedSectors.length > 0 && (
            <button
              type="button"
              onClick={() => setFilterOnlyMySectors(prev => !prev)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 border shrink-0 cursor-pointer ${
                filterOnlyMySectors
                  ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
              title="Exibir apenas os planos de ação atrelados ao(s) seu(s) setor(es)"
            >
              <Check className={`w-3.5 h-3.5 ${filterOnlyMySectors ? 'opacity-100' : 'opacity-30'}`} />
              <span>Apenas Meus Setores</span>
            </button>
          )}

          {activeSubTab === 'planos' && (
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('lista')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'lista'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
                title="Visualização em Lista / Tabela"
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>Lista</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
                title="Visualização em Cards"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Cards</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* --- Tab 1: PLANOS DE AÇÃO --- */}
      {activeSubTab === 'planos' && (
        viewMode === 'lista' ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 font-bold border-b border-slate-100 dark:border-slate-800 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="p-3">Requisito / Senso</th>
                    <th className="p-3">Desvio / Ação Corretiva</th>
                    <th className="p-3">Setor</th>
                    <th className="p-3">Responsável</th>
                    <th className="p-3">Prazo</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium text-slate-700 dark:text-slate-300">
                  {filteredPlanos.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400 italic">
                        Nenhum plano de ação encontrado para os filtros ativos.
                      </td>
                    </tr>
                  ) : (
                    filteredPlanos.map(plan => {
                      const audit = auditorias.find(a => a.id === plan.auditoriaId);
                      const req = requisitos.find(r => r.id === plan.requisitoId);
                      const isTied = isPlanSectorTiedToUser(plan);

                      return (
                        <tr key={plan.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                          <td className="p-3">
                            <span className="text-[10px] font-mono font-bold text-[#0B3A63] bg-blue-50 dark:bg-blue-950/30 px-2 py-0.5 rounded-sm uppercase">
                              {req?.codigo || '5S'}
                            </span>
                            <span className="block text-[10px] text-slate-400 mt-0.5 line-clamp-1">{req?.nome}</span>
                          </td>
                          <td className="p-3 max-w-[320px]">
                            {(() => {
                              const texts = resolvePlanTexts(plan);
                              return (
                                <>
                                  <p className="font-bold text-slate-800 dark:text-slate-200 line-clamp-2">{texts.desvio}</p>
                                  {texts.acao ? (
                                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium line-clamp-1 mt-0.5">
                                      <span className="font-bold">Ação:</span> {texts.acao}
                                    </p>
                                  ) : (
                                    <p className="text-[10px] text-amber-600 dark:text-amber-400 italic mt-0.5">
                                      Ação corretiva pendente de preenchimento
                                    </p>
                                  )}
                                  <span className="text-[10px] text-slate-400 font-mono block mt-0.5">Ref: {audit?.codigo}</span>
                                </>
                              );
                            })()}
                          </td>
                          <td className="p-3 font-semibold text-slate-700 dark:text-slate-300">
                            {audit?.setor || 'Geral'}
                          </td>
                          <td className="p-3">
                            {(() => {
                              const owner = resolvePlanOwnerDisplay(plan);
                              return owner.name ? (
                                <div>
                                  <span className="font-semibold text-slate-800 dark:text-slate-200 block">{owner.name}</span>
                                  {owner.email && (
                                    <span className="text-[10px] text-slate-400 font-mono block">{owner.email}</span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-amber-500 font-bold italic text-[11px]">Não definido</span>
                              );
                            })()}
                          </td>
                          {(() => {
                            const effectiveStatus = getEffectivePlanStatus(plan);
                            return (
                              <>
                                <td className={`p-3 font-mono font-bold ${effectiveStatus === 'Atrasado' && plan.prazo ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-300'}`}>
                                  {plan.prazo ? (
                                    plan.prazo.includes('-') ? plan.prazo.split('-').reverse().join('/') : plan.prazo
                                  ) : (
                                    <span className="font-sans text-amber-500 font-bold italic text-[11px]">Não definido</span>
                                  )}
                                </td>
                                <td className="p-3">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                      effectiveStatus === 'Concluído' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                                      effectiveStatus === 'Atrasado' ? 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800' :
                                      effectiveStatus === 'Em Andamento' ? 'bg-amber-50 text-amber-600 border-amber-100' :
                                      'bg-slate-100 text-slate-500 border-slate-200'
                                    }`}>
                                      {effectiveStatus}
                                    </span>
                                    {isTied && (
                                      <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                        Seu Setor
                                      </span>
                                    )}
                                  </div>
                                </td>
                              </>
                            );
                          })()}
                          <td className="p-3 text-right">
                            <button
                              onClick={() => handleOpenPlanModal(plan)}
                              className={`text-[11px] font-bold hover:underline cursor-pointer inline-flex items-center space-x-1 ${
                                isTied ? 'text-[#0B3A63] dark:text-sky-400' : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              <span>{isTied ? 'Editar e Tratar' : 'Consultar Detalhes'}</span>
                              <span>&rarr;</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {filteredPlanos.length === 0 ? (
              <div className="col-span-3 p-8 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-center text-slate-400 italic rounded-xl">
                Nenhum plano de ação encontrado para os filtros ativos.
              </div>
            ) : (
              filteredPlanos.map(plan => {
                const audit = auditorias.find(a => a.id === plan.auditoriaId);
                const req = requisitos.find(r => r.id === plan.requisitoId);
                const isTied = isPlanSectorTiedToUser(plan);
                
                return (
                  <div key={plan.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono font-bold text-[#0B3A63] bg-blue-50 dark:bg-blue-950/30 px-2 py-0.5 rounded-sm uppercase">
                          {req?.codigo || '5S'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {isTied ? (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                              <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                              <span>Seu Setor</span>
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700 flex items-center gap-1">
                              <Lock className="w-2.5 h-2.5 text-slate-400" />
                              <span>Outro Setor</span>
                            </span>
                          )}
                          {(() => {
                            const effectiveStatus = getEffectivePlanStatus(plan);
                            return (
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                effectiveStatus === 'Concluído' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                                effectiveStatus === 'Atrasado' ? 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800' :
                                effectiveStatus === 'Em Andamento' ? 'bg-amber-50 text-amber-600 border-amber-100' :
                                'bg-slate-100 text-slate-500 border-slate-200'
                              }`}>
                                {effectiveStatus}
                              </span>
                            );
                          })()}
                        </div>
                      </div>

                      {(() => {
                        const texts = resolvePlanTexts(plan);
                        return (
                          <div className="space-y-1.5">
                            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 line-clamp-2">
                              {texts.desvio}
                            </h4>
                            {texts.acao ? (
                              <p className="text-[11px] text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-100 dark:border-emerald-900/40 rounded-md px-2 py-1 line-clamp-2">
                                <span className="font-bold">Ação:</span> {texts.acao}
                              </p>
                            ) : (
                              <p className="text-[10px] text-amber-600 dark:text-amber-400 italic">
                                Ação corretiva pendente de preenchimento
                              </p>
                            )}
                          </div>
                        );
                      })()}

                      <div className="text-[11px] text-slate-400 space-y-1 font-sans">
                        <p>Setor: <span className="font-semibold text-slate-600 dark:text-slate-300">{audit?.setor || 'Geral'}</span></p>
                        <p>Responsável: {(() => {
                          const owner = resolvePlanOwnerDisplay(plan);
                          return owner.name ? (
                            <span className="font-semibold text-slate-600 dark:text-slate-300">
                              {owner.name}{owner.email ? ` (${owner.email})` : ''}
                            </span>
                          ) : (
                            <span className="text-amber-500 font-bold italic">Não definido</span>
                          );
                        })()}</p>
                        <p>Prazo Limite: {plan.prazo ? (
                          <span className={`font-semibold font-mono ${getEffectivePlanStatus(plan) === 'Atrasado' ? 'text-rose-600 dark:text-rose-400' : 'text-slate-600 dark:text-slate-300'}`}>
                            {plan.prazo.includes('-') ? plan.prazo.split('-').reverse().join('/') : plan.prazo}
                          </span>
                        ) : (
                          <span className="text-amber-500 font-bold italic">Não definido</span>
                        )}</p>
                      </div>
                    </div>

                    <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-[9px] text-slate-400 uppercase font-mono">Ref: {audit?.codigo}</span>
                      <button
                        onClick={() => handleOpenPlanModal(plan)}
                        className={`text-[11px] font-bold hover:underline cursor-pointer flex items-center space-x-1 ${
                          isTied ? 'text-[#0B3A63] dark:text-sky-400' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        <span>{isTied ? 'Editar e Tratar' : 'Consultar Detalhes'}</span>
                        <span>&rarr;</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )
      )}

      {/* --- Tab 2: LISTA DE NÃO CONFORMIDADES --- */}
      {activeSubTab === 'ncs' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 font-bold border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="p-3">Auditoria / Data</th>
                  <th className="p-3">Requisito</th>
                  <th className="p-3">Avaliação</th>
                  <th className="p-3">Desvio Apontado</th>
                  <th className="p-3">Plano de Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium text-slate-700 dark:text-slate-300">
                {nonConformities.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400 italic">
                      Nenhuma não conformidade encontrada para o escopo selecionado.
                    </td>
                  </tr>
                ) : (
                  nonConformities.map(nc => {
                    const audit = auditorias.find(a => a.id === nc.auditoriaId)!;
                    const req = requisitos.find(r => r.id === nc.requisitoId)!;
                    const linkedPlan = planos.find(p => p.id === nc.planoAcaoId);

                    return (
                      <tr key={nc.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-800/10">
                        <td className="p-3">
                          <p className="font-bold">{audit.codigo}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{audit.dataAuditoria}</p>
                        </td>
                        <td className="p-3">
                          <span className="font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-1.5 py-0.5 rounded mr-1.5">{req?.codigo}</span>
                          <span className="font-bold">{req?.nome}</span>
                        </td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-sm text-[10px] font-bold ${
                            nc.avaliacao === 'Não Atende' 
                              ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-600' 
                              : 'bg-amber-50 dark:bg-amber-950/30 text-amber-600'
                          }`}>
                            {nc.avaliacao}
                          </span>
                        </td>
                        <td className="p-3 max-w-[250px] truncate" title={nc.observacoes}>
                          {nc.observacoes || 'Sem detalhes complementares'}
                        </td>
                        <td className="p-3">
                          {linkedPlan ? (
                            <button 
                              onClick={() => handleOpenPlanModal(linkedPlan)}
                              className="text-xs text-[#0B3A63] dark:text-sky-400 font-bold hover:underline"
                            >
                              Ver {linkedPlan.status} &rarr;
                            </button>
                          ) : (
                            <span className="text-[10px] text-rose-500 font-bold uppercase">Não gerado</span>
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

      {/* --- Tab 3: REINCIDÊNCIAS CRÍTICAS --- */}
      {activeSubTab === 'reincidencias' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 font-bold border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="p-3">Setor</th>
                  <th className="p-3">Requisito Consecutivo</th>
                  <th className="p-3 text-center">Frequência</th>
                  <th className="p-3">Última Auditoria</th>
                  <th className="p-3">Status Plano de Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium text-slate-700 dark:text-slate-300">
                {activeReincidencias.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400 italic">
                      Nenhuma reincidência crítica identificada nesta amostragem.
                    </td>
                  </tr>
                ) : (
                  activeReincidencias.map(reinc => {
                    const audit = auditorias.find(a => a.id === reinc.auditoriaId)!;
                    const req = requisitos.find(r => r.id === reinc.requisitoId)!;
                    const linkedPlan = planos.find(p => p.id === reinc.planoAcaoId);

                    return (
                      <tr key={reinc.id} className="hover:bg-slate-50/40 dark:hover:bg-slate-800/10">
                        <td className="p-3 font-bold">{audit.setor}</td>
                        <td className="p-3">
                          <span className="font-mono font-bold bg-rose-50 text-rose-600 px-1.5 py-0.5 rounded mr-1.5">{req?.codigo}</span>
                          <span className="font-bold">{req?.nome}</span>
                        </td>
                        <td className="p-3 text-center">
                          <span className="bg-red-500 text-white text-[10px] font-black px-2.5 py-0.5 rounded-full font-mono">
                            {reinc.reincidenciaCount}x consecutivas
                          </span>
                        </td>
                        <td className="p-3">
                          <p className="font-bold text-slate-500">{audit.codigo}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{audit.dataAuditoria}</p>
                        </td>
                        <td className="p-3">
                          {linkedPlan ? (
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              linkedPlan.status === 'Concluído' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                              linkedPlan.status === 'Em Andamento' ? 'bg-amber-50 text-amber-600 border-amber-100' :
                              'bg-slate-100 text-slate-500 border-slate-200'
                            }`}>
                              {linkedPlan.status}
                            </span>
                          ) : (
                            <span className="text-[10px] text-rose-500 font-bold uppercase">Pendente Tratativa</span>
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

      {/* --- PLANO DE AÇÃO EDITING MODAL --- */}
      {editingPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs">
          <form onSubmit={handleSavePlan} className="bg-white dark:bg-slate-900 rounded-xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden animate-fade-in text-left">
            <div className="bg-[#0B3A63] text-white p-4 flex justify-between items-center">
              <h4 className="text-xs font-bold uppercase tracking-wider">Gerenciar Plano de Ação</h4>
              <button type="button" onClick={() => setEditingPlan(null)}><X className="w-4 h-4" /></button>
            </div>
            
            <div className="p-5 space-y-4 text-xs max-h-[70vh] overflow-y-auto">
              {hasAccessToFillEditingPlan ? (
                <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg text-emerald-800 dark:text-emerald-300 text-xs flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Setor Vinculado: {editingPlanSectorInfo.nome}</span>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 px-2 py-0.5 rounded-full">
                    Edição Liberada
                  </span>
                </div>
              ) : (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 rounded-lg flex items-start gap-2.5 text-xs">
                  <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <div className="space-y-0.5">
                    <p className="font-bold">Acesso em Modo de Consulta (Somente Leitura)</p>
                    <p className="text-[11px] leading-relaxed">
                      Este plano de ação pertence ao setor <strong>{editingPlanSectorInfo.nome}</strong>.
                      Seu usuário está vinculado a: <strong>{userTiedSectorNames.length > 0 ? userTiedSectorNames.join(', ') : (user?.sector || 'Nenhum')}</strong>.
                      Apenas colaboradores do setor correspondente podem preencher e salvar ações corretivas.
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-2.5 bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-100 dark:border-slate-850">
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Desvio Apontado (Auditoria)</span>
                  <p className="font-bold text-slate-700 dark:text-slate-300 leading-relaxed mt-0.5">{planDesvio}</p>
                </div>

                {(() => {
                  const auditItemPhotos = getAuditPhotosForPlan(editingPlan);
                  if (auditItemPhotos.length === 0) return null;
                  return (
                    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800">
                      <span className="flex items-center gap-1 text-[9px] uppercase font-bold text-slate-400 mb-1.5">
                        <ImageIcon className="w-3 h-3 text-[#0B3A63] dark:text-sky-400" />
                        <span>Fotos do Item na Auditoria ({auditItemPhotos.length}) · clique para ampliar</span>
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {auditItemPhotos.map((pht, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() =>
                              setPhotoPreviewState({
                                items: auditItemPhotos.map(p => ({
                                  url: p.url,
                                  legenda: p.legenda,
                                  origem: 'Foto do Desvio (Auditoria)'
                                })),
                                index: idx
                              })
                            }
                            className="relative group w-16 h-16 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900 shrink-0 shadow-xs cursor-pointer hover:ring-2 hover:ring-[#0B3A63] dark:hover:ring-sky-400 transition-all"
                            title={pht.legenda || 'Clique para visualizar foto ampliada'}
                          >
                            <img src={pht.url} alt={pht.legenda || `Foto do desvio ${idx + 1}`} className="w-full h-full object-cover" />
                            <span className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/35 flex items-center justify-center transition-colors">
                              <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black text-slate-400 uppercase">
                  Ação Corretiva Descrita {planStatus === 'Concluído' && <span className="text-rose-500">*</span>}
                </label>
                <textarea
                  required={planStatus === 'Concluído'}
                  placeholder="Descreva detalhadamente a ação corretiva que será tomada pelo responsável..."
                  value={planAction}
                  onChange={(e) => setPlanAction(e.target.value)}
                  disabled={!hasAccessToFillEditingPlan}
                  rows={3}
                  className="w-full bg-slate-50 dark:bg-slate-800 leading-relaxed border border-slate-200 dark:border-slate-700 rounded-lg p-2 disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <div className="space-y-1">
                  <label className="block text-[10px] font-black text-slate-400 uppercase">
                    Responsável <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={planRespId}
                    onChange={(e) => {
                      const selectedVal = e.target.value;
                      setPlanRespId(selectedVal);
                      const matched = selectableUsers.find(u => (u.id || u.email) === selectedVal);
                      if (matched) {
                        setPlanResp(matched.name || matched.email);
                        setPlanRespEmail(matched.email || '');
                      } else {
                        setPlanResp('');
                        setPlanRespEmail('');
                      }
                    }}
                    disabled={!hasAccessToFillEditingPlan}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 font-semibold text-slate-800 dark:text-slate-100 disabled:opacity-60 cursor-pointer"
                  >
                    <option value="">Selecionar usuário cadastrado...</option>
                    {planRespId.startsWith('legacy:') && planResp && (
                      <option value={planRespId}>{planResp} (Registro anterior)</option>
                    )}
                    {selectableUsers.map(u => (
                      <option key={u.id || u.email} value={u.id || u.email}>
                        {u.name || u.email}{u.sector ? ` · ${u.sector}` : ''}
                      </option>
                    ))}
                  </select>
                  {planRespId && (
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      E-mail vinculado: <span className="font-mono text-slate-600 dark:text-slate-300">{planRespEmail || 'Não cadastrado'}</span>
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="block text-[10px] font-black text-slate-400 uppercase">Prazo Limite</label>
                    {hasAccessToFillEditingPlan && planDeadline && (
                      <button
                        type="button"
                        onClick={() => handleDeadlineChange('')}
                        className="text-[10px] font-bold text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                  <input
                    type="date"
                    value={planDeadline}
                    onChange={(e) => handleDeadlineChange(e.target.value)}
                    disabled={!hasAccessToFillEditingPlan}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 font-mono font-semibold disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[10px] font-black text-slate-400 uppercase">Status do Plano</label>
                  <select
                    value={planStatus}
                    onChange={(e) => setPlanStatus(e.target.value as any)}
                    disabled={!hasAccessToFillEditingPlan}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 font-bold text-slate-800 dark:text-slate-100 disabled:opacity-60"
                  >
                    <option value="Pendente">Pendente</option>
                    <option value="Em Andamento">Em Andamento</option>
                    <option value="Concluído">Concluído</option>
                    <option value="Atrasado">Atrasado</option>
                  </select>
                  {planStatus !== 'Concluído' && !!planDeadline && planDeadline < getLocalTodayIso() && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-400 font-medium">
                      Prazo vencido: status atualizado automaticamente para Atrasado.
                    </p>
                  )}
                </div>

                {planStatus === 'Concluído' && (
                  <div className="space-y-1">
                    <label className="block text-[10px] font-black text-slate-400 uppercase">Data Conclusão</label>
                    <input
                      type="date"
                      required
                      value={planConclusionDate}
                      onChange={(e) => setPlanConclusionDate(e.target.value)}
                      disabled={!hasAccessToFillEditingPlan}
                      className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 font-mono disabled:opacity-60"
                    />
                  </div>
                )}
              </div>

              {/* Correction Photos */}
              <div className="space-y-1.5 pt-1">
                <label className="block text-[10px] font-black text-slate-400 uppercase">Evidências de Correção (Fotos)</label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsLiveCameraOpen(true)}
                    disabled={!hasAccessToFillEditingPlan}
                    className={`cursor-pointer bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 px-3 py-2 rounded-lg text-[10px] font-black flex items-center justify-center space-x-1.5 border border-amber-500/30 transition-all shrink-0 ${!hasAccessToFillEditingPlan ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Câmera ao Vivo / Foto</span>
                  </button>

                  <div className="flex flex-wrap gap-2">
                    {correctionPhotos.map((photo, pIdx) => (
                      <div
                        key={pIdx}
                        onClick={() =>
                          setPhotoPreviewState({
                            items: correctionPhotos.map((url, idx) => ({
                              url,
                              legenda: `Evidência de correção ${idx + 1}`,
                              origem: 'Evidência de Correção'
                            })),
                            index: pIdx
                          })
                        }
                        className="relative group w-14 h-14 rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700 bg-black shrink-0 shadow-xs cursor-pointer hover:ring-2 hover:ring-amber-500 transition-all"
                        title="Clique para visualizar foto ampliada"
                      >
                        <img src={photo} className="w-full h-full object-cover" alt="Correction" />
                        <span className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/30 flex items-center justify-center transition-colors pointer-events-none">
                          <ZoomIn className="w-3.5 h-3.5 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
                        </span>
                        {hasAccessToFillEditingPlan && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveCorrectionPhoto(pIdx);
                            }}
                            className="absolute top-1 right-1 bg-rose-600 hover:bg-rose-700 text-white rounded-full p-1 shadow-md transition-all cursor-pointer"
                            title="Remover foto"
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Comments and History list */}
              <div className="space-y-2 pt-2 border-t border-slate-150 dark:border-slate-850">
                <label className="block text-[10px] font-black text-slate-400 uppercase">Adicionar Comentário / Justificativa</label>
                <textarea
                  placeholder={hasAccessToFillEditingPlan ? "Justifique o andamento ou conclusão do plano..." : "Visualização de comentários apenas"}
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  disabled={!hasAccessToFillEditingPlan}
                  rows={2}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 disabled:opacity-60"
                />
              </div>

              {editingPlan.comentarios.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="block text-[9px] uppercase font-bold text-slate-400">
                      Histórico de Comentários ({editingPlan.comentarios.length})
                    </span>
                  </div>
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {editingPlan.comentarios.map((cmt, cIdx) => (
                      <div 
                        key={cIdx} 
                        className="bg-slate-50 dark:bg-slate-950/40 p-2.5 rounded-lg text-[11px] leading-relaxed text-slate-600 dark:text-slate-400 flex items-start justify-between gap-2 border border-slate-100 dark:border-slate-800/80 group"
                      >
                        <span className="flex-1 whitespace-pre-wrap">{cmt}</span>
                        {hasAccessToFillEditingPlan && (
                          <div className="shrink-0 pt-0.5">
                            {confirmDeleteCommentIdx === cIdx ? (
                              <div className="flex items-center gap-1.5 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-900 animate-fadeIn text-[10px]">
                                <span className="font-bold text-rose-600 dark:text-rose-400">Excluir?</span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(cIdx)}
                                  className="font-extrabold text-rose-700 dark:text-rose-300 hover:underline cursor-pointer"
                                  title="Confirmar exclusão deste comentário"
                                >
                                  Sim
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCommentIdx(null)}
                                  className="text-slate-500 hover:text-slate-700 dark:text-slate-400 cursor-pointer font-medium ml-1"
                                >
                                  Não
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCommentIdx(cIdx)}
                                className="p-1 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                                title="Excluir este comentário"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Log de Registro de Alterações */}
              <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[9px] uppercase font-bold text-slate-400">
                    <History className="w-3 h-3 text-[#0B3A63] dark:text-sky-400" />
                    <span>Log de Registro e Alterações ({Array.isArray(editingPlan.historico) ? editingPlan.historico.length : 0})</span>
                  </span>
                  <span className="text-[9px] text-slate-400">Mais recentes primeiro</span>
                </div>
                {(!Array.isArray(editingPlan.historico) || editingPlan.historico.length === 0) ? (
                  <p className="text-[11px] text-slate-400 italic bg-slate-50 dark:bg-slate-950/40 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800/80">
                    Nenhum registro de alteração lançado até o momento.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {(() => {
                      const fallbackContext = resolvePlanRequisitoCiclo(editingPlan);
                      return [...editingPlan.historico].reverse().map((entry, hIdx) => {
                        const badgeTone =
                          entry.acao === 'Criação'
                            ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800'
                            : entry.acao === 'Status Automático'
                              ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                              : entry.acao === 'Exclusão de Comentário'
                                ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800';
                        const entryReq = entry.requisito || fallbackContext.requisito;
                        const entryCiclo = entry.ciclo || fallbackContext.ciclo;

                        return (
                          <div
                            key={hIdx}
                            className="bg-slate-50 dark:bg-slate-950/40 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800/80 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border uppercase tracking-wide shrink-0 ${badgeTone}`}>
                                  {entry.acao}
                                </span>
                                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate">
                                  {entry.usuario || 'Sistema'}
                                </span>
                              </div>
                              <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                {formatLogDateDisplay(entry.data)}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500 dark:text-slate-400 bg-white/80 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 rounded px-2 py-1">
                              <span>
                                <strong className="text-slate-600 dark:text-slate-300">Requisito:</strong> {entryReq}
                              </span>
                              <span>
                                <strong className="text-slate-600 dark:text-slate-300">Ciclo:</strong> {entryCiclo}
                              </span>
                            </div>
                            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line">
                              {entry.detalhes}
                            </p>
                          </div>
                        );
                      });
                    })()}
                  </div>
                )}
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-950 p-4 flex justify-end space-x-2 border-t border-slate-150 dark:border-slate-850">
              <button 
                type="button" 
                onClick={() => setEditingPlan(null)} 
                className="px-3.5 py-1.5 border border-slate-200 dark:border-slate-800 text-slate-500 rounded-lg hover:bg-slate-100 text-xs font-semibold cursor-pointer"
              >
                Fechar
              </button>
              {hasAccessToFillEditingPlan ? (
                <button 
                  type="submit" 
                  className="px-4 py-1.5 rounded-lg font-bold text-xs bg-amber-500 text-slate-950 hover:bg-amber-600 transition-all shadow-xs cursor-pointer flex items-center space-x-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Salvar Alterações</span>
                </button>
              ) : (
                <button 
                  type="button" 
                  disabled
                  className="px-3.5 py-1.5 rounded-lg font-semibold text-xs bg-slate-200 text-slate-400 dark:bg-slate-800 dark:text-slate-600 cursor-not-allowed flex items-center space-x-1.5"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Salvar Bloqueado (Outro Setor)</span>
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* --- LIVE CAMERA MODAL FOR CORRECTION EVIDENCE --- */}
      <FiveSCameraModal
        isOpen={isLiveCameraOpen}
        onClose={() => setIsLiveCameraOpen(false)}
        onCapture={(base64) => {
          setCorrectionPhotos(prev => [...prev, base64]);
        }}
        title="Evidência de Correção em Tempo Real"
        defaultLegend="Evidência de correção do plano de ação"
      />

      {/* --- PHOTO LIGHTBOX VIEWER MODAL --- */}
      {photoPreviewState && photoPreviewState.items[photoPreviewState.index] && (() => {
        const currentPhoto = photoPreviewState.items[photoPreviewState.index];
        const total = photoPreviewState.items.length;
        const planCtx = resolvePlanRequisitoCiclo(editingPlan);

        return (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-xs"
            onClick={() => setPhotoPreviewState(null)}
          >
            <div
              className="relative max-w-3xl w-full bg-slate-900 border border-slate-700 rounded-xl overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-3 bg-slate-950 border-b border-slate-800 text-white">
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400 block">
                    {currentPhoto.origem} {total > 1 ? `(${photoPreviewState.index + 1} de ${total})` : ''}
                  </span>
                  <p className="text-xs font-semibold text-slate-200 truncate">
                    {planCtx.requisito} · {planCtx.ciclo}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPhotoPreviewState(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Fechar visualização"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="relative bg-black flex items-center justify-center min-h-[280px] max-h-[72vh] p-3">
                <img
                  src={currentPhoto.url}
                  alt={currentPhoto.legenda || 'Visualização da foto'}
                  className="max-h-[68vh] max-w-full object-contain rounded"
                />

                {total > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setPhotoPreviewState(prev =>
                          prev ? { ...prev, index: (prev.index - 1 + total) % total } : null
                        )
                      }
                      className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-slate-900/80 hover:bg-slate-800 text-white border border-slate-700 shadow-lg cursor-pointer transition-colors"
                      title="Foto anterior"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPhotoPreviewState(prev =>
                          prev ? { ...prev, index: (prev.index + 1) % total } : null
                        )
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-slate-900/80 hover:bg-slate-800 text-white border border-slate-700 shadow-lg cursor-pointer transition-colors"
                      title="Próxima foto"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>

              {currentPhoto.legenda && (
                <div className="px-4 py-2.5 bg-slate-950 border-t border-slate-800 text-xs text-slate-300">
                  {currentPhoto.legenda}
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
