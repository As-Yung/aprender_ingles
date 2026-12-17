import type { Explainer } from '../types';
import { ex } from './helpers';

/** C1 · “Explained simply”: each topic's grammar in plain Spanish, step by step. */
const c1: Record<string, Explainer> = {
  'bridge-to-c1': ex(
    'Esta lección es un puente: repasas B2 y descubres lo que de verdad cambia en C1, que no es más gramática, sino decir lo mismo con más tacto (suavizar) y en el tono adecuado (formal o informal).',
    'En español también cambias de tono: a un amigo le dices “se rompió, lo miro”, y a un cliente “estamos investigando la incidencia”. En inglés: “It broke, I’ll look into it” vs. “We are investigating the issue”.',
    ['Escribir a clientes o directivos.', 'Dar tu opinión sin sonar tajante.', 'Pasar de un chat a un correo formal.'],
    [
      ['Frase directa (B2).', 'The cache is the problem.', 'La caché es el problema.'],
      ['Suavízala.', 'It seems that the cache is the problem.', 'Parece que la caché es el problema.'],
      ['Hazla formal y propón algo.', 'It seems that the cache is the problem. I’d suggest investigating it further.', 'Parece que la caché es el problema. Sugeriría investigarlo más a fondo.'],
    ],
    [
      ['We are aware of an issue.', 'Somos conscientes de un problema.', 'Forma formal de decir “algo se rompió”.'],
      ['We apologize for the inconvenience.', 'Pedimos disculpas por las molestias.', 'Disculpa formal.'],
      ['It might be worth checking the logs.', 'Podría valer la pena revisar los logs.', 'Sugerencia suave.'],
    ],
    [
      ['It might be worth to check.', 'It might be worth checking.', 'worth + -ing.'],
      ['We apologize of the delay.', 'We apologize for the delay.', 'apologize FOR.'],
      ['Everyone knows it’s the cache.', 'It seems likely that it’s the cache.', 'Evita absolutos.'],
    ],
    'Truco: chat → phrasal verbs y frases cortas. Correo formal → verbos formales (investigate, postpone) y frases suavizadas.',
  ),
  'debating-hedging': ex(
    '“Hedging” es suavizar lo que dices para no sonar tajante: en vez de “esto es así”, dices “parece que esto es así”. En inglés profesional es casi obligatorio.',
    'En español a veces está bien ser directo. En inglés, sobre todo en debates y trabajo, sonar demasiado seguro parece arrogante. Por eso se usan “It seems that…”, “arguably” o “tend to”.',
    ['Debates y reuniones con opiniones distintas.', 'Ensayos y correos formales.', 'Cuando no tienes el 100 % de los datos.'],
    [
      ['Frase tajante.', 'Remote work is better.', 'El teletrabajo es mejor.'],
      ['Suavízala.', 'Remote work tends to be better for focus.', 'El teletrabajo suele ser mejor para concentrarse.'],
      ['Concede y contrasta.', 'Admittedly, it can feel lonely. That said, remote work tends to be better for focus.', 'Es cierto que puede sentirse solitario. Dicho esto, el teletrabajo suele ser mejor para concentrarse.'],
    ],
    [
      ['It seems that the new process is slower.', 'Parece que el nuevo proceso es más lento.', 'It seems that = suaviza.'],
      ['This is arguably the best option.', 'Podría decirse que es la mejor opción.', 'arguably = se puede defender que.'],
      ['Not only is it cheaper, but it’s also faster.', 'No solo es más barato, sino también más rápido.', 'Refuerza un argumento.'],
    ],
    [
      ['Everyone knows this is wrong.', 'Many would argue this is problematic.', 'Evita absolutos (everyone, always) al debatir.'],
      ['Nevertheless it is good.', 'Nevertheless, it is good.', 'Los conectores al inicio llevan coma.'],
      ['I think that maybe perhaps it could be…', 'It could be…', 'Un solo suavizador basta; varios suena inseguro.'],
    ],
    'Truco: cambia “is” por “tends to be”, “seems to be” o “is arguably”. Suena mucho más profesional.',
  ),

  'inversion-emphasis': ex(
    'Para dar ÉNFASIS en inglés formal puedes cambiar el orden de la frase (inversión) o partirla en dos para destacar una parte (oración hendida).',
    'En español decimos “Nunca he visto algo así” sin cambiar nada. En inglés, si empiezas con “Never”, tienes que poner el auxiliar antes del sujeto, como en una pregunta: “Never HAVE I seen…”. Las hendidas son como “Lo que necesito es…” o “Fue Sara quien…”.',
    ['Discursos y presentaciones.', 'Escritura formal.', 'Destacar quién hizo algo o qué es lo importante.'],
    [
      ['Frase normal.', 'I have never seen this bug.', 'Nunca he visto este bug.'],
      ['Pon “Never” al principio y da la vuelta como en pregunta.', 'Never have I seen this bug.', 'Jamás había visto este bug.'],
      ['O destaca con una hendida.', 'What surprised me was this bug.', 'Lo que me sorprendió fue este bug.'],
    ],
    [
      ['It was Sara who solved it.', 'Fue Sara quien lo resolvió.', 'It was … who… destaca a la persona.'],
      ['Not only did she fix it, but she also documented it.', 'No solo lo arregló, sino que además lo documentó.', 'Not only + did + sujeto.'],
      ['I DO understand your point.', 'Sí que entiendo tu punto.', 'do / did para insistir.'],
    ],
    [
      ['Never I have seen this.', 'Never have I seen this.', 'Tras Never, primero el auxiliar.'],
      ['Not only she fixed it…', 'Not only did she fix it…', 'Hace falta did y el verbo limpio.'],
      ['What I need it is a break.', 'What I need is a break.', 'No repitas con “it”.'],
    ],
    'Truco: palabra negativa al inicio (Never, Rarely, Not only) = la frase se ordena como una pregunta.',
  ),

  'past-deduction': ex(
    'Para razonar sobre lo que PROBABLEMENTE pasó usas un modal + have + participio. Según el modal, estás más o menos seguro.',
    'En español: “debe de haberse quedado sin memoria” (casi seguro), “no puede haber sido la red” (imposible), “puede que haya caducado la caché” (posible). En inglés: must have / can’t have / might have.',
    ['Analizar la causa de un incidente.', 'Razonar en voz alta en un debugging.', 'Decir lo que debería haber pasado y no pasó (should have).'],
    [
      ['Casi seguro: must have + participio.', 'It must have run out of memory.', 'Debe de haberse quedado sin memoria.'],
      ['Imposible: can’t have + participio.', 'It can’t have been the network.', 'No puede haber sido la red.'],
      ['Posible: might have + participio.', 'It can’t have been the network. The cache might have expired.', 'No pudo ser la red. Puede que la caché haya caducado.'],
    ],
    [
      ['Someone must have changed the config.', 'Alguien debe de haber cambiado la config.', 'Estás casi seguro.'],
      ['The backup should have finished by now.', 'El backup ya debería haber terminado.', 'should have = lo esperado no pasó.'],
      ['It must have been retrying all night.', 'Debe de haber estado reintentando toda la noche.', 'Forma continua: must have been + -ing.'],
    ],
    [
      ['It must has crashed.', 'It must have crashed.', 'Después de un modal, siempre have.'],
      ['It mustn’t have been the DNS.', 'It can’t have been the DNS.', 'Para “imposible” en pasado se usa can’t have.'],
      ['It might have crash.', 'It might have crashed.', 'have + participio.'],
    ],
    'Termómetro de seguridad: must have (95 %) → might / could have (50 %) → can’t have (0 %).',
  ),

  collocations: ex(
    'Las colocaciones son palabras que van juntas por costumbre. No hay una regla lógica: “make a decision” suena natural y “do a decision” suena raro.',
    'En español decimos “tomar una decisión”, pero en inglés es “make a decision”. Traducir palabra por palabra es lo que hace que un inglés suene “casi bien”. La solución: aprende los bloques completos.',
    ['Escribir correos y documentos que suenen nativos.', 'Presentaciones y reuniones.', 'Subir de un B2 “correcto” a un C1 natural.'],
    [
      ['make = crear o producir algo.', 'make a decision', 'tomar una decisión'],
      ['do = realizar una tarea.', 'do research', 'investigar'],
      ['take = asumir.', 'We need to do more research before we make a decision and take the risk.', 'Hay que investigar más antes de tomar la decisión y asumir el riesgo.'],
    ],
    [
      ['There’s strong evidence that it works.', 'Hay pruebas sólidas de que funciona.', 'strong evidence (no “big evidence”).'],
      ['It’s highly unlikely.', 'Es muy poco probable.', 'highly + unlikely.'],
      ['Kubernetes has a steep learning curve.', 'Kubernetes tiene una curva de aprendizaje empinada.', 'steep learning curve = cuesta aprenderlo.'],
    ],
    [
      ['do a mistake', 'make a mistake', 'Los errores se “make”.'],
      ['make research', 'do research', 'La investigación se “do”.'],
      ['very unlikely → strongly unlikely', 'highly unlikely', 'unlikely va con highly.'],
    ],
    'Truco: cuando aprendas una palabra nueva, aprende también con qué verbo y con qué adjetivo va.',
  ),

  'leading-people': ex(
    'Las “participle clauses” son frases recortadas que empiezan con -ing, con having + participio o con un participio. Sirven para decir lo mismo con menos palabras.',
    'En español también recortamos: “Al ver la alerta, avisó al equipo” o “Revisados los datos, decidimos…”. En inglés: “Seeing the alert, she paged the team” / “Having reviewed the data, we decided…”.',
    ['Correos profesionales concisos.', 'Dar feedback como líder.', 'Escribir informes y resúmenes.'],
    [
      ['Dos frases.', 'We reviewed the data. Then we decided to change the plan.', 'Revisamos los datos. Luego decidimos cambiar el plan.'],
      ['Recorta la primera con Having + participio.', 'Having reviewed the data, we decided to change the plan.', 'Tras revisar los datos, decidimos cambiar el plan.'],
      ['Con -ing si pasa a la vez.', 'Seeing the alert, she paged the team.', 'Al ver la alerta, avisó al equipo.'],
    ],
    [
      ['Built in 2019, the system is now hard to maintain.', 'Construido en 2019, el sistema hoy es difícil de mantener.', 'Participio pasivo = “que fue construido”.'],
      ['Given the deadline, we should cut scope.', 'Dado el plazo, deberíamos recortar alcance.', 'Given = teniendo en cuenta.'],
      ['When you missed the deadline, the client was affected.', 'Cuando no cumpliste el plazo, el cliente se vio afectado.', 'Feedback útil: hecho concreto + impacto.'],
    ],
    [
      ['Walking to the office, the rain started.', 'Walking to the office, I got caught in the rain.', 'El sujeto de las dos partes debe ser el mismo (yo caminaba, no la lluvia).'],
      ['Having review the code…', 'Having reviewed the code…', 'having + participio.'],
      ['You are always late.', 'You were late to three stand-ups this week.', 'En feedback, sé concreto: hechos, no etiquetas.'],
    ],
    'Truco: antes de recortar, comprueba que quien hace la acción en las dos partes es la MISMA persona.',
  ),

  'persuasive-presentations': ex(
    'Una buena presentación en inglés tiene “señales” que guían al público (signposting) y recursos para que recuerden el mensaje: grupos de tres, preguntas retóricas y frases de énfasis.',
    'En español también decimos “primero…, pasemos a…, para resumir…”. En inglés se usa aún más y de forma muy marcada: Let me start by… / Moving on to… / To sum up…',
    ['Presentar a directivos.', 'Charlas en congresos.', 'Convencer a tu equipo de una idea.'],
    [
      ['Abre y anuncia la estructura.', 'Let me start by explaining the problem.', 'Empiezo explicando el problema.'],
      ['Usa un grupo de tres.', 'Edge computing is faster, cheaper and safer.', 'El edge computing es más rápido, más barato y más seguro.'],
      ['Cierra con una petición concreta.', 'To sum up, it’s faster, cheaper and safer. I’m asking you to approve the pilot.', 'En resumen, es más rápido, barato y seguro. Os pido que aprobéis el piloto.'],
    ],
    [
      ['So what does this mean for us?', '¿Y qué significa esto para nosotros?', 'Pregunta retórica: engancha al público.'],
      ['What we need is a smaller pilot.', 'Lo que necesitamos es un piloto más pequeño.', 'Énfasis con What…'],
      ['Moving on to costs…', 'Pasando a los costes…', 'Señal de cambio de tema.'],
    ],
    [
      ['Now I will speak about costs.', 'Moving on to costs…', 'Suena más natural y fluido.'],
      ['In resume, …', 'To sum up, …', '“resume” es currículum, no resumen.'],
      ['Any questions? Thank you. (sin petición)', 'I’m asking you to approve the pilot. Any questions?', 'Termina con una llamada a la acción.'],
    ],
    'Estructura: Let me start by… → First… Moving on to… → To sum up… → I’m asking you to…',
  ),

  'design-review': ex(
    'En una revisión de diseño hay que proponer y discrepar SIN imponer. Se usan frases que suavizan (I’d suggest…, I see your point, but…) y vocabulario de compromisos (trade-off).',
    'En español podrías decir “no, eso está mal”. En inglés de trabajo eso suena muy duro. Se dice “I see your point, but I’m not sure that holds if traffic doubles”.',
    ['Revisiones de arquitectura.', 'Elegir tecnología en equipo.', 'Cerrar una discusión con una decisión.'],
    [
      ['Propón sin imponer.', 'I’d suggest using Kafka.', 'Yo sugeriría usar Kafka.'],
      ['Explica el compromiso.', 'The trade-off is more complexity.', 'El precio a pagar es más complejidad.'],
      ['Cierra la decisión.', 'Let’s go with RabbitMQ for now and revisit it later.', 'Vamos con RabbitMQ por ahora y lo revisamos más adelante.'],
    ],
    [
      ['It might be worth testing both.', 'Podría valer la pena probar los dos.', 'It might be worth + -ing = propuesta suave.'],
      ['I see your point, but I’m not sure that holds at scale.', 'Entiendo tu punto, pero no sé si se sostiene a gran escala.', 'Discrepar con tacto.'],
      ['Just to make sure we’re on the same page…', 'Solo para asegurarnos de que estamos de acuerdo…', 'Comprobar que todos entienden lo mismo.'],
    ],
    [
      ['You are wrong.', 'I see it a bit differently.', 'Discrepa sin atacar a la persona.'],
      ['I suggest to use Kafka.', 'I’d suggest using Kafka.', 'suggest + -ing (o suggest that we use).'],
      ['It depends of the load.', 'It depends on the load.', 'depend ON.'],
    ],
    'Truco: “I see your point, but…” + dato concreto. Reconoce primero, discrepa después.',
  ),

  'responsible-ai': ex(
    'Para debatir riesgos de IA necesitas graduar cuánta seguridad tienes (might, could, is bound to) y reconocer lo bueno antes de criticar (while, even so).',
    'Como en español: “Puede que alucine en casos raros; es casi seguro que falle con datos extraños. Aun así, los beneficios compensan”. En inglés: might / is bound to / even so.',
    ['Decidir si lanzar una función de IA.', 'Hablar de sesgos, privacidad y errores.', 'Argumentar con matices.'],
    [
      ['Riesgo posible.', 'It might hallucinate.', 'Puede que alucine.'],
      ['Riesgo casi seguro.', 'It’s bound to fail on rare inputs.', 'Es casi seguro que falle con entradas raras.'],
      ['Concede y contrapesa.', 'While the model is accurate overall, it’s bound to fail on rare inputs. Even so, the benefits outweigh the risks.', 'Aunque el modelo es preciso en general, seguro que falla con entradas raras. Aun así, los beneficios superan los riesgos.'],
    ],
    [
      ['It could leak personal data.', 'Podría filtrar datos personales.', 'could = posibilidad.'],
      ['We should keep a human in the loop.', 'Deberíamos mantener a una persona en el proceso.', 'Propuesta de control.'],
      ['The benefits arguably outweigh the risks.', 'Se puede defender que los beneficios superan los riesgos.', 'arguably suaviza.'],
    ],
    [
      ['It is bound fail.', 'It is bound to fail.', 'bound to + verbo.'],
      ['While it is accurate, but it fails.', 'While it is accurate, it fails on…', 'while ya marca el contraste: sin but.'],
      ['Even so the benefits…', 'Even so, the benefits…', 'Coma tras Even so.'],
    ],
    'Escala: might / could (puede) → is likely to (probable) → is bound to (casi seguro).',
  ),

  'outage-postmortem': ex(
    'En un postmortem quieres dar énfasis a lo importante (con inversión y oraciones hendidas) y hablar del proceso, no culpar a personas (lenguaje “blameless”).',
    'En español diríamos “No solo falló la base de datos, sino que tampoco saltó el failover” y “lo que causó la caída fue…”. En inglés: Not only did… / What caused the outage was…',
    ['Presentar una caída de producción.', 'Escribir el informe de causa raíz.', 'Proponer acciones sin señalar a nadie.'],
    [
      ['Lo que pasó, con énfasis.', 'Not only did the database fail, but the failover didn’t trigger either.', 'No solo falló la base de datos, sino que tampoco saltó el failover.'],
      ['La causa, destacada.', 'What caused the outage was a config change.', 'Lo que causó la caída fue un cambio de configuración.'],
      ['Sin culpas: habla del proceso.', 'The process allowed an untested change to reach production.', 'El proceso permitió que un cambio sin probar llegara a producción.'],
    ],
    [
      ['It was the config change that triggered it.', 'Fue el cambio de configuración lo que lo desencadenó.', 'It was … that… destaca la causa.'],
      ['Impact, timeline, root cause, action items.', 'Impacto, cronología, causa raíz, acciones.', 'Estructura típica de un postmortem.'],
      ['Going forward, all changes will be reviewed.', 'De ahora en adelante, se revisarán todos los cambios.', 'Acción con pasiva, sin nombres.'],
    ],
    [
      ['John broke production.', 'A change reached production without review.', 'Blameless: el foco en el proceso.'],
      ['Not only the database failed…', 'Not only did the database fail…', 'Inversión: did + sujeto + verbo limpio.'],
      ['What caused it was because of the config.', 'What caused it was the config.', 'No repitas la causa con “because of”.'],
    ],
    'Truco: hechos con énfasis (Not only did… / What caused… was…) + procesos, no personas.',
  ),
};

export default c1;
