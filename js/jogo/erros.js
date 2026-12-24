/* Motivos para uma música não abrir. O código fica no erro; o texto muda com o idioma da página. */
const MENSAGENS = {
  'arquivo-ilegivel': {
    pt: 'Não consegui ler as notas dessa música. O arquivo parece vazio, corrompido ou de outro formato.',
    en: 'I couldn\'t read this song\'s notes. The file looks empty, corrupted or in another format.'
  },
  'sem-resolucao': {
    pt: 'O arquivo de notas não diz a resolução delas (Resolution), então não dá para saber o tempo de cada uma.',
    en: 'The notes file doesn\'t state its resolution (Resolution), so the timing can\'t be worked out.'
  },
  'bpm-invalido': {
    pt: 'O arquivo de notas tem um trecho com BPM zero, então não dá para saber o tempo das notas.',
    en: 'The notes file has a section with a BPM of zero, so the timing can\'t be worked out.'
  },
  'sem-guitarra': {
    pt: 'Essa música não tem notas de guitarra solo de 5 pistas. Tente outra.',
    en: 'This song has no 5-lane lead guitar notes. Try another one.'
  },
  'sem-chart': {
    pt: 'Não achei música aí. Escolha uma pasta com notes.chart ou notes.mid e o áudio dentro, ou com arquivos .sng.',
    en: 'I couldn\'t find a song there. Choose a folder with notes.chart or notes.mid and the audio inside, or with .sng files.'
  },
  'sng-invalido': {
    pt: 'Esse arquivo .sng parece incompleto ou corrompido. Tente baixar de novo ou escolher outro.',
    en: 'This .sng file looks incomplete or corrupted. Try downloading it again or choosing another one.'
  },
  'sem-rede': {
    pt: 'Não consegui baixar essa música. Confira a internet e tente de novo.',
    en: 'I couldn\'t download this song. Check your connection and try again.'
  },
  'sem-audio': {
    pt: 'Achei as notas, mas não o áudio. Ele precisa estar junto do arquivo de notas, como song.ogg ou song.mp3.',
    en: 'I found the notes but not the audio. It has to be next to the notes file, as song.ogg or song.mp3.'
  },
  'audio-nao-suportado': {
    pt: 'Este navegador não conseguiu abrir o áudio dessa música. Tente em outro navegador ou com um arquivo .mp3.',
    en: 'This browser couldn\'t open this song\'s audio. Try another browser or an .mp3 file.'
  }
};
const INESPERADO = {
  pt: 'Algo deu errado ao abrir essa música. Tente outra.',
  en: 'Something went wrong while opening this song. Try another one.'
};

export class ErroDeMusica extends Error {
  constructor(codigo) {
    super(MENSAGENS[codigo].pt);
    this.name = 'ErroDeMusica';
    this.codigo = codigo;
  }
}

export function mensagemDoErro(erro, idioma) {
  const textos = erro instanceof ErroDeMusica ? MENSAGENS[erro.codigo] : INESPERADO;
  return textos[idioma];
}
