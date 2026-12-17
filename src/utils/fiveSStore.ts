import { 
  Setor5S, 
  Senso5S, 
  Requisito5S, 
  Classificacao5S, 
  Configuracao5S, 
  CicloAuditoria, 
  ItemAuditado, 
  Fotografia5S, 
  PlanoAcao5S,
  Auditoria5S,
  AvaliacaoEvidencia5S
} from '../types/fiveS';

// --- SEED INITIAL DATA ---

export const INITIAL_SETORES: Setor5S[] = [
  { id: "setor-1", nome: "Administrativo", ativo: true, ordemRanking: 1, participaRanking: true },
  { id: "setor-2", nome: "Estoque MP / Insumos", ativo: true, ordemRanking: 2, participaRanking: true },
  { id: "setor-3", nome: "Corte", ativo: true, ordemRanking: 3, participaRanking: true },
  { id: "setor-4", nome: "Separação", ativo: true, ordemRanking: 4, participaRanking: true },
  { id: "setor-5", nome: "Costura", ativo: true, ordemRanking: 5, participaRanking: true },
  { id: "setor-6", nome: "Embalagem/Expedição", ativo: true, ordemRanking: 6, participaRanking: true },
  { id: "setor-8", nome: "E-Commerce", ativo: true, ordemRanking: 7, participaRanking: true },
  { id: "setor-1790253417525-ku26", nome: "Qualidade", ativo: true, ordemRanking: 8, participaRanking: false, consolidaNoSetorId: "setor-1" },
  { id: "setor-1790253417525-qu40", nome: "Compras", ativo: true, ordemRanking: 9, participaRanking: false, consolidaNoSetorId: "setor-1" },
  { id: "setor-1790253417525-16go", nome: "PPCP", ativo: true, ordemRanking: 10, participaRanking: false, consolidaNoSetorId: "setor-1" },
  { id: "setor-1790253417525-cgm6", nome: "Engenharia", ativo: true, ordemRanking: 11, participaRanking: false, consolidaNoSetorId: "setor-1" },
  { id: "setor-1790253417525-gn4d", nome: "Comercial", ativo: true, ordemRanking: 12, participaRanking: false, consolidaNoSetorId: "setor-1" },
  { id: "setor-1790253417525-7uwv", nome: "Recursos Humanos", ativo: true, ordemRanking: 13, participaRanking: false, consolidaNoSetorId: "setor-1" }
];

export const INITIAL_SENSOS: Senso5S[] = [
  { id: "S1", codigo: "S1", nome: "Utilização (Seiri)", descricao: "Descartar o desnecessário, manter somente o essencial.", cor: "blue", icone: "Folder" },
  { id: "S2", codigo: "S2", nome: "Organização (Seiton)", descricao: "Um lugar para cada coisa e cada coisa no seu lugar.", cor: "indigo", icone: "LayoutGrid" },
  { id: "S3", codigo: "S3", nome: "Limpeza (Seiso)", descricao: "Eliminar a sujeira, zelar e manter o ambiente limpo.", cor: "emerald", icone: "Sparkles" },
  { id: "S4", codigo: "S4", nome: "Padronização (Seiketsu)", descricao: "Higiene, saúde e preservação dos padrões visuais.", cor: "pink", icone: "Sliders" },
  { id: "S5", codigo: "S5", nome: "Disciplina (Shitsuke)", descricao: "Manter as regras e o autocontrole como hábito.", cor: "amber", icone: "CheckCircle" }
];

