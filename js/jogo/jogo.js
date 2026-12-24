/* O jogo: junta a música, o som e a pista e cuida dos botões. */
import { lerMusica } from './musica.js';
import { separarMusicas, escolherSons, lerArrastados } from './pasta.js';
import { guardar } from './guardadas.js';
import { abrirSom, criarTocador } from './som.js';
import { criarPista, ALVO, ANTECEDENCIA } from './pista.js';
import { criarPartida, ESPACO } from './partida.js';
import { criarCena, semMovimento } from './cena.js';
import { criarFaiscas } from './faiscas.js';
import { codigoDaMusica, guardarRecorde } from './recorde.js';
import { mensagemDoErro } from './erros.js';
import { abrirSng } from './sng.js';
import { criarSorteio } from './sorteio.js';
import { ACERVO, abrirDoAcervo } from './acervo.js';

const TEXTOS = {
  pt: { guardando: 'Guardando músicas', guardadas: 'Músicas guardadas neste aparelho', jogar: 'Jogar', abrindo: 'Abrindo o áudio...', baixando: 'Baixando a música: ', continuar: 'Continuar', outra: 'Outra música', sair: 'Sair', autor: 'chart de ', licenca: 'Licença ', usarMinhas: 'Use sua música', usarDoSite: 'Músicas do site', semTitulo: 'Música sem título', denovo: 'Jogar de novo', fim: 'Fim da música', recordeNovo: 'Recorde novo!', perfeito: 'Perfeito', bom: 'Bom', errou: 'Errou', fora: 'Fora de hora', achado: 'Combo 40 com 4x: o sol acendeu!', achou: 'Sol aceso!', easy: 'Fácil', medium: 'Médio', hard: 'Difícil', expert: 'Expert' },
  en: { guardando: 'Saving songs', guardadas: 'Songs saved on this device', jogar: 'Play', abrindo: 'Opening the audio...', baixando: 'Downloading the song: ', continuar: 'Continue', outra: 'Another song', sair: 'Leave', autor: 'chart by ', licenca: 'Licence: ', usarMinhas: 'Use your own song', usarDoSite: 'Songs from this site', semTitulo: 'Untitled song', denovo: 'Play again', fim: 'End of the song', recordeNovo: 'New best score!', perfeito: 'Perfect', bom: 'Good', errou: 'Missed', fora: 'Off beat', achado: 'A 40 combo at 4x: the sun lights up!', achou: 'Sun lit!', easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' }
};
const CHAVE_ATRASO = 'zaion.atraso';
const CHAVE_ULTIMA = 'zaion.ultima'; // só das músicas do site: das pastas do jogador nada é guardado
const PASSO_DA_CONTAGEM = 700;
const COMBO_ESCONDIDO = 40; // com o 4x ao lado, o placar mostra 40 e 4
const TECLAS = { z: 0, x: 1, j: 2, k: 3, l: 4, ' ': ESPACO };

const $ = (id) => document.getElementById(id);
const idioma = () => (document.documentElement.lang === 'en' ? 'en' : 'pt');
const pista = criarPista($('pista-do-jogo')), cena = criarCena(document.querySelector('.numeros')), faiscas = criarFaiscas();

let estado = 'inicio'; // inicio, pronta, abrindo, tocando, contagem, pausada ou fim
let doSite = false, sortear = null, atual = -1, aberta = null; // aberta: os arquivos da música escolhida
let musicas = [], musica = null, dificuldade = null, erro = null;
let contexto = null, som = null, tocador = null;
let vez = 0; // muda a cada escolha, pausa ou saída: o que estava em andamento percebe e desiste
let pausadaPelaAba = false;
let baixado = null; // de 0 a 1 enquanto o áudio vem da internet
let partida = null, resultado = null, ultimo = null; // ultimo: o que valeu a última tecla
let achou = false; // o combo escondido desta partida
const luzes = { apertadas: new Set(), acertos: [] };

function mudar(novo) {
  estado = novo;
  const emJogo = ['tocando', 'contagem', 'pausada'].includes(estado);
  document.body.classList.toggle('em-jogo', emJogo);
  document.body.classList.toggle('jogando', emJogo && estado !== 'pausada');
  const comPainel = ['pronta', 'abrindo', 'pausada', 'fim'].includes(estado), aoVivo = ['tocando', 'contagem'].includes(estado);
  document.body.classList.toggle('com-painel', comPainel);
  $('convite').hidden = estado !== 'inicio';
  $('painel').hidden = !comPainel;
  $('resultado').hidden = estado !== 'fim';
  $('campo-atraso').hidden = $('dica-atraso').hidden = estado === 'fim';
  for (const ajuda of document.querySelectorAll('.ajuda')) ajuda.hidden = estado === 'fim';
  for (const id of ['comandos', 'toques', 'placar', 'julgamento']) $(id).hidden = !aoVivo;
  if (['inicio', 'pronta', 'abrindo'].includes(estado)) recomecarCena();
  luzes.apertadas.clear();
  $('contagem').hidden = estado !== 'contagem';
  traduzir();
}

/* O número inteiro, apagado e com a página ainda perdida. */
function recomecarCena() {
  cena.limpar();
  faiscas.limpar();
  achou = false;
  document.body.classList.remove('encontrada');
}

function achar() {
  achou = true;
  document.body.classList.add('encontrada');
  traduzir();
  $('achado').animate([{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: 5000, fill: 'forwards' });
}

export function traduzir() {
  const t = TEXTOS[idioma()];
  $('aviso').textContent = erro ? mensagemDoErro(erro, idioma()) : '';
  $('jogar').textContent = estado === 'abrindo' ? textoDaEspera(t) : estado === 'pausada' ? t.continuar : estado === 'fim' ? t.denovo : t.jogar;
  $('jogar').disabled = !musica || estado === 'abrindo';
  $('outra').textContent = estado === 'pausada' ? t.sair : t.outra;
  $('campo-musica').hidden = doSite || musicas.length < 2 || estado === 'pausada';
  $('trocar-fonte').hidden = estado === 'pausada' || estado === 'abrindo';
  $('trocar-fonte').textContent = doSite ? t.usarMinhas : t.usarDoSite;
  $('dificuldades').hidden = !musica || estado === 'pausada';
  $('musica-titulo').textContent = musica ? musica.titulo || musica.pasta || t.semTitulo : $('qual-musica').value;
  $('musica-credito').textContent = musica ? [musica.artista, musica.autor && t.autor + musica.autor].filter(Boolean).join(', ') : '';
  $('musica-licenca').hidden = !(musica && musica.licenca);
  if (musica && musica.licenca) {
    $('musica-licenca').textContent = t.licenca + musica.licenca.nome;
    $('musica-licenca').href = musica.licenca.endereco;
  }
  $('achado').textContent = achou ? t.achado : '';
  if (ultimo) $('julgamento').textContent = t[ultimo];
  if (resultado) {
    $('resultado-titulo').textContent = (achou ? t.achou + ' ' : '') + (resultado.novo ? t.recordeNovo : t.fim);
    $('total').textContent = numero(resultado.pontos);
    $('precisao').textContent = resultado.precisao.toLocaleString(document.documentElement.lang, { style: 'percent', maximumFractionDigits: 1 });
    $('maior-combo').textContent = numero(resultado.maiorCombo);
    $('recorde').textContent = numero(resultado.recorde);
    for (const [tipo, quantas] of Object.entries(resultado.contagem)) $('conta-' + tipo).textContent = numero(quantas);
  }
  for (const nome of $('opcoes').querySelectorAll('[data-dificuldade]')) nome.textContent = t[nome.dataset.dificuldade];
}

const textoDaEspera = (t) => (baixado === null || baixado === 1 ? t.abrindo : t.baixando + Math.floor(baixado * 100) + '%');

const numero = (valor) => valor.toLocaleString(document.documentElement.lang);

/* O placar só mexe no que mudou desde o último quadro. */
function mostrarPlacar() {
  const escrever = (id, texto) => { if ($(id).textContent !== texto) $(id).textContent = texto; };
  escrever('pontos', numero(partida.pontos));
  escrever('combo', numero(partida.combo));
  escrever('multiplicador', partida.multiplicador + 'x');
  $('energia').style.transform = `scaleX(${partida.energia})`;
  $('carga').style.transform = `scaleX(${partida.especial})`;
  $('usar-especial').hidden = partida.ativo || partida.especial < 0.5;
  document.documentElement.classList.toggle('com-especial', partida.ativo);
}

function aoJulgar(valeu, nota) {
  const acertou = valeu === 'perfeito' || valeu === 'bom';
  tocador.abafar(!acertou);
  if (acertou) for (const tecla of nota.aberta ? [...nota.pistas, ESPACO] : nota.pistas) {
    luzes.acertos[tecla] = tocador.posicao();
    if (!semMovimento()) faiscas.soltar(tecla, luzes.acertos[tecla], valeu === 'perfeito');
  }
  if (!achou && partida.combo >= COMBO_ESCONDIDO) achar();
  ultimo = valeu;
  const aviso = $('julgamento');
  aviso.textContent = TEXTOS[idioma()][valeu];
  aviso.dataset.valeu = valeu;
  for (const animacao of aviso.getAnimations()) animacao.cancel();
  aviso.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 600, fill: 'forwards' });
}

