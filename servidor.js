// Servidor do modo online de "Templo Perdido" (Node.js + biblioteca "ws").
// Salas de 2 a 4 jogadores (capacidade escolhida ao criar): criar sala / entrar na sala -> lobby -> escolha de personagem (sem repetir) -> jogo.
// Rodar local:  npm install  &&  node servidor.js     (porta 10000 ou a variavel PORT)
// Na Render: Start Command "node servidor.js", Build Command "npm install".
const http = require('http');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 10000;
const MAX = 4;
const MIN = 2;
const VERSAO_PROTOCOLO = 2;

const servidor = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(`Templo Perdido - servidor online ativo (protocolo de salas v${VERSAO_PROTOCOLO})`);
});
const wss = new WebSocketServer({ server: servidor });

const salas = new Map();   // codigo -> {codigo, fase, host, jogadores: Map(id -> {ws, p})}
let proximoId = 1;

function enviar(ws, obj) {
  if (ws.readyState === 1) ws.send(JSON.stringify(obj));
}
function difundir(sala, obj, exceto) {
  for (const [id, j] of sala.jogadores) {
    if (id !== exceto) enviar(j.ws, obj);
  }
}
function enviarLista(sala) {
  difundir(sala, {
    t: 'lista', sala: sala.codigo, fase: sala.fase, host: sala.host, tamanho: sala.tamanho,
    jogadores: [...sala.jogadores].map(([id, j]) => ({ id, p: j.p })),
  });
}
function novoHost(sala) {
  sala.host = Math.min(...sala.jogadores.keys());
}
function todosEscolheram(sala) {
  return sala.jogadores.size >= 1 && [...sala.jogadores.values()].every((j) => j.p >= 0);
}
function comecarJogo(sala) {
  sala.fase = 'jogo';
  enviarLista(sala);
  setTimeout(() => {
    if (salas.get(sala.codigo) === sala) difundir(sala, { t: 'cena', n: 1 });
  }, 700);
}

wss.on('connection', (ws) => {
  ws.id = proximoId++;
  ws.sala = null;
  enviar(ws, { t: 'id', id: ws.id });

  ws.on('message', (dados) => {
    let m;
    try { m = JSON.parse(dados.toString()); } catch (e) { return; }
    const sala = ws.sala;

    switch (m.t) {
      case 'entrar': {
        if (sala) return;
        const codigo = String(m.sala || '').trim().toLowerCase().slice(0, 24);
        if (!codigo) return enviar(ws, { t: 'recusado', msg: 'Digite um código de sala.' });
        let s = salas.get(codigo);
        if (m.modo === 'criar') {
          if (s) return enviar(ws, { t: 'recusado', msg: 'Já existe uma sala com esse código. Escolha outro ou use "Entrar na sala".' });
          const tamanho = Number(m.n);
          if (!Number.isInteger(tamanho) || tamanho < MIN || tamanho > MAX) {
            return enviar(ws, { t: 'recusado', msg: 'Escolha uma sala para 2, 3 ou 4 jogadores.' });
          }
          s = { codigo, tamanho, fase: 'espera', host: ws.id, jogadores: new Map() };
          salas.set(codigo, s);
        } else {
          if (!s) return enviar(ws, { t: 'recusado', msg: 'Sala não encontrada. Confira o código ou peça para o amigo criar a sala.' });
          if (s.fase !== 'espera') return enviar(ws, { t: 'recusado', msg: 'A partida dessa sala já começou.' });
          if (s.jogadores.size >= s.tamanho) return enviar(ws, { t: 'recusado', msg: `Sala cheia (${s.tamanho}/${s.tamanho}).` });
        }
        s.jogadores.set(ws.id, { ws, p: -1 });
        ws.sala = s;
        enviarLista(s);
        break;
      }
      case 'iniciar': {   // so o anfitriao, quando a capacidade escolhida estiver completa
        if (!sala || sala.fase !== 'espera' || sala.host !== ws.id || sala.jogadores.size < sala.tamanho) return;
        sala.fase = 'escolha';
        for (const j of sala.jogadores.values()) j.p = -1;
        enviarLista(sala);
        break;
      }
      case 'escolher': {  // personagem 0..3, sem repetir
        if (!sala || sala.fase !== 'escolha') return;
        const p = Number(m.p);
        if (!Number.isInteger(p) || p < 0 || p >= 4) return;
        for (const [id, j] of sala.jogadores) {
          if (id !== ws.id && j.p === p) {
            return enviar(ws, { t: 'negado', msg: 'Esse personagem já foi escolhido por outro jogador.' });
          }
        }
        sala.jogadores.get(ws.id).p = p;
        enviarLista(sala);
        if (todosEscolheram(sala)) comecarJogo(sala);
        break;
      }
      case 'cena':
        if (sala && sala.fase === 'jogo') difundir(sala, { t: 'cena', n: Number(m.n) });
        break;
      case 'pos':
        if (sala) difundir(sala, { t: 'pos', id: ws.id, x: m.x, y: m.y, v: m.v, a: m.a, c: m.c }, ws.id);
        break;
      case 'ev':   // eventos do jogo (tiros, estado dos inimigos, dano): so repassa aos outros
        if (sala && m.d && typeof m.d === 'object') difundir(sala, { t: 'ev', de: ws.id, d: m.d }, ws.id);
        break;
      default:
        break;   // ping
    }
  });

  ws.on('close', () => {
    const sala = ws.sala;
    if (!sala) return;
    sala.jogadores.delete(ws.id);
    if (sala.jogadores.size === 0) {
      salas.delete(sala.codigo);
      return;
    }
    if (sala.host === ws.id) novoHost(sala);
    enviarLista(sala);
    if (sala.fase === 'escolha' && todosEscolheram(sala)) comecarJogo(sala);
  });
  ws.on('error', () => {});
});

servidor.listen(PORT, () => console.log(`Servidor Templo Perdido (protocolo v${VERSAO_PROTOCOLO}) na porta ${PORT}`));
