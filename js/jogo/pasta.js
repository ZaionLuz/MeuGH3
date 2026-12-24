/* Dos arquivos escolhidos ou arrastados até as músicas que existem neles. Nada sai do navegador.
   Nomes de áudio: https://github.com/TheNathannator/GuitarGame_ChartFormats */
import { ErroDeMusica } from './erros.js';

const FORMATOS = ['ogg', 'opus', 'mp3', 'm4a', 'wav', 'flac']; // na ordem de preferência, se a faixa vier em dois
const FAIXAS = ['song', 'rhythm', 'bass', 'keys', 'crowd', 'drums', 'drums_1', 'drums_2', 'drums_3', 'drums_4', 'vocals', 'vocals_1', 'vocals_2',
  'vocals_explicit', 'vocals_explicit_1', 'vocals_explicit_2'];

/* Recebe [{ caminho, arquivo }]. Cada pasta com notes.chart ou notes.mid é uma música, e cada .sng também. */
export function separarMusicas(arquivos) {
  const pastas = new Map(), musicas = [];
  for (const { caminho, arquivo } of arquivos) {
    const partes = caminho.split('/'), original = partes.pop(), nome = original.toLowerCase(), pasta = partes.join('/');
    if (nome.endsWith('.sng')) { musicas.push({ nome: original.slice(0, -4), caminho: caminho.slice(0, -4), sng: arquivo }); continue; }
    if (!pastas.has(pasta)) pastas.set(pasta, new Map());
    pastas.get(pasta).set(nome, arquivo);
  }
  for (const [pasta, nomes] of pastas) {
    const chart = nomes.get('notes.chart'), midi = nomes.get('notes.mid');
    if (chart || midi) musicas.push({ nome: pasta.split('/').pop(), caminho: pasta, chart, midi, ini: nomes.get('song.ini'), arquivos: nomes });
  }
  if (!musicas.length) throw new ErroDeMusica('sem-chart');
  return musicas.sort((a, b) => a.nome.localeCompare(b.nome));
}

/* A guitarra vem separada para o jogo poder abafar só ela. "principal" é o áudio que o chart indica, se indicar. */
export function escolherSons({ arquivos }, principal) {
  const faixas = new Map(); // nome sem extensão -> arquivo
  for (const formato of FORMATOS) {
    for (const [nome, arquivo] of arquivos) {
      const faixa = nome.slice(0, -formato.length - 1);
      if (nome.endsWith('.' + formato) && faixa !== 'preview' && !faixas.has(faixa)) faixas.set(faixa, arquivo);
    }
  }
  if (!faixas.size) throw new ErroDeMusica('sem-audio');
  for (const grupo of ['drums', 'vocals', 'vocals_explicit']) if (faixas.has(grupo + '_1')) faixas.delete(grupo);

  const banda = FAIXAS.filter((faixa) => faixas.has(faixa)).map((faixa) => faixas.get(faixa));
  const guitarra = faixas.get('guitar');
  if (banda.length) return { banda, guitarra: guitarra || null };
  if (guitarra) return { banda: [guitarra], guitarra: null };
  const indicado = (principal || '').split(/[\\/]/).pop().toLowerCase().replace(/\.\w+$/, '');
  return { banda: [faixas.get(indicado) || faixas.values().next().value], guitarra: null };
}

/* Percorre o que foi arrastado para a página: [{ entrada, arquivo }]. Sem entrada, sobra o arquivo solto. */
export async function lerArrastados(itens) {
  const lista = [];
  async function visitar(entrada) {
    if (entrada.isFile) {
      const arquivo = await new Promise((ok, falha) => entrada.file(ok, falha));
      lista.push({ caminho: entrada.fullPath.replace(/^\//, ''), arquivo });
      return;
    }
    const leitor = entrada.createReader();
    for (;;) { // cada leitura traz só uma parte da pasta; a vazia avisa que acabou
      const parte = await new Promise((ok, falha) => leitor.readEntries(ok, falha));
      if (!parte.length) return;
      for (const filha of parte) await visitar(filha);
    }
  }
  for (const { entrada, arquivo } of itens) {
    if (entrada) await visitar(entrada);
    else if (arquivo) lista.push({ caminho: arquivo.name, arquivo });
  }
  return lista;
}
