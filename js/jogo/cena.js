/* O sol do horizonte durante o jogo: pula na batida, racha quando a energia acaba e acende no combo escondido. */
const ESPACO_ENTRE_PULOS = 0.4; // segundos; em música rápida pula uma batida sim, outra não
const PULO = 0.3; // quanto dura
const RACHAS = [0.3, 0.18, 0.06]; // a energia que abre cada nível
const FOLGA = 0.08; // para fechar precisa de um pouco mais: sem isso ficaria abrindo e fechando

export const semMovimento = () => matchMedia('(prefers-reduced-motion:reduce)').matches || document.documentElement.classList.contains('motion-reduced');

export function batidasFortes(batidas) {
  const fortes = [];
  for (const tempo of batidas) if (!fortes.length || tempo - fortes[fortes.length - 1] >= ESPACO_ENTRE_PULOS - 1e-9) fortes.push(tempo);
  return fortes;
}
export function nivelDasRachas(energia, antes) {
  return RACHAS.filter((limite, i) => energia < limite + (i < antes ? FOLGA : 0)).length;
}

/* por peça do número (4, sol e 4), os riscos de cada nível */
const RISCOS = [
  ['M440-710L472-590 428-500 498-400 462-300', 'M564-200L500-232 440-188 380-236 300-198 236-232', 'M458 0L438-70 482-118 450-184M20-184L88-214 128-168 196-206'],
  ['M560-590L520-520 548-450 490-420', 'M357-726L338-672 380-630 352-569', 'M673-354L604-374 556-328 472-352M124-126L188-172 178-232 252-262'],
  ['M644-206L588-184 558-232 500-192 446-240', 'M520-710L488-606 532-520 480-430 522-340 488-262', 'M368-22L420-62 398-110 462-152M145-450L192-420 180-368 226-330']
];

export function criarCena(numeros) {
  let fortes = [], proxima = 0, nivel = 0, escala = 0;
  numeros.querySelectorAll('.peca').forEach((peca, qual) => RISCOS[qual].forEach((d, i) => {
    const risco = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    for (const [nome, valor] of Object.entries({ d, class: `racha racha-${i + 1}`, pathLength: 1 })) risco.setAttribute(nome, valor);
    peca.append(risco);
  }));

  function esticar(quanto) {
    if (quanto === escala) return;
    escala = quanto;
    numeros.style.transform = quanto ? `scale(${1 + quanto * 0.012},${1 + quanto * 0.045})` : '';
  }
  function rachar(novo) {
    if (novo === nivel) return;
    nivel = novo;
    numeros.dataset.rachas = nivel;
  }

  return {
    preparar(batidas) { fortes = batidasFortes(batidas); proxima = 0; },
    quadro(agora, energia) {
      while (proxima < fortes.length && fortes[proxima] <= agora) proxima++;
      const desde = proxima ? agora - fortes[proxima - 1] : PULO;
      esticar(desde < PULO && !semMovimento() ? (1 - desde / PULO) ** 2 : 0);
      rachar(nivelDasRachas(energia, nivel));
    },
    parar() { esticar(0); },
    limpar() { esticar(0); rachar(0); }
  };
}
