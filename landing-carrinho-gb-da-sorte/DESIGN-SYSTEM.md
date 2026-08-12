# Design System GBarbosa — tokens aplicados

Tokens usados na landing page **Carrinho GB da Sorte**, declarados como custom
properties em `:root` no `index.html`.

> ⚠️ **Origem dos valores.** O ambiente desta sessão bloqueia acesso de rede a
> `gbarbosa.com.br` e `bradescoseguros.com.br`, então o design system foi
> **reconstruído a partir do conhecimento da marca**, não extraído do CSS de
> produção. Antes de publicar, confira os hexadecimais, a fonte e os logotipos
> contra o manual de marca oficial e substitua os placeholders marcados no HTML.
>
> A **estrutura** da página, por outro lado, foi espelhada das capturas da LP
> original de contratação por QR Code (Max Prêmios Cem) fornecidas pelo autor.

## Cor

| Token | Hex | Uso |
|---|---|---|
| `--gb-red` | `#E30613` | Primária: header, CTAs, preços, numeração de passos |
| `--gb-red-700` | `#B80410` | Hover e profundidade |
| `--gb-red-900` | `#7A020B` | Texto sobre amarelo, fundo da seção de contratação |
| `--gb-yellow` | `#FFD100` | Acento: etiquetas de preço, faixa de números, destaques |
| `--gb-yellow-300` | `#FFE97A` | Gradientes e ilustração |
| `--gb-yellow-100` | `#FFF6D1` | Fundo de kickers e estado selecionado |
| `--gb-green` | `#00A859` | Confirmação, checks, cashback |
| `--gb-blue` | `#0B6BB4` | Informação e foco de acessibilidade |
| `--brad-red` | `#CC092F` | Endosso Bradesco Seguros (rodapé) |
| `--ink` / `--ink-70` / `--ink-45` | `#17110F` / `#4A423F` / `#7C7370` | Texto |
| `--bg` / `--bg-warm` / `--paper` | `#FAF5EC` / `#F3ECE0` / `#FFFFFF` | Superfícies |

**Proporção:** vermelho domina (header, hero, CTA principal); amarelo entra só em
oferta e preço; branco/creme sustenta o conteúdo denso.

## Tipografia

- **Display:** `Archivo Black` — títulos, preços, números. Caixa alta, `letter-spacing: -.02em`.
  Fallback: `Arial Black`, `Impact`.
- **Texto:** `Archivo` 400–800 — corpo, formulário, legais.
- Escala fluida com `clamp()`: H1 `46→92px`, H2 `32→52px`, corpo `17px`.

## Componentes

| Componente | Regra |
|---|---|
| **Botão** | Pílula (`999px`), sombra sólida inferior de 6px que "afunda" 4px no `:active` — mimetiza botão físico de encarte |
| **Card de oferta** | Branco, raio 34px, sombra difusa de 60px; sobreposto ao hero, largura máxima 720px, conteúdo centralizado |
| **Lockup do produto** | Texto em duas linhas com extrusão 3D por camadas de `text-shadow` (amarelo com contorno vinho / vermelho com contorno branco), rotações opostas de ~1,5° |
| **Stepper** | Botões circulares de 52px em vermelho com sombra sólida; input com sublinhado amarelo de 3px |
| **Onda** | SVG de duas camadas (branco 55% + branco 100%) no rodapé do hero, passando atrás do card |
| **Meio-tom** | `radial-gradient` de 15px em `soft-light` sobre o vermelho, dá textura de impresso |
| **Acordeão** | Divisórias de 1,5px, chevron em CSS que gira 180°, título vira vermelho quando aberto |
| **Card de canal** | Branco, raio 24px, ícone em quadrado `--gb-yellow-100`; eleva 3px no hover |
| **Campo** | Borda 2px, raio 14px, foco com halo vermelho 4px; estado `.invalid` em vermelho |

## Raio, sombra, espaço

`--r-md 14px` · `--r-lg 24px` · `--r-xl 34px` · `--r-pill 999px`
`--sh-card` para o card de oferta e o modal; `--sh-1/2` para cards de canal.

## Estrutura da página

Espelha a LP original de contratação por QR Code (Max Prêmios Cem):

| Original | Nesta página |
|---|---|
| Hero magenta com mascote (coelho) e onda branca | Hero vermelho GB com mascote "carrinho da sorte" e onda branca |
| Card branco com logotipo 3D do produto | Card branco com lockup 3D **Carrinho GB da Sorte** + endosso `bradesco capitalização` |
| Copy: R$ 100 / semanal / R$ 100 mil / 36 meses / 12.600 sorteios / 100% de volta | Copy: R$ 10 / semanal / R$ 1.000 em compras / 12 meses / 600 sorteios / R$ 5 de volta |
| Stepper de quantidade + "Valor total guardado" | Idem, com total, cashback e nº de chances recalculados ao vivo |
| CTA "Compre agora" (azul Bradesco) | CTA "Compre agora" (vermelho GB) abrindo o modal de contratação |
| 5 acordeões regulatórios | Mesmos 5 títulos, preenchidos para este produto |
| "Acompanhe os sorteios utilizando nossos canais" + mascote | Idem, com App/Site GBarbosa e Central de Atendimento |

O modal de contratação em 3 passos (dados → pagamento → confirmação) é um
acréscimo funcional: a LP original leva o "Compre agora" para outro fluxo.

## Pendências antes de publicar

- [ ] Substituir logotipos placeholder (GBarbosa e `bradesco capitalização`) pelos SVGs oficiais
- [ ] Substituir o mascote e o lockup 3D pela arte aprovada da campanha
- [ ] Preencher nº do processo SUSEP, telefones da Central de Atendimento e o
      canal para deficiência auditiva/fala
- [ ] Preencher os campos `[preencher]` dos acordeões: cota de sorteio, cota de
      carregamento, prazo de carência, probabilidade de contemplação e
      percentual a receber antes da carência
- [ ] Validar hexadecimais e fonte contra o manual de marca
- [ ] Ligar o formulário ao backend de emissão e ao meio de pagamento
      (o número da sorte hoje é mock de demonstração)
- [ ] Revisão de Jurídico/Compliance no texto legal e nas peças de oferta
