import type { Explainer } from '../types';
import { ex } from './helpers';

/** B1 · “Explained simply”: each topic's grammar in plain Spanish, step by step. */
const b1: Record<string, Explainer> = {
  'bridge-to-b1': ex(
    'Esta lección es un puente: repasas A2 (pasado simple, going to, comparativos) y conoces la gran novedad de B1, el presente perfecto, para decir lo que YA has hecho.',
    'Es el “he terminado / he enviado” del español. La diferencia: en inglés, si dices CUÁNDO (ayer, el lunes), tienes que volver al pasado simple. En español a veces decimos “lo he hecho esta mañana”; en inglés, “I did it this morning”.',
    ['Dar el estado de tus tareas: “I’ve finished it”.', 'Preguntar si algo está hecho: “Have you sent it?”.', 'Mezclar con planes: “I’m going to test it later”.'],
    [
      ['Repaso A2: pasado con cuándo.', 'I fixed the bug yesterday.', 'Arreglé el bug ayer.'],
      ['Sin decir cuándo: have + participio.', 'I’ve fixed the bug.', 'He arreglado el bug.'],
      ['Añade el plan con going to.', 'I’ve fixed the bug, and I’m going to test it after lunch.', 'He arreglado el bug y voy a probarlo después de comer.'],
    ],
    [
      ['Have you done the tests? — Not yet.', '¿Has hecho los tests? — Todavía no.', 'Pregunta con Have + participio.'],
      ['She’s sent the invoice.', 'Ella ha enviado la factura.', 'she’s = she has (aquí).'],
      ['The new server is faster than the old one.', 'El servidor nuevo es más rápido que el viejo.', 'Repaso de comparativos.'],
    ],
    [
      ['I have finished it yesterday.', 'I finished it yesterday.', 'Con yesterday → pasado simple.'],
      ['Have you did it?', 'Have you done it?', 'Con have va el participio (done).'],
      ['She have sent it.', 'She has sent it.', 'she → has.'],
    ],
    'Truco: ¿dices cuándo? Pasado simple. ¿Solo importa que está hecho? I’ve + participio.',
  ),
  'travel-future': ex(
    'En inglés hay varias formas de hablar del futuro y cada una tiene su “personalidad”: going to (plan ya decidido), will (decisión del momento o promesa) y el presente continuo (cita ya organizada).',
    'En español también lo hacemos sin pensar: “voy a viajar” (plan), “te ayudo, ya voy” (decisión rápida), “salgo mañana a las 6” (cita fija). En inglés: going to / will / I’m leaving.',
    ['Planes de viaje ya decididos → going to.', 'Ofrecer ayuda o decidir en el momento → will.', 'Billetes, reuniones con hora → presente continuo.'],
    [
      ['Plan que ya decidiste.', 'I’m going to visit Japan.', 'Voy a visitar Japón.'],
      ['Ya tienes billete y fecha: presente continuo.', 'I’m going to visit Japan. I’m flying on May 3rd.', 'Voy a visitar Japón. Vuelo el 3 de mayo.'],
      ['Algo que decides justo ahora: will (’ll).', 'The bags are heavy? I’ll help you.', '¿Las maletas pesan? Te ayudo.'],
    ],
    [
      ['I think it’ll rain tomorrow.', 'Creo que lloverá mañana.', 'Opinión sobre el futuro → will.'],
      ['Look at those clouds! It’s going to rain.', '¡Mira esas nubes! Va a llover.', 'Ves una prueba → going to.'],
      ['The flight leaves at 6.', 'El vuelo sale a las 6.', 'Horario oficial → presente simple.'],
    ],
    [
      ['I will to travel.', 'I will travel.', 'Después de will, verbo limpio sin “to”.'],
      ['The phone is ringing. I’m going to answer it!', 'The phone is ringing. I’ll answer it!', 'Decisión del momento → will.'],
      ['I meet Ana tomorrow at 5.', 'I’m meeting Ana tomorrow at 5.', 'Cita organizada → presente continuo.'],
    ],
    'Truco: ¿ya lo tenías pensado? going to. ¿Lo decides ahora mismo? will. ¿Está en la agenda? -ing.',
  ),

  'life-experiences': ex(
    'El presente perfecto (have + participio) habla de experiencias de tu vida SIN decir cuándo. El pasado simple se usa cuando SÍ dices cuándo.',
    'Se parece a “he estado en Londres” del español. La regla de oro: si aparece una fecha o un momento terminado (yesterday, in 2019), en inglés se pasa al pasado simple.',
    ['Preguntar si alguien ha hecho algo alguna vez: Have you ever…?', 'Hablar de lo que ya / todavía no has hecho.', 'Contar algo que acaba de pasar (just).'],
    [
      ['have / has + participio.', 'I have been to London.', 'He estado en Londres.'],
      ['En la vida real se contrae.', 'I’ve been to London twice.', 'He estado en Londres dos veces.'],
      ['Si das la fecha, cambia a pasado simple.', 'I’ve been to London twice. I went there in 2019.', 'He estado en Londres dos veces. Fui en 2019.'],
    ],
    [
      ['Have you ever used Linux?', '¿Has usado Linux alguna vez?', 'ever = alguna vez, en preguntas.'],
      ['I’ve already sent the report.', 'Ya he mandado el informe.', 'already = ya.'],
      ['She hasn’t finished yet.', 'Todavía no ha terminado.', 'yet al final, en negativas y preguntas.'],
    ],
    [
      ['I have seen her yesterday.', 'I saw her yesterday.', 'Con yesterday → pasado simple.'],
      ['Did you ever eat sushi?', 'Have you ever eaten sushi?', 'Experiencia sin fecha → presente perfecto.'],
      ['I have went there.', 'I have gone there.', 'Con have se usa el participio (gone), no el pasado (went).'],
    ],
    'Truco: ¿hay fecha o momento terminado? Pasado simple. ¿No importa cuándo? Presente perfecto.',
  ),

  'job-interview': ex(
    'Para decir cuánto tiempo LLEVAS haciendo algo se usa have been + -ing, con for (duración) o since (desde cuándo).',
    'En español decimos “llevo tres años trabajando con IoT” o “trabajo con IoT desde 2022”. En inglés las dos ideas son: I’ve been working with IoT for three years / since 2022. ¡Nunca “I work since”!',
    ['Entrevistas de trabajo: tu experiencia.', 'Responder “How long have you been…?”.', 'Hablar de proyectos que siguen en marcha.'],
    [
      ['have / has + been.', 'I’ve been', 'He estado / Llevo'],
      ['Añade el verbo en -ing.', 'I’ve been working with IoT', 'Llevo trabajando con IoT'],
      ['Añade for (cuánto) o since (desde cuándo).', 'I’ve been working with IoT for three years, since 2022.', 'Llevo tres años trabajando con IoT, desde 2022.'],
    ],
    [
      ['How long have you been learning English?', '¿Cuánto tiempo llevas aprendiendo inglés?', 'How long… = ¿cuánto tiempo llevas…?'],
      ['I’ve known her since college.', 'La conozco desde la universidad.', 'know no va en -ing: se queda en I’ve known.'],
      ['I’m good at debugging. For example, last month I…', 'Se me da bien depurar. Por ejemplo, el mes pasado…', 'Fortaleza + ejemplo concreto: suena muy profesional.'],
    ],
    [
      ['I work here since 2022.', 'I’ve been working here since 2022.', 'Algo que empezó y sigue → have been + -ing.'],
      ['for 2022', 'since 2022', 'Punto de inicio → since. Duración → for.'],
      ['I’ve been knowing him for years.', 'I’ve known him for years.', 'Verbos de estado (know, like) no van en -ing.'],
    ],
    'Truco: “llevo … -ando” = I’ve been … -ing. For = cuánto tiempo, since = desde cuándo.',
  ),

  'rules-obligation': ex(
    'Para hablar de normas: have to / must (es obligatorio), don’t have to (no hace falta) y mustn’t / can’t (está prohibido).',
    '¡Cuidado con la trampa! “Don’t have to” NO es “no debes”, es “no hace falta”. Lo prohibido es mustn’t. Esta confusión es de las más típicas en hispanohablantes.',
    ['Explicar las normas de seguridad.', 'Entender políticas de la empresa.', 'Decir qué es opcional y qué está prohibido.'],
    [
      ['Obligatorio por norma: have to.', 'We have to use 2FA.', 'Tenemos que usar 2FA.'],
      ['Opcional: don’t have to.', 'We have to use 2FA, but we don’t have to change the password every week.', 'Tenemos que usar 2FA, pero no hace falta cambiar la contraseña cada semana.'],
      ['Prohibido: mustn’t.', 'You mustn’t share your password.', 'No debes compartir tu contraseña (está prohibido).'],
    ],
    [
      ['Visitors must sign in.', 'Los visitantes deben registrarse.', 'must aparece mucho en carteles y documentos.'],
      ['You don’t have to come on Fridays.', 'No hace falta que vengas los viernes.', 'Es opcional, no prohibido.'],
      ['I had to restart the server.', 'Tuve que reiniciar el servidor.', 'El pasado de must / have to es had to.'],
    ],
    [
      ['You don’t have to share passwords. (queriendo decir prohibido)', 'You mustn’t share passwords.', 'Prohibido = mustn’t.'],
      ['I musted go.', 'I had to go.', 'must no tiene pasado: usa had to.'],
      ['She have to work.', 'She has to work.', 'Con she → has to.'],
    ],
    'Truco: mustn’t = 🚫 prohibido. don’t have to = 🤷 como quieras.',
  ),

  'reported-speech': ex(
    'El estilo indirecto es contar lo que otra persona dijo sin comillas. Normalmente el verbo da “un paso atrás” en el tiempo.',
    'En español también: “Estoy cansado” → “Dijo que estaba cansado”. En inglés igual: “I’m tired” → She said she was tired.',
    ['Resumir una llamada con un cliente.', 'Escribir actas de reunión.', 'Contar lo que te pidieron hacer.'],
    [
      ['Frase original.', '“The server is down.”', '“El servidor está caído.”'],
      ['Empieza con said (that).', 'He said that the server', 'Dijo que el servidor'],
      ['El verbo da un paso atrás: is → was.', 'He said that the server was down.', 'Dijo que el servidor estaba caído.'],
    ],
    [
      ['She told me she would call.', 'Me dijo que llamaría.', 'tell lleva persona (told ME); will → would.'],
      ['He asked if the logs were ready.', 'Preguntó si los logs estaban listos.', 'Pregunta de sí/no → asked if.'],
      ['The boss told us to restart it.', 'El jefe nos dijo que lo reiniciáramos.', 'Orden → told + persona + to + verbo.'],
    ],
    [
      ['She said me that…', 'She told me that…', 'say no lleva persona; tell sí.'],
      ['He asked where were the logs.', 'He asked where the logs were.', 'En el estilo indirecto la pregunta pierde la inversión.'],
      ['He told me restart it.', 'He told me to restart it.', 'Órdenes: told + persona + to.'],
    ],
    'Truco: say algo · tell A ALGUIEN algo. Y un paso atrás: is → was, will → would, can → could.',
  ),

  'smart-cities': ex(
    'Las oraciones de relativo te dejan añadir información sin cortar la frase, con who (personas), which (cosas), that (las dos), where (lugares) y whose (de quién).',
    'Es el “que / quien / donde / cuyo” del español: “la ingeniera que lo construyó” = the engineer who built it. La diferencia: en inglés eliges la palabra según sea persona, cosa o lugar.',
    ['Describir un proyecto con detalle.', 'Explicar qué hace cada parte de un sistema.', 'Hablar de personas y lugares sin repetir frases cortas.'],
    [
      ['Frase base.', 'This is a sensor.', 'Esto es un sensor.'],
      ['Añade información con which / that.', 'This is a sensor which measures CO₂.', 'Esto es un sensor que mide CO₂.'],
      ['Y otra con where.', 'This is a sensor which measures CO₂ in the city where I live.', 'Esto es un sensor que mide CO₂ en la ciudad donde vivo.'],
    ],
    [
      ['The engineer who built it is from Lima.', 'La ingeniera que lo construyó es de Lima.', 'Persona → who.'],
      ['The app that I use is free.', 'La app que uso es gratis.', 'that vale para personas y cosas (más informal).'],
      ['It’s a company whose sensors are everywhere.', 'Es una empresa cuyos sensores están en todas partes.', 'whose = cuyo / de quien.'],
    ],
    [
      ['The engineer which built it…', 'The engineer who built it…', 'Personas → who.'],
      ['The city where I live in.', 'The city where I live.', 'where ya incluye el “in”.'],
      ['The app that I use it.', 'The app that I use.', 'No repitas la cosa con “it”.'],
    ],
    'Truco: who 👤, which 📦, where 📍, whose 🔑 (de quién). Y si dudas entre who y which, that sirve para los dos.',
  ),

  'iot-project-plan': ex(
    'En las reuniones de proyecto mezclas tres tiempos: going to (lo que ya está planeado), will (lo que decides u ofreces en el momento) y el presente perfecto (lo que ya está hecho o no).',
    'Como en una daily en español: “Vamos a instalar 200 sensores (plan), yo me encargo del dashboard (oferta), ya he flasheado el firmware (hecho)”.',
    ['La daily o stand-up.', 'Planificar un despliegue.', 'Decir el estado de las tareas.'],
    [
      ['El plan.', 'We’re going to deploy 200 sensors.', 'Vamos a desplegar 200 sensores.'],
      ['Lo que ya hiciste.', 'I’ve already flashed the firmware.', 'Ya he flasheado el firmware.'],
      ['Lo que ofreces ahora.', 'We’re going to deploy 200 sensors. I’ve already flashed the firmware, and I’ll set up the dashboard.', 'Vamos a desplegar 200 sensores. Ya flasheé el firmware y yo configuro el dashboard.'],
    ],
    [
      ['Have you ever worked with MQTT?', '¿Has trabajado alguna vez con MQTT?', 'Experiencia → presente perfecto.'],
      ['I’m blocked by the network team.', 'Estoy bloqueado por el equipo de redes.', 'Frase típica de la daily.'],
      ['Not yet. I’ll do it today.', 'Todavía no. Lo hago hoy.', 'Estado + compromiso.'],
    ],
    [
      ['I already flashed it yesterday and I’ve done it.', 'I flashed it yesterday.', 'Con yesterday → pasado simple.'],
      ['I will to set it up.', 'I’ll set it up.', 'will + verbo limpio.'],
      ['Did you finish yet?', 'Have you finished yet?', 'yet va con presente perfecto.'],
    ],
    'Fórmula de la daily: Yesterday I… · Today I’m going to… · I’m blocked by…',
  ),

  'ai-at-work': ex(
    'Para hablar de tu experiencia con herramientas de IA usas el presente perfecto (Have you tried…?), y para recomendar, should.',
    'Como cuando en español dices “¿Has probado Copilot? Deberías probarlo para los tests”. En inglés: “Have you tried Copilot? You should try it for tests”.',
    ['Comentar herramientas con tu equipo.', 'Contar desde cuándo usas algo.', 'Recomendar o desaconsejar.'],
    [
      ['Pregunta por la experiencia.', 'Have you tried it?', '¿Lo has probado?'],
      ['Cuenta la tuya.', 'I’ve been using it for two months.', 'Llevo dos meses usándolo.'],
      ['Recomienda.', 'I’ve been using it for two months. You should try it for unit tests.', 'Llevo dos meses usándolo. Deberías probarlo para tests unitarios.'],
    ],
    [
      ['In my experience, it saves a lot of time.', 'En mi experiencia, ahorra mucho tiempo.', 'Opinión natural.'],
      ['You shouldn’t paste passwords into it.', 'No deberías pegar contraseñas ahí.', 'Desaconsejar con shouldn’t.'],
      ['To be honest, it makes mistakes.', 'Para ser sincero, se equivoca.', 'To be honest suaviza una crítica.'],
    ],
    [
      ['Did you ever try it?', 'Have you ever tried it?', 'Experiencia sin fecha → presente perfecto.'],
      ['You should to check the code.', 'You should check the code.', 'should + verbo limpio.'],
      ['I use it since March.', 'I’ve been using it since March.', 'Algo que sigue desde March → have been + -ing.'],
    ],
    'Truco: Have you tried…? (pregunta) → I’ve been using… (experiencia) → You should… (consejo).',
  ),

  'setting-up-a-server': ex(
    'Para explicar un proceso por pasos usas secuenciadores (first, next, finally), y para decir qué ya está y qué falta, el presente perfecto con just, already y yet.',
    'Como una guía en español: “Primero actualiza, luego instala Nginx. Ya he instalado Nginx, pero todavía no he abierto el puerto”.',
    ['Explicar cómo montas un servidor.', 'Dar el estado de una tarea en un chat.', 'Leer comandos en voz alta.'],
    [
      ['Ordena los pasos.', 'First, update the system. Next, install Nginx.', 'Primero, actualiza el sistema. Luego, instala Nginx.'],
      ['Algo recién hecho: I’ve just + participio.', 'I’ve just installed Nginx.', 'Acabo de instalar Nginx.'],
      ['Algo pendiente: haven’t … yet.', 'I’ve just installed Nginx, but I haven’t opened the port yet.', 'Acabo de instalar Nginx, pero aún no he abierto el puerto.'],
    ],
    [
      ['Once that’s done, restart the service.', 'Cuando eso esté hecho, reinicia el servicio.', 'Once = una vez que.'],
      ['Have you already created the user?', '¿Ya has creado el usuario?', 'already en preguntas = ya.'],
      ['Finally, check the logs.', 'Por último, revisa los logs.', 'Cierra la secuencia.'],
    ],
    [
      ['I just have installed it.', 'I’ve just installed it.', 'just va entre have y el participio.'],
      ['I haven’t yet opened the port.', 'I haven’t opened the port yet.', 'yet va al final.'],
      ['Firstly install, after restart.', 'First, install it. Then, restart it.', 'Usa first / then / next para encadenar.'],
    ],
    'Truco: just = recién, already = ya, yet = todavía (al final de la frase).',
  ),
};

export default b1;
