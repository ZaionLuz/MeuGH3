/* Recorde por música, guardado só neste navegador. A música vira um código, então o nome dela não fica salvo. */
const CHAVE = 'zaion.recordes';

export function codigoDaMusica(bytes) { // FNV-1a duas vezes, com sementes diferentes
  let a = 0x811c9dc5, b = 0x1b873593;
  for (const byte of bytes) {
    a = Math.imul(a ^ byte, 0x01000193);
    b = Math.imul(b ^ byte, 0x01000193) + 1;
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

const daqui = () => { try { return localStorage; } catch { return null; } }; // há navegador que bloqueia até a leitura

function lerTodos(memoria) {
  try {
    const lidos = JSON.parse(memoria.getItem(CHAVE));
    return lidos && typeof lidos === 'object' && !Array.isArray(lidos) ? lidos : {};
  } catch { return {}; }
}
const valido = (pontos) => (Number.isFinite(pontos) && pontos > 0 ? pontos : 0);

export const lerRecorde = (chave, memoria = daqui()) => valido(lerTodos(memoria)[chave]);

export function guardarRecorde(chave, pontos, memoria = daqui()) {
  const todos = lerTodos(memoria), antes = valido(todos[chave]);
  if (pontos <= antes) return { recorde: antes, novo: false };
  try { memoria.setItem(CHAVE, JSON.stringify({ ...todos, [chave]: pontos })); } catch { /* sem armazenamento, vale só agora */ }
  return { recorde: pontos, novo: true };
}
