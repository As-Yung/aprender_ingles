import type { Explainer } from '../types';
import { ex } from './helpers';

/** A1 · “Explained simply”: each topic's grammar in plain Spanish, step by step. */
const a1: Record<string, Explainer> = {
  'greetings-to-be': ex(
    '“To be” es UN solo verbo que en español son dos: ser y estar. Sirve para decir quién eres, de dónde eres, tu edad y cómo estás.',
    'En español dices “soy ingeniero” y “estoy cansado” con verbos distintos. En inglés las dos son “I am”: “I am an engineer”, “I am tired”. Menos cosas que aprender.',
    ['Para presentarte: tu nombre, de dónde eres y a qué te dedicas.', 'Para decir cómo te sientes (cansado, feliz, ocupado).', 'Para decir tu edad (¡en inglés la edad se “es”, no se “tiene”!).'],
    [
      ['Empieza por la persona (I, you, she…).', 'I', 'Yo'],
      ['Añade la forma de “to be” que le toca: I → am.', 'I am', 'Yo soy / estoy'],
      ['Añade lo que eres o cómo estás.', 'I am Carlos.', 'Soy Carlos.'],
      ['Al hablar, pega las dos palabras: I am → I’m.', 'I’m Carlos and I’m from Colombia.', 'Soy Carlos y soy de Colombia.'],
    ],
    [
      ['She’s a developer.', 'Ella es desarrolladora.', 'she → is. “She’s” es la forma corta de “she is”.'],
      ['Are you busy?', '¿Estás ocupado?', 'Para preguntar, solo das la vuelta: you are → are you?'],
      ['I’m 25 years old.', 'Tengo 25 años.', 'La edad va con “to be”, no con “have”.'],
    ],
    [
      ['I have 25 years.', 'I’m 25.', 'En inglés la edad se “es”: I am 25.'],
      ['She are my boss.', 'She’s my boss.', 'Con he / she / it siempre va “is”.'],
      ['Yes, I’m.', 'Yes, I am.', 'Al final de una respuesta corta no se usa la forma corta.'],
    ],
    'Truco: I → am · he / she / it → is · todos los demás (you, we, they) → are.',
  ),

  'daily-routine': ex(
    'El presente simple sirve para contar lo que haces normalmente: tus costumbres, tu rutina, cosas que siempre son verdad.',
    'Es como el presente en español (“trabajo”, “como”), pero con una regla extra: con he / she / it el verbo lleva una “s” al final. “I work” pero “she works”.',
    ['Rutinas: a qué hora te levantas, cuándo empiezas a trabajar.', 'Con qué frecuencia haces algo (siempre, a veces, nunca).', 'Hechos que no cambian: “Water boils at 100 °C”.'],
    [
      ['Persona + verbo tal cual.', 'I work.', 'Trabajo.'],
      ['Si es he / she / it, añade -s.', 'She works.', 'Ella trabaja.'],
      ['Añade cuándo o cuánto: always, usually, never… va ANTES del verbo.', 'She usually works from home.', 'Ella normalmente trabaja desde casa.'],
      ['Para negar, mete don’t / doesn’t y el verbo vuelve a quedar limpio (sin -s).', 'She doesn’t work on Sundays.', 'Ella no trabaja los domingos.'],
    ],
    [
      ['I get up at seven.', 'Me levanto a las siete.', 'Rutina → presente simple.'],
      ['He watches videos every night.', 'Él ve vídeos todas las noches.', 'watch termina en -ch, por eso se añade -es: watches.'],
      ['Do you drink coffee?', '¿Tomas café?', 'Para preguntar pones “Do” delante (o “Does” con he/she/it).'],
    ],
    [
      ['She work in IT.', 'She works in IT.', 'Con she, el verbo lleva -s.'],
      ['He doesn’t works.', 'He doesn’t work.', 'La -s ya la lleva “doesn’t”; el verbo queda limpio.'],
      ['I never am late.', 'I’m never late.', 'Con “to be”, la palabra de frecuencia va DESPUÉS.'],
    ],
    'Truco: “la -s es de él y de ella” (he, she, it). Si ya hay does o doesn’t, la -s se la quedan ellos.',
  ),

  'numbers-time': ex(
    'Para decir CUÁNDO pasa algo en inglés usas tres palabritas: at para la hora exacta, on para el día y in para periodos más largos.',
    'En español todo es “a / el / en” (“a las 9”, “el lunes”, “en julio”). En inglés piensa en tamaños: at es un punto pequeño, on es un día, in es un trozo grande de tiempo.',
    ['Quedar en una reunión: “at 10”.', 'Decir qué día es una entrega: “on Friday”.', 'Hablar de meses, años y partes del día: “in May”, “in the morning”.'],
    [
      ['La hora exacta va con at.', 'at 9 o’clock', 'a las 9'],
      ['El día o la fecha van con on.', 'on Monday at 9', 'el lunes a las 9'],
      ['Mes, año o parte del día van con in.', 'The demo is on Monday at 9 in the morning.', 'La demo es el lunes a las 9 de la mañana.'],
    ],
    [
      ['It’s half past two.', 'Son las dos y media.', '“half past” = y media (2:30).'],
      ['The release is on May 3rd.', 'El lanzamiento es el 3 de mayo.', 'Fecha concreta → on. Se dice “third”.'],
      ['I start work in the morning.', 'Empiezo a trabajar por la mañana.', 'Parte del día → in. (Excepción: at night).'],
    ],
    [
      ['in Monday', 'on Monday', 'Los días siempre con on.'],
      ['at July', 'in July', 'Los meses siempre con in.'],
      ['monday', 'Monday', 'Días y meses van siempre con mayúscula.'],
    ],
    'Truco de la pirámide: IN (lo grande: años, meses) → ON (días) → AT (el punto exacto: la hora).',
  ),

  'family-people': ex(
    'Aquí aprendes a decir lo que tienes (have / has), de quién es algo (my, your, his…) y a describir a la gente.',
    '“Ana’s brother” es “el hermano de Ana”: en inglés el dueño va primero y se le pega ’s. Y los adjetivos van antes de la cosa: “a tall man” (un hombre alto).',
    ['Hablar de tu familia o de tus compañeros.', 'Decir de quién es algo: “It’s Ana’s laptop”.', 'Describir cómo es alguien por fuera y por dentro.'],
    [
      ['Persona + have (o has con he/she/it).', 'She has a brother.', 'Ella tiene un hermano.'],
      ['Di de quién es con un posesivo.', 'Her brother is tall.', 'Su hermano es alto.'],
      ['Para decir “de alguien”, pega ’s al nombre del dueño.', 'Her brother is Ana’s boss.', 'Su hermano es el jefe de Ana.'],
    ],
    [
      ['I have two sisters.', 'Tengo dos hermanas.', 'I → have.'],
      ['My dad’s car is red.', 'El coche de mi padre es rojo.', 'El dueño (my dad) va primero + ’s.'],
      ['What’s he like? — He’s funny.', '¿Cómo es? — Es gracioso.', '“What’s he like?” pregunta por su forma de ser.'],
    ],
    [
      ['She have a cat.', 'She has a cat.', 'Con he / she / it se dice has.'],
      ['the brother of Ana', 'Ana’s brother', 'Con personas suena mucho más natural ’s.'],
      ['a man tall', 'a tall man', 'El adjetivo va ANTES del nombre.'],
    ],
    'Truco: his = de él, her = de ella. No depende de la cosa (como en español “su”), sino de QUIÉN es el dueño.',
  ),

  'home-office-there-is': ex(
    '“There is / there are” es el “hay” del español. Sirve para decir qué cosas hay en un lugar.',
    'En español “hay” vale para uno o para muchos. En inglés cambia: “there is” para UNA cosa y “there are” para VARIAS.',
    ['Describir tu casa, tu escritorio o la oficina.', 'Decir qué falta: “There isn’t any coffee”.', 'Preguntar si hay algo: “Is there a printer?”.'],
    [
      ['Una cosa → There is (al hablar: There’s).', 'There’s a printer.', 'Hay una impresora.'],
      ['Varias cosas → There are.', 'There are two monitors.', 'Hay dos monitores.'],
      ['Añade dónde están.', 'There are two monitors on my desk.', 'Hay dos monitores en mi escritorio.'],
    ],
    [
      ['Is there a meeting room?', '¿Hay una sala de reuniones?', 'Para preguntar das la vuelta: there is → is there.'],
      ['There aren’t any chairs.', 'No hay sillas.', 'En negativo y preguntas se usa any.'],
      ['The router is behind the TV.', 'El router está detrás de la tele.', 'Para decir DÓNDE está algo concreto usas “is”, no “there is”.'],
    ],
    [
      ['There is two cables.', 'There are two cables.', 'Dos cosas → are.'],
      ['Have a printer in the office.', 'There’s a printer in the office.', '“Hay” nunca se traduce con have.'],
      ['There are some chairs?', 'Are there any chairs?', 'En preguntas: are there + any.'],
    ],
    'Truco: cuenta las cosas. ¿Una? is. ¿Más de una? are.',
  ),

  'abilities-can': ex(
    '“Can” dice lo que sabes o puedes hacer, y también sirve para pedir cosas con educación.',
    'Es como “poder” o “saber” en español, pero mucho más fácil: nunca cambia. I can, she can, they can… siempre igual, y detrás va el verbo limpio.',
    ['Decir qué sabes hacer: “I can code in Python”.', 'Pedir permiso: “Can I use your charger?”.', 'Pedir un favor: “Can you help me?”.'],
    [
      ['Persona + can.', 'I can', 'Yo puedo / sé'],
      ['Añade el verbo tal cual, sin “to”.', 'I can speak English.', 'Sé hablar inglés.'],
      ['Para negar: can’t.', 'I can speak English, but I can’t speak French.', 'Sé hablar inglés, pero no francés.'],
    ],
    [
      ['She can drive.', 'Ella sabe conducir.', 'can no lleva -s, ni siquiera con she.'],
      ['Can you help me?', '¿Me puedes ayudar?', 'Pregunta: can va primero.'],
      ['Can I sit here?', '¿Me puedo sentar aquí?', 'Pedir permiso de forma educada.'],
    ],
    [
      ['I can to code.', 'I can code.', 'Después de can nunca va “to”.'],
      ['She cans swim.', 'She can swim.', 'can nunca cambia.'],
      ['Do you can help me?', 'Can you help me?', 'can no necesita “do” para preguntar.'],
    ],
    'Truco: can es “perezoso”: nunca cambia, no quiere “to” y no necesita “do”.',
  ),

  'tech-team-intro': ex(
    'Para presentarte en un equipo técnico juntas dos cosas que ya conoces: “to be” (quién eres) y el presente simple (qué haces cada día).',
    'Igual que en español: “Soy ingeniera” (to be) y “trabajo con sensores” (presente simple). Solo recuerda: delante de la profesión va “a / an”.',
    ['Tu primer día en un equipo nuevo.', 'Contar en qué trabajas: “I work with sensors”.', 'Preguntar a otros qué hacen.'],
    [
      ['Quién eres: I’m a + profesión.', 'I’m a systems engineer.', 'Soy ingeniero de sistemas.'],
      ['Qué haces: I work with / on + tecnología.', 'I work with sensors.', 'Trabajo con sensores.'],
      ['Júntalo y sé casual.', 'Hi! I’m Ana. I’m a systems engineer and I work with sensors.', '¡Hola! Soy Ana. Soy ingeniera de sistemas y trabajo con sensores.'],
    ],
    [
      ['What do you do?', '¿A qué te dedicas?', 'Pregunta típica por tu trabajo.'],
      ['I’m a developer. I write code for the app.', 'Soy desarrollador. Escribo el código de la app.', 'to be + presente simple, las dos cosas.'],
      ['What are you working on?', '¿En qué estás trabajando?', 'Se pregunta por el proyecto de ahora.'],
    ],
    [
      ['I’m engineer.', 'I’m an engineer.', 'Delante de una profesión va a / an.'],
      ['I am work with data.', 'I work with data.', 'No mezcles am con otro verbo.'],
      ['She work in the cloud team.', 'She works in the cloud team.', 'Con she, el verbo lleva -s.'],
    ],
    'Fórmula de presentación: Hi! I’m ___. I’m a ___ and I work with ___.',
  ),

  'safe-online-ai': ex(
    'Para dar consejos rápidos (“usa…”, “no compartas…”) usas el verbo solo, sin persona. Y con can / can’t dices qué puede hacer una IA y qué no.',
    'En español dices “Usa una contraseña larga”. En inglés es igual de directo: “Use a long password”. Para prohibir, pon “Don’t” delante: “Don’t share it”.',
    ['Dar consejos de seguridad.', 'Escribir instrucciones cortas.', 'Explicar qué sabe hacer una herramienta de IA.'],
    [
      ['Consejo: empieza directamente con el verbo.', 'Use a long password.', 'Usa una contraseña larga.'],
      ['Prohibición: Don’t + verbo.', 'Don’t share it.', 'No la compartas.'],
      ['Capacidad: can / can’t + verbo.', 'AI can write code, but it can’t feel emotions.', 'La IA puede escribir código, pero no puede sentir emociones.'],
    ],
    [
      ['Lock your screen.', 'Bloquea tu pantalla.', 'Consejo directo, sin “you”.'],
      ['Don’t click that link.', 'No hagas clic en ese enlace.', 'Don’t + verbo para avisar.'],
      ['Can AI help me? — Yes, it can.', '¿La IA me puede ayudar? — Sí.', 'Respuesta corta: Yes, it can / No, it can’t.'],
    ],
    [
      ['No share your password.', 'Don’t share your password.', 'Para prohibir se usa Don’t, no “No”.'],
      ['You use a strong password.', 'Use a strong password.', 'El consejo empieza directamente con el verbo.'],
      ['AI can thinks.', 'AI can think.', 'Después de can, el verbo va limpio.'],
    ],
    'Truco: consejo = verbo primero. Prohibición = Don’t primero.',
  ),

  'server-room': ex(
    'Describes un lugar técnico con “there is / there are” (hay), números y palabras de lugar (in, on, next to…).',
    'Es el mismo “hay” del español, pero cambia según cuántas cosas haya: “there is” para una, “there are” para varias. Para preguntar cuántas: “How many… are there?”.',
    ['Describir una sala de servidores o un laboratorio.', 'Leer un panel con números.', 'Decir dónde está cada equipo.'],
    [
      ['Una cosa → There is.', 'There is a rack.', 'Hay un rack.'],
      ['Varias → There are + número.', 'There are twenty servers.', 'Hay veinte servidores.'],
      ['Añade dónde.', 'There are twenty servers next to the door.', 'Hay veinte servidores al lado de la puerta.'],
    ],
    [
      ['How many servers are there?', '¿Cuántos servidores hay?', 'How many + plural + are there?'],
      ['There’s a cable on the floor.', 'Hay un cable en el suelo.', 'There’s = there is.'],
      ['The fan is behind the rack.', 'El ventilador está detrás del rack.', 'Para decir dónde está algo concreto usas “is”.'],
    ],
    [
      ['There is three fans.', 'There are three fans.', 'Varias cosas → are.'],
      ['How many servers there are?', 'How many servers are there?', 'En la pregunta, “are” va antes de “there”.'],
      ['It has two racks in the room.', 'There are two racks in the room.', '“Hay” se dice there is / there are.'],
    ],
    'Truco: “How many…?” siempre pide plural: How many servers ARE there?',
  ),
};

export default a1;