export const INITIAL_REQUISITOS: Requisito5S[] = [
  // S1 - Utilização
  { id: "req-s1-1", codigo: "S1.1", nome: "Materiais necessários", descricao: "Existem apenas materiais necessários na área.", sensoId: "S1", ativo: true, ordem: 1, setoresAplicaveis: ["TODOS"] },
  { id: "req-s1-2", codigo: "S1.2", nome: "Materiais obsoletos", descricao: "Não existem materiais obsoletos.", sensoId: "S1", ativo: true, ordem: 2, setoresAplicaveis: ["TODOS"] },
  { id: "req-s1-3", codigo: "S1.3", nome: "Segregação de sobras", descricao: "Sobras segregadas corretamente.", sensoId: "S1", ativo: true, ordem: 3, setoresAplicaveis: ["TODOS"] },
  { id: "req-s1-4", codigo: "S1.4", nome: "Equipamentos sem uso", descricao: "Equipamentos sem uso removidos.", sensoId: "S1", ativo: true, ordem: 4, setoresAplicaveis: ["TODOS"] },
  { id: "req-s1-5", codigo: "S1.5", nome: "Acúmulo desnecessário", descricao: "Não existe acúmulo desnecessário.", sensoId: "S1", ativo: true, ordem: 5, setoresAplicaveis: ["TODOS"] },

  // S2 - Organização
  { id: "req-s2-1", codigo: "S2.1", nome: "Local definido", descricao: "Materiais possuem local definido.", sensoId: "S2", ativo: true, ordem: 1, setoresAplicaveis: ["TODOS"] },
  { id: "req-s2-2", codigo: "S2.2", nome: "Identificação", descricao: "Materiais identificados.", sensoId: "S2", ativo: true, ordem: 2, setoresAplicaveis: ["TODOS"] },
  { id: "req-s2-3", codigo: "S2.3", nome: "Corredores livres", descricao: "Corredores livres.", sensoId: "S2", ativo: true, ordem: 3, setoresAplicaveis: ["TODOS"] },
  { id: "req-s2-4", codigo: "S2.4", nome: "Ferramentas no local", descricao: "Ferramentas no local correto.", sensoId: "S2", ativo: true, ordem: 4, setoresAplicaveis: ["TODOS"] },
  { id: "req-s2-5", codigo: "S2.5", nome: "Organização padrão", descricao: "Organização conforme padrão.", sensoId: "S2", ativo: true, ordem: 5, setoresAplicaveis: ["TODOS"] },

  // S3 - Limpeza
  { id: "req-s3-1", codigo: "S3.1", nome: "Piso limpo", descricao: "Piso limpo.", sensoId: "S3", ativo: true, ordem: 1, setoresAplicaveis: ["TODOS"] },
  { id: "req-s3-2", codigo: "S3.2", nome: "Bancadas limpas", descricao: "Bancadas limpas.", sensoId: "S3", ativo: true, ordem: 2, setoresAplicaveis: ["TODOS"] },
  { id: "req-s3-3", codigo: "S3.3", nome: "Equipamentos limpos", descricao: "Equipamentos limpos.", sensoId: "S3", ativo: true, ordem: 3, setoresAplicaveis: ["TODOS"] },
  { id: "req-s3-4", codigo: "S3.4", nome: "Lixeiras corretas", descricao: "Lixeiras corretas.", sensoId: "S3", ativo: true, ordem: 4, setoresAplicaveis: ["TODOS"] },
  { id: "req-s3-5", codigo: "S3.5", nome: "Área sem resíduos", descricao: "Área sem resíduos.", sensoId: "S3", ativo: true, ordem: 5, setoresAplicaveis: ["TODOS"] },

  // S4 - Padronização
  { id: "req-s4-1", codigo: "S4.1", nome: "Identificações atualizadas", descricao: "Identificações atualizadas.", sensoId: "S4", ativo: true, ordem: 1, setoresAplicaveis: ["TODOS"] },
  { id: "req-s4-2", codigo: "S4.2", nome: "Demarcações preservadas", descricao: "Demarcações preservadas.", sensoId: "S4", ativo: true, ordem: 2, setoresAplicaveis: ["TODOS"] },
  { id: "req-s4-3", codigo: "S4.3", nome: "Layout respeitado", descricao: "Layout respeitado.", sensoId: "S4", ativo: true, ordem: 3, setoresAplicaveis: ["TODOS"] },
  { id: "req-s4-4", codigo: "S4.4", nome: "POP disponível", descricao: "POP disponível.", sensoId: "S4", ativo: true, ordem: 4, setoresAplicaveis: ["TODOS"] },
  { id: "req-s4-5", codigo: "S4.5", nome: "Padrão visual seguido", descricao: "Padrão visual seguido.", sensoId: "S4", ativo: true, ordem: 5, setoresAplicaveis: ["TODOS"] },

  // S5 - Disciplina
  { id: "req-s5-1", codigo: "S5.1", nome: "Organização mantida", descricao: "Organização mantida.", sensoId: "S5", ativo: true, ordem: 1, setoresAplicaveis: ["TODOS"] },
  { id: "req-s5-2", codigo: "S5.2", nome: "Sem reincidências", descricao: "Não existem reincidências.", sensoId: "S5", ativo: true, ordem: 2, setoresAplicaveis: ["TODOS"] },
  { id: "req-s5-3", codigo: "S5.3", nome: "Procedimentos respeitados", descricao: "Procedimentos respeitados.", sensoId: "S5", ativo: true, ordem: 3, setoresAplicaveis: ["TODOS"] },
  { id: "req-s5-4", codigo: "S5.4", nome: "Plano de ação executado", descricao: "Plano de ação executado.", sensoId: "S5", ativo: true, ordem: 4, setoresAplicaveis: ["TODOS"] },
  { id: "req-s5-5", codigo: "S5.5", nome: "Comprometimento do setor", descricao: "Comprometimento do setor.", sensoId: "S5", ativo: true, ordem: 5, setoresAplicaveis: ["TODOS"] }
];

