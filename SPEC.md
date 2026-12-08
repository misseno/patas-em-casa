# Especificação Técnica e Funcional: Patas em Casa 🐾

> **Versão:** 2.0.0 (Blindada pelo Samaritano Sistemas)  
> **Última Atualização:** 28 de Setembro de 2026  
> **Status do Documento:** Especificação Oficial & Contrato de QA (Source of Truth)

---

## 1. Visão Geral do Sistema

O **Patas em Casa** é uma plataforma comunitária de alta tecnologia voltada para a localização rápida de animais perdidos, resgate solidário e facilitação de adoções responsáveis.
O software opera com foco em **Custo Zero de Infraestrutura** e **Privacidade**, executando **Inteligência Artificial Local (Edge AI)** no navegador do usuário para reconhecimento biométrico de pets e efetuando cruzamentos em tempo real (*Sinal de Luz 🚨*) entre animais perdidos e encontrados.

---

## 2. Matriz Semântica de Status & Ciclo de Vida

A classificação dos pets segue estritamente a matriz abaixo para garantir clareza operacional:

| Status | Chave (`type`/`status`) | Cor da Etiqueta | Descrição | Título Padrão | Visibilidade no Mapa |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **Pet Perdido** | `lost` | 🔴 Vermelho (`#EF4444`) | Tutor perdeu o animal e está em busca ativa na região. | `"Nome do Pet"` ou `"Pet Perdido"` | Ativo permanente até resolução |
| **Pet Avistado** | `spotted` / `found` | 🟠 Laranja (`#F59E0B`) | Animal visto solto na rua, mas **não recolhido**. | `"Pet Avistado"` | Ativo por 7 dias ou até resgate |
| **Pet Resgatado** | `rescued` | 🔵 Azul Ciano (`#0EA5E9`) | Herói/ONG recolheu o pet e está com ele seguro. | `"Pet Resgatado"` | Ativo até entrega ao tutor |
| **Pet Reencontrado** | `reunited` / `resolved` | 🟢 Verde (`#10B981` 🎉) | **FINAL FELIZ!** O tutor reencontrou o animal. | `"Pet Reencontrado"` | **48h comemorativo**, depois arquivado |
| **Para Adoção** | `adopt` | 🟤 Terracota (`#CC5833`) | Animal disponível em abrigo ou lar temporário. | Nome do Pet | Ativo até conclusão da adoção |

### 2.1. Regras de Permissão de Resolução (`reunited`)
- **Ação Direta do Tutor:** O tutor que cadastrou o pet (validado por `getMyPetIds()` no dispositivo ou por sessão autenticada) possui o botão direto e instantâneo **"Reencontrei meu Pet 🎉"**.
- **Sinalização Colaborativa:** Terceiros/Heróis podem clicar em *"Pet foi devolvido ao dono"*. Isso gera um alerta de confirmação na tela do tutor. Se o tutor confirmar (ou não contestar em 48h), o status é promovido a `reunited`.
- **Prevenção de Fraude:** Ninguém além do tutor ou confirmação mútua pode encerrar sumariamente um alerta ativo de pet perdido.

---

## 3. UI/UX, Formulários & Geolocalização

### 3.1. Foto da Plaquinha (Identificação Nítida)
- O formulário de reporte (`FoundPetModal`) possui o campo dedicado: *"Nome na plaquinha (se tiver)"* com botão de ação `📷 Foto Plaquinha`.
- A foto da plaquinha é anexada como **imagem secundária** do pet.
- **Regra Rígida de IA:** A foto da plaquinha **NUNCA** ocupa o índice 0 do vetor de fotos (`images[0]`), evitando que o modelo de visão computacional leia texto/metal em vez da anatomia do pet.

