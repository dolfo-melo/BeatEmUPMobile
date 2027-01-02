# BeatEmUpMobile — v0.1 Alpha

A focused mobile adaptation of the original Sunset Brawler demo. The five original stages, combat, sprites, audio paths and phase backgrounds are preserved.

- Landscape layout with original 4:3 canvas, HUD overlay and thumb controls.
- Joystick supports diagonal motion and independent simultaneous attack presses.
- JAB, strong attack, dodge and special; special remains locked until unlocked in the original progression.
- Pauses in mobile portrait or when the tab/app is hidden. Keyboard WASD, J/K/L/E and P/Esc still work.
- Removes CDN UI requirements; Android package is independent.

## Local web
`npm ci`, `npm test`, `npm run dev` or `npm run build`.

## Android
JDK 21, Android SDK 35 and build tools 35.0.0. `npm run android:apk` generates the Capacitor project, locks landscape, requests immersive mode and produces `android/app/build/outputs/apk/debug/app-debug.apk`. System bars may temporarily appear on swipe; native Android policy controls them. On GitHub Actions the debug APK and web dist are intended as downloadable artifacts.

## Testing
Use a real phone in landscape: hold movement and attack together, release either finger, test diagonal/dodge, switch orientation, suspend and return, pause/resume and confirm all five stages. The native build and device gestures must be validated on Android. No changes to background artwork in this patch.

## v0.6 Alpha — dois modos independentes

- Beat 'em Up: a demo clássica conserva as regras e sprites originais; Nova Demo usa os cinco atlas normalizados (protagonista, EnemieOne, EnemieTwo, BossOne, BossTwo), efeitos de combate e as cinco fases existentes. O final do tutorial oferece acesso direto à Nova Demo.
- Luta Street Fight: escolha do jogador e rival (inclusive chefes), seis cenários existentes, dificuldade, tempo, melhor de 1/3/5 e efeitos gráficos. Todos os lutadores usam o mesmo conjunto de comandos, com parâmetros de velocidade/força distintos; ainda sem golpes exclusivos para cada um.
- Animação visual amostrada a 24 Hz, mantendo a simulação de combate a 60 Hz. Atlas de 16 poses por personagem com movimento interpolado por transformação; não são 24 desenhos inéditos por segundo.
- Prévia narrativa ao final do tutorial: aparição do Maromba junto aos quiosques. Diálogos provisórios para desenvolver o capítulo.

## v0.7 Alpha — exploração e Motion Comic

- Modo História: mantém vídeo, tutorial, convocação e combate contra seis reforços; Maromba permanece o antagonista inicial. Após a abertura do capítulo, a HQ oficial recapitula a confusão e libera a exploração lateral da orla.
- Orla: panorama oficial, câmera horizontal limitada ao cenário, salto com gravidade e colisão nos bancos, vendedor de coco oficial, objetivos de proximidade e checkpoint local (orla, quiosque, partida). Controle: joystick/A-D/setas, PULAR/Espaço, AÇÃO/E. Pausa ao sair de foco ou girar o aparelho.
- Motion Comic: faixas das colagens oficiais, avanço automático, manual, pausa e pular. Balões originais mantidos; sem dublagem. O quiosque revela rumores, não o chefe; a partida encerra o recorte jogável. As páginas posteriores do Caranguejão permanecem na biblioteca para não antecipar a revelação.
- Arquivos de origem: 188084.webp (prólogo), 188109.webp (quiosque), 188106.webp (lendas), 188116.webp (partida), Passeio costeiro tropical ao entardecer.png e Vendedor de coco idoso.png (convertidos para WebP para mobile).
- Demo clássica, Nova Demo e Street Fight permanecem independentes. Android necessita teste no aparelho real; Actions compila APK debug.

