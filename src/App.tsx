import React, { useState, useEffect, useRef } from 'react';
import './index.css';
import { LostPetModal } from './components/LostPetModal';
import { FoundPetModal } from './components/FoundPetModal';
import { AdoptPetModal } from './components/AdoptPetModal';
import { AuthModal } from './components/AuthModal';
import { HeroesCarousel } from './components/HeroesCarousel';
import { ReunionMap } from './components/ReunionMap';
import { MapHeroCarousel } from './components/MapHeroCarousel';
import { PhotoFirstGate, type PhotoGateFlow } from './components/PhotoFirstGate';
import { prefillFromPhoto, type AiPrefill } from './lib/petAiPrefill';
import { SinalDeLuzOverlay } from './components/SinalDeLuzOverlay';
import { NotificationToast, type Notification } from './components/NotificationToast';
import { PetService, getMyPetIds } from './lib/PetService';
import { AuthService } from './lib/AuthService';
import { supabase } from './lib/supabase';
import { 
  Heart, 
  Search, 
  MapPin, 
  Camera, 
  MessageCircle, 
  X, 
  Award, 
  PawPrint, 
  ArrowRight, 
  Bell, 
  Phone,
  User,
  LogOut,
  CheckCircle2,
  Share2,
  Settings,
  LayoutGrid,
  Zap,
  Sparkles,
  ChevronRight,
  Map as MapIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// --- CONFIGURAÇÕES DE CORES ---
const THEME = {
  bg: '#F2F0E9',
  primary: '#2E4036', 
  accent: '#CC5833',  
  text: '#1A1A1A',    
  glass: 'rgba(242, 240, 233, 0.8)'
};

// --- DADOS FICTÍCIOS ---
const MOCK_PETS = [
  { 
    id: 1, 
    name: "Tobias", 
    status: "lost", 
    breed: "Golden Retriever", 
    loc: "Sintra, Lisboa", 
    time: "Há 2h", 
    img: "https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&q=80&w=800", 
    desc: "O Tobias é muito dócil mas está assustado. Fugiu durante o passeio perto do Palácio da Pena.", 
    especie: 'cao', 
    porte: 'Grande',
    location: { lat: 38.7875, lng: -9.3906 } 
  },
  { 
    id: 2, 
    name: "Pet Avistado", 
    status: "spotted", 
    breed: "Siamês", 
    loc: "Cedofeita, Porto", 
    time: "Há 5h", 
    img: "https://images.unsplash.com/photo-1513245543132-31f507417b26?auto=format&fit=crop&q=80&w=800", 
    desc: "Avistado passeando no jardim do prédio. Estava com fita vermelha mas assustado.", 
    especie: 'gato', 
    porte: 'Pequeno',
    location: { lat: 41.1579, lng: -8.6291 } 
  },
  { 
    id: 3, 
    name: "Pet Resgatado", 
    status: "rescued", 
    breed: "Vira-lata (SRD)", 
    loc: "Alto da Lapa, São Paulo", 
    time: "Há 1h", 
    img: "https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&q=80&w=800", 
    desc: "Resgatado na calçada da Av. Mercedes pelo Herói da comunidade. Está alimentado e seguro aguardando o tutor.", 
    especie: 'cao', 
    porte: 'Médio',
    location: { lat: -23.5268, lng: -46.7058 } 
  },
  { 
    id: 4, 
    name: "Milo", 
    status: "reunited", 
    breed: "Corgi SRD", 
    loc: "Benfica, Lisboa", 
    time: "Ontem", 
    img: "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&q=80&w=800", 
    desc: "Reencontrado e devolvido à tutora com sucesso! 🎉 Final Feliz no Patas em Casa.", 
    especie: 'cao', 
    porte: 'Pequeno',
    location: { lat: 38.7500, lng: -9.2000 } 
  }
];

async function handleGpsAddr(lat: number, lng: number) {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`);
    const json = await res.json();
    return json.display_name || `${lat}, ${lng}`;
  } catch {
    return `${lat}, ${lng}`;
  }
}

// --- COMPONENTES AUXILIARES ---


const App: React.FC = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [view, setView] = useState('home'); 
  const [selectedPet, setSelectedPet] = useState<any>(null);
  const [activeDetailImg, setActiveDetailImg] = useState<string | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [showLostModal, setShowLostModal] = useState(false);
  const [showFoundModal, setShowFoundModal] = useState(false);
  const [showAdoptModal, setShowAdoptModal] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [filter, setFilter] = useState('all');
  const [filterEspecie, setFilterEspecie] = useState('all');
  const [profileTab, setProfileTab] = useState('alertas');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showSimPanel, setShowSimPanel] = useState(false);
  const [showReunionMap, setShowReunionMap] = useState(false);
  const [isMapView, setIsMapView] = useState(false);
  const [isGuestMode, setIsGuestMode] = useState(false);
  const [pets, setPets] = useState<any[]>([]);
  const [showSinalDeLuz, setShowSinalDeLuz] = useState(false);
  const [matchInfo, setMatchInfo] = useState<{ tutor: any, encontrado: any } | null>(null);
  // Fluxo foto-primeiro
  const [photoGateOpen, setPhotoGateOpen] = useState(false);
  const [photoGateFlow, setPhotoGateFlow] = useState<PhotoGateFlow>('found');
  const [isAnalyzingPhoto, setIsAnalyzingPhoto] = useState(false);
  const [prefillPhotos, setPrefillPhotos] = useState<File[]>([]);
  const [prefillAi, setPrefillAi] = useState<AiPrefill | undefined>(undefined);
  const [gateResult, setGateResult] = useState<{ photos: File[]; ai?: AiPrefill } | null>(null);
  const [isPublishingQuick, setIsPublishingQuick] = useState(false);
  // Matches dispensados pelo tutor ("Não é ele") — persistem no dispositivo.
  const [dismissed, setDismissed] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('patas_dismissed') || '[]');
    } catch {
      return [];
    }
  });
  const dismissMatch = (lostId: string | number, foundId: string | number) => {
    const next = [...dismissed, `${lostId}:${foundId}`];
    setDismissed(next);
    try {
      localStorage.setItem('patas_dismissed', JSON.stringify(next));
    } catch { /* noop */ }
  };
  const kmBetween = (a: any, b: any) => {
    const dLat = (a?.location?.lat || 0) - (b?.location?.lat || 0);
    const dLng = (a?.location?.lng || 0) - (b?.location?.lng || 0);
    return Math.sqrt(dLat * dLat + dLng * dLng) * 111;
  };

  const isLoggedIn = !!currentUser;

  const addNotification = (notif: Omit<Notification, 'id'>) => {
    const id = Math.random().toString(36).substr(2, 9);
    setNotifications(prev => [...prev, { ...notif, id }]);
    setTimeout(() => removeNotification(id), notif.duration || 6000);
  };

  const removeNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Carregar dados reais do Supabase
  const mapDbPet = (p: any) => {
    let statusType = p.type;
    if (p.status === 'resolved') {
      statusType = 'reunited';
    } else if (['found', 'spotted', 'rescued'].includes(p.type)) {
      // Resgatado (com herói/ONG) x Avistado (solto na rua): shelter_details é a fonte;
      // nome mantém compat com registros legados.
      const abrigo = p.shelter_details;
      statusType = (abrigo === 'comigo' || abrigo === 'ong' || p.name === 'Pet Resgatado')
        ? 'rescued'
        : 'spotted';
    }

    let displayName = p.name;
    if (displayName === 'Pet Encontrado') {
      displayName = statusType === 'rescued' ? 'Pet Resgatado' : 'Pet Avistado';
    }

    return {
      id: p.id,
      name: displayName,
      breed: p.breed,
      status: statusType,
      loc: p.location?.address || 'Localização não informada',
      location: p.location || { lat: -23.5505, lng: -46.6333 }, // Fallback para SP
      time: 'Recente',
      img: p.images?.[0] || 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&q=80',
      images: p.images || [],
      tagImg: p.images && p.images.length > 1 ? p.images[p.images.length - 1] : null,
      desc: p.description,
      especie: p.species,
      porte: 'Médio'
    };
  };

  const loadPets = async () => {
    try {
      const data = await PetService.getAll();
      if (data && data.length > 0) {
        setPets(data.map(mapDbPet));
      } else {
        setPets([]);
      }
    } catch (err) {
      console.error('Erro ao carregar do Supabase:', err);
    }
  };

  const petsRef = useRef<any[]>([]);
  useEffect(() => { petsRef.current = pets; }, [pets]);

  // Heurística sem perda: mesmo motor nos dois sentidos (texto + distância).
  // O embedding visual (85%) continua no submit; aqui o realtime alerta na hora.
  const isPotentialMatch = (lost: any, found: any) => {
    if (!lost?.location || !found?.location) return false;
    if (lost.especie && found.especie && lost.especie !== found.especie) return false;
    const lb = (lost.breed || '').toLowerCase(), fb = (found.breed || '').toLowerCase();
    const generic = (b: string) => !b || b.includes('srd') || b.includes('não sei') || b.includes('nao sei');
    if (!generic(lb) && !generic(fb) && lb !== fb) return false;
    const dLat = (lost.location.lat || 0) - (found.location.lat || 0);
    const dLng = (lost.location.lng || 0) - (found.location.lng || 0);
    const km = Math.sqrt(dLat * dLat + dLng * dLng) * 111;
    return km <= 15;
  };

  useEffect(() => {
    loadPets();

    // Inscrição Real-time: recarrega + alerta o tutor na hora (motor nos dois sentidos).
    const channel = supabase
      .channel('pets-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pets' }, (payload: any) => {
        loadPets();
        const fresh = payload?.new;
        if (payload?.eventType === 'INSERT' && fresh && ['found', 'spotted', 'rescued'].includes(fresh.type)) {
          const foundPet = mapDbPet(fresh);
          const lostMatch = (petsRef.current || []).find((p) => p.status === 'lost' && isPotentialMatch(p, foundPet));
          if (lostMatch) {
            setMatchInfo({ tutor: lostMatch, encontrado: foundPet });
            addNotification({
              title: 'Possível correspondência! 🐾',
              message: `Um pet parecido com ${lostMatch.name} foi avistado. Ver no mapa?`,
              type: 'match',
              duration: 9000,
            });
            setTimeout(() => setShowSinalDeLuz(true), 1200);
          }
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Monitorar Autenticação Real do Supabase
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        const user = session.user;
        setCurrentUser({
          id: user.id,
          full_name: user.user_metadata.full_name || 'Herói Anônimo',
          email: user.email,
          avatar_url: user.user_metadata.avatar_url,
          points: 150 
        });
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        const user = session.user;
        setCurrentUser({
          id: user.id,
          full_name: user.user_metadata.full_name || 'Herói Anônimo',
          email: user.email,
          avatar_url: user.user_metadata.avatar_url,
          points: 150
        });
      } else {
        setCurrentUser(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // --- HANDLERS ---
  const handleActionSuccess = () => {
    loadPets(); // Recarrega a vitrine após qualquer ação (Cadastro, Resgate, etc)
  };

  const handleLoginSuccess = (user: any) => {
    setCurrentUser(user);
    setShowAuth(false);
    setIsGuestMode(false);
    addNotification({ 
      title: `Olá, ${user.full_name.split(' ')[0]}!`, 
      message: 'Sua identidade foi validada com sucesso.', 
      type: 'success' 
    });
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setIsGuestMode(false);
    setView('home');
  };

  const handleGuestEntry = () => {
    setIsGuestMode(true);
    setShowAuth(false);
    addNotification({ 
      title: 'Modo Convidado', 
      message: 'Você está explorando como visitante.', 
      type: 'info' 
    });
  };

  // --- FLUXO FOTO-PRIMEIRO ---
  const openPhotoGate = (flow: PhotoGateFlow) => {
    setPrefillPhotos([]);
    setPrefillAi(undefined);
    setGateResult(null);
    setIsPublishingQuick(false);
    setPhotoGateFlow(flow);
    setIsAnalyzingPhoto(false);
    setPhotoGateOpen(true);
  };

  const handleGateFiles = async (files: File[]) => {
    setIsAnalyzingPhoto(true);
    try {
      const ai = await prefillFromPhoto(files);
      setPrefillPhotos(files);
      setPrefillAi(ai);
      setGateResult({ photos: files, ai });
    } catch {
      setPrefillPhotos(files);
      setGateResult({ photos: files });
    } finally {
      setIsAnalyzingPhoto(false);
      // Mantém o gate aberto na tela de resultado (Publicar rápido x Completar detalhes)
    }
  };

  const handleCompleteDetails = () => {
    setPhotoGateOpen(false);
    if (photoGateFlow === 'found') setShowFoundModal(true);
    else if (photoGateFlow === 'lost') setShowLostModal(true);
    else setShowAdoptModal(true);
  };

  const handleQuickPublish = async () => {
    if (!gateResult?.photos?.length) return;
    setIsPublishingQuick(true);
    try {
      let lat = 0, lng = 0, address = '';
      try {
        const pos: GeolocationPosition = await new Promise((res, rej) =>
          navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: true, timeout: 8000 })
        );
        lat = pos.coords.latitude; lng = pos.coords.longitude;
        address = await handleGpsAddr(lat, lng);
      } catch { /* publica mesmo sem GPS */ }
      const ai = gateResult.ai;
      // O banco só aceita type lost/found/adopt: avistado vai como 'found'
      // (a vitrine deriva spotted/rescued do nome/shelter_details).
      const type = photoGateFlow === 'lost' ? 'lost' : photoGateFlow === 'adopt' ? 'adopt' : 'found';
      const name = photoGateFlow === 'lost' ? 'Pet Perdido' : photoGateFlow === 'adopt' ? 'Pet para adoção' : 'Pet Avistado';
      const res: any = await PetService.create({
        owner_id: currentUser?.id || '00000000-0000-0000-0000-000000000000',
        type: type as any,
        name,
        breed: ai?.raca || '',
        species: (ai?.especie || 'outro') as any,
        description: ai?.cores?.length ? `Cores identificadas: ${ai.cores.join(', ')}` : 'Publicação rápida via foto.',
        location: { lat, lng, address },
        status: 'active',
      }, gateResult.photos);
      await loadPets();
      const created = mapDbPet(res?.data?.[0] ?? { id: `tmp-${Date.now()}`, type, name, breed: ai?.raca || '', species: ai?.especie || 'outro', description: '', images: [], location: { lat, lng, address }, status: 'active' });

      // Match em background: IA (vetor) com fallback heurístico — publica primeiro, avisa depois.
      if (type !== 'adopt') {
        const isLostPub = type === 'lost';
        const wanted = isLostPub ? ['spotted', 'rescued', 'found'] : ['lost'];
        let matchList: any[] = [];
        try {
          if (res?.embedding) {
            matchList = (await PetService.findMatches(res.embedding, lat, lng, 0.85, isLostPub ? 'found' : 'lost')).map(mapDbPet);
          }
        } catch { /* cai no heurístico */ }
        if (matchList.length === 0) {
          matchList = petsRef.current
            .filter((p) => wanted.includes(p.status) && p.id !== created.id)
            .filter((p) => (isLostPub ? isPotentialMatch(created, p) : isPotentialMatch(p, created)))
            .slice(0, 3);
        }
        if (matchList.length > 0) {
          const other = matchList[0];
          setMatchInfo(isLostPub ? { tutor: created, encontrado: other } : { tutor: other, encontrado: created });
          addNotification({
            title: isLostPub ? 'Possível correspondência! 🐾' : 'Possível tutor encontrado! 🐾',
            message: isLostPub
              ? `Um pet parecido com ${created.name} foi avistado. Ver?`
              : `${other.name} está sendo procurado. Ver?`,
            type: 'match',
            duration: 9000,
          });
          setTimeout(() => setShowSinalDeLuz(true), 1200);
        } else {
          addNotification({ title: 'Publicado!', message: 'Avistamento registrado. Você pode completar os detalhes quando quiser.', type: 'success' });
        }
      } else {
        addNotification({ title: 'Publicado!', message: 'Perfil de adoção criado com sucesso.', type: 'success' });
      }
      setPhotoGateOpen(false);
      setGateResult(null);
      setPrefillPhotos([]);
    } catch (err: any) {
      console.error('[quick-publish]', err);
      addNotification({ title: 'Erro', message: `Não foi possível publicar (${err?.message || 'tente completar os detalhes'}).`, type: 'info' });
    } finally {
      setIsPublishingQuick(false);
    }
  };

  return (
    <div className="min-h-screen text-[#1A1A1A] font-sans selection:bg-[#CC5833] selection:text-white" style={{ backgroundColor: THEME.bg }}>
      
      <AuthModal 
        isOpen={showAuth} 
        onClose={() => setShowAuth(false)} 
        onLoginSuccess={handleLoginSuccess} 
        onGuestSuccess={handleGuestEntry}
      />
      <NotificationToast notifications={notifications} removeNotification={removeNotification} />
      
      {/* Botão flutuante de Simulação (DEBUG) */}
      {/* BOTÃO PULSE LAB (CRITÉRIO JOBS: MAIS ORGÂNICO) */}
      <button 
        onClick={() => setShowSimPanel(!showSimPanel)}
        className="fixed bottom-6 left-6 z-[150] w-12 h-12 bg-gradient-to-br from-[#2E4036] to-[#405c4d] text-white rounded-full flex items-center justify-center shadow-[0_8px_30px_rgb(46,64,54,0.3)] hover:scale-110 active:scale-95 transition-all group"
      >
        <div className="relative">
          <Zap size={20} className={showSimPanel ? 'text-[#CC5833]' : 'text-white'} />
          <span className="absolute -top-1 -right-1 flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#CC5833] opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-[#CC5833]"></span>
          </span>
        </div>
      </button>

      {/* PAINEL DE SIMULAÇÃO (PULSE HUB) */}
      <AnimatePresence>
        {showSimPanel && (
          <motion.div 
            initial={{ opacity: 0, y: 20, x: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, x: -10, scale: 0.95 }}
            className="fixed bottom-20 left-6 z-[150] w-[280px] bg-white/90 backdrop-blur-xl rounded-[2.5rem] shadow-[0_20px_50px_rgba(0,0,0,0.15)] border border-white/50 p-7 space-y-4"
          >
            <div className="flex items-center justify-between mb-4">
               <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-[#2E4036]/40">
                Pulse Hub
              </h3>
              <Zap size={14} className="text-[#CC5833]" />
            </div>
            
            <button 
              onClick={() => {
                addNotification({ title: 'Novo Registro', message: 'Você reportou: Tobias está perdido. Buscando Matches...', type: 'info' });
                setShowSimPanel(false);
              }}
              className="w-full py-3 px-4 rounded-xl bg-[#F2F0E9] text-[10px] font-bold text-left hover:bg-[#CC5833] hover:text-white transition-all uppercase tracking-tight"
            >
              1. Simular Perdi meu Pet
            </button>

            <button 
              onClick={() => {
                addNotification({ title: 'Ação Heroica', message: 'Obrigado! Reportamos que você deixou o Corgi na ONG Paws.', type: 'success' });
                setShowSimPanel(false);
              }}
              className="w-full py-3 px-4 rounded-xl bg-[#F2F0E9] text-[10px] font-bold text-left hover:bg-[#06D6A0] hover:text-[#2E4036] transition-all uppercase tracking-tight"
            >
              2. Simular Achei um Pet (ONG)
            </button>

            <button 
              onClick={() => {
                // Pegar os dois primeiros pets para simular (como solicitado pelo usuário)
                const petTutor = pets.length > 0 ? pets[0] : MOCK_PETS[0];
                const petEncontrado = pets.length > 1 ? pets[1] : MOCK_PETS[1];
                
                setMatchInfo({ 
                  tutor: petTutor, 
                  encontrado: petEncontrado 
                });
                
                addNotification({ 
                  title: 'SINAL DE LUZ! 🚨', 
                  message: `Detectamos uma conexão de esperança para o ${petTutor.name}!`, 
                  type: 'match', 
                  duration: 8000 
                });
                
                setShowSimPanel(false);
                setTimeout(() => setShowSinalDeLuz(true), 1000);
              }}
              className="w-full py-3 px-4 rounded-xl bg-[#CC5833] text-[10px] font-bold text-left text-white shadow-lg shadow-[#CC5833]/20 hover:scale-[1.02] transition-all uppercase tracking-tight"
            >
              3. Simular Sinal de Luz (Match)
            </button>

            <button 
              onClick={() => {
                addNotification({ title: 'Radar Ativo', message: 'Um Golden Retriever para adoção acaba de ser listado!', type: 'match' });
                setShowSimPanel(false);
              }}
              className="w-full py-4 px-4 rounded-2xl bg-[#2E4036] text-[10px] font-bold text-left text-white hover:-translate-y-1 transition-all uppercase tracking-tight"
            >
              4. Simular Notificação Radar
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <LostPetModal isOpen={showLostModal} onClose={() => { setShowLostModal(false); setPrefillPhotos([]); }} onSuccess={handleActionSuccess} userId={currentUser?.id} initialPhotos={prefillPhotos} />
      <FoundPetModal isOpen={showFoundModal} onClose={() => { setShowFoundModal(false); setPrefillPhotos([]); }} onSuccess={handleActionSuccess} userId={currentUser?.id} initialPhotos={prefillPhotos} initialAi={prefillAi} />
      <AdoptPetModal isOpen={showAdoptModal} onClose={() => { setShowAdoptModal(false); setPrefillPhotos([]); }} onSuccess={handleActionSuccess} userId={currentUser?.id} initialPhotos={prefillPhotos} />
      <PhotoFirstGate isOpen={photoGateOpen} flow={photoGateFlow} isAnalyzing={isAnalyzingPhoto} result={gateResult} isPublishing={isPublishingQuick} onClose={() => setPhotoGateOpen(false)} onFiles={handleGateFiles} onCompleteDetails={handleCompleteDetails} onQuickPublish={handleQuickPublish} />

      <AnimatePresence>
        {showReunionMap && selectedPet && (
          <ReunionMap pet={selectedPet} onClose={() => setShowReunionMap(false)} />
        )}
      </AnimatePresence>

      <SinalDeLuzOverlay 
        isOpen={showSinalDeLuz}
        onClose={() => setShowSinalDeLuz(false)}
        onConfirm={() => {
          setShowSinalDeLuz(false);
          if (matchInfo) {
            setSelectedPet(matchInfo.encontrado);
            setTimeout(() => setShowReunionMap(true), 600);
          }
        }}
        onReject={() => {
          if (matchInfo) dismissMatch(matchInfo.tutor.id, matchInfo.encontrado.id);
          setShowSinalDeLuz(false);
        }}
        petTutor={matchInfo?.tutor || { name: 'Seu Pet', img: '' }}
        petEncontrado={matchInfo?.encontrado || { name: 'Pet Avistado', img: '', loc: '' }}
      />

      {/* NAVBAR */}
      <nav className={`fixed top-6 left-1/2 -translate-x-1/2 z-50 transition-all duration-500 flex items-center justify-between px-6 py-3 rounded-full border border-white/20 shadow-2xl ${isScrolled ? 'w-[90%] md:w-[600px]' : 'w-[95%] md:w-[800px]'} `} style={{ backgroundColor: THEME.glass, backdropFilter: 'blur(16px)' }}>
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => { setView('home'); setSelectedPet(null); }}>
          <div className="w-8 h-8 rounded-full bg-[#2E4036] flex items-center justify-center">
            <Heart size={16} color="white" fill="white" />
          </div>
          <span className="font-bold tracking-tighter text-lg hidden sm:block">Patas em Casa</span>
        </div>
        
        <div className="flex items-center gap-4 sm:gap-8 text-sm font-bold opacity-60">
          <button onClick={() => { setView('explore'); setIsMapView(false); setSelectedPet(null); }} className={`hover:opacity-100 transition-opacity flex items-center gap-2 ${view === 'explore' && !isMapView ? 'text-[#CC5833] opacity-100' : ''}`}>
             <LayoutGrid size={16} /> <span className="hidden min-[420px]:inline">Explorar</span>
          </button>
          <button onClick={() => { setView('explore'); setIsMapView(true); setSelectedPet(null); }} className={`hover:opacity-100 transition-opacity flex items-center gap-2 ${view === 'explore' && isMapView ? 'text-[#CC5833] opacity-100' : ''}`}>
             <MapIcon size={16} /> <span className="hidden min-[420px]:inline">Mapa</span>
          </button>
        </div>

        <div className="flex items-center gap-4">
          {!isLoggedIn ? (
            <button 
              onClick={() => setShowAuth(true)} 
              className="flex items-center gap-2 pl-2 pr-4 py-1.5 rounded-full bg-[#F2F0E9] border border-black/5 hover:bg-white shadow-sm transition-all group"
            >
              <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center text-[#CC5833] shadow-sm group-hover:scale-105 transition-transform">
                <User size={14} />
              </div>
              <span className="text-[10px] font-black uppercase text-[#1A1A1A] tracking-wider">
                {isGuestMode ? 'Convidado' : 'Entrar'}
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-2 animate-in fade-in slide-in-from-right-4 duration-500">
              <button 
                onClick={() => setView('profile')} 
                className="flex items-center gap-3 pl-2 pr-4 py-1.5 rounded-full bg-white border border-[#2E4036]/5 hover:shadow-xl transition-all group"
              >
                <div className="relative">
                  {currentUser.avatar_url ? (
                    <img src={currentUser.avatar_url} className="w-8 h-8 rounded-full object-cover shadow-sm ring-2 ring-white" alt="" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#2E4036] flex items-center justify-center text-white text-[10px] font-bold ring-2 ring-white">
                      {currentUser.full_name.charAt(0)}
                    </div>
                  )}
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-[#06D6A0] border-2 border-white rounded-full"></span>
                </div>
                <div className="flex flex-col text-left">
                  <span className="text-[10px] font-black uppercase text-[#2E4036] leading-none mb-1 truncate max-w-[70px]">
                    {currentUser.full_name.split(' ')[0]}
                  </span>
                  <span className="text-[9px] font-bold text-[#CC5833] leading-none">
                    {currentUser.points} pts
                  </span>
                </div>
              </button>
              
              <button 
                onClick={handleLogout}
                className="w-10 h-10 rounded-full bg-[#F2F0E9] flex items-center justify-center text-[#2E4036]/40 hover:bg-red-50 hover:text-red-500 transition-all group"
                title="Sair"
              >
                <LogOut size={16} className="group-hover:scale-110 transition-transform" />
              </button>
            </div>
          )}
        </div>
      </nav>

      {/* CONTEÚDO PRINCIPAL */}
      <main className="pt-44 pb-20 px-6">
        
        {view === 'home' && (
          <header className="text-center max-w-4xl mx-auto animate-in fade-in slide-in-from-top-4 duration-1000">
            <h1 className="text-5xl md:text-[7rem] font-bold tracking-tighter leading-[0.85] mb-6">
              Conectando histórias <br />
              <span className="italic font-serif font-light text-[#CC5833]">até o reencontro.</span>
            </h1>
            <p className="text-sm md:text-base font-medium opacity-50 max-w-xl mx-auto mb-12 leading-relaxed">
              Um simples gesto pode mudar tudo. O próximo avistamento pode ser o início de um grande reencontro.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-4xl mx-auto px-4 mt-8">
              <button 
                onClick={() => openPhotoGate('lost')} 
                className="group flex flex-row sm:flex-col items-center sm:justify-center gap-4 p-5 sm:p-8 rounded-[2rem] sm:rounded-[3rem] bg-[#2E4036] text-white transition-all hover:scale-[1.02] active:scale-95 shadow-2xl text-left sm:text-center"
              >
                <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-full bg-white/10 flex items-center justify-center group-hover:bg-[#CC5833] transition-colors">
                  <ArrowRight size={24} />
                </div>
                <span className="flex-1">
                  <span className="block text-lg sm:text-xl font-black tracking-tight">Perdi meu Pet</span>
                  <span className="block text-xs font-medium opacity-60 mt-1 leading-relaxed">Avise a comunidade e comece a procurar seu companheiro.</span>
                </span>
                <ChevronRight size={20} className="sm:hidden opacity-40 shrink-0" />
              </button>

              <button 
                onClick={() => openPhotoGate('found')} 
                className="group flex flex-row sm:flex-col items-center sm:justify-center gap-4 p-5 sm:p-8 rounded-[2rem] sm:rounded-[3rem] bg-white border-2 border-black/5 text-[#2E4036] transition-all hover:scale-[1.02] active:scale-95 shadow-xl text-left sm:text-center"
              >
                <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-full bg-[#F2F0E9] flex items-center justify-center group-hover:bg-[#06D6A0]/20 transition-colors">
                  <Camera size={24} />
                </div>
                <span className="flex-1">
                  <span className="block text-lg sm:text-xl font-black tracking-tight">Encontrei um Pet</span>
                  <span className="block text-xs font-medium opacity-60 mt-1 leading-relaxed">Fotografe. Nós fazemos o resto.</span>
                </span>
                <ChevronRight size={20} className="sm:hidden opacity-40 shrink-0" />
              </button>

              <button 
                onClick={() => openPhotoGate('adopt')} 
                className="group flex flex-row sm:flex-col items-center sm:justify-center gap-4 p-5 sm:p-8 rounded-[2rem] sm:rounded-[3rem] bg-white border-2 border-[#CC5833]/20 text-[#CC5833] transition-all hover:scale-[1.02] active:scale-95 shadow-xl text-left sm:text-center"
              >
                <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-full bg-[#CC5833]/10 flex items-center justify-center group-hover:bg-[#CC5833] group-hover:text-white transition-colors">
                  <Heart size={24} />
                </div>
                <span className="flex-1">
                  <span className="block text-lg sm:text-xl font-black tracking-tight">Quero Adotar</span>
                  <span className="block text-xs font-medium opacity-60 mt-1 leading-relaxed">Encontre um novo amigo para a sua vida.</span>
                </span>
                <ChevronRight size={20} className="sm:hidden opacity-40 shrink-0" />
              </button>
            </div>
            {/* Acesso secundário permanente — sem modal bloqueante (doc: começar agora, conta depois) */}
            {!isLoggedIn && (
              <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 text-sm">
                {!isGuestMode ? (
                  <>
                    <button
                      onClick={() => setShowAuth(true)}
                      className="px-6 py-3 rounded-full bg-white border border-black/10 font-bold shadow-sm hover:shadow-md transition-all"
                    >
                      Entrar / Criar conta
                    </button>
                    <button
                      onClick={handleGuestEntry}
                      className="px-6 py-3 rounded-full font-bold opacity-60 hover:opacity-100 transition-all"
                    >
                      Continuar como convidado
                    </button>
                  </>
                ) : (
                  <p className="opacity-60 font-medium">
                    Você está como visitante. <button onClick={() => setShowAuth(true)} className="font-bold text-[#CC5833] hover:underline">Criar conta</button> para salvar histórico e receber alertas.
                  </p>
                )}
              </div>
            )}
          </header>
        )}

        {view === 'home' && <HeroesCarousel />}

        {/* EXPLORAR */}
        {view === 'explore' && !selectedPet && (
          <div className="max-w-7xl mx-auto animate-in fade-in duration-700">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 gap-6">
              <div>
                <h2 className="text-6xl font-black tracking-tighter mb-2">Explorar</h2>
                <p className="text-sm font-medium opacity-40 uppercase tracking-widest italic">A comunidade em ação</p>
              </div>
              <div className="flex flex-col items-end gap-5">
                {/* Toggle Grid/Map */}
                <div className="flex p-1 bg-white rounded-2xl border border-black/5 shadow-sm">
                   <button 
                     onClick={() => setIsMapView(false)}
                     className={`px-4 py-2 rounded-xl flex items-center gap-2 text-[10px] font-black uppercase transition-all ${!isMapView ? 'bg-[#2E4036] text-white' : 'opacity-40 hover:opacity-100'}`}
                   >
                     <LayoutGrid size={14} /> Galeria
                   </button>
                   <button 
                     onClick={() => setIsMapView(true)}
                     className={`px-4 py-2 rounded-xl flex items-center gap-2 text-[10px] font-black uppercase transition-all ${isMapView ? 'bg-[#2E4036] text-white' : 'opacity-40 hover:opacity-100'}`}
                   >
                     <MapIcon size={14} /> Mapa
                   </button>
                </div>

                <div className="flex flex-col items-end gap-3">
                   <div className="flex gap-2 bg-white p-1.5 rounded-2xl border border-black/5 shadow-sm overflow-x-auto">
                      {[
                        { id: 'all', label: 'Tudo' },
                        { id: 'lost', label: 'Perdidos' },
                        { id: 'spotted', label: 'Avistados' },
                        { id: 'rescued', label: 'Resgatados' },
                        { id: 'reunited', label: 'Reencontrados 🎉' },
                        { id: 'adopt', label: 'Adoção' }
                      ].map(s => (
                        <button key={s.id} onClick={() => setFilter(s.id)} className={`px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest whitespace-nowrap transition-all ${filter === s.id ? 'bg-[#2E4036] text-white shadow-lg' : 'opacity-40 hover:opacity-100'}`}>
                          {s.label}
                        </button>
                      ))}
                   </div>
                   <div className="flex gap-2">
                     <button onClick={() => setFilterEspecie('all')} className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${filterEspecie === 'all' ? 'bg-[#CC5833]/10 text-[#CC5833] border border-[#CC5833]/20' : 'bg-white border border-black/10 opacity-60 hover:opacity-100'}`}>🐾 Todos</button>
                     <button onClick={() => setFilterEspecie('cao')} className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${filterEspecie === 'cao' ? 'bg-[#CC5833]/10 text-[#CC5833] border border-[#CC5833]/20' : 'bg-white border border-black/10 opacity-60 hover:opacity-100'}`}>🐶 Cães</button>
                     <button onClick={() => setFilterEspecie('gato')} className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${filterEspecie === 'gato' ? 'bg-[#CC5833]/10 text-[#CC5833] border border-[#CC5833]/20' : 'bg-white border border-black/10 opacity-60 hover:opacity-100'}`}>🐱 Gatos</button>
                   </div>
                </div>
              </div>
            </div>
            
            {!isMapView ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                {pets
                  .filter(p => filter === 'all' || p.status === filter)
                  .filter(p => filterEspecie === 'all' || p.especie === filterEspecie)
                  .map(pet => (
                  <div key={pet.id} onClick={() => setSelectedPet(pet)} className="group bg-white rounded-[3rem] overflow-hidden border border-black/5 cursor-pointer shadow-sm hover:shadow-2xl transition-all duration-500 hover:-translate-y-2 relative flex flex-col">
                    
                    {/* Pílulas de Status */}
                    <div className="absolute top-5 left-5 z-10 flex flex-col gap-1.5 items-start">
                      {pet.status === 'reunited' && (
                        <span className="px-3 py-1 bg-[#10B981] text-white text-[9px] font-black tracking-widest uppercase rounded-lg shadow-xl flex items-center gap-1 animate-pulse">
                          🎉 Reencontrado (Final Feliz)
                        </span>
                      )}
                      {pet.status === 'lost' && (
                        <span className="px-3 py-1 bg-[#EF4444] text-white text-[9px] font-black tracking-widest uppercase rounded-lg shadow-xl">
                          Pet Perdido
                        </span>
                      )}
                      {(pet.status === 'spotted' || pet.status === 'found') && (
                        <span className="px-3 py-1 bg-[#F59E0B] text-white text-[9px] font-black tracking-widest uppercase rounded-lg shadow-xl">
                          Pet Avistado
                        </span>
                      )}
                      {pet.status === 'rescued' && (
                        <span className="px-3 py-1 bg-[#0EA5E9] text-white text-[9px] font-black tracking-widest uppercase rounded-lg shadow-xl">
                          Pet Resgatado (Com Herói)
                        </span>
                      )}
                      {pet.status === 'adopt' && (
                        <span className="px-3 py-1 bg-[#CC5833] text-white text-[9px] font-black tracking-widest uppercase rounded-lg shadow-xl">
                          Para Adoção
                        </span>
                      )}
                      
                      {/* Selo Mágico: Sinal de Luz (Match Detectado) */}
                      {(pet.status === 'spotted' || pet.status === 'rescued' || pet.status === 'found') && (
                        <motion.div 
                          animate={{ opacity: [0.5, 1, 0.5] }}
                          transition={{ duration: 2, repeat: Infinity }}
                          className="px-3 py-1 bg-gradient-to-r from-[#CC5833] to-[#ef4444] text-white text-[9px] font-black tracking-widest uppercase rounded-lg shadow-[0_0_20px_rgba(204,88,51,0.5)] flex items-center gap-1.5"
                        >
                          <Sparkles size={10} /> Sinal de Luz
                        </motion.div>
                      )}

                      {pet.tagImg && (
                        <span className="px-3 py-1 bg-white/95 backdrop-blur text-[#2E4036] text-[9px] font-black tracking-widest uppercase rounded-lg shadow-md border border-[#06D6A0] flex items-center gap-1">
                          🏷️ Plaquinha
                        </span>
                      )}

                      <span className="px-2 py-1 bg-white/95 backdrop-blur text-[#2E4036]/60 text-[8px] font-black uppercase tracking-tighter rounded-md shadow-sm border border-black/5">Há {pet.time}</span>
                    </div>

                    <div className="h-72 overflow-hidden relative">
                      <img src={pet.img} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" alt={pet.name} />
                      {/* Hover reveal bottom */}
                      <div className="absolute opacity-0 group-hover:opacity-100 bottom-0 left-0 w-full p-4 bg-gradient-to-t from-black/80 to-transparent translate-y-4 group-hover:translate-y-0 transition-all duration-300">
                        <p className="text-white text-xs font-bold flex items-center gap-1"><MapPin size={12}/> {pet.loc}</p>
                      </div>
                    </div>
                    <div className="p-8 pt-6 flex-1 flex flex-col">
                      <div className="flex items-center justify-between mb-1">
                        <h4 className="text-2xl font-black tracking-tight text-[#2E4036]">{pet.name}</h4>
                        <span className="text-[#CC5833] opacity-60"><PawPrint size={18} /></span>
                      </div>
                      <p className="text-xs font-bold uppercase tracking-wider opacity-40 mb-3">{pet.breed}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <MapHeroCarousel
                pets={pets
                  .filter(p => filter === 'all' || p.status === filter)
                  .filter(p => filterEspecie === 'all' || p.especie === filterEspecie)}
                onPick={(pet) => { setSelectedPet(pet); setShowReunionMap(true); }}
              />
            )}
          </div>
        )}

        {/* DETALHE DO PET */}
        {selectedPet && (
          <div className="max-w-5xl mx-auto animate-in fade-in slide-in-from-bottom-8 duration-700">
            <button onClick={() => setSelectedPet(null)} className="mb-6 flex items-center gap-2 text-sm font-bold opacity-50 hover:opacity-100 transition-opacity bg-white/50 px-4 py-2 rounded-full w-fit">
              <ArrowRight size={16} className="rotate-180" /> Voltar para Explorar
            </button>
            
            <div className="bg-white rounded-[3rem] overflow-hidden shadow-2xl flex flex-col md:flex-row">
              {/* Imagem Cover */}
              <div className="md:w-1/2 h-[320px] md:h-[600px] relative">
                <img src={activeDetailImg || selectedPet.img} alt={selectedPet.name} className="w-full h-full object-cover transition-all duration-300" />
                <div className="absolute top-6 left-6 flex flex-col gap-2">
                    {selectedPet.status === 'reunited' && <span className="px-4 py-2 bg-[#10B981] text-white text-[10px] font-black tracking-widest uppercase rounded-full shadow-lg">🎉 PET REENCONTRADO (FINAL FELIZ)</span>}
                    {selectedPet.status === 'lost' && <span className="px-4 py-2 bg-red-500 text-white text-[10px] font-black tracking-widest uppercase rounded-full shadow-lg">PET PERDIDO</span>}
                    {(selectedPet.status === 'spotted' || selectedPet.status === 'found') && <span className="px-4 py-2 bg-[#F59E0B] text-white text-[10px] font-black tracking-widest uppercase rounded-full shadow-lg">PET AVISTADO NA RUA</span>}
                    {selectedPet.status === 'rescued' && <span className="px-4 py-2 bg-[#0EA5E9] text-white text-[10px] font-black tracking-widest uppercase rounded-full shadow-lg">PET RESGATADO (COM HERÓI)</span>}
                    {selectedPet.status === 'adopt' && <span className="px-4 py-2 bg-[#CC5833] text-white text-[10px] font-black tracking-widest uppercase rounded-full shadow-lg">PARA ADOÇÃO</span>}
                    {selectedPet.tagImg && <span className="px-4 py-2 bg-white/95 text-[#2E4036] text-[10px] font-black tracking-widest uppercase rounded-full shadow-lg border border-[#06D6A0]">🏷️ FOTO DA PLAQUINHA ANEXADA</span>}
                </div>

                {/* Galeria de Fotos (Pet + Plaquinha) */}
                {selectedPet.images && selectedPet.images.length > 1 && (
                  <div className="absolute bottom-6 right-6 z-20 flex gap-2 bg-black/60 backdrop-blur-md p-2 rounded-2xl border border-white/20">
                    {selectedPet.images.map((imgUrl: string, idx: number) => {
                      const isTag = idx === selectedPet.images.length - 1 && selectedPet.images.length > 1;
                      const isCurrent = (activeDetailImg || selectedPet.img) === imgUrl;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setActiveDetailImg(imgUrl)}
                          className={`relative w-14 h-14 rounded-xl overflow-hidden border-2 transition-all ${isCurrent ? 'border-[#06D6A0] scale-105 shadow-lg' : 'border-white/40 opacity-70 hover:opacity-100'}`}
                          title={isTag ? "Ver foto da plaquinha" : `Ver foto do pet ${idx+1}`}
                        >
                          <img src={imgUrl} className="w-full h-full object-cover" alt={`Foto ${idx+1}`} />
                          <span className={`absolute bottom-0 inset-x-0 text-[7px] font-black text-center uppercase py-0.5 ${isTag ? 'bg-[#06D6A0] text-[#2E4036]' : 'bg-black/70 text-white'}`}>
                            {isTag ? 'Plaquinha' : `Foto ${idx+1}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="absolute bottom-0 left-0 w-full bg-gradient-to-t from-black/80 to-transparent p-10 pt-20 pointer-events-none">
                  <h2 className="text-6xl font-black text-white tracking-tighter mb-2">{selectedPet.name}</h2>
                  <p className="text-white/80 text-xl flex items-center gap-2"><MapPin size={20}/> {selectedPet.loc}</p>
                </div>
              </div>
              
              {/* Info Column */}
              <div className="md:w-1/2 p-12 flex flex-col justify-between">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-widest text-[#CC5833] mb-4">Sobre {selectedPet.name}</h3>
                  <p className="text-lg text-[#2E4036]/70 leading-relaxed mb-8">{selectedPet.desc}</p>
                  
                  <div className="grid grid-cols-2 gap-4 mb-10">
                    <div className="p-4 rounded-2xl bg-[#F2F0E9]">
                      <p className="text-[10px] uppercase font-bold opacity-40 mb-1">Raça</p>
                      <p className="font-black text-[#2E4036] truncate">{selectedPet.breed}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-[#F2F0E9]">
                      <p className="text-[10px] uppercase font-bold opacity-40 mb-1">Porte</p>
                      <p className="font-black text-[#2E4036]">{selectedPet.porte}</p>
                    </div>
                    <div className="p-4 rounded-2xl bg-[#F2F0E9]">
                      <p className="text-[10px] uppercase font-bold opacity-40 mb-1">Tempo</p>
                      <p className="font-black text-[#2E4036]">{selectedPet.time}</p>
                    </div>
                  </div>
                </div>

                {/* Call to Action */}
                <div>
                  {selectedPet.status === 'reunited' && (
                    <div className="p-5 rounded-[2rem] bg-[#10B981]/15 border border-[#10B981]/30 text-center">
                      <p className="text-base font-black text-[#10B981]">🎉 Pet Reencontrado com Sucesso!</p>
                      <p className="text-xs text-[#2E4036]/70 font-medium mt-1">Este pet já foi devolvido ao seu tutor amado.</p>
                    </div>
                  )}
                  {selectedPet.status === 'lost' && (
                    <button 
                      onClick={() => setShowReunionMap(true)}
                      className="w-full py-5 rounded-[2rem] bg-red-500 text-white font-black text-lg shadow-xl shadow-red-500/20 hover:scale-[1.02] transition-transform"
                    >
                      🟢 Eu vi este pet!
                    </button>
                  )}
                  {(selectedPet.status === 'spotted' || selectedPet.status === 'rescued' || selectedPet.status === 'found') && (
                    <button 
                      onClick={() => {
                        const meuPet = pets.find(p => p.status === 'lost') || pets[0];
                        setMatchInfo({ tutor: meuPet, encontrado: selectedPet });
                        setShowSinalDeLuz(true);
                      }}
                      className="w-full py-5 rounded-[2rem] bg-[#06D6A0] text-[#2E4036] font-black text-lg shadow-xl shadow-[#06D6A0]/20 hover:scale-[1.02] transition-transform"
                    >
                      {selectedPet.status === 'rescued' ? '🤝 Falar com o Herói (Pet Resgatado)' : '⚡ Esse pet é meu!'}
                    </button>
                  )}
                  {selectedPet.status === 'adopt' && (
                    <button className="w-full py-5 rounded-[2rem] bg-[#CC5833] text-white font-black text-lg shadow-xl shadow-[#CC5833]/20 hover:scale-[1.02] transition-transform flex items-center justify-center gap-2">
                      <Heart fill="white" size={20} /> Quero Adotar
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PERFIL DO USUÁRIO */}
        {view === 'profile' && isLoggedIn && (
          <div className="max-w-6xl mx-auto animate-in fade-in duration-500">
            <div className="flex flex-col lg:flex-row gap-8">
              
              {/* Coluna Esquerda: Status do Herói */}
              <div className="lg:w-1/3 bg-white rounded-[3rem] p-10 shadow-xl border border-black/5 h-fit relative">
                <button 
                   onClick={handleLogout} 
                  className="absolute top-6 right-6 p-4 rounded-full bg-[#F2F0E9] text-[#2E4036] hover:bg-[#E8E4DD] transition-colors shadow-sm"
                  title="Sair"
                >
                  <LogOut size={16} />
                </button>

                <div className="flex flex-col items-center text-center mt-4">
                  <div className="w-32 h-32 rounded-[2rem] bg-[#2E4036] flex items-center justify-center text-white mb-6 shadow-xl shadow-[#2E4036]/20 overflow-hidden">
                    {currentUser.avatar_url ? (
                      <img src={currentUser.avatar_url} className="w-full h-full object-cover" alt="" />
                    ) : (
                      <User size={50} />
                    )}
                  </div>
                  <h2 className="text-3xl font-black mb-2 tracking-tight text-[#1A1A1A]">{currentUser.full_name}</h2>
                  <p className="text-xs font-bold opacity-40 uppercase tracking-widest mb-8">Membro desde 2024</p>
                  
                  <div className="w-full space-y-3 mb-8">
                    <div className="flex justify-between items-center p-5 bg-[#F2F0E9] rounded-2xl">
                      <span className="text-xs font-bold uppercase tracking-widest flex items-center gap-2"><Award size={16} className="text-[#CC5833]" /> Nível</span>
                      <span className="font-black text-[#2E4036]">{Math.floor(currentUser.points / 200) + 1}</span>
                    </div>
                    <div className="flex justify-between items-center p-5 bg-[#F2F0E9] rounded-2xl">
                      <span className="text-xs font-bold uppercase tracking-widest flex items-center gap-2"><PawPrint size={16} className="text-[#CC5833]" /> Pontos</span>
                      <span className="font-black text-[#2E4036]">{currentUser.points}</span>
                    </div>
                    <div className="flex justify-between items-center p-5 bg-[#F2F0E9] rounded-2xl">
                      <span className="text-xs font-bold uppercase tracking-widest flex items-center gap-2"><Heart size={16} className="text-[#CC5833]" /> Ajudou</span>
                      <span className="font-black text-[#2E4036]">3 Famílias</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Coluna Direita: Dashboard */}
              <div className="lg:w-2/3 bg-white rounded-[3rem] shadow-xl border border-black/5 overflow-hidden flex flex-col">
                {/* Abas */}
                <div className="flex border-b border-black/5 p-4 gap-2 bg-[#F2F0E9]/50">
                  <button onClick={() => setProfileTab('alertas')} className={`flex-1 py-4 rounded-2xl text-xs font-black uppercase tracking-widest transition-all ${profileTab === 'alertas' ? 'bg-white shadow-sm text-[#CC5833]' : 'text-[#1A1A1A]/40 hover:bg-white/50'}`}>Meus Alertas</button>
                  <button onClick={() => setProfileTab('radar')} className={`flex-1 py-4 rounded-2xl text-xs font-black uppercase tracking-widest transition-all ${profileTab === 'radar' ? 'bg-white shadow-sm text-[#CC5833]' : 'text-[#1A1A1A]/40 hover:bg-white/50'}`}>Meu Radar</button>
                  <button onClick={() => setProfileTab('historico')} className={`flex-1 py-4 rounded-2xl text-xs font-black uppercase tracking-widest transition-all ${profileTab === 'historico' ? 'bg-white shadow-sm text-[#CC5833]' : 'text-[#1A1A1A]/40 hover:bg-white/50'}`}>Histórico</button>
                </div>

                {/* Conteúdo das Abas */}
                <div className="p-10 flex-1 bg-white">
                  
                  {/* ALERTAS — meus perdidos + possíveis reencontros do herói */}
                  {profileTab === 'alertas' && (
                    <div className="animate-in fade-in duration-500">
                      <h3 className="text-2xl font-black mb-6 text-[#2E4036]">Pets Cadastrados por Mim</h3>
                      {(() => {
                        const myLost = pets.filter((p) => p.status === 'lost' && getMyPetIds().includes(String(p.id)));
                        if (myLost.length === 0) {
                          return (
                            <div className="text-center py-8">
                              <div className="text-5xl mb-4">🐾</div>
                              <p className="font-bold text-[#2E4036] mb-2">Nenhum pet perdido cadastrado aqui</p>
                              <p className="text-xs opacity-50 mb-6">Cadastre e receba alertas automáticos de avistamentos.</p>
                              <button onClick={() => openPhotoGate('lost')} className="px-6 py-3 rounded-full bg-[#CC5833] text-white font-bold text-xs shadow-lg">
                                Cadastrar Perdi meu Pet
                              </button>
                            </div>
                          );
                        }
                        return (
                          <div className="space-y-6">
                            {myLost.map((mine) => {
                              const candidates = pets.filter(
                                (p) =>
                                  ['spotted', 'rescued', 'found'].includes(p.status) &&
                                  !dismissed.includes(`${mine.id}:${p.id}`) &&
                                  isPotentialMatch(mine, p)
                              );
                              return (
                                <div key={mine.id} className="border border-black/5 rounded-3xl p-6 shadow-sm gap-4">
                                  <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                                    <div className="flex items-center gap-6 text-center md:text-left">
                                      <img src={mine.img} className="w-20 h-20 rounded-2xl object-cover" alt={mine.name} />
                                      <div>
                                        <span className="px-3 py-1 bg-red-500 text-white rounded-full text-[9px] font-black uppercase tracking-widest mb-2 inline-block">Meu Pet Perdido</span>
                                        <h4 className="text-xl font-bold">{mine.name}</h4>
                                        <p className="text-xs opacity-50 font-bold uppercase mt-1">{mine.loc}</p>
                                      </div>
                                    </div>
                                    <button className="px-6 py-4 rounded-full bg-[#06D6A0] text-[#2E4036] font-bold text-xs shadow-lg shadow-[#06D6A0]/20 hover:scale-105 transition-transform flex items-center gap-2">
                                      <CheckCircle2 size={16} /> Marcar como Reencontrado
                                    </button>
                                  </div>

                                  {candidates.length > 0 ? (
                                    <div className="mt-5 pt-5 border-t border-black/5">
                                      <p className="text-[11px] font-black uppercase tracking-widest text-[#CC5833] mb-3">
                                        ⚡ {candidates.length} {candidates.length === 1 ? 'possível reencontro' : 'possíveis reencontros'} — é ele?
                                      </p>
                                      <div className="space-y-3">
                                        {candidates.map((c) => (
                                          <div key={c.id} className="flex flex-col sm:flex-row sm:items-center gap-3 bg-[#F2F0E9] p-3 rounded-2xl">
                                            <div className="flex items-center gap-3 flex-1">
                                              <img src={c.img} className="w-16 h-16 rounded-xl object-cover border-2 border-white shadow" alt={c.name} />
                                              <div>
                                                <p className="text-sm font-black text-[#2E4036]">Foto do herói • {c.name}</p>
                                                <p className="text-[11px] opacity-60 font-bold">{c.breed || 'Raça não identificada'} • {kmBetween(mine, c).toFixed(1)} km de você</p>
                                                <p className="text-[11px] opacity-50">{c.loc}</p>
                                              </div>
                                            </div>
                                            <div className="flex gap-2">
                                              <button
                                                onClick={() => dismissMatch(mine.id, c.id)}
                                                className="px-4 py-2.5 rounded-full bg-white text-xs font-bold opacity-60 hover:opacity-100 border border-black/10 transition-all"
                                              >
                                                Não é ele
                                              </button>
                                              <button
                                                onClick={() => {
                                                  setSelectedPet(c);
                                                  setMatchInfo({ tutor: mine, encontrado: c });
                                                  setShowReunionMap(true);
                                                  addNotification({ title: 'Rota gerada! 🗺️', message: `Traçando o caminho até ${c.name}. Boa sorte!`, type: 'success' });
                                                }}
                                                className="px-4 py-2.5 rounded-full bg-[#2E4036] text-white text-xs font-black shadow-lg hover:scale-105 transition-all"
                                              >
                                                É ele! Vamos lá →
                                              </button>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  ) : (
                                    <p className="mt-4 text-[11px] font-bold opacity-40 uppercase tracking-widest">
                                      Radar de olho — nenhum avistamento compatível por enquanto.
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* RADAR */}
                  {profileTab === 'radar' && (
                    <div className="animate-in fade-in duration-500">
                      <div className="flex justify-between items-end mb-6">
                        <h3 className="text-2xl font-black text-[#2E4036]">Radar de Adoção</h3>
                        <span className="px-4 py-1.5 bg-[#06D6A0]/20 text-[#2E4036] rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-[#06D6A0] animate-pulse"></span> Radar Ativo
                        </span>
                      </div>
                      
                      <div className="bg-[#F2F0E9] rounded-3xl p-8 mb-6">
                        <p className="text-sm font-bold opacity-60 mb-4 uppercase tracking-widest">Buscando por:</p>
                        <div className="flex flex-wrap gap-4">
                          <span className="px-5 py-2.5 bg-white rounded-xl text-sm font-bold shadow-sm">Espécie: <span className="text-[#CC5833]">Cachorro</span></span>
                          <span className="px-5 py-2.5 bg-white rounded-xl text-sm font-bold shadow-sm">Porte: <span className="text-[#CC5833]">Pequeno</span></span>
                        </div>
                      </div>
                      <p className="text-xs font-medium opacity-40 text-center leading-relaxed max-w-sm mx-auto">
                        Avisaremos no seu celular ou e-mail assim que um pet com estas características entrar para adoção.
                      </p>
                    </div>
                  )}

                  {/* HISTORICO */}
                  {profileTab === 'historico' && (
                    <div className="animate-in fade-in duration-500">
                      <h3 className="text-2xl font-black mb-6 text-[#2E4036]">Seu Legado de Herói</h3>
                      <div className="space-y-4">
                        <div className="flex gap-4 items-center p-5 rounded-2xl bg-white border border-black/5 shadow-sm">
                           <div className="w-12 h-12 rounded-xl bg-[#06D6A0]/20 flex items-center justify-center text-[#2E4036]"><CheckCircle2 size={20} /></div>
                           <div>
                             <p className="text-sm font-bold text-[#1A1A1A]">Você resgatou a Luna (Gato Siamês)</p>
                             <p className="text-[10px] uppercase opacity-50 font-bold mt-1 text-[#2E4036]">Há 1 mês</p>
                           </div>
                           <span className="ml-auto text-xs font-black text-[#CC5833] bg-[#CC5833]/10 px-3 py-1 rounded-full">+300 pts</span>
                        </div>
                        <div className="flex gap-4 items-center p-5 rounded-2xl bg-white border border-black/5 shadow-sm">
                           <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-600"><Share2 size={20} /></div>
                           <div>
                             <p className="text-sm font-bold text-[#1A1A1A]">Compartilhou o poster do Milo</p>
                             <p className="text-[10px] uppercase opacity-50 font-bold mt-1 text-[#2E4036]">Há 2 meses</p>
                           </div>
                           <span className="ml-auto text-xs font-black text-[#CC5833] bg-[#CC5833]/10 px-3 py-1 rounded-full">+50 pts</span>
                        </div>
                      </div>
                    </div>
                  )}

                </div>
              </div>
            </div>
          </div>
        )}



      </main>

      <footer className="py-20 text-center opacity-20 text-[10px] font-bold uppercase tracking-[0.5em]">
        Patas em Casa — O Reencontro começa aqui.
      </footer>
    </div>
  );
};

export default App;