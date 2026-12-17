import type { Explainer } from '../types';
import { ex } from './helpers';

/** B2 · “Explained simply”: each topic's grammar in plain Spanish, step by step. */
const b2: Record<string, Explainer> = {
  'bridge-to-b2': ex(
    'Esta lección es un puente: repasas B1 y das los dos primeros pasos de B2, la pasiva en presente (“se guarda”) y pasar de un “if” real a uno imaginario.',
    'La pasiva es el “se guarda / se cifra” del español: Your data is saved. Y el condicional imaginario es como “si tuviera…, haría…”: If I had…, I would…',
    ['Explicar cómo funciona una app.', 'Responder “¿Qué pasa si…?”.', 'Dar consejos: “If I were you, I’d…”.'],
    [
      ['Pasiva: cosa + is / are + participio.', 'Your data is saved.', 'Tus datos se guardan.'],
      ['If real: If + presente, will.', 'If you lose your phone, you’ll log in from another device.', 'Si pierdes el móvil, entrarás desde otro dispositivo.'],
      ['If imaginario: If + pasado, would.', 'If I had more time, I would learn all the shortcuts.', 'Si tuviera más tiempo, aprendería todos los atajos.'],
    ],
    [
      ['Messages are encrypted.', 'Los mensajes se cifran.', 'Plural → are + participio.'],
      ['If I were you, I’d start with three.', 'Yo que tú, empezaría con tres.', 'Consejo con el tipo 2.'],
      ['It’s the app that our team uses.', 'Es la app que usa nuestro equipo.', 'Repaso de relativos.'],
    ],
    [
      ['Your data saves every minute.', 'Your data is saved every minute.', 'Los datos no se guardan solos: pasiva.'],
      ['If I have more time, I would learn Go.', 'If I had more time, I would learn Go.', 'Imaginario → If + pasado.'],
      ['If you will click, you’ll see it.', 'If you click, you’ll see it.', 'Nunca will después de if.'],
    ],
    'Truco: real → If + presente, will. Imaginario → If + pasado, would.',
  ),
  conditionals: ex(
    'Las frases con “if” (si) se dividen según lo REAL que sea la situación: muy real (0 y 1), imaginaria ahora (2) o imaginaria en el pasado, que ya no se puede cambiar (3).',
    'Piensa en una escalera de realidad. 0: “si calientas agua, hierve” (siempre). 1: “si llueve, me quedaré” (probable). 2: “si tuviera dinero, viajaría” (sueño). 3: “si hubiera estudiado, habría aprobado” (ya pasó). El español hace lo mismo con “tuviera / hubiera”.',
    ['Reglas y hechos (0).', 'Planes y avisos reales (1).', 'Sueños o consejos (2: If I were you…).', 'Arrepentimientos y post-mortems (3).'],
    [
      ['Real y probable: If + presente, will + verbo.', 'If it rains, I’ll stay home.', 'Si llueve, me quedaré en casa.'],
      ['Imaginario ahora: If + pasado, would + verbo.', 'If I had more time, I would learn Go.', 'Si tuviera más tiempo, aprendería Go.'],
      ['Imaginario en el pasado: If + had + participio, would have + participio.', 'If we had tested it, it wouldn’t have crashed.', 'Si lo hubiéramos probado, no se habría caído.'],
    ],
    [
      ['If you heat ice, it melts.', 'Si calientas hielo, se derrite.', 'Tipo 0: verdad que siempre se cumple.'],
      ['If I were you, I’d ask for a raise.', 'Yo que tú, pediría un aumento.', 'Tipo 2 para dar consejos. Se usa “were” con todos.'],
      ['I wish I had more RAM.', 'Ojalá tuviera más RAM.', 'I wish + pasado = deseo sobre el presente.'],
    ],
    [
      ['If it will rain, I’ll stay.', 'If it rains, I’ll stay.', 'Nunca will en la parte del if.'],
      ['If I would have time, I would go.', 'If I had time, I would go.', 'would va solo en la parte del resultado.'],
      ['If I had known, I would told you.', 'If I had known, I would have told you.', 'Tipo 3: would have + participio.'],
    ],
    'Truco: cuanto MÁS irreal, más “atrás” va el verbo: presente → pasado → pasado perfecto.',
  ),

  'technology-passive': ex(
    'La voz pasiva pone el foco en lo que LE PASA a algo, no en quién lo hace. Se forma con be + participio.',
    'En español decimos “se encriptan los datos” o “la contraseña fue robada”. En inglés casi siempre es pasiva: “The data is encrypted”, “The password was stolen”. Se usa muchísimo en textos técnicos y noticias.',
    ['Describir procesos: qué se hace con los datos.', 'Noticias e incidentes: “was hacked”.', 'Cuando no se sabe o no importa quién lo hizo.'],
    [
      ['Activa: alguien hace algo.', 'Someone hacked the account.', 'Alguien hackeó la cuenta.'],
      ['Pasiva: la cosa va primero + be + participio.', 'The account was hacked.', 'La cuenta fue hackeada.'],
      ['Si importa quién: by + quién.', 'The account was hacked by a bot.', 'La cuenta fue hackeada por un bot.'],
    ],
    [
      ['A new version is being developed.', 'Se está desarrollando una nueva versión.', 'Continuo: is being + participio.'],
      ['The results will be announced tomorrow.', 'Los resultados se anunciarán mañana.', 'Futuro: will be + participio.'],
      ['I had my laptop repaired.', 'Me repararon el portátil.', 'have + cosa + participio = otro lo hizo por ti.'],
    ],
    [
      ['The bridge built in 1937.', 'The bridge was built in 1937.', 'Falta el verbo be.'],
      ['The data is encrypt.', 'The data is encrypted.', 'Hace falta el participio (-ed).'],
      ['She was arrived late.', 'She arrived late.', 'Verbos sin objeto (arrive) no tienen pasiva.'],
    ],
    'Truco: cada vez que en español dirías “se hace / fue hecho”, prueba be + participio.',
  ),

  'wishes-regrets': ex(
    '“I wish” es el “ojalá” del inglés. Para desear algo distinto AHORA usas pasado; para lamentar algo que YA pasó, pasado perfecto.',
    'En español: “ojalá tuviera más RAM” (ahora) y “ojalá hubiera hecho un backup” (pasado). En inglés es igual de lógico: I wish I had… / I wish I had made…',
    ['Retrospectivas y post-mortems.', 'Quejarte con humor de algo de tu equipo.', 'Expresar arrepentimiento.'],
    [
      ['Deseo sobre el presente: I wish + pasado.', 'I wish I had more time.', 'Ojalá tuviera más tiempo.'],
      ['Arrepentimiento: I wish + had + participio.', 'I wish I had made a backup.', 'Ojalá hubiera hecho un backup.'],
      ['Y la consecuencia: tercer condicional.', 'I wish I had made a backup. If I had made one, we wouldn’t have lost the data.', 'Ojalá hubiera hecho un backup. Si lo hubiera hecho, no habríamos perdido los datos.'],
    ],
    [
      ['If only I knew the answer!', '¡Si supiera la respuesta!', 'If only = I wish, pero más intenso.'],
      ['I wish he would stop pushing to main.', 'Ojalá dejara de subir cambios a main.', 'wish + would = queja sobre lo que hace otro.'],
      ['I wish I were in the office.', 'Ojalá estuviera en la oficina.', 'Con to be se prefiere were.'],
    ],
    [
      ['I wish I have more RAM.', 'I wish I had more RAM.', 'Deseo sobre el presente → pasado.'],
      ['I wish I made a backup yesterday.', 'I wish I had made a backup yesterday.', 'Sobre el pasado → had + participio.'],
      ['I wish I would be taller.', 'I wish I were taller.', 'wish + would solo para quejarte de otros.'],
    ],
    'Truco: el wish siempre va “un paso atrás”: ahora → pasado; pasado → pasado perfecto.',
  ),

  'phrasal-verbs-work': ex(
    'Un phrasal verb es un verbo + una palabrita (up, out, into…) que juntos significan otra cosa. Los nativos los usan todo el tiempo en vez de palabras “cultas”.',
    'En español diríamos “investigar” o “posponer”. Un nativo en una reunión dice “look into it” o “put it off”. Si los aprendes, entenderás mucho más y sonarás natural.',
    ['Reuniones y chats de trabajo.', 'Incidentes: “The server went down”.', 'Cuando hablas (en documentos formales usa el verbo “culto”).'],
    [
      ['Verbo + palabrita = nuevo significado.', 'set up', 'configurar / montar'],
      ['Con un nombre, puede ir en medio o al final.', 'set up the server = set the server up', 'configurar el servidor'],
      ['Con it / them, SIEMPRE en medio.', 'Let’s set it up today.', 'Configurémoslo hoy.'],
    ],
    [
      ['I’ll look into it.', 'Lo investigo.', 'look into = investigar.'],
      ['We need to figure out what happened.', 'Tenemos que averiguar qué pasó.', 'figure out = descubrir, entender.'],
      ['Can we put off the meeting?', '¿Podemos aplazar la reunión?', 'put off = posponer.'],
    ],
    [
      ['Set up it.', 'Set it up.', 'it va en medio.'],
      ['I’ll look it into.', 'I’ll look into it.', 'look into no se separa.'],
      ['We must postpone off the meeting.', 'We must put off the meeting.', 'O dices put off, o dices postpone (sin off).'],
    ],
    'Truco: aprende los phrasal verbs como palabras enteras, con un ejemplo de tu trabajo: “set up the VPN”, “roll back the release”.',
  ),

  'getting-things-done': ex(
    'La forma causativa sirve para decir que OTRA persona hace algo por ti: “I had my laptop repaired” (me repararon el portátil, no lo arreglé yo).',
    'En español decimos “me arreglaron el portátil” o “voy a hacer que Tom lo revise”. En inglés: have / get + cosa + participio, o have + persona + verbo.',
    ['Hablar de servicios que encargas.', 'Delegar tareas a tu equipo.', 'Contar algo malo que te pasó: “I had my phone stolen”.'],
    [
      ['La cosa que alguien hizo por ti.', 'my laptop', 'mi portátil'],
      ['have + cosa + participio.', 'I had my laptop repaired.', 'Me repararon el portátil.'],
      ['Para delegar: have + persona + verbo limpio.', 'I had my laptop repaired, and I’ll have Tom check the backup.', 'Me repararon el portátil y haré que Tom revise el backup.'],
    ],
    [
      ['We got the app translated.', 'Hicimos traducir la app.', 'get es más informal que have.'],
      ['I got the vendor to send new parts.', 'Conseguí que el proveedor mandara piezas nuevas.', 'get + persona + to + verbo.'],
      ['She had her account hacked.', 'Le hackearon la cuenta.', 'También para cosas malas.'],
    ],
    [
      ['I repaired my laptop. (si lo hizo otro)', 'I had my laptop repaired.', 'Si no lo hiciste tú, usa have + participio.'],
      ['I’ll have Tom to check it.', 'I’ll have Tom check it.', 'have + persona + verbo SIN to.'],
      ['I got the vendor send it.', 'I got the vendor to send it.', 'get + persona + CON to.'],
    ],
    'Truco: have alguien HACER (sin to) · get alguien TO hacer (con to).',
  ),

  'startups-negotiation': ex(
    'Para unir dos ideas que se oponen usas conectores: although (aunque), despite (a pesar de), however (sin embargo) y whereas (mientras que).',
    'Es como en español: “Aunque es caro, merece la pena” / “A pesar del precio, lo compramos”. La única regla: although va con una frase completa; despite va con un nombre o -ing.',
    ['Negociar precios sin sonar agresivo.', 'Comparar dos opciones.', 'Dar una opinión con un “pero” elegante.'],
    [
      ['Dos ideas opuestas.', 'It’s expensive. It’s worth it.', 'Es caro. Merece la pena.'],
      ['Únelas con although + frase.', 'Although it’s expensive, it’s worth it.', 'Aunque es caro, merece la pena.'],
      ['O con despite + nombre.', 'Despite the price, it’s worth it.', 'A pesar del precio, merece la pena.'],
    ],
    [
      ['The plan is good. However, it’s too slow.', 'El plan es bueno. Sin embargo, es demasiado lento.', 'however al principio y con coma.'],
      ['AWS is flexible, whereas this one is cheaper.', 'AWS es flexible, mientras que este es más barato.', 'whereas compara dos cosas.'],
      ['Even though we negotiated, the price stayed high.', 'Aunque negociamos, el precio siguió alto.', 'even though = although, más fuerte.'],
    ],
    [
      ['Despite it is expensive…', 'Although it is expensive… / Despite the cost…', 'despite no va con una frase completa.'],
      ['Despite of the price', 'Despite the price', 'Es despite O in spite of, nunca “despite of”.'],
      ['It’s good, however it’s slow.', 'It’s good. However, it’s slow.', 'however suele empezar frase nueva con coma.'],
    ],
    'Truco: although + frase (sujeto + verbo) · despite + cosa o -ing.',
  ),

  'how-iot-works': ex(
    'Para explicar cómo funciona un sistema usas condicionales (si pasa X, el sistema hace Y) y la pasiva (los datos SE envían, SE guardan…).',
    'Es como un manual en español: “Si la batería baja del 10 %, el dispositivo envía una alerta. Los datos se cifran y se guardan en la nube”.',
    ['Explicar una arquitectura a un cliente.', 'Describir reglas del sistema.', 'Contar qué pasa con los datos paso a paso.'],
    [
      ['Regla del sistema: if + presente, presente.', 'If the battery drops below 10%, the device sends an alert.', 'Si la batería baja del 10 %, el dispositivo envía una alerta.'],
      ['Proceso con pasiva.', 'The data is encrypted and stored in the cloud.', 'Los datos se cifran y se guardan en la nube.'],
      ['Consecuencia probable: if + presente, will.', 'If we add more sensors, we’ll need another gateway.', 'Si añadimos más sensores, necesitaremos otro gateway.'],
    ],
    [
      ['The device sleeps unless motion is detected.', 'El dispositivo duerme salvo que se detecte movimiento.', 'unless = if … not.'],
      ['So what happens is, the gateway collects everything.', 'Lo que pasa es que el gateway lo recoge todo.', 'Frase natural para explicar.'],
      ['Readings are sent every five minutes.', 'Las lecturas se envían cada cinco minutos.', 'Pasiva en presente.'],
    ],
    [
      ['If the battery will drop, it sends an alert.', 'If the battery drops, it sends an alert.', 'Nada de will después de if.'],
      ['The data encrypted.', 'The data is encrypted.', 'Pasiva = be + participio.'],
      ['Unless motion isn’t detected', 'Unless motion is detected', 'unless ya es negativo.'],
    ],
    'Fórmula para explicar: Basically… → If X, then Y → Data is …ed, …ed and …ed.',
  ),

  'security-incident': ex(
    'Para explicar un incidente usas la pasiva (qué le pasó al sistema) y el tercer condicional (qué habría pasado si se hubiera hecho distinto).',
    'Como en un informe en español: “El servidor fue comprometido. Si el MFA hubiera estado activado, el ataque habría fallado”.',
    ['Informes de incidentes.', 'Reuniones post-mortem.', 'Comunicar con calma que todo está bajo control.'],
    [
      ['Qué pasó (pasiva).', 'The server was compromised.', 'El servidor fue comprometido.'],
      ['Qué se hizo (pasiva).', 'Passwords were reset.', 'Se restablecieron las contraseñas.'],
      ['Qué aprendimos (tercer condicional).', 'If MFA had been enabled, the attack would have failed.', 'Si el MFA hubiera estado activado, el ataque habría fallado.'],
    ],
    [
      ['The breach was detected on Monday.', 'La brecha se detectó el lunes.', 'Pasiva en pasado: was + participio.'],
      ['We’ve contained it. It’s under control.', 'Lo hemos contenido. Está bajo control.', 'Frases para transmitir calma.'],
      ['If we had patched it, it wouldn’t have happened.', 'Si lo hubiéramos parcheado, no habría pasado.', 'Reflexión sin culpar a nadie.'],
    ],
    [
      ['The server compromised.', 'The server was compromised.', 'Falta was.'],
      ['If we would have patched it…', 'If we had patched it…', 'En la parte del if va had + participio.'],
      ['It would have fail.', 'It would have failed.', 'would have + participio.'],
    ],
    'Truco: hechos → pasiva; lecciones → If we had…, we would have…',
  ),

  'data-pipeline': ex(
    'Para explicar un pipeline de datos usas la pasiva (los datos se recogen, se limpian, se guardan) y oraciones de relativo (which, that, where) para definir cada pieza.',
    'En español: “Los datos se recogen de sensores que miden la temperatura y se guardan en una tabla donde…”. En inglés exactamente igual: Data is collected from sensors that measure…',
    ['Presentar cómo funciona un sistema de datos.', 'Definir conceptos sin cortar la frase.', 'Contar hallazgos con prudencia.'],
    [
      ['Pasos con pasiva.', 'Data is collected, cleaned and stored.', 'Los datos se recogen, se limpian y se guardan.'],
      ['Define con una relativa.', 'Data is collected from sensors that measure temperature.', 'Los datos se recogen de sensores que miden la temperatura.'],
      ['Cuenta el hallazgo con prudencia.', 'The data suggests that energy use is higher at night.', 'Los datos sugieren que el consumo es mayor de noche.'],
    ],
    [
      ['It’s stored in a table where each row is a reading.', 'Se guarda en una tabla donde cada fila es una lectura.', 'where para lugares (también “lugares” digitales).'],
      ['There’s a strong correlation between heat and errors.', 'Hay una fuerte correlación entre calor y errores.', 'Hallazgo con correlation.'],
      ['Correlation doesn’t mean causation.', 'Correlación no implica causalidad.', 'Frase clásica para ser prudente.'],
    ],
    [
      ['Data is clean and store.', 'Data is cleaned and stored.', 'Pasiva → participios.'],
      ['Sensors who measure CO₂', 'Sensors that measure CO₂', 'Cosas → which / that, no who.'],
      ['The data proves that… (si solo es una tendencia)', 'The data suggests that…', 'Con datos, mejor sugerir que afirmar.'],
    ],
    'Fórmula: Data is …ed → in a … that / where … → The data suggests…',
  ),
};

export default b2;
