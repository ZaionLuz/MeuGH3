/* Lê o texto de um song.ini e devolve os campos da seção [song], com o nome em minúsculas. */
export function lerSongIni(texto) {
  const campos = new Map();
  let naMusica = true;
  for (const bruta of texto.split('\n')) {
    const linha = bruta.trim();
    if (/^[;#]/.test(linha)) continue; // comentário só vale no começo da linha: "#" também aparece em cores
    const secao = /^\[(.+)\]$/.exec(linha);
    if (secao) { naMusica = secao[1].trim().toLowerCase() === 'song'; continue; }
    const igual = linha.indexOf('=');
    if (naMusica && igual > 0) campos.set(linha.slice(0, igual).trim().toLowerCase(), linha.slice(igual + 1).trim());
  }
  return campos;
}