### 3.2. Sistema de Collapse Inteligente (`+` / `-`)
1. Ao selecionar a foto principal, a IA analisa a imagem (scanline animado de ~1.5s).
2. A IA sugere automaticamente **Espécie**, **Raça** e **Cores**.
3. O bloco de upload de fotos **se recolhe automaticamente** em uma barra compacta (`📸 N fotos anexadas`), revelando todo o formulário e o botão de envio sem exigir rolagem na tela mobile.
4. O usuário pode alternar a qualquer momento entre `[+] Expandir Fotos` e `[-] Recolher Fotos`.

### 3.3. Fallback de Localização (Quando o GPS for Negado)
- **Caminho Feliz (GPS Ativo):** O navegador obtém as coordenadas do dispositivo com alta precisão (`navigator.geolocation`).
- **Caminho Alternativo (GPS Negado ou Inacessível):**
  1. O sistema não bloqueia o usuário; abre imediatamente um campo de entrada de texto: *"Digite o endereço, rua ou ponto de referência"*.
  2. Geocodificação automática via OpenStreetMap (Nominatim API) com *debounce* de 500ms.
  3. O mapa posiciona o alfinete na localização encontrada, permitindo que o usuário dê um toque/clique no mapa para ajuste fino exato.

---

## 4. Sinal de Luz 🚨 (Matching em Tempo Real)

### 4.1. Gatilho do Sinal de Luz
O overlay do **Sinal de Luz** é disparado quando:
$$\text{Similaridade Cosseno} \ge 85\% \quad \text{E} \quad \text{Distância Geodésica} \le 15\text{km}$$

### 4.2. Múltiplos Matches (Carrossel Interativo + Lista Comparativa)
Se houver mais de um pet compatível no raio de 15 km:
- **Visão Principal (Impacto Visual):** O alerta abre com um **Carrossel Deslizante** (*swipe* em mobile). Cada card exibe a **Foto do Pet Encontrado** vs **Foto do Candidato Perdido** lado a lado, selo de compatibilidade (ex: `96% Match • a 2.1 km`) e botão de ação direta *"Chamar Tutor no WhatsApp"*.
- **Visão Analítica (Lista Completa):** Um botão *"Ver Todos os Candidatos"* expande a listagem comparativa, ordenada pela pontuação composta:
  $$\text{Score} = (\text{Similaridade} \times 0.7) + \left(1 - \frac{\text{Distância}}{15}\right) \times 0.3$$
  Exibindo fotos, distância exata, data do sumiço e detalhes da coleira/plaquinha.

---

## 5. Homenagem aos Heróis & Política de Custo Zero (Supabase Free)

### 5.1. Card de Homenagem Dinâmico ao Herói
No momento em que o reencontro é confirmado:
- O app gera uma tela comemorativa: **Tributo ao Herói**.
- Mensagens dinâmicas e emocionantes são sorteadas (ex: *"Você devolveu a paz e a alegria a uma família. Sua atitude foi grandiosa!"*).
- Disponibiliza um botão de **1 clique: "Compartilhar Homenagem"** para exportação visual no WhatsApp, Instagram e LinkedIn.

### 5.2. Ciclo de Vida do Marcador no Mapa
- **Por 48 Horas:** O marcador do pet vira a medalha verde festiva (`🎉 Reencontrado`), permanecendo visível no mapa para inspirar a comunidade e celebrar o resultado.
- **Após 48 Horas:** O marcador é automaticamente arquivado da camada ativa do mapa operacional, garantindo que o mapa permaneça limpo e focado nos pets que continuam desaparecidos.

### 5.3. Expurgo Inteligente de Storage (Economia de Quota do Banco)
- **Após 30 Dias do Reencontro:** As fotos pesadas (`images[]`) e os vetores de embedding são removidos do bucket de Storage do Supabase.
- **Histórico Leve:** O registro textual do pet e do herói é mantido como memorial leve (pesando menos de 1 KB), garantindo que o app opere perpetuamente dentro do plano gratuito sem risco de bloqueio.

---

## 6. Arquitetura de Inteligência Artificial (Edge AI)

