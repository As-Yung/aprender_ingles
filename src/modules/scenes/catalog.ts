import type { LevelId } from '../../content/types';
import { analyzeScene, scoreScene, type SceneDifficulty, type SceneGenre, type SceneLine, type SceneStats } from './difficulty';
import { SCENES_BATCH2 } from './catalog-batch2';

/**
 * 🎬 Scene Practice catalogue.
 *
 * Every scene is an OFFICIAL clip uploaded by the studio, the TV network or a licensed clip channel
 * (Movieclips, Rotten Tomatoes TV…) that allows embedding. We play only a short excerpt of it
 * (`start` → `end`, usually 20–45 s) and keep only the few lines spoken in that excerpt, with their
 * times, so the learner can fill the gaps. Full subtitles or scripts are NEVER stored here.
 * Lines and times were checked against the clip's own English captions (scene research, 2026-12).
 *
 * The same ids, genres, difficulty and excerpt lengths are in supabase/migrations/*_scene_*.sql
 * (the server only scores scenes it knows). A test checks both lists match.
 */
export interface Phrase {
  /** Exactly as heard (must appear in one of the lines). */
  text: string;
  /** Meaning in plain English. */
  meaning: string;
  /** Spanish help. */
  es: string;
}

export interface Scene {
  id: string;
  /** Series or movie name. */
  show: string;
  /** What happens in the scene (English, short). */
  title: string;
  kind: 'series' | 'movie';
  year?: number;
  genre: SceneGenre;
  youtubeId: string;
  /** Channel that uploaded the clip (shown as credit). */
  channel: string;
  /** Excerpt, in seconds of the video. */
  start: number;
  end: number;
  lines: SceneLine[];
  phrases: Phrase[];
  /** 0 clear … 1 strong regional accent. */
  accent: number;
  /** 0 one voice at a time … 1 people talk over each other / loud background. */
  overlap: number;
  accentName?: string;
  tech?: boolean;
  note?: string;
}

const L = (t: number, text: string, who?: string): SceneLine => (who ? { t, text, who } : { t, text });
const P = (text: string, meaning: string, es: string): Phrase => ({ text, meaning, es });

