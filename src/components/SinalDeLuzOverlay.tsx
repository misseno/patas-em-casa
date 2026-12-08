import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, ArrowRight, Heart, X, CheckCircle2, ShieldCheck, MapPin } from 'lucide-react';

interface SinalDeLuzOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onReject?: () => void;
  similarityPct?: number;
  petTutor: {
    name: string;
    img: string;
  };
  petEncontrado: {
    name: string;
    img: string;
    loc: string;
  };
}

export const SinalDeLuzOverlay: React.FC<SinalDeLuzOverlayProps> = ({ 
  isOpen, 
  onClose, 
  onConfirm,
  onReject,
  similarityPct,
  petTutor,
  petEncontrado 
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[300] flex items-center justify-center p-6 md:p-12 overflow-hidden"
        >
          {/* Fundo com Glassmorphism e Spotlight */}
          <div className="absolute inset-0 bg-[#F2F0E9]/90 backdrop-blur-2xl" />
          <div className="absolute inset-0 bg-radial-gradient from-white/40 via-transparent to-transparent opacity-50" />
          
          {/* Círculo de Luz Animado no Fundo */}
          <motion.div 
            animate={{ 
              scale: [1, 1.2, 1],
              opacity: [0.1, 0.2, 0.1]
            }}
            transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-[#CC5833]/10 rounded-full blur-[120px] pointer-events-none"
          />

          <motion.div
            initial={{ scale: 0.9, y: 20, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, y: 20, opacity: 0 }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="relative w-full max-w-6xl bg-white rounded-[4rem] shadow-[0_50px_100px_-20px_rgba(46,64,54,0.3)] border border-white/50 overflow-hidden flex flex-col md:flex-row"
          >
            {/* Cabeçalho Flutuante */}
            <div className="absolute top-8 left-8 right-8 z-20 flex justify-between items-center pointer-events-none">
              <div className="flex items-center gap-3 bg-white/80 backdrop-blur px-5 py-2 rounded-full border border-black/5 shadow-sm pointer-events-auto">
                <div className="w-6 h-6 rounded-full bg-[#CC5833] flex items-center justify-center text-white">
                  <Sparkles size={14} />
                </div>
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#CC5833]">Sinal de Luz</span>
              </div>
              
              <button 
                onClick={onClose}
                className="w-12 h-12 rounded-full bg-white/80 backdrop-blur flex items-center justify-center text-[#2E4036]/20 hover:text-[#2E4036] transition-colors pointer-events-auto shadow-sm"
              >
                <X size={24} />
              </button>
            </div>

            {/* Lado Esquerdo: Foto do Tutor */}
            <div className="md:w-1/2 relative p-12 md:p-20 flex flex-col items-center justify-center bg-[#F2F0E9]/30">
               <div className="mb-8 text-center">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-white bg-[#2E4036] px-4 py-1.5 rounded-full mb-3">📷 Foto do tutor</span>
                  <h3 className="text-3xl font-black text-[#2E4036] tracking-tight">{petTutor.name}</h3>
               </div>

               <div className="relative group">
                  <div className="absolute inset-0 bg-[#2E4036]/10 rounded-[3rem] -rotate-3 scale-105" />
                  <div className="w-64 h-64 md:w-80 md:h-80 rounded-[3rem] overflow-hidden border-8 border-white shadow-2xl relative z-10">
                    <img src={petTutor.img} alt="Seu Pet" className="w-full h-full object-cover" />
                  </div>
               </div>
            </div>

            {/* Divisor Central (O Match) */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 hidden md:block">
              <motion.div 
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="w-20 h-20 rounded-full bg-[#CC5833] text-white flex items-center justify-center shadow-2xl border-8 border-white"
              >
                <Heart fill="white" size={32} />
              </motion.div>
            </div>

            {/* Lado Direito: Foto do Herói */}
            <div className="md:w-1/2 relative p-12 md:p-20 flex flex-col items-center justify-center bg-white">
               <div className="mb-8 text-center">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-white bg-[#06D6A0] px-4 py-1.5 rounded-full mb-3">📷 Foto do herói</span>
                  <h3 className="text-3xl font-black text-[#2E4036] tracking-tight">Potencial Reencontro</h3>
               </div>

               <div className="relative group">
                  <div className="absolute inset-0 bg-[#CC5833]/10 rounded-[3rem] rotate-3 scale-105" />
                  <div className="w-64 h-64 md:w-80 md:h-80 rounded-[3rem] overflow-hidden border-8 border-white shadow-2xl relative z-10">
                    <img src={petEncontrado.img} alt="Pet Encontrado" className="w-full h-full object-cover" />
                  </div>
                  <div className="absolute -bottom-6 -right-6 z-20 bg-[#06D6A0] text-white px-6 py-3 rounded-2xl shadow-xl border-4 border-white flex items-center gap-2">
                     <ShieldCheck size={18} />
                     <span className="text-xs font-black uppercase tracking-tight">
                       {similarityPct ? `${similarityPct}% Match` : 'Match na Região'}
                     </span>
                  </div>
               </div>

               <div className="mt-12 flex items-center gap-3 text-[#2E4036]/50">
                  <MapPin size={16} />
                  <span className="text-xs font-bold">{petEncontrado.loc}</span>
               </div>
            </div>

            {/* Barra Inferior de Ação */}
            <div className="absolute bottom-0 left-0 w-full p-8 md:p-12 bg-gradient-to-t from-white via-white to-white/0 flex flex-col items-center gap-6">
              <div className="max-w-xl text-center">
                <h2 className="text-3xl md:text-5xl font-black text-[#2E4036] tracking-tighter leading-tight mb-4">
                  O Sinal de Luz <span className="text-[#CC5833] italic font-serif font-light">brilhou forte.</span>
                </h2>
                <p className="text-sm font-medium text-[#2E4036]/50 leading-relaxed mb-8">
                  Nossa inteligência detectou características idênticas entre o seu pet perdido e este reporte da comunidade. 
                  Deseja iniciar a rota de reencontro agora?
                </p>
              </div>

              <div className="flex flex-col md:flex-row gap-4 w-full md:w-auto items-center">
                <button 
                  onClick={onConfirm}
                  className="px-12 py-6 rounded-[2.5rem] bg-[#2E4036] text-white font-black text-lg shadow-2xl shadow-[#2E4036]/20 hover:scale-[1.03] active:scale-95 transition-all flex items-center justify-center gap-3 group"
                >
                  SIM, É O MEU PET! <ArrowRight size={20} className="group-hover:translate-x-2 transition-transform" />
                </button>
                <button
                  onClick={onReject ?? onClose}
                  className="px-8 py-4 rounded-[2.5rem] font-bold text-sm opacity-50 hover:opacity-100 transition-all"
                >
                  Não é ele
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
