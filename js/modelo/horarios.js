// Dias e aulas da grade. As aulas são numeradas como no horário oficial (9 a 16).
export const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex'];
export const NOMES_DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'];

/** Início de cada aula. */
export const INICIO = {
  9: '15:20',
  10: '16:05',
  11: '17:45',
  12: '18:30',
  13: '19:15',
  14: '20:15',
  15: '21:00',
  16: '21:45',
};

/** Fim de cada aula. */
export const FIM = {
  9: '16:05',
  10: '16:50',
  11: '18:30',
  12: '19:15',
  13: '20:00',
  14: '21:00',
  15: '21:45',
  16: '22:30',
};

/** Identificador único de um horário (dia + aula), usado para detectar choques. */
export const slot = (dia, aula) => dia + aula;
