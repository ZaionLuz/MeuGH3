/* Lê um notes.mid: o mapa de tempo e as notas da guitarra solo.
   Formato: https://github.com/TheNathannator/GuitarGame_ChartFormats */
import { ErroDeMusica } from './erros.js';
import { criarRelogio, lerBatidas } from './tempo.js';

const DIFICULDADES = [['easy', 60], ['medium', 72], ['hard', 84], ['expert', 96]]; // a nota da primeira pista
const JUNTAS = 1 / 48; // de batida: notas mais próximas que isso são o mesmo acorde

/* Anda pelos bytes sem passar do fim: arquivo cortado vira erro, não leitura de lixo. */
function criarLeitor(bytes, posicao = 0, fim = bytes.length) {
  const leitor = {
    acabou: () => posicao >= fim,
    byte() {
      if (posicao >= fim) throw new ErroDeMusica('arquivo-ilegivel');
      return bytes[posicao++];
    },
    espiar: () => bytes[posicao],
    numero(tamanho) { let valor = 0; while (tamanho--) valor = valor * 256 + leitor.byte(); return valor; },
    variavel() { // 7 bits por byte, e o oitavo avisa que tem mais
      let valor = 0, byte;
      do { byte = leitor.byte(); valor = valor * 128 + (byte & 127); } while (byte & 128);
      return valor;
    },
    pedaco(tamanho) {
      if (tamanho > fim - posicao) throw new ErroDeMusica('arquivo-ilegivel');
      posicao += tamanho;
      return bytes.subarray(posicao - tamanho, posicao);
    }
  };
  return leitor;
}
const texto = (bytes) => String.fromCharCode(...bytes.subarray(0, 200));

function lerTrilha(bytes) {
  const leitor = criarLeitor(bytes), trilha = { nome: '', notas: [], bpms: [], abrir: [], abertas: false };
  const soando = new Map(); // tecla -> nota que ainda não acabou
  let tick = 0, estado = 0;
  while (!leitor.acabou()) {
    tick += leitor.variavel();
    if (leitor.espiar() & 128) estado = leitor.byte(); // sem byte de estado, vale o do evento anterior
    if (estado === 0xff) {
      const tipo = leitor.byte(), dados = leitor.pedaco(leitor.variavel());
      if (tipo === 0x2f) break;
      if (tipo === 3 && !trilha.nome) trilha.nome = texto(dados).trim().toUpperCase();
      if (tipo >= 1 && tipo <= 7 && /^\[?ENHANCED_OPENS\]?$/.test(texto(dados).trim())) trilha.abertas = true;
      if (tipo === 0x51) trilha.bpms.push({ tick, bpm: 6e7 / (dados[0] * 65536 + dados[1] * 256 + dados[2]) });
    } else if (estado === 0xf0 || estado === 0xf7) {
      const [p, s, zero, tipo, nivel, efeito, liga] = leitor.pedaco(leitor.variavel());
      if (p === 0x50 && s === 0x53 && !zero && !tipo && efeito === 1) trilha.abrir.push({ tick, nivel, liga: liga === 1 });
    } else if (estado >= 0x80 && estado < 0xf0) {
      const comando = estado >> 4, tecla = leitor.byte(), forca = comando === 12 || comando === 13 ? 0 : leitor.byte();
      if (comando !== 8 && comando !== 9) continue;
      const anterior = soando.get(tecla);
      if (anterior) { anterior.fim = tick; soando.delete(tecla); }
      if (comando === 9 && forca) {
        const nota = { tecla, tick, fim: tick };
        trilha.notas.push(nota);
        soando.set(tecla, nota);
      }
    } else throw new ErroDeMusica('arquivo-ilegivel');
  }
  return trilha;
}

/* A guitarra solo tem nome próprio. Músicas antigas vêm sem: aí vale a única trilha com notas,
   desde que o arquivo não dê nome a outro instrumento. */
