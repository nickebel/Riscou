# Riscou!

**Desenha. Chuta. Acerta.**

Riscou! é um jogo de desenho e adivinhação para jogar com amigos. A direção de arte atual é **Retro Rubber-Hose Sticker / Editorial Vintage Minimalista**, inspirada em cartuns clássicos: verde-floresta texturizado, creme papel, contornos verde-musgo e o mascote lápis oficial em estilo rubber-hose.

## Experiência disponível nesta versão

- Home com hero verde-floresta, slogan em destaque e mascote oficial em sticker.
- Topbar flutuante com Início, Salas Públicas, Entrar com Código e Perfil.
- Perfil local com apelido e avatar.
- Modal para criar sala, escolher categoria, rodadas, tempo e privacidade.
- Entrada por código e busca de salas públicas.
- Lobby com ticket de convite, cópia do código, avatares, coroa do anfitrião e espaços aguardando jogadores.
- Ateliê em três colunas no desktop e layout empilhado no celular.
- Canvas com 16 cores, quatro tamanhos de pincel, borracha, preenchimento do fundo, desfazer (Ctrl+Z) e limpar.
- Palavra secreta com controle de ocultar/revelar.
- Temporizador circular que muda para coral nos últimos 15 segundos.
- Chat de palpites com estados de tentativa, palpite próximo e acerto.
- Placar local com posição, pontuação e status do jogador.
- Preferência de movimento reduzido e estados de foco para teclado.

## Limitação importante: modo local

Esta versão é uma demonstração funcional no navegador. Perfil e salas são armazenados no `localStorage`; o código de convite não conecta navegadores ou aparelhos diferentes. Canvas, chat, presença, pontos e timer ainda não são sincronizados online. Para jogar em dispositivos diferentes, será necessário ativar o backend multiplayer.

## Próxima etapa: multiplayer online

A arquitetura planejada é:

- Supabase Auth para identidade dos jogadores (ou entrada de convidado).
- Supabase Database para salas, participantes, rodadas, pontuações e estado da partida.
- Supabase Realtime para presença, chat, estado e eventos de desenho.
- Políticas RLS para proteger salas e impedir alterações não autorizadas.

Antes de ativar o modo online, será necessário criar um projeto Supabase, aplicar o esquema SQL, configurar a URL e a chave pública (anon/publishable) no frontend e definir as políticas de acesso. Nunca coloque a chave `service_role` ou qualquer segredo no código do navegador.

## Publicar no GitHub Pages

1. Abra **Settings → Pages** neste repositório.
2. Em **Build and deployment**, selecione **Deploy from a branch**.
3. Escolha a branch **main** e a pasta **/ (root)**.
4. Salve e aguarde a publicação do GitHub Pages.

Arquivos principais:

- `index.html` — estrutura das telas, modais e ferramentas do Ateliê.
- `styles.css` — sistema visual, superfícies, responsividade e estados interativos.
- `app.js` — navegação, criação/entrada em salas e demonstração local de jogo.
- `assets/riscou-mascot-sticker.webp` — mascote lápis em WebP válido, usando a arte original enviada com seu fundo verde texturizado.
- `assets/riscou-mascot.webp` — versão original do mascote com fundo verde texturizado.
- `favicon.svg` — ícone do Riscou!.

## Sistema visual

- Verde-floresta: `#2E6F5E`
- Creme papel: `#F4EFE6`
- Verde-musgo / contorno: `#1B3B32`
- Amarelo mostarda: `#E5A93C`
- Coral queimado: `#D9534F`

Títulos em Fredoka, interface em DM Sans e códigos/cronômetro em JetBrains Mono. Cards, botões e painéis usam contornos escuros e sombras sólidas para o acabamento de adesivos recortados.
