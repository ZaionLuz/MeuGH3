/* As músicas que a pessoa importou ficam guardadas no navegador dela (IndexedDB). Nada sai do aparelho. */
const BANCO = 'zaion-jogo', LOJA = 'musicas';

function naLoja(modo, pedir) {
  return new Promise((ok, falha) => {
    const abrir = indexedDB.open(BANCO, 1);
    abrir.onupgradeneeded = () => abrir.result.createObjectStore(LOJA, { keyPath: 'caminho' });
    abrir.onerror = () => falha(abrir.error);
    abrir.onsuccess = () => {
      const banco = abrir.result, troca = banco.transaction(LOJA, modo), pedido = pedir(troca.objectStore(LOJA));
      troca.oncomplete = () => { banco.close(); ok(pedido && pedido.result); };
      troca.onabort = () => { banco.close(); falha(troca.error); };
    };
  });
}

/* No celular os arquivos chegam soltos, sem pasta: ganham uma com o nome que está no song.ini,
   para duas músicas não escreverem por cima uma da outra. */
async function comPasta(lista) {
  const solto = ({ caminho }) => !caminho.includes('/') && !/\.sng$/i.test(caminho);
  const soltos = lista.filter(solto);
  if (!soltos.length) return lista;
  const ini = soltos.find(({ caminho }) => caminho.toLowerCase() === 'song.ini');
  const nome = ini && /^\s*name\s*=\s*(.+?)\s*$/im.exec(await ini.arquivo.text());
  const pasta = nome ? nome[1].replace(/[\\/]/g, '-') : `Música ${soltos.reduce((soma, { arquivo }) => soma + arquivo.size, 0)}`;
  return lista.map((item) => (solto(item) ? { caminho: `${pasta}/${item.caminho}`, arquivo: item.arquivo } : item));
}

export async function guardar(lista, aoGuardar = () => {}) {
  const usa = /(\.(chart|mid|sng|ogg|opus|mp3|m4a|wav|flac)|(^|\/)song\.ini)$/i; // vídeo e capa não ocupam espaço
  const itens = await comPasta(lista.filter(({ caminho }) => usa.test(caminho)));
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  const musicas = new Map(); // pasta (ou o próprio .sng) -> arquivos
  for (const item of itens) {
    const chave = /\.sng$/i.test(item.caminho) ? item.caminho : item.caminho.slice(0, item.caminho.lastIndexOf('/') + 1);
    if (!musicas.has(chave)) musicas.set(chave, []);
    musicas.get(chave).push(item);
  }
  let feitas = 0;
  for (const arquivos of musicas.values()) {
    await naLoja('readwrite', (loja) => { for (const { caminho, arquivo } of arquivos) loja.put({ caminho, arquivo }); });
    aoGuardar(++feitas, musicas.size);
  }
}
export const listar = () => naLoja('readonly', (loja) => loja.getAll());
export const esquecer = () => naLoja('readwrite', (loja) => loja.clear());