export const INITIAL_CLASSIFICACOES: Classificacao5S[] = [
  { id: "class-1", min: 90, max: 100, nome: "Excelência", cor: "emerald", icone: "Award" },
  { id: "class-2", min: 80, max: 89.9, nome: "Muito Bom", cor: "blue", icone: "ThumbsUp" },
  { id: "class-3", min: 70, max: 79.9, nome: "Aceitável", cor: "indigo", icone: "CheckCircle" },
  { id: "class-4", min: 60, max: 69.9, nome: "Atenção", cor: "amber", icone: "AlertTriangle" },
  { id: "class-5", min: 0, max: 59.9, nome: "Crítico", cor: "rose", icone: "ShieldAlert" }
];

export const INITIAL_CONFIG: Configuracao5S = {
  pontosAtendeTotalmente: 2,
  pontosAtendeParcialmente: 1,
  pontosNaoAtende: 0,
  penalidadeReincidenciaParcial: -1,
  penalidadeReincidenciaNaoAtende: -2,
  trofeuQtdVencedores: 1,
  trofeuCriterios: ["Maior Índice", "Menor quantidade de Não Atende", "Menor quantidade de reincidências", "Maior evolução"],
  trofeuCriteriosDesempate: ["Menor quantidade de Não Atende", "Maior evolução"],
  trofeuPeriodicidade: "Mensal",
  trofeuNomePremio: "Troféu 5S",
  trofeuImagemUrl: "https://images.unsplash.com/photo-1578269174936-2709b5a19376?w=400&auto=format&fit=crop&q=60",
  trofeuTextoCertificado: "Certificado concedido ao setor pela excelência na manutenção dos padrões do Programa 5S, promovendo a produtividade, segurança e organização."
};

export const INITIAL_CICLOS: CicloAuditoria[] = [
  { id: "ciclo-1", nome: "Ciclo 2026 - Q3", dataInicio: "2026-07-01", dataFim: "2026-09-30", ativo: true }
];

import { SystemSettingsRepository } from '../services/database/repositories/systemSettings.repository';
import { FiveSPhotosRepository } from '../services/firebase/repositories/fiveSPhotos.repository';

// --- IN-MEMORY CACHE & FIRESTORE REALTIME SYNC ---

type ListenerCallback<T> = (data: T) => void;
const listeners: Record<string, Set<ListenerCallback<any>>> = {
  sgq_5s_setores: new Set(),
  sgq_5s_sensos: new Set(),
  sgq_5s_requisitos: new Set(),
  sgq_5s_classificacoes: new Set(),
  sgq_5s_configuracao: new Set(),
  sgq_5s_ciclos: new Set(),
  sgq_5s_itens: new Set(),
  sgq_5s_fotos: new Set(),
  sgq_5s_planos: new Set()
};

export const subscribeStoreKey = <T>(key: string, callback: ListenerCallback<T>): (() => void) => {
  if (!listeners[key]) {
    listeners[key] = new Set();
  }
  listeners[key].add(callback);
  // Notificar imediatamente com o valor atual em cache
  callback(getStoreData<T>(key, inMemoryStore[key]));
  return () => {
    listeners[key]?.delete(callback);
  };
};

const notifyListeners = (key: string, data: any) => {
  listeners[key]?.forEach(cb => {
    try {
      cb(data);
    } catch (e) {
      console.error(`[FiveSStore] Error in listener for ${key}:`, e);
    }
  });
};

