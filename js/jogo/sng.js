/* Abre um .sng: a pasta da música inteira em um arquivo só, com os conteúdos embaralhados.
   Lê só o índice; cada parte sai do disco quando alguém pede. Formato: https://github.com/mdsitton/SngFileFormat */
import { ErroDeMusica } from './erros.js';

const CABECALHO = 26; // "SNGPKG", versão (4) e máscara (16)
const LIMITE = 16 * 1024 * 1024; // índice e ficha nunca chegam perto disso

export async function abrirSng(arquivo) {
  const invalido = () => new ErroDeMusica('sng-invalido');
  /* pedaço [de, de + tamanho), que tem que caber no arquivo */
  async function pedaco(de, tamanho) {
    if (!(tamanho >= 0 && de + tamanho <= arquivo.size)) throw invalido();
    return new Uint8Array(await arquivo.slice(de, de + tamanho).arrayBuffer());
  }
  const inteiro = (bytes, de, tamanho) => { // o primeiro byte é o que vale menos
    if (de + tamanho > bytes.length) throw invalido();
    let valor = 0;
    for (let i = tamanho - 1; i >= 0; i--) valor = valor * 256 + bytes[de + i];
    return valor;
  };
  const texto = (bytes, de, tamanho) => {
    if (de + tamanho > bytes.length) throw invalido();
    return new TextDecoder().decode(bytes.subarray(de, de + tamanho));
  };
  async function secao(de) {
    const tamanho = inteiro(await pedaco(de, 8), 0, 8);
    if (tamanho < 8 || tamanho > LIMITE) throw invalido();
    return { bytes: await pedaco(de + 8, tamanho), depois: de + 8 + tamanho };
  }

  const cabecalho = await pedaco(0, CABECALHO);
  if (texto(cabecalho, 0, 6) !== 'SNGPKG') throw invalido();
  const mascara = cabecalho.subarray(10);

  const ficha = await secao(CABECALHO), linhas = ['[song]'];
  for (let i = 8, faltam = inteiro(ficha.bytes, 0, 8); faltam > 0; faltam--) {
    const par = [];
    for (let parte = 0; parte < 2; parte++) {
      const tamanho = inteiro(ficha.bytes, i, 4);
      par.push(texto(ficha.bytes, i + 4, tamanho).replace(/[\r\n]+/g, ' '));
      i += 4 + tamanho;
    }
    linhas.push(par.join(' = '));
  }

  const indice = await secao(ficha.depois), arquivos = new Map();
  for (let i = 8, faltam = inteiro(indice.bytes, 0, 8); faltam > 0; faltam--) {
    const letras = inteiro(indice.bytes, i, 1), nome = texto(indice.bytes, i + 1, letras).toLowerCase();
    const tamanho = inteiro(indice.bytes, i + 1 + letras, 8), de = inteiro(indice.bytes, i + 9 + letras, 8);
    i += 17 + letras;
    if (de + tamanho > arquivo.size) throw invalido();
    arquivos.set(nome, {
      async arrayBuffer() {
        const bytes = await pedaco(de, tamanho);
        for (let n = 0; n < bytes.length; n++) bytes[n] ^= mascara[n & 15] ^ n & 255;
        return bytes.buffer;
      }
    });
  }
  const chart = arquivos.get('notes.chart'), midi = arquivos.get('notes.mid');
  if (!chart && !midi) throw new ErroDeMusica('sem-chart');
  return { chart, midi, ini: new Blob([linhas.join('\n')]), arquivos };
}