function mostrarDificuldades() {
  const ids = musica.dificuldades.map(({ id }) => id);
  if (!ids.includes(dificuldade)) dificuldade = ids.includes('medium') ? 'medium' : ids[0];
  $('opcoes').replaceChildren(...ids.map((id) => {
    const opcao = document.createElement('label'), botao = document.createElement('input'), nome = document.createElement('span');
    Object.assign(botao, { type: 'radio', name: 'dificuldade', value: id, checked: id === dificuldade });
    botao.addEventListener('change', () => { dificuldade = id; });
    nome.dataset.dificuldade = id;
    opcao.append(botao, nome);
    return opcao;
  }));
}

function largarSom() {
  if (tocador) tocador.parar();
  tocador = som = null;
}

/* Lê as notas da música escolhida. O áudio, mais pesado, só abre no "Jogar".
   Devolve false se outra escolha passou na frente. */
async function escolher(escolhida) {
  const minha = ++vez;
  largarSom();
  if (aberta && aberta.largar) aberta.largar();
  aberta = musica = erro = null;
  try {
    const arquivos = escolhida.sng ? await abrirSng(escolhida.sng) : escolhida;
    if (minha !== vez) return false;
    aberta = arquivos;
    const [chart, midi, ini] = await Promise.all([arquivos.chart, arquivos.midi, arquivos.ini].map((arquivo) => arquivo && arquivo.arrayBuffer()));
    if (minha !== vez) return false;
    const lida = lerMusica({ chart, midi, ini });
    musica = { ...lida, pasta: escolhida.nome, licenca: arquivos.licenca, sons: escolherSons(arquivos, lida.audio), codigo: codigoDaMusica(new Uint8Array(chart || midi)) };
    mostrarDificuldades();
  } catch (falha) {
    if (minha !== vez) return false;
    erro = falha;
  }
  mudar(musica || (musicas.length > 1 && !doSite) ? 'pronta' : 'inicio');
  return true;
}