const getInitialFotos = (): Fotografia5S[] => {
  try {
    const saved = localStorage.getItem('sgq_5s_fotos');
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
};

const inMemoryStore: Record<string, any> = {
  sgq_5s_setores: INITIAL_SETORES,
  sgq_5s_sensos: INITIAL_SENSOS,
  sgq_5s_requisitos: INITIAL_REQUISITOS,
  sgq_5s_classificacoes: INITIAL_CLASSIFICACOES,
  sgq_5s_configuracao: INITIAL_CONFIG,
  sgq_5s_ciclos: INITIAL_CICLOS,
  sgq_5s_itens: [],
  sgq_5s_fotos: getInitialFotos(),
  sgq_5s_planos: []
};

let isSubscribed = false;
const pendingPhotoCreates = new Map<string, Fotografia5S>();
const pendingPhotoDeletes = new Set<string>();

const mergePhotosWithPending = (remotePhotos: Fotografia5S[]): Fotografia5S[] => {
  const map = new Map<string, Fotografia5S>();
  remotePhotos.forEach(p => {
    if (p && p.id && !pendingPhotoDeletes.has(p.id)) {
      map.set(p.id, p);
    }
  });
  pendingPhotoCreates.forEach((p, id) => {
    if (!pendingPhotoDeletes.has(id)) {
      map.set(id, p);
    }
  });
  return Array.from(map.values());
};

export const getLocalTodayIso = (offsetDays = 0): string => {
  const d = new Date();
  if (offsetDays !== 0) {
    d.setDate(d.getDate() + offsetDays);
  }
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export const isPlanOverdue = (plan: PlanoAcao5S, todayIso = getLocalTodayIso()): boolean => {
  if (!plan || plan.status === 'Concluído') return false;
  const deadline = typeof plan.prazo === 'string' ? plan.prazo.trim() : '';
  return deadline !== '' && deadline < todayIso;
};

export const getEffectivePlanStatus = (
  plan: PlanoAcao5S,
  todayIso = getLocalTodayIso()
): PlanoAcao5S['status'] => {
  if (plan.status === 'Concluído') return 'Concluído';
  if (isPlanOverdue(plan, todayIso)) return 'Atrasado';
  return plan.status;
};

const syncOverduePlanStatuses = (
  plans: PlanoAcao5S[],
  todayIso = getLocalTodayIso()
): { synced: PlanoAcao5S[]; changed: boolean } => {
  let changed = false;
  const synced = plans.map(p => {
    if (!p || typeof p !== 'object') return p;
    if (p.status !== 'Concluído' && p.status !== 'Atrasado' && isPlanOverdue(p, todayIso)) {
      changed = true;
      return {
        ...p,
        status: 'Atrasado' as const,
        historico: [
          ...(Array.isArray(p.historico) ? p.historico : []),
          {
            data: todayIso,
            usuario: 'Sistema',
            acao: 'Status Automático',
            detalhes: `Status alterado automaticamente para Atrasado após vencimento do prazo limite (${p.prazo}).`
          }
        ]
      };
    }
    return p;
  });
  return { synced, changed };
};

const sanitizeLegacyAutoDeadlines = (plans: PlanoAcao5S[]): { cleaned: PlanoAcao5S[]; changed: boolean } => {
  let changed = false;
  const cleaned = plans.map(p => {
    if (!p || typeof p !== 'object') return p;
    const hasDeadline = typeof p.prazo === 'string' && p.prazo.trim() !== '';
    const hasOwner = typeof p.responsavel === 'string' && p.responsavel.trim() !== '';
    const onlyCreationHistory = !Array.isArray(p.historico) || p.historico.length === 0 || p.historico.every(h => h.acao === 'Criação');
    const hasPhotos = Array.isArray(p.fotosCorrecao) && p.fotosCorrecao.length > 0;

    if (hasDeadline && !hasOwner && p.status === 'Pendente' && onlyCreationHistory && !hasPhotos) {
      changed = true;
      return { ...p, prazo: '' };
    }
    return p;
  });
  return { cleaned, changed };
};

export const initFiveSStoreSync = () => {
  if (isSubscribed) return;
  isSubscribed = true;

  // Carregar inicial do Firestore (Configurações e tabelas normalizadas)
  // IMPORTANTE: 'sgq_5s_fotos' / 'fives_photos' vive exclusivamente na coleção 'fives_photos'
  // e NUNCA deve ser sobrescrito por documentos legados/vazios em 'system_settings'.
  SystemSettingsRepository.findAll().then(res => {
    if (res.success && Array.isArray(res.data)) {
      res.data.forEach(rec => {
        if (rec.id.startsWith('sgq_5s_') || rec.id.startsWith('fives_')) {
          const key = rec.id.startsWith('fives_') ? `sgq_5s_${rec.id.replace('fives_', '')}` : rec.id;
          if (key === 'sgq_5s_fotos' || key === 'sgq_5s_photos') return;
          let val = rec.items !== undefined ? rec.items : rec.data;
          if (val !== undefined) {
            if ((key === 'sgq_5s_configuracao' || key === 'fives_configuracao') && val && typeof val === 'object') {
              if (val.trofeuNomePremio === 'Troféu Ouro 5S' || (typeof val.trofeuNomePremio === 'string' && val.trofeuNomePremio.includes('Troféu Ouro'))) {
                val = { ...val, trofeuNomePremio: 'Troféu 5S' };
                SystemSettingsRepository.create({ id: key, data: val }).catch(() => {});
              }
            }
            if (key === 'sgq_5s_planos' && Array.isArray(val)) {
              const { cleaned, changed: cleanedChanged } = sanitizeLegacyAutoDeadlines(val);
              const { synced, changed: overdueChanged } = syncOverduePlanStatuses(cleaned);
              if (cleanedChanged || overdueChanged) {
                val = synced;
                SystemSettingsRepository.create({ id: rec.id, items: synced }).catch(() => {});
              }
            }
            inMemoryStore[key] = val;
            notifyListeners(key, val);
          }
        }
      });
    }
  }).catch(err => console.error('[FiveSStore] Initial load error:', err));

  SystemSettingsRepository.subscribe((records) => {
    records.forEach(rec => {
      if (rec.id.startsWith('sgq_5s_') || rec.id.startsWith('fives_')) {
        const key = rec.id.startsWith('fives_') ? `sgq_5s_${rec.id.replace('fives_', '')}` : rec.id;
        if (key === 'sgq_5s_fotos' || key === 'sgq_5s_photos') return;
        let val = rec.items !== undefined ? rec.items : rec.data;
        if (val !== undefined) {
          if (key === 'sgq_5s_planos' && Array.isArray(val)) {
            const { cleaned, changed: cleanedChanged } = sanitizeLegacyAutoDeadlines(val);
            const { synced, changed: overdueChanged } = syncOverduePlanStatuses(cleaned);
            if (cleanedChanged || overdueChanged) {
              val = synced;
              SystemSettingsRepository.create({ id: rec.id, items: synced }).catch(() => {});
            }
          }
          inMemoryStore[key] = val;
          notifyListeners(key, val);
        }
      }
    });
  });

  // Carregar e sincronizar Fotos do 5S em tempo real da coleção dedicada 'fives_photos' no Firestore
  FiveSPhotosRepository.findAll().then(res => {
    if (res.success && Array.isArray(res.data)) {
      const merged = mergePhotosWithPending(res.data);
      if (merged.length > 0 || (inMemoryStore['sgq_5s_fotos'] || []).length === 0) {
        inMemoryStore['sgq_5s_fotos'] = merged;
        try {
          localStorage.setItem('sgq_5s_fotos', JSON.stringify(merged));
        } catch {}
        notifyListeners('sgq_5s_fotos', merged);
      }
    }
  }).catch(err => console.error('[FiveSStore] Error loading 5S photos from Firestore:', err));

  FiveSPhotosRepository.subscribe((photos) => {
    if (Array.isArray(photos)) {
      const merged = mergePhotosWithPending(photos);
      inMemoryStore['sgq_5s_fotos'] = merged;
      try {
        localStorage.setItem('sgq_5s_fotos', JSON.stringify(merged));
      } catch {}
      notifyListeners('sgq_5s_fotos', merged);
    }
  });
};

initFiveSStoreSync();

export const clearFiveSMemoryStore = (): void => {
  pendingPhotoCreates.clear();
  pendingPhotoDeletes.clear();
  inMemoryStore['sgq_5s_itens'] = [];
  inMemoryStore['sgq_5s_fotos'] = [];
  inMemoryStore['sgq_5s_planos'] = [];
  notifyListeners('sgq_5s_itens', []);
  notifyListeners('sgq_5s_fotos', []);
  notifyListeners('sgq_5s_planos', []);
};

export const getStoreData = <T>(key: string, fallback: T): T => {
  if (inMemoryStore[key] !== undefined) {
    return inMemoryStore[key] as T;
  }
  return fallback;
};

export const setStoreData = <T>(key: string, data: T): void => {
  const prevData = inMemoryStore[key];
  inMemoryStore[key] = data;
  notifyListeners(key, data);

  // Tratamento especial para fotografias do 5S: salvar cada foto individualmente na coleção Firestore 'fives_photos' e backup local
  if (key === 'sgq_5s_fotos' && Array.isArray(data)) {
    const photoList = data as Fotografia5S[];
    try {
      localStorage.setItem('sgq_5s_fotos', JSON.stringify(photoList));
    } catch (e) {
      console.warn('[FiveSStore] LocalStorage error for 5S photos:', e);
    }

    const prevList = (Array.isArray(prevData) ? prevData : []) as Fotografia5S[];
    const prevMap = new Map<string, Fotografia5S>();
    prevList.forEach(p => { if (p && p.id) prevMap.set(p.id, p); });

    const newIds = new Set(photoList.map(p => p.id));
    prevList.forEach(p => {
      if (p.id && !newIds.has(p.id)) {
        pendingPhotoCreates.delete(p.id);
        pendingPhotoDeletes.add(p.id);
        FiveSPhotosRepository.delete(p.id)
          .catch(() => {})
          .finally(() => { pendingPhotoDeletes.delete(p.id); });
      }
    });
    photoList.forEach(photo => {
      if (photo.id) {
        const prev = prevMap.get(photo.id);
        const changed = !prev ||
          prev.url !== photo.url ||
          prev.requisitoId !== photo.requisitoId ||
          prev.itemAuditadoId !== photo.itemAuditadoId ||
          prev.legenda !== photo.legenda ||
          prev.auditoriaId !== photo.auditoriaId ||
          prev.avaliacao !== photo.avaliacao ||
          (prev.observacoes || '') !== (photo.observacoes || '') ||
          (prev.sugestaoCorretiva || '') !== (photo.sugestaoCorretiva || '');

        if (changed) {
          pendingPhotoDeletes.delete(photo.id);
          pendingPhotoCreates.set(photo.id, photo);
          FiveSPhotosRepository.create(photo)
            .catch(err => {
              console.error(`[FiveSStore] Error persisting photo ${photo.id} to Firestore:`, err);
            })
            .finally(() => {
              pendingPhotoCreates.delete(photo.id);
            });
        }
      }
    });
    return;
  }

  const isArray = Array.isArray(data);
  const payload = isArray ? { id: key, items: data } : { id: key, data };
  SystemSettingsRepository.create(payload).catch(err => {
    console.error(`[FiveSStore] Error persisting ${key} to Firestore:`, err);
  });
};

// --- DATA ACCESSORS ---

export const getSetores = () => getStoreData<Setor5S[]>('sgq_5s_setores', INITIAL_SETORES);
export const getSensos = () => getStoreData<Senso5S[]>('sgq_5s_sensos', INITIAL_SENSOS);
export const getRequisitos = () => getStoreData<Requisito5S[]>('sgq_5s_requisitos', INITIAL_REQUISITOS);
export const getClassificacoes = () => getStoreData<Classificacao5S[]>('sgq_5s_classificacoes', INITIAL_CLASSIFICACOES);
export const getConfiguracao = () => getStoreData<Configuracao5S>('sgq_5s_configuracao', INITIAL_CONFIG);
export const getCiclos = () => getStoreData<CicloAuditoria[]>('sgq_5s_ciclos', INITIAL_CICLOS);
export const getItensAuditados = () => getStoreData<ItemAuditado[]>('sgq_5s_itens', []);
export const getFotografias = () => getStoreData<Fotografia5S[]>('sgq_5s_fotos', []);
export const getPlanosAcao5S = () => getStoreData<PlanoAcao5S[]>('sgq_5s_planos', []);


// --- CALCULATION HELPERS ---

export const getClassificationForIndex = (index: number, classifications: Classificacao5S[]): Classificacao5S => {
  const matched = classifications.find(c => index >= c.min && index <= c.max);
  if (matched) return matched;
  // Fallback
  return classifications.sort((a,b) => a.min - b.min)[0];
};

/**
 * Detects genuinely legacy 0-5 scale audits (no pontuacaoMaxima/indiceConformidade and all scores <= 5).
 * Prevents modern 0-100% audits that happen to score <= 5% from being multiplied by 20.
 */
export const isLegacyFivePointScaleAudit = (audit: Partial<Auditoria5S>): boolean => {
  if (!audit) return false;
  if (audit.pontuacaoMaxima !== undefined || audit.indiceConformidade !== undefined) {
    return false;
  }
  const scores = [
    audit.seiri,
    audit.seiton,
    audit.seiso,
    audit.seiketsu,
    audit.shitsuke,
    audit.mediaGeral
  ].filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));

  if (scores.length === 0) return false;
  return !scores.some(v => v > 5) && scores.some(v => v > 0);
};

