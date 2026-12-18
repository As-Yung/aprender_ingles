import type { LevelId } from '../../content/types';

/**
 * Placement-test question bank (CEFR A1–C2). Each attempt draws a few questions per level,
 * so retakes look different. `answer` is always options[0] here: options are shuffled when shown.
 */
export interface PlacementQuestion {
  id: string;
  level: LevelId;
  kind: 'choice' | 'reading' | 'listen';
  /** Question shown to the learner. */
  prompt: string;
  /** Short text to read (reading questions). */
  passage?: string;
  /** Sentence played aloud (listening questions). Shown as a transcript only in the review. */
  audio?: string;
  /** First option is the right one. */
  options: [string, string, string, string];
  /** Short explanation in Spanish, shown when reviewing a wrong answer. */
  es: string;
}

const q = (
  id: string,
  kind: PlacementQuestion['kind'],
  prompt: string,
  options: PlacementQuestion['options'],
  es: string,
  extra: Pick<PlacementQuestion, 'passage' | 'audio'> = {},
): Omit<PlacementQuestion, 'level'> => ({ id, kind, prompt, options, es, ...extra });

const LISTEN = 'Listen and choose the right answer.';

const RAW: Record<LevelId, Omit<PlacementQuestion, 'level'>[]> = {
  a1: [
    q('a1-be-is', 'choice', 'Hi! My name ___ Laura.', ['is', 'am', 'are', 'be'], 'Con "my name" (él/ella/eso) el verbo "to be" es "is".'),
    q('a1-be-are', 'choice', 'They ___ from Colombia.', ['are', 'is', 'am', 'be'], 'Con "they" (ellos) se usa "are".'),
    q('a1-have', 'choice', 'I ___ a laptop for work.', ['have', 'has', 'having', 'to have'], 'Con "I" se usa "have"; "has" es solo para he/she/it.'),
    q('a1-time', 'choice', 'What time is it? — It\'s ___.', ["seven o'clock", 'seven hours', 'the seven', 'in seven'], 'La hora en punto se dice "seven o\'clock", no "seven hours".'),
    q('a1-3rd', 'choice', 'She ___ coffee every morning.', ['drinks', 'drink', 'drinking', 'is drink'], 'En presente simple, con he/she/it el verbo lleva -s: "she drinks".'),
    q('a1-do', 'choice', '___ you like pizza?', ['Do', 'Does', 'Are', 'Is'], 'Las preguntas en presente simple con "you" empiezan con "Do".'),
    q('a1-there', 'choice', 'There ___ three computers in the room.', ['are', 'is', 'am', 'be'], 'Para varias cosas (plural) se usa "there are".'),
    q('a1-opposite', 'choice', 'The opposite of "big" is…', ['small', 'tall', 'long', 'old'], '"Big" (grande) es lo contrario de "small" (pequeño).'),
    q(
      'a1-read-tom',
      'reading',
      'How does Tom go to work?',
      ['By bus', 'By car', 'On foot', 'By train'],
      'El texto dice "I go to work by bus": va al trabajo en autobús.',
      { passage: "Hi, I'm Tom. I'm 25. I work in an office in London. I go to work by bus." },
    ),
    q('a1-listen-number', 'listen', `${LISTEN} What is the phone number?`, ['5528', '5258', '2855', '5582'], 'Se oye "five, five, two, eight": 5528.', {
      audio: 'My phone number is five, five, two, eight.',
    }),
    q('a1-listen-sister', 'listen', `${LISTEN} How many sisters does the speaker have?`, ['One', 'Two', 'Three', 'None'], 'Dice "two brothers and one sister": dos hermanos y una hermana.', {
      audio: 'I have two brothers and one sister.',
    }),
  ],
  a2: [
    q('a2-past', 'choice', 'Yesterday I ___ to the cinema.', ['went', 'go', 'gone', 'goes'], '"Yesterday" pide pasado simple; el pasado de "go" es "went".'),
    q('a2-pastcont', 'choice', 'We ___ TV when the power went out.', ['were watching', 'watched', 'are watching', 'watch'], 'Una acción en progreso interrumpida por otra se dice con pasado continuo: "were watching".'),
    q('a2-compar', 'choice', 'This laptop is ___ than my old one.', ['faster', 'more fast', 'fastest', 'most fast'], 'Adjetivos cortos forman el comparativo con -er: "faster than".'),
    q('a2-since', 'choice', "I've lived here ___ 2019.", ['since', 'for', 'from', 'ago'], 'Con un momento concreto de inicio (2019) se usa "since"; "for" es para duraciones (for 5 years).'),
    q('a2-haveto', 'choice', "You ___ wear a seatbelt. It's the law.", ['have to', "don't have to", 'might', 'could'], 'Una obligación (la ley) se expresa con "have to".'),
    q('a2-did', 'choice', 'Did you ___ the email?', ['send', 'sent', 'sending', 'sends'], 'Después de "did" el verbo va en forma base: "did you send".'),
    q('a2-going', 'choice', "I'm going ___ my grandmother this weekend.", ['to visit', 'visit', 'visiting', 'visited'], 'Para planes se usa "be going to" + verbo: "going to visit".'),
    q(
      'a2-read-meeting',
      'reading',
      'What time should you arrive for the meeting?',
      ['9:45', '8:15', '10:15', '8:30'],
      'La reunión empieza a las 10 y piden llegar 15 minutos antes: 9:45.',
      { passage: 'The office opens at 8:30, but the meeting starts at 10:00. Please arrive 15 minutes early.' },
    ),
    q(
      'a2-listen-report',
      'listen',
      `${LISTEN} Why can't the speaker come?`,
      ['They have to finish a report.', 'They are sick.', 'They have a meeting.', 'They are travelling.'],
      'Dice "I have to finish a report": tiene que terminar un informe.',
      { audio: "Sorry, I can't come tonight. I have to finish a report." },
    ),
    q('a2-listen-train', 'listen', `${LISTEN} When does the train leave?`, ['6:15', '6:45', '4:15', '5:45'], '"A quarter past six" significa las seis y cuarto: 6:15.', {
      audio: 'The train to Madrid leaves from platform four at a quarter past six.',
    }),
  ],
  b1: [
    q('b1-first-cond', 'choice', 'If it rains tomorrow, we ___ the trip.', ['will cancel', 'would cancel', 'cancelled', 'had cancelled'], 'Primer condicional: if + presente, will + verbo ("will cancel").'),
    q('b1-passive', 'choice', 'The bug ___ by the junior developer last week.', ['was fixed', 'fixed', 'has fixed', 'is fixing'], 'Voz pasiva en pasado: was/were + participio ("was fixed").'),
    q('b1-usedto', 'choice', "I'm not used to ___ up so early.", ['getting', 'get', 'got', 'have got'], 'Después de "be used to" va el verbo con -ing: "used to getting up".'),
    q('b1-reported', 'choice', 'She asked me where I ___.', ['lived', 'live', 'do I live', 'am I living'], 'En estilo indirecto el verbo retrocede al pasado y no se invierte: "where I lived".'),
    q('b1-presperfcont', 'choice', 'How long ___ you been learning English?', ['have', 'did', 'are', 'were'], 'Presente perfecto continuo: have/has + been + -ing ("have you been learning").'),
    q('b1-mustnt', 'choice', "You ___ smoke here. It's forbidden.", ["mustn't", "don't have to", "needn't", "wouldn't"], 'Una prohibición es "mustn\'t"; "don\'t have to" significa que no es necesario.'),
    q('b1-so', 'choice', 'The meeting was ___ boring that I almost fell asleep.', ['so', 'such', 'too', 'very'], '"So + adjetivo + that" (tan… que); "such" va con sustantivo (such a boring meeting).'),
    q('b1-putoff', 'choice', "Can we ___ the meeting until Friday? I'm busy on Thursday.", ['put off', 'put on', 'put up', 'put out'], '"Put off" significa aplazar o posponer.'),
    q(
      'b1-read-job',
      'reading',
      'What is required for this job?',
      ['Being able to work in English', 'Experience with automated testing', 'A university degree', 'Living near the office'],
      'El texto dice que la experiencia es un plus "but not required"; lo obligatorio ("must") es poder trabajar en inglés.',
      { passage: 'Our team is looking for a QA tester. Experience with automated testing is a plus, but not required. You must be able to work in English.' },
    ),
    q(
      'b1-listen-battery',
      'listen',
      `${LISTEN} Why didn't the speaker call?`,
      ['Their phone battery died.', 'They forgot.', "They didn't have the number.", 'They were busy.'],
      '"My phone ran out of battery" = se le acabó la batería al teléfono.',
      { audio: 'I was going to call you, but my phone ran out of battery.' },
    ),
    q(
      'b1-listen-cafe',
      'listen',
      `${LISTEN} Where are they meeting?`,
      ['At the café next to the station', 'At the café on Main Street', 'Inside the station', 'At the office'],
      'Dice "the café next to the station, not the one on Main Street": el café junto a la estación.',
      { audio: "We're meeting at the café next to the station, not the one on Main Street." },
    ),
  ],
  b2: [
    q('b2-third-cond', 'choice', 'If I ___ about the outage, I would have told you.', ['had known', 'knew', 'have known', 'would know'], 'Tercer condicional (pasado irreal): if + had + participio, would have + participio.'),
    q('b2-pastperf', 'choice', 'By the time we arrived, the demo ___.', ['had already started', 'has already started', 'already starts', 'is already started'], 'Algo anterior a otro momento pasado usa pasado perfecto: "had already started".'),
    q('b2-wish', 'choice', 'I wish I ___ more time to finish the project.', ['had', 'have', 'will have', 'am having'], '"I wish" + pasado simple expresa un deseo sobre el presente: "I wish I had".'),
    q('b2-passive-inf', 'choice', 'The server needs ___ before Monday.', ['to be updated', 'updating to', 'be updated', 'to update'], 'El servidor no se actualiza solo: pasiva con infinitivo, "needs to be updated".'),
    q('b2-despite', 'choice', '___ the bad weather, the event went ahead.', ['Despite', 'Although', 'However', 'Even'], '"Despite" va seguido de un sustantivo; "although" necesita una oración completa.'),
    q('b2-deny', 'choice', 'She denied ___ the files.', ['deleting', 'to delete', 'delete', 'to deleting'], 'El verbo "deny" va seguido de -ing: "denied deleting".'),
    q('b2-hightime', 'choice', "It's high time we ___ a decision.", ['made', 'make', 'will make', 'making'], '"It\'s high time" + pasado simple, aunque hable del presente: "we made".'),
    q('b2-gradually', 'choice', 'The new feature was rolled out ___ to avoid overloading the servers.', ['gradually', 'eventually', 'actually', 'hardly'], '"Gradually" = poco a poco. Ojo: "eventually" = finalmente y "actually" = en realidad.'),
    q(
      'b2-read-board',
      'reading',
      'Why was the board hesitant?',
      ['It was worried about long-term maintenance costs.', 'User engagement was low.', 'The pilot project failed.', 'There were not enough staff.'],
      'El texto dice que dudaban "citing concerns about long-term maintenance costs": por el costo de mantenimiento a largo plazo.',
      {
        passage:
          'Although the pilot project exceeded expectations in terms of user engagement, the board remained hesitant to fund a full rollout, citing concerns about long-term maintenance costs.',
      },
    ),
    q(
      'b2-listen-tested',
      'listen',
      `${LISTEN} What does the speaker mean?`,
      ['The update was not tested well, and now there are complaints.', 'The update was tested and nobody complained.', 'They will test the update next week.', 'Customers loved the update.'],
      '"Had we tested…" = "si hubiéramos probado…": no lo probaron bien y ahora hay quejas.',
      { audio: "Had we tested the update properly, we wouldn't be dealing with all these complaints now." },
    ),
    q(
      'b2-listen-keynote',
      'listen',
      `${LISTEN} What happened to the keynote?`,
      ['It was delayed by an hour.', 'It was cancelled.', 'It started an hour early.', 'It moved to another room.'],
      '"Pushed back an hour" = retrasado una hora.',
      { audio: "The keynote's been pushed back an hour, so we've got time to grab lunch first." },
    ),
  ],
  c1: [
    q('c1-notonly', 'choice', 'Not only ___ the deadline, but they also went over budget.', ['did they miss', 'they missed', 'they did miss', 'missed they'], 'Tras "Not only" al inicio se invierte sujeto y auxiliar: "did they miss".'),
    q('c1-hardly', 'choice', 'Hardly ___ the meeting started when the fire alarm went off.', ['had', 'has', 'did', 'was'], '"Hardly had… when…" (apenas había… cuando…) lleva inversión con pasado perfecto.'),
    q('c1-which', 'choice', 'The proposal was rejected, ___ came as no surprise to anyone.', ['which', 'what', 'that', 'it'], '"Which" puede referirse a toda la oración anterior; "that" no se usa tras coma.'),
    q('c1-rather', 'choice', "I'd rather you ___ my laptop without asking.", ["didn't use", "don't use", 'not use', "haven't used"], '"I\'d rather" + otra persona + pasado simple: "I\'d rather you didn\'t use".'),
    q('c1-draw', 'choice', 'The new policy has ___ a lot of criticism from employees.', ['drawn', 'made', 'done', 'taken'], 'La colocación es "draw criticism" (provocar críticas).'),
    q('c1-should', 'choice', 'Should you ___ any problems, contact support.', ['encounter', 'encountered', 'encountering', 'to encounter'], '"Should you…" es un condicional formal (= if you encounter); va con verbo base.'),
    q('c1-cleft', 'choice', 'It was the lack of testing, rather than the design, ___ caused the failure.', ['that', 'what', 'which it', 'who'], 'Oración enfática "It was X that…": se usa "that".'),
    q('c1-weighup', 'choice', 'We need to ___ the risks before we commit to this vendor.', ['weigh up', 'look up', 'bring up', 'make up'], '"Weigh up" = sopesar, evaluar con cuidado.'),
    q(
      'c1-read-vendor',
      'reading',
      'What does the report suggest?',
      ["The vendor is mainly responsible, although it doesn't say so directly.", 'The vendor is clearly not to blame.', 'The authors openly accuse the vendor.', 'Nobody knows who is responsible.'],
      '"Stops short of blaming… outright" = no culpa abiertamente, pero "leaves little doubt" = deja claro que cree que el proveedor es responsable.',
      {
        passage:
          'The report stops short of blaming the vendor outright, but its account of repeated missed deadlines leaves little doubt as to where the authors believe responsibility lies.',
      },
    ),
    q(
      'c1-listen-farcry',
      'listen',
      `${LISTEN} What is the speaker's view of the plan?`,
      ['It has some problems but is much better than expected.', 'It is a disaster.', 'It is perfect.', 'Nobody expected any problems.'],
      '"Isn\'t flawless" = no es perfecto; "a far cry from the disaster" = muy lejos del desastre que se esperaba.',
      { audio: "To be fair, the plan isn't flawless, but it's a far cry from the disaster everyone predicted." },
    ),
    q(
      'c1-listen-scrap',
      'listen',
      `${LISTEN} What does the speaker want?`,
      ['To slow the project down', 'To cancel the project', 'To speed the project up', 'To change the team'],
      'Dice que no quiere cancelarlo ("scrap… altogether"), solo que "we\'re rushing it": van demasiado rápido.',
      { audio: "I'm not saying we should scrap the project altogether; I just think we're rushing it." },
    ),
  ],
  c2: [
    q('c2-little', 'choice', 'Little ___ that the startup would one day be worth billions.', ['did they suspect', 'they suspected', 'they did suspect', 'suspected they'], '"Little" negativo al inicio de la frase exige inversión: "Little did they suspect".'),
    q('c2-wereit', 'choice', 'Were it not for her intervention, the merger ___ collapsed.', ['would have', 'will have', 'had', 'would'], '"Were it not for…" (si no fuera por…) + resultado en pasado: "would have collapsed".'),
    q('c2-green', 'choice', 'After months of delays, the project was finally ___.', ['given the green light', 'given the red light', 'given the cold shoulder', 'given the slip'], '"Give the green light" = aprobar, dar luz verde.'),
    q('c2-convoluted', 'choice', 'His explanation was so ___ that nobody could follow it.', ['convoluted', 'concise', 'lucid', 'candid'], '"Convoluted" = enrevesado. "Concise" y "lucid" significan lo contrario.'),
    q('c2-loath', 'choice', "She's ___ to admit she was wrong; she'd rather change the subject.", ['loath', 'loathe', 'keen', 'eager'], '"Loath to" (adjetivo) = reacio a. "Loathe" (verbo) = detestar.'),
    q('c2-holdwater', 'choice', "Her argument doesn't ___ water; the data contradicts it.", ['hold', 'keep', 'carry', 'take'], '"Not hold water" = no sostenerse, no ser convincente.'),
    q('c2-moot', 'choice', "It's a moot ___ whether the feature would have helped.", ['point', 'fact', 'case', 'matter'], '"A moot point" = un asunto discutible o que ya no importa.'),
    q('c2-lukewarm', 'choice', 'The proposal got a ___ reception: polite applause and no questions.', ['lukewarm', 'heated', 'glowing', 'rapturous'], '"Lukewarm" = tibio, poco entusiasta.'),
    q(
      'c2-read-postmortem',
      'reading',
      'What did the post-mortem show?',
      ['The design rested on assumptions that should have been rejected earlier.', 'The original design was proved right.', 'The review stage worked perfectly.', 'Nobody had made any assumptions.'],
      '"Far from vindicating" = lejos de dar la razón; "laid bare a litany of assumptions" = expuso muchas suposiciones que no debieron pasar la revisión.',
      {
        passage:
          'Far from vindicating the original design, the post-mortem laid bare a litany of assumptions that, in hindsight, ought never to have survived the review stage.',
      },
    ),
    q(
      'c2-listen-smacks',
      'listen',
      `${LISTEN} What does the speaker think?`,
      ['It is a product nobody really needs.', 'It solves a real problem well.', 'The problem is too hard to solve.', 'They are looking for a new solution.'],
      '"A solution in search of a problem" = una solución que no responde a ninguna necesidad real.',
      { audio: 'Frankly, the whole thing smacks of a solution in search of a problem.' },
    ),
    q(
      'c2-listen-knack',
      'listen',
      `${LISTEN} What is she good at?`,
      ['Talking diplomatically while avoiding promises', 'Making firm decisions quickly', 'Keeping every promise', 'Saying exactly what she thinks'],
      '"A knack for" = un don para; "without ever committing to anything" = sin comprometerse nunca a nada.',
      { audio: 'She has a knack for saying the right thing without ever committing to anything.' },
    ),
  ],
};

export const PLACEMENT_LEVELS: LevelId[] = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'];

export const BANK: Record<LevelId, PlacementQuestion[]> = Object.fromEntries(
  PLACEMENT_LEVELS.map((lv) => [lv, RAW[lv].map((x) => ({ ...x, level: lv }))]),
) as Record<LevelId, PlacementQuestion[]>;

/** Sentences the test can play aloud (so natural-voice audio is generated for them). */
export const placementSpeech = (): string[] => PLACEMENT_LEVELS.flatMap((lv) => BANK[lv].flatMap((x) => (x.audio ? [x.audio] : [])));
