/* Troca de idioma e de tema, e a porta de entrada do jogo. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var textos = {
    pt: { pagina: 'Palheta Solar', marca: 'Palheta Solar — início', titulo: 'Palheta Solar', convite: 'Cinco botões, um pôr do sol e as suas músicas.', jogarAgora: 'Jogar agora', usarMusica: 'Use sua música', minhasMusicas: 'Minhas músicas', semEspaco: 'Não deu para guardar as músicas: o aparelho está sem espaço para o navegador.', esquecerMusicas: 'Esquecer músicas', dicaPasta: 'Pasta com .chart, .mid ou .sng. Nada sai do seu aparelho.', musica: 'Música', dificuldade: 'Dificuldade', atraso: 'Atraso do som, em ms', dicaAtraso: 'Com fone Bluetooth, aumente até as notas baterem com a música.', pausar: 'Pausar', mudo: 'Sem som', sair: 'Sair', pontos: 'pontos', precisao: 'de precisão', combo: 'combo', maiorCombo: 'Maior combo', recorde: 'Recorde', perfeito: 'Perfeito', bom: 'Bom', errou: 'Errou', barra: 'Barra', especial: 'Especial', ajudaTeclado: 'Teclas A, S, J, K e L; barra, Espaço. M palheta e treme as notas longas. H solta o especial.', ajudaToque: 'Toque nas pistas; barra, o botão de baixo. Balance o dedo nas notas longas. O botão Especial aparece quando enche.', semJogo: 'Não consegui carregar o jogo. Confira a internet e tente de novo.', idioma: 'EN, ver todo o site em inglês', claro: 'Ativar tema claro', escuro: 'Ativar tema escuro' },
    en: { pagina: 'Palheta Solar', marca: 'Palheta Solar — home', titulo: 'Palheta Solar', convite: 'Five buttons, a sunset and your songs.', jogarAgora: 'Play now', usarMusica: 'Use your own song', minhasMusicas: 'My songs', semEspaco: 'Couldn\'t keep the songs: the browser is out of space on this device.', esquecerMusicas: 'Forget songs', dicaPasta: 'Folder with .chart, .mid or .sng. Nothing leaves your device.', musica: 'Song', dificuldade: 'Difficulty', atraso: 'Sound delay, in ms', dicaAtraso: 'With Bluetooth headphones, raise it until the notes match the music.', pausar: 'Pause', mudo: 'Mute', sair: 'Leave', pontos: 'points', precisao: 'accuracy', combo: 'combo', maiorCombo: 'Best combo', recorde: 'Best score', perfeito: 'Perfect', bom: 'Good', errou: 'Missed', barra: 'Bar', especial: 'Special', ajudaTeclado: 'Keys A, S, J, K and L; bar, Space. M strums and shakes long notes. H fires the special.', ajudaToque: 'Tap the lanes; bar, the button below. Wiggle your finger on long notes. The Special button shows up when full.', semJogo: 'The game couldn\'t load. Check your connection and try again.', idioma: 'PT, view the entire website in Portuguese', claro: 'Enable light theme', escuro: 'Enable dark theme' }
  };
  /* o service worker marca a página quando não há internet: o jogo é o mesmo, só o texto muda */
  var semRede = root.hasAttribute('data-offline');
  if (semRede) {
    textos.pt.convite = 'Sem internet, e o jogo funciona mesmo assim.';
    textos.en.convite = 'No connection, and the game still works.';
  }
  var jogo = null; // js/jogo/jogo.js, baixado só quando alguém vai jogar
  var botaoIdioma = doc.getElementById('trocar-idioma'), botaoTema = doc.getElementById('trocar-tema');

  function guardar(chave, valor) { try { localStorage.setItem(chave, valor); } catch (e) {} }
  function idioma() { return root.lang === 'en' ? 'en' : 'pt'; }

  function mostrarTema() {
    var claro = root.dataset.theme === 'light';
    botaoTema.setAttribute('aria-label', textos[idioma()][claro ? 'escuro' : 'claro']);
    doc.querySelector('meta[name="theme-color"]').content = claro ? '#FFCB92' : '#200B2B';
  }
  function mostrarIdioma() {
    var t = textos[idioma()];
    doc.title = t.pagina;
    doc.querySelectorAll('[data-texto]').forEach(function (el) { el.textContent = t[el.dataset.texto]; });
    doc.querySelectorAll('[data-rotulo]').forEach(function (el) { el.setAttribute('aria-label', t[el.dataset.rotulo]); });
    botaoIdioma.textContent = idioma() === 'en' ? 'PT' : 'EN';
    botaoIdioma.setAttribute('aria-label', t.idioma);
    mostrarTema();
    if (jogo) jogo.traduzir();
  }

  botaoIdioma.addEventListener('click', function () {
    root.lang = idioma() === 'en' ? 'pt-BR' : 'en';
    guardar('zaion.lang', idioma());
    mostrarIdioma();
  });
  botaoTema.addEventListener('click', function () {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    guardar('zaion.theme', root.dataset.theme);
    mostrarTema();
  });

  mostrarIdioma();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function () {});

  /* A música chega por um destes caminhos: sorteio do site, pasta escolhida ou arrastada para a página. */
  var entrada = doc.getElementById('pasta');
  /* celular não deixa escolher pasta: ali a escolha é de arquivos, como um .sng */
  if (matchMedia('(pointer: coarse)').matches) {
    entrada.removeAttribute('webkitdirectory');
    textos.pt.dicaPasta = 'Escolha um arquivo .sng, ou todos os arquivos de uma música. Nada sai do seu aparelho.';
    textos.en.dicaPasta = 'Pick a .sng file, or all the files of one song. Nothing leaves your device.';
    doc.querySelector('[data-texto="dicaPasta"]').textContent = textos[idioma()].dicaPasta;
  }
  function comJogo(usar) {
    import('./jogo/jogo.js').then(function (modulo) { jogo = modulo; return usar(modulo); })
      .catch(function () { doc.getElementById('aviso').textContent = textos[idioma()].semJogo; });
  }
  doc.getElementById('jogar-agora').addEventListener('click', function () { comJogo(function (jogo) { return jogo.abrirDoSite(); }); });
  doc.getElementById('usar-musica').addEventListener('click', function () { entrada.click(); });
  /* o que já foi importado neste aparelho */
  var guardadas = doc.getElementById('guardadas');
  function cofre(usar) { return import('./jogo/guardadas.js').then(usar).catch(function () { /* sem armazenamento, só não guarda */ }); }
  /* uma marca simples diz se há algo guardado, sem baixar nada do jogo antes da hora */
  try { guardadas.hidden = !localStorage.getItem('zaion.jogo.guardadas'); } catch (e) {}
  doc.getElementById('minhas-musicas').addEventListener('click', function () {
    cofre(function (c) { return c.listar().then(function (itens) { comJogo(function (jogo) { return jogo.abrir(itens, true); }); }); });
  });
  doc.getElementById('esquecer-musicas').addEventListener('click', function () {
    cofre(function (c) { return c.esquecer().then(function () { guardadas.hidden = true; try { localStorage.removeItem('zaion.jogo.guardadas'); } catch (e) {} }); });
  });
  entrada.addEventListener('change', function () {
    var lista = Array.from(entrada.files, function (arquivo) { return { caminho: arquivo.webkitRelativePath || arquivo.name, arquivo: arquivo }; });
    entrada.value = ''; // deixa escolher a mesma pasta de novo
    if (lista.length) comJogo(function (jogo) { return jogo.abrir(lista); });
  });
  function temArquivo(evento) { return evento.dataTransfer && Array.from(evento.dataTransfer.types).indexOf('Files') >= 0; }
  addEventListener('dragover', function (evento) {
    if (!temArquivo(evento)) return;
    evento.preventDefault();
    root.classList.add('arrastando');
  });
  addEventListener('dragleave', function (evento) { if (!evento.relatedTarget) root.classList.remove('arrastando'); });
  addEventListener('drop', function (evento) {
    root.classList.remove('arrastando');
    if (!temArquivo(evento)) return;
    evento.preventDefault();
    /* as entradas somem quando o evento termina: guarda antes de baixar o jogo */
    var itens = Array.from(evento.dataTransfer.items, function (item) {
      return { entrada: item.kind === 'file' && item.webkitGetAsEntry(), arquivo: item.kind === 'file' && item.getAsFile() };
    });
    comJogo(function (jogo) { return jogo.abrirArrastados(itens); });
  });
})();
