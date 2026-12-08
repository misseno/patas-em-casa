import React, { useState, useEffect, useRef } from 'react';
import './index.css';
import { LostPetModal } from './components/LostPetModal';
import { FoundPetModal } from './components/FoundPetModal';
import { AuthModal } from './components/AuthModal';
import { ReunionMap } from './components/ReunionMap';
import { PhotoFirstGate, type PhotoGateFlow } from './components/PhotoFirstGate';
import { prefillFromPhoto, type AiPrefill } from './lib/petAiPrefill';
import { SinalDeLuzOverlay, type MatchCandidateItem } from './components/SinalDeLuzOverlay';
import { NotificationToast, type Notification } from './components/NotificationToast';
import { PetService, getMyPetIds, getMyFoundPetIds } from './lib/PetService';
import { distanceKm, reverseGeocode } from './lib/geocode';
import { GamerHudHeader } from './components/GamerHudHeader';
import { HeroActionLauncher } from './components/HeroActionLauncher';
import { RescueMissionCard } from './components/RescueMissionCard';
import { GameDockNav } from './components/GameDockNav';
import { supabase } from './lib/supabase';
import { 
  MapPin, 
  ArrowRight, 
  User,
  LogOut,
  CheckCircle2,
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
  return reverseGeocode(lat, lng);
}

// --- COMPONENTES AUXILIARES ---


