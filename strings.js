// strings
const TXT = {
  tipos: { evento: 'Eventos', patch: 'Patch notes', banner: 'Banners', aviso: 'Avisos' },
  boot: { update: 'Verificando atualizações...', baixando: 'Baixando nova versão...', fontes: 'Carregando recursos...', imagens: 'Carregando imagens...', pronto: 'Tudo pronto' },
  invocarAqui: 'Invocar neste banner',
  taxas: 'Taxas e detalhes',
  historico: 'Histórico',
  vazio: 'Nenhuma invocação ainda.',
  garantia: n => '5★ garantido em até ' + n + ' tiros. O contador é separado por banner.',
  destaque: (p, nomes) => 'Destaque: ' + nomes + ' (' + p + '% quando o destaque disputa o 5★).',
  semDestaque: 'Este banner não tem destaque.',
  prioridade: 'Personagens que você ainda não tem saem primeiro.'
};