export const normalizeFiveSScoreValue = (val: number | undefined, isLegacyScale: boolean): number => {
  const num = typeof val === 'number' && !Number.isNaN(val) ? val : 0;
  return isLegacyScale && num <= 5 ? Math.round(num * 20) : num;
};

const PHOTO_EVALUATION_SEVERITY_RANK: Record<AvaliacaoEvidencia5S, number> = {
  'Não Atende': 3,
  'Atende Parcialmente': 2,
  'Atende Totalmente': 1
};

/**
 * Resolves the dominant classification for a 5S requirement based on its photo evidences:
 * - Most frequent classification wins.
 * - Ties break by severity order: Não Atende > Atende Parcialmente > Atende Totalmente.
 */
export const resolveDominantEvaluationForItem = (
  evaluationsList: Array<AvaliacaoEvidencia5S | undefined | null>
): AvaliacaoEvidencia5S | null => {
  const counts: Record<AvaliacaoEvidencia5S, number> = {
    'Não Atende': 0,
    'Atende Parcialmente': 0,
    'Atende Totalmente': 0
  };

  evaluationsList.forEach(ev => {
    if (ev && ev in counts) {
      counts[ev] += 1;
    }
  });

  let winner: AvaliacaoEvidencia5S | null = null;
  let maxCount = 0;

  (['Não Atende', 'Atende Parcialmente', 'Atende Totalmente'] as AvaliacaoEvidencia5S[]).forEach(rating => {
    const count = counts[rating];
    if (count === 0) return;
    if (
      !winner ||
      count > maxCount ||
      (count === maxCount && PHOTO_EVALUATION_SEVERITY_RANK[rating] > PHOTO_EVALUATION_SEVERITY_RANK[winner])
    ) {
      winner = rating;
      maxCount = count;
    }
  });

  return winner;
};