### v0.7.1 Alpha — Travessia e Barra dos Mangues
- Velocidade máxima de caminhada reduzida de 300 para 175 unidades/s, aceleração e frenagem suaves. Joystick da história só move horizontalmente; salto curto e deliberado pelo botão PULAR/Espaço. Bancos da orla decorativos; obstáculos baixos na travessia exigem saltos.
- Fluxo: orla → travessia com três obstáculos → chegada ao cais → C01/C02 → passarela do mangue (quatro criaturas, JAB/FORTE/ESQUIVA e barra de vida) → C03 → F01. Não é a batalha final com o Caranguejão.
- HQs ampliadas: câmera percorre cada quadro individual (3 segundos, com pausa, avanço, retorno e pular). As quatro páginas oficiais são usadas sem reescrever os balões.
- Checkpoints anteriores continuam válidos; o antigo "departure" passa a abrir a travessia. Novos checkpoints: Barra, mangue, avistamento e conclusão.
- Cenários de travessia e chegada usam fundos costeiros existentes; o mangue usa recorte sem chefe da HQ C03, passarela desenhada e criaturas menores derivadas do sprite existente. São artes provisórias de gameplay, não novas referências oficiais.

### v0.7.2 Alpha — Rio dos Mangues
- HQs: avanço a cada três segundos por faixa horizontal, preservando os quadrinhos juntos; pausa, avanço, retorno e pular permanecem.
- Combate na exploração: JAB, FORTE e ESQUIVA usam poses sincronizadas ao tempo do golpe; dano ocorre no contato, não no início da animação.
- Travessia fluvial em balsa de madeira, com movimento automático e duas ondas de duas criaturas. O barco para durante os confrontos e chega ao cais após as quatro derrotas. Mantém o checkpoint e a sequência narrativa.
- Balsa e água desenhadas no canvas e margens reaproveitadas da arte C03; visual provisório até receber cenário oficial específico.

### v0.7.3 Alpha — Polimento de jogabilidade
- Exploração a 60 Hz com joystick horizontal proporcional (zona morta reduzida), aceleração/frenagem mais rápidas, máxima de 195 unidades/s. Salto deliberado com breve buffer, esquiva direcional com deslocamento e recarga; golpes com recuperação curta, buffer de entrada e mira assistida para o inimigo próximo apenas com joystick neutro. A pose usa o atlas oficial existente (não há novos desenhos de salto).
- Criaturas do rio/mangue: leves e rápidas (44 HP/9 dano), pesadas e lentas (64 HP/16 dano). Patrulha, perseguição, distância de combate, preparação visível, investida, recuperação, reação ao golpe e alternância de ataque. Personagem tem breve invulnerabilidade após receber dano.
- Efeitos existentes de passos, soco, golpe forte, esquiva, whoosh e KO conectados à exploração; poeira, faíscas, números de dano, combo, tremor, piscar e vinheta. Nenhum asset externo adicional.
- Sem avanço narrativo; cenas e checkpoints existentes, tutorial, demo clássica, Nova Demo e Street Fight preservados. Balanceamento inicial sujeito à avaliação no Android real.

### v0.7.4 Alpha — Impactos em HQ
- Onomatopeias animadas nos impactos confirmados (POW!, PAF!, BAM!!, KRAK!!, CRASH!!, AHHH!!), esquiva (VUSH!), defesa (CLANG!) e aterrissagem (TUMP!). Letras com contorno, explosões coloridas, entrada elástica e desaparecimento suave.
- Um efeito por contato próximo, limite de cinco simultâneos, prioridade para impactos fortes e posicionamento dentro da câmera. Aplicação no modo História, Nova Demo e Street Fight (respeita o ajuste de efeitos); demo clássica intacta. Sem novos assets externos ou alterações de regras de combate.

### v0.7.5 Alpha — Costa de Aramar
- Nova Demo e Street Fight compartilham cinco arenas originais novas: Orla de Aramar, centro histórico de São Jerônimo, porto industrial de Imaculada das Pedras, cais da Barra dos Mangues e manguezal da Barra. A praça do capítulo continua como sexta arena opcional do duelo.
- Cenários WebP 1088×612 com piso de luta livre e limites de profundidade ajustados; a identidade da região substitui o antigo nome de praia no texto de introdução. O menu e as laterais do canvas também usam a nova arte.
- EnemieTwo (Capanga) tem cerca de 7% mais altura visual que o protagonista e BossOne (Maromba) mantém a altura visual do EnemieTwo da Nova Demo anterior. Ajuste do atlas é independente da escala de colisão/dano arcade; no duelo usa-se o mesmo zoom comum para todos. Sprites e regras da demo clássica preservados.
- Não altera o capítulo, as cutscenes ou os checkpoints. Cenários gerados para esta versão, convertidos a WebP e avaliados no viewport mobile; teste físico Android pendente.

