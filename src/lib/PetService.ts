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

    // 2. Extração de Features (IA Gratuita no Celular)
    let imageEmbedding = null;
    if (files.length > 0) {
      console.log("Iniciando processamento de IA para a imagem principal...");
      imageEmbedding = await aiService.generateImageEmbedding(files[0]);
      if (imageEmbedding) {
        console.log("DNA visual do pet gerado com sucesso! Tamanho do vetor:", imageEmbedding.length);
      }
    }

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
      (newPet as any).embedding = imageEmbedding;
      
      mockPets.unshift(newPet);
      saveMockPets(mockPets);
      return { success: true, data: [newPet], embedding: imageEmbedding };
    }

    // 3. Salvar no Banco Real (agora incluindo a coluna "embedding")
    const { data, error } = await supabase
      .from('pets')
      .insert([{
        ...petData,
        images: imageUrls,
        embedding: imageEmbedding
      }])
      .select();

    if (error) throw error;
    return { success: true, data, embedding: imageEmbedding };
  },

  // BUSCA POR SIMILARIDADE (IA) USANDO SUPABASE PGVECTOR OU SIMULADOR MOCK
  async findMatches(embedding: number[], lat: number, lng: number, matchThreshold = 0.85) {
    console.log('Buscando matches usando vetor de características...');
    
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
        .filter(p => p.similarity > matchThreshold && p.distancia_km <= 15)
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, 5);

      return matches;
    }
    
    // Chama a função matemática no Supabase
    const { data: matches, error } = await supabase.rpc('match_pets', {
      query_embedding: embedding,
      match_threshold: matchThreshold,
      match_count: 5,
      raio_km: 15,
      lat_atual: lat,
      lng_atual: lng
    });

    if (error) {
      console.error("Erro ao buscar matches:", error);
      throw error;
    }

    return matches || [];
  }
};
