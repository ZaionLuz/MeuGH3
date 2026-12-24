/* O que os dois formatos de notas (.chart e .mid) têm em comum: ticks viram segundos do áudio. */
import { ErroDeMusica } from './erros.js';

const MAXIMO_DE_BATIDAS = 20000; // mais de duas horas de música; segura arquivos com um tick absurdo

/* Devolve a função que troca ticks por segundos do áudio. Recebe as mudanças de BPM: [{ tick, bpm }].
   Cada trecho guarda quando começa e quanto dura um tick nele. */
export function criarRelogio(resolucao, atraso, mudancas) {
  const duracaoDoTick = (bpm) => 60 / (bpm * resolucao);
  const trechos = [{ tick: 0, inicio: atraso, porTick: duracaoDoTick(120) }]; // sem BPM escrito, o formato manda usar 120
  const noTrecho = (trecho, tick) => trecho.inicio + (tick - trecho.tick) * trecho.porTick;
  for (const { tick, bpm } of [...mudancas].sort((a, b) => a.tick - b.tick)) {
    if (!(bpm > 0 && bpm < Infinity)) throw new ErroDeMusica('bpm-invalido');
    trechos.push({ tick, inicio: noTrecho(trechos[trechos.length - 1], tick), porTick: duracaoDoTick(bpm) });
  }

  return (tick) => {
    let de = 0, ate = trechos.length - 1; // busca binária pelo último trecho que já começou
    while (de < ate) {
      const meio = Math.ceil((de + ate) / 2);
      if (trechos[meio].tick <= tick) de = meio; else ate = meio - 1;
    }
    return noTrecho(trechos[de], tick);
  };
}

/* O segundo de cada batida (um quarto de nota), do começo até a última nota. */
export function lerBatidas(resolucao, segundos, dificuldades) {
  const fim = Math.max(...dificuldades.map(({ notas }) => notas[notas.length - 1].tempo)), batidas = [];
  while (batidas.length < MAXIMO_DE_BATIDAS) {
    const tempo = segundos(batidas.length * resolucao);
    if (tempo > fim) break;
    batidas.push(tempo);
  }
  return batidas;
}
