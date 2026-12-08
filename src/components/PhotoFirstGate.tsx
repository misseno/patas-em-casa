import React, { useRef, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, ImagePlus, X, Loader2, Sparkles, CheckCircle2, ArrowRight, Zap } from 'lucide-react';
import type { AiPrefill } from '../lib/petAiPrefill';

export type PhotoGateFlow = 'found' | 'lost';

export interface PhotoGateResult {
  photos: File[];
  ai?: AiPrefill;
}

interface PhotoFirstGateProps {
  isOpen: boolean;
  flow: PhotoGateFlow;
  isAnalyzing: boolean;
  result?: PhotoGateResult | null;
  isPublishing?: boolean;
  publishError?: string | null;
  onClose: () => void;
  onFiles: (files: File[]) => void;
  onCompleteDetails?: () => void;
  onQuickPublish?: () => void;
}

const TITLES: Record<PhotoGateFlow, { title: string; sub: string; accent: string }> = {
  found: { title: 'Encontrei um Pet', sub: 'Tire uma foto rápida — a IA identifica e já busca o tutor.', accent: '#CC5833' },
  lost: { title: 'Perdi meu Pet', sub: 'Escolha fotos da galeria — cruzamos com pets avistados na região.', accent: '#2E4036' },
};

export const PhotoFirstGate: React.FC<PhotoFirstGateProps> = ({
  isOpen, flow, isAnalyzing, result, isPublishing, publishError, onClose, onFiles, onCompleteDetails, onQuickPublish,
}) => {
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const cfg = TITLES[flow];

  // Checklist animado da análise (mockup): avança por tempo até a IA real concluir.
  const [stage, setStage] = useState(0);
  useEffect(() => {
    if (!isOpen || !isAnalyzing) {
      setStage(0);
      return;
    }
    setStage(0);
    const timers = [800, 1800, 3000].map((t, i) => setTimeout(() => setStage(i + 1), t));
    return () => timers.forEach(clearTimeout);
  }, [isOpen, isAnalyzing, flow]);

  if (!isOpen) return null;

  const handle = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) onFiles(files.slice(0, 6));
    e.target.value = '';
  };

  const ai = result?.ai;
  const preview = result?.photos?.[0] ? URL.createObjectURL(result.photos[0]) : null;

  return (
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center px-4 pb-6 sm:pb-0">
      <div className="absolute inset-0 bg-[#2E4036]/60 backdrop-blur-sm" onClick={() => !isAnalyzing && !isPublishing && onClose()} />
      <motion.div
        initial={{ y: '40%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '40%', opacity: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-md bg-white rounded-t-[2.5rem] sm:rounded-[2.5rem] p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        {isAnalyzing ? (
          <div className="flex flex-col items-center py-4 text-center">
            <div className="w-16 h-16 rounded-full flex items-center justify-center mb-4 animate-pulse" style={{ backgroundColor: `${cfg.accent}20` }}>
              <Loader2 size={28} className="animate-spin" style={{ color: cfg.accent }} />
            </div>
            <p className="text-lg font-black flex items-center gap-2 mb-5">
              <Sparkles size={18} style={{ color: cfg.accent }} /> Analisando a foto do pet...
            </p>
            <div className="w-full space-y-2.5 text-left">
              {['Foto recebida', 'Identificando espécie e raça', 'Analisando pelagem e cores', 'Procurando correspondências...'].map((label, i) => {
                const done = stage > i;
                const active = stage === i;
                return (
                  <div key={label} className={`flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-bold transition-all ${done ? 'bg-green-50 text-green-700' : active ? 'bg-[#F2F0E9] text-[#2E4036]' : 'opacity-30'}`}>
                    {done ? <CheckCircle2 size={18} className="text-green-600 shrink-0" /> : active ? <Loader2 size={18} className="animate-spin shrink-0" style={{ color: cfg.accent }} /> : <div className="w-[18px] h-[18px] rounded-full border-2 border-current shrink-0" />}
                    {label}
                  </div>
                );
              })}
            </div>
          </div>
        ) : result && preview ? (
          <div>
            {!isPublishing && (
              <button onClick={onClose} aria-label="Fechar" className="absolute top-5 right-5 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors">
                <X size={16} />
              </button>
            )}
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest mb-3 bg-green-100 text-green-700">
              <CheckCircle2 size={12} /> Foto analisada
            </span>
            {publishError && (
              <div className="mb-3 px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
                {publishError}
              </div>
            )}
            <div className="flex gap-4 items-center mb-4">
              <img src={preview} alt="Pet" className="w-20 h-20 rounded-2xl object-cover border-2" style={{ borderColor: cfg.accent }} />
              <div className="flex-1">
                {ai?.especie && <p className="text-sm font-black capitalize">{ai.especie === 'cao' ? 'Cão' : ai.especie === 'gato' ? 'Gato' : 'Outro'} {ai.raca ? `• ${ai.raca}` : (ai.especie === 'cao' || ai.especie === 'gato') ? '• Raça não identificada' : ''}</p>}
                {!ai?.especie && !ai?.raca && <p className="text-sm font-bold opacity-60">Não identifiquei com certeza — você completa em 10s.</p>}
                {ai && ai.cores?.length > 0 && <p className="text-xs opacity-60 mt-1">Cores: {ai.cores.join(', ')}</p>}
                {ai?.source === 'fallback' && <p className="text-[10px] opacity-50 mt-1">Sugestão inicial — confirme no próximo passo.</p>}
              </div>
            </div>
            {flow === 'found' ? (
              <>
                <button
                  onClick={onQuickPublish}
                  disabled={isPublishing}
                  className="w-full py-4 rounded-full text-white font-black text-sm shadow-lg flex items-center justify-center gap-2 disabled:opacity-60 mb-3"
                  style={{ backgroundColor: cfg.accent }}
                >
                  {isPublishing ? <Loader2 size={18} className="animate-spin" /> : <Zap size={18} />}
                  {isPublishing ? 'Publicando...' : 'Publicar agora (1 toque)'}
                </button>
                <button
                  onClick={onCompleteDetails}
                  disabled={isPublishing}
                  className="w-full py-4 rounded-full font-black text-sm bg-[#F2F0E9] flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  Adicionar detalhes (coleira, local) <ArrowRight size={16} />
                </button>
                <p className="text-[11px] opacity-50 text-center mt-3">Publicar agora já envia foto + GPS e verifica se alguém está procurando.</p>
              </>
            ) : (
              <>
                <button
                  onClick={onCompleteDetails}
                  disabled={isPublishing}
                  className="w-full py-4 rounded-full text-white font-black text-sm shadow-lg flex items-center justify-center gap-2 disabled:opacity-60 mb-3"
                  style={{ backgroundColor: cfg.accent }}
                >
                  Informar nome e detalhes <ArrowRight size={16} />
                </button>
                <button
                  onClick={onQuickPublish}
                  disabled={isPublishing}
                  className="w-full py-4 rounded-full font-black text-sm bg-[#F2F0E9] flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {isPublishing ? <Loader2 size={18} className="animate-spin" /> : <Zap size={18} />}
                  {isPublishing ? 'Publicando...' : 'Publicar só com a foto'}
                </button>
                <p className="text-[11px] opacity-50 text-center mt-3">Ao publicar, já cruzamos com pets avistados ou resgatados na sua região.</p>
              </>
            )}
          </div>
        ) : (
          <>
            <button onClick={onClose} className="absolute top-5 right-5 w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center">
              <X size={16} />
            </button>
            <span className="inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest mb-3" style={{ backgroundColor: `${cfg.accent}15`, color: cfg.accent }}>
              {flow === 'found' ? 'Visão do Herói — Foto Rápida' : 'Visão do Tutor — Galeria'}
            </span>
            <h3 className="text-2xl font-black tracking-tight mb-1">{cfg.title}</h3>
            <p className="text-sm opacity-60 mb-6">{cfg.sub}</p>
            <div className="grid grid-cols-2 gap-4">
              {flow === 'found' ? (
                <>
                  <button onClick={() => cameraRef.current?.click()} className="flex flex-col items-center gap-3 p-6 rounded-3xl bg-[#F2F0E9] border-2 border-[#CC5833]/30 active:scale-95 transition-all">
                    <div className="w-12 h-12 rounded-full text-white flex items-center justify-center" style={{ backgroundColor: cfg.accent }}>
                      <Camera size={24} />
                    </div>
                    <span className="text-sm font-black">Tirar Foto</span>
                  </button>
                  <button onClick={() => galleryRef.current?.click()} className="flex flex-col items-center gap-3 p-6 rounded-3xl bg-[#F2F0E9] active:scale-95 transition-all">
                    <div className="w-12 h-12 rounded-full bg-[#2E4036] text-white flex items-center justify-center">
                      <ImagePlus size={24} />
                    </div>
                    <span className="text-sm font-bold">Galeria</span>
                  </button>
                </>
              ) : (
                <>
                  <button onClick={() => galleryRef.current?.click()} className="flex flex-col items-center gap-3 p-6 rounded-3xl bg-[#F2F0E9] border-2 border-[#2E4036]/30 active:scale-95 transition-all">
                    <div className="w-12 h-12 rounded-full bg-[#2E4036] text-white flex items-center justify-center">
                      <ImagePlus size={24} />
                    </div>
                    <span className="text-sm font-black">Da Galeria</span>
                  </button>
                  <button onClick={() => cameraRef.current?.click()} className="flex flex-col items-center gap-3 p-6 rounded-3xl bg-[#F2F0E9] active:scale-95 transition-all">
                    <div className="w-12 h-12 rounded-full bg-[#CC5833] text-white flex items-center justify-center">
                      <Camera size={24} />
                    </div>
                    <span className="text-sm font-bold">Tirar Foto</span>
                  </button>
                </>
              )}
            </div>
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={handle} className="hidden" />
            <input ref={galleryRef} type="file" accept="image/*" multiple onChange={handle} className="hidden" />
          </>
        )}
        <AnimatePresence />
      </motion.div>
    </div>
  );
};
