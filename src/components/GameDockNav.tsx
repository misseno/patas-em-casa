import React from 'react';
import { Home, Map, Camera, Bell } from 'lucide-react';

interface GameDockNavProps {
  currentTab: 'home' | 'map' | 'alerts';
  onSelectTab: (tab: 'home' | 'map' | 'alerts') => void;
  onQuickCamera: () => void;
  alertsBadgeCount?: number;
}

export const GameDockNav: React.FC<GameDockNavProps> = ({
  currentTab,
  onSelectTab,
  onQuickCamera,
  alertsBadgeCount = 0
}) => {
  return (
    <nav className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[100] w-[92%] max-w-sm">
      <div className="bg-[#15221B]/95 backdrop-blur-2xl border border-white/20 rounded-full px-4 py-2 shadow-[0_20px_60px_rgba(0,0,0,0.45)] flex items-center justify-around gap-1">
        
        {/* INÍCIO */}
        <button
          onClick={() => onSelectTab('home')}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[48px] px-2.5 rounded-2xl transition-all active:scale-95 ${
            currentTab === 'home'
              ? 'bg-[#2E4337] text-white shadow-md'
              : 'text-white/70 hover:text-white hover:bg-white/5'
          }`}
          aria-label="Início"
        >
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${currentTab === 'home' ? 'bg-[#CC5833] text-white' : ''}`}>
            <Home size={18} />
          </div>
          <span className="text-[10px] font-bold tracking-tight">Início</span>
        </button>

        {/* MAPA */}
        <button
          onClick={() => onSelectTab('map')}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[48px] px-2.5 rounded-2xl transition-all active:scale-95 ${
            currentTab === 'map'
              ? 'bg-[#2E4337] text-white shadow-md'
              : 'text-white/70 hover:text-white hover:bg-white/5'
          }`}
          aria-label="Mapa"
        >
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${currentTab === 'map' ? 'bg-[#CC5833] text-white' : ''}`}>
            <Map size={18} />
          </div>
          <span className="text-[10px] font-bold tracking-tight">Mapa</span>
        </button>

        {/* BOTÃO CENTRAL: CÂMERA DO HERÓI (1-TAP) */}
        <button
          onClick={onQuickCamera}
          className="w-14 h-14 -my-3 rounded-full bg-gradient-to-tr from-[#CC5833] to-amber-500 flex items-center justify-center text-white shadow-xl shadow-[#CC5833]/50 hover:scale-105 active:scale-90 transition-transform border-2 border-white/70 focus:outline-none focus:ring-2 focus:ring-amber-300"
          title="Encontrei um Pet — Tirar Foto"
          aria-label="Encontrei um Pet — Tirar Foto"
        >
          <Camera size={24} />
        </button>

        {/* MEUS ALERTAS */}
        <button
          onClick={() => onSelectTab('alerts')}
          className={`relative flex flex-col items-center justify-center min-w-[56px] min-h-[48px] px-2.5 rounded-2xl transition-all active:scale-95 ${
            currentTab === 'alerts'
              ? 'bg-[#2E4337] text-white shadow-md'
              : 'text-white/70 hover:text-white hover:bg-white/5'
          }`}
          aria-label="Meus Alertas"
        >
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${currentTab === 'alerts' ? 'bg-[#CC5833] text-white' : ''}`}>
            <Bell size={18} />
          </div>
          <span className="text-[10px] font-bold tracking-tight">Alertas</span>
          {alertsBadgeCount > 0 && (
            <span className="absolute top-1 right-2 min-w-[16px] h-4 px-1 rounded-full bg-emerald-400 text-[#15221B] text-[9px] font-black flex items-center justify-center">
              {alertsBadgeCount}
            </span>
          )}
        </button>

      </div>
    </nav>
  );
};