### v0.7.6 Alpha — Especiais Street Fight e identidade arcade
- Player: Pulso do Caos (26 de dano, raio de 190); BossOne: Impacto do Maromba (32 de dano, raio de 220); BossTwo: Orbes do Mangue (dois projéteis de 14 de dano). Combate usa 60 passos/s; preparação de 28, 40 e 35 passos, respectivamente, com recuperação e telegráficos visuais. Defesa reduz o dano, esquiva evita, golpe durante a preparação interrompe e projétil já emitido permanece.
- Cada round começa com energia cheia para os três lutadores e recarrega gradualmente por tempo e golpes. Especial em R ou ESP. no touchscreen, separado da defesa (E/S). IA utiliza o especial ao entrar no alcance e quando tem energia. Sem especiais adicionais para Bêbado e Capanga.
- Menu, seleção e HUD com identidade de fliperama, retratos dos atlases oficiais, barras de vida/energia, timer central e indicadores de rounds. HUD acompanha a largura do canvas 16:9; controles preservam multitoque. Nova Demo e clássica mantêm as regras de jogo; modo História não recebe mudanças narrativas. Efeitos reaproveitam poses e sons existentes, sem novos sprites de especiais.

### v0.7.7 Alpha — Salto, arenas interativas e IA Street Fight
- PULO dedicado no touchscreen, Espaço/W/seta para cima no teclado. Salto de arco físico, direção e golpes no ar, sombra no piso e efeitos de impulso/pouso. Segurar o botão não repete o salto; joystick não dispara salto involuntário. Esquiva, defesa e especiais só no chão. A colisão usa altura real, permite passar por cima de obstáculos/inimigos e evita golpes terrestres e projéteis baixos conforme a altura. Usa uma pose do atlas existente no ar, sem novos desenhos de salto.
- Caixotes e barris interativos nas seis arenas: bloqueiam passagem no chão, podem ser saltados, racham com jab e quebram com dois jabs ou um golpe forte; especiais radiais também os destroem. Ambos os lutadores interagem. Restabelecidos a cada round. Props separados do fundo, desenhados por código, com sinais visuais de dano e detritos temporários.
- IA exclusiva do Street Fight: Easy, Normal e Hard têm reação, preparação, recuperação, defesa e deslocamento próprios. Normal/Difícil defendem, esquivam, saltam e aproveitam janelas de recuperação; ataques têm contato real e não leem o botão do jogador. Difícil reage mais cedo, causa mais dano e pune repetição. A inteligência dos outros modos é preservada.
- Simulações determinísticas: repetição de golpe forte vence no Fácil, perde vida no Normal e perde no Difícil (quatro oponentes); defesa e contra-ataque na recuperação ainda vencem no Difícil. Ajustes iniciais sujeitos a testes reais.

### v0.7.8 Alpha — Proporções dos chefes e sprites íntegros
- As alturas visuais de repouso dos chefes foram invertidas no Street Fight. Com o zoom comum, Maromba assume aproximadamente a altura anterior do Caranguejo; Caranguejo assume a altura anterior de Maromba (aproximadamente 25% acima dele). Corrigido pela silhueta efetiva, não pela dimensão quadrada do atlas. Nova Demo também recebe as novas proporções, e as criaturas menores do mangue mantêm seu tamanho anterior. Colisões, dano e IA permanecem iguais.
- Os cinco spritesheets foram reempacotados a partir das folhas originais recuperadas: 80 poses com extração por componente alfa completo, alinhamento dos pés e margens. Corrigido o corte da cabeça nas poses de morte de Maromba e Capanga, causado pela grade fixa que atravessava os sprites deitados; sem reconstrução de partes ou arte nova. Atlases mantêm 1024×1024 e WebP compacto.
- KO próximo às bordas usa limite visual para exibir o corpo inteiro nas arenas fixas sem alterar a posição física. Demo clássica e seus assets permanecem intactos.
- Validação em Chromium: 80 cels conferidos via canal alfa, comparação visual dos chefes em 844×390 e pose KO do Maromba junto à borda. 47 testes automatizados; teste físico Android pendente.
