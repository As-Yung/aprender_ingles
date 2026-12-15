import type { Audiobook } from '../types';
import { p } from './helpers';

const book: Audiobook = {
  id: 'mayas-first-day',
  level: 'a1',
  emoji: '📡',
  title: "Maya's First Day",
  titleEs: 'El primer día de Maya',
  blurb: 'Maya starts a new job at a small company that makes smart sensors. New people, a new desk and her very first device.',
  blurbEs: 'Maya empieza un trabajo nuevo en una pequeña empresa que fabrica sensores inteligentes. Gente nueva, un escritorio nuevo y su primer dispositivo.',
  chapters: [
    {
      title: 'A New Job',
      titleEs: 'Un trabajo nuevo',
      paragraphs: [
        p(
          ['This is Maya.', 'Esta es Maya.'],
          ['She is twenty-four years old.', 'Tiene veinticuatro años.'],
          ['She lives in a small apartment in Bogotá.', 'Vive en un apartamento pequeño en Bogotá.'],
          ['Today is a big day for her.', 'Hoy es un gran día para ella.'],
        ),
        p(
          ['Maya has a new job.', 'Maya tiene un trabajo nuevo.'],
          ['She works at a small tech company.', 'Trabaja en una pequeña empresa de tecnología.'],
          ['The company makes smart sensors for homes.', 'La empresa fabrica sensores inteligentes para casas.'],
          ['She is very happy, but she is also a little nervous.', 'Está muy feliz, pero también un poco nerviosa.'],
        ),
        p(
          ['At eight o’clock, she takes the bus to work.', 'A las ocho, toma el bus para ir al trabajo.'],
          ['The office is near a big park.', 'La oficina está cerca de un parque grande.'],
          ['It has big windows and a lot of plants.', 'Tiene ventanas grandes y muchas plantas.'],
          ['Maya smiles and opens the door.', 'Maya sonríe y abre la puerta.'],
        ),
      ],
    },
    {
      title: 'The Team',
      titleEs: 'El equipo',
      paragraphs: [
        p(
          ['A tall man says hello.', 'Un hombre alto la saluda.'],
          ['His name is Leo, and he is the team leader.', 'Se llama Leo y es el líder del equipo.'],
          ['“Welcome, Maya! Nice to meet you,” he says.', '“¡Bienvenida, Maya! Mucho gusto”, dice él.'],
          ['“Nice to meet you too,” she answers.', '“Mucho gusto también”, responde ella.'],
        ),
        p(
          ['Leo shows her the office.', 'Leo le muestra la oficina.'],
          ['There are five people on the team.', 'Hay cinco personas en el equipo.'],
          ['Sara writes code, and Tom tests the devices.', 'Sara escribe código y Tom prueba los dispositivos.'],
          ['Everyone is friendly.', 'Todos son amables.'],
        ),
        p(
          ['Maya has a desk next to the window.', 'Maya tiene un escritorio al lado de la ventana.'],
          ['On the desk, there is a laptop and a small box.', 'En el escritorio hay un portátil y una caja pequeña.'],
          ['“What is in the box?” she asks.', '“¿Qué hay en la caja?”, pregunta.'],
          ['“Your first sensor,” Leo says with a smile.', '“Tu primer sensor”, dice Leo con una sonrisa.'],
        ),
      ],
    },
    {
      title: 'The First Sensor',
      titleEs: 'El primer sensor',
      paragraphs: [
        p(
          ['Maya opens the box.', 'Maya abre la caja.'],
          ['Inside, there is a small white sensor.', 'Adentro hay un sensor blanco y pequeño.'],
          ['It measures the temperature of a room.', 'Mide la temperatura de una habitación.'],
          ['It is very light.', 'Es muy liviano.'],
        ),
        p(
          ['Sara helps her connect the sensor to the Wi-Fi.', 'Sara la ayuda a conectar el sensor al wifi.'],
          ['They type the password together.', 'Escriben la contraseña juntas.'],
          ['After one minute, a green light turns on.', 'Después de un minuto, se enciende una luz verde.'],
          ['“It works!” Maya says.', '“¡Funciona!”, dice Maya.'],
        ),
        p(
          ['Now the sensor sends data to the app every five seconds.', 'Ahora el sensor envía datos a la app cada cinco segundos.'],
          ['Maya looks at the numbers on her laptop.', 'Maya mira los números en su portátil.'],
          ['The room is twenty-two degrees.', 'La habitación está a veintidós grados.'],
          ['It is a good first day.', 'Es un buen primer día.'],
        ),
      ],
    },
  ],
  glossary: {
    'smart sensors': 'sensores inteligentes',
    sensor: 'sensor',
    nervous: 'nervioso / nerviosa',
    'takes the bus': 'toma el bus',
    'says hello': 'saluda',
    'team leader': 'líder del equipo',
    'nice to meet you': 'mucho gusto / encantado de conocerte',
    'next to': 'al lado de',
    laptop: 'portátil',
    measures: 'mide',
    light: 'liviano / luz',
    'turns on': 'se enciende',
    'it works': 'funciona',
    degrees: 'grados',
    friendly: 'amable',
    devices: 'dispositivos',
  },
};

export default book;
