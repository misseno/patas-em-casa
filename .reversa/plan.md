# Plano de Exploração — Patas em Casa

> Criado pelo Reversa em 2026-09-16
> Marque cada tarefa com ✅ quando concluída.
> Você pode editar este plano antes de iniciar: adicione, remova ou reordene tarefas conforme necessário.

---

## Fase 1: Reconhecimento 🔍

- [ ] **Scout** — Mapeamento de estrutura de pastas, stack (React/Vite/TS, Supabase, Transformers.js, Leaflet)
- [ ] **Scout** — Análise de dependências e configurações de build
- [ ] **Scout** — Identificação de entry points, schemas de banco (Supabase SQL) e scripts auxiliares

## Decisão de organização das specs 🗂️

> Entre o Scout e o Arqueólogo, o Reversa pergunta como você quer organizar as specs (por módulo, caso de uso, endpoint, híbrida, por features ou customizada). A escolha fica persistida em `.reversa/config.toml`.

## Fase 2: Escavação 🏗️

> O Reversa preenche esta seção com os módulos reais após o Scout concluir o reconhecimento.

- [ ] **Arqueólogo** — Análise dos módulos identificados pelo Scout (Localização de Pets, Matching/Sinal de Luz, Edge AI, Adoção, Gamificação)

## Fase 3: Interpretação 🧠

- [ ] **Detetive** — Arqueologia Git e decisões arquiteturais (ADRs retroativos)
- [ ] **Detetive** — Regras de matching de pets perdidos/encontrados e máquinas de estado
- [ ] **Detetive** — Políticas de segurança e RLS (Row Level Security no Supabase)
- [ ] **Arquiteto** — Diagramas C4 (Contexto, Containers, Componentes da SPA + Supabase)
- [ ] **Arquiteto** — Modelo de Dados ERD completo (PostgreSQL/Supabase)
- [ ] **Arquiteto** — Spec Impact Matrix

## Fase 4: Geração 📝

- [ ] **Redator** — Specs SDD por componente e feature
- [ ] **Redator** — Contratos de integração com Supabase (tabelas, RPCs, realtime)
- [ ] **Redator** — User Stories (fluxo do tutor, fluxo do herói, radar de adoção)
- [ ] **Redator** — Matriz Código/Spec

## Fase 5: Revisão ✅

- [ ] **Revisor** — Revisão cruzada de specs
- [ ] **Revisor** — Resolução de lacunas com o usuário
- [ ] **Revisor** — Relatório de confiança final

---

## Agentes Independentes

- [ ] **Visor** — Análise de interface e componentes visuais (Framer Motion / Tailwind)
- [ ] **Data Master** — Análise aprofundada do banco de dados (PostgreSQL/Supabase)
- [ ] **Design System** — Extração do sistema de design (paleta Verde Floresta, Terracota, glassmorphism)
