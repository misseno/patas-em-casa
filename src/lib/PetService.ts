import { supabase, type Pet } from './supabase';
import { aiService } from './AiService';
import { distanceKm, hasCoords } from './geocode';

/**
 * SERVIÇO DE DADOS - PATAS EM CASA
 * Centraliza as chamadas ao Supabase para facilitar manutenção e Mock fallback
 */

// Verifica se as credenciais do Supabase foram configuradas. Se não, ativa o modo Mock automaticamente.
const isSupabaseConfigured = () => {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  return url && url !== 'https://sua-url.supabase.co' && key && key !== 'sua-chave-anonima';
};

const IS_MOCK_MODE = !isSupabaseConfigured();

// Banco de dados em localStorage para persistência local no modo Mock
const getMockPets = (): Pet[] => {
  const pets = localStorage.getItem('patas_em_casa_mock_pets');
  return pets ? JSON.parse(pets) : [];
};

// IDs publicados neste dispositivo — base do "Meus Alertas" (sem login).
export const getMyPetIds = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem('patas_my_pets') || '[]');
  } catch {
    return [];
  }
};

export const getMyFoundPetIds = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem('patas_my_found_pets') || '[]');
  } catch {
    return [];
  }
};

const saveMyPetId = (id: string, type?: string) => {
  try {
    const key = type === 'found' || type === 'spotted' || type === 'rescued'
      ? 'patas_my_found_pets'
      : 'patas_my_pets';
    const ids: string[] = JSON.parse(localStorage.getItem(key) || '[]');
    if (id && !ids.includes(id)) {
      localStorage.setItem(key, JSON.stringify([id, ...ids].slice(0, 50)));
    }
  } catch { /* noop */ }
};

const saveMockPets = (pets: Pet[]) => {
  localStorage.setItem('patas_em_casa_mock_pets', JSON.stringify(pets));
};

const filesToDataUrls = (files: File[]): Promise<string[]> =>
  Promise.all(
    files.map(
      (file) =>
        new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(file);
        })
    )
  );

const isNetworkFailure = (err: any) =>
  /failed to fetch|network|storageunknownerror|fetch|timeout/i.test(
    String(err?.message || err?.name || err || '')
  );

