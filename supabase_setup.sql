-- Habilitar extensões necessárias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector"; -- Necessário para busca por similaridade da IA

-- Criar tabela de pets
CREATE TABLE IF NOT EXISTS public.pets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    owner_id TEXT NOT NULL, -- ID do usuário (pode ser obtido via Supabase Auth ou ID temporário)
    type TEXT NOT NULL CHECK (type IN ('lost', 'found', 'adopt')),
    name TEXT,
    breed TEXT,
    species TEXT NOT NULL CHECK (species IN ('cao', 'gato', 'outro')),
    description TEXT,
    images TEXT[] DEFAULT '{}',
    location JSONB NOT NULL, -- Armazena {lat: number, lng: number, address: string}
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'resolved')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    shelter_details TEXT,
    embedding VECTOR(512) -- Vetor do CLIP (Xenova/clip-vit-base-patch32), 512 dimensões
);

-- Habilitar RLS (Row Level Security) - opcional para desenvolvimento
ALTER TABLE public.pets ENABLE ROW LEVEL SECURITY;

-- Políticas de acesso básicas (Acesso de leitura público para todos)
CREATE POLICY "Leitura pública de pets" 
ON public.pets FOR SELECT 
USING (true);

CREATE POLICY "Inserção pública de pets" 
ON public.pets FOR INSERT 
WITH CHECK (true);

-- Realtime: sem esta linha o app NÃO recebe alertas automáticos de novos avistamentos.
-- Rode uma vez no SQL Editor do dashboard (o setup local não tem permissão para isso).
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.pets;

-- Função de busca vetorial customizada para cruzamento de matches
CREATE OR REPLACE FUNCTION match_pets(
  query_embedding VECTOR(512),
  match_threshold FLOAT,
  match_count INT,
  raio_km FLOAT,
  lat_atual FLOAT,
  lng_atual FLOAT
)
RETURNS TABLE (
  id UUID,
  owner_id TEXT,
  type TEXT,
  name TEXT,
  breed TEXT,
  species TEXT,
  description TEXT,
  images TEXT[],
  location JSONB,
  status TEXT,
  created_at TIMESTAMP WITH TIME ZONE,
  similarity FLOAT,
  distancia_km FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.owner_id,
    p.type,
    p.name,
    p.breed,
    p.species,
    p.description,
    p.images,
    p.location,
    p.status,
    p.created_at,
    1 - (p.embedding <=> query_embedding) AS similarity,
    -- Cálculo de distância aproximada em km baseado na fórmula de Haversine simplificada
    (6371 * acos(
        cos(radians(lat_atual)) * 
        cos(radians((p.location->>'lat')::float)) * 
        cos(radians((p.location->>'lng')::float) - radians(lng_atual)) + 
        sin(radians(lat_atual)) * 
        sin(radians((p.location->>'lat')::float))
    ))::float AS distancia_km
  FROM public.pets p
  WHERE 
    p.status = 'active'
    AND (p.embedding IS NOT NULL)
    AND (1 - (p.embedding <=> query_embedding)) > match_threshold
    AND (
      -- Se a distância for especificada
      raio_km IS NULL OR 
      (6371 * acos(
          cos(radians(lat_atual)) * 
          cos(radians((p.location->>'lat')::float)) * 
          cos(radians((p.location->>'lng')::float) - radians(lng_atual)) + 
          sin(radians(lat_atual)) * 
          sin(radians((p.location->>'lat')::float))
      )) <= raio_km
    )
  ORDER BY similarity DESC
  LIMIT match_count;
END;
$$;

-- ============================================================================
-- CHAT INTERNO SEGURO & CONFIANÇA PROGRESSIVA (SEM WHATSAPP / CUSTO ZERO)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.match_sessions (
    match_key TEXT PRIMARY KEY,
    tutor_validated BOOLEAN NOT NULL DEFAULT FALSE,
    heroi_validated BOOLEAN NOT NULL DEFAULT FALSE,
    trust_stage TEXT NOT NULL DEFAULT 'anonymous' CHECK (trust_stage IN ('anonymous', 'verified')),
    tutor_display_name TEXT,
    heroi_display_name TEXT,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.match_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    match_key TEXT NOT NULL,
    sender_role TEXT NOT NULL CHECK (sender_role IN ('tutor', 'heroi')),
    sender_device_id TEXT NOT NULL,
    message_type TEXT NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'photo', 'validation')),
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

ALTER TABLE public.match_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Leitura pública match_sessions" ON public.match_sessions FOR SELECT USING (true);
CREATE POLICY "Inserção pública match_sessions" ON public.match_sessions FOR INSERT WITH CHECK (true);
CREATE POLICY "Atualização pública match_sessions" ON public.match_sessions FOR UPDATE USING (true);

CREATE POLICY "Leitura pública match_messages" ON public.match_messages FOR SELECT USING (true);
CREATE POLICY "Inserção pública match_messages" ON public.match_messages FOR INSERT WITH CHECK (true);

-- Para chat em tempo real no Supabase, habilite também no SQL Editor:
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.match_messages;
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.match_sessions;