/* Sorteia a próxima. Na pasta do jogador, pula as que não abrem; o aviso só aparece se nenhuma abrir. */
async function proxima() {
  const tentadas = new Set();
  while (tentadas.size < (doSite ? 1 : musicas.length)) {
    const qual = sortear();
    if (tentadas.has(qual) || (qual === atual && !tentadas.size && musicas.length > 1)) continue; // a atual pode ter sido escolhida à mão
    tentadas.add(atual = qual);
    if (!doSite) $('qual-musica').selectedIndex = qual;
    if (!await escolher(doSite ? abrirDoAcervo(musicas[qual]) : musicas[qual])) return;
    if (musica && doSite) try { localStorage.setItem(CHAVE_ULTIMA, musicas[qual].pasta); } catch { /* sem armazenamento, só pode repetir na próxima visita */ }
    if (musica) break;
  }
  $(musica ? 'jogar' : estado === 'pronta' ? 'qual-musica' : doSite ? 'jogar-agora' : 'usar-musica').focus();
}

/* A porta de entrada do "Jogar agora": uma das músicas que vêm com o site. */
export async function abrirDoSite() {
  sair();
  let ultima = null;
  try { ultima = localStorage.getItem(CHAVE_ULTIMA); } catch { /* idem */ }
  doSite = true;
  atual = -1;
  // sem internet só existe a música que o service worker guardou
  musicas = document.documentElement.hasAttribute('data-offline') ? ACERVO.filter(({ pasta }) => pasta === 'metal-madness') : ACERVO;
  sortear = criarSorteio(musicas.length, musicas.findIndex(({ pasta }) => pasta === ultima));
  await proxima();
}

