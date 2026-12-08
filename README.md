# Riscou!

**Desenha. Chuta. Acerta.**

Riscou! é um jogo original de desenho e adivinhação, criado para jogar com amigos. Esta primeira entrega contém a identidade visual, a interface responsiva e uma demonstração local das principais telas.

## O que já funciona

- Página inicial com identidade visual própria.
- Perfil local com apelido salvo no navegador.
- Criação de salas e geração de código de convite.
- Lista de salas públicas criadas no mesmo navegador.
- Entrada em salas pelo código (na mesma instalação/navegador).
- Lobby com categoria, número de rodadas, tempo e privacidade.
- Partida demonstrativa com canvas para desenhar, cores, desfazer e limpar.
- Temporizador, campo de palpites e pontuação de demonstração.
- Layout adaptado para celular e desktop.

## Limitação desta primeira versão

As salas e jogadores ainda são armazenados somente no navegador (localStorage). Portanto, **o multiplayer entre dispositivos diferentes ainda não está ativo**. O chat, o placar e os desenhos da demonstração não são sincronizados com outras pessoas.

## Próxima etapa: multiplayer online

A arquitetura planejada é:

- Supabase Auth para identidade dos jogadores (ou entrada de convidado).
- Supabase Database para salas, participantes, rodadas e pontuações.
- Supabase Realtime para presença, chat, estado da partida e eventos de desenho.
- Políticas RLS para impedir que jogadores alterem dados de outras salas.

Antes de ativar o modo online, será necessário criar o projeto Supabase, aplicar o esquema SQL e configurar as variáveis públicas de conexão no frontend. Não coloque chaves secretas ou a service_role no código do navegador.

## Publicar no GitHub Pages

1. Abra **Settings → Pages** neste repositório.
2. Em **Build and deployment**, selecione **Deploy from a branch**.
3. Escolha a branch **main** e a pasta **/ (root)**.
4. Salve e aguarde a publicação do GitHub Pages.

Arquivos principais:

- index.html — estrutura das páginas e modais.
- styles.css — identidade visual e responsividade.
- app.js — navegação e demonstração local.
- favicon.svg — ícone do Riscou!.

## Identidade

Paleta principal: roxo profundo, amarelo, rosa, azul e verde. O mascote é um personagem original inspirado em rabiscos e materiais de desenho.
