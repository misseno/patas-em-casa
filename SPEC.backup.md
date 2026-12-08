# Especificação Técnica e Funcional: Patas em Casa 🐾

> **Versão:** 1.2.0  
> **Última Atualização:** 05 de Setembro de 2026  
> **Status do Documento:** Especificação Oficial (Source of Truth)

---

## 1. Visão Geral do Sistema

O **Patas em Casa** é uma plataforma tecnológica e comunitária para localização rápida de animais perdidos, resgate voluntário e mediação de adoções. A plataforma utiliza **Inteligência Artificial Local (Edge AI)** no navegador para reconhecer características visuais de pets e efetuar cruzamentos em tempo real entre animais perdidos e avistados/resgatados.

---

## 2. Matriz Semântica de Status e Regras de Negócio

A classificação de status dos pets segue estritamente a matriz semântica abaixo para evitar ambiguidades visuais e garantir a clareza para a comunidade:

| Status | Chave (`type`/`status`) | Cor da Etiqueta | Descrição | Título Padrão (Sem Plaquinha) |
| :--- | :---: | :---: | :--- | :--- |
| **Pet Perdido** | `lost` | 🔴 Vermelho (`#EF4444`) | O tutor perdeu o animal e está em busca ativa na região. | `"Tobias"` ou `"Pet Perdido"` |
| **Pet Avistado** | `spotted` / `found` | 🟠 Laranja (`#F59E0B`) | O animal foi **visto solto na rua**, mas **não foi recolhido**. | `"Pet Avistado"` |
| **Pet Resgatado** | `rescued` | 🔵 Azul Ciano (`#0EA5E9`) | O **Herói/ONG recolheu o pet** e está com ele seguro aguardando o tutor. | `"Pet Resgatado"` |
| **Pet Reencontrado** | `reunited` / `resolved` | 🟢 Verde (`#10B981` 🎉) | **FINAL FELIZ!** O tutor reencontrou o pet. Reservado exclusivamente para a devolução concluída. | `"Pet Reencontrado"` |
| **Para Adoção** | `adopt` | 🟤 Terracota (`#CC5833`) | Animal disponível em abrigo ou lar temporário para adoção responsável. | Nome do Pet |

---

## 3. Especificação de UI/UX e Formulários

### 3.1. Foto da Plaquinha (Identificação Nítida)
- O formulário de reporte (`FoundPetModal`) possui um campo dedicado: *"Nome na plaquinha (se tiver)"*.
- Dentro desse campo há um botão de ação com ícone de câmera (`📷 Foto Plaquinha`).
- A foto da plaquinha é anexada como **imagem secundária** do pet.
- **Regra da IA:** A foto da plaquinha **NUNCA** ocupa a posição 0 do vetor de fotos, evitando que o modelo de visão computacional leia metal/texto no lugar das características anatômicas do pet.

### 3.2. Sistema de Collapse Inteligente (`+` / `-`)
- **Problema resolvido:** Formulários em telas pequenas/móveis ficavam longos exigindo rolagem de scrollbar.
- **Comportamento:**
  1. Ao selecionar uma foto, a IA analisa a imagem (1.5s com efeito scanline animado).
  2. A IA preenche automaticamente **Espécie**, **Raça** e **Cores**.
  3. O bloco de fotos **se recolhe automaticamente** em uma barra compacta (`📸 N fotos anexadas`), revelando todo o formulário e o botão de ação sem necessidade de rolar a página.
  4. O usuário pode alternar a qualquer momento entre `[+] Expandir Fotos` e `[-] Recolher Fotos`.

### 3.3. Galeria nos Cards e Tela de Detalhes
- Cards de pets com foto de plaquinha exibem a etiqueta **`🏷️ Plaquinha`**.
- Na tela de detalhes do pet (`selectedPet`), é disponibilizado um seletor de miniaturas para alternar instantaneamente entre a **"Foto do Pet"** e a **"Foto da Plaquinha"**.

---

## 4. Arquitetura de Inteligência Artificial (Edge AI)

### 4.1. Modelo e Pipeline
- **Biblioteca:** `@xenova/transformers` (Transformers.js) executando 100% no navegador (WebAssembly / ONNX).
- **Modelo:** `Xenova/clip-vit-base-patch32` (Visão Computacional - Feature Extraction).
- **Vetor Visual (Embedding):** Gera um vetor de 512 dimensões normalizado L2.

### 4.2. Invariância por Dispositivo e Câmera
- O modelo extrai invariantes semânticos da fisionomia do pet (olhos, focinho, padrão de manchas, pelagem).
- O sistema é **independente do aparelho utilizado** (celular Android, iPhone, tablet ou câmera profissional).
- A comparação de dois vetores utiliza **similaridade de cosseno** ($1 - \text{cosseno\_distancia}$). Matches com **$\ge 85\%$ de similaridade** e distância $\le 15\text{km}$ acionam o **Sinal de Luz 🚨**.

---

## 5. Banco de Dados e Conectividade (Supabase)

### 5.1. Tabela `pets` (PostgreSQL)
- `id`: UUID (Primary Key)
- `type`: `lost` | `spotted` | `rescued` | `reunited` | `adopt`
- `name`: Text
- `breed`: Text
- `species`: `cao` | `gato` | `outro`
- `description`: Text
- `images`: Text[] (Array de URLs públicos das imagens; `images[0]` é a foto do animal)
- `location`: JSONB `{lat, lng, address}`
- `status`: `active` | `resolved`
- `embedding`: `VECTOR(384)` ou `VECTOR(512)` para buscas vetoriais rápidas
- `created_at`: Timestamp UTC

### 5.2. Gestão de Conexão e Banco Pausado
No plano gratuito do Supabase, o banco pode ser pausado por inatividade. O projeto possui scripts dedicados para diagnósticos:
- `npm run test-db`: Testa a conexão com o banco e realiza consulta à tabela `pets`.
- `npm run wake-db`: Envia requisição de restore via API do Supabase caso o projeto esteja pausado.

---

## 6. Scripts e Comandos do Projeto

```bash
# Desenvolvimento local
npm run dev

# Validação de TypeScript e Build de Produção
npm run build

# Testar conexão com o banco Supabase
npm run test-db

# Reativar banco pausado (requer SUPABASE_ACCESS_TOKEN)
npm run wake-db
```

---
*Patas em Casa — Conectando heróis, tutores e pets através de IA e solidariedade.*