function acharGuitarra(trilhas) {
  const guitarra = trilhas.find(({ nome }) => nome === 'PART GUITAR') || trilhas.find(({ nome }) => nome === 'T1 GEMS');
  if (guitarra) return guitarra;
  const comNotas = trilhas.filter(({ notas }) => notas.length);
  return comNotas.length === 1 && !trilhas.some(({ nome }) => nome.startsWith('PART ')) ? comNotas[0] : null;
}

function lerNotas({ notas, abrir, abertas }, nivel, primeira, { segundos, junto, corte }) {
  const trechos = []; // onde as notas viram abertas, para quem marca assim
  for (const { tick, liga, nivel: qual } of abrir) {
    if (qual !== nivel && qual !== 0xff) continue;
    if (liga) trechos.push({ de: tick, ate: Infinity });
    else if (trechos.length) trechos[trechos.length - 1].ate = Math.min(trechos[trechos.length - 1].ate, tick);
  }
  const frases = notas.filter(({ tecla }) => tecla === 116); // frases de estrela
  const acordes = [];
  for (const { tecla, tick, fim } of notas) {
    const pista = tecla - primeira;
    if (pista > 4 || pista < (abertas ? -1 : 0)) continue;
    const aberta = pista < 0 || trechos.some(({ de, ate }) => tick >= de && tick < ate);
    let acorde = acordes[acordes.length - 1];
    if (!acorde || tick - acorde.tick > junto) acordes.push(acorde = { tick, fim: tick, pistas: new Set(), aberta: false });
    if (aberta) acorde.aberta = true; else acorde.pistas.add(pista);
    if (fim - tick > corte) acorde.fim = Math.max(acorde.fim, fim); // nota curta não tem cauda
  }
  return acordes.map(({ tick, fim, pistas, aberta }) => {
    const tempo = segundos(tick), frase = frases.findIndex((f) => tick >= f.tick && tick < f.fim);
    return { ...(frase < 0 ? {} : { frase }), tempo, duracao: segundos(fim) - tempo, pistas: [...pistas].sort(), aberta };
  });
}

/* Devolve o mesmo que lerChart. O atraso vem em milissegundos; o corte, em ticks, é o tamanho até onde uma nota não tem cauda. */
export function lerMidi(bytes, delay = 0, corte) {
  const leitor = criarLeitor(bytes);
  if (texto(leitor.pedaco(4)) !== 'MThd') throw new ErroDeMusica('arquivo-ilegivel');
  const cabecalho = criarLeitor(leitor.pedaco(leitor.numero(4)));
  cabecalho.numero(2);
  const quantas = cabecalho.numero(2), resolucao = cabecalho.numero(2);
  if (!resolucao || resolucao & 0x8000) throw new ErroDeMusica('sem-resolucao'); // o outro jeito de contar o tempo não segue o BPM

  const trilhas = []; // só as que o cabeçalho anuncia: há arquivos com um segundo colado no fim
  while (trilhas.length < quantas && !leitor.acabou()) {
    const tipo = texto(leitor.pedaco(4)), dados = leitor.pedaco(leitor.numero(4));
    if (tipo === 'MTrk') trilhas.push(lerTrilha(dados));
  }
  const guitarra = acharGuitarra(trilhas);
  if (!guitarra) throw new ErroDeMusica('sem-guitarra');
  const segundos = criarRelogio(resolucao, delay / 1000, trilhas.flatMap(({ bpms }) => bpms));
  const medidas = { segundos, junto: resolucao * JUNTAS, corte: corte ?? resolucao / 3 };
  const dificuldades = DIFICULDADES
    .map(([id, primeira], nivel) => ({ id, notas: lerNotas(guitarra, nivel, primeira, medidas) }))
    .filter(({ notas }) => notas.length);
  if (!dificuldades.length) throw new ErroDeMusica('sem-guitarra');
  return { campos: new Map(), dificuldades, batidas: lerBatidas(resolucao, segundos, dificuldades) };
}