/**
 * Detect consecutive failures (reincidência) for a requirement in a sector
 */
export const checkReincidencia = (
  sectorId: string, 
  requirementId: string, 
  currentAuditDate: string,
  audits: Auditoria5S[],
  items: ItemAuditado[]
): { count: number; previousRating?: string } => {
  // Find all audits of this sector that are Finalizada and are BEFORE currentAuditDate (excluding current audit if it is in list)
  const previousAudits = audits
    .filter(a => a.setorId === sectorId && a.status === 'Finalizada' && a.dataAuditoria < currentAuditDate)
    .sort((a, b) => b.dataAuditoria.localeCompare(a.dataAuditoria)); // Sort descending (newest first)

  if (previousAudits.length === 0) {
    return { count: 0 };
  }

  let count = 0;
  let previousRating: string | undefined;

  // Traverse audits in chronological descending order to count consecutive failures
  for (let i = 0; i < previousAudits.length; i++) {
    const audit = previousAudits[i];
    const item = items.find(it => it.auditoriaId === audit.id && it.requisitoId === requirementId);
    
    if (item && (item.avaliacao === 'Não Atende' || item.avaliacao === 'Atende Parcialmente')) {
      if (count === 0) {
        previousRating = item.avaliacao;
      }
      count++;
    } else {
      // Break the consecutive chain
      break;
    }
  }

  return { count, previousRating };
};

