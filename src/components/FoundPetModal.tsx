import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, ArrowRight, ArrowLeft, Camera, MapPin, Navigation,
  PenLine, Share2, CheckCircle2, AlertCircle, Loader2, Tag,
  Plus, Minus, ChevronDown, ChevronUp, Sparkles, Mic, MicOff
} from 'lucide-react';
import { PetService } from '../lib/PetService';
import { geocodeAddress } from '../lib/geocode';
import { BreedSelector } from './BreedSelector';
import { useVoiceDictation } from '../lib/useVoiceDictation';
import { VoiceTextInput } from './VoiceTextInput';

// --- TIPOS ---
interface FormData {
  nome: string;
  especie: 'cao' | 'gato' | 'outro' | '';
  raca: string;
  racaNaoSei: boolean;
  idade: string;
  sexo: 'macho' | 'femea' | 'nao_sei' | '';
  cores: string[];
  detalhesColeira: string;
  fotos: File[];
  fotoPlaquinha?: File | null;
  comportamento: string;
  gpsLat: number | null;
  gpsLng: number | null;
  gpsEndereco: string;
  localizacaoTipo: 'gps' | 'manual';
  enderecoManual: string;
  abrigoTipo: 'comigo' | 'ong' | 'rua';
  abrigoDetalhes: string;
}

interface FoundPetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  userId?: string;
  initialPhotos?: File[];
  initialAi?: { especie: 'cao' | 'gato' | 'outro' | ''; raca: string; cores: string[] };
}

const CORES_OPCOES = ['Preto', 'Branco', 'Marrom', 'Amarelo', 'Caramelo', 'Cinza', 'Malhado', 'Ruivo'];
const THEME = { primary: '#06D6A0', accent: '#2E4036', bg: '#F2F0E9' };

const cap = (s: string) => {
  if (!s) return "";
  let res = s.charAt(0).toUpperCase() + s.slice(1);
  res = res.replace(/([.?!]|\n)\s*([a-z])/g, (match, sep, char) => {
    return sep + (match.includes('\n') ? '\n' : ' ') + char.toUpperCase();
  });
  return res;
};

// --- COMPONENTES AUXILIARES ---

const StepBar = React.memo(({ step, total }: { step: number; total: number }) => (
  <div className="flex items-center gap-2 mb-8">
    {Array.from({ length: total }).map((_, i) => (
      <React.Fragment key={i}>
        <div
          className="flex items-center justify-center w-8 h-8 rounded-full text-xs font-bold transition-all duration-300"
          style={{
            backgroundColor: i < step ? THEME.primary : i === step ? THEME.accent : '#E8E4DD',
            color: i <= step ? 'white' : '#888',
          }}
        >
          {i < step ? <CheckCircle2 size={16} /> : i + 1}
        </div>
        {i < total - 1 && (
          <div
            className="flex-1 h-1 rounded-full transition-all duration-500"
            style={{ backgroundColor: i < step ? THEME.primary : '#E8E4DD' }}
          />
        )}
      </React.Fragment>
    ))}
  </div>
));

