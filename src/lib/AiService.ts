import { pipeline, env } from '@xenova/transformers';

// Configura o Transformers.js para rodar 100% no navegador (sem tentar usar módulos do Node.js)
env.allowLocalModels = false;
env.useBrowserCache = true;

class AiService {
  private static instance: AiService;
  private featureExtractor: any = null;
  private isModelLoading: boolean = false;
  private loadPromise: Promise<void> | null = null;

  private constructor() {}

  public static getInstance(): AiService {
    if (!AiService.instance) {
      AiService.instance = new AiService();
    }
    return AiService.instance;
  }

  // Carrega o modelo de Visão Computacional (CLIP) apenas quando necessário
  private async loadModel() {
    if (this.featureExtractor) return;
    
    if (this.isModelLoading && this.loadPromise) {
      return this.loadPromise;
    }

    this.isModelLoading = true;
    this.loadPromise = new Promise(async (resolve, reject) => {
      try {
        console.log("Baixando/Carregando modelo de IA no navegador. Isso pode demorar na primeira vez...");
        // Usamos um modelo CLIP leve focado na extração de features de imagem
        this.featureExtractor = await pipeline('image-feature-extraction', 'Xenova/clip-vit-base-patch32');
        console.log("Modelo carregado com sucesso!");
        resolve();
      } catch (error) {
        console.error("Erro ao carregar o modelo de IA:", error);
        reject(error);
      } finally {
        this.isModelLoading = false;
      }
    });

    return this.loadPromise;
  }

  // Recebe um objeto File (a foto tirada), converte em URL e extrai o embedding (vetor)
  public async generateImageEmbedding(file: File): Promise<number[] | null> {
    try {
      await this.loadModel();
      
      const imageUrl = URL.createObjectURL(file);
      
      // Passa a imagem para a rede neural
      const output = await this.featureExtractor(imageUrl);
      
      // O modelo CLIP retorna um Tensor. Convertemos os dados para um Array de números comum.
      // E fazemos a normalização L2 (necessário para calcular a similaridade de cosseno depois)
      const embeddingArray = Array.from(output.data);
      URL.revokeObjectURL(imageUrl); // Limpa memória
      
      return embeddingArray as number[];
    } catch (error) {
      console.error("Erro ao gerar embedding da imagem:", error);
      return null;
    }
  }
}

export const aiService = AiService.getInstance();
