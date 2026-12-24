/* Junta os arquivos de uma música no que o jogo precisa para tocar. Recebe bytes e não mexe na página. */
import { lerChart } from './chart.js';
import { lerMidi } from './midi.js';
import { lerSongIni } from './song-ini.js';

/* Alguns arquivos anunciam a codificação nos primeiros bytes. Os outros são UTF-8 ou, se antigos, texto do Windows. */
function decodificar(arquivo) {
  const bytes = new Uint8Array(arquivo);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  const marcado = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  try { return new TextDecoder('utf-8', { fatal: !marcado }).decode(bytes); }
  catch { return new TextDecoder('windows-1252').decode(bytes); }
}

/* Alguns títulos trazem marcas de cor e negrito. Só as conhecidas saem: "<3" e "<Banda>" ficam. */
const MARCAS = /<(?:#[0-9a-f]+|\/?(?:b|i|u|s|sup|sub|color|size|alpha|mark|gradient|font)(?:=[^>]*)?)>/gi;
const limpar = (texto) => (texto || '').replace(MARCAS, '').trim();

/* chart, midi e ini são o conteúdo dos arquivos, em ArrayBuffer ou Uint8Array. Basta um dos dois primeiros, e o ini pode faltar.
   Os tempos saem em segundos do áudio, já com o atraso da música, e podem ser negativos. */
export function lerMusica({ chart, midi, ini }) {
  const extra = ini ? lerSongIni(decodificar(ini)) : new Map();
  const delay = Number(extra.get('delay')) || 0, corte = extra.get('sustain_cutoff_threshold');
  const { campos, dificuldades, batidas } = chart ? lerChart(decodificar(chart), delay)
    : lerMidi(new Uint8Array(midi), delay, corte ? Number(corte) || 0 : undefined);
  const primeiro = (...opcoes) => opcoes.map(limpar).find(Boolean) || null;
  return {
    titulo: primeiro(extra.get('name'), campos.get('Name')),
    artista: primeiro(extra.get('artist'), campos.get('Artist')),
    autor: primeiro(extra.get('charter'), extra.get('frets'), campos.get('Charter')),
    audio: campos.get('MusicStream') || null,
    dificuldades,
    batidas
  };
}