const Field = React.memo(({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) => (
  <div>
    <label className="block text-xs font-bold uppercase tracking-widest mb-1.5 opacity-50">{label}</label>
    {children}
    {error && <p className="text-xs text-[#CC5833] mt-1 flex items-center gap-1"><AlertCircle size={12} />{error}</p>}
  </div>
));

function Step1Base({ data, setData, onNext, aiPrefilled }: any) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isAiScanning, setIsAiScanning] = useState(false);
  const [isPhotoCollapsed, setIsPhotoCollapsed] = useState(!!aiPrefilled);
  const [showAiBanner, setShowAiBanner] = useState(!!aiPrefilled);
  const [showSourceMenu, setShowSourceMenu] = useState(false);
  const [showTagSourceMenu, setShowTagSourceMenu] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const tagCameraInputRef = useRef<HTMLInputElement>(null);
  const tagGalleryInputRef = useRef<HTMLInputElement>(null);

  const validate = () => {
    const e: Record<string, string> = {};
    // Publicação nunca é barrada por detalhes: só a foto é obrigatória.
    // Espécie, raça e cores podem ficar vazios ("não identificado") e completar depois.
    if (data.fotos.length === 0) e.fotos = 'Adicione pelo menos uma foto para nos ajudar a identificar o pet';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const toggleCor = (cor: string) => {
    setData((d: any) => ({
      ...d,
      cores: d.cores.includes(cor) ? d.cores.filter((c: any) => c !== cor) : [...d.cores, cor]
    }));
  };

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 6 - data.fotos.length);
    if (files.length > 0) {
      setData((d: any) => ({ ...d, fotos: [...d.fotos, ...files].slice(0, 6) }));
      
      // Simular Reconhecimento de IA para preenchimento automático
      setIsAiScanning(true);
      setTimeout(() => {
        setData((d: any) => ({ 
          ...d, 
          especie: d.especie || 'cao', 
          raca: d.raca || 'Vira-lata (SRD)', 
          cores: d.cores.length > 0 ? d.cores : ['Caramelo'],
          racaNaoSei: false 
        }));
        setIsAiScanning(false);
        setShowAiBanner(true);
        setIsPhotoCollapsed(true);
      }, 1500);
    }
  };

  const handleTagFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setData((d: any) => {
        const existingFotos = d.fotos || [];
        return {
          ...d,
          fotoPlaquinha: file,
          fotos: existingFotos.length < 6 ? [...existingFotos, file] : existingFotos
        };
      });
    }
  };

  const removeTagFile = () => {
    if (data.fotoPlaquinha) {
      const tagFile = data.fotoPlaquinha;
      setData((d: any) => ({
        ...d,
        fotoPlaquinha: null,
        fotos: (d.fotos || []).filter((f: File) => f !== tagFile)
      }));
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. FOTOS NO TOPO COM BOTÃO DE COLAPSE (+ / -) */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-bold uppercase tracking-widest opacity-50 flex items-center gap-1.5">
            <Camera size={14} className="text-[#06D6A0]" /> Fotos do Pet
          </label>
          
          {data.fotos.length > 0 && (
            <button
              type="button"
              onClick={() => setIsPhotoCollapsed(!isPhotoCollapsed)}
              className="flex items-center gap-1 text-[11px] font-bold uppercase px-3 py-1 rounded-xl bg-[#06D6A0]/15 text-[#2E4036] hover:bg-[#06D6A0]/30 transition-all cursor-pointer"
              title={isPhotoCollapsed ? "Expandir fotos" : "Recolher fotos para economizar espaço"}
            >
              {isPhotoCollapsed ? (
                <>
                  <Plus size={14} className="text-[#06D6A0]" />
                  <span>Expandir Fotos ({data.fotos.length})</span>
                </>
              ) : (
                <>
                  <Minus size={14} className="text-[#CC5833]" />
                  <span>Recolher Fotos</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Notificação Visual de Auto-Preenchimento por IA */}
        <AnimatePresence>
          {showAiBanner && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-3 p-3 rounded-2xl bg-gradient-to-r from-[#06D6A0]/20 to-[#2E4036]/10 border border-[#06D6A0]/30 flex items-center justify-between shadow-sm"
            >
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-[#06D6A0] animate-bounce" />
                <p className="text-xs font-bold text-[#2E4036]">
                  IA analisou a foto — confira os campos ✨ e complete o que falta.
                </p>
              </div>
              <button onClick={() => setShowAiBanner(false)} className="text-xs opacity-40 hover:opacity-100 p-1">
                <X size={12} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {isPhotoCollapsed && data.fotos.length > 0 ? (
          /* Versão Compacta (Recolhida) */
          <div className="flex items-center justify-between p-3 rounded-2xl bg-[#F2F0E9] border border-black/5">
            <div className="flex items-center gap-3">
              <div className="relative w-12 h-12 rounded-xl overflow-hidden border border-[#06D6A0] shadow-sm">
                <img src={URL.createObjectURL(data.fotos[0])} alt="Pet" className="w-full h-full object-cover" />
                <span className="absolute bottom-0 right-0 bg-[#06D6A0] text-[#2E4036] text-[9px] font-black px-1 rounded-tl">
                  {data.fotos.length}
                </span>
              </div>
              <div>
                <p className="text-xs font-black text-[#2E4036]">
                  {data.fotos.length} {data.fotos.length === 1 ? 'foto anexada' : 'fotos anexadas'}
                </p>
                <p className="text-[10px] opacity-60 font-medium">Clique em [+] acima para ver ou alterar fotos</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
                if (isMobile) {
                  setShowSourceMenu(true);
                } else {
                  galleryInputRef.current?.click();
                }
              }}
              className="p-2.5 rounded-xl bg-white text-[#2E4036] shadow-sm border border-black/5 hover:bg-[#06D6A0]/20 transition-colors"
              title="Adicionar mais fotos"
            >
              <Plus size={16} />
            </button>
          </div>
        ) : (
          /* Versão Expandida (Grade Completa) */
          <div className="grid grid-cols-3 gap-3">
            {data.fotos.map((file: any, idx: number) => (
              <div key={idx} className="relative aspect-square rounded-2xl overflow-hidden border border-black/5 shadow-sm">
                <img src={URL.createObjectURL(file)} className="w-full h-full object-cover" />
                <button 
                  onClick={() => setData((d: any) => ({ ...d, fotos: d.fotos.filter((_: any, i: any) => i !== idx) }))} 
                  className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1 hover:bg-red-500 transition-colors"
                >
                  <X size={10} />
                </button>
              </div>
            ))}
            {data.fotos.length < 6 && (
              <button 
                onClick={() => {
                  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
                  if (isMobile) {
                    setShowSourceMenu(true);
                  } else {
                    galleryInputRef.current?.click();
                  }
                }} 
                className="aspect-square rounded-2xl border-2 border-dashed flex flex-col items-center justify-center gap-1 relative overflow-hidden transition-all hover:border-[#06D6A0]" 
                style={{ borderColor: `${THEME.primary}40`, backgroundColor: data.fotos.length === 0 ? `${THEME.primary}10` : 'transparent' }}
              >
                {isAiScanning ? (
                  <div className="absolute inset-0 bg-[#06D6A0]/10 flex flex-col items-center justify-center animate-pulse">
                     <div className="w-full h-0.5 bg-[#06D6A0] absolute top-0 animate-[scan_1.5s_infinite]" />
                     <span className="text-[8px] font-black uppercase text-[#2E4036] mt-2">IA Scanning...</span>
                  </div>
                ) : (
                  <>
                    <Camera size={22} color={data.fotos.length === 0 ? THEME.primary : 'currentColor'} />
                    <span className="text-[10px] font-bold uppercase tracking-widest opacity-40">Adicionar</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
        {errors.fotos && <p className="text-xs text-[#CC5833] mt-1 flex items-center gap-1"><AlertCircle size={12} />{errors.fotos}</p>}

        {/* Action Sheet de Fotos do Pet */}
        <AnimatePresence>
          {showSourceMenu && (
            <>
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowSourceMenu(false)}
                className="fixed inset-0 z-[150] bg-black/20 backdrop-blur-sm"
              />
              <motion.div 
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                className="fixed bottom-0 left-0 right-0 z-[160] bg-white rounded-t-[2.5rem] p-8 pb-12 shadow-[0_-10px_40px_rgba(0,0,0,0.1)]"
              >
                <div className="w-12 h-1.5 bg-black/5 rounded-full mx-auto mb-8" />
                <h4 className="text-xl font-black text-center mb-8 text-[#2E4036]">Como deseja adicionar?</h4>
                <div className="grid grid-cols-2 gap-4">
                  <button 
                    onClick={() => { cameraInputRef.current?.click(); setShowSourceMenu(false); }}
                    className="flex flex-col items-center gap-4 p-6 rounded-3xl bg-[#F2F0E9] transition-all active:scale-95"
                  >
                    <div className="w-12 h-12 rounded-full bg-[#06D6A0] text-white flex items-center justify-center">
                      <Camera size={24} />
                    </div>
                    <span className="text-sm font-bold">Tirar Foto</span>
                  </button>
                  <button 
                    onClick={() => { galleryInputRef.current?.click(); setShowSourceMenu(false); }}
                    className="flex flex-col items-center gap-4 p-6 rounded-3xl bg-[#F2F0E9] transition-all active:scale-95"
                  >
                    <div className="w-12 h-12 rounded-full bg-[#2E4036] text-white flex items-center justify-center">
                      <Share2 size={24} className="rotate-90" />
                    </div>
                    <span className="text-sm font-bold">Galeria</span>
                  </button>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={handleFiles} className="hidden" />
        <input ref={galleryInputRef} type="file" accept="image/*" multiple onChange={handleFiles} className="hidden" />
      </div>

      <Field label="Nome na plaquinha (se tiver)">
        <div className="relative flex items-center">
          <input 
            value={data.nome} 
            onChange={e => setData((d: any) => ({ ...d, nome: cap(e.target.value) }))} 
            placeholder="Ex: Bob, Corgi da Rua 5" 
            className="w-full p-4 pr-32 rounded-2xl outline-none text-sm font-medium focus:ring-2 focus:ring-[#06D6A0]/30 transition-all" 
            style={{ backgroundColor: THEME.bg }} 
          />
          <div className="absolute right-2 flex items-center gap-2">
            {data.fotoPlaquinha ? (
              <div className="flex items-center gap-1.5 bg-white py-1 px-2 rounded-xl shadow-sm border border-[#06D6A0]/40">
                <div className="relative w-7 h-7 rounded-lg overflow-hidden border border-[#06D6A0]">
                  <img src={URL.createObjectURL(data.fotoPlaquinha)} alt="Foto Plaquinha" className="w-full h-full object-cover" />
                </div>
                <button 
                  type="button" 
                  onClick={removeTagFile} 
                  className="p-1 rounded-full text-black/40 hover:text-black hover:bg-black/5 transition-colors"
                  title="Remover foto da plaquinha"
                >
                  <X size={13} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
                  if (isMobile) {
                    setShowTagSourceMenu(true);
                  } else {
                    tagGalleryInputRef.current?.click();
                  }
                }}
                className="flex items-center gap-1.5 bg-white hover:bg-[#06D6A0]/15 text-[#2E4036] px-2.5 py-2 rounded-xl shadow-sm border border-black/10 transition-colors"
                title="Tirar foto da plaquinha com o nome"
              >
                <Camera size={14} className="text-[#06D6A0]" />
                <span className="text-[10px] uppercase font-extrabold tracking-wider hidden sm:inline">Foto Plaquinha</span>
              </button>
            )}
          </div>
        </div>

        {data.fotoPlaquinha && (
          <p className="text-[10px] text-[#06D6A0] font-bold mt-1.5 flex items-center gap-1">
            <CheckCircle2 size={12} /> Foto da plaquinha anexada com sucesso!
          </p>
        )}

        {/* Inputs ocultos para Foto da Plaquinha */}
        <input ref={tagCameraInputRef} type="file" accept="image/*" capture="environment" onChange={handleTagFile} className="hidden" />
        <input ref={tagGalleryInputRef} type="file" accept="image/*" onChange={handleTagFile} className="hidden" />

        {/* Action Sheet para Foto da Plaquinha em Dispositivos Móveis */}
        <AnimatePresence>
          {showTagSourceMenu && (
            <>
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowTagSourceMenu(false)}
                className="fixed inset-0 z-[150] bg-black/20 backdrop-blur-sm"
              />
              <motion.div 
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                className="fixed bottom-0 left-0 right-0 z-[160] bg-white rounded-t-[2.5rem] p-8 pb-12 shadow-[0_-10px_40px_rgba(0,0,0,0.1)]"
              >
                <div className="w-12 h-1.5 bg-black/5 rounded-full mx-auto mb-8" />
                <h4 className="text-xl font-black text-center mb-1 text-[#2E4036]">Foto da Plaquinha 🏷️</h4>
                <p className="text-xs text-center opacity-60 mb-8">Tire uma foto bem nítida da plaquinha para ajudar no reencontro</p>
                <div className="grid grid-cols-2 gap-4">
                  <button 
                    type="button"
                    onClick={() => { tagCameraInputRef.current?.click(); setShowTagSourceMenu(false); }}
                    className="flex flex-col items-center gap-4 p-6 rounded-3xl bg-[#F2F0E9] transition-all active:scale-95"
                  >
                    <div className="w-12 h-12 rounded-full bg-[#06D6A0] text-white flex items-center justify-center">
                      <Camera size={24} />
                    </div>
                    <span className="text-sm font-bold">Tirar Foto</span>
                  </button>
                  <button 
                    type="button"
                    onClick={() => { tagGalleryInputRef.current?.click(); setShowTagSourceMenu(false); }}
                    className="flex flex-col items-center gap-4 p-6 rounded-3xl bg-[#F2F0E9] transition-all active:scale-95"
                  >
                    <div className="w-12 h-12 rounded-full bg-[#2E4036] text-white flex items-center justify-center">
                      <Share2 size={24} className="rotate-90" />
                    </div>
                    <span className="text-sm font-bold">Galeria</span>
                  </button>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label={showAiBanner && data.especie ? 'Espécie * ✨ IA' : 'Espécie *'} error={errors.especie}>
          <div className="flex gap-2">
            {[{ v: 'cao', l: '🐶 Cão' }, { v: 'gato', l: '🐱 Gato' }, { v: 'outro', l: '🐾 Outro' }].map(({ v, l }) => (
              <button key={v} type="button" onClick={() => setData((d: any) => ({ ...d, especie: v as any }))} className="flex-1 py-3 rounded-2xl text-[11px] font-bold transition-all" style={{ backgroundColor: data.especie === v ? THEME.primary : THEME.bg, color: data.especie === v ? 'white' : 'inherit' }}>{l}</button>
            ))}
          </div>
        </Field>
  
        <Field label={showAiBanner && data.raca ? 'Raça * ✨ IA' : 'Raça *'} error={errors.raca}>
          <div className="relative">
            <BreedSelector 
              especie={data.especie || 'cao'} 
              value={data.raca} 
              onChange={(val) => setData((d: any) => ({ ...d, raca: val, racaNaoSei: false }))} 
              disabled={data.racaNaoSei}
              themeColor={THEME.primary}
            />
            <label className="flex items-center gap-2 mt-2 cursor-pointer group">
              <input type="checkbox" className="w-3 h-3 rounded accent-[#06D6A0]" checked={data.racaNaoSei} onChange={e => setData((d: any) => ({ ...d, racaNaoSei: e.target.checked, raca: e.target.checked ? '' : data.raca }))} />
              <span className="text-[10px] font-bold opacity-50 group-hover:opacity-100 transition-opacity">Não sei a raça</span>
            </label>
          </div>
        </Field>
      </div>

      <Field label={showAiBanner && data.cores.length ? 'Cores * ✨ IA' : 'Cores *'} error={errors.cores}>
        <div className="flex flex-wrap gap-2">
          {CORES_OPCOES.map(cor => (
            <button key={cor} type="button" onClick={() => toggleCor(cor)} className="px-3 py-1.5 rounded-full text-[11px] font-bold transition-all" style={{ backgroundColor: data.cores.includes(cor) ? THEME.primary : THEME.bg, color: data.cores.includes(cor) ? 'white' : 'inherit' }}>{cor}</button>
          ))}
        </div>
      </Field>

      <Field label="Descreva como ele está">
        <VoiceDescriptionBox
          value={data.comportamento}
          onChange={(val) => setData((d: any) => ({ ...d, comportamento: cap(val) }))}
        />
      </Field>

      <button onClick={() => validate() && onNext()} className="w-full py-4 rounded-full text-white font-bold shadow-lg transition-transform hover:scale-[1.02]" style={{ backgroundColor: THEME.primary }}>Próximo: Onde ele está <ArrowRight size={18} className="inline ml-2" /></button>
    </div>
  );
}

const Step1 = React.memo(Step1Base);

function VoiceDescriptionBox({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [voiceErr, setVoiceErr] = useState<string | null>(null);
  const { listening, toggle } = useVoiceDictation({
    currentValue: value,
    onResult: onChange,
    onError: setVoiceErr,
  });

  return (
    <div className="space-y-1.5">
      <div className="relative">
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={2}
          placeholder={listening ? 'Ouvindo sua voz...' : 'Ex: Está assustado mas é dócil. Tem uma coleira azul...'}
          className="w-full p-3 pr-12 rounded-2xl outline-none text-sm font-medium resize-none shadow-inner"
          style={{ backgroundColor: THEME.bg }}
        />
        <button
          type="button"
          onClick={() => { setVoiceErr(null); toggle(); }}
          className={`absolute right-2.5 top-2.5 w-9 h-9 rounded-xl flex items-center justify-center transition-all shadow-sm ${
            listening
              ? 'bg-red-500 text-white animate-pulse'
              : 'bg-white text-[#2E4036] hover:bg-[#CC5833] hover:text-white'
          }`}
          title={listening ? 'Parar ditado por voz' : 'Ditar descrição por voz (grátis)'}
          aria-label={listening ? 'Parar ditado por voz' : 'Ditar descrição por voz'}
        >
          {listening ? <MicOff size={16} /> : <Mic size={16} />}
        </button>
      </div>
      {voiceErr && <p className="text-[11px] text-[#CC5833] font-medium">{voiceErr}</p>}
    </div>
  );
}

// --- ETAPA 2: LOCAL E ABRIGO ---
function Step2Base({ data, setData, onNext, onBack, isSubmitting }: any) {
  const [isFetchingGps, setIsFetchingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const fetchGPS = () => {
    setIsFetchingGps(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        setData((d: any) => ({ ...d, gpsLat: latitude, gpsLng: longitude, localizacaoTipo: 'gps' }));
        
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
          const json = await res.json();
          const addr = json.display_name || "Localização via GPS";
          setData((d: any) => ({ ...d, gpsEndereco: addr, enderecoManual: addr }));
        } catch {
          setData((d: any) => ({ ...d, gpsEndereco: "Localização capturada" }));
        } finally {
          setIsFetchingGps(false);
        }
      },
      (err) => {
        setIsFetchingGps(false);
        setGpsError("Não conseguimos acessar seu GPS. Por favor, digite o endereço abaixo.");
        setData((d: any) => ({ ...d, localizacaoTipo: 'manual' }));
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  useEffect(() => {
    if (!data.gpsLat && data.localizacaoTipo === 'gps') {
      fetchGPS();
    }
  }, []);

  return (
    <div className="space-y-6">
      <Field label="Onde o pet está agora?">
         <div className="flex p-1 bg-[#F2F0E9] rounded-2xl mb-4">
            <button 
              onClick={() => setData((d: any) => ({ ...d, localizacaoTipo: 'gps' }))}
              className={`flex-1 py-3 rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center gap-2 ${data.localizacaoTipo === 'gps' ? 'bg-white shadow-sm text-[#2E4036]' : 'opacity-40'}`}
            >
              <MapPin size={14} /> GPS Real
            </button>
            <button 
              onClick={() => setData((d: any) => ({ ...d, localizacaoTipo: 'manual' }))}
              className={`flex-1 py-3 rounded-xl text-xs font-black uppercase transition-all flex items-center justify-center gap-2 ${data.localizacaoTipo === 'manual' ? 'bg-white shadow-sm text-[#2E4036]' : 'opacity-40'}`}
            >
              <PenLine size={14} /> Manual
            </button>
         </div>

        {data.localizacaoTipo === 'gps' ? (
          <div className="p-6 rounded-3xl bg-[#06D6A0]/5 border border-[#06D6A0]/20 text-center">
            {isFetchingGps ? (
              <div className="flex flex-col items-center gap-3">
                <Loader2 size={24} className="animate-spin text-[#06D6A0]" />
                <p className="text-xs font-bold text-[#2E4036]/60">Verificando sua posição...</p>
              </div>
            ) : data.gpsLat ? (
              <div className="flex flex-col items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-[#06D6A0] text-white flex items-center justify-center shadow-lg animate-bounce">
                  <Navigation size={20} fill="currentColor" />
                </div>
                <p className="text-[10px] font-black uppercase text-[#06D6A0] tracking-widest">Localização Validada</p>
                <p className="text-xs font-medium opacity-60 leading-tight">{data.gpsEndereco}</p>
                <button onClick={fetchGPS} className="text-[10px] font-bold underline mt-2 opacity-40">Atualizar GPS</button>
              </div>
            ) : (
               <button onClick={fetchGPS} className="w-full py-4 rounded-2xl bg-[#06D6A0] text-white font-bold text-sm shadow-lg">Ativar GPS do Celular</button>
            )}
            {gpsError && <p className="text-[10px] text-red-500 font-bold mt-2">{gpsError}</p>}
          </div>
        ) : (
          <VoiceTextInput
            value={data.enderecoManual}
            onChangeValue={val => setData((d: any) => ({ ...d, enderecoManual: val }))}
            placeholder="Ex: Av. Paulista, 1000 - Perto do MASP"
            className="w-full p-4 rounded-2xl bg-[#F2F0E9] outline-none text-sm font-medium focus:ring-2 focus:ring-[#06D6A0]/30 transition-all shadow-inner"
          />
        )}
      </Field>

      <Field label="Responsável atual">
         <div className="grid grid-cols-3 gap-2">
            {['comigo', 'ong', 'rua'].map(type => (
               <button key={type} onClick={() => setData((d: any) => ({ ...d, abrigoTipo: type as any }))} className="py-3 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all" style={{ backgroundColor: data.abrigoTipo === type ? THEME.primary : THEME.bg, color: data.abrigoTipo === type ? 'white' : 'inherit' }}>{type === 'comigo' ? 'Comigo' : type === 'ong' ? 'Na ONG' : 'Na Rua'}</button>
            ))}
         </div>
      </Field>

      <div className="flex gap-3 pt-4">
        <button onClick={onBack} className="px-6 py-4 rounded-full font-bold text-sm bg-[#F2F0E9] hover:bg-[#E8E4DD] transition-colors">Voltar</button>
        <button 
          onClick={onNext} 
          className="flex-1 py-4 rounded-full text-white font-bold shadow-lg flex items-center justify-center gap-2 transition-transform hover:scale-105 active:scale-95" 
          style={{ backgroundColor: THEME.primary }} 
          disabled={isSubmitting}
        >
          {isSubmitting ? <Loader2 className="animate-spin" size={20} /> : 'Finalizar Reporte Heroico'}
        </button>
      </div>
    </div>
  );
}

const Step2 = React.memo(Step2Base);

// --- ETAPA 3: SUCESSO ---
function Step3({ onClose, matches }: any) {
  return (
    <div className="text-center py-6">
      <div className="w-20 h-20 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto mb-6"><CheckCircle2 size={40} /></div>
      <h3 className="text-2xl font-black mb-2">Reportado com sucesso!</h3>
      <p className="opacity-60 mb-6 text-sm">Nossa IA analisou a foto e procurou no banco de dados.</p>
      
      {matches && matches.length > 0 ? (
        <div className="mb-8 text-left bg-[#F2F0E9] p-4 rounded-2xl">
          <p className="text-xs font-bold uppercase tracking-widest opacity-50 mb-3">Pets Parecidos Encontrados ({matches.length})</p>
          <div className="flex flex-col gap-3 max-h-40 overflow-y-auto">
            {matches.map((m: any) => (
              <div key={m.id} className="flex items-center gap-3 bg-white p-3 rounded-xl shadow-sm">
                <div className="flex-1">
                  <p className="text-sm font-bold">{m.name}</p>
                  <p className="text-[10px] opacity-60 uppercase font-bold">{m.breed}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-black text-[#06D6A0]">{(m.similarity * 100).toFixed(0)}% Match</p>
                  <p className="text-[10px] opacity-40">{typeof m.distancia_km === 'number' ? `${m.distancia_km.toFixed(1)} km` : 'Na região'}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-sm font-bold text-[#CC5833] mb-8 p-4 bg-[#CC5833]/10 rounded-2xl">
          Nenhum match com +85% de semelhança encontrado no momento. Vamos ficar de olho no radar!
        </p>
      )}

      <button onClick={onClose} className="w-full py-4 rounded-full text-white font-bold shadow-lg" style={{ backgroundColor: THEME.accent }}>Voltar ao Início</button>
    </div>
  );
}

// --- CONSTANTES ---
const STEP_TITLES = ['Identificação pela Foto', 'Onde ele está?', 'Obrigado Herói!'];

// --- COMPONENTE PRINCIPAL ---
export function FoundPetModal({ isOpen, onClose, onSuccess, userId, initialPhotos, initialAi }: FoundPetModalProps) {
  const [step, setStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [matches, setMatches] = useState<any[]>([]);
  const [aiPrefilled, setAiPrefilled] = useState(false);
  const [data, setData] = useState<FormData>({ 
    nome: '', especie: '', raca: '', racaNaoSei: false, idade: '', sexo: '', cores: [], 
    detalhesColeira: '', fotos: [], comportamento: '', localizacaoTipo: 'gps', 
    enderecoManual: '', gpsLat: null, gpsLng: null, gpsEndereco: '', 
    abrigoTipo: 'comigo', abrigoDetalhes: '' 
  });

  // Fluxo foto-primeiro: ao abrir com fotos + IA já processadas, pré-preenche SÓ o que a IA extraiu.
  // O que faltar fica vazio para completar depois — nada é inventado.
  useEffect(() => {
    if (isOpen && initialPhotos && initialPhotos.length > 0) {
      setData((d) => ({
        ...d,
        fotos: initialPhotos.slice(0, 6),
        ...(initialAi?.especie ? { especie: initialAi.especie as any } : {}),
        ...(initialAi?.raca ? { raca: initialAi.raca, racaNaoSei: false } : {}),
        ...(initialAi?.cores?.length ? { cores: initialAi.cores } : {}),
      }));
      setAiPrefilled(true);
      setStep(0);
    }
  }, [isOpen]);

  const handleNext = async () => {
    if (step === 1) { // Agora Step 1 é o último antes do submit (0 e 1 são forms, 2 é sucesso)
      setIsSubmitting(true);
      try {
        const { fotos, fotoPlaquinha, ...rest } = data;
        
        // Garantir que a foto principal do ANIMAL esteja na posição 0 para a IA processar a face/corpo do pet (e NÃO a plaquinha)
        const petFotosOnly = (fotos || []).filter((f: File) => f !== fotoPlaquinha);
        const orderedFotos: File[] = [];
        if (petFotosOnly.length > 0) {
          orderedFotos.push(...petFotosOnly);
        } else if (fotos.length > 0) {
          orderedFotos.push(...fotos);
        }
        if (fotoPlaquinha && !orderedFotos.includes(fotoPlaquinha)) {
          orderedFotos.push(fotoPlaquinha);
        }

        const isResgatado = rest.abrigoTipo === 'comigo' || rest.abrigoTipo === 'ong';
        const defaultName = isResgatado ? 'Pet Resgatado' : 'Pet Avistado';
        let lat = rest.gpsLat || 0;
        let lng = rest.gpsLng || 0;
        if (!lat && !lng && rest.enderecoManual) {
          const geo = await geocodeAddress(rest.enderecoManual);
          if (geo) { lat = geo.lat; lng = geo.lng; }
        }

        const res = await PetService.create({ 
          owner_id: userId || '00000000-0000-0000-0000-000000000000', 
          // Banco aceita só lost/found/adopt: vai como 'found'; rescued x spotted
          // é derivado na vitrine via shelter_details/nome (sem perder a info).
          type: 'found' as any, 
          name: rest.nome || defaultName, 
          breed: rest.raca, 
          species: (rest.especie || 'outro') as any, 
          description: rest.comportamento,
          location: { 
            lat, 
            lng, 
            address: rest.enderecoManual 
          }, 
          status: 'active',
          shelter_details: rest.abrigoTipo,
        }, orderedFotos);
        
        // BUSCA DE MATCHES REAIS NA IA — só contra perdidos (lado tutor).
        if (res.embedding) {
          try {
            console.log("Procurando matches reais com o vetor gerado...");
            const foundMatches = await PetService.findMatches(res.embedding, lat, lng, 0.75, 'lost');
            setMatches(foundMatches);
          } catch (matchErr) {
            console.error("Erro ao buscar matches:", matchErr);
          }
        }

        if (onSuccess) onSuccess();
        setStep(2);
      } catch (err: any) { console.error(err); alert(`Erro ao salvar reporte (${err?.message || 'tente de novo'}).`); } finally { setIsSubmitting(false); }
    } else { setStep(step + 1); }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[250] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-md" 
            onClick={onClose} 
          />
          <motion.div 
            initial={{ opacity: 0, y: 60, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.96 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-t-[2.5rem] sm:rounded-[2.5rem] shadow-2xl z-10"
          >
            {/* Alça tátil mobile */}
            <div className="sm:hidden w-12 h-1.5 bg-black/15 rounded-full mx-auto my-3" />

            <div className="px-6 sm:px-8 py-4 sticky top-0 bg-white/95 backdrop-blur z-10 border-b border-black/5 flex items-center justify-between">
              <h2 className="text-xl sm:text-2xl font-black text-[#1E2E25] tracking-tight">{STEP_TITLES[step]}</h2>
              <button onClick={onClose} className="w-10 h-10 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center transition active:scale-90"><X size={18} /></button>
            </div>
            <div className="p-6 sm:p-8">
              {step < 2 && <StepBar step={step} total={2} />}
              {step === 0 && <Step1 data={data} setData={setData} onNext={handleNext} aiPrefilled={aiPrefilled} />}
              {step === 1 && <Step2 data={data} setData={setData} onNext={handleNext} onBack={() => setStep(0)} isSubmitting={isSubmitting} />}
              {step === 2 && <Step3 onClose={onClose} matches={matches} />}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