const BATCH1: Scene[] = [
  // ---------------------------------------------------------------- animation
  {
    id: 'zootopia-sloth-dmv',
    show: 'Zootopia',
    title: 'The sloths at the DMV',
    kind: 'movie',
    year: 2016,
    genre: 'animation',
    youtubeId: '_e2duGWYwxg',
    channel: 'Freeform',
    start: 38.5,
    end: 94,
    accent: 0,
    overlap: 0.1,
    note: 'Flash the sloth talks… very… slowly. Perfect to start.',
    lines: [
      L(39, 'You said this was going to be quick.', 'Judy'),
      L(41, "What, are you saying that because he's a sloth, he can't be fast?", 'Nick'),
      L(44, 'I thought in Zootopia, anyone could be anything.', 'Nick'),
      L(47.5, 'Flash, Flash, 100-yard dash. Buddy, it’s nice to see ya.', 'Nick'),
      L(51, 'Nice to… see you… too.', 'Flash'),
      L(56, "Hey, Flash, I'd love you to meet my friend. Darling, I've forgotten your name.", 'Nick'),
      L(62, 'Officer Judy Hopps, ZPD. How are ya?', 'Judy'),
      L(65, 'I am… doing… just… as well… as… I can… be.', 'Flash'),
      L(77, 'Hang in there.', 'Nick'),
      L(87, 'Well, I was hoping you could run a plate for us.', 'Judy'),
      L(90.5, 'We are in a really big hurry.', 'Judy'),
    ],
    phrases: [
      P('Hang in there', "Don't give up, be patient", 'Aguanta, ten paciencia'),
      P('run a plate', "Check a car's license plate in the system", 'Buscar una placa de carro en el sistema'),
      P('in a really big hurry', 'With very little time', 'Con muchísimo afán'),
    ],
  },
  {
    id: 'toy-story-woody-meets-buzz',
    show: 'Toy Story',
    title: 'Woody meets Buzz Lightyear',
    kind: 'movie',
    year: 1995,
    genre: 'animation',
    youtubeId: 'g2IF5NG2vU4',
    channel: 'Disney Kids',
    start: 64.5,
    end: 101,
    accent: 0.05,
    overlap: 0.2,
    lines: [
      L(65, "Did I frighten you? Didn't mean to. Sorry.", 'Woody'),
      L(68, "Howdy. My name is Woody, and this is Andy's room.", 'Woody'),
      L(73, "That's all I wanted to say.", 'Woody'),
      L(75, 'And also, there has been a bit of a mix-up. This is my spot, see, the bed here.', 'Woody'),
      L(79.5, "Local law enforcement. It's about time you got here.", 'Buzz'),
      L(83, "I'm Buzz Lightyear, Space Ranger, Universe Protection Unit.", 'Buzz'),
      L(86.5, 'My ship has crash-landed here by mistake.', 'Buzz'),
      L(89, 'Yes, it is a mistake, because you see, the bed here is my spot.', 'Woody'),
      L(92.5, 'I need to repair my turbo boosters.', 'Buzz'),
      L(94.5, 'Do people still use fossil fuels, or have you discovered crystallic fusion?', 'Buzz'),
    ],
    phrases: [
      P('a bit of a mix-up', 'A small confusion', 'Una pequeña confusión'),
      P("It's about time", 'Finally! You are late', '¡Ya era hora!'),
      P('crash-landed', 'Landed by accident, hitting the ground', 'Aterrizó de emergencia, se estrelló'),
    ],
  },
  {
    id: 'shrek-muffin-man',
    show: 'Shrek',
    title: 'Do you know the Muffin Man?',
    kind: 'movie',
    year: 2001,
    genre: 'animation',
    youtubeId: 'mFl8nzZuExE',
    channel: 'Movieclips',
    start: 28.5,
    end: 60.5,
    accent: 0.15,
    overlap: 0.25,
    note: 'Lord Farquaad questions the Gingerbread Man. Short, repeated lines.',
    lines: [
      L(29, "I've tried to be fair to you creatures.", 'Farquaad'),
      L(32, 'Now my patience has reached its end! Tell me or I’ll…', 'Farquaad'),
      L(36, 'No! Not the buttons! Not my gumdrop buttons!', 'Gingy'),
      L(39.5, "All right then. Who's hiding them?", 'Farquaad'),
      L(42, "Okay, I'll tell you.", 'Gingy'),
      L(44, 'Do you know the Muffin Man?', 'Gingy'),
      L(46, 'The Muffin Man?', 'Farquaad'),
      L(47.5, 'The Muffin Man!', 'Gingy'),
      L(49, 'Yes, I know the Muffin Man, who lives on Drury Lane?', 'Farquaad'),
      L(52.5, "Well, she's married to the Muffin Man.", 'Gingy'),
      L(55.5, 'The Muffin Man?', 'Farquaad'),
      L(57, 'The Muffin Man!', 'Gingy'),
    ],
    phrases: [
      P('my patience has reached its end', "I can't wait or tolerate any more", 'Se me acabó la paciencia'),
      P("Who's hiding them?", 'Who is keeping them secret?', '¿Quién los esconde?'),
    ],
  },
  // ---------------------------------------------------------------- sitcom
  {
    id: 'friends-reinforcements',
    show: 'Friends',
    title: 'Ross gets help to move his couch',
    kind: 'series',
    year: 1999,
    genre: 'sitcom',
    youtubeId: '8w3wmQAMoxQ',
    channel: 'TBS',
    start: 6.5,
    end: 29,
    accent: 0,
    overlap: 0.35,
    note: 'The famous "Pivot!" episode. Fast jokes and a laugh track.',
    lines: [
      L(7, 'Ross, I brought reinforcements.'),
      L(9.5, 'Oh, great! What, you brought Joey?'),
      L(11.5, 'Well, I brought the next best thing.'),
      L(14, 'Hey, Chandler. You brought Chandler?'),
      L(16.5, 'The next best thing would be Monica.'),
      L(18.5, "You know, I wouldn't be offended…"),
      L(21, 'But Monica is freakishly strong!'),
      L(24, "So, all right, look. I drew a sketch of how we're going to do it."),
    ],
    phrases: [
      P('reinforcements', 'Extra people who come to help', 'Refuerzos'),
      P('the next best thing', 'The second-best option', 'Lo segundo mejor'),
      P('freakishly strong', 'Surprisingly, unusually strong', 'Fuerte de una forma rarísima'),
    ],
  },
  {
    id: 'office-it-guy',
    show: 'The Office',
    title: 'Nobody knows the IT guy’s name',
    kind: 'series',
    genre: 'sitcom',
    youtubeId: 'RFQRM1B2AKA',
    channel: 'The Office',
    start: 11,
    end: 48,
    accent: 0,
    overlap: 0.45,
    tech: true,
    note: 'Office slang and sarcasm. Several people talk at once.',
    lines: [
      L(11.5, 'Hey, guys. Sorry to interrupt. I just want to say goodbye to everyone.', 'Nick'),
      L(16, "Through Teach for America, I'm gonna go down to Detroit and teach inner-city kids about computers.", 'Nick'),
      L(21, "Oh, yeah, it's just that my friends are in the car waiting, so I thought I would…", 'Nick'),
      L(25, "Fellas, what's this guy's name again?"),
      L(27, "I don't know. Is it Shadow or Garth? It's something weird."),
      L(30, 'My name is Nick.', 'Nick'),
      L(32, "Okay, well, Nick, we're in a meeting."),
      L(35, "Okay, look, I get it, people. I'm the lame IT guy and everybody hates me.", 'Nick'),
      L(38.5, "Hey, listen, man, you can't take it personally."),
      L(41.5, '"Man"? I just said my name just now. Did you forget it already?', 'Nick'),
      L(46, 'No… sport.'),
    ],
    phrases: [
      P('Sorry to interrupt', 'Polite way to start talking when others are busy', 'Perdón la interrupción'),
      P('the lame IT guy', 'The boring computer-support person', 'El aburrido de sistemas'),
      P("take it personally", 'Feel offended, as if it were about you', 'Tomárselo personal'),
    ],
  },
  {
    id: 'it-crowd-the-internet',
    show: 'The IT Crowd',
    title: 'Moss and Roy give Jen “the internet”',
    kind: 'series',
    year: 2008,
    genre: 'sitcom',
    youtubeId: 'iDbyYGrswtg',
    channel: 'The IT Crowd',
    start: 11.5,
    end: 55,
    accent: 0.5,
    accentName: 'British & Irish',
    overlap: 0.1,
    tech: true,
    note: 'The IT team convinces their boss that a little black box is the whole internet.',
    lines: [
      L(12, 'This, Jen, is the internet.'),
      L(17, 'What?', 'Jen'),
      L(18, "That's right. This is the internet."),
      L(21.5, 'The whole internet?', 'Jen'),
      L(29, "It's so small.", 'Jen'),
      L(31, "That's one of the surprising things about it."),
      L(34, "Hang on, it doesn't have any wires or anything.", 'Jen'),
      L(38.5, "It's wireless."),
      L(41, "Oh, yes, everything's wireless nowadays, isn't it?", 'Jen'),
      L(44, 'So I can really use it in my speech? What if someone needs it?', 'Jen'),
      L(48, "Oh, no, no, people will still be able to go online and everything. It'll still work."),
      L(53, 'Oh, good.', 'Jen'),
    ],
    phrases: [
      P('go online', 'Connect to the internet', 'Conectarse a internet'),
      P("everything's wireless nowadays", 'Today almost nothing needs cables', 'Hoy en día todo es inalámbrico'),
      P('Hang on', 'Wait a moment', 'Espera un momento'),
    ],
  },
  {
    id: 'modern-family-payback',
    show: 'Modern Family',
    title: 'Phil gets his payback',
    kind: 'series',
    genre: 'sitcom',
    youtubeId: 'wyPBi9WlhvA',
    channel: 'ABC',
    start: 12.5,
    end: 45.5,
    accent: 0.05,
    overlap: 0.4,
    lines: [
      L(13, 'I guess the answer is nothing. Nothing separates us from animals.'),
      L(16.5, 'Grow up, Manny. Human beings are basically terrible.'),
      L(21, 'There he is. Mr. Full-of-Garbage.', 'Phil'),
      L(23.5, 'What are you doing?'),
      L(25, 'Payback, for turning a bunch of innocent kids into cynics by preying on my good nature and pretending you know me.', 'Phil'),
      L(31, 'Yeah, Phil. Dr. Monty Lemon. I delivered Luke.'),
      L(36, 'Dr. Monty Lemon was thinner, had more hair, and was a good 15 years younger than you.', 'Phil'),
      L(42, "Oh, yeah. You're in my baby photos.", 'Phil'),
    ],
    phrases: [
      P('payback', 'Revenge for something someone did to you', 'Desquite, venganza'),
      P('preying on my good nature', 'Taking advantage of my kindness', 'Aprovecharte de mi buena fe'),
      P('a good 15 years younger', 'At least 15 years younger', 'Por lo menos 15 años más joven'),
    ],
  },
  // ---------------------------------------------------------------- comedy
  {
    id: 'mean-girls-fetch',
    show: 'Mean Girls',
    title: 'Meeting the Plastics: “so fetch”',
    kind: 'movie',
    year: 2004,
    genre: 'comedy',
    youtubeId: 're5veV2F7eY',
    channel: 'Movieclips',
    start: 23.5,
    end: 47,
    accent: 0,
    overlap: 0.5,
    note: 'Teen slang, fast and with lots of "like".',
    lines: [
      L(24, "But you're, like, really pretty.", 'Regina'),
      L(26, 'Thank you.', 'Cady'),
      L(27, 'So you agree? You think you’re really pretty?', 'Regina'),
      L(30, "Oh, I don't know…", 'Cady'),
      L(31.5, 'Oh my God, I love your bracelet. Where did you get it?', 'Gretchen'),
      L(34.5, 'Oh, my mom made it for me.', 'Cady'),
      L(36, "It's adorable. Oh, it's so fetch.", 'Gretchen'),
      L(39, 'What is "fetch"?', 'Regina'),
      L(40.5, "Oh, it's, like, slang. From England.", 'Gretchen'),
      L(43, "So if you're from Africa… why are you white?", 'Karen'),
    ],
    phrases: [
      P('so fetch', '(Invented slang) very cool', 'Buenísimo (jerga inventada)'),
      P('like', 'Filler word in casual speech', 'O sea / como que (muletilla)'),
    ],
  },
  {
    id: 'devil-wears-prada-cerulean',
    show: 'The Devil Wears Prada',
    title: 'Miranda explains the blue sweater',
    kind: 'movie',
    year: 2006,
    genre: 'comedy',
    youtubeId: 'Ja2fgquYTCg',
    channel: 'Movieclips',
    start: 27.5,
    end: 62,
    accent: 0.05,
    overlap: 0.1,
    note: 'Calm voice, but long sentences and fashion vocabulary.',
    lines: [
      L(28, "You know, I'm still learning about all this stuff and, uh…", 'Andy'),
      L(33, 'This… stuff?', 'Miranda'),
      L(35, 'Oh, okay. I see. You think this has nothing to do with you.', 'Miranda'),
      L(41, "You go to your closet and you select, I don't know, that lumpy blue sweater, for instance,", 'Miranda'),
      L(48, "because you're trying to tell the world that you take yourself too seriously to care about what you put on your back.", 'Miranda'),
      L(55, "But what you don't know is that that sweater is not just blue. It's not turquoise. It's not lapis. It's actually cerulean.", 'Miranda'),
    ],
    phrases: [
      P('has nothing to do with you', 'Is not related to you', 'No tiene nada que ver contigo'),
      P('take yourself too seriously', 'Act too important or too serious', 'Tomarte demasiado en serio'),
      P('for instance', 'For example', 'Por ejemplo'),
    ],
  },
  // ---------------------------------------------------------------- drama
  {
    id: 'forrest-gump-chocolates',
    show: 'Forrest Gump',
    title: 'Life is like a box of chocolates',
    kind: 'movie',
    year: 1994,
    genre: 'drama',
    youtubeId: 'm6rXRAmaQiE',
    channel: 'Movieclips',
    start: 36.5,
    end: 89,
    accent: 0.35,
    accentName: 'Southern US',
    overlap: 0,
    note: 'Slow and emotional, with a soft Southern accent.',
    lines: [
      L(37, "Now, don't you be afraid, sweetheart.", 'Mama'),
      L(42, "Death is just a part of life. Something we're all destined to do.", 'Mama'),
      L(49, "I didn't know it, but I was destined to be your mama. I did the best I could.", 'Mama'),
      L(58, 'You did good, Mama.', 'Forrest'),
      L(61, 'Well, I happen to believe you make your own destiny.', 'Mama'),
      L(65.5, 'You have to do the best with what God gave you.', 'Mama'),
      L(70, "What's my destiny, Mama?", 'Forrest'),
      L(76, "You're gonna have to figure that out for yourself.", 'Mama'),
      L(80, 'Life is a box of chocolates, Forrest.', 'Mama'),
      L(84, "You never know what you're gonna get.", 'Mama'),
    ],
    phrases: [
      P('make your own destiny', 'Your choices decide your future', 'Forjar tu propio destino'),
      P('figure that out for yourself', 'Find the answer on your own', 'Descubrirlo por ti mismo'),
      P("You never know what you're gonna get", 'Life is full of surprises', 'Nunca sabes qué te va a tocar'),
    ],
  },
  {
    id: 'apollo-13-houston',
    show: 'Apollo 13',
    title: '“Houston, we have a problem”',
    kind: 'movie',
    year: 1995,
    genre: 'drama',
    youtubeId: 'C3J1AO9z0tA',
    channel: 'Movieclips',
    start: 65.5,
    end: 89,
    accent: 0.1,
    overlap: 0.6,
    tech: true,
    note: 'Radio voices, alarms and engineering words.',
    lines: [
      L(66, "Hey, we've got a problem here."),
      L(68.5, 'What did you do?'),
      L(70, 'Nothing. I stirred the tanks.'),
      L(73.5, 'This is Houston. Say again, please.', 'Houston'),
      L(79.5, 'Houston, we have a problem.', 'Jim'),
      L(82, 'We have a main bus B undervolt.', 'Jim'),
      L(85, "We've got a lot of thruster activity here, Houston."),
    ],
    phrases: [
      P('Say again', "Radio language for 'please repeat'", 'Repita, por favor (lenguaje de radio)'),
      P('undervolt', 'Voltage lower than it should be', 'Bajo voltaje'),
      P('we have a problem', 'Something is going wrong', 'Tenemos un problema'),
    ],
  },
  {
    id: 'social-network-breakup',
    show: 'The Social Network',
    title: 'Erica breaks up with Mark',
    kind: 'movie',
    year: 2010,
    genre: 'drama',
    youtubeId: 'VlSkPA60ujQ',
    channel: 'Movieclips',
    start: 126,
    end: 158.5,
    accent: 0,
    overlap: 0.55,
    tech: true,
    note: 'Famous for its super fast dialogue: they almost never pause.',
    lines: [
      L(126.5, "I'm sorry you're not sufficiently impressed with my education.", 'Mark'),
      L(131, "And I'm sorry I don't have a rowboat, so we're even.", 'Erica'),
      L(134, 'I think we should just be friends.', 'Erica'),
      L(136, "I don't want friends.", 'Mark'),
      L(137.5, 'I was just being polite. I have no intention of being friends with you.', 'Erica'),
      L(140, "I'm under some pressure right now with my OS class, and if we could just order some food, I think we should…", 'Mark'),
      L(144.5, 'Okay, you are probably going to be a very successful computer person.', 'Erica'),
      L(148, "You're going to go through life thinking that girls don't like you because you're a nerd.", 'Erica'),
      L(152.5, "And I want you to know, from the bottom of my heart, that that won't be true.", 'Erica'),
    ],
    phrases: [
      P("we're even", "Neither of us owes the other anything", 'Estamos a mano'),
      P('under some pressure', 'Stressed because of many demands', 'Bajo presión'),
      P('from the bottom of my heart', 'Very sincerely', 'De todo corazón'),
    ],
  },
  // ---------------------------------------------------------------- sci-fi
  {
    id: 'matrix-red-pill',
    show: 'The Matrix',
    title: 'Blue pill or red pill?',
    kind: 'movie',
    year: 1999,
    genre: 'scifi',
    youtubeId: 'zE7PKRjrid4',
    channel: 'Movieclips',
    start: 79.5,
    end: 117,
    accent: 0.1,
    overlap: 0,
    tech: true,
    note: 'Morpheus speaks slowly and clearly, with long pauses.',
    lines: [
      L(80, 'This is your last chance.', 'Morpheus'),
      L(83, 'After this, there is no turning back.', 'Morpheus'),
      L(86, 'You take the blue pill, the story ends.', 'Morpheus'),
      L(89, 'You wake up in your bed and believe whatever you want to believe.', 'Morpheus'),
      L(93, 'You take the red pill, you stay in Wonderland,', 'Morpheus'),
      L(97, 'and I show you how deep the rabbit hole goes.', 'Morpheus'),
      L(109, "Remember: all I'm offering is the truth. Nothing more.", 'Morpheus'),
    ],
    phrases: [
      P('no turning back', "You can't change your decision later", 'No hay vuelta atrás'),
      P('how deep the rabbit hole goes', 'How strange and complicated things really are', 'Qué tan profundo es el asunto'),
    ],
  },
  {
    id: 'back-to-the-future-gigawatts',
    show: 'Back to the Future',
    title: '1.21 gigawatts!',
    kind: 'movie',
    year: 1985,
    genre: 'scifi',
    youtubeId: 'BDuZqYeNiOA',
    channel: 'Movieclips',
    start: 67.5,
    end: 90,
    accent: 0,
    overlap: 0.2,
    tech: true,
    lines: [
      L(68, 'How could I have been so careless?', 'Doc'),
      L(70, '1.21 gigawatts! Great Scott!', 'Doc'),
      L(73.5, "How am I gonna generate that kind of power? It can't be done, it can't!", 'Doc'),
      L(77, 'Doc, all we need is a little plutonium.', 'Marty'),
      L(79.5, "I'm sure that in 1985, plutonium is available in every corner drugstore,", 'Doc'),
      L(83.5, "but in 1955, it's a little hard to come by.", 'Doc'),
      L(86, "Marty, I'm sorry, but I'm afraid you're stuck here.", 'Doc'),
    ],
    phrases: [
      P('Great Scott!', 'Old-fashioned expression of surprise', '¡Santo cielo!'),
      P('hard to come by', 'Difficult to find or get', 'Difícil de conseguir'),
      P("you're stuck here", "You can't leave this place", 'Estás atrapado aquí'),
    ],
  },
  {
    id: 'stranger-things-dinner',
    show: 'Stranger Things',
    title: 'Dinner at the Wheelers',
    kind: 'series',
    year: 2016,
    genre: 'scifi',
    youtubeId: 'FYzmCZ1WkvM',
    channel: 'Stranger Things (Netflix)',
    start: 8.5,
    end: 58,
    accent: 0,
    overlap: 0.3,
    lines: [
      L(9, 'Something wrong with the meatloaf?', 'Mom'),
      L(11.5, "Oh, no, I had two bologna sandwiches for lunch. I don't know why.", 'Nancy'),
      L(18, "Me too. It's delicious, Mommy."),
      L(21, 'Thank you, sweetie. ', 'Mom'),
      L(22.5, "So, there's this… special assembly thing tonight… for Will at the school field.", 'Nancy'),
      L(29, "Barb's driving.", 'Nancy'),
      L(30.5, 'Why am I just hearing about this?', 'Mom'),
      L(32.5, 'I thought you knew.', 'Nancy'),
      L(35, "I told you, I don't want you out after dark until Will is found.", 'Mom'),
      L(40, "I know, I know, but it'd be super weird if I'm not there. I mean, everyone's going.", 'Nancy'),
      L(47, 'Just… be back by 10:00.', 'Mom'),
      L(49.5, "Why don't you take the boys, too?", 'Mom'),
      L(53, "Don't you think you should be there?", 'Nancy'),
    ],
    phrases: [
      P('out after dark', 'Outside when it is already night', 'Afuera cuando ya está oscuro'),
      P('super weird', 'Very strange (informal)', 'Rarísimo'),
      P('be back by 10:00', 'Return home no later than 10', 'Vuelve a más tardar a las 10'),
    ],
  },
  {
    id: 'ex-machina-cell-phones',
    show: 'Ex Machina',
    title: 'How the AI learned faces',
    kind: 'movie',
    year: 2015,
    genre: 'scifi',
    youtubeId: 'ruOXWHbyfjo',
    channel: 'Movieclips',
    start: 46.5,
    end: 84,
    accent: 0.1,
    overlap: 0.1,
    tech: true,
    note: 'A tech CEO explains how he trained his AI. Lots of tech vocabulary.',
    lines: [
      L(47, "I don't know how you did any of this.", 'Caleb'),
      L(49.5, 'Every cell phone, just about, has a microphone, camera, and a means to transmit data.', 'Nathan'),
      L(58, 'So I turned on every microphone and camera across the entire planet and redirected the data through Blue Book.', 'Nathan'),
      L(67, 'Boom. Limitless resource of vocal and facial interaction.', 'Nathan'),
      L(71.5, "You hacked the world's cell phones?", 'Caleb'),
      L(73.5, 'Yeah. And all the manufacturers knew I was doing it, too.', 'Nathan'),
      L(79, "But they couldn't accuse me without admitting they were doing it themselves.", 'Nathan'),
    ],
    phrases: [
      P('a means to transmit data', 'A way to send information', 'Un medio para transmitir datos'),
      P('redirected the data', 'Sent the information somewhere else', 'Redirigí los datos'),
      P('just about', 'Almost', 'Casi'),
    ],
  },
  {
    id: 'doctor-who-downloading-the-internet',
    show: 'Doctor Who',
    title: 'The last Dalek downloads the internet',
    kind: 'series',
    year: 2005,
    genre: 'scifi',
    youtubeId: '9bDGH3dKo90',
    channel: 'Doctor Who',
    start: 25.5,
    end: 59,
    accent: 0.5,
    accentName: 'Northern English',
    overlap: 0.2,
    tech: true,
    note: 'A robot voice and a strong Northern English accent.',
    lines: [
      L(26, "What's your next trick?", 'Doctor'),
      L(28, 'I have been searching for the Daleks.', 'Dalek'),
      L(31, 'Yeah, I saw. Downloading the internet. What did you find?', 'Doctor'),
      L(37, 'I scanned your satellites and radio telescopes.', 'Dalek'),
      L(42, 'And?', 'Doctor'),
      L(43, 'Nothing. Where shall I get my orders now?', 'Dalek'),
      L(47.5, "You're just a soldier without commands.", 'Doctor'),
      L(51, 'Then I shall follow the Primary Order: the Dalek instinct to destroy, to conquer!', 'Dalek'),
    ],
    phrases: [
      P("What's your next trick?", 'What will you do next? (a bit sarcastic)', '¿Y ahora qué vas a hacer?'),
      P('without commands', 'With nobody giving orders', 'Sin órdenes'),
    ],
  },
  // ---------------------------------------------------------------- thriller
  {
    id: 'wargames-shall-we-play',
    show: 'WarGames',
    title: '“Shall we play a game?”',
    kind: 'movie',
    year: 1983,
    genre: 'thriller',
    youtubeId: 'KXzNo0vR_dU',
    channel: 'Movieclips',
    start: 46.5,
    end: 89,
    accent: 0,
    overlap: 0.2,
    tech: true,
    note: 'A teenager talks to a military computer. Classic hacker movie.',
    lines: [
      L(47, 'People sometimes make mistakes.', 'Computer'),
      L(49.5, 'Yes, they do.'),
      L(51.5, 'How can it talk?'),
      L(55, "It's not a real voice."),
      L(56.5, 'This box just interprets signals from the computer and turns them into sound.'),
      L(61.5, 'Shall we play a game?', 'Computer'),
      L(70, 'How about Global Thermonuclear War?'),
      L(77, "Wouldn't you prefer a good game of chess?", 'Computer'),
      L(82, "Later. Let's play Global Thermonuclear War."),
      L(86.5, 'Fine.', 'Computer'),
    ],
    phrases: [
      P('Shall we play a game?', "Formal way to say 'Do you want to play?'", '¿Jugamos? (formal)'),
      P('turns them into sound', 'Converts them to audio', 'Los convierte en sonido'),
      P("Wouldn't you prefer…?", 'Polite way to suggest another option', '¿No preferirías…?'),
    ],
  },
  {
    id: 'hackers-hack-the-gibson',
    show: 'Hackers',
    title: 'A virus attacks the Gibson',
    kind: 'movie',
    year: 1995,
    genre: 'thriller',
    youtubeId: 'Bmz67ErIRa4',
    channel: 'Movieclips',
    start: 4.5,
    end: 46,
    accent: 0.1,
    overlap: 0.7,
    tech: true,
    note: 'Everyone shouts at once, with loud music. Expert ears only!',
    lines: [
      L(5, "There's a new virus in the database."),
      L(7, "What's happening?"),
      L(8, "It's replicating, eating up memory."),
      L(9.5, 'What do I do?'),
      L(10.5, 'Type "cookie", you idiot!'),
      L(17.5, 'We have a Zero bug attacking all our login and overlay files.'),
      L(21, 'Run antivirus. Give me a systems display, now!'),
      L(34, 'A rabbit is in the administration system.'),
      L(38, 'Rabbit? Flu shot? Someone talk to me.'),
      L(40.5, 'A rabbit replicates till it overloads a file, then it spreads like cancer.'),
    ],
    phrases: [
      P('eating up memory', 'Using more and more RAM', 'Consumiendo memoria'),
      P('Someone talk to me', "Tell me what's happening, now!", '¡Que alguien me explique!'),
      P('spreads like cancer', 'Grows and moves everywhere very fast', 'Se propaga como un cáncer'),
    ],
  },
  {
    id: 'mr-robot-ctf',
    show: 'Mr. Robot',
    title: 'Elliot solves a hacking tournament',
    kind: 'series',
    genre: 'thriller',
    youtubeId: '6MrQ-mN8HM8',
    channel: 'Mr. Robot',
    start: 133.5,
    end: 169,
    accent: 0.1,
    overlap: 0.4,
    tech: true,
    note: 'Real cybersecurity vocabulary, spoken fast and quietly.',
    lines: [
      L(134, 'They let you save and load your game, restoring all the mines you found and all the cells you cleared.'),
      L(139.5, "That's the weakness."),
      L(141, 'The game trusts whatever data you give it to recreate the board.'),
      L(144.5, 'Poison the data, you can make it run whatever code you want.'),
      L(149, "We already thought about that. It won't work."),
      L(151.5, "There's a server-side key used to verify the game saves."),
      L(154, 'Without it, you just get a checksum error.'),
      L(156, 'Which is why you play the game until you find the mines first.'),
      L(159.5, 'Once you know the full board, you can derive the key.'),
      L(162, 'And you already spotted the code injection vuln in the save handler function, right?'),
      L(167, 'I never thought of that.'),
    ],
    phrases: [
      P('Poison the data', 'Feed false data on purpose', 'Envenenar (manipular) los datos'),
      P('checksum error', 'The file failed its integrity check', 'Error de suma de verificación'),
      P('code injection vuln', 'A weakness that lets an attacker run their own code', 'Vulnerabilidad de inyección de código'),
    ],
  },
  {
    id: 'sherlock-pub-deduction',
    show: 'Sherlock',
    title: 'Sherlock reads two strangers in a pub',
    kind: 'series',
    year: 2012,
    genre: 'thriller',
    youtubeId: '0aZOOcTt0E4',
    channel: 'Sherlock (BBC)',
    start: 142,
    end: 174,
    accent: 0.45,
    accentName: 'British',
    overlap: 0.35,
    note: 'Sherlock talks incredibly fast with British vocabulary. The final boss!',
    lines: [
      L(142.5, 'How about them? The sentimental widow and her son, the unemployed fisherman.', 'John'),
      L(147, "The answer's yes. She's got a West Highland terrier called Whisky.", 'Sherlock'),
      L(152, 'Not exactly what we’re looking for.', 'John'),
      L(155, "Look at the jumper he's wearing. Hardly worn.", 'Sherlock'),
      L(158, "Clearly he's uncomfortable in it.", 'Sherlock'),
      L(160, "Maybe it's because of the material.", 'John'),
      L(161.5, 'More likely the hideous pattern. Suggests a present, probably Christmas.', 'Sherlock'),
      L(165.5, 'So he wants into his mother’s good books. Why? Almost certainly money.', 'Sherlock'),
      L(169.5, "He's treating her to a meal, but his own portion is small.", 'Sherlock'),
    ],
    phrases: [
      P('jumper', 'British word for sweater', 'Suéter (inglés británico)'),
      P("his mother's good books", "A position where his mother approves of him", 'Tener a su mamá contenta con él'),
      P('treating her to a meal', 'Paying for her food', 'Invitarla a comer'),
    ],
  },
];

