# Documentação do Software: Patas em Casa 🐾

O **Patas em Casa** é uma plataforma comunitária avançada e tecnológica dedicada à localização de animais perdidos e à facilitação de adoções. O software combina design premium, inteligência artificial local e atualizações em tempo real para criar uma rede de esperança e eficiência no resgate animal.

---

## 1. Objetivo do Projeto
O objetivo principal é reduzir o tempo de separação entre tutores e seus pets, utilizando tecnologia de ponta para conectar quem perdeu com quem encontrou. O projeto prioriza a **sustentabilidade tecnológica** (IA gratuita rodando no navegador) e a **praticidade** (interface intuitiva e direta).

### Visão
Ser a ferramenta mais rápida e confiável para reencontros animais, movida pela solidariedade da comunidade e potencializada por automação inteligente.

---

## 2. Funcionalidades Principais

### 2.1. Registro de Pets Perdidos
*   **Formulário Detalhado:** Captura de raça, espécie, porte, última localização vista e fotos.
*   **Geolocalização:** Marcação precisa no mapa para auxiliar nas buscas locais.
*   **Alertas de Proximidade:** Notificação para usuários na mesma região sobre o pet desaparecido.

### 2.2. Registro de Pets Encontrados (Ação Heroica)
*   **Identificação Assistida por IA:** Uso de modelos de visão computacional (via Transformers.js) para identificar automaticamente a raça e características do pet a partir da foto.
*   **Cruzamento Instantâneo:** Assim que um pet é reportado como encontrado, o sistema busca matches imediatos na base de dados de pets perdidos.

### 2.3. Sinal de Luz (Matching em Tempo Real) 🚨
*   **O "Match" da Esperança:** Quando o sistema detecta compatibilidade entre um pet perdido e um encontrado, um overlay especial ("Sinal de Luz") é disparado instantaneamente para ambos os envolvidos.
*   **Conexão Direta:** Facilita o contato entre o herói (quem encontrou) e o tutor.

### 2.4. Mapa de Reencontros
*   **Visualização Interativa:** Mapa dinâmico mostrando pets perdidos, achados e para adoção em uma interface elegante (TileLayer customizado).
*   **Rotas de Reencontro:** Visualização de trajetos e pontos de avistamento para ajudar na busca ativa.

### 2.5. Portal de Adoção e Radar
*   **Vitrine de Adoção:** Espaço para ONGs e protetores listarem animais para adoção.
*   **Radar de Adoção:** Usuários podem configurar filtros (ex: "Quero um Golden Retriever em São Paulo") e receber notificações assim que um pet compatível entrar no sistema.

### 2.6. Gamificação: Sistema de Heróis
*   **Pontos de Herói:** Usuários ganham pontos por interações positivas (reportar pets, validar informações, realizar reencontros).
*   **Níveis de Reconhecimento:** Perfis ganham selos e níveis (ex: "Protetor Nível 2") para aumentar a confiança na comunidade.

### 2.7. Pulse Hub (Laboratório de Simulação)
*   **Ferramenta de Debug/Demo:** Painel flutuante que permite simular eventos críticos (Novo Match, Notificações de Radar) para demonstração de funcionalidades sem dependência de dados externos imediatos.

---

## 3. Tecnologia e Arquitetura

*   **Frontend:** React 18 com TypeScript, utilizando **Vite** para máxima performance de desenvolvimento.
*   **Estilização:** Vanilla CSS / Tailwind CSS com foco em **Aesthetics Premium** (glassmorphism, animações via Framer Motion, paleta de cores orgânica: `#2E4036` Verde Floresta, `#CC5833` Terracota).
*   **Backend & Real-time:** **Supabase** (PostgreSQL) para armazenamento de dados e `supabase-js` para inscrições em tempo real via WebSockets.
*   **Inteligência Artificial:** **Transformers.js** para processamento de IA diretamente no hardware do usuário (Edge AI), eliminando custos de API de terceiros.
*   **Mapas:** **React-Leaflet** para renderização de mapas interativos e geocodificação via OpenStreetMap (Nominatim).

---

## 4. Fluxos de Usuário

1.  **Entrada:** O usuário passa por um "Gate" que convida ao login ou modo convidado.
2.  **Reporte:** Ao encontrar um animal, o usuário clica em "Encontrei um Pet", tira/sobe uma foto, a IA identifica a raça, e o registro é salvo.
3.  **Match:** O sistema detecta um pet perdido com as mesmas características na região. O "Sinal de Luz" aparece.
4.  **Resgate:** O tutor e o herói se comunicam, o pet é devolvido, e o sistema marca como "Reencontrado", gerando pontos de herói para o salvador.

---

## 5. Próximos Passos e Roadmap
- [ ] Implementação de Chat Interno Seguro.
- [ ] Integração com APIs de Clínicas Veterinárias.
- [ ] Aplicativo Mobile Nativo (PWA já disponível).
- [ ] Expansão do modelo de IA para detecção de comportamento/saúde por foto.

---
*Documento gerado em 12 de Maio de 2026 pela Antigravity AI.*