export async function abrir(lista, jaGuardada = false) {
  sair();
  doSite = false;
  atual = -1;
  musicas = [];
  musica = erro = null;
  try { musicas = separarMusicas(lista); }
  catch (falha) { erro = falha; mudar('inicio'); return; }
  // guarda para a próxima visita; se o aparelho não deixar, o jogo segue normalmente
  if (!jaGuardada) guardarNoAparelho(lista);
  $('qual-musica').replaceChildren(...musicas.map(({ nome }, i) => new Option(nome, nome, i === 0, i === 0)));
  sortear = criarSorteio(musicas.length);
  await proxima();
}

/* Uma música por vez: se faltar espaço no meio, as anteriores ficam. */
function guardarNoAparelho(lista) {
  const aviso = $('guardando');
  const dizer = (texto) => { aviso.textContent = texto; aviso.hidden = false; };
  const t = () => TEXTOS[idioma()];
  $('sem-espaco').hidden = true;
  guardar(lista, (feitas, total) => {
    $('guardadas').hidden = false;
    localStorage.setItem('zaion.jogo.guardadas', '1');
    dizer(feitas < total ? `${t().guardando} ${feitas}/${total}...` : `${t().guardadas}: ${total}`);
  }).catch(() => { aviso.hidden = true; $('sem-espaco').hidden = false; });
}

export async function abrirArrastados(itens) {
  let lista = [];
  try { lista = await lerArrastados(itens); } catch { /* pasta que o navegador não deixou ler: cai na mensagem de pasta sem música */ }
  return abrir(lista);
}

async function jogar() {
  if (!musica) return; // outra ainda está sendo lida
  const minha = ++vez;
  erro = null;
  // criado e ligado ainda dentro do clique: sem isso, celulares não deixam o som sair
  contexto ||= criarContexto();
  contexto.resume();
  comoMidia(true);
  if (!som) {
    baixado = null;
    mudar('abrindo');
    if (aberta.adiantar) aberta.adiantar((parte) => {
      if (minha !== vez) return;
      baixado = parte;
      const texto = textoDaEspera(TEXTOS[idioma()]);
      if ($('jogar').textContent !== texto) $('jogar').textContent = texto;
    });
    try {
      const aberto = await abrirSom(contexto, musica.sons);
      if (minha !== vez) return;
      som = aberto;
      tocador = criarTocador(contexto, som);
    } catch (falha) {
      if (minha !== vez) return;
      erro = falha;
      mudar('pronta');
      return;
    }
  }
  // nota depois do fim do áudio nunca chegaria ao alvo
  const notas = musica.dificuldades.find(({ id }) => id === dificuldade).notas.filter(({ tempo }) => tempo <= som.duracao);
  partida = criarPartida(notas, aoJulgar);
  resultado = ultimo = null;
  luzes.acertos = [];
  recomecarCena();
  cena.preparar(musica.batidas);
  $('julgamento').textContent = '';
  document.body.classList.toggle('com-barra', notas.some(({ aberta }) => aberta));
  mostrarPlacar();
  pista.preparar({ notas: partida.notas, batidas: musica.batidas });
  tocador.ajustar(lerAtraso());
  tocador.silenciar($('mudo').getAttribute('aria-pressed') === 'true');
  mudar('tocando');
  tocador.comecar(Math.max(1, ANTECEDENCIA + 0.3 - (notas.length ? notas[0].tempo : 0))); // tempo de ver a primeira nota chegando
  $('comandos').focus();
  if (document.hidden) pausar(true); else quadro();
}

/* No iPhone, som de página some com a chave do silencioso ligada, a não ser que a página diga que toca mídia. */
function comoMidia(sim) {
  try { if (navigator.audioSession) navigator.audioSession.type = sim ? 'playback' : 'auto'; } catch { /* navegador que não deixa trocar */ }
}

function criarContexto() {
  const novo = new AudioContext();
  // ligação, fone desconectado ou outro app tomando o som: o sistema para o áudio sozinho
  novo.addEventListener('statechange', () => { if (estado === 'tocando' && novo.state !== 'running') pausar(); });
  return novo;
}

