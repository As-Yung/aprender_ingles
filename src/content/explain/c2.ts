import type { Explainer } from '../types';
import { ex } from './helpers';

/** C2 · “Explained simply”: each topic's grammar in plain Spanish, step by step. */
const c2: Record<string, Explainer> = {
  'bridge-to-c2': ex(
    'Esta lección es un puente: repasas C1 y das el primer paso a C2, que consiste en entender modismos y decir la misma idea en tres tonos (chat, reunión e informe) sin esfuerzo.',
    'Como en español: “volvemos a la casilla de salida” (charla), “tendremos que empezar de nuevo” (reunión), “se abandonó el enfoque inicial” (informe). En C2 eliges el tono sin pensarlo.',
    ['Reuniones con nativos que usan modismos.', 'Adaptar un mensaje a cada lector.', 'Entender humor, series y podcasts.'],
    [
      ['Chat, con modismo.', 'We’re back to square one.', 'Volvemos a empezar.'],
      ['Reunión, neutro.', 'I’m afraid we need to start again.', 'Me temo que tenemos que empezar de nuevo.'],
      ['Informe, formal.', 'The initial approach has been abandoned.', 'Se ha abandonado el enfoque inicial.'],
    ],
    [
      ['Let’s call it a day.', 'Dejémoslo por hoy.', 'Modismo para terminar la jornada.'],
      ['It’s a long shot, but it might work.', 'Es poco probable, pero podría funcionar.', 'a long shot = poco probable.'],
      ['Someone must have changed the schema.', 'Alguien debe de haber cambiado el esquema.', 'Repaso de deducción en pasado (C1).'],
    ],
    [
      ['Let’s call the day.', 'Let’s call it a day.', 'Los modismos no se cambian.'],
      ['Back to square one (en un informe).', 'The initial approach was abandoned.', 'Modismos para hablar, no para informes.'],
      ['We need to do a decision.', 'We need to make a decision.', 'Repaso de colocaciones: make a decision.'],
    ],
    'Truco: antes de escribir, pregúntate “¿quién lo va a leer?”. Chat, reunión o informe: tres tonos, una idea.',
  ),
  'idioms-nuance': ex(
    'Un modismo es una frase hecha cuyo significado no sale de sus palabras. Y la connotación es el “sabor” (positivo, neutro o negativo) que tiene una palabra.',
    'En español “estar en las nubes” no habla de nubes. En inglés pasa lo mismo: “a piece of cake” no es un pastel, es “pan comido”. Y como “delgado / flaco / esquelético”, en inglés slim, thin y skinny no suenan igual.',
    ['Conversaciones informales y reuniones.', 'Entender series, podcasts y a compañeros nativos.', 'Elegir la palabra con el tono justo.'],
    [
      ['Aprende el modismo entero.', 'a piece of cake', 'pan comido'],
      ['Úsalo en una frase real.', 'The migration was a piece of cake.', 'La migración fue pan comido.'],
      ['Cuida el tono de las palabras.', 'The migration was a piece of cake, and the new design is slim and elegant.', 'La migración fue pan comido, y el nuevo diseño es esbelto y elegante.'],
    ],
    [
      ['Let’s call it a day.', 'Dejémoslo por hoy.', 'Para cerrar la jornada.'],
      ['We’re back to square one.', 'Volvemos a empezar de cero.', 'Algo falló y hay que empezar otra vez.'],
      ['He’s thrifty, not stingy.', 'Es ahorrador, no tacaño.', 'Misma idea, connotación distinta.'],
    ],
    [
      ['It was a cake piece.', 'It was a piece of cake.', 'Los modismos no se cambian.'],
      ['Usar modismos en un paper académico.', 'Usar el término técnico en un paper.', 'Muchos modismos son informales.'],
      ['She’s skinny and beautiful.', 'She’s slim and beautiful.', 'skinny puede sonar negativo; slim es halago.'],
    ],
    'Truco: guarda cada modismo con una situación tuya. Sin contexto se olvidan; con contexto se quedan.',
  ),

  'academic-register': ex(
    'El inglés académico suena “impersonal” y preciso: convierte verbos en nombres (nominalización), evita el “yo” y usa verbos formales en vez de phrasal verbs.',
    'Pasa lo mismo en español al escribir una tesis: no dices “yo creo que lo analizamos”, sino “el análisis sugiere que…”. En inglés: “The analysis suggests that…” o “It can be argued that…”.',
    ['Tesis, papers y artículos.', 'Informes técnicos formales.', 'Resúmenes (abstracts).'],
    [
      ['Frase hablada.', 'We found out that people work better at home.', 'Descubrimos que la gente trabaja mejor en casa.'],
      ['Cambia el phrasal verb por un verbo formal.', 'It was ascertained that employees perform better remotely.', 'Se constató que los empleados rinden mejor en remoto.'],
      ['Usa nominalización e impersonalidad.', 'The analysis indicates an improvement in remote performance.', 'El análisis indica una mejora del rendimiento en remoto.'],
    ],
    [
      ['It can be argued that remote work increases output.', 'Se puede argumentar que el teletrabajo aumenta la productividad.', 'Opinión sin “I think”.'],
      ['Such measures may reduce costs.', 'Tales medidas pueden reducir costes.', 'such measures retoma lo anterior (cohesión).'],
      ['The collection of data raises concerns.', 'La recogida de datos genera preocupación.', 'collect → the collection of (nominalización).'],
    ],
    [
      ['I think that it’s good.', 'It can be argued that it is beneficial.', 'Sin “I think” ni contracciones.'],
      ['We looked into the problem.', 'We investigated the problem.', 'Verbo formal en vez de phrasal verb.'],
      ['Isn’t that amazing?', 'This finding is noteworthy.', 'Sin preguntas retóricas ni emociones.'],
    ],
    'Truco: verbo → nombre (analyse → analysis), “I think” → “It can be argued”, phrasal verb → verbo latino.',
  ),

  'irony-understatement': ex(
    'Los nativos (sobre todo británicos) a menudo dicen MENOS de lo que piensan, o lo contrario con ironía. “Not ideal” puede significar “un desastre”.',
    'En español también hay ironía (“¡qué bien, otra reunión!”), pero en inglés el “understatement” es constante. Si tomas las palabras al pie de la letra, puedes malinterpretar a tu equipo.',
    ['Entender a compañeros británicos y estadounidenses.', 'Reuniones después de un fallo.', 'Humor en el trabajo.'],
    [
      ['Lo que pasó: un desastre total.', 'The launch failed completely.', 'El lanzamiento fracasó por completo.'],
      ['Understatement: decir mucho menos.', 'The launch was a bit of a setback.', 'El lanzamiento fue un pequeño contratiempo.'],
      ['Ironía: decir lo contrario.', 'Well, that went well.', 'Bueno, eso salió “de maravilla”.'],
    ],
    [
      ['Not bad at all!', '¡Nada mal! (= muy bien)', 'Litotes: negar lo contrario.'],
      ['That’s not the best idea.', 'No es la mejor idea. (= es pésima)', 'Forma educada de decir que es mala.'],
      ['Oh great, another meeting.', 'Ay, genial, otra reunión.', 'Sarcasmo: el tono contradice las palabras.'],
    ],
    [
      ['Tomar “not ideal” como algo pequeño.', 'Entender “not ideal” como un problema serio.', 'Lee el contexto, no solo las palabras.'],
      ['Responder “Thanks!” a “Well, that went well”.', 'Responder con humor o empatía: “Could’ve been worse!”', 'Detecta la ironía por el contexto.'],
      ['Usar sarcasmo por escrito con desconocidos.', 'Ser directo y amable por escrito.', 'Sin el tono de voz, el sarcasmo se malinterpreta.'],
    ],
    'Truco: si algo suena demasiado suave para la situación (“a slight issue” tras una caída), probablemente es understatement.',
  ),

  'tech-ethics': ex(
    'En registro muy formal aparecen dos cosas raras: el subjuntivo (verbo base tras “es esencial que…”) y la inversión condicional (Were it not for…, Should you…, Had we known…).',
    'En español usamos el subjuntivo todo el tiempo (“es esencial que sea”). En inglés casi ha desaparecido, pero queda en textos formales: “It is essential that it BE…” (no “is”). La inversión es como un “if” elegante.',
    ['Comités de ética, políticas y artículos de opinión.', 'Documentos legales o de normas.', 'Debates formales sobre privacidad y sesgo.'],
    [
      ['Expresión de necesidad + that + sujeto.', 'It is vital that every user', 'Es vital que todo usuario'],
      ['+ verbo base (subjuntivo).', 'It is vital that every user be informed.', 'Es vital que todo usuario sea informado.'],
      ['Condición formal con inversión.', 'Were it not for regulation, users would not be informed.', 'De no ser por la regulación, los usuarios no serían informados.'],
    ],
    [
      ['We recommend that the model be audited.', 'Recomendamos que se audite el modelo.', 'recommend that + verbo base.'],
      ['Should you need help, contact the board.', 'Si necesita ayuda, contacte con el comité.', 'Should you = If you (formal).'],
      ['Had we known, we would have acted.', 'De haberlo sabido, habríamos actuado.', 'Had we known = If we had known.'],
    ],
    [
      ['It is essential that he is on time.', 'It is essential that he be on time.', 'Formal: verbo base (be), sin -s.'],
      ['If were it not for…', 'Were it not for…', 'La inversión sustituye al if.'],
      ['She insists that he comes.', 'She insists that he come.', 'insist that + verbo base.'],
    ],
    'Truco: tras recommend / insist / essential that → verbo LIMPIO (be, come, sign), aunque sea he o she.',
  ),

  storytelling: ex(
    'Para contar una anécdota que enganche combinas tiempos pasados (cada uno tiene su función), cambias el orden para dar drama (fronting) y usas verbos vívidos.',
    'Como cuando cuentas algo en español: “Llevábamos horas depurando cuando, de repente, se cayó todo”. En inglés: “We had been debugging for hours when, suddenly, down went the servers”.',
    ['Contar “war stories” en una conferencia o un bar.', 'Presentaciones con historias.', 'Escritura creativa.'],
    [
      ['El escenario: pasado continuo o past perfect continuous.', 'We had been debugging for hours', 'Llevábamos horas depurando'],
      ['La acción: pasado simple.', 'We had been debugging for hours when the lights went out.', 'Llevábamos horas depurando cuando se fue la luz.'],
      ['Drama: fronting y verbo vívido.', 'We had been debugging for hours when the lights went out. Down went the servers, and everyone froze.', 'Llevábamos horas depurando cuando se fue la luz. Se cayeron los servidores y todos se quedaron helados.'],
    ],
    [
      ['So I’m sitting there, and my phone buzzes.', 'Entonces estoy ahí sentado y me vibra el móvil.', 'Presente narrativo: hace la historia más viva.'],
      ['She rushed into the room.', 'Entró corriendo a la sala.', 'rushed es más vivo que “went”.'],
      ['Never had I seen such a mess.', 'Jamás había visto semejante caos.', 'Inversión para dramatismo.'],
    ],
    [
      ['We were debugging for hours when…', 'We had been debugging for hours when…', 'Algo que LLEVABA tiempo → had been + -ing.'],
      ['Down the servers went.', 'Down went the servers.', 'En el fronting con “down”, el verbo va antes del sujeto.'],
      ['He said quietly.', 'He whispered.', 'Un verbo vívido vale más que verbo + adverbio.'],
    ],
    'Receta: escenario (had been …ing) → el golpe (pasado simple) → drama (Down went…) → final.',
  ),

  'media-spin': ex(
    'Los verbos que usas para contar lo que alguien dijo muestran tu actitud: claim (afirma, sin pruebas), admit (reconoce), deny (niega). Y la pasiva impersonal (is said to…) permite contar rumores sin decir quién.',
    'En español también: no es lo mismo “dijo” que “alegó” o “admitió”. Y en noticias: “Se cree que los datos fueron robados en mayo” = “The data is believed to have been stolen in May”.',
    ['Leer noticias tecnológicas con ojo crítico.', 'Resumir lo que dijo cada fuente.', 'Detectar eufemismos en comunicados.'],
    [
      ['Verbo neutro.', 'The company said the data was safe.', 'La empresa dijo que los datos estaban a salvo.'],
      ['Verbo con matiz.', 'The company claimed the data was safe.', 'La empresa afirmó (sin pruebas) que los datos estaban a salvo.'],
      ['Pasiva impersonal.', 'The data is believed to have been stolen in May.', 'Se cree que los datos fueron robados en mayo.'],
    ],
    [
      ['The CEO is said to be furious.', 'Se dice que el CEO está furioso.', 'is said to + verbo.'],
      ['She conceded that the launch was rushed.', 'Reconoció que el lanzamiento fue precipitado.', 'concede = admitir a regañadientes.'],
      ['According to two sources, layoffs are coming.', 'Según dos fuentes, vienen despidos.', 'Atribuye siempre la fuente.'],
    ],
    [
      ['It is said the CEO to be furious.', 'The CEO is said to be furious.', 'Persona + is said to…'],
      ['The data is believed to be stolen in May.', 'The data is believed to have been stolen in May.', 'Pasado → to have + participio.'],
      ['“Rightsizing” = reorganización.', '“Rightsizing” = despidos.', 'Detecta el eufemismo corporativo.'],
    ],
    'Truco: pregúntate siempre “¿quién lo dice y con qué verbo?”. claim ≠ prove.',
  ),

  'engineering-slang': ex(
    'Los equipos técnicos nativos hablan con phrasal verbs (spin up, roll back) y modismos (low-hanging fruit, rabbit hole). Entenderlos es clave para seguir una reunión real.',
    'Como la jerga de tu equipo en español (“tirar el server”, “subir a prod”). En inglés: “spin up a server”, “roll out to prod”, “go down a rabbit hole” (perderse en algo).',
    ['Reuniones y chats de equipo.', 'Retrospectivas.', 'Entender a compañeros nativos.'],
    [
      ['Phrasal verb técnico.', 'Let’s spin up a new server.', 'Levantemos un servidor nuevo.'],
      ['Modismo de prioridad.', 'That’s low-hanging fruit.', 'Eso es fácil y rápido de lograr.'],
      ['Júntalo en una frase real.', 'Let’s grab the low-hanging fruit first and roll it out on Friday.', 'Hagamos primero lo fácil y despleguémoslo el viernes.'],
    ],
    [
      ['I went down a rabbit hole with that bug.', 'Me perdí horas con ese bug.', 'rabbit hole = tema que te absorbe.'],
      ['It works on my machine.', 'En mi máquina funciona.', 'Frase irónica clásica.'],
      ['Let’s not boil the ocean.', 'No intentemos abarcarlo todo.', 'boil the ocean = un objetivo demasiado grande.'],
    ],
    [
      ['Usar “pwned” en un informe al cliente.', 'Usar “compromised” en el informe.', 'La jerga es para chats, no documentos.'],
      ['Roll back the new feature to everyone.', 'Roll out the new feature to everyone.', 'roll out = desplegar; roll back = revertir.'],
      ['It’s a low fruit.', 'It’s low-hanging fruit.', 'Los modismos van completos.'],
    ],
    'Truco: divide en tres cajas: acciones (spin up, roll out), prioridades (low-hanging fruit) y problemas (rabbit hole, band-aid fix).',
  ),

  'security-mindset': ex(
    'Los equipos de ciberseguridad hablan con metáforas (the weakest link, defense in depth) y jerga (zero-day, pivot). Además hay que saber qué es de chat y qué es de informe.',
    'Como en español decimos “el eslabón más débil” o “las llaves del reino”. En inglés esas metáforas son vocabulario diario de seguridad.',
    ['Modelado de amenazas.', 'Reuniones de red team / blue team.', 'Escribir informes sin jerga informal.'],
    [
      ['Metáfora básica.', 'People are the weakest link.', 'Las personas son el eslabón más débil.'],
      ['Jerga técnica.', 'The attacker used a zero-day to pivot.', 'El atacante usó un zero-day para moverse a otros sistemas.'],
      ['Combina con la solución.', 'People are the weakest link, so we need defense in depth.', 'Las personas son el eslabón más débil, así que necesitamos defensa en profundidad.'],
    ],
    [
      ['That account has the keys to the kingdom.', 'Esa cuenta tiene las llaves del reino.', 'Acceso total.'],
      ['Let’s reduce the attack surface.', 'Reduzcamos la superficie de ataque.', 'Menos puntos de entrada.'],
      ['Security through obscurity? Good luck with that.', '¿Seguridad por oscuridad? Suerte con eso.', 'Ironía típica del sector.'],
    ],
    [
      ['We got pwned. (en un informe)', 'The system was compromised.', 'pwned solo en chat informal.'],
      ['The weak link', 'The weakest link', 'La metáfora usa el superlativo.'],
      ['Defense in deep', 'Defense in depth', 'Expresión fija.'],
    ],
    'Truco: metáfora + jerga en la reunión; términos neutrales (compromised, unauthorized access) en el informe.',
  ),

  'data-skepticism': ex(
    'Para cuestionar un análisis con elegancia, los nativos usan modismos (cherry-pick, take with a grain of salt) en vez de decir “eso está mal”.',
    'En español diríamos “eso hay que cogerlo con pinzas” o “están escogiendo solo los datos que les convienen”. En inglés: “I’d take that with a grain of salt” / “They’re cherry-picking”.',
    ['Reuniones donde se presentan datos.', 'Revisar conclusiones exageradas.', 'Dar estimaciones aproximadas.'],
    [
      ['Duda educada.', 'I’d take that with a grain of salt.', 'Yo lo cogería con pinzas.'],
      ['Explica por qué.', 'The sample is tiny, so it’s a bit of a stretch.', 'La muestra es diminuta, así que es exagerado.'],
      ['Propón algo más prudente.', 'It’s directionally right, but let’s get a bigger sample.', 'Apunta en la dirección correcta, pero consigamos una muestra mayor.'],
    ],
    [
      ['They cherry-picked the best weeks.', 'Escogieron solo las mejores semanas.', 'cherry-pick = elegir lo que conviene.'],
      ['Here’s a back-of-the-envelope estimate.', 'Aquí va una estimación rápida.', 'Cálculo aproximado.'],
      ['Garbage in, garbage out.', 'Si entra basura, sale basura.', 'Datos malos = resultados malos.'],
    ],
    [
      ['Your analysis is wrong.', 'I’m not sure the data supports that.', 'Duda con educación.'],
      ['Usar “ballpark” en un paper.', 'Usar “approximate estimate” en un paper.', 'Los modismos son para reuniones.'],
      ['Take it with a salt grain.', 'Take it with a grain of salt.', 'Expresión fija.'],
    ],
    'Truco: duda + motivo + propuesta. “I’d take that with a grain of salt, because… Could we…?”',
  ),
};

export default c2;
