import React from 'react';
import { Heart, User, LogIn } from 'lucide-react';

interface GamerHudHeaderProps {
  activePetsCount: number;
  onOpenMap: () => void;
  currentUser: any;
  onOpenAuth: () => void;
}

export const GamerHudHeader: React.FC<GamerHudHeaderProps> = ({
  activePetsCount,
  onOpenMap,
  currentUser,
  onOpenAuth,
}) => {
  return (
    <header className="w-full max-w-7xl mx-auto px-4 pt-4 md:pt-6">
      <div className="bg-[#1C2C23]/95 backdrop-blur-2xl border border-white/15 rounded-[2rem] px-5 py-3.5 shadow-2xl flex items-center justify-between gap-3">
        
        {/* LADO ESQUERDO: IDENTIDADE DA MARCA */}
        <div className="flex items-center gap-3">
          <div 
            onClick={onOpenAuth}
            className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#CC5833] to-amber-500 flex items-center justify-center text-white shadow-lg shadow-[#CC5833]/30 cursor-pointer hover:scale-105 active:scale-95 transition-transform"
            title="Minha Conta"
          >
            <Heart size={22} fill="currentColor" />
          </div>

          <div>
            <h1 className="text-base sm:text-lg font-black tracking-tight text-white leading-tight">
              Patas em Casa
            </h1>
            <p className="text-xs text-stone-300 font-medium">
              Onde a espera encontra o abraço
            </p>
          </div>
        </div>

        {/* CENTRO: MAPA DA REGIÃO */}
        <button
          onClick={onOpenMap}
          className="hidden sm:flex items-center gap-2.5 px-4 py-2 min-h-[44px] rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white shadow-sm transition-all active:scale-95"
          title="Ver todos os pets no mapa"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400"></span>
          </span>
          <span className="text-xs font-bold text-stone-200">
            Mapa da Região: <strong className="text-emerald-300 font-black">{activePetsCount} {activePetsCount === 1 ? 'pet ativo' : 'pets ativos'}</strong>
          </span>
        </button>

        {/* LADO DIREITO: ENTRAR / CONTA */}
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenAuth}
            className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#CC5833] hover:bg-[#b54622] text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-[#CC5833]/25 active:scale-95 transition-all"
          >
            {currentUser ? (
              <>
                <User size={15} />
                <span className="max-w-[120px] truncate">{currentUser.full_name || 'Minha Conta'}</span>
              </>
            ) : (
              <>
                <LogIn size={15} />
                <span>Entrar</span>
              </>
            )}
          </button>
        </div>

      </div>
    </header>
  );
};