let proximo = 0;
function quadro() {
  cancelAnimationFrame(proximo);
  if (estado !== 'tocando' && estado !== 'contagem') return; // na contagem o tempo está parado, mas a tela pode girar
  const agora = tocador.posicao();
  partida.passar(agora);
  mostrarPlacar();
  if (!partida.sustentando) tocador.firmar();
  if (agora > som.duracao + 0.5) { terminar(); return; }
  pista.desenhar(agora, luzes, faiscas);
  cena.quadro(agora, partida.energia);
  proximo = requestAnimationFrame(quadro);
}

function terminar() {
  vez++;
  tocador.parar();
  contexto.suspend();
  comoMidia(false);
  pista.limpar();
  cena.parar();
  document.documentElement.classList.remove('com-especial');
  const { pontos, precisao, maiorCombo, contagem } = partida;
  resultado = { pontos, precisao, maiorCombo, contagem, ...guardarRecorde(`${musica.codigo}-${dificuldade}`, pontos) };
  mudar('fim');
  $('resultado-titulo').focus(); // no botão, a última tecla da música poderia recomeçar tudo
}

function pausar(pelaAba = false) {
  if (estado !== 'tocando' && estado !== 'contagem') return;
  vez++;
  pausadaPelaAba = pelaAba;
  mudar('pausada');
  contexto.suspend();
  $('jogar').focus();
}

async function continuar() {
  const minha = ++vez;
  tocador.ajustar(lerAtraso());
  mudar('contagem');
  quadro();
  $('comandos').focus();
  for (const numero of ['3', '2', '1']) {
    $('contagem').textContent = numero;
    await new Promise((ok) => setTimeout(ok, PASSO_DA_CONTAGEM));
    if (minha !== vez) return;
  }
  $('contagem').textContent = '';
  partida.manter(luzes.apertadas, tocador.posicao());
  await Promise.race([contexto.resume(), new Promise((ok) => setTimeout(ok, 1000))]);
  if (minha !== vez) return;
  if (contexto.state !== 'running') { pausar(); return; } // o navegador quer outro toque antes de soltar o som
  mudar('tocando');
}

/* Volta para o painel com a música ainda aberta. */
function sair() {
  vez++;
  if (tocador) tocador.parar();
  if (contexto) contexto.suspend();
  comoMidia(false);
  pista.limpar();
  document.documentElement.classList.remove('com-especial');
  mudar(musica ? 'pronta' : 'inicio');
  if (musica) $('jogar').focus();
}

function lerAtraso() {
  const campo = $('atraso'), valor = Math.round(Number(campo.value)) || 0;
  return Math.max(Number(campo.min), Math.min(Number(campo.max), valor));
}
function guardarAtraso() {
  $('atraso').value = lerAtraso();
  try { localStorage.setItem(CHAVE_ATRASO, $('atraso').value); } catch { /* sem armazenamento, vale só nesta visita */ }
}

try { $('atraso').value = Number(localStorage.getItem(CHAVE_ATRASO)) || 0; } catch { /* idem */ }
$('atraso').addEventListener('change', guardarAtraso);
$('jogar').addEventListener('click', () => { if (estado === 'pausada') continuar(); else jogar(); });
$('outra').addEventListener('click', () => {
  if (estado === 'pausada') { sair(); return; }
  if (estado === 'abrindo') sair();
  if (musicas.length > 1) proxima(); else $('pasta').click();
});
$('trocar-fonte').addEventListener('click', () => { if (doSite) $('pasta').click(); else abrirDoSite(); });
$('qual-musica').addEventListener('change', (evento) => escolher(musicas[atual = evento.target.selectedIndex]));
$('pausar').addEventListener('click', () => pausar());
$('sair').addEventListener('click', sair);
$('mudo').addEventListener('click', () => {
  const sim = $('mudo').getAttribute('aria-pressed') !== 'true';
  $('mudo').setAttribute('aria-pressed', sim);
  if (tocador) tocador.silenciar(sim);
});