export const PetService = {
  // FAZER UPLOAD DE IMAGENS (com fallback automático para DataURL se o Storage falhar)
  async uploadImages(files: File[]): Promise<string[]> {
    if (IS_MOCK_MODE) {
      return filesToDataUrls(files);
    }

    const urls: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const fileExt = file.name.split('.').pop() || 'jpg';
        const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;
        const filePath = `pets/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('pet-images')
          .upload(filePath, file);

        if (uploadError) throw uploadError;

        const { data } = supabase.storage
          .from('pet-images')
          .getPublicUrl(filePath);

        urls.push(data.publicUrl);
      } catch (uploadError) {
        console.warn('Upload remoto indisponível, usando fallback local:', uploadError);
        const [localUrl] = await filesToDataUrls([file]);
        if (localUrl) urls.push(localUrl);
      }
    }

    return urls;
  },

  // BUSCAR TODOS OS PETS (mescla/fallback para localStorage se o Supabase estiver fora)
  async getAll(): Promise<Pet[]> {
    if (IS_MOCK_MODE) {
      return getMockPets();
    }

    try {
      const { data, error } = await supabase
        .from('pets')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      const remote = data || [];
      const local = getMockPets();
      if (local.length === 0) return remote;
      const remoteIds = new Set(remote.map((r: any) => String(r.id)));
      const localOnly = local.filter((l) => !remoteIds.has(String(l.id)));
      return [...localOnly, ...remote];
    } catch (err) {
      console.warn('Supabase indisponível no getAll, usando localStorage:', err);
      return getMockPets();
    }
  },

  // CRIAR UM NOVO REPORTE (PERDI/ACHEI) E GERAR EMBEDDING DE IA
  async create(petData: Omit<Pet, 'id' | 'created_at' | 'images'>, files: File[]) {
    // 1. Upload das Imagens Primeiro
    const imageUrls = await this.uploadImages(files);

    // 2. Extração de Features (IA Gratuita no Celular) — CLIP gera 512 dims, normalizado L2.
    let fullEmbedding: number[] | null = null;
    if (files.length > 0) {
      console.log("Iniciando processamento de IA para a imagem principal...");
      const raw = await aiService.generateImageEmbedding(files[0]);
      if (raw) {
        const norm = Math.hypot(...raw) || 1;
        fullEmbedding = raw.map((x) => x / norm);
        console.log("DNA visual do pet gerado com sucesso! Tamanho do vetor:", fullEmbedding.length);
      }
    }
    // Variante 384 (para bancos criados pelo supabase_setup.sql antigo), renormalizada.
    const emb384 = (() => {
      if (!fullEmbedding || fullEmbedding.length === 384) return fullEmbedding;
      const v = fullEmbedding.slice(0, 384);
      const n = Math.hypot(...v) || 1;
      return v.map((x) => x / n);
    })();

    const saveLocally = () => {
      const mockPets = getMockPets();
      const newPet: Pet = {
        ...petData,
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
        images: imageUrls,
        status: 'active'
      };
      (newPet as any).embedding = fullEmbedding;
      mockPets.unshift(newPet);
      saveMockPets(mockPets);
      saveMyPetId(newPet.id, petData.type);
      return { success: true, data: [newPet], embedding: fullEmbedding, localFallback: true };
    };

    if (IS_MOCK_MODE) {
      return saveLocally();
    }

    // 3. Salvar no Banco Real. Se a rede/Supabase falhar, salva localmente sem perder o reporte.
    const baseRow: any = { ...petData, images: imageUrls };
    const candidates: Array<number[] | null> = [fullEmbedding, emb384, null];
    let lastError: any = null;
    try {
      for (const emb of candidates) {
        const { data, error } = await supabase
          .from('pets')
          .insert([{ ...baseRow, embedding: emb }])
          .select();
        if (!error) {
          const newId = (data as any)?.[0]?.id;
          if (newId) saveMyPetId(newId, petData.type);
          return { success: true, data, embedding: fullEmbedding };
        }
        if (isNetworkFailure(error)) {
          console.warn('[PetService] Rede indisponível ao salvar, usando fallback local:', error.message);
          return saveLocally();
        }
        if (!/dimension/i.test(error.message || '')) throw error;
        lastError = error;
        console.warn('[PetService] retry insert sem vetor 512:', error.message);
      }
    } catch (err) {
      if (isNetworkFailure(err)) {
        console.warn('[PetService] Falha de fetch ao criar pet, salvando localmente:', err);
        return saveLocally();
      }
      throw err;
    }
    throw lastError;
  },

  // BUSCA POR SIMILARIDADE (IA) USANDO SUPABASE PGVECTOR OU SIMULADOR MOCK
  // Regra de negócio: match SÓ cruza lados opostos — herói (found/spotted/rescued)
  // x tutor (lost). Adoção nunca participa de match.
  async findMatches(embedding: number[], lat: number, lng: number, matchThreshold = 0.75, onlySide?: 'lost' | 'found') {
    console.log('Buscando matches usando vetor de características...');
    const isWanted = (t: string) => {
      if (!onlySide) return t !== 'adopt';
      if (onlySide === 'lost') return t === 'lost';
      return t === 'found' || t === 'spotted' || t === 'rescued';
    };
    
    const findLocalMatches = () => {
      const mockPets = getMockPets();
      const queryLoc = { lat, lng };
      return mockPets
        .map(pet => {
          const petEmbedding = (pet as any).embedding;
          let similarity = 0;

          if (embedding && petEmbedding && embedding.length === petEmbedding.length) {
            let dotProduct = 0;
            for (let i = 0; i < embedding.length; i++) {
              dotProduct += embedding[i] * petEmbedding[i];
            }
            similarity = dotProduct;
          }

          const dist = distanceKm(pet.location, queryLoc);

          return {
            ...pet,
            similarity,
            distancia_km: dist
          };
        })
        .filter(p =>
          isWanted(p.type) &&
          p.status !== 'resolved' &&
          p.similarity >= matchThreshold &&
          (p.distancia_km === null || p.distancia_km <= 15)
        )
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, 5);
    };

    if (IS_MOCK_MODE) {
      return findLocalMatches();
    }
    
    // Chama a função matemática no Supabase (tenta 512, cai para 384 se o schema for antigo).
    const tryRpc = (vec: number[]) => supabase.rpc('match_pets', {
      query_embedding: vec,
      match_threshold: matchThreshold,
      match_count: 5,
      raio_km: hasCoords({ lat, lng }) ? 15 : 99999,
      lat_atual: lat,
      lng_atual: lng
    });

    try {
      let { data: matches, error } = await tryRpc(embedding);
      if (error && /dimension/i.test(error.message || '') && embedding.length !== 384) {
        const v = embedding.slice(0, 384);
        const n = Math.hypot(...v) || 1;
        ({ data: matches, error } = await tryRpc(v.map((x) => x / n)));
      }

      if (error) throw error;
      const remoteMatches = (matches || []).filter((m: any) => isWanted(m.type));
      const localMatches = findLocalMatches();
      if (localMatches.length === 0) return remoteMatches;
      const seen = new Set(remoteMatches.map((m: any) => String(m.id)));
      return [...remoteMatches, ...localMatches.filter((l) => !seen.has(String(l.id)))].slice(0, 5);
    } catch (err) {
      console.warn('Fallback local no findMatches:', err);
      return findLocalMatches();
    }
  },

  // MARCAR PET COMO REENCONTRADO (FINAL FELIZ)
  async markReunited(id: string) {
    const updateLocally = () => {
      const mockPets = getMockPets();
      const updated = mockPets.map((p) =>
        String(p.id) === String(id)
          ? { ...p, status: 'resolved' as const, type: 'reunited' as any }
          : p
      );
      saveMockPets(updated);
      return { success: true };
    };

    if (IS_MOCK_MODE) {
      return updateLocally();
    }

    try {
      const { error } = await supabase
        .from('pets')
        .update({ status: 'resolved' })
        .eq('id', id);

      if (error) throw error;
      updateLocally();
      return { success: true };
    } catch {
      return updateLocally();
    }
  }
};
