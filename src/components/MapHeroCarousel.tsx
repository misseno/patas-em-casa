import React, { useMemo, useRef } from 'react';
import { MapContainer, TileLayer } from 'react-leaflet';
import { MapPin, ChevronLeft, ChevronRight } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

interface HeroPet {
  id: string | number;
  name: string;
  breed?: string;
  status: string;
  img?: string;
  location?: { lat: number; lng: number };
}

const STATUS_COLOR: Record<string, string> = {
  lost: '#EF4444',
  spotted: '#F59E0B',
  found: '#F59E0B',
  rescued: '#0EA5E9',
  reunited: '#10B981',
  adopt: '#CC5833',
};

const STATUS_LABEL: Record<string, string> = {
  lost: 'Perdido',
  spotted: 'Avistado',
  found: 'Avistado',
  rescued: 'Resgatado',
  reunited: 'Reencontrado',
  adopt: 'Adoção',
};

function hasGps(p: HeroPet) {
  return !!p.location && (Number(p.location.lat) !== 0 || Number(p.location.lng) !== 0);
}

export const MapHeroCarousel: React.FC<{ pets: HeroPet[]; onPick: (pet: HeroPet) => void }> = ({ pets, onPick }) => {
  const trackRef = useRef<HTMLDivElement>(null);

  // Perdidos primeiro (pedido do tutor), sem quebrar o filtro ativo.
  const ordered = useMemo(() => {
    const withGps = pets.filter(hasGps);
    const withoutGps = pets.filter((p) => !hasGps(p));
    const byLost = (a: HeroPet, b: HeroPet) =>
      (a.status === 'lost' ? 0 : 1) - (b.status === 'lost' ? 0 : 1);
    return [...withGps.sort(byLost), ...withoutGps.sort(byLost)];
  }, [pets]);

  const center: [number, number] = useMemo(() => {
    const g = ordered.find(hasGps);
    return g?.location ? [Number(g.location.lat), Number(g.location.lng)] : [-23.5505, -46.6333];
  }, [ordered]);

  const scroll = (dir: 1 | -1) => {
    trackRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  return (
    <div className="h-[600px] w-full bg-white rounded-[3rem] overflow-hidden border border-black/5 relative shadow-inner">
      {/* Fundo: mapa real desfocado */}
      <div className="absolute inset-0 z-0">
        <MapContainer
          center={center}
          zoom={13}
          zoomControl={false}
          className="w-full h-full grayscale-[0.4] opacity-50"
          scrollWheelZoom={false}
          dragging={false}
          doubleClickZoom={false}
          touchZoom={false}
          keyboard={false}
        >
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
        </MapContainer>
        <div className="absolute inset-0 bg-gradient-to-b from-white/70 via-white/30 to-white/70 pointer-events-none" />
      </div>

      {/* Conteúdo */}
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-center px-5 md:px-12 py-10">
        <div className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-[#CC5833] flex items-center justify-center text-white mb-4 md:mb-6 shadow-2xl shadow-[#CC5833]/30 animate-bounce" style={{ animationDuration: '3s' }}>
          <MapPin size={32} />
        </div>
        <h3 className="text-2xl md:text-4xl font-black tracking-tighter mb-2 text-[#1A1A1A]">Mapa de Heróis Ativo</h3>
        <p className="max-w-md text-[11px] md:text-sm opacity-50 font-bold uppercase leading-relaxed mb-6 md:mb-8">
          Escolha um pet no carrossel para ver a rota mágica de reencontro
        </p>

        {ordered.length === 0 ? (
          <p className="text-sm font-bold opacity-50 bg-white/80 px-6 py-3 rounded-full">Nenhum pet neste filtro 🐾</p>
        ) : (
          <div className="relative w-full max-w-3xl">
            {/* Setas (desktop) */}
            <button
              onClick={() => scroll(-1)}
              className="hidden md:flex absolute -left-14 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white shadow-xl items-center justify-center text-[#2E4036] hover:bg-[#2E4036] hover:text-white transition-all z-10"
              aria-label="Anterior"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              onClick={() => scroll(1)}
              className="hidden md:flex absolute -right-14 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white shadow-xl items-center justify-center text-[#2E4036] hover:bg-[#2E4036] hover:text-white transition-all z-10"
              aria-label="Próximo"
            >
              <ChevronRight size={20} />
            </button>

            {/* Carrossel */}
            <div
              ref={trackRef}
              className="flex gap-3 md:gap-4 overflow-x-auto snap-x snap-mandatory px-6 md:px-10 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              style={{ scrollPadding: '0 24px' }}
            >
              {ordered.map((p) => {
                const color = STATUS_COLOR[p.status] || '#2E4036';
                return (
                  <button
                    key={String(p.id)}
                    onClick={() => onPick(p)}
                    className="group snap-center shrink-0 w-[128px] md:w-[152px] bg-white/95 backdrop-blur rounded-[1.6rem] p-2 pb-3 shadow-[0_10px_35px_rgba(0,0,0,0.12)] border border-black/5 hover:-translate-y-1.5 hover:shadow-2xl transition-all text-left"
                  >
                    <div className="relative h-24 md:h-28 rounded-[1.1rem] overflow-hidden mb-2" style={{ border: `3px solid ${color}` }}>
                      {p.img ? (
                        <img src={p.img} alt={p.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" loading="lazy" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-3xl bg-[#F2F0E9]">🐾</div>
                      )}
                      <span
                        className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider text-white shadow"
                        style={{ backgroundColor: color }}
                      >
                        {STATUS_LABEL[p.status] || p.status}
                      </span>
                    </div>
                    <p className="px-1 text-[13px] md:text-sm font-black truncate text-[#2E4036]">{p.name}</p>
                    <p className="px-1 text-[10px] font-bold uppercase tracking-wide opacity-40 truncate">{p.breed || 'SRD'}</p>
                  </button>
                );
              })}
            </div>

            <p className="mt-3 text-[10px] font-black uppercase tracking-[0.25em] opacity-40">
              {ordered.length} {ordered.length === 1 ? 'pet' : 'pets'} • arraste para explorar
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