function apertar(tecla, evento) {
  if (estado !== 'tocando') return; // na contagem as teclas ainda não valem
  partida.apertar(tecla, tocador.instante(evento.timeStamp), luzes.apertadas);
}
function palhetar(evento) {
  if (estado !== 'tocando') return;
  partida.palhetar(tocador.instante(evento.timeStamp), luzes.apertadas);
  distorcer();
}
/* Com uma nota longa segurada, palhetar ou balançar o dedo sacode o som. */
function distorcer() {
  if (partida.sustentando) tocador.tremer();
}
function soltar(tecla, evento) {
  luzes.apertadas.delete(tecla);
  if (estado !== 'tocando') return;
  partida.soltar(tecla, tocador.instante(evento.timeStamp));
  if (!partida.sustentando) tocador.firmar();
}
function ativarEspecial(evento) {
  if (estado === 'tocando') partida.ativar(tocador.instante(evento.timeStamp));
}
const PALHETAS = ['Enter', 'ArrowUp', 'ArrowDown'];
// no toque, o "click" não sai com outro dedo na pista; o click fica para teclado e leitor de tela
$('usar-especial').addEventListener('pointerdown', (evento) => { evento.preventDefault(); ativarEspecial(evento); });
$('usar-especial').addEventListener('click', (evento) => { if (!evento.detail) ativarEspecial(evento); });
/* Pela letra e, em teclado de outro alfabeto, pela posição da tecla. */
function teclaDoJogo({ key, code, ctrlKey, metaKey, altKey }) {
  if (!['tocando', 'contagem'].includes(estado) || ctrlKey || metaKey || altKey) return undefined;
  return TECLAS[key.toLowerCase()] ?? (/^[\x20-\x7e]$/.test(key) ? undefined : TECLAS[(/^Key([A-Z])$/.exec(code) || [])[1]?.toLowerCase()]);
}
addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape') pausar();
  if (['tocando', 'contagem'].includes(estado) && !evento.ctrlKey && !evento.metaKey && !evento.altKey) {
    const palheta = PALHETAS.includes(evento.key) || evento.key.toLowerCase() === 'm';
    if (palheta || evento.key.toLowerCase() === 'h') {
      evento.preventDefault(); // Enter e as setas também mexeriam na página
      if (!evento.repeat) (palheta ? palhetar : ativarEspecial)(evento);
      else if (palheta && estado === 'tocando' && partida.tremer(tocador.instante(evento.timeStamp))) tocador.tremer();
      return;
    }
  }
  const tecla = teclaDoJogo(evento);
  if (tecla === undefined) return;
  evento.preventDefault(); // Espaço também apertaria o botão usado por último
  if (evento.repeat || luzes.apertadas.has(tecla)) return;
  luzes.apertadas.add(tecla);
  apertar(tecla, evento);
});
addEventListener('keyup', (evento) => {
  const tecla = teclaDoJogo(evento);
  if (tecla === undefined) return;
  evento.preventDefault();
  soltar(tecla, evento);
});
addEventListener('blur', (evento) => { for (const tecla of [...luzes.apertadas]) soltar(tecla, evento); });

/* Toque: cada dedo que encosta vale uma tecla. A pista sai da posição do dedo, na largura dos alvos. */
const dedos = new Map(), andado = new Map();
// no toque, tremer a nota longa é balançar o dedo
addEventListener('pointermove', (evento) => {
  const de = andado.get(evento.pointerId);
  if (!de || estado !== 'tocando') return;
  de.soma += Math.abs(evento.clientX - de.x) + Math.abs(evento.clientY - de.y);
  de.x = evento.clientX;
  de.y = evento.clientY;
  if (de.soma < 24) return;
  de.soma = 0;
  if (partida.tremer(tocador.instante(evento.timeStamp))) tocador.tremer();
});
$('toques').addEventListener('pointerdown', (evento) => {
  const caixa = $('pista-do-jogo').getBoundingClientRect();
  const X = (evento.clientX - caixa.left - caixa.width / 2) / (caixa.width / 2) * ALVO;
  const tecla = evento.target === $('barra') ? ESPACO : Math.max(0, Math.min(4, Math.floor((X + 1) / 0.4)));
  evento.preventDefault();
  dedos.set(evento.pointerId, tecla);
  andado.set(evento.pointerId, { x: evento.clientX, y: evento.clientY, soma: 0 });
  luzes.apertadas.add(tecla);
  apertar(tecla, evento);
});
for (const fim of ['pointerup', 'pointercancel']) addEventListener(fim, (evento) => {
  const { pointerId } = evento;
  if (dedos.has(pointerId)) soltar(dedos.get(pointerId), evento);
  dedos.delete(pointerId);
  andado.delete(pointerId);
});
$('toques').addEventListener('contextmenu', (evento) => evento.preventDefault());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pausar(true);
  else if (estado === 'pausada' && pausadaPelaAba) continuar();
});
