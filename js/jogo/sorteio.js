/* Sorteia músicas em rodadas: todas tocam uma vez antes de qualquer uma voltar, e uma rodada
   nunca começa pela que acabou de sair. "ultima" é a posição da última que tocou, se houver. */
export function criarSorteio(quantas, ultima = -1, acaso = Math.random) {
  let fila = [];
  return () => {
    if (!fila.length) {
      fila = Array.from({ length: quantas }, (_, i) => i);
      for (let i = quantas - 1; i > 0; i--) {
        const j = Math.floor(acaso() * (i + 1));
        [fila[i], fila[j]] = [fila[j], fila[i]];
      }
      if (quantas > 1 && fila[0] === ultima) fila.push(fila.shift());
    }
    ultima = fila.shift();
    return ultima;
  };
}
