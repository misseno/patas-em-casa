import React, { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Heart, 
  Navigation, 
  Users, 
  Share2, 
  CornerUpRight, 
  MessageCircle, 
  X, 
  CheckCircle2, 
  Clock, 
  ShieldCheck, 
  Phone, 
  User, 
  ArrowLeft,
  Sparkles,
  Send,
  Car,
  Footprints,
  Compass,
  MapPin
} from 'lucide-react';

import { MapContainer, TileLayer, Marker, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { SecureMatchChat } from './SecureMatchChat';
import type { ChatRole } from '../lib/ChatService';

interface ReunionMapProps {
  pet: {
    id: number | string;
    name: string;
    img: string;
    loc: string;
    status: string;
    breed?: string;
    location?: {
      lat: number;
      lng: number;
    };
  };
  allNearbyPets?: any[];
  matchKey?: string;
  chatRole?: ChatRole;
  userDisplayName?: string;
  onClose: () => void;
  onSelectOtherPet?: (pet: any) => void;
}

// Enquadrador automático de câmera (Padrão Apple Maps)
const MapBoundsHandler: React.FC<{ userPos: [number, number] | null; petPos: [number, number] }> = ({ userPos, petPos }) => {
  const map = useMap();
  useEffect(() => {
    if (userPos && petPos) {
      try {
        const bounds = L.latLngBounds([userPos, petPos]);
        map.fitBounds(bounds, { padding: [70, 70], maxZoom: 16 });
      } catch { /* noop */ }
    }
  }, [userPos, petPos, map]);
  return null;
};

export const ReunionMap: React.FC<ReunionMapProps> = ({ 
  pet, 
  allNearbyPets = [],
  matchKey,
  chatRole,
  userDisplayName,
  onClose,
  onSelectOtherPet
}) => {
  const [showPath, setShowPath] = useState(false);
  const [routeCoords, setRouteCoords] = useState<[number, number][]>([]);
  const [hearts, setHearts] = useState<{ id: number; x: number; size: number; emoji?: string }[]>([]);
  const [communityCount, setCommunityCount] = useState(142);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [travelMode, setTravelMode] = useState<'driving' | 'walking'>('driving');

  // Coordenadas dinâmicas
  const [userPos, setUserPos] = useState<[number, number] | null>(null);
  const petLat = Number(pet.location?.lat) || 0;
  const petLng = Number(pet.location?.lng) || 0;
  const hasPetLocation = petLat !== 0 || petLng !== 0;
  const petPos: [number, number] = hasPetLocation ? [petLat, petLng] : [-23.5505, -46.6333];
  const mapCenter: [number, number] = hasPetLocation
    ? petPos
    : (userPos ?? [-23.5505, -46.6333]);
  
  // Buscar posição do usuário no mapa
  useEffect(() => {
    navigator.geolocation.getCurrentPosition(
      (pos) => setUserPos([pos.coords.latitude, pos.coords.longitude]),
      () => setUserPos([-23.5505, -46.6333]),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, []);

  // Distância real (Haversine)
  const distKm = useMemo(() => {
    if (!userPos || !hasPetLocation) return null;
    const toRad = (d: number) => (d * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(petPos[0] - userPos[0]);
    const dLng = toRad(petPos[1] - userPos[1]);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(userPos[0])) * Math.cos(toRad(petPos[0])) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }, [userPos, petPos, hasPetLocation]);

  // Formatação amigável para qualquer usuário
  const formattedDistance = useMemo(() => {
    if (distKm === null) return 'Calculando...';
    if (distKm < 1) {
      return `${Math.max(50, Math.round(distKm * 1000))} metros`;
    }
    return `${distKm.toFixed(1)} km`;
  }, [distKm]);

  const speedKmh = travelMode === 'driving' ? 28 : 5;
  const etaMin = distKm == null ? null : Math.max(1, Math.round((distKm / speedKmh) * 60));
  const missionPct = distKm == null ? 40 : Math.min(99, Math.max(5, Math.round(100 - distKm * 8)));

  // Torcida e mensagens
  const cheerKey = `patas_cheer_${pet.id}`;
  const [cheerCount, setCheerCount] = useState(() => {
    try {
      const raw = localStorage.getItem(cheerKey);
      if (raw) return (JSON.parse(raw).count as number) || 0;
    } catch { /* noop */ }
    return 0;
  });

  useEffect(() => {
    setCommunityCount(142 + cheerCount);
  }, [cheerCount]);

  const sendCheer = (emoji: string, label: string) => {
    const next = cheerCount + 1;
    setCheerCount(next);
    try {
      localStorage.setItem(cheerKey, JSON.stringify({ count: next }));
    } catch { /* noop */ }
    setHearts((prev) => [
      ...prev.slice(-20),
      { id: Date.now(), x: 20 + Math.random() * 60, size: 28 + Math.random() * 16, emoji },
    ]);
  };

  // Buscar rota real (OSRM API com fallback suave)
  const fetchRoute = async () => {
    if (!userPos || !hasPetLocation) return;
    try {
      const profile = travelMode === 'driving' ? 'driving' : 'foot';
      const response = await fetch(
        `https://router.project-osrm.org/route/v1/${profile}/${userPos[1]},${userPos[0]};${petPos[1]},${petPos[0]}?overview=full&geometries=geojson`
      );
      const data = await response.json();
      if (data.routes && data.routes[0]) {
        const coords = data.routes[0].geometry.coordinates.map((c: number[]) => [c[1], c[0]]);
        setRouteCoords(coords);
        setShowPath(true);
      } else {
        throw new Error('Fallback linha reta');
      }
    } catch {
      setRouteCoords([userPos, petPos]);
      setShowPath(true);
    }
  };

  useEffect(() => {
    if (userPos) fetchRoute();
  }, [userPos, petPos, travelMode]);

  // Marcador do Tutor com pulso de precisão Apple Maps
  const userIcon = L.divIcon({
    className: 'custom-icon',
    html: `
      <div class="relative flex items-center justify-center">
        <div class="absolute w-16 h-16 rounded-full bg-emerald-400/40 user-beacon-ring pointer-events-none"></div>
        <div class="w-12 h-12 rounded-2xl border-[3px] border-emerald-400 shadow-2xl bg-[#1C2C23] flex items-center justify-center relative z-10">
          <span class="text-emerald-300 font-black text-[9px] uppercase tracking-wider">Você</span>
        </div>
        <div class="absolute -bottom-1 left-1/2 -translate-x-1/2 w-3 h-3 bg-emerald-400 rotate-45 z-10"></div>
      </div>
    `,
    iconSize: [48, 48],
    iconAnchor: [24, 48],
  });

  // Marcador do Pet com Sonar de Ondas Concêntricas
  const petIcon = L.divIcon({
    className: 'custom-icon',
    html: `
      <div class="relative flex items-center justify-center">
        <!-- ONDAS CONCÊNTRICAS DE RADAR SONAR -->
        <div class="absolute w-24 h-24 rounded-full bg-[#CC5833]/35 radar-ping-ring pointer-events-none"></div>
        <div class="absolute w-24 h-24 rounded-full bg-amber-400/30 radar-ping-ring-delayed pointer-events-none"></div>
        
        <div class="w-16 h-16 rounded-[1.6rem] border-[3.5px] border-[#CC5833] shadow-2xl overflow-hidden bg-white relative z-10 ring-4 ring-[#CC5833]/30">
          <img src="${pet.img}" class="w-full h-full object-cover" alt="${pet.name}" />
        </div>
        <div class="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3.5 h-3.5 bg-[#CC5833] rotate-45 shadow-lg z-10"></div>
        <div class="absolute -top-7 left-1/2 -translate-x-1/2 bg-[#1E2E25] text-white text-[10px] font-black px-2.5 py-0.5 rounded-full whitespace-nowrap shadow-md border border-white/20 z-20 flex items-center gap-1">
          <span>🐾 ${pet.name}</span>
        </div>
      </div>
    `,
    iconSize: [64, 64],
    iconAnchor: [32, 64],
  });

  return (
    <motion.div 
      initial={{ opacity: 0 }} 
      animate={{ opacity: 1 }} 
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="fixed inset-0 z-[200] bg-[#15221B] flex flex-col md:flex-row overflow-hidden font-sans"
    >
      {/* ÁREA PRINCIPAL DO MAPA VIVO */}
      <div className="relative flex-1 h-full bg-[#1C2C23]">
        <MapContainer 
          key={mapCenter.join(',')} 
          center={mapCenter} 
          zoom={15} 
          zoomControl={false} 
          className="absolute inset-0 w-full h-full"
        >
          <TileLayer 
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" 
            attribution='&copy; OpenStreetMap' 
          />

          <MapBoundsHandler userPos={userPos} petPos={petPos} />

          {/* TRAÇADO DUPLO DA ROTA (EFEITO GLOW GPS) */}
          {showPath && routeCoords.length > 0 && (
            <>
              {/* Linha externa de brilho */}
              <Polyline 
                positions={routeCoords} 
                color="#CC5833" 
                weight={9} 
                opacity={0.35} 
                lineCap="round"
              />
              {/* Linha interna de pulso de direção */}
              <Polyline 
                positions={routeCoords} 
                color="#FBBF24" 
                weight={4} 
                dashArray="6, 12"
                lineCap="round"
                opacity={0.95} 
              />
            </>
          )}

          {userPos && <Marker position={userPos} icon={userIcon} />}
          {hasPetLocation && <Marker position={petPos} icon={petIcon} />}

          {/* OUTROS PETS NA REGIÃO (RADAR COMPLETO) */}
          {allNearbyPets.filter(p => p.id !== pet.id && p.location?.lat).map(other => (
            <Marker
              key={other.id}
              position={[Number(other.location.lat), Number(other.location.lng)]}
              icon={L.divIcon({
                className: 'custom-icon',
                html: `<div class="w-10 h-10 rounded-xl border-2 border-white shadow-lg overflow-hidden bg-black/60 opacity-80 hover:opacity-100 hover:scale-110 transition cursor-pointer">
                         <img src="${other.img}" class="w-full h-full object-cover" />
                       </div>`,
                iconSize: [40, 40],
                iconAnchor: [20, 40]
              })}
              eventHandlers={{
                click: () => onSelectOtherPet && onSelectOtherPet(other)
              }}
            />
          ))}
        </MapContainer>

        {/* BARRA SUPERIOR ELEGANTE (VOLTAR + STATUS DO RADAR) */}
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-[1500] pointer-events-none">
          <button
            onClick={onClose}
            className="pointer-events-auto bg-[#15221B]/90 hover:bg-black text-white px-4 py-2.5 min-h-[44px] rounded-2xl shadow-2xl border border-white/20 flex items-center gap-2 text-xs font-black uppercase tracking-wider backdrop-blur-md active:scale-95 transition-all"
          >
            <ArrowLeft size={18} className="text-[#CC5833]" />
            <span>Voltar</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 bg-[#15221B]/90 backdrop-blur-md px-4 py-2 min-h-[44px] rounded-2xl border border-white/20 text-white text-xs font-bold shadow-xl">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
            <span>Radar de Rota Vivo</span>
          </div>

          <button 
            onClick={onClose} 
            className="pointer-events-auto w-11 h-11 rounded-2xl bg-[#15221B]/90 hover:bg-black text-white flex items-center justify-center shadow-2xl border border-white/20 backdrop-blur-md transition-all active:scale-95"
            title="Fechar mapa"
          >
            <X size={18} />
          </button>
        </div>

        {/* HUD FLUTUANTE DE TELEMETRIA (PADRÃO STEVE JOBS: CLAREZA SOB O SOL) */}
        <div className="absolute top-20 left-4 right-4 md:left-6 md:right-auto md:w-[380px] z-[1500]">
          <div className="bg-[#15221B]/95 backdrop-blur-xl border border-white/20 rounded-3xl p-4 shadow-[0_20px_50px_rgba(0,0,0,0.6)] text-white space-y-3">
            
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Compass size={18} className="text-[#CC5833]" />
                <span className="text-xs font-bold text-stone-300">Rota de Reencontro</span>
              </div>
              
              {/* Seletor Carro / A pé */}
              <div className="flex items-center bg-white/10 rounded-xl p-1 gap-1">
                <button
                  onClick={() => setTravelMode('driving')}
                  className={`px-2.5 py-1 min-h-[32px] rounded-lg text-xs font-bold flex items-center gap-1 transition ${travelMode === 'driving' ? 'bg-[#CC5833] text-white shadow' : 'text-stone-400 hover:text-white'}`}
                  title="Modo Carro"
                >
                  <Car size={14} />
                  <span>Carro</span>
                </button>
                <button
                  onClick={() => setTravelMode('walking')}
                  className={`px-2.5 py-1 min-h-[32px] rounded-lg text-xs font-bold flex items-center gap-1 transition ${travelMode === 'walking' ? 'bg-[#CC5833] text-white shadow' : 'text-stone-400 hover:text-white'}`}
                  title="Modo A Pé"
                >
                  <Footprints size={14} />
                  <span>A pé</span>
                </button>
              </div>
            </div>

            {/* MÉTRICAS DE DESTAQUE */}
            <div className="flex items-baseline justify-between pt-1">
              <div>
                <span className="text-2xl sm:text-3xl font-black text-amber-300 tracking-tight">
                  {formattedDistance}
                </span>
                <p className="text-[10px] text-stone-400 uppercase tracking-wider font-bold">
                  Distância de você
                </p>
              </div>

              <div className="text-right">
                <span className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  {etaMin ? `~${etaMin} min` : '...'}
                </span>
                <p className="text-[10px] text-stone-400 uppercase tracking-wider font-bold">
                  Tempo estimado
                </p>
              </div>
            </div>

            {/* ENDEREÇO OU PONTO DE REFERÊNCIA */}
            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs text-stone-300">
              <span className="truncate max-w-[220px] flex items-center gap-1">
                <MapPin size={13} className="text-[#CC5833] shrink-0" />
                <span className="truncate">{pet.loc || 'Localização registrada'}</span>
              </span>
              <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider shrink-0">
                Ponto Ativo
              </span>
            </div>

            {/* BOTÃO PRINCIPAL DE NAVEGAÇÃO GPS (ZONA DO POLEGAR NO MOBILE) */}
            <button
              onClick={() => {
                const origin = userPos ? `${userPos[0]},${userPos[1]}` : '';
                window.open(`https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${petPos[0]},${petPos[1]}`, '_blank');
              }}
              className="w-full min-h-[48px] py-3 rounded-2xl bg-gradient-to-r from-[#CC5833] to-[#e06843] hover:from-[#b04523] hover:to-[#CC5833] text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl shadow-[#CC5833]/30 active:scale-95 transition-all"
            >
              <span>Navegar no GPS Externo</span>
              <CornerUpRight size={16} />
            </button>

          </div>
        </div>

        {/* CHUVA DE CORAÇÕES & ENERGIA POSITIVA */}
        <div className="absolute inset-0 pointer-events-none z-[1000] overflow-hidden">
          <AnimatePresence>
            {hearts.map(h => (
              <motion.div
                key={h.id}
                initial={{ y: "100vh", opacity: 0, scale: 0.5, x: `${h.x}%` }}
                animate={{ y: "-10vh", opacity: [0, 1, 1, 0], scale: [0.5, 1.2, 1, 0.8] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 4, ease: "easeOut" }}
                className="absolute text-2xl"
              >
                {h.emoji || '❤️'}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* PAINEL LATERAL DE CONTROLE / GAVETA MOBILE DE COMUNIDADE */}
      <motion.div
        initial={false}
        className={`fixed z-[2000] bg-[#1E2E25] text-white shadow-2xl flex flex-col overflow-hidden inset-x-0 bottom-0 rounded-t-[2.5rem] transition-[max-height] duration-500 ease-in-out border-t md:border-t-0 md:border-l border-white/15 ${mobileExpanded ? 'max-h-[80vh]' : 'max-h-[100px]'} md:inset-y-0 md:left-auto md:right-0 md:w-[420px] md:rounded-none md:max-h-none md:relative md:z-10`}
      >
        {/* ALÇA MOBILE EXPANSÍVEL (ZONA DO POLEGAR) */}
        <button
          onClick={() => setMobileExpanded(!mobileExpanded)}
          className="md:hidden shrink-0 pt-3 pb-2 flex flex-col items-center gap-1.5 w-full bg-[#1E2E25] border-b border-white/5 active:bg-white/5"
        >
          <div className="w-12 h-1.5 bg-white/30 rounded-full" />
          <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
            {mobileExpanded ? 'Recolher Painel' : 'Expandir Chat Seguro & Torcida (142)'}
          </span>
        </button>

        <div className="flex-1 overflow-y-auto p-5 md:p-8 space-y-6">
          
          {/* HEADER DA ROTA */}
          <div className="space-y-1">
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/30 inline-block">
              Rota de Reencontro
            </span>
            <h3 className="text-2xl md:text-3xl font-black text-white tracking-tight">
              {pet.name}
            </h3>
            <p className="text-xs text-stone-300">
              {pet.loc} {pet.breed ? `• ${pet.breed}` : ''}
            </p>
          </div>

          {/* BOAS VIBRAÇÕES (SOMENTE CORAÇÕES POSITIVOS — CURTIR, NUNCA DESCURTIR) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-black uppercase tracking-wider text-stone-400">
                Enviar Boas Vibrações:
              </p>
              <span className="text-[11px] font-bold text-rose-300">
                ❤️ {communityCount} corações
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              <button 
                type="button"
                onClick={() => sendCheer('❤️', 'Amor enviado!')}
                aria-label="Curtir com coração vermelho"
                className="min-h-[44px] rounded-2xl bg-white/5 hover:bg-red-500/20 border border-white/10 text-center font-bold text-base transition active:scale-95 flex items-center justify-center"
              >
                ❤️
              </button>
              <button 
                type="button"
                onClick={() => sendCheer('🧡', 'Carinho enviado!')}
                aria-label="Curtir com coração laranja"
                className="min-h-[44px] rounded-2xl bg-white/5 hover:bg-orange-500/20 border border-white/10 text-center font-bold text-base transition active:scale-95 flex items-center justify-center"
              >
                🧡
              </button>
              <button 
                type="button"
                onClick={() => sendCheer('💚', 'Esperança enviada!')}
                aria-label="Curtir com coração verde"
                className="min-h-[44px] rounded-2xl bg-white/5 hover:bg-emerald-500/20 border border-white/10 text-center font-bold text-base transition active:scale-95 flex items-center justify-center"
              >
                💚
              </button>
              <button 
                type="button"
                onClick={() => sendCheer('💛', 'Luz enviada!')}
                aria-label="Curtir com coração amarelo"
                className="min-h-[44px] rounded-2xl bg-white/5 hover:bg-amber-500/20 border border-white/10 text-center font-bold text-base transition active:scale-95 flex items-center justify-center"
              >
                💛
              </button>
            </div>
          </div>

          {/* CHAT INTERNO SEGURO COM CONFIANÇA PROGRESSIVA */}
          <SecureMatchChat
            matchKey={matchKey || `pet:${pet.id}`}
            defaultRole={chatRole || (pet.status === 'lost' ? 'heroi' : 'tutor')}
            userDisplayName={userDisplayName}
          />

        </div>
      </motion.div>
    </motion.div>
  );
};
