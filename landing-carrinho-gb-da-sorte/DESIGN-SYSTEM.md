# Design System GBarbosa — tokens aplicados

Tokens usados na landing page **Carrinho GB da Sorte**, declarados como custom
properties em `:root` no `index.html`.

> ⚠️ **Origem dos valores.** O ambiente desta sessão bloqueia acesso de rede a
> `gbarbosa.com.br` e `bradescoseguros.com.br`, então o design system foi
> **reconstruído a partir do conhecimento da marca**, não extraído do CSS de
> produção. Antes de publicar, confira os hexadecimais, a fonte e os logotipos
> contra o manual de marca oficial e substitua os placeholders marcados no HTML.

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
| **Price tag** | Bloco amarelo com furo de etiqueta (`::before`), rotação de 7°, valor em display com `sup` no `R$` |
| **Tarja diagonal** | `repeating-linear-gradient(115deg, vermelho 22px, amarelo 22px)` — divisor entre seções |
| **Meio-tom** | `radial-gradient` 14px em `soft-light` sobre áreas vermelhas, dá textura de impresso |
| **Card** | Branco, borda 2px, raio 22px; hover eleva 5px e troca borda para vermelho |
| **Cupom** | Card com entalhes circulares laterais (`::before`/`::after`) para o bloco de cashback |
| **Campo** | Borda 2px, raio 14px, foco com halo vermelho 4px; estado `.invalid` em vermelho |

## Raio, sombra, espaço

`--r-sm 8px` · `--r-md 14px` · `--r-lg 22px` · `--r-pill 999px`
`--sh-1/2/3` escalonadas em opacidade sobre `#17110F`; `--sh-red` para elementos vermelhos.
Padding de seção fluido: `clamp(52px, 8vw, 92px)`.

## Estrutura da página

Espelha o fluxo de contratação por QR Code da Bradesco Seguros:

1. Barra institucional (emissor + praças) → 2. Header fixo com CTA →
3. Hero com oferta e preço → 4. Faixa de números → 5. Como funciona (4 passos) →
6. O prêmio (carrinho de R$ 1.000) → 7. Cashback (linha do tempo 12 meses) →
8. Contratação em 3 passos com resumo fixo → 9. FAQ → 10. Legal SUSEP → 11. Rodapé.

## Pendências antes de publicar

- [ ] Substituir logotipos placeholder (GBarbosa e Bradesco Seguros) pelos SVGs oficiais
- [ ] Preencher nº do processo SUSEP e canais de SAC/Ouvidoria
- [ ] Validar hexadecimais e fonte contra o manual de marca
- [ ] Ligar o formulário ao backend de emissão e ao meio de pagamento
      (o número da sorte hoje é mock de demonstração)
- [ ] Revisão de Jurídico/Compliance no texto legal e nas peças de oferta
