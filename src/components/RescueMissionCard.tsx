import React from 'react';
import { MapPin, MessageCircle, Sparkles, Heart, Eye, ArrowRight, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';

interface RescueMissionCardProps {
  pet: {
    id: number | string;
    name: string;
    status: string;
    breed: string;
    loc: string;
    time: string;
    img: string;
    desc: string;
    especie?: string;
    porte?: string;
    location?: { lat: number; lng: number };
    tagImg?: string;
  };
  onSelect: (pet: any) => void;
  onOpenMap: (pet: any) => void;
  onSighting: (pet: any) => void;
}

export const RescueMissionCard: React.FC<RescueMissionCardProps> = ({
  pet,
  onSelect,
  onOpenMap,
  onSighting
}) => {
  const isReunited = pet.status === 'reunited';
  const isLost = pet.status === 'lost';
  const isFound = pet.status === 'spotted' || pet.status === 'found';

  // Status visual mapping
  const statusLabel = isReunited ? 'Reencontrado 🎉' :
                      isLost ? 'Pet Perdido' :
                      isFound ? 'Pet Avistado' : 'Pet Resgatado';

  const statusBg = isReunited ? 'bg-[#10B981]' :
                   isLost ? 'bg-[#EF4444]' :
                   isFound ? 'bg-[#F59E0B]' : 'bg-[#0EA5E9]';

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-[#1C2C23]/90 backdrop-blur-xl border border-white/10 hover:border-emerald-500/50 rounded-[2rem] p-5 shadow-2xl transition-all duration-300 hover:-translate-y-1 group flex flex-col justify-between"
    >
      <div className="space-y-3.5">
        {/* CABEÇALHO DO CARD */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className={`w-3 h-3 rounded-full ${statusBg} animate-pulse`} />
            <span className={`text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full text-white shadow-sm ${statusBg}`}>
              {statusLabel}
            </span>
          </div>
          <span className="text-xs font-semibold text-stone-300">
            {pet.time?.startsWith('Há') || pet.time === 'Ontem' || pet.time === 'Agora' ? pet.time : `Há ${pet.time}`}
          </span>
        </div>

        {/* FOTO PRINCIPAL */}
        <div 
          onClick={() => onSelect(pet)}
          className="relative w-full h-56 sm:h-64 rounded-2xl overflow-hidden cursor-pointer bg-black/40 group/photo"
        >
          <img 
            src={pet.img} 
            alt={pet.name}
            className="w-full h-full object-cover transition-transform duration-700 group-hover/photo:scale-105" 
          />

          {/* PLAQUINHA SE HOUVER */}
          {pet.tagImg && (
            <div className="absolute top-3 right-3 bg-white/95 text-[#2E4036] text-xs font-black px-3 py-1 rounded-full shadow-md">
              🏷️ Plaquinha
            </div>
          )}

          {/* LOCALIZAÇÃO FLUTUANTE */}
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-sm text-white">
            <span className="bg-black/75 backdrop-blur-md px-3.5 py-1.5 rounded-xl font-bold flex items-center gap-1.5 truncate max-w-[70%]">
              <MapPin size={15} className="text-emerald-400 shrink-0" />
              <span className="truncate">{pet.loc}</span>
            </span>

            {/* ATALHO DIRETO PARA O MAPA */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenMap(pet);
              }}
              className="bg-emerald-500 hover:bg-emerald-400 text-black px-3.5 py-1.5 rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-1 shadow-lg hover:scale-105 active:scale-95 transition-transform"
              title="Ver no Mapa"
            >
              <span>Mapa</span>
              <ArrowRight size={12} />
            </button>
          </div>
        </div>

        {/* INFOS DO PET */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between gap-2">
            <h4 
              onClick={() => onSelect(pet)}
              className="text-2xl font-black text-white tracking-tight cursor-pointer hover:text-emerald-300 transition-colors"
            >
              {pet.name}
            </h4>
            <span className="text-xs font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-3 py-1 rounded-xl">
              {pet.breed}
            </span>
          </div>

          <p className="text-sm text-stone-200 leading-relaxed line-clamp-2">
            {pet.desc}
          </p>
        </div>
      </div>

      {/* BARRA DE AÇÕES INFERIOR */}
      <div className="pt-4 mt-3 border-t border-white/10 flex items-center justify-between gap-2.5">
        {/* BOTÃO AVISTEI OU DETALHES */}
        {isLost ? (
          <button
            onClick={() => onSighting(pet)}
            className="flex-1 min-h-[46px] py-3 px-4 rounded-xl bg-gradient-to-r from-[#CC5833] to-[#B84B29] hover:brightness-110 text-white text-sm font-black flex items-center justify-center gap-2 shadow-md active:scale-95 transition-all"
          >
            <Eye size={16} />
            <span>Avistei este Pet!</span>
          </button>
        ) : isReunited ? (
          <div className="flex-1 min-h-[46px] py-2.5 px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-sm font-black flex items-center justify-center gap-2">
            <CheckCircle2 size={16} />
            <span>Final Feliz Concluído</span>
          </div>
        ) : (
          <button
            onClick={() => onSelect(pet)}
            className="flex-1 min-h-[46px] py-3 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-bold flex items-center justify-center gap-2 transition-all active:scale-95"
          >
            <Eye size={16} />
            <span>Ver Detalhes</span>
          </button>
        )}

        {/* CHAT SEGURO NO APP */}
        {!isReunited && (
          <button
            onClick={() => onOpenMap(pet)}
            className="min-h-[46px] py-3 px-4 rounded-xl bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-[#15221B] border border-emerald-500/30 transition-all font-bold text-sm flex items-center gap-1.5 shadow-sm active:scale-95"
            title="Abrir Chat Seguro e Mapa"
          >
            <MessageCircle size={16} />
            <span>Chat</span>
          </button>
        )}

        {/* MAPA */}
        <button
          onClick={() => onOpenMap(pet)}
          className="min-h-[46px] py-3 px-3.5 rounded-xl bg-[#1E2E25] hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-sm font-bold transition-all flex items-center justify-center active:scale-95"
          title="Ver no Mapa"
        >
          <MapPin size={16} />
        </button>
      </div>
    </motion.div>
  );
};
