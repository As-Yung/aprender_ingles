import type { Audiobook } from '../types';
import { p } from './helpers';

const book: Audiobook = {
  id: 'the-smart-greenhouse',
  level: 'b1',
  emoji: '🍅',
  title: 'The Smart Greenhouse',
  titleEs: 'El invernadero inteligente',
  blurb: 'Lucía’s grandmother can’t water her tomatoes anymore, so Lucía builds an automatic system with sensors, a pump and a few lines of code.',
  blurbEs: 'La abuela de Lucía ya no puede regar sus tomates, así que Lucía construye un sistema automático con sensores, una bomba y unas pocas líneas de código.',
  chapters: [
    {
      title: 'Grandma’s Tomatoes',
      titleEs: 'Los tomates de la abuela',
      paragraphs: [
        p(
          ['Every summer, Lucía visits her grandmother in the countryside.', 'Cada verano, Lucía visita a su abuela en el campo.'],
          ['Her grandmother has grown tomatoes for more than forty years.', 'Su abuela ha cultivado tomates durante más de cuarenta años.'],
          ['This year, however, something has gone wrong.', 'Sin embargo, este año algo ha salido mal.'],
          ['Half of the plants have dried up.', 'La mitad de las plantas se han secado.'],
        ),
        p(
          ['“I can’t water them twice a day anymore,” her grandmother explained.', '“Ya no puedo regarlas dos veces al día”, explicó su abuela.'],
          ['“My knees aren’t what they used to be.”', '“Mis rodillas ya no son lo que eran.”'],
          ['Lucía, who studies electronics at university, had an idea.', 'Lucía, que estudia electrónica en la universidad, tuvo una idea.'],
          ['She was going to build an automatic watering system.', 'Iba a construir un sistema de riego automático.'],
        ),
        p(
          ['That night, she made a list of what she would need.', 'Esa noche hizo una lista de lo que iba a necesitar.'],
          ['A small microcontroller, a few soil moisture sensors, a water pump and some tubes.', 'Un microcontrolador pequeño, algunos sensores de humedad del suelo, una bomba de agua y unos tubos.'],
          ['Most of the parts were cheap, and she already had some of them at home.', 'La mayoría de las piezas eran baratas, y algunas ya las tenía en casa.'],
          ['She ordered the rest online.', 'Pidió el resto por internet.'],
        ),
      ],
    },
    {
      title: 'Building the System',
      titleEs: 'Construyendo el sistema',
      paragraphs: [
        p(
          ['The parts arrived three days later.', 'Las piezas llegaron tres días después.'],
          ['Lucía spent the whole weekend in the greenhouse with her laptop and a soldering iron.', 'Lucía pasó todo el fin de semana en el invernadero con su portátil y un cautín.'],
          ['First, she put a sensor in the soil next to each plant.', 'Primero, puso un sensor en la tierra al lado de cada planta.'],
          ['Then she connected the sensors to the microcontroller.', 'Luego conectó los sensores al microcontrolador.'],
        ),
        p(
          ['The idea was simple.', 'La idea era sencilla.'],
          ['If the soil got too dry, the board would turn on the pump for a few seconds.', 'Si la tierra se secaba demasiado, la placa encendería la bomba unos segundos.'],
          ['If it was wet enough, nothing would happen.', 'Si estaba lo bastante húmeda, no pasaría nada.'],
          ['She wrote the code in less than an hour, but testing it took much longer.', 'Escribió el código en menos de una hora, pero probarlo tomó mucho más tiempo.'],
        ),
        p(
          ['On the first try, the pump didn’t stop, and water went everywhere.', 'En el primer intento, la bomba no se detuvo y el agua salió por todas partes.'],
          ['Her grandmother laughed so hard that she had to sit down.', 'Su abuela se rio tanto que tuvo que sentarse.'],
          ['Lucía found the bug: she had written a greater-than sign instead of a less-than sign.', 'Lucía encontró el error: había escrito un signo de mayor que en lugar de uno de menor que.'],
          ['After she fixed it, the system worked perfectly.', 'Después de corregirlo, el sistema funcionó perfectamente.'],
        ),
      ],
    },
    {
      title: 'Results',
      titleEs: 'Resultados',
      paragraphs: [
        p(
          ['Over the next few weeks, the plants slowly recovered.', 'Durante las semanas siguientes, las plantas se recuperaron poco a poco.'],
          ['Lucía also added a small screen that showed the humidity of each plant.', 'Lucía también añadió una pantalla pequeña que mostraba la humedad de cada planta.'],
          ['Her grandmother checked it every morning with her coffee.', 'Su abuela la revisaba cada mañana con su café.'],
          ['She said it was better than the news.', 'Decía que era mejor que el noticiero.'],
        ),
        p(
          ['By the end of the summer, they had picked more tomatoes than ever before.', 'Al final del verano habían recogido más tomates que nunca.'],
          ['They gave boxes of them to the neighbours.', 'Les regalaron cajas a los vecinos.'],
          ['Soon, two of the neighbours asked Lucía to build the same system for them.', 'Pronto, dos de los vecinos le pidieron a Lucía que les construyera el mismo sistema.'],
          ['She has already started planning a cheaper version.', 'Ya ha empezado a planear una versión más barata.'],
        ),
        p(
          ['“You’ve learned a lot at university,” her grandmother said one evening.', '“Has aprendido mucho en la universidad”, le dijo su abuela una noche.'],
          ['“I’ve learned more in this greenhouse,” Lucía answered.', '“He aprendido más en este invernadero”, respondió Lucía.'],
          ['She has decided that her final project will be about smart farming.', 'Ha decidido que su proyecto de grado tratará sobre agricultura inteligente.'],
          ['And this time, she will test the code before she connects the pump.', 'Y esta vez probará el código antes de conectar la bomba.'],
        ),
      ],
    },
  ],
  glossary: {
    countryside: 'el campo',
    'has grown': 'ha cultivado',
    'has gone wrong': 'ha salido mal',
    'dried up': 'se secaron',
    water: 'regar / agua',
    'twice a day': 'dos veces al día',
    'what they used to be': 'lo que eran antes',
    'watering system': 'sistema de riego',
    microcontroller: 'microcontrolador',
    'soil moisture': 'humedad del suelo',
    pump: 'bomba',
    'ordered the rest online': 'pidió el resto por internet',
    greenhouse: 'invernadero',
    'soldering iron': 'cautín (soldador)',
    board: 'placa',
    'wet enough': 'lo bastante húmedo',
    'took much longer': 'tomó mucho más tiempo',
    'on the first try': 'en el primer intento',
    bug: 'error en el código',
    'greater-than sign': 'signo de mayor que (>)',
    'less-than sign': 'signo de menor que (<)',
    'instead of': 'en lugar de',
    recovered: 'se recuperaron',
    humidity: 'humedad',
    picked: 'recogieron / cosecharon',
    neighbours: 'vecinos',
    'final project': 'proyecto de grado',
    'smart farming': 'agricultura inteligente',
  },
};

export default book;
