/* As faíscas de um acerto. Cada uma é uma conta do tempo da música: se a música pausa, elas param junto. */
const VIDA = 0.45, LIMITE = 60;

export function criarFaiscas(acaso = Math.random) {
  let soltas = [];
  return {
    limpar() { soltas = []; },
    soltar(pista, inicio, perfeito) {
      for (let i = perfeito ? 7 : 4; i > 0; i--) soltas.push({ pista, inicio, lado: (acaso() - 0.5) * 1.6, subida: 1 + acaso() * 0.9, tamanho: 0.6 + acaso() * 0.6, giro: (acaso() - 0.5) * 9 });
      if (soltas.length > LIMITE) soltas = soltas.slice(-LIMITE);
    },
    /* Chama "desenhar" para cada faísca viva: x e y saem do alvo, em larguras de pista; forca vai de 1 a 0. */
    ver(agora, desenhar) {
      soltas = soltas.filter(({ inicio }) => agora - inicio < VIDA);
      for (const { pista, inicio, lado, subida, tamanho, giro } of soltas) {
        const t = Math.max(0, agora - inicio);
        desenhar({ pista, x: lado * t, y: subida * t - 1.4 * t * t, forca: 1 - t / VIDA, tamanho, giro: giro * t });
      }
    }
  };
}
