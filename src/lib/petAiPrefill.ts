import { pipeline } from '@xenova/transformers';

export interface AiPrefill {
  especie: 'cao' | 'gato' | 'outro' | '';
  raca: string;
  cores: string[];
  source?: 'ia' | 'fallback';
  confidence?: { especie: number; raca: number; cores: number };
}

let zeroShotPromise: Promise<any> | null = null;
let breedClfPromise: Promise<any> | null = null;

function getZeroShot() {
  if (!zeroShotPromise) {
    zeroShotPromise = pipeline('zero-shot-image-classification', 'Xenova/clip-vit-base-patch32');
  }
  return zeroShotPromise;
}

// Classificador ImageNet-1k (100% local, gratuito, sem API): cobre ~120 raças de cães
// e as principais de gatos. Usado SÓ para raça.
function getBreedClassifier() {
  if (!breedClfPromise) {
    breedClfPromise = pipeline('image-classification', 'Xenova/vit-base-patch16-224');
  }
  return breedClfPromise;
}

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout ${label} ${ms}ms`)), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

// Nada inventado: sem imagem ou sem modelo, tudo fica vazio ("não identificado").
// A publicação nunca é barrada por causa da IA.
const FALLBACK: AiPrefill = {
  especie: '',
  raca: '',
  cores: [],
  source: 'fallback',
  confidence: { especie: 0, raca: 0, cores: 0 },
};

const COLOR_LABELS = [
  { en: 'black fur', pt: 'Preto' },
  { en: 'white fur', pt: 'Branco' },
  { en: 'brown fur', pt: 'Marrom' },
  { en: 'yellow blonde fur', pt: 'Amarelo' },
  { en: 'caramel tan fur', pt: 'Caramelo' },
  { en: 'gray fur', pt: 'Cinza' },
  { en: 'brindle striped tabby fur', pt: 'Malhado' },
  { en: 'orange ginger fur', pt: 'Ruivo' },
];

// ImageNet (minúsculo) -> nome canônico do app. Só entra o que é inequívoco;
// SRD nunca é chutado pela IA — "não identificado" quando a confiança é baixa.
const BREED_ALIAS: Record<string, string> = {
  'labrador retriever': 'Labrador Retriever',
  'golden retriever': 'Golden Retriever',
  'german shepherd': 'Pastor Alemão',
  'french bulldog': 'Bulldog Francês',
  'english bulldog': 'Bulldog Inglês',
  'bullmastiff': 'Bullmastiff',
  'mastiff': 'Mastiff',
  'boxer': 'Boxer',
  'rottweiler': 'Rottweiler',
  'doberman': 'Doberman Pinscher',
  'beagle': 'Beagle',
  'poodle': 'Poodle',
  'pug': 'Pug',
  'chihuahua': 'Chihuahua',
  'maltese dog': 'Maltês',
  'maltese': 'Maltês',
  'shih-tzu': 'Shih Tzu',
  'shih tzu': 'Shih Tzu',
  'lhasa': 'Lhasa Apso',
  'lhasa apso': 'Lhasa Apso',
  'siberian husky': 'Siberian Husky',
  'samoyed': 'Samoyed',
  'chow': 'Chow Chow',
  'chow chow': 'Chow Chow',
  'shar-pei': 'Shar-Pei',
  'shar pei': 'Shar-Pei',
  'dalmatian': 'Dálmata',
  'dachshund': 'Dachshund (Salsicha)',
  'basset': 'Basset Hound',
  'basset hound': 'Basset Hound',
  'bloodhound': 'Bloodhound',
  'greyhound': 'Greyhound',
  'whippet': 'Whippet',
  'saluki': 'Saluki',
  'borzoi': 'Borzoi',
  'afghan hound': 'Afghan Hound',
  'great dane': 'Dogue Alemão',
  'saint bernard': 'Saint Bernard',
  'newfoundland': 'Newfoundland',
  'bernese mountain dog': 'Bernese Mountain Dog',
  'border collie': 'Border Collie',
  'collie': 'Collie',
  'shetland sheepdog': 'Shetland Sheepdog',
  'old english sheepdog': 'Old English Sheepdog',
  'australian terrier': '',
  'border terrier': 'Border Terrier',
  'boston bull': 'Boston Terrier',
  'bull terrier': 'Bull Terrier',
  'staffordshire bullterrier': 'Staffordshire Bull Terrier',
  'staffordshire bull terrier': 'Staffordshire Bull Terrier',
  'american staffordshire terrier': '',
  'scotch terrier': 'Scottish Terrier',
  'scottish terrier': 'Scottish Terrier',
  'cairn': 'Cairn Terrier',
  'cairn terrier': 'Cairn Terrier',
  'west highland white terrier': 'West Highland White Terrier',
  'yorkshire terrier': 'Yorkshire Terrier',
  'silky terrier': 'Silky Terrier',
  'jack russell': '',
  'lakeland terrier': '',
  'norfolk terrier': '',
  'norwich terrier': '',
  'airedale': 'Airedale Terrier',
  'airedale terrier': 'Airedale Terrier',
  'fox terrier': 'Fox Terrier',
  'irish terrier': '',
  'kerry blue terrier': '',
  'weimaraner': 'Weimaraner',
  'vizsla': 'Vizsla',
  'german short-haired pointer': 'German Shorthaired Pointer',
  'english setter': 'English Setter',
  'irish setter': 'Irish Setter',
  'gordon setter': '',
  'english springer': 'English Springer Spaniel',
  'cocker spaniel': '',
  'sussex spaniel': '',
  'clumber': '',
  'chesapeake bay retriever': 'Chesapeake Bay Retriever',
  'curly-coated retriever': '',
  'flat-coated retriever': '',
  'rhodesian ridgeback': 'Rhodesian Ridgeback',
  'akita': 'Akita Inu',
  'shiba inu': 'Shiba Inu',
  'basenji': 'Basenji',
  'pomeranian': 'Pomerânia (Spitz Alemão)',
  'pekinese': 'Pequinês',
  'papillon': 'Papillon',
  'chihuahua ': 'Chihuahua',
  'cardigan': 'Welsh Corgi Cardigan',
  'pembroke': 'Welsh Corgi Pembroke',
  'cane corso': 'Cane Corso',
  'neapolitan mastiff': 'Mastim Napolitano',
  'miniature pinscher': 'Miniature Pinscher',
  'miniature poodle': 'Poodle',
  'standard poodle': 'Poodle',
  'toy poodle': 'Poodle',
  'miniature schnauzer': 'Miniature Schnauzer',
  'standard schnauzer': 'Standard Schnauzer',
  'giant schnauzer': '',
  // Gatos (ImageNet)
  'persian cat': 'Persa',
  'siamese cat': 'Siamês',
  'egyptian cat': 'Egyptian Mau',
};

export async function prefillFromPhoto(files: File[]): Promise<AiPrefill> {
  const file = files?.[0];
  if (!file) return FALLBACK;
  const url = URL.createObjectURL(file);
  try {
    const clf = await withTimeout(getZeroShot(), 25000, 'load-clip');

    // 1) Espécie — só preenche se confiança alta.
    const speciesOut: any = await withTimeout(
      clf(url, ['a photo of a dog', 'a photo of a cat', 'a photo of another small pet animal']),
      20000, 'especie'
    );
    const topSpecies = speciesOut?.[0];
    let especie: AiPrefill['especie'] = '';
    let especieConf = 0;
    if (topSpecies?.score > 0.6) {
      especieConf = topSpecies.score;
      if (topSpecies.label.includes('dog')) especie = 'cao';
      else if (topSpecies.label.includes('cat')) especie = 'gato';
      else especie = 'outro';
    }

    // 2) Cores — top 2 acima de 0.15.
    let cores: string[] = [];
    let coresConf = 0;
    try {
      const colorOut: any = await withTimeout(
        clf(url, COLOR_LABELS.map((c) => c.en)),
        20000, 'cores'
      );
      const picked = (colorOut || [])
        .filter((r: any) => r.score > 0.15)
        .slice(0, 2);
      cores = picked.map((r: any) => COLOR_LABELS.find((c) => c.en === r.label)?.pt).filter(Boolean) as string[];
      coresConf = picked[0]?.score ?? 0;
    } catch { /* mantém vazio */ }

    // 3) Raça — classificador ImageNet gratuito; só preenche com mapa inequívoco + score ≥ 0.30.
    let raca = '';
    let racaConf = 0;
    if (especie === 'cao' || especie === 'gato') {
      try {
        const breedClf = await withTimeout(getBreedClassifier(), 40000, 'load-breed');
        const out: any = await withTimeout(breedClf(url), 25000, 'raca');
        const top5 = (out || []).slice(0, 5);
        for (const cand of top5) {
          const key = String(cand.label || '').toLowerCase().trim().split(',')[0];
          const mapped = BREED_ALIAS[key];
          if (!mapped || cand.score < 0.3) continue;
          // Coerência espécie x raça: ignora raça de gato em foto de cão e vice-versa.
          const isCatBreed = ['Persa', 'Siamês', 'Egyptian Mau'].includes(mapped);
          if (especie === 'cao' && isCatBreed) continue;
          if (especie === 'gato' && !isCatBreed) continue;
          raca = mapped;
          racaConf = cand.score;
          break;
        }
      } catch { /* mantém vazio = não identificado */ }
    }

    URL.revokeObjectURL(url);
    return {
      especie, raca, cores,
      source: 'ia',
      confidence: { especie: especieConf, raca: racaConf, cores: coresConf },
    };
  } catch (e) {
    console.warn('[petAiPrefill] fallback (semana IA):', e);
    try { URL.revokeObjectURL(url); } catch { /* noop */ }
    await new Promise((r) => setTimeout(r, 600));
    return FALLBACK;
  }
}