/** All scenes: the hand-picked first batch, then batch 2 (catalog-batch2.ts). */
export const SCENES: Scene[] = [...BATCH1, ...SCENES_BATCH2];

export const findScene = (id: string | undefined) => SCENES.find((s) => s.id === id);
export const sceneLength = (s: Scene) => Math.round(s.end - s.start);

const statCache = new Map<string, SceneStats>();
export function sceneStats(s: Scene): SceneStats {
  // "libre" = the learner's own video: it changes, so it is never cached.
  if (s.id === 'libre') return analyzeScene(s.lines, s.end);
  let st = statCache.get(s.id);
  if (!st) {
    st = analyzeScene(s.lines, s.end);
    statCache.set(s.id, st);
  }
  return st;
}

const cache = new Map<string, SceneDifficulty>();
export function sceneDifficulty(s: Scene): SceneDifficulty {
  if (s.id === 'libre') return scoreScene(sceneStats(s), s.genre, { accent: s.accent, overlap: s.overlap, idioms: s.phrases.length });
  let d = cache.get(s.id);
  if (!d) {
    d = scoreScene(sceneStats(s), s.genre, { accent: s.accent, overlap: s.overlap, idioms: s.phrases.length });
    cache.set(s.id, d);
  }
  return d;
}

const ORDER: LevelId[] = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'];
/** Scenes that fit a learner level: from two levels below up to one level above. */
export function fitsLevel(s: Scene, level: LevelId): boolean {
  const diff = ORDER.indexOf(sceneDifficulty(s).level) - ORDER.indexOf(level);
  return diff <= 1 && diff >= -2;
}
