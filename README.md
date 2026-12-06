# Servidor do Templo Perdido (Render)

Servidor WebSocket em Node.js para o protocolo de salas v2. Na Render, mantenha a raiz do repositório como **Root Directory**; use Build `npm install` e Start `npm start`.

## Fluxo online no jogo

1. No primeiro dispositivo: **Jogar → Modo Online → Criar sala**. Escolha um código e a capacidade de 2, 3 ou 4 jogadores.
2. Nos demais dispositivos: **Jogar → Modo Online → Entrar na sala** e informe o mesmo código.
3. Quando todos os lugares estiverem ocupados, o anfitrião toca em **Iniciar partida**.
4. Cada jogador escolhe um personagem diferente; depois disso, a partida começa.

O endereço do jogo deve apontar para o domínio deste serviço. Esta versão é necessária para o cliente que cria a sala antes da escolha de personagem; servidores antigos exigem um personagem na entrada e respondem `Personagem inválido.`.

## Verificação do deploy

Abra a URL principal do serviço. Esta versão responde `Templo Perdido - servidor online ativo (protocolo de salas v2)`. Se a resposta for diferente, publique a branch que contém o servidor v2.

No plano gratuito, o serviço pode dormir por inatividade; a primeira conexão após esse período pode demorar enquanto ele reinicia.
