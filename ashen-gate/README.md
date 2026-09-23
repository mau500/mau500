# The Ashen Gate

Jogo 3D de ação no estilo *soulslike*, feito para o navegador com [Three.js](https://threejs.org/).
Antoni Gaudí desperta numa Barcelona coberta pela **Grande Fuligem** e precisa devolver a
natureza à cidade, passando pelas próprias obras.

## Como jogar

Os módulos ES precisam de um servidor HTTP (abrir o `index.html` direto do disco não funciona):

```bash
cd ashen-gate
python3 -m http.server 8080
```

Abra <http://localhost:8080> no navegador. É preciso internet para baixar o Three.js e as fontes.

### Controles

| Ação | Teclado e mouse | Controle |
|---|---|---|
| Andar / correr | W A S D / segurar Shift | analógico esquerdo / segurar B |
| Câmera | mouse | analógico direito |
| Rolar (invulnerável no giro) | Espaço (parado: recua) | B |
| Golpe (combo de 2) | clique esquerdo | RB |
| Golpe forte | clique direito ou F | RT |
| Travar a mira | Q, Tab ou botão do meio | R3 ou LB |
| Frasco de orvalho (cura) | R | X |
| Interagir | E | A |
| Pausa / som | Esc / M | Start |

No celular aparecem um joystick virtual e botões de ação.

## O mundo

| Área | Obra de Gaudí | O que acontece |
|---|---|---|
| Pátio inicial | Pavilhões Güell e o Portão do Dragão | Tutorial e a primeira fonte |
| Oeste | Park Güell: pavilhões, Sala Hipostila, banco serpenteante | Chefe **El Drac de Cinza**, a salamandra |
| Leste | Passeig de Gràcia: Casa Batlló e La Pedrera | Guerreiros-chaminé e os altares de trencadís |
| Norte | Sagrada Família | Chefe final **O Colosso de Fuligem** |

### Como a cidade fica mais verde

- **Derrotar a Poluição**: Cascas de Fuligem, Névoas Ácidas e Guerreiros-Chaminé soltam *seiva* e, às vezes, sementes.
- **Purificar fontes**: as fontes são as "fogueiras" do jogo. Descansar nelas recupera vida e frascos, marca o ponto de retorno, permite subir de nível e viajar entre fontes, mas faz os inimigos voltarem.
- **Plantar sementes**: 13 pontos de terra fértil. Cada árvore reverdece o entorno e cura quem fica à sua sombra.
- **Reconstruir obras**: 5 fragmentos de trencadís restauram a Casa Batlló (+1 frasco) e mais 5 restauram La Pedrera (mais fôlego). Vencer a salamandra devolve a cor ao Park Güell.

O medidor **Natureza** sobe a cada conquista. Com ele, o céu clareia, a neblina recua, as chaminés
industriais param de fumegar, a grama nasce e as árvores secas ganham folhas. O Portal da Natividade
só se abre depois da salamandra e das duas casas do Passeig.

Ao morrer você "vira cinza": a seiva fica no chão e pode ser recuperada, desde que você não morra de novo antes.
O progresso é salvo automaticamente no `localStorage` do navegador.

## Estrutura

```
ashen-gate/
├── index.html        interface, HUD e estilos
└── src/
    ├── main.js       inicialização, laço principal, título e pausa
    ├── game.js       regras: progresso, fontes, morte, chefes, salvamento
    ├── world.js      montagem do mapa, interações e transição cinza → verde
    ├── landmarks.js  obras de Gaudí e cenário (primitivas low-poly)
    ├── models.js     Gaudí, inimigos e chefes
    ├── player.js     movimento, rolamento, combate e animação
    ├── enemies.js    IA, chefes, projéteis, ondas de choque
    ├── eco.js        shader das "zonas verdes" que devolvem a cor ao mundo
    ├── layout.js     posições de tudo no mapa
    ├── camera.js     câmera em terceira pessoa com trava de mira
    ├── hud.js        barras, avisos e menus
    ├── fx.js         partículas e cinza/pólen no ar
    ├── input.js      teclado, mouse, controle e toque
    ├── audio.js      sons sintetizados (Web Audio)
    ├── textures.js   texturas procedurais (trencadís, panot, pedra)
    └── physics.js    colisão no plano e utilitários
```

Não há arquivos de modelo, imagem ou som: tudo é gerado por código.
