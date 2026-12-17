/**
 * “Grammar words, explained”: the technical words that appear in the notes
 * (sujeto, participio, auxiliar…) told in plain Spanish with a tiny example.
 * The notes page shows only the ones that appear in the topic.
 */
export interface GrammarWord {
  term: string;
  /** Matches the word in the notes (case-insensitive, accents included). */
  match: RegExp;
  simple: string;
  example: string;
}

export const GRAMMAR_WORDS: GrammarWord[] = [
  { term: 'Sujeto', match: /\bsujeto/i, simple: 'Quién hace la acción o de quién se habla. Suele ir al principio.', example: '“Ana works here.” → el sujeto es Ana.' },
  { term: 'Verbo', match: /\bverbos?\b/i, simple: 'La palabra de la acción o del estado: trabajar, ser, tener.', example: 'work, is, have.' },
  { term: 'Verbo base / infinitivo', match: /verbo base|infinitivo|base form/i, simple: 'El verbo “limpio”, tal como sale en el diccionario, sin -s, -ed ni -ing.', example: 'go, eat, fix (no goes, ate, fixing).' },
  { term: 'Pronombre', match: /pronombre/i, simple: 'Palabra corta que reemplaza a un nombre para no repetirlo.', example: 'I, you, he, she, it, we, they.' },
  { term: 'Sustantivo / nombre', match: /sustantivo|\bnombres?\b(?! propio)/i, simple: 'La palabra de una cosa, persona, lugar o idea.', example: 'server, team, city, idea.' },
  { term: 'Adjetivo', match: /adjetivo/i, simple: 'Palabra que describe cómo es algo. En inglés va ANTES del nombre.', example: 'a fast server, a big team.' },
  { term: 'Adverbio', match: /adverbio/i, simple: 'Palabra que dice cómo, cuándo o con qué frecuencia pasa algo.', example: 'quickly, always, never, here.' },
  { term: 'Preposición', match: /preposici/i, simple: 'Palabra pequeña que une ideas de lugar o tiempo: en, sobre, a.', example: 'at 5 pm, on Monday, in the box.' },
  { term: 'Complemento / objeto', match: /complemento|\bobjeto/i, simple: 'Lo que recibe la acción, lo que va después del verbo.', example: '“I fixed the bug.” → the bug.' },
  { term: 'Auxiliar', match: /auxiliar/i, simple: 'Verbo “ayudante” que no significa nada solo, pero sirve para preguntar, negar o marcar el tiempo.', example: 'do, does, did, have, will: “Do you code?”' },
  { term: 'Contracción', match: /contracci/i, simple: 'Dos palabras pegadas con un apóstrofo, como se habla en la vida real.', example: 'I am → I’m, do not → don’t.' },
  { term: 'Afirmativa / negativa / pregunta', match: /afirmativ|negativ/i, simple: 'Afirmativa dice que algo pasa, negativa dice que no, y la pregunta lo pregunta.', example: 'I code. / I don’t code. / Do you code?' },
  { term: 'Tiempo verbal', match: /tiempos? verbal|los tiempos|cambio de tiempos|tense/i, simple: 'La forma del verbo que dice CUÁNDO pasa algo: antes, ahora o después.', example: 'worked (antes), work (ahora), will work (después).' },
  { term: 'Presente simple', match: /presente simple/i, simple: 'Para cosas que pasan siempre o son verdad en general (rutinas, hechos).', example: 'I work from home. She codes every day.' },
  { term: 'Presente continuo', match: /presente continuo|present continuous/i, simple: 'Para lo que está pasando justo ahora (o un plan ya fijado).', example: 'I’m deploying now.' },
  { term: 'Pasado simple', match: /pasado simple|past simple/i, simple: 'Para algo que empezó y terminó en el pasado, en un momento concreto.', example: 'I fixed it yesterday.' },
  { term: 'Pasado continuo', match: /pasado continuo|past continuous/i, simple: 'Para algo que estaba en marcha en el pasado cuando pasó otra cosa.', example: 'I was coding when the power went out.' },
  { term: 'Presente perfecto', match: /presente perfecto|present perfect/i, simple: 'Para cosas del pasado que todavía importan ahora, sin decir cuándo exactamente. Se forma con have/has + participio.', example: 'I’ve finished. Have you ever used Linux?' },
  { term: 'Pasado perfecto', match: /pasado perfecto|past perfect/i, simple: 'El “pasado del pasado”: algo que ya había pasado antes de otro momento pasado.', example: 'The server had crashed before we arrived.' },
  { term: 'Participio', match: /participi/i, simple: 'La forma del verbo que se usa con have y en la pasiva. Regulares terminan en -ed; los irregulares se aprenden.', example: 'worked, done, written, seen.' },
  { term: 'Gerundio (-ing)', match: /gerundio|-ing\b/i, simple: 'El verbo con -ing. Puede ser la acción “en marcha” o funcionar como un nombre.', example: 'I’m coding. / Coding is fun.' },
  { term: 'Verbo irregular', match: /irregular/i, simple: 'Verbo que no forma el pasado con -ed y hay que memorizarlo.', example: 'go → went → gone.' },
  { term: 'Modal', match: /modal/i, simple: 'Verbos especiales (can, must, should, might…) que dan un matiz: poder, deber, posibilidad. Siempre van seguidos del verbo base.', example: 'You should restart it.' },
  { term: 'Imperativo', match: /imperativ/i, simple: 'La forma de dar órdenes o instrucciones: el verbo solo, sin sujeto.', example: 'Click here. Don’t share your password.' },
  { term: 'Comparativo / superlativo', match: /comparativ|superlativ/i, simple: 'Comparativo compara dos cosas (más que); superlativo dice cuál es el número uno (el más).', example: 'faster than / the fastest.' },
  { term: 'Contable / incontable', match: /contabl|incontabl/i, simple: 'Contable se puede contar (one bug, two bugs). Incontable no lleva número ni plural (water, information).', example: 'many bugs / much information.' },
  { term: 'Voz pasiva', match: /pasiv/i, simple: 'Cuando lo importante es lo que le pasa a algo, no quién lo hizo. Se forma con be + participio.', example: 'The data is encrypted. (No importa quién lo encripta.)' },
  { term: 'Condicional', match: /condicional|conditional/i, simple: 'Frases con “if” (si): una condición y su resultado.', example: 'If it rains, I stay home.' },
  { term: 'Estilo indirecto', match: /estilo indirecto|reported speech/i, simple: 'Contar lo que otra persona dijo, sin comillas. El verbo suele “retroceder” un paso al pasado.', example: '“I’m tired.” → She said she was tired.' },
  { term: 'Oración de relativo', match: /relativo|relative/i, simple: 'Un trozo de frase que da más información de algo, empezando por who, which, that o where.', example: 'The engineer who fixed it is Ana.' },
  { term: 'Phrasal verb', match: /phrasal/i, simple: 'Verbo + una palabrita (up, out, off…) que juntos cambian el significado.', example: 'set up = configurar, figure out = descubrir.' },
  { term: 'Causativa', match: /causativ/i, simple: 'Cuando haces que OTRA persona haga algo por ti.', example: 'I had my laptop repaired. (Lo reparó otro.)' },
  { term: 'Conector', match: /conector/i, simple: 'Palabras que unen ideas: además, pero, aunque, por eso.', example: 'however, although, so, because.' },
  { term: 'Colocación', match: /colocaci|collocation/i, simple: 'Palabras que “van juntas” por costumbre. Suenan natural así y raro de otra forma.', example: 'make a decision (no “do a decision”).' },
  { term: 'Registro', match: /registro/i, simple: 'Qué tan formal o informal hablas, según con quién y dónde.', example: 'Hey, got a sec? (informal) / Could I have a moment? (formal).' },
  { term: 'Hedging (suavizar)', match: /hedging|atenuador|matizar/i, simple: 'Suavizar lo que dices para no sonar tajante o arrogante.', example: 'It seems that… / I’d argue that… / It might be…' },
  { term: 'Inversión', match: /inversi|inversion/i, simple: 'Cambiar el orden normal (poner el auxiliar antes del sujeto) para dar énfasis. Suena formal.', example: 'Never have I seen this. (= I have never seen this.)' },
  { term: 'Oración hendida (cleft)', match: /hendid|cleft/i, simple: 'Partir la frase en dos para resaltar una parte, como “Lo que necesito es…”.', example: 'What we need is more tests. It was Ana who fixed it.' },
  { term: 'Participle clause', match: /participle clause/i, simple: 'Una frase “recortada” que empieza con -ing o con participio, para decir lo mismo con menos palabras.', example: 'Having finished the tests, we deployed.' },
  { term: 'Subjuntivo', match: /subjuntiv/i, simple: 'En inglés casi no existe; queda en frases formales de obligación usando el verbo base.', example: 'It is essential that he be on time.' },
  { term: 'Nominalización', match: /nominaliz/i, simple: 'Convertir un verbo en nombre para sonar más académico.', example: 'We analysed it → The analysis of…' },
  { term: 'Modismo', match: /modismo|idiom/i, simple: 'Frase hecha cuyo significado no sale de las palabras sueltas.', example: 'a piece of cake = muy fácil.' },
  { term: 'Connotación', match: /connotaci/i, simple: 'El “sabor” positivo o negativo de una palabra, además de su significado.', example: 'slim (positivo) vs. skinny (más negativo).' },
  { term: 'Elipsis', match: /elipsis/i, simple: 'Quitar palabras que se entienden por el contexto.', example: '(Do you) Want a coffee? — Sure (I do).' },
  { term: 'Fronting', match: /fronting/i, simple: 'Poner al principio algo que normalmente va al final, para dar énfasis o estilo.', example: 'This bug I will never forget.' },
  { term: 'Understatement / litotes', match: /understatement|litotes/i, simple: 'Decir menos de lo que es, a menudo con ironía. Muy británico.', example: '“Not bad” = muy bueno. “A bit of a problem” = un desastre.' },
  { term: 'Verbos de reporte', match: /verbos de reporte|reporting verb/i, simple: 'Verbos para contar lo que alguien dijo con un matiz: afirmó, admitió, negó.', example: 'She claimed…, He admitted…, They denied…' },
  { term: 'Marcador temporal', match: /marcador/i, simple: 'Palabras que dicen cuándo pasa algo y te ayudan a elegir el tiempo verbal.', example: 'yesterday → pasado; already → presente perfecto.' },
];

/** The grammar words mentioned in these texts, in list order. */
export function grammarWordsIn(texts: string[]): GrammarWord[] {
  const all = texts.join('\n');
  return GRAMMAR_WORDS.filter((w) => w.match.test(all));
}
