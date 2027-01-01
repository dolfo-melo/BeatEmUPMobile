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
