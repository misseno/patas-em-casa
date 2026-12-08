import React from 'react';
import { Camera, ImagePlus, Search, ChevronRight, Sparkles } from 'lucide-react';

interface HeroActionLauncherProps {
  onLostPet: () => void;
  onFoundPet: () => void;
}

export const HeroActionLauncher: React.FC<HeroActionLauncherProps> = ({
  onLostPet,
  onFoundPet,
}) => {
  return (
    <section className="w-full max-w-5xl mx-auto px-2 sm:px-4 py-2">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6">
        
        {/* VISÃO DO HERÓI: ENCONTREI UM PET (CÂMERA RÁPIDA) */}
        <div 
          onClick={onFoundPet}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onFoundPet(); }}
          className="group relative bg-gradient-to-br from-[#CC5833] via-[#B84B29] to-[#8E3214] border-2 border-amber-300/60 hover:border-amber-200 rounded-[2.5rem] p-7 shadow-2xl shadow-[#CC5833]/25 cursor-pointer flex flex-col justify-between min-h-[240px] transition-all duration-300 hover:-translate-y-1 active:scale-[0.98] overflow-hidden focus:outline-none focus:ring-2 focus:ring-amber-300"
        >
          <div className="flex items-center justify-between relative z-10">
            <div className="w-13 h-13 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center text-white shadow-lg group-hover:scale-105 transition-transform">
              <Camera size={26} />
            </div>
            <span className="text-xs font-black uppercase tracking-wider bg-amber-300 text-[#1B2921] px-3.5 py-1.5 rounded-full flex items-center gap-1.5 shadow-sm">
              <Sparkles size={13} /> Postagem Rápida
            </span>
          </div>

          <div className="relative z-10 my-4">
            <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Encontrei um Pet</h3>
            <p className="text-sm sm:text-base text-amber-100 mt-2 leading-relaxed">
              Tire uma foto na hora. O app identifica o pet e cruza automaticamente com quem está procurando.
            </p>
          </div>

          <div className="relative z-10 w-full min-h-[50px] py-3.5 px-5 rounded-2xl bg-white text-[#CC5833] group-hover:bg-amber-50 text-sm font-black tracking-wide flex items-center justify-center gap-2 shadow-lg transition-colors">
            <Camera size={18} />
            <span>Tirar Foto e Postar</span>
          </div>
        </div>

        {/* VISÃO DO TUTOR: PERDI MEU PET (GALERIA + MATCH) */}
        <div 
          onClick={onLostPet}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onLostPet(); }}
          className="group relative bg-[#1E2E25] hover:bg-[#25392E] border-2 border-emerald-500/35 hover:border-emerald-400 rounded-[2.5rem] p-7 shadow-2xl cursor-pointer flex flex-col justify-between min-h-[240px] transition-all duration-300 hover:-translate-y-1 active:scale-[0.98] overflow-hidden focus:outline-none focus:ring-2 focus:ring-emerald-400"
        >
          <div className="flex items-center justify-between relative z-10">
            <div className="w-13 h-13 rounded-2xl bg-black/40 border border-white/15 flex items-center justify-center text-emerald-400 shadow-inner group-hover:bg-emerald-500 group-hover:text-black transition-colors">
              <ImagePlus size={24} />
            </div>
            <span className="text-xs font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-3.5 py-1.5 rounded-full flex items-center gap-1.5">
              <Search size={13} /> Sou o Tutor
            </span>
          </div>

          <div className="relative z-10 my-4">
            <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Perdi meu Pet</h3>
            <p className="text-sm sm:text-base text-stone-200 mt-2 leading-relaxed">
              Envie fotos da galeria. Cruzamos os dados com pets avistados e resgatados na sua região.
            </p>
          </div>

          <div className="relative z-10 w-full min-h-[50px] py-3.5 px-5 rounded-2xl bg-black/40 group-hover:bg-emerald-600/90 border border-white/15 text-sm font-black text-white flex items-center justify-between transition-colors shadow-md">
            <span>Enviar Foto da Galeria</span>
            <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
          </div>
        </div>

      </div>
    </section>
  );
};