/**
 * Calculates the dynamic scores of an audit
 */
export const calculateAuditScore = (
  auditId: string,
  evaluations: Record<string, 'Atende Totalmente' | 'Atende Parcialmente' | 'Não Atende' | 'Não Aplicável'>,
  requisitos: Requisito5S[],
  sectorId: string,
  auditDate: string,
  allAudits: Auditoria5S[],
  allAuditItems: ItemAuditado[],
  config: Configuracao5S
) => {
  // Filter active requirements applicable to this sector
  const applicableReqs = requisitos.filter(r => 
    r.ativo && (r.setoresAplicaveis.includes("TODOS") || r.setoresAplicaveis.includes(sectorId))
  );

  let pontuacaoMaxima = 0;
  let pontuacaoObtida = 0;
  let totalPenalidades = 0;

  const calculatedItems: Partial<ItemAuditado>[] = [];

  applicableReqs.forEach(req => {
    const evalValue = evaluations[req.id] || 'Atende Totalmente';
    
    if (evalValue !== 'Não Aplicável') {
      pontuacaoMaxima += config.pontosAtendeTotalmente;

      let pontos = 0;
      if (evalValue === 'Atende Totalmente') pontos = config.pontosAtendeTotalmente;
      else if (evalValue === 'Atende Parcialmente') pontos = config.pontosAtendeParcialmente;
      else pontos = config.pontosNaoAtende;

      pontuacaoObtida += pontos;

      // Check reincidência
      let penalty = 0;
      let reincidenciaCount = 0;
      if (evalValue === 'Não Atende' || evalValue === 'Atende Parcialmente') {
        const reinc = checkReincidencia(sectorId, req.id, auditDate, allAudits.filter(a => a.id !== auditId), allAuditItems);
        reincidenciaCount = reinc.count;
        
        if (reincidenciaCount > 0) {
          if (evalValue === 'Não Atende') {
            penalty = config.penalidadeReincidenciaNaoAtende;
          } else {
            penalty = config.penalidadeReincidenciaParcial;
          }
          totalPenalidades += Math.abs(penalty); // Penalty is stored positive or negative, let's sum absolute then subtract
        }
      }

      calculatedItems.push({
        requisitoId: req.id,
        avaliacao: evalValue,
        pontos: pontos,
        reincidenciaCount: reincidenciaCount,
        penalidadeAplicada: penalty
      });
    } else {
      calculatedItems.push({
        requisitoId: req.id,
        avaliacao: evalValue,
        pontos: 0,
        reincidenciaCount: 0,
        penalidadeAplicada: 0
      });
    }
  });

  const scoreLiquido = Math.max(0, pontuacaoObtida - totalPenalidades);
  const indiceConformidade = pontuacaoMaxima > 0 
    ? Number(((scoreLiquido / pontuacaoMaxima) * 100).toFixed(1)) 
    : 100;

  // Calculate scores per Sense for retro-compatibility (Seiri, Seiton, etc.)
  const sensesScores: Record<string, number> = { S1: 0, S2: 0, S3: 0, S4: 0, S5: 0 };
  const sensesCounts: Record<string, number> = { S1: 0, S2: 0, S3: 0, S4: 0, S5: 0 };

  calculatedItems.forEach(item => {
    const req = requisitos.find(r => r.id === item.requisitoId);
    if (req && item.avaliacao !== 'Não Aplicável') {
      sensesCounts[req.sensoId] += config.pontosAtendeTotalmente;
      const points = item.pontos || 0;
      const penalty = Math.abs(item.penalidadeAplicada || 0);
      sensesScores[req.sensoId] += Math.max(0, points - penalty);
    }
  });

  const getSensePct = (sensoId: string) => {
    const max = sensesCounts[sensoId];
    if (max === 0) return 100;
    return Number(((sensesScores[sensoId] / max) * 100).toFixed(1));
  };

  return {
    pontuacaoMaxima,
    pontuacaoObtida,
    totalPenalidades,
    indiceConformidade,
    calculatedItems,
    seiri: getSensePct('S1'),
    seiton: getSensePct('S2'),
    seiso: getSensePct('S3'),
    seiketsu: getSensePct('S4'),
    shitsuke: getSensePct('S5')
  };
};

// --- INITIAL DATA SEED CONVENIENCE RUNNER ---

export const seedMockDataIfEmpty = (propAudits: Auditoria5S[] = []) => {
  let activeSetores = getSetores();
  let activeReqs = getRequisitos();
  let activeClassificacoes = getClassificacoes();
  let activeConfig = getConfiguracao();
  let activeCiclos = getCiclos();
  let activeItens = getItensAuditados();
  let activePlanos = getPlanosAcao5S();
  let activeFotos = getFotografias();
};