### 6.1. Pipeline e Modelo Local
- **Biblioteca:** `@xenova/transformers` (Transformers.js) rodando em WebAssembly/ONNX via navegador.
- **Modelo:** `Xenova/clip-vit-base-patch32` (Visão Computacional - Feature Extraction).
- **Vetor Visual:** Vetor de 512 dimensões normalizado L2 ($||v||_2 = 1$).
- **Invariância:** Extrai invariantes anatômicos (focinho, pelagem, padrão de orelhas e olhos), operando de forma agnóstica à câmera (iPhone, Android, webcam).

### 6.2. Proteções Técnicas de IA
- **Limite de Imagem:** Máximo de 8MB por arquivo. Fotos no formato HEIC de iPhones são convertidas para JPEG via canvas antes do processamento.
- **Timeout & Retry de Pesos ONNX:** Timeout de 15 segundos para download dos pesos. Caso falhe, exibe barra de progresso com opção de retry ou prosseguimento com cadastro manual.

---

## 7. Banco de Dados, Conectividade & Modo Mock

### 7.1. Schema PostgreSQL (Supabase)
- **Tabela `pets`:**
  - `id`: UUID (PK, `gen_random_uuid()`)
  - `type`: `VARCHAR(20)` (`lost`, `spotted`, `rescued`, `reunited`, `adopt`)
  - `name`: `TEXT`
  - `breed`: `TEXT`
  - `species`: `VARCHAR(10)` (`cao`, `gato`, `outro`)
  - `description`: `TEXT`
  - `images`: `TEXT[]` (URLs públicas; `images[0]` é a foto do pet)
  - `location`: `JSONB` `{lat: float, lng: float, address: text}`
  - `status`: `VARCHAR(20)` (`active`, `resolved`, `archived`)
  - `embedding`: `VECTOR(512)`
  - `resolved_at`: `TIMESTAMPTZ` (timestamp do reencontro, base para os expurgos de 48h e 30d)
  - `created_at`: `TIMESTAMPTZ` (UTC)

### 7.2. Resiliência de Conexão e Mock Mode
- Se `VITE_SUPABASE_URL` estiver ausente ou o banco gratuito estiver pausado:
  - O app ativa automaticamente o `IS_MOCK_MODE` via `localStorage` sem travar a interface do usuário.
  - Alertas locais continuam funcionando no dispositivo do usuário.

---

## 8. Matriz de Aceite para QA (Closed-Loop QA)

| ID | Cenário / Feature | Caminho Feliz (Happy Path) | Caminho Alternativo / Falha | Critério de Aceite QA |
| :--- | :--- | :--- | :--- | :--- |
| **QA-01** | Upload de Plaquinha | Usuário anexa foto do pet e foto da placa. | Usuário envia apenas a foto da placa sem o pet. | `images[0]` é sempre o animal. A plaquinha fica em `images[1]`. |
| **QA-02** | Geolocalização Negada | GPS ativo obtém lat/lng instantâneas. | Usuário bloqueia GPS no browser. | Input de endereço aparece; Nominatim retorna coordenadas; Alfinete fica ajustável. |
| **QA-03** | Sinal de Luz (Match) | Match $\ge 85\%$ e raio $\le 15\text{km}$ abre overlay com carrossel. | Sem matches na região. | Cadastro conclui normalmente e alfinete fica visível no mapa sem abrir overlay. |
| **QA-04** | Resolução do Caso | Tutor clica em "Reencontrado". Alfinete vira verde festivo. | Terceiro tenta marcar como resolvido. | Tutor recebe pedido de confirmação; status só vira `reunited` após aceite. |
| **QA-05** | Ciclo do Mapa 48h | Pet `reunited` fica 48h com pin festivo no mapa. | Passadas 48 horas da data em `resolved_at`. | Pin desaparece do mapa de buscas ativas automaticamente. |

---

## 9. Scripts e Comandos Operacionais

```bash
# Desenvolvimento local
npm run dev

# Validação estrita de TypeScript e Build
npm run build

# Testar conexão ativa com o banco Supabase
npm run test-db

# Reativar banco pausado por inatividade
npm run wake-db
```
