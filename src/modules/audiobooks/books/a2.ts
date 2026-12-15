import type { Audiobook } from '../types';
import { p } from './helpers';

const book: Audiobook = {
  id: 'the-lost-laptop',
  level: 'a2',
  emoji: '💻',
  title: 'The Lost Laptop',
  titleEs: 'El portátil perdido',
  blurb: 'Carlos is late, tired and in a hurry. Then he leaves his work laptop on the train. Can a small app save the day?',
  blurbEs: 'Carlos va tarde, cansado y con prisa. Luego deja el portátil del trabajo en el tren. ¿Puede una pequeña app salvar el día?',
  chapters: [
    {
      title: 'A Busy Morning',
      titleEs: 'Una mañana agitada',
      paragraphs: [
        p(
          ['Last Monday, Carlos woke up late.', 'El lunes pasado, Carlos se despertó tarde.'],
          ['His alarm didn’t ring because his phone was dead.', 'Su alarma no sonó porque el celular estaba descargado.'],
          ['He got dressed quickly and ran to the station.', 'Se vistió rápido y corrió a la estación.'],
          ['He didn’t have time for breakfast.', 'No tuvo tiempo para desayunar.'],
        ),
        p(
          ['The train was full of people.', 'El tren estaba lleno de gente.'],
          ['Carlos found a seat near the door and opened his laptop.', 'Carlos encontró un asiento cerca de la puerta y abrió su portátil.'],
          ['He needed to finish a report for a meeting at ten.', 'Necesitaba terminar un informe para una reunión a las diez.'],
          ['He worked during the whole trip.', 'Trabajó durante todo el viaje.'],
        ),
        p(
          ['When the train stopped, he heard his phone ring.', 'Cuando el tren se detuvo, oyó sonar su celular.'],
          ['It was his boss.', 'Era su jefa.'],
          ['“Where are you? The meeting starts in twenty minutes,” she said.', '“¿Dónde estás? La reunión empieza en veinte minutos”, dijo ella.'],
          ['Carlos jumped up and ran out of the train.', 'Carlos se levantó de un salto y salió corriendo del tren.'],
        ),
      ],
    },
    {
      title: 'Where Is It?',
      titleEs: '¿Dónde está?',
      paragraphs: [
        p(
          ['At the office, Carlos looked in his bag.', 'En la oficina, Carlos buscó en su maleta.'],
          ['His laptop wasn’t there.', 'Su portátil no estaba ahí.'],
          ['He felt cold.', 'Sintió frío.'],
          ['He left it on the train!', '¡Lo dejó en el tren!'],
        ),
        p(
          ['The report was on the laptop, and there were also passwords and client files.', 'El informe estaba en el portátil, y también había contraseñas y archivos de clientes.'],
          ['Carlos called the train company, but nobody answered.', 'Carlos llamó a la empresa del tren, pero nadie contestó.'],
          ['Then he remembered something important.', 'Entonces recordó algo importante.'],
          ['Last month, he installed a tracking app on the laptop.', 'El mes pasado había instalado una app de rastreo en el portátil.'],
        ),
        p(
          ['He logged in to the app from his colleague’s computer.', 'Inició sesión en la app desde el computador de un compañero.'],
          ['A small map appeared on the screen.', 'Apareció un pequeño mapa en la pantalla.'],
          ['The laptop was at the last station of the line.', 'El portátil estaba en la última estación de la línea.'],
          ['It wasn’t moving.', 'No se estaba moviendo.'],
        ),
      ],
    },
    {
      title: 'A Happy Ending',
      titleEs: 'Un final feliz',
      paragraphs: [
        p(
          ['Carlos explained the problem to his boss.', 'Carlos le explicó el problema a su jefa.'],
          ['She was surprisingly calm.', 'Ella estaba sorprendentemente tranquila.'],
          ['“Go and get it. We can start the meeting without you,” she said.', '“Ve a buscarlo. Podemos empezar la reunión sin ti”, dijo.'],
          ['He took a taxi to the station.', 'Tomó un taxi a la estación.'],
        ),
        p(
          ['At the lost and found office, a woman smiled at him.', 'En la oficina de objetos perdidos, una mujer le sonrió.'],
          ['“Is this yours?” she asked.', '“¿Esto es suyo?”, preguntó.'],
          ['It was his laptop, safe and complete.', 'Era su portátil, sano y completo.'],
          ['Carlos thanked her a lot.', 'Carlos le agradeció mucho.'],
        ),
        p(
          ['Back at the office, he presented his report.', 'De vuelta en la oficina, presentó su informe.'],
          ['The meeting went well.', 'La reunión salió bien.'],
          ['That evening, he turned on disk encryption and bought a new alarm clock.', 'Esa noche activó el cifrado del disco y compró un despertador nuevo.'],
          ['He never forgot his laptop again.', 'Nunca volvió a olvidar su portátil.'],
        ),
      ],
    },
  ],
  glossary: {
    'woke up': 'se despertó',
    'was dead': 'estaba descargado (batería)',
    'got dressed': 'se vistió',
    ran: 'corrió',
    'full of': 'lleno de',
    seat: 'asiento',
    report: 'informe',
    'the whole trip': 'todo el viaje',
    boss: 'jefe / jefa',
    'jumped up': 'se levantó de un salto',
    'left it': 'lo dejó',
    'nobody answered': 'nadie contestó',
    'tracking app': 'app de rastreo',
    'logged in': 'inició sesión',
    "colleague's": 'de un compañero de trabajo',
    'go and get it': 've a buscarlo',
    'lost and found': 'objetos perdidos',
    'is this yours': '¿esto es tuyo?',
    'thanked her': 'le agradeció',
    'went well': 'salió bien',
    'disk encryption': 'cifrado del disco',
    'alarm clock': 'despertador',
  },
};

export default book;
