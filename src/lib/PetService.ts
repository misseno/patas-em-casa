import { supabase, type Pet } from './supabase';
import { aiService } from './AiService';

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

export const PetService = {
  // FAZER UPLOAD DE IMAGENS
  async uploadImages(files: File[]): Promise<string[]> {
    if (IS_MOCK_MODE) {
      // No modo mock, convertemos os arquivos para ObjectURLs ou base64 simulados
      return Promise.all(
        files.map(
          (file) =>
            new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result as string);
              reader.readAsDataURL(file);
            })
        )
      );
    }

    const urls: string[] = [];
    for (const file of files) {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;
      const filePath = `pets/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('pet-images')
        .upload(filePath, file);

      if (uploadError) {
        console.error('Erro no upload:', uploadError);
        continue;
      }

      const { data } = supabase.storage
        .from('pet-images')
        .getPublicUrl(filePath);

      urls.push(data.publicUrl);
    }
    
    return urls;
  },

  // BUSCAR TODOS OS PETS
  async getAll(): Promise<Pet[]> {
    if (IS_MOCK_MODE) {
      console.log('Modo Mock Ativo: Carregando pets do localStorage...');
      return getMockPets();
    }
    
    const { data, error } = await supabase
      .from('pets')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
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

    if (IS_MOCK_MODE) {
      console.log('Modo Mock Ativo: Gravando novo pet localmente...');
      const mockPets = getMockPets();
      const newPet: Pet = {
        ...petData,
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
        images: imageUrls,
        status: 'active'
      };
      
      // Simulando a gravação com o embedding
      (newPet as any).embedding = fullEmbedding;
      
      mockPets.unshift(newPet);
      saveMockPets(mockPets);
      saveMyPetId(newPet.id, petData.type);
      return { success: true, data: [newPet], embedding: fullEmbedding };
    }

    // 3. Salvar no Banco Real. O setup antigo usa VECTOR(384) e a produção usa
    // VECTOR(512): tenta 512 → 384 → sem vetor. Publicação nunca é barrada pelo vetor.
    const baseRow: any = { ...petData, images: imageUrls };
    const candidates: Array<number[] | null> = [fullEmbedding, emb384, null];
    let lastError: any = null;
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
      if (!/dimension/i.test(error.message || '')) throw error;
      lastError = error;
      console.warn('[PetService] retry insert sem vetor 512:', error.message);
    }
    // Última tentativa já foi com null; se falhou por dimensão, algo mudou no schema.
    throw lastError;
  },

  // BUSCA POR SIMILARIDADE (IA) USANDO SUPABASE PGVECTOR OU SIMULADOR MOCK
  // Regra de negócio: match SÓ cruza lados opostos — herói (found/spotted/rescued)
  // x tutor (lost). Adoção nunca participa de match.
  async findMatches(embedding: number[], lat: number, lng: number, matchThreshold = 0.85, onlySide?: 'lost' | 'found') {
    console.log('Buscando matches usando vetor de características...');
    const isWanted = (t: string) => {
      if (!onlySide) return t !== 'adopt';
      if (onlySide === 'lost') return t === 'lost';
      return t === 'found' || t === 'spotted' || t === 'rescued';
    };
    
    if (IS_MOCK_MODE) {
      console.log('Modo Mock Ativo: Calculando similaridade localmente...');
      const mockPets = getMockPets();
      
      // Simula a distância e similaridade de cosseno básica para mock (se houver embeddings salvos)
      const matches = mockPets
        .map(pet => {
          const petEmbedding = (pet as any).embedding;
          let similarity = 0.90; // Default alto para demonstração caso não tenha embedding
          
          if (embedding && petEmbedding && embedding.length === petEmbedding.length) {
            // Calcula similaridade de cosseno (produto escalar se normalizado)
            let dotProduct = 0;
            for (let i = 0; i < embedding.length; i++) {
              dotProduct += embedding[i] * petEmbedding[i];
            }
            similarity = dotProduct;
          }
          
          // Calcula distância linear simples
          const dLat = pet.location.lat - lat;
          const dLng = pet.location.lng - lng;
          const distancia_km = Math.sqrt(dLat * dLat + dLng * dLng) * 111; // 1 grau aproximado a 111km
          
          return {
            ...pet,
            similarity,
            distancia_km
          };
        })
        .filter(p => isWanted(p.type) && p.similarity > matchThreshold && p.distancia_km <= 15)
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, 5);

      return matches;
    }
    
    // Chama a função matemática no Supabase (tenta 512, cai para 384 se o schema for antigo).
    const tryRpc = (vec: number[]) => supabase.rpc('match_pets', {
      query_embedding: vec,
      match_threshold: matchThreshold,
      match_count: 5,
      raio_km: 15,
      lat_atual: lat,
      lng_atual: lng
    });

    let { data: matches, error } = await tryRpc(embedding);
    if (error && /dimension/i.test(error.message || '') && embedding.length !== 384) {
      const v = embedding.slice(0, 384);
      const n = Math.hypot(...v) || 1;
      ({ data: matches, error } = await tryRpc(v.map((x) => x / n)));
    }

    if (error) {
      console.error("Erro ao buscar matches:", error);
      throw error;
    }

    return (matches || []).filter((m: any) => isWanted(m.type));
  },

  // MARCAR PET COMO REENCONTRADO (FINAL FELIZ)
  async markReunited(id: string) {
    if (IS_MOCK_MODE) {
      const mockPets = getMockPets();
      const updated = mockPets.map((p) =>
        String(p.id) === String(id)
          ? { ...p, status: 'resolved' as const, type: 'reunited' as any }
          : p
      );
      saveMockPets(updated);
      return { success: true };
    }

    const { error } = await supabase
      .from('pets')
      .update({ status: 'resolved' })
      .eq('id', id);

    if (error) throw error;
    return { success: true };
  }
};
