/* As músicas que vêm com o site. Créditos, licenças e o que foi adaptado: CREDITOS.md.
   O "delay" no song.ini de cada uma foi medido no áudio, para as notas caírem junto com a bateria. */
import { ErroDeMusica } from './erros.js';

const RAIZ = new URL('../../assets/musicas/', import.meta.url);
export const ACERVO = [
  { pasta: 'escape-from-chaosland', licenca: 'MIT', texto: 'License.txt' },
  { pasta: 'feelings', licenca: 'MIT', texto: 'License.txt' },
  { pasta: 'metal-madness', licenca: 'MIT', texto: 'License.txt' },
  { pasta: 'war-of-freedom', licenca: 'MIT', texto: 'License.txt' },
  { pasta: 'armygeddon', licenca: 'CC BY-SA 3.0', texto: 'license.txt' }
];

/* Um arquivo do site com a mesma cara de um do computador. Só baixa quando alguém pede, e uma vez só. */
function remoto(endereco, sinal, aoReceber = () => {}) {
  let conteudo = null;
  const receber = async (resposta) => {
    const total = Number(resposta.headers.get('content-length')), leitor = total && resposta.body && resposta.body.getReader();
    if (!leitor) return resposta.blob();
    const partes = [];
    aoReceber(0, total);
    for (let recebido = 0; ;) {
      const { done, value } = await leitor.read();
      if (done) return new Blob(partes);
      partes.push(value);
      aoReceber(recebido += value.length, total);
    }
  };
  const baixar = async () => {
    try {
      const resposta = await fetch(endereco, { signal: sinal });
      if (resposta.ok) return await receber(resposta);
    } catch { /* sem internet: o mesmo aviso de quando o arquivo não vem */ }
    throw new ErroDeMusica('sem-rede');
  };
  return {
    async arrayBuffer() {
      conteudo ||= baixar();
      try { return await (await conteudo).arrayBuffer(); }
      catch (erro) { conteudo = null; throw erro; } // na próxima, tenta de novo
    }
  };
}

/* Devolve a música no formato de pasta.js, mais a licença e "largar", que cancela o que ainda estiver baixando. */
export function abrirDoAcervo({ pasta, licenca, texto }) {
  const cancelar = new AbortController(), arquivo = (nome, aoReceber) => remoto(new URL(`${pasta}/${nome}`, RAIZ), cancelar.signal, aoReceber);
  let avisar = null, maior = 0;
  const chegou = new Map(), faixas = ['song.mp3', 'guitar.mp3'];
  const audios = new Map(faixas.map((nome) => [nome, arquivo(nome, (recebido, total) => {
    chegou.set(nome, [recebido, total]);
    if (!avisar || chegou.size < faixas.length) return; // sem o tamanho das duas, a conta andaria para trás
    const soma = (i) => [...chegou.values()].reduce((parcial, par) => parcial + par[i], 0), parte = Math.min(1, soma(0) / soma(1));
    if (parte > maior) avisar(maior = parte);
  })]));
  return {
    nome: pasta, midi: arquivo('notes.mid'), ini: arquivo('song.ini'), arquivos: audios,
    licenca: { nome: licenca, endereco: new URL(`${pasta}/${texto}`, RAIZ).href },
    /* banda e guitarra baixam juntas; "aoAndar" recebe quanto já chegou, de 0 a 1. Se falhar, quem for abrir avisa. */
    adiantar(aoAndar) {
      avisar = aoAndar;
      maior = 0;
      for (const audio of audios.values()) audio.arrayBuffer().catch(() => {});
    },
    largar: () => cancelar.abort()
  };
}
