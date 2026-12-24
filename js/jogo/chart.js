/* Lê o texto de um notes.chart: o mapa de tempo e as notas da guitarra solo.
   Formato: https://github.com/TheNathannator/GuitarGame_ChartFormats */
import { ErroDeMusica } from './erros.js';
import { criarRelogio, lerBatidas } from './tempo.js';

const DIFICULDADES = [['easy', 'EasySingle'], ['medium', 'MediumSingle'], ['hard', 'HardSingle'], ['expert', 'ExpertSingle']];
const ULTIMA_PISTA = 4;
const NOTA_ABERTA = 7;

/* "[Nome]" abre uma seção e "}" fecha; o que estiver fora delas é ignorado */
function separarSecoes(texto) {
  const secoes = new Map();
  let atual = null;
  for (const bruta of texto.split('\n')) {
    const linha = bruta.trim();
    const titulo = /^\[([^\]]+)\]/.exec(linha);
    if (titulo) {
      atual = secoes.get(titulo[1]) || [];
      secoes.set(titulo[1], atual);
    } else if (linha === '}') atual = null;
    else if (atual) atual.push(linha);
  }
  return secoes;
}

function lerCampos(linhas) {
  const campos = new Map();
  for (const linha of linhas) {
    const campo = /^(\w+)\s*=\s*(.*)$/.exec(linha);
    if (campo) campos.set(campo[1], campo[2].replace(/^"(.*)"$/, '$1')); // só as aspas das pontas
  }
  return campos;
}

function lerBpms(linhas) {
  const mudancas = [];
  for (const linha of linhas) {
    const mudanca = /^(\d{1,12})\s*=\s*B\s+(\d{1,12})/.exec(linha);
    if (mudanca) mudancas.push({ tick: Number(mudanca[1]), bpm: Number(mudanca[2]) / 1000 });
  }
  return mudancas;
}

/* Notas no mesmo tick são um acorde só. A duração do acorde é a da nota mais longa dele. */
function lerNotas(linhas, segundos) {
  const acordes = new Map();
  for (const linha of linhas) {
    const nota = /^(\d{1,12})\s*=\s*N\s+(\d+)\s+(\d{1,12})/.exec(linha);
    if (!nota) continue;
    const [tick, tipo, comprimento] = nota.slice(1).map(Number);
    if (tipo > ULTIMA_PISTA && tipo !== NOTA_ABERTA) continue; // 5 e 6 marcam palhetada e tap, que o jogo não usa
    const acorde = acordes.get(tick) || { tipos: new Set(), comprimento: 0 };
    acorde.tipos.add(tipo);
    acorde.comprimento = Math.max(acorde.comprimento, comprimento);
    acordes.set(tick, acorde);
  }
  // "S 2" marca uma frase de estrela
  const frases = linhas.map((linha) => /^(\d{1,12})\s*=\s*S\s+2\s+(\d{1,12})/.exec(linha)).filter(Boolean)
    .map((marca) => ({ de: Number(marca[1]), ate: Number(marca[1]) + Number(marca[2]) }));
  return [...acordes].sort(([a], [b]) => a - b).map(([tick, { tipos, comprimento }]) => {
    const tempo = segundos(tick);
    const frase = frases.findIndex(({ de, ate }) => tick >= de && tick < ate);
    return {
      ...(frase < 0 ? {} : { frase }),
      tempo,
      duracao: segundos(tick + comprimento) - tempo,
      pistas: [...tipos].filter((tipo) => tipo !== NOTA_ABERTA).sort(),
      aberta: tipos.has(NOTA_ABERTA)
    };
  });
}

/* O atraso empurra as notas para depois no áudio. O delay do song.ini vem em milissegundos e, quando existe,
   vale no lugar do Offset do chart, que vem em segundos. Os dois não se somam: é a mesma regra do YARG. */
export function lerChart(texto, delay = 0) {
  const secoes = separarSecoes(texto);
  if (!secoes.has('Song')) throw new ErroDeMusica('arquivo-ilegivel');
  const campos = lerCampos(secoes.get('Song'));
  const resolucao = Number(campos.get('Resolution'));
  if (!(resolucao > 0)) throw new ErroDeMusica('sem-resolucao');
  const atraso = delay ? delay / 1000 : Number(campos.get('Offset')) || 0;
  const segundos = criarRelogio(resolucao, atraso, lerBpms(secoes.get('SyncTrack') || []));
  const dificuldades = DIFICULDADES
    .map(([id, secao]) => ({ id, notas: lerNotas(secoes.get(secao) || [], segundos) }))
    .filter(({ notas }) => notas.length);
  if (!dificuldades.length) throw new ErroDeMusica('sem-guitarra');
  return { campos, dificuldades, batidas: lerBatidas(resolucao, segundos, dificuldades) };
}
