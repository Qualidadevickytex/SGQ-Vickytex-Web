/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  BarChart3, 
  ClipboardCheck, 
  Target, 
  Settings,
  Sparkles,
  Award
} from 'lucide-react';
import { Auditoria5S, SectorType, PlanoAcao } from '../types';
import { PersonalizacaoGeral } from '../utils/mockData';
import { useAuth } from '../contexts/AuthContext';
import { useModulePermission } from '../utils/permissionManager';
import { useSectors } from '../hooks/useSectors';

// Import our modular 5S Submodules
import { FiveSDashboard } from './fiveS/FiveSDashboard';
import { FiveSAudits } from './fiveS/FiveSAudits';
import { FiveSActionPlans } from './fiveS/FiveSActionPlans';
import { FiveSConfig } from './fiveS/FiveSConfig';

// Import Store accessors and seeding helpers
import { 
  seedMockDataIfEmpty, 
  getSetores, 
  getSensos, 
  getRequisitos, 
  getClassificacoes, 
  getConfiguracao, 
  getCiclos, 
  getItensAuditados, 
  getFotografias, 
  getPlanosAcao5S,
  setStoreData,
  subscribeStoreKey
} from '../utils/fiveSStore';

interface Auditorias5SProps {
  auditorias: Auditoria5S[];
  planos: PlanoAcao[];
  onUpdateAudits?: (audits: Auditoria5S[]) => void;
  onAddAudit: (audit: Auditoria5S) => void;
  onUpdateAudit: (audit: Auditoria5S) => void;
  onDeleteAudit: (id: string) => void;
  onAddLog: (action: string, details: string) => void;
  personalizacao?: PersonalizacaoGeral;
}

