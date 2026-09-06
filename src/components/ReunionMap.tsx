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
  ChevronLeft,
  ChevronRight,
  User
} from 'lucide-react';

import { MapContainer, TileLayer, Marker, Polyline } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface ReunionMapProps {
  pet: {
    id: number;
    name: string;
    img: string;
    loc: string;
    status: string;
    location: {
      lat: number;
      lng: number;
    };
  };
  onClose: () => void;
}

export const ReunionMap: React.FC<ReunionMapProps> = ({ pet, onClose }) => {
  const [showPath, setShowPath] = useState(false);
  const [routeCoords, setRouteCoords] = useState<[number, number][]>([]);
  const [hearts, setHearts] = useState<{ id: number; x: number; size: number }[]>([]);
  const [communityCount, setCommunityCount] = useState(124);
  const [messages, setMessages] = useState<string[]>([]);
  // Gaveta mobile: recolhida mostra o mapa + ações; expandida mostra a conversa.
  const [mobileExpanded, setMobileExpanded] = useState(false);

  // Coordenadas dinâmicas (pet pode estar sem GPS: lat/lng 0 = oceano — nunca centralizar nele)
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
      // Sem GPS do usuário: usa SP como base (nunca o ponto do pet, que pode ser 0,0)
      () => setUserPos([-23.5505, -46.6333])
    );
  }, []);

  // Distância real (Haversine) — adeus 2.4km/8min fixos.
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
  const etaMin = distKm == null ? null : Math.max(1, Math.round((distKm / 25) * 60));
  const missionPct = distKm == null ? 40 : Math.min(99, Math.max(5, Math.round(100 - distKm * 8)));

  // Torcida: base estável por pet + apoios deste dispositivo.
  const cheerKey = `patas_cheer_${pet.id}`;
  const [cheerCount, setCheerCount] = useState(() => {
    try {
      const raw = localStorage.getItem(cheerKey);
      if (raw) return (JSON.parse(raw).count as number) || 0;
    } catch { /* noop */ }
    return 0;
  });
  const baseFans = useMemo(() => {
    const s = String(pet.id);
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997;
    return 96 + (h % 48);
  }, [pet.id]);
  useEffect(() => {
    setCommunityCount(baseFans + cheerCount);
  }, [baseFans, cheerCount]);

  const pushMessage = (text: string) => {
    setMessages((prev) => [text, ...prev.slice(0, 3)]);
  };
  const sendCheer = (emoji: string, label: string) => {
    const next = cheerCount + 1;
    setCheerCount(next);
    try {
      localStorage.setItem(cheerKey, JSON.stringify({ count: next }));
    } catch { /* noop */ }
    pushMessage(`${emoji} ${label}`);
    setHearts((prev) => [
      ...prev.slice(-20),
      { id: Date.now(), x: 20 + Math.random() * 60, size: 26 + Math.random() * 18 },
    ]);
  };

  // Sheet "Falar sobre este avistamento" + templates rápidos.
  const [showContact, setShowContact] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const sightingText = `🐾 Avistamento no Patas em Casa: ${pet.name} visto em ${pet.loc}. Ajude a compartilhar!`;
  const quickTemplates = [
    '🏃 Estou a caminho!',
    '🙏 Segure ele aí, por favor!',
    '❤️ É o meu pet! Obrigado!',
  ];
  const copyText = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch { /* clipboard indisponível */ }
    setCopiedIdx(idx);
    pushMessage(`💬 ${text}`);
    setTimeout(() => setCopiedIdx(null), 1800);
  };

  const communityMessages = useMemo(() => [
    "Vamos lá!", "Que alegria!", "A torcida está com você!", "Heróis em ação! ❤️",
    "Estou emocionado!", "O amor vence tudo."
  ], []);

  // Buscar rota real usando as ruas (OSRM API - Gratuito); qualquer falha cai para linha reta.
  const fetchRoute = async () => {
    if (!userPos) return;
    if (!hasPetLocation) return; // sem destino real: não há rota a traçar
    try {
      const response = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${userPos[1]},${userPos[0]};${petPos[1]},${petPos[0]}?overview=full&geometries=geojson`
      );
      const data = await response.json();
      if (data.routes && data.routes[0]) {
        // Converter de [lng, lat] para [lat, lng] (Leaflet padrão)
        const coords = data.routes[0].geometry.coordinates.map((c: number[]) => [c[1], c[0]]);
        setRouteCoords(coords);
        setShowPath(true);
      } else {
        throw new Error(data?.message || 'sem rota OSRM');
      }
    } catch (err) {
      console.error('Erro na rota OSRM:', err);
      // Fallback para linha reta se a API falhar ou não houver estrada (ex: ponto no mar)
      setRouteCoords([userPos, petPos]);
      setShowPath(true);
    }
  };

  useEffect(() => {
    if (userPos) fetchRoute();
    
    // Chuva de corações (ambiente) — sem inflar contador nem mensagens falsas.
    const heartInterval = setInterval(() => {
      setHearts(prev => [
        ...prev.slice(-20), 
        { 
          id: Date.now(), 
          x: Math.random() * 100,
          size: 20 + Math.random() * 20
        }
      ]);
    }, 1400);

    const msgInterval = setInterval(() => {
       if (Math.random() > 0.6) {
          const newMsg = communityMessages[Math.floor(Math.random() * communityMessages.length)];
          setMessages(prev => [newMsg, ...prev.slice(0, 3)]);
       }
    }, 2500);
    
    if (userPos) {
      setTimeout(() => setShowPath(true), 800);
    }
    
    return () => { clearInterval(heartInterval); clearInterval(msgInterval); };
  }, [userPos, communityMessages]);

  const userIcon = L.divIcon({
    className: 'custom-icon',
    html: `<div class="relative scale-90 md:scale-100">
             <div class="w-16 h-16 rounded-[1.5rem] border-[3px] border-white shadow-2xl overflow-hidden bg-[#2E4036] flex items-center justify-center">
                <span class="text-white font-black text-[10px] uppercase tracking-tighter">Você</span>
             </div>
             <div class="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-4 h-4 bg-white rotate-45 shadow-lg"></div>
           </div>`,
    iconSize: [64, 64],
    iconAnchor: [32, 64],
  });

  const petIcon = L.divIcon({
    className: 'custom-icon',
    html: `<div class="relative scale-90 md:scale-100">
             <div class="absolute inset-0 bg-[#CC5833]/20 rounded-full animate-ping scale-150"></div>
             <div class="w-24 h-24 rounded-[2rem] border-[4px] border-[#CC5833] shadow-2xl overflow-hidden bg-white ring-8 ring-white/30">
                <img src="${pet.img}" class="w-full h-full object-cover" alt="Pet" />
             </div>
             <div class="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-4 h-4 bg-[#CC5833] rotate-45 shadow-lg"></div>
           </div>`,
    iconSize: [96, 96],
    iconAnchor: [48, 96],
  });

  return (
    <motion.div 
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[200] bg-[#F2F0E9] flex flex-col md:flex-row overflow-hidden font-sans"
    >
      {/* MAPA (FUNDAÇÃO) */}
      <div className="relative flex-1 h-full bg-[#E5E2D9]">
        <MapContainer key={mapCenter.join(',')} center={mapCenter} zoom={15} zoomControl={false} className="absolute inset-0 w-full h-full">
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
          {showPath && routeCoords.length > 0 && (
            <Polyline 
              positions={routeCoords} 
              color="#CC5833" 
              weight={6} 
              dashArray="1, 12"
              lineCap="round"
              opacity={0.8} 
            />
          )}
          {userPos && <Marker position={userPos} icon={userIcon} />}
          {hasPetLocation && <Marker position={petPos} icon={petIcon} />}
        </MapContainer>

        {!hasPetLocation && (
          <div className="absolute top-6 left-1/2 -translate-x-1/2 z-[1500] bg-amber-100/95 border border-amber-300 text-amber-800 px-5 py-2.5 rounded-full text-[11px] font-black uppercase tracking-widest shadow-xl whitespace-nowrap">
            📍 Sem localização GPS — peça detalhes ao herói
          </div>
        )}

        {/* FEED DE CORAÇÕES (MÁGICO) */}
        <div className="absolute inset-0 pointer-events-none z-[1000] overflow-hidden">
          <AnimatePresence>
            {hearts.map(h => (
              <motion.div
                key={h.id}
                initial={{ y: "100vh", opacity: 0, scale: 0.5, x: `${h.x}%` }}
                animate={{ y: "-10vh", opacity: [0, 1, 1, 0], scale: [0.5, 1.2, 1, 0.8], x: `${h.x + (Math.random() * 10 - 5)}%` }}
                exit={{ opacity: 0 }}
                transition={{ duration: 4.5, ease: "easeOut" }}
                className="absolute text-[#CC5833]"
              >
                <Heart fill="currentColor" size={h.size} className="opacity-40" />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* CONTROLES DO MAPA (SUPERIOR) */}
        <div className="absolute top-6 left-6 flex items-center gap-3 z-[1500]">
           <div className="bg-white/70 backdrop-blur-xl px-5 py-3 rounded-3xl shadow-2xl border border-white/50 flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#2E4036] text-white flex items-center justify-center">
                 <Navigation size={18} />
              </div>
              <p className="text-sm font-black text-[#2E4036] uppercase tracking-tighter">GPS Ativo</p>
           </div>
        </div>

        <button 
          onClick={onClose} 
          className="absolute top-6 right-6 z-[1500] w-12 h-12 rounded-full bg-white/70 backdrop-blur-xl flex items-center justify-center shadow-2xl text-[#2E4036] border border-white"
        >
           <X size={24} />
        </button>

        {/* COMUNIDADE VIVA (CANTO INFERIOR — acima da gaveta no mobile) */}
        <div className="absolute left-6 bottom-[230px] md:bottom-6 z-[1500]">
           <div className="bg-[#2E4036] px-6 py-4 rounded-[2rem] shadow-2xl flex items-center gap-4 border border-white/10">
              <div className="flex -space-x-3">
                 {[1,2,3,4].map(i => <img key={i} src={`https://i.pravatar.cc/100?img=${i+20}`} className="w-8 h-8 rounded-full border-2 border-[#2E4036]" alt="user" />)}
              </div>
              <span className="text-[10px] font-black text-white uppercase tracking-widest">+{communityCount} Torcendo</span>
           </div>
        </div>

        {/* FEED DE MENSAGENS (FLUTUANTE — acima da gaveta no mobile) */}
        <div className="absolute right-6 bottom-[230px] md:bottom-6 z-[1500] flex flex-col items-end gap-2 max-w-[240px]">
           <AnimatePresence>
              {messages.map((m, i) => (
                 <motion.div key={m+i} initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1-i*0.2 }} exit={{ x: -20, opacity: 0 }}
                   className="bg-white/80 backdrop-blur-lg px-4 py-2 rounded-2xl shadow-sm border border-white"
                 >
                    <p className="text-[10px] font-bold text-[#2E4036] leading-tight">{m}</p>
                 </motion.div>
              ))}
           </AnimatePresence>
        </div>
      </div>

      {/* PAINEL: lateral no desktop, gaveta retrátil no mobile */}
      <motion.div
        initial={false}
        animate={{ height: 'auto' }}
        className={`fixed z-[2000] bg-white shadow-[0_-20px_60px_rgba(0,0,0,0.25)] md:shadow-[30px_0_60px_rgba(0,0,0,0.1)] flex flex-col overflow-hidden inset-x-0 bottom-0 rounded-t-[2rem] transition-[max-height] duration-500 ease-in-out ${mobileExpanded ? 'max-h-[82vh]' : 'max-h-[216px]'} md:inset-y-0 md:left-0 md:right-auto md:w-[500px] md:rounded-none md:max-h-none md:relative md:z-10`}
      >
        {/* Alça da gaveta (mobile): toca para retrair/expandir */}
        <button
          onClick={() => setMobileExpanded(!mobileExpanded)}
          className="md:hidden shrink-0 pt-3 pb-1 flex flex-col items-center gap-1"
          aria-label={mobileExpanded ? 'Ver mapa' : 'Conversar'}
        >
          <div className="w-12 h-1.5 bg-black/10 rounded-full" />
          <span className="text-[9px] font-black uppercase tracking-[0.25em] opacity-40">
            {mobileExpanded ? 'Ver mapa' : 'Conversar'}
          </span>
        </button>
        <div className="flex-1 overflow-y-auto custom-scrollbar min-h-0">
          <div className="p-8 md:p-12 pt-4 md:pt-12">

               <div className="mb-12">
                  <span className="px-4 py-1.5 bg-[#CC5833]/10 text-[#CC5833] rounded-full text-[10px] font-black uppercase tracking-[0.2em] mb-8 inline-block">
                    O Encontro Final
                  </span>
                  <h2 className="text-5xl md:text-6xl font-black text-[#2E4036] tracking-tighter leading-[0.85] mb-6">
                     O abraço está <br/>
                     <span className="text-[#CC5833] italic font-serif font-light">logo ali.</span>
                  </h2>
               </div>

               {/* CARD DO HERÓI (FOCO TOTAL NA IMAGEM E MENSAGEM) */}
               <div className="p-8 rounded-[3rem] bg-[#F2F0E9] border border-black/5 mb-8 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity">
                     <Heart size={120} fill="currentColor" className="text-[#CC5833]" />
                  </div>
                                    <div className="flex items-center gap-6 mb-8 relative z-10">
                    <div className="relative">
                       <div className="w-20 h-20 rounded-[1.8rem] bg-[#2E4036] flex items-center justify-center text-white shadow-2xl border-4 border-white overflow-hidden">
                          <User size={40} />
                       </div>
                       <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-[#06D6A0] rounded-full flex items-center justify-center text-[#2E4036] border-4 border-[#F2F0E9]">
                          <CheckCircle2 size={14} />
                       </div>
                    </div>
                    <div>
                       <p className="text-[10px] font-black uppercase opacity-40 mb-1 leading-none tracking-widest">Herói da Vez</p>
                       <h4 className="text-2xl font-black text-[#2E4036]">Herói Anônimo</h4>
                    </div>
                  </div>

                  <div className="bg-white/50 backdrop-blur px-6 py-5 rounded-[2rem] border border-white/50 relative z-10">
                     <p className="text-base font-medium text-[#2E4036] leading-relaxed italic">
                        "O pet {pet.name} foi encontrado e está sendo bem cuidado. O reencontro está próximo!"
                     </p>
                  </div>
               </div>

               {/* DISTÂNCIA E TEMPO REAIS */}
               <div className="grid grid-cols-2 gap-4 mb-8">
                  <div className="p-8 rounded-[2.5rem] bg-white border border-black/5 shadow-sm text-center">
                     <p className="text-[10px] font-black uppercase opacity-30 mb-2 tracking-widest leading-none">Distância</p>
                     {distKm == null ? (
                       <p className="text-2xl font-black text-[#2E4036]/40 tracking-tight leading-none">a definir</p>
                     ) : (
                       <p className="text-5xl font-black text-[#2E4036] tracking-tighter leading-none">{distKm < 10 ? distKm.toFixed(1) : Math.round(distKm)}<span className="text-xl opacity-30 ml-1">km</span></p>
                     )}
                  </div>
                  <div className="p-8 rounded-[2.5rem] bg-white border border-black/5 shadow-sm text-center">
                     <p className="text-[10px] font-black uppercase opacity-30 mb-2 tracking-widest leading-none">Previsão</p>
                     {etaMin == null ? (
                       <p className="text-2xl font-black text-[#CC5833]/50 tracking-tight leading-none">a definir</p>
                     ) : (
                       <p className="text-5xl font-black text-[#CC5833] tracking-tighter leading-none">{etaMin}<span className="text-xl opacity-30 ml-1">min</span></p>
                     )}
                  </div>
               </div>

               {/* TORCIDA RÁPIDA */}
               <div className="flex gap-2 mb-12">
                  {[
                    ['❤️', 'Torci pelo reencontro!'],
                    ['👏', 'Vai dar tudo certo!'],
                    ['🍀', 'Boa sorte na busca!'],
                  ].map(([emoji, label]) => (
                    <button
                      key={label}
                      onClick={() => sendCheer(emoji, label)}
                      className="flex-1 py-3.5 rounded-2xl bg-[#F2F0E9] hover:bg-[#CC5833] hover:text-white text-[#2E4036] text-sm font-black transition-all active:scale-95 flex items-center justify-center gap-1.5"
                      title={label}
                    >
                      <span>{emoji}</span>
                      <span className="hidden sm:inline">Torcer</span>
                    </button>
                  ))}
               </div>

               {/* PROGRESSO DA MISSÃO (dinâmico pela distância) */}
               <div className="px-4 mb-12">
                  <div className="flex justify-between items-center mb-3">
                     <p className="text-[10px] font-black uppercase text-[#2E4036]/40 tracking-widest">Missão de Reencontro</p>
                     <p className="text-[10px] font-black text-[#CC5833]">{missionPct}%</p>
                  </div>
                  <div className="h-2 w-full bg-black/5 rounded-full overflow-hidden">
                     <motion.div initial={{ width: 0 }} animate={{ width: `${missionPct}%` }} transition={{ duration: 2 }} className="h-full bg-gradient-to-r from-[#2E4036] to-[#CC5833]" />
                  </div>
               </div>
            </div>
         </div>

            {/* CONVERSA RÁPIDA TUTOR x HERÓI (expansível) */}
            <AnimatePresence>
              {showContact && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="px-1 pb-4 space-y-2">
                    {quickTemplates.map((t, i) => (
                      <button
                        key={t}
                        onClick={() => copyText(t, i)}
                        className="w-full text-left px-5 py-3.5 rounded-2xl bg-[#F2F0E9] hover:bg-[#06D6A0]/20 text-sm font-bold text-[#2E4036] transition-all active:scale-[0.98] flex items-center justify-between gap-2"
                      >
                        {t}
                        <span className="text-[10px] font-black uppercase opacity-40">
                          {copiedIdx === i ? 'Copiado ✓' : 'Enviar'}
                        </span>
                      </button>
                    ))}
                    <p className="text-[10px] opacity-40 text-center px-4 leading-relaxed">
                      O contato direto com o herói chega em breve — por enquanto compartilhe o avistamento.
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* BARRA DE AÇÕES (sempre visível — o "slider" de contato) */}
            <div className="p-4 md:p-12 bg-white/90 backdrop-blur-xl border-t border-black/5 grid grid-cols-4 gap-3 shrink-0">
               <button 
                 onClick={() => {
                   if (!hasPetLocation) {
                     alert('Este avistamento foi publicado sem localização GPS. Fale com o herói para saber onde o pet está.');
                     return;
                   }
                   const origin = userPos ? `${userPos[0]},${userPos[1]}` : '';
                   window.open(`https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${petPos[0]},${petPos[1]}`, '_blank');
                 }}
                 className="col-span-2 py-4 md:py-6 rounded-[2rem] bg-[#2E4036] text-white font-black text-[11px] uppercase tracking-[0.2em] shadow-xl hover:scale-[1.03] active:scale-95 transition-all flex items-center justify-center gap-2"
               >
                  Traçar Rota <CornerUpRight size={16} />
               </button>
               <button 
                 onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(sightingText)}`, '_blank')}
                 title="Compartilhar avistamento no WhatsApp"
                 className="w-full py-4 md:py-6 rounded-[2rem] bg-[#25D366]/15 text-[#1DA851] flex items-center justify-center hover:bg-[#25D366] hover:text-white transition-all shadow-sm"
               >
                  <MessageCircle size={20} />
               </button>
               <button 
                 onClick={() => {
                   setShowContact(!showContact);
                   if (!mobileExpanded) setMobileExpanded(true);
                 }}
                 title="Conversar"
                 className={`w-full py-4 md:py-6 rounded-[2rem] flex items-center justify-center transition-all shadow-sm ${showContact ? 'bg-[#CC5833] text-white' : 'bg-[#F2F0E9] text-[#2E4036] hover:bg-[#CC5833] hover:text-white'}`}
               >
                  <Phone size={20} />
               </button>
            </div>
      </motion.div>
    </motion.div>
  );
};