const App: React.FC = () => {
  const [view, setView] = useState<'home' | 'alerts'>('home'); 
  const [selectedPet, setSelectedPet] = useState<any>(null);
  const [activeDetailImg, setActiveDetailImg] = useState<string | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [showLostModal, setShowLostModal] = useState(false);
  const [showFoundModal, setShowFoundModal] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [filter, setFilter] = useState('all');
  const [filterEspecie, setFilterEspecie] = useState('all');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showReunionMap, setShowReunionMap] = useState(false);
  const [pets, setPets] = useState<any[]>([]);
  const [showSinalDeLuz, setShowSinalDeLuz] = useState(false);
  const [matchInfo, setMatchInfo] = useState<{ tutor: any, encontrado: any, similarityPct?: number, candidates?: MatchCandidateItem[] } | null>(null);
  // Fluxo foto-primeiro
  const [photoGateOpen, setPhotoGateOpen] = useState(false);
  const [photoGateFlow, setPhotoGateFlow] = useState<PhotoGateFlow>('found');
  const [isAnalyzingPhoto, setIsAnalyzingPhoto] = useState(false);
  const [prefillPhotos, setPrefillPhotos] = useState<File[]>([]);
  const [prefillAi, setPrefillAi] = useState<AiPrefill | undefined>(undefined);
  const [gateResult, setGateResult] = useState<{ photos: File[]; ai?: AiPrefill } | null>(null);
  const [isPublishingQuick, setIsPublishingQuick] = useState(false);
  const [quickPublishError, setQuickPublishError] = useState<string | null>(null);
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
  const kmBetween = (a: any, b: any): number | null => {
    return distanceKm(a?.location, b?.location);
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

  const formatRelativeTime = (iso?: string) => {
    if (!iso) return 'Recente';
    const diffMs = Date.now() - new Date(iso).getTime();
    if (!Number.isFinite(diffMs) || diffMs < 0) return 'Agora';
    const mins = Math.floor(diffMs / 60000);
    if (mins < 2) return 'Agora';
    if (mins < 60) return `Há ${mins} min`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `Há ${hours}h`;
    const days = Math.floor(hours / 24);
    return days === 1 ? 'Ontem' : `Há ${days} dias`;
  };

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
      created_at: p.created_at,
      time: formatRelativeTime(p.created_at),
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
      const relevant = (data || []).filter((p: any) => p.type !== 'adopt');
      if (relevant.length > 0) {
        setPets(relevant.map(mapDbPet));
      } else {
        setPets(MOCK_PETS);
      }
    } catch (err) {
      console.warn('Usando dados mock para exibição:', err);
      setPets(MOCK_PETS);
    }
  };

  const petsRef = useRef<any[]>([]);
  useEffect(() => { petsRef.current = pets; }, [pets]);

  // Heurística com análise de espécie, raça, distância (<= 15km) e recência (data da postagem).
  const isPotentialMatch = (lost: any, found: any) => {
    if (!lost?.location || !found?.location) return false;
    if (lost.especie && found.especie && lost.especie !== found.especie) return false;
    const lb = (lost.breed || '').toLowerCase(), fb = (found.breed || '').toLowerCase();
    const generic = (b: string) => !b || b.includes('srd') || b.includes('não sei') || b.includes('nao sei');
    if (!generic(lb) && !generic(fb) && lb !== fb) return false;

    // Recência: descarta avistamentos muito antigos (> 30 dias) ou mais de 7 dias anteriores ao sumiço.
    if (found.created_at) {
      const foundTs = new Date(found.created_at).getTime();
      const daysOld = (Date.now() - foundTs) / 86400000;
      if (daysOld > 30) return false;
      if (lost.created_at) {
        const lostTs = new Date(lost.created_at).getTime();
        if (lostTs - foundTs > 7 * 86400000) return false;
      }
    }

    const dist = kmBetween(lost, found);
    return dist === null || dist <= 15;
  };

  // Pontuação combinada: Similaridade IA (0.55) + Recência (0.25) + Proximidade (0.20)
  const scoreMatch = (a: any, b: any, aiSim?: number) => {
    const simScore = typeof aiSim === 'number' ? aiSim : 0.85;
    const rawDist = kmBetween(a, b);
    const distScore = rawDist === null ? 0.5 : 1 - Math.min(15, rawDist) / 15;
    const refIso = b?.created_at || a?.created_at;
    const hoursOld = refIso ? Math.max(0, (Date.now() - new Date(refIso).getTime()) / 3600000) : 12;
    const recencyScore = Math.max(0, 1 - hoursOld / (24 * 14));
    return simScore * 0.55 + recencyScore * 0.25 + distScore * 0.20;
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
    addNotification({ 
      title: `Olá, ${user.full_name.split(' ')[0]}!`, 
      message: 'Sua identidade foi validada com sucesso.', 
      type: 'success' 
    });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut().catch(() => {});
    setCurrentUser(null);
    setView('home');
  };

  const handleGuestEntry = () => {
    setShowAuth(false);
    addNotification({ 
      title: 'Modo Visitante', 
      message: 'Você pode reportar e acompanhar alertas livremente.', 
      type: 'info' 
    });
  };

  // --- FLUXO FOTO-PRIMEIRO ---
  const openPhotoGate = (flow: PhotoGateFlow) => {
    setPrefillPhotos([]);
    setPrefillAi(undefined);
    setGateResult(null);
    setIsPublishingQuick(false);
    setQuickPublishError(null);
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
    else setShowLostModal(true);
  };

  const handleQuickPublish = async () => {
    if (!gateResult?.photos?.length) return;
    setIsPublishingQuick(true);
    setQuickPublishError(null);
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
      // O banco só aceita type lost/found: avistado vai como 'found'
      // (a vitrine deriva spotted/rescued do nome/shelter_details).
      const type = photoGateFlow === 'lost' ? 'lost' : 'found';
      const name = photoGateFlow === 'lost' ? 'Pet Perdido' : 'Pet Avistado';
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
      const created = mapDbPet(res?.data?.[0] ?? { id: `tmp-${Date.now()}`, type, name, breed: ai?.raca || '', species: ai?.especie || 'outro', description: '', images: [], location: { lat, lng, address }, status: 'active', created_at: new Date().toISOString() });

      // Match em background: IA (vetor) + fallback heurístico, ranqueado por IA + Recência + Distância.
      const isLostPub = type === 'lost';
      const wanted = isLostPub ? ['spotted', 'rescued', 'found'] : ['lost'];
      const candidateMap = new Map<string, MatchCandidateItem>();

      try {
        if (res?.embedding) {
          const rawMatches = await PetService.findMatches(res.embedding, lat, lng, 0.75, isLostPub ? 'found' : 'lost');
          for (const m of rawMatches) {
            const mapped = mapDbPet(m);
            if (String(mapped.id) === String(created.id)) continue;
            const d = typeof m?.distancia_km === 'number' ? m.distancia_km : kmBetween(created, mapped);
            candidateMap.set(String(mapped.id), {
              pet: mapped,
              similarityPct: m?.similarity ? Math.round(m.similarity * 100) : undefined,
              distanceKm: d ?? undefined,
            });
          }
        }
      } catch { /* cai no heurístico */ }

      for (const p of petsRef.current) {
        if (!wanted.includes(p.status) || String(p.id) === String(created.id)) continue;
        const ok = isLostPub ? isPotentialMatch(created, p) : isPotentialMatch(p, created);
        if (ok && !candidateMap.has(String(p.id))) {
          const d = kmBetween(created, p);
          candidateMap.set(String(p.id), {
            pet: p,
            distanceKm: d ?? undefined,
          });
        }
      }

      const rankedCandidates = Array.from(candidateMap.values()).sort(
        (a, b) =>
          scoreMatch(created, b.pet, b.similarityPct ? b.similarityPct / 100 : undefined) -
          scoreMatch(created, a.pet, a.similarityPct ? a.similarityPct / 100 : undefined)
      );

      if (rankedCandidates.length > 0) {
        const top = rankedCandidates[0];
        setMatchInfo(
          isLostPub
            ? { tutor: created, encontrado: top.pet, similarityPct: top.similarityPct, candidates: rankedCandidates }
            : { tutor: top.pet, encontrado: created, similarityPct: top.similarityPct, candidates: rankedCandidates }
        );
        addNotification({
          title: isLostPub
            ? `${rankedCandidates.length > 1 ? `${rankedCandidates.length} possíveis pistas!` : 'Possível correspondência!'} 🐾`
            : 'Possível tutor encontrado! 🐾',
          message: isLostPub
            ? `Encontramos avistamentos parecidos com ${created.name}. Ver agora?`
            : `${top.pet.name} está sendo procurado na região. Ver?`,
          type: 'match',
          duration: 9000,
        });
        setTimeout(() => setShowSinalDeLuz(true), 800);
      } else {
        addNotification({
          title: 'Publicado!',
          message: isLostPub
            ? 'Alerta de busca ativo. Avisaremos se houver match na região.'
            : 'Avistamento registrado. Obrigado por ajudar!',
          type: 'success',
        });
      }
      setPhotoGateOpen(false);
      setGateResult(null);
      setPrefillPhotos([]);
    } catch (err: any) {
      console.error('[quick-publish]', err);
      const msg = `Não foi possível publicar agora (${err?.message || 'tente completar os detalhes'}).`;
      setQuickPublishError(msg);
      addNotification({ title: 'Erro', message: msg, type: 'info' });
    } finally {
      setIsPublishingQuick(false);
    }
  };

  const myLostPets = pets.filter((p) => p.status === 'lost' && getMyPetIds().includes(String(p.id)));
  const myFoundPets = pets.filter((p) => ['spotted', 'rescued', 'found'].includes(p.status) && getMyFoundPetIds().includes(String(p.id)));
  const lostMatchBadge = myLostPets.reduce((acc, mine) => {
    const hasMatch = pets.some(
      (p) =>
        ['spotted', 'rescued', 'found'].includes(p.status) &&
        !dismissed.includes(`${mine.id}:${p.id}`) &&
        isPotentialMatch(mine, p)
    );
    return acc + (hasMatch ? 1 : 0);
  }, 0);
  const foundMatchBadge = myFoundPets.reduce((acc, mine) => {
    const hasMatch = pets.some(
      (p) =>
        p.status === 'lost' &&
        !dismissed.includes(`${p.id}:${mine.id}`) &&
        isPotentialMatch(p, mine)
    );
    return acc + (hasMatch ? 1 : 0);
  }, 0);
  const alertsBadgeCount = lostMatchBadge + foundMatchBadge;

  return (
    <div className="min-h-screen text-[#1A1A1A] font-sans selection:bg-[#CC5833] selection:text-white" style={{ backgroundColor: THEME.bg }}>
      
      <AuthModal 
        isOpen={showAuth} 
        onClose={() => setShowAuth(false)} 
        onLoginSuccess={handleLoginSuccess} 
        onGuestSuccess={handleGuestEntry}
      />
      <NotificationToast notifications={notifications} removeNotification={removeNotification} />
      


      <LostPetModal isOpen={showLostModal} onClose={() => { setShowLostModal(false); setPrefillPhotos([]); }} onSuccess={handleActionSuccess} userId={currentUser?.id} initialPhotos={prefillPhotos} initialAi={prefillAi} />
      <FoundPetModal isOpen={showFoundModal} onClose={() => { setShowFoundModal(false); setPrefillPhotos([]); }} onSuccess={handleActionSuccess} userId={currentUser?.id} initialPhotos={prefillPhotos} initialAi={prefillAi} />
      <PhotoFirstGate isOpen={photoGateOpen} flow={photoGateFlow} isAnalyzing={isAnalyzingPhoto} result={gateResult} isPublishing={isPublishingQuick} publishError={quickPublishError} onClose={() => setPhotoGateOpen(false)} onFiles={handleGateFiles} onCompleteDetails={handleCompleteDetails} onQuickPublish={handleQuickPublish} />

      <AnimatePresence>
        {showReunionMap && (
          <ReunionMap 
            pet={selectedPet || pets[0] || MOCK_PETS[0]} 
            allNearbyPets={pets}
            matchKey={matchInfo ? `${matchInfo.tutor.id}:${matchInfo.encontrado.id}` : undefined}
            chatRole={
              getMyFoundPetIds().includes(String((selectedPet || matchInfo?.encontrado)?.id))
                ? 'heroi'
                : 'tutor'
            }
            userDisplayName={currentUser?.full_name}
            onClose={() => setShowReunionMap(false)} 
            onSelectOtherPet={(p) => setSelectedPet(p)}
          />
        )}
      </AnimatePresence>

      <SinalDeLuzOverlay 
        isOpen={showSinalDeLuz}
        similarityPct={matchInfo?.similarityPct}
        candidates={matchInfo?.candidates}
        onClose={() => setShowSinalDeLuz(false)}
        onConfirm={(chosenPet) => {
          setShowSinalDeLuz(false);
          const target = chosenPet || matchInfo?.encontrado;
          if (target) {
            setSelectedPet(target);
            setTimeout(() => setShowReunionMap(true), 400);
          }
        }}
        onReject={(rejectedPet) => {
          const target = rejectedPet || matchInfo?.encontrado;
          if (matchInfo && target) dismissMatch(matchInfo.tutor.id, target.id);
          setShowSinalDeLuz(false);
        }}
        petTutor={matchInfo?.tutor || { name: 'Seu Pet', img: '' }}
        petEncontrado={matchInfo?.encontrado || { name: 'Pet Avistado', img: '', loc: '' }}
      />

      {/* CABEÇALHO LIMPO */}
      <GamerHudHeader
        activePetsCount={pets.length}
        onOpenMap={() => {
          setSelectedPet(pets[0] || MOCK_PETS[0]);
          setShowReunionMap(true);
        }}
        currentUser={currentUser}
        onOpenAuth={() => setShowAuth(true)}
      />

      {/* CONTEÚDO PRINCIPAL */}
      <main className="pt-6 pb-36 px-4 sm:px-6">
        
        {view === 'home' && !selectedPet && (
          <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
            {/* TÍTULO E SLOGAN */}
            <div className="text-center max-w-3xl mx-auto space-y-3 pt-4 pb-1">
              <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight text-[#15221B] leading-[1.08]">
                Conectando histórias <br />
                <span className="italic font-serif font-normal text-[#CC5833]">até o reencontro.</span>
              </h1>
              <p className="text-base sm:text-lg text-stone-700 font-medium max-w-xl mx-auto leading-relaxed">
                Encontrou um pet na rua? Tire uma foto rápida. Perdeu o seu? Envie da galeria e nós cruzamos as informações.
              </p>
            </div>

            {/* OS 2 FLUXOS ESSENCIAIS: HERÓI (CÂMERA) + TUTOR (GALERIA) */}
            <HeroActionLauncher
              onLostPet={() => openPhotoGate('lost')}
              onFoundPet={() => openPhotoGate('found')}
            />

            {/* BARRA DE FILTROS */}
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-white/60 backdrop-blur-md p-3.5 rounded-3xl border border-black/5 shadow-sm">
              <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
                {[
                  { id: 'all', label: 'Todos' },
                  { id: 'lost', label: 'Perdidos 🔴' },
                  { id: 'spotted', label: 'Avistados 🟠' },
                  { id: 'rescued', label: 'Resgatados 🔵' },
                  { id: 'reunited', label: 'Reencontrados 🎉' },
                ].map(s => (
                  <button
                    key={s.id}
                    onClick={() => setFilter(s.id)}
                    className={`px-4 py-2.5 min-h-[44px] flex items-center justify-center rounded-xl text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all active:scale-95 ${
                      filter === s.id ? 'bg-[#1C2C23] text-white shadow-md' : 'text-[#1C2C23]/70 hover:text-[#1C2C23] hover:bg-white bg-white/40'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <div className="flex gap-2 shrink-0">
                <button 
                  onClick={() => setFilterEspecie('all')} 
                  className={`px-4 py-2.5 min-h-[44px] flex items-center justify-center rounded-xl text-xs font-bold transition-all active:scale-95 ${filterEspecie === 'all' ? 'bg-[#CC5833] text-white shadow-sm' : 'bg-white/90 text-[#1C2C23] hover:bg-white border border-black/5'}`}
                >
                  🐾 Todos
                </button>
                <button 
                  onClick={() => setFilterEspecie('cao')} 
                  className={`px-4 py-2.5 min-h-[44px] flex items-center justify-center rounded-xl text-xs font-bold transition-all active:scale-95 ${filterEspecie === 'cao' ? 'bg-[#CC5833] text-white shadow-sm' : 'bg-white/90 text-[#1C2C23] hover:bg-white border border-black/5'}`}
                >
                  🐶 Cães
                </button>
                <button 
                  onClick={() => setFilterEspecie('gato')} 
                  className={`px-4 py-2.5 min-h-[44px] flex items-center justify-center rounded-xl text-xs font-bold transition-all active:scale-95 ${filterEspecie === 'gato' ? 'bg-[#CC5833] text-white shadow-sm' : 'bg-white/90 text-[#1C2C23] hover:bg-white border border-black/5'}`}
                >
                  🐱 Gatos
                </button>
              </div>
            </div>

            {/* FEED DE PETS NA REGIÃO */}
            <div className="space-y-5">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm sm:text-base font-black uppercase tracking-wider text-[#1C2C23] flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                  Alertas Ativos na Região
                </h2>
                <button 
                  onClick={() => {
                    setSelectedPet(pets[0] || MOCK_PETS[0]);
                    setShowReunionMap(true);
                  }}
                  className="text-sm font-black text-[#CC5833] hover:underline"
                >
                  Abrir Mapa &gt;
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {pets
                  .filter(p => filter === 'all' || p.status === filter)
                  .filter(p => filterEspecie === 'all' || p.especie === filterEspecie)
                  .map(pet => (
                    <RescueMissionCard
                      key={pet.id}
                      pet={pet}
                      onSelect={(p) => setSelectedPet(p)}
                      onOpenMap={(p) => {
                        setSelectedPet(p);
                        setShowReunionMap(true);
                      }}
                      onSighting={(p) => {
                        const meuPet = pets.find(m => m.status === 'lost') || pets[0];
                        setMatchInfo({ tutor: meuPet, encontrado: p });
                        setShowSinalDeLuz(true);
                      }}
                    />
                  ))}
              </div>
            </div>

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
                    {selectedPet.status === 'rescued' && <span className="px-4 py-2 bg-[#0EA5E9] text-white text-[10px] font-black tracking-widest uppercase rounded-full shadow-lg">PET RESGATADO</span>}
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
                      {selectedPet.status === 'rescued' ? '🤝 Falar com quem resgatou' : '⚡ Esse pet é meu!'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MEUS ALERTAS & MATCHES (FUNCIONA COM OU SEM LOGIN) */}
        {view === 'alerts' && !selectedPet && (
          <div className="max-w-4xl mx-auto animate-in fade-in duration-500 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-white rounded-[2rem] p-6 shadow-sm border border-black/5">
              <div>
                <h2 className="text-2xl font-black text-[#2E4036]">Meus Alertas & Cruzamentos</h2>
                <p className="text-xs font-medium text-stone-500 mt-1">
                  Acompanhe os pets perdidos publicados neste aparelho e possíveis matches na região.
                </p>
              </div>
              {currentUser ? (
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-[#2E4036] flex items-center gap-1.5 bg-[#F2F0E9] px-3 py-2 rounded-full">
                    <User size={14} /> {currentUser.full_name}
                  </span>
                  <button
                    onClick={handleLogout}
                    className="p-2.5 rounded-full bg-[#F2F0E9] text-[#2E4036] hover:bg-red-50 hover:text-red-600 transition-colors"
                    title="Sair"
                  >
                    <LogOut size={16} />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowAuth(true)}
                  className="px-4 py-2.5 rounded-full bg-[#F2F0E9] text-[#2E4036] text-xs font-bold hover:bg-[#E8E4DD] transition-colors"
                >
                  Entrar / Sincronizar conta
                </button>
              )}
            </div>

            <div className="bg-white rounded-[2.5rem] p-6 sm:p-8 shadow-xl border border-black/5 space-y-8">
              <div>
                <h3 className="text-lg font-black text-[#2E4036] mb-4">Meus Pets Perdidos (Tutor)</h3>
                {myLostPets.length === 0 ? (
                  <div className="text-center py-6 bg-[#F2F0E9]/60 rounded-3xl px-4">
                    <p className="font-bold text-sm text-[#2E4036] mb-1">Nenhum pet perdido publicado neste aparelho</p>
                    <p className="text-xs text-stone-500 mb-4">
                      Envie fotos da galeria para ativar o cruzamento automático com avistamentos.
                    </p>
                    <button
                      onClick={() => openPhotoGate('lost')}
                      className="px-5 py-3 rounded-full bg-[#2E4036] text-white font-bold text-xs shadow-md hover:scale-105 transition-transform"
                    >
                      Publicar Perdi meu Pet
                    </button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {myLostPets.map((mine) => {
                      const candidates = pets.filter(
                        (p) =>
                          ['spotted', 'rescued', 'found'].includes(p.status) &&
                          !dismissed.includes(`${mine.id}:${p.id}`) &&
                          isPotentialMatch(mine, p)
                      );
                      return (
                        <div key={mine.id} className="border border-black/10 rounded-3xl p-5 sm:p-6 shadow-sm">
                          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                            <div className="flex items-center gap-4 text-center md:text-left">
                              <img src={mine.img} className="w-20 h-20 rounded-2xl object-cover" alt={mine.name} />
                              <div>
                                <span className="px-3 py-1 bg-red-500 text-white rounded-full text-[10px] font-black uppercase tracking-widest mb-1.5 inline-block">
                                  Meu Pet Perdido
                                </span>
                                <h4 className="text-xl font-black text-[#1A1A1A]">{mine.name}</h4>
                                <p className="text-xs text-stone-500 font-bold uppercase mt-0.5">{mine.loc}</p>
                              </div>
                            </div>
                            <button
                              onClick={async () => {
                                try {
                                  await PetService.markReunited(String(mine.id));
                                  await loadPets();
                                  addNotification({
                                    title: 'Final Feliz! 🎉',
                                    message: `${mine.name} foi marcado como reencontrado!`,
                                    type: 'success'
                                  });
                                } catch {
                                  addNotification({ title: 'Erro', message: 'Não foi possível atualizar agora.', type: 'info' });
                                }
                              }}
                              className="px-5 py-3.5 rounded-full bg-[#10B981] text-white font-bold text-xs shadow-lg shadow-[#10B981]/20 hover:scale-105 transition-transform flex items-center gap-2"
                            >
                              <CheckCircle2 size={16} /> Reencontrei meu Pet 🎉
                            </button>
                          </div>

                          {candidates.length > 0 ? (
                            <div className="mt-5 pt-5 border-t border-black/5">
                              <p className="text-xs font-black uppercase tracking-widest text-[#CC5833] mb-3">
                                ⚡ {candidates.length} {candidates.length === 1 ? 'possível correspondência' : 'possíveis correspondências'} — é ele?
                              </p>
                              <div className="space-y-3">
                                {candidates.map((c) => (
                                  <div key={c.id} className="flex flex-col sm:flex-row sm:items-center gap-3 bg-[#F2F0E9] p-3.5 rounded-2xl">
                                    <div className="flex items-center gap-3 flex-1">
                                      <img src={c.img} className="w-16 h-16 rounded-xl object-cover border-2 border-white shadow" alt={c.name} />
                                      <div>
                                        <p className="text-sm font-black text-[#2E4036]">{c.name}</p>
                                        <p className="text-xs text-stone-600 font-bold">
                                          {c.breed || 'Raça não identificada'}
                                          {(() => { const d = kmBetween(mine, c); return d !== null ? ` • ${d.toFixed(1)} km de você` : ' • Na região'; })()}
                                        </p>
                                        <p className="text-xs text-stone-500">{c.loc}</p>
                                      </div>
                                    </div>
                                    <div className="flex gap-2">
                                      <button
                                        onClick={() => dismissMatch(mine.id, c.id)}
                                        className="px-4 py-2.5 rounded-full bg-white text-xs font-bold text-stone-600 hover:text-black border border-black/10 transition-all"
                                      >
                                        Não é ele
                                      </button>
                                      <button
                                        onClick={() => {
                                          setSelectedPet(c);
                                          setMatchInfo({ tutor: mine, encontrado: c });
                                          setShowReunionMap(true);
                                          addNotification({ title: 'Chat & Mapa abertos! 🗺️', message: `Converse de forma anônima para confirmar ${c.name}.`, type: 'success' });
                                        }}
                                        className="px-4 py-2.5 rounded-full bg-[#2E4036] text-white text-xs font-black shadow-lg hover:scale-105 transition-all"
                                      >
                                        Abrir Chat Seguro & Mapa →
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <p className="mt-4 text-xs font-bold text-stone-400">
                              Buscando continuamente — nenhum avistamento compatível na região por enquanto.
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* VISÃO DO HERÓI: AVISTAMENTOS POSTADOS POR MIM */}
              <div className="pt-6 border-t border-black/5">
                <h3 className="text-lg font-black text-[#CC5833] mb-4">Meus Avistamentos (Herói)</h3>
                {myFoundPets.length === 0 ? (
                  <div className="text-center py-6 bg-[#F2F0E9]/60 rounded-3xl px-4">
                    <p className="font-bold text-sm text-[#2E4036] mb-1">Você ainda não postou nenhum avistamento</p>
                    <p className="text-xs text-stone-500 mb-4">
                      Ao encontrar um pet na rua, tire uma foto rápida. Se um tutor aparecer depois, o match aparece aqui.
                    </p>
                    <button
                      onClick={() => openPhotoGate('found')}
                      className="px-5 py-3 rounded-full bg-[#CC5833] text-white font-bold text-xs shadow-md hover:scale-105 transition-transform"
                    >
                      Encontrei um Pet (Tirar Foto)
                    </button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {myFoundPets.map((mine) => {
                      const lostMatches = pets.filter(
                        (p) =>
                          p.status === 'lost' &&
                          !dismissed.includes(`${p.id}:${mine.id}`) &&
                          isPotentialMatch(p, mine)
                      );
                      return (
                        <div key={mine.id} className="border border-black/10 rounded-3xl p-5 sm:p-6 shadow-sm">
                          <div className="flex items-center gap-4">
                            <img src={mine.img} className="w-16 h-16 rounded-2xl object-cover" alt={mine.name} />
                            <div>
                              <span className="px-3 py-1 bg-amber-500 text-white rounded-full text-[10px] font-black uppercase tracking-widest mb-1 inline-block">
                                Meu Avistamento
                              </span>
                              <h4 className="text-lg font-black text-[#1A1A1A]">{mine.name}</h4>
                              <p className="text-xs text-stone-500 font-bold uppercase">{mine.loc}</p>
                            </div>
                          </div>

                          {lostMatches.length > 0 ? (
                            <div className="mt-4 pt-4 border-t border-black/5 space-y-3">
                              <p className="text-xs font-black uppercase tracking-widest text-[#2E4036]">
                                ⚡ {lostMatches.length} {lostMatches.length === 1 ? 'tutor procurando' : 'tutores procurando'} pet parecido!
                              </p>
                              {lostMatches.map((tutorPet) => (
                                <div key={tutorPet.id} className="flex flex-col sm:flex-row sm:items-center gap-3 bg-[#F2F0E9] p-3.5 rounded-2xl">
                                  <div className="flex items-center gap-3 flex-1">
                                    <img src={tutorPet.img} className="w-14 h-14 rounded-xl object-cover border-2 border-white shadow" alt={tutorPet.name} />
                                    <div>
                                      <p className="text-sm font-black text-[#2E4036]">{tutorPet.name}</p>
                                      <p className="text-xs text-stone-600 font-bold">
                                        {tutorPet.breed || 'Raça não identificada'}
                                        {(() => { const d = kmBetween(tutorPet, mine); return d !== null ? ` • ${d.toFixed(1)} km` : ' • Na região'; })()}
                                      </p>
                                    </div>
                                  </div>
                                  <button
                                    onClick={() => {
                                      setSelectedPet(tutorPet);
                                      setMatchInfo({ tutor: tutorPet, encontrado: mine });
                                      setShowReunionMap(true);
                                    }}
                                    className="px-4 py-2.5 rounded-full bg-[#CC5833] text-white text-xs font-black shadow-lg hover:scale-105 transition-all"
                                  >
                                    Abrir Chat Seguro & Mapa →
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="mt-3 text-xs font-bold text-stone-400">
                              Nenhum tutor compatível encontrado ainda — avisaremos se alguém procurar.
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}



      </main>

      {/* BARRA DE NAVEGAÇÃO INFERIOR */}
      <GameDockNav
        currentTab={showReunionMap ? 'map' : view === 'alerts' ? 'alerts' : 'home'}
        alertsBadgeCount={alertsBadgeCount}
        onSelectTab={(tab) => {
          if (tab === 'home') {
            setView('home');
            setSelectedPet(null);
            setShowReunionMap(false);
          } else if (tab === 'map') {
            setSelectedPet(pets[0] || MOCK_PETS[0]);
            setShowReunionMap(true);
          } else if (tab === 'alerts') {
            setSelectedPet(null);
            setShowReunionMap(false);
            setView('alerts');
          }
        }}
        onQuickCamera={() => openPhotoGate('found')}
      />

      <footer className="py-20 text-center opacity-20 text-[10px] font-bold uppercase tracking-[0.5em]">
        Patas em Casa — O Reencontro começa aqui.
      </footer>
    </div>
  );
};

export default App;