export const Auditorias5SComponent: React.FC<Auditorias5SProps> = ({
  auditorias,
  planos: parentPlanos,
  onUpdateAudits,
  onAddAudit,
  onUpdateAudit,
  onDeleteAudit,
  onAddLog,
  personalizacao
}) => {
  const { user } = useAuth();
  const {
    canView,
    canCreate,
    canEdit,
    canDelete,
    escopoSetor,
    canModifyItem,
    canDeleteItem
  } = useModulePermission('5s');

  const isSuperUser = user?.role === 'Administrador' || user?.role === 'Qualidade';

  // 1. Aba Cadastro & Parâmetros: Apenas Administrador, Qualidade ou usuários que possuam permissão global total (edição + exclusão)
  const canViewConfigTab = isSuperUser || (canEdit && canDelete && escopoSetor === 'todos');

  // 2. Auditorias:
  // - Criação: apenas Administrador, Qualidade, Auditor ou canCreate global
  const canCreateAudit = isSuperUser || user?.role === 'Auditor' || (canCreate && escopoSetor === 'todos');
  // - Edição de auditorias: apenas Administrador ou Qualidade (ou canEdit global de auditorias)
  const canEditAudit = isSuperUser || (canEdit && escopoSetor === 'todos');
  // - Exclusão de auditorias: apenas Administrador ou Qualidade com canDelete global
  const canDeleteAudit = isSuperUser || (canDelete && escopoSetor === 'todos');

  // State of current menu tab
  const [menu, setMenu] = useState<'indicadores' | 'auditorias' | 'planos' | 'configuracao'>('indicadores');

  // Proteção: redireciona para indicadores se tentar acessar 'configuracao' sem permissão
  useEffect(() => {
    if (menu === 'configuracao' && !canViewConfigTab) {
      setMenu('indicadores');
    }
  }, [menu, canViewConfigTab]);

  // Setores oficiais cadastrados na tabela do sistema (sgq_vickytex_setores)
  const systemSectors = useSectors();

  // Load dynamic 5S normalized tables from Store with realtime subscriptions
  const [setores, setSetores] = useState(() => getSetores());
  const [sensos, setSensos] = useState(() => getSensos());
  const [requisitos, setRequisitos] = useState(() => getRequisitos());
  const [classificacoes, setClassificacoes] = useState(() => getClassificacoes());
  const [config, setConfig] = useState(() => getConfiguracao());
  const [ciclos, setCiclos] = useState(() => getCiclos());
  const [itens, setItens] = useState(() => getItensAuditados());
  const [fotos, setFotos] = useState(() => getFotografias());
  const [planos5S, setPlanos5S] = useState(() => getPlanosAcao5S());

  // Real-time synchronization subscriptions across all 5S submodules
  useEffect(() => {
    seedMockDataIfEmpty(auditorias);

    const unsubSetores = subscribeStoreKey('sgq_5s_setores', (data: any) => {
      if (Array.isArray(data)) setSetores(data);
    });
    const unsubSensos = subscribeStoreKey('sgq_5s_sensos', (data: any) => {
      if (Array.isArray(data)) setSensos(data);
    });
    const unsubReqs = subscribeStoreKey('sgq_5s_requisitos', (data: any) => {
      if (Array.isArray(data)) setRequisitos(data);
    });
    const unsubClasses = subscribeStoreKey('sgq_5s_classificacoes', (data: any) => {
      if (Array.isArray(data)) setClassificacoes(data);
    });
    const unsubConfig = subscribeStoreKey('sgq_5s_configuracao', (data: any) => {
      if (data && typeof data === 'object') setConfig(data);
    });
    const unsubCiclos = subscribeStoreKey('sgq_5s_ciclos', (data: any) => {
      if (Array.isArray(data)) setCiclos(data);
    });
    const unsubItens = subscribeStoreKey('sgq_5s_itens', (data: any) => {
      if (Array.isArray(data)) setItens(data);
    });
    const unsubFotos = subscribeStoreKey('sgq_5s_fotos', (data: any) => {
      if (Array.isArray(data)) setFotos(data);
    });
    const unsubPlanos = subscribeStoreKey('sgq_5s_planos', (data: any) => {
      if (Array.isArray(data)) setPlanos5S(data);
    });

    return () => {
      unsubSetores();
      unsubSensos();
      unsubReqs();
      unsubClasses();
      unsubConfig();
      unsubCiclos();
      unsubItens();
      unsubFotos();
      unsubPlanos();
    };
  }, [auditorias]);

  // Sincronização automática com a tabela de setores produtivos do sistema (sgq_vickytex_setores)
  useEffect(() => {
    if (!systemSectors || systemSectors.length === 0 || !setores) return;

    let hasChanges = false;
    const currentList = [...setores];

    systemSectors.forEach((sysSec) => {
      if (!sysSec) return;
      const exists = currentList.some(
        s => s.nome.trim().toLowerCase() === sysSec.trim().toLowerCase()
      );
      if (!exists) {
        hasChanges = true;
        currentList.push({
          id: `setor-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          nome: sysSec.trim(),
          ativo: true,
          ordemRanking: currentList.length + 1,
          participaRanking: true
        });
      }
    });

    if (hasChanges) {
      handleUpdateSetores(currentList);
    }
  }, [systemSectors, setores]);

  // Lista unificada garantindo que todos os setores cadastrados no sistema estejam disponíveis
  const mergedSetores = React.useMemo(() => {
    const list = [...setores];
    if (Array.isArray(systemSectors)) {
      systemSectors.forEach((sysSec) => {
        if (!sysSec) return;
        const exists = list.some(
          s => s.nome.trim().toLowerCase() === sysSec.trim().toLowerCase()
        );
        if (!exists) {
          list.push({
            id: `setor-sys-${sysSec.trim().toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
            nome: sysSec.trim(),
            ativo: true,
            ordemRanking: list.length + 1,
            participaRanking: false
          });
        }
      });
    }
    return list;
  }, [setores, systemSectors]);

  // Wrappers to update and persist collections locally & trigger sync
  const handleUpdateSetores = (data: typeof setores) => {
    setSetores(data);
    setStoreData('sgq_5s_setores', data);
  };

  const handleUpdateRequisitos = (data: typeof requisitos) => {
    setRequisitos(data);
    setStoreData('sgq_5s_requisitos', data);
  };

  const handleUpdateClassificacoes = (data: typeof classificacoes) => {
    setClassificacoes(data);
    setStoreData('sgq_5s_classificacoes', data);
  };

  const handleUpdateConfig = (data: typeof config) => {
    setConfig(data);
    setStoreData('sgq_5s_configuracao', data);
  };

  const handleUpdateCiclos = (data: typeof ciclos) => {
    setCiclos(data);
    setStoreData('sgq_5s_ciclos', data);
  };

  const handleUpdateItens = (data: typeof itens) => {
    setItens(data);
    setStoreData('sgq_5s_itens', data);
  };

  const handleUpdateFotos = (data: typeof fotos) => {
    setFotos(data);
    setStoreData('sgq_5s_fotos', data);
  };

  const handleUpdatePlanos = (data: typeof planos5S) => {
    setPlanos5S(data);
    setStoreData('sgq_5s_planos', data);
  };

  // Synchronize new audits with the parent React App state
  const handleUpdateAuditsParent = (updatedAudits: Auditoria5S[]) => {
    // Filter duplicates by ID
    const seen = new Set<string>();
    const uniqueAudits = updatedAudits.filter(a => {
      if (!a || !a.id || seen.has(a.id)) return false;
      seen.add(a.id);
      return true;
    });

    // 1. Handle deleted audits first
    auditorias.forEach(oldAudit => {
      const stillExists = uniqueAudits.some(a => a.id === oldAudit.id);
      if (!stillExists) {
        onDeleteAudit(oldAudit.id);
      }
    });

    // 2. Handle added or edited audits
    uniqueAudits.forEach(newAudit => {
      const oldAudit = auditorias.find(a => a.id === newAudit.id);
      if (!oldAudit) {
        onAddAudit(newAudit);
      } else {
        // Only trigger update if something actually changed
        const hasChanged = JSON.stringify(oldAudit) !== JSON.stringify(newAudit);
        if (hasChanged) {
          onUpdateAudit(newAudit);
        }
      }
    });

    // 3. Update parent audits state if provided
    if (onUpdateAudits) {
      onUpdateAudits(uniqueAudits);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* 5S MODULE HEADER */}
      <div className="bg-gradient-to-r from-[#0B3A63] to-[#1D5E91] text-white p-6 rounded-xl shadow-xs relative overflow-hidden">
        <div className="absolute right-0 bottom-0 translate-y-4 translate-x-4 opacity-10">
          <Award className="w-64 h-64" />
        </div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <span className="text-[10px] uppercase font-black tracking-widest text-amber-400">QUALIDADE ASSEGURADA</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight">
              {personalizacao?.auditorias5sTitulo || 'Programa 5S Corporativo'}
            </h1>
            <p className="text-xs text-slate-200">
              {personalizacao?.auditorias5sSubtitulo || 'Sistema de auditoria contínua dos sensos de Utilização, Organização, Limpeza, Padronização e Autodisciplina.'}
            </p>
          </div>
        </div>
      </div>

      {/* DUAL COLUMN SIDEBAR GRID */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        
        {/* Navigation Sidebar */}
        <div className="col-span-12 md:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
          <span className="text-[9px] uppercase font-bold text-slate-400 px-3 tracking-wider block mb-1">Menu do Módulo</span>
          
          {[
            { id: 'indicadores', label: 'Indicadores & Painel', icon: BarChart3 },
            { id: 'auditorias', label: 'Auditorias', icon: ClipboardCheck },
            { id: 'planos', label: 'Planos de Ação', icon: Target },
            ...(canViewConfigTab ? [{ id: 'configuracao', label: 'Cadastro & Parâmetros', icon: Settings }] : []),
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = menu === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setMenu(tab.id as any)}
                className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-bold transition-all text-left ${
                  isActive 
                    ? 'bg-[#0B3A63] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-850 hover:text-slate-800'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Dynamic Right Column Content */}
        <div className="col-span-12 md:col-span-9">
          {menu === 'indicadores' && (
            <FiveSDashboard
              auditorias={auditorias}
              setores={mergedSetores}
              sensos={sensos}
              requisitos={requisitos}
              classificacoes={classificacoes}
              config={config}
              ciclos={ciclos}
              itens={itens}
              planos={planos5S}
              personalizacao={personalizacao}
              onNavigateToPlanos={() => setMenu('planos')}
            />
          )}

          {menu === 'auditorias' && (
            <FiveSAudits
              auditorias={auditorias}
              setores={mergedSetores}
              sensos={sensos}
              requisitos={requisitos}
              classificacoes={classificacoes}
              config={config}
              ciclos={ciclos}
              itens={itens}
              fotos={fotos}
              planos={planos5S}
              onUpdateAudits={handleUpdateAuditsParent}
              onUpdateItens={handleUpdateItens}
              onUpdateFotos={handleUpdateFotos}
              onUpdatePlanos={handleUpdatePlanos}
              onAddLog={onAddLog}
              canModify={canEditAudit}
              canCreateAudit={canCreateAudit}
              canEditAudit={canEditAudit}
              canDeleteAudit={canDeleteAudit}
              currentUserEmail={user?.email}
              currentUserName={user?.name}
            />
          )}

          {menu === 'planos' && (
            <FiveSActionPlans
              planos={planos5S}
              itens={itens}
              auditorias={auditorias}
              setores={mergedSetores}
              requisitos={requisitos}
              ciclos={ciclos}
              fotos={fotos}
              onUpdatePlanos={handleUpdatePlanos}
              onAddLog={onAddLog}
              canModify={true}
              currentUserName={user?.name}
            />
          )}

          {menu === 'configuracao' && canViewConfigTab && (
            <FiveSConfig
              setores={mergedSetores}
              sensos={sensos}
              requisitos={requisitos}
              classificacoes={classificacoes}
              config={config}
              ciclos={ciclos}
              systemSectors={systemSectors}
              onUpdateSetores={handleUpdateSetores}
              onUpdateRequisitos={handleUpdateRequisitos}
              onUpdateClassificacoes={handleUpdateClassificacoes}
              onUpdateConfig={handleUpdateConfig}
              onUpdateCiclos={handleUpdateCiclos}
              canModify={canViewConfigTab}
            />
          )}
        </div>
      </div>
    </div>
  );
};
