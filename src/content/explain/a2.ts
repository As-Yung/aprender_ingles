import type { Explainer } from '../types';
import { ex } from './helpers';

/** A2 · “Explained simply”: each topic's grammar in plain Spanish, step by step. */
const a2: Record<string, Explainer> = {
  'bridge-to-a2': ex(
    'Esta lección es un puente: repasas lo más importante de A1 y das tu primer paso al pasado con solo dos cosas nuevas: was / were y los verbos en -ed.',
    'En español el pasado tiene muchas formas (fui, estuve, era…). En inglés empiezas con algo muy simple: “was / were” es el pasado de “to be” y casi todos los verbos normales solo añaden -ed.',
    ['El lunes, cuando te preguntan “How was your weekend?”.', 'Para decir dónde estabas o cómo estabas ayer.', 'Para contar cosas sencillas que hiciste: worked, played, watched.'],
    [
      ['Repaso A1: to be en presente.', 'I’m tired.', 'Estoy cansado.'],
      ['Pásalo al pasado: am → was.', 'I was tired yesterday.', 'Ayer estaba cansado.'],
      ['Añade un verbo con -ed.', 'I was tired yesterday, so I relaxed at home.', 'Ayer estaba cansado, así que descansé en casa.'],
    ],
    [
      ['How was your weekend? — It was great!', '¿Qué tal tu fin de semana? — ¡Estuvo genial!', 'weekend = it → was.'],
      ['We were at the beach.', 'Estuvimos en la playa.', 'we → were.'],
      ['She watched a movie.', 'Ella vio una película.', 'watch + -ed = watched (igual para todos).'],
    ],
    [
      ['I were at home.', 'I was at home.', 'I → was.'],
      ['She watchs a movie yesterday.', 'She watched a movie yesterday.', 'Yesterday → pasado con -ed.'],
      ['How is your weekend? (el lunes)', 'How was your weekend?', 'El fin de semana ya pasó.'],
    ],
    'Truco: am / is → was · are → were. Y para la acción: verbo + -ed.',
  ),
  'past-simple': ex(
    'El pasado simple cuenta cosas que empezaron y terminaron antes: ayer, la semana pasada, en 2020.',
    'Es el “trabajé / fui / comí” del español. La buena noticia: es igual para todas las personas (I worked, she worked). La mala: algunos verbos son irregulares y hay que aprenderlos.',
    ['Contar tu fin de semana o tus vacaciones.', 'Explicar qué pasó en un incidente.', 'Con palabras como yesterday, last week, ago, in 2020.'],
    [
      ['Verbo normal + -ed.', 'I worked.', 'Trabajé.'],
      ['Añade cuándo.', 'I worked yesterday.', 'Trabajé ayer.'],
      ['Verbos irregulares cambian entero: go → went.', 'I went to the office yesterday.', 'Fui a la oficina ayer.'],
      ['Para negar: didn’t + verbo limpio.', 'I didn’t go to the office yesterday.', 'Ayer no fui a la oficina.'],
    ],
    [
      ['We watched a movie last night.', 'Vimos una película anoche.', 'watch es regular → watched.'],
      ['Did you see the email?', '¿Viste el correo?', 'Pregunta: Did + persona + verbo limpio (see, no saw).'],
      ['It was cold and we were tired.', 'Hacía frío y estábamos cansados.', '“to be” en pasado: was (I/he/she/it) y were (you/we/they).'],
    ],
    [
      ['I goed to the beach.', 'I went to the beach.', 'go es irregular: went.'],
      ['Did you went?', 'Did you go?', 'Con did, el verbo vuelve a su forma limpia.'],
      ['I didn’t saw it.', 'I didn’t see it.', 'El pasado ya lo marca didn’t.'],
    ],
    'Truco: el pasado se marca UNA sola vez. O lo lleva el verbo (went) o lo lleva did / didn’t, nunca los dos.',
  ),

  'food-shopping': ex(
    'Hay cosas que se pueden contar (una manzana, dos manzanas) y cosas que no (agua, arroz, dinero). Según el tipo, usas palabras distintas para hablar de cantidad.',
    'En español decimos “mucha agua” y “muchas manzanas”. En inglés cambia la palabra: much water, many apples. Y algunas palabras que en español se cuentan, en inglés no: information, advice, news.',
    ['Hacer la compra o pedir en un restaurante.', 'Preguntar precios: How much is it?', 'Decir si hay o no hay algo: some / any.'],
    [
      ['¿Se puede contar? Pon número y plural.', 'two apples', 'dos manzanas'],
      ['¿No se puede contar? Sin número ni plural.', 'some water', 'algo de agua'],
      ['Pregunta la cantidad: many para lo que se cuenta, much para lo que no.', 'How many apples and how much water do we need?', '¿Cuántas manzanas y cuánta agua necesitamos?'],
    ],
    [
      ['Can I have some coffee?', '¿Me das un poco de café?', 'some en ofrecimientos y pedidos.'],
      ['We don’t have any milk.', 'No tenemos leche.', 'any en frases negativas.'],
      ['There’s a lot of traffic.', 'Hay mucho tráfico.', 'a lot of sirve para los dos tipos.'],
    ],
    [
      ['How many money?', 'How much money?', 'El dinero no se cuenta en inglés (los billetes sí).'],
      ['two breads', 'two loaves of bread', 'Para contar algo incontable usa un “envase”: a loaf, a bottle, a cup.'],
      ['an information', 'some information', 'information no tiene plural ni va con a/an.'],
    ],
    'Truco: si puedes poner un número delante, es contable → many. Si no, es incontable → much.',
  ),

  'compare-gadgets': ex(
    'Para comparar dos cosas dices “más … que”, y para decir cuál es la número uno, “el más …”.',
    'En español siempre usamos “más”. En inglés depende del tamaño de la palabra: palabras cortas añaden -er (faster), palabras largas usan more (more expensive).',
    ['Elegir entre dos portátiles o dos planes de nube.', 'Decir cuál es el mejor o el peor.', 'Decir que dos cosas son iguales: as fast as.'],
    [
      ['Palabra corta + -er + than.', 'faster than', 'más rápido que'],
      ['Palabra larga: more + palabra + than.', 'more expensive than', 'más caro que'],
      ['El número uno: the + -est / the most.', 'The Pro is faster and more expensive than the Air. It’s the fastest laptop here.', 'El Pro es más rápido y más caro que el Air. Es el portátil más rápido de aquí.'],
    ],
    [
      ['This phone is cheaper than that one.', 'Este móvil es más barato que ese.', 'cheap es corta → cheaper.'],
      ['It’s the most powerful server we have.', 'Es el servidor más potente que tenemos.', 'powerful es larga → the most.'],
      ['The new Wi-Fi is better.', 'El nuevo wifi es mejor.', 'good es irregular: good → better → the best.'],
    ],
    [
      ['more faster', 'faster', 'Si ya tiene -er, no le pongas more.'],
      ['bigger that', 'bigger than', 'Para comparar se usa than.'],
      ['the more good', 'the best', 'good → better → the best.'],
    ],
    'Truco: ¿1 sílaba? -er / -est. ¿3 o más sílabas? more / the most.',
  ),

  'plans-going-to': ex(
    '“Going to” sirve para hablar de lo que YA decidiste hacer. Y si ya tienes hora y lugar, puedes usar el presente continuo: “I’m meeting Ana at six”.',
    'Es exactamente como el “voy a + verbo” del español: “Voy a aprender Rust” = “I’m going to learn Rust”. Fácil de recordar.',
    ['Planes del fin de semana o del próximo sprint.', 'Predicciones cuando ves pruebas: “It’s going to crash”.', 'Citas ya organizadas: “I’m meeting the client on Monday”.'],
    [
      ['Persona + am / is / are.', 'I’m', 'Yo estoy / voy'],
      ['Añade going to.', 'I’m going to', 'Voy a'],
      ['Añade el verbo limpio y cuándo.', 'I’m going to learn Rust this year.', 'Voy a aprender Rust este año.'],
    ],
    [
      ['Are you going to join the call?', '¿Vas a unirte a la llamada?', 'Pregunta: are va delante.'],
      ['Look at the CPU! It’s going to crash.', '¡Mira la CPU! Se va a caer.', 'Predicción porque VES una señal.'],
      ['I’m meeting Ana at six.', 'He quedado con Ana a las seis.', 'Cita con hora → presente continuo.'],
    ],
    [
      ['I going to rest.', 'I’m going to rest.', 'No olvides am / is / are.'],
      ['She is going to visits her mom.', 'She is going to visit her mom.', 'Después de going to, verbo limpio.'],
      ['I’m going learn.', 'I’m going to learn.', 'No te comas el “to” (al hablar suena “gonna”).'],
    ],
    'Truco: “going to” = “voy a”. Si en español dirías “voy a…”, en inglés casi siempre es going to.',
  ),

  'health-advice': ex(
    '“Should” sirve para dar consejos: “deberías”. Y para decir lo que te duele usas “have”: “I have a headache”.',
    'should = “deberías / debería”. Como can, nunca cambia y va con el verbo limpio. Ojo: en inglés los síntomas se “tienen” con artículo: “I have A cold”.',
    ['Avisar a tu equipo de que estás enfermo.', 'Dar o pedir consejos de salud.', 'Recomendar hábitos sanos frente al ordenador.'],
    [
      ['Di qué te pasa con have + a + síntoma.', 'I have a headache.', 'Me duele la cabeza.'],
      ['Da un consejo: should + verbo.', 'You should rest.', 'Deberías descansar.'],
      ['Lo que no conviene: shouldn’t.', 'You have a headache. You should rest and you shouldn’t look at screens.', 'Te duele la cabeza. Deberías descansar y no deberías mirar pantallas.'],
    ],
    [
      ['What should I do?', '¿Qué debería hacer?', 'Pedir consejo.'],
      ['I’m not feeling well. I’m taking a sick day.', 'No me encuentro bien. Me tomo el día por enfermedad.', 'Frase típica para avisar al equipo.'],
      ['You should take a break every hour.', 'Deberías descansar cada hora.', 'Consejo amable.'],
    ],
    [
      ['You should to rest.', 'You should rest.', 'Después de should no va “to”.'],
      ['I have headache.', 'I have a headache.', 'Los síntomas llevan a / an.'],
      ['He shoulds go home.', 'He should go home.', 'should nunca lleva -s.'],
    ],
    'Truco: should es un consejo suave; must es una orden. Para amigos y compañeros, usa should.',
  ),

  'directions-city': ex(
    'Para dar indicaciones usas el verbo solo, como una instrucción: “Turn left”. Para pedirlas: “How do I get to…?”.',
    'Es como el “gira a la izquierda” del español: directo y sin persona. Y para medios de transporte se dice “by”: by bus, by train… pero “a pie” es on foot.',
    ['Preguntar cómo llegar a la oficina o a una conferencia.', 'Explicar a alguien cómo llegar.', 'Hablar del transporte.'],
    [
      ['Pide ayuda con educación.', 'Excuse me, how do I get to the station?', 'Perdone, ¿cómo llego a la estación?'],
      ['Responde con verbos directos.', 'Go straight on.', 'Sigue recto.'],
      ['Encadena pasos con “and” o “then”.', 'Go straight on, then turn left. It’s on the corner.', 'Sigue recto y luego gira a la izquierda. Está en la esquina.'],
    ],
    [
      ['Take the second right.', 'Toma la segunda a la derecha.', 'Instrucción directa.'],
      ['Where is the nearest bus stop?', '¿Dónde está la parada de autobús más cercana?', 'Pregunta con Where.'],
      ['I go to work by train.', 'Voy al trabajo en tren.', 'Transporte con by.'],
    ],
    [
      ['You turn left.', 'Turn left.', 'La indicación empieza con el verbo.'],
      ['by foot', 'on foot', '“A pie” es on foot.'],
      ['How I get to the office?', 'How do I get to the office?', 'La pregunta necesita “do”.'],
    ],
    'Truco: en las indicaciones, el verbo va primero, como en una receta: Go, Turn, Take, Cross.',
  ),

  'what-went-wrong': ex(
    'Para contar un fallo técnico usas el pasado simple, ordenando la historia con first, then, after that y finally.',
    'Es como contar en español “primero se cayó el servidor, luego lo reiniciamos”. Los verbos técnicos casi todos son regulares (crashed, restarted, fixed). Los irregulares útiles: broke, found, sent, went.',
    ['Explicar un incidente al jefe o al equipo.', 'Escribir un resumen de lo que pasó.', 'Preguntar “What happened?” y responder.'],
    [
      ['Qué pasó.', 'The server crashed.', 'El servidor se cayó.'],
      ['Qué hiciste.', 'The server crashed, so I restarted it.', 'El servidor se cayó, así que lo reinicié.'],
      ['Cómo acabó, con conectores.', 'First the server crashed. Then I restarted it. Finally it worked.', 'Primero se cayó el servidor. Luego lo reinicié. Al final funcionó.'],
    ],
    [
      ['What happened?', '¿Qué pasó?', 'La pregunta clásica tras un fallo.'],
      ['We didn’t lose any data.', 'No perdimos datos.', 'Negativo: didn’t + verbo limpio.'],
      ['I found the bug in the config file.', 'Encontré el bug en el archivo de configuración.', 'find → found (irregular).'],
    ],
    [
      ['It didn’t worked.', 'It didn’t work.', 'Después de didn’t, verbo limpio.'],
      ['I finded the bug.', 'I found the bug.', 'find es irregular: found.'],
      ['The server crash yesterday.', 'The server crashed yesterday.', 'Pasado → -ed.'],
    ],
    'Fórmula del incidente: What happened → What I did → How it ended.',
  ),

  'phishing-story': ex(
    'Para contar una historia con “escena de fondo” usas dos pasados: el pasado continuo (lo que estaba pasando) y el pasado simple (lo que pasó de repente).',
    'Igual que en español: “Estaba leyendo mis correos cuando llegó un mensaje raro”. “Estaba leyendo” = was reading; “llegó” = arrived.',
    ['Contar cómo casi caes en un correo falso.', 'Describir qué estabas haciendo cuando pasó algo.', 'Avisar a IT de lo que ocurrió.'],
    [
      ['El fondo: was / were + verbo-ing.', 'I was reading my email', 'Estaba leyendo mi correo'],
      ['La interrupción: when + pasado simple.', 'I was reading my email when a strange message arrived.', 'Estaba leyendo mi correo cuando llegó un mensaje raro.'],
      ['Qué hiciste después.', 'I didn’t click the link. I reported it to IT.', 'No hice clic en el enlace. Lo reporté a IT.'],
    ],
    [
      ['We were working when the alarm started.', 'Estábamos trabajando cuando empezó la alarma.', 'we → were + -ing.'],
      ['The sender was fake.', 'El remitente era falso.', 'Descripción con was.'],
      ['What were you doing when it happened?', '¿Qué estabas haciendo cuando pasó?', 'Pregunta típica de una historia.'],
    ],
    [
      ['I was read the email.', 'I was reading the email.', 'Con was / were, el verbo lleva -ing.'],
      ['They was working.', 'They were working.', 'they → were.'],
      ['I was checking my email when a message was arriving.', 'I was checking my email when a message arrived.', 'La acción corta que interrumpe va en pasado simple.'],
    ],
    'Truco: la acción LARGA (de fondo) va con -ing; la CORTA (la que interrumpe) va en pasado simple.',
  ),

  'weekly-data-report': ex(
    'Para comentar números de la semana pasada juntas el pasado simple (went up, went down) con comparaciones (higher than, more than).',
    'En español diríamos “las ventas subieron un 10 % y fueron más altas que la semana anterior”. En inglés: “Sales went up by 10% and were higher than last week”.',
    ['Comentar un informe o un panel.', 'Decir qué subió y qué bajó.', 'Comparar con la semana o el mes anterior.'],
    [
      ['Qué cambió: went up / went down.', 'Sales went up.', 'Las ventas subieron.'],
      ['Cuánto: by + porcentaje.', 'Sales went up by 10%.', 'Las ventas subieron un 10 %.'],
      ['Compara: higher / lower than.', 'Sales went up by 10%. They were higher than last week.', 'Las ventas subieron un 10 %. Fueron más altas que la semana pasada.'],
    ],
    [
      ['Errors went down from 200 to 120.', 'Los errores bajaron de 200 a 120.', 'from … to … para los números.'],
      ['The average was lower than in May.', 'La media fue más baja que en mayo.', 'low → lower than.'],
      ['We had fewer users on Sunday.', 'Tuvimos menos usuarios el domingo.', 'fewer para cosas que se cuentan.'],
    ],
    [
      ['Sales goed up.', 'Sales went up.', 'go → went.'],
      ['up in 10%', 'up by 10%', 'El porcentaje del cambio va con by.'],
      ['more high than', 'higher than', 'high es corta → higher.'],
    ],
    'Truco: went up ⬆️ / went down ⬇️ + by % + than last week. Con esto comentas casi cualquier gráfico.',
  ),
};

export default a2;
