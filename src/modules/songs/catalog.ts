import type { LevelId } from '../../content/types';
import { scoreDifficulty, type Difficulty, type Genre, type LyricStats } from './difficulty';

/**
 * Curated starter catalogue. Each song has:
 *   - youtubeId: an official upload (artist channel / label / "Topic") that allows embedding
 *   - lrclibId: the LRCLIB synced-lyrics record whose length matches that exact video,
 *     so the lyrics stay in sync. Lyrics are NEVER stored here: they're fetched from LRCLIB.
 *   - stats: measured from those synced lyrics with `analyzeLyrics` (2026-12-14).
 *   - clarity (optional): 0 = crystal clear … 1 = very hard to hear (vocoder, shouting, mumbling).
 *     If absent, the genre's typical value is used.
 * The same ids, genres and durations are in supabase/migrations/20261214000000_song_practice.sql
 * (the server only scores songs it knows). A test checks both lists match.
 */
export interface Song {
  id: string;
  title: string;
  artist: string;
  genre: Genre;
  youtubeId: string;
  lrclibId: number;
  /** Seconds (from the LRCLIB record, ≈ video length). */
  duration: number;
  explicit?: boolean;
  /** Tech / IoT flavoured lyrics (bonus vocabulary). */
  tech?: boolean;
  clarity?: number;
  /** Short note on why it's easy or hard (English). */
  note?: string;
  stats: Omit<LyricStats, 'totalWords'> & { totalWords: number };
}

type Row = [
  id: string,
  title: string,
  artist: string,
  genre: Genre,
  youtubeId: string,
  lrclibId: number,
  duration: number,
  stats: [wps: number, peakWps: number, rareShare: number, uniqueRatio: number, slangPer100: number, totalWords: number],
  extra?: Partial<Pick<Song, 'explicit' | 'tech' | 'clarity' | 'note'>>,
];

const ROWS: Row[] = [
  ['adele-someone-like-you', 'Someone Like You', 'Adele', 'ballad', 'hLQl3WQQoQ0', 15850, 285, [1.43, 2.87, 0.13, 0.35, 0.3, 335], { clarity: 0.1 }],
  ['ed-sheeran-perfect', 'Perfect', 'Ed Sheeran', 'ballad', '2Vv-BfVoq4g', 36141804, 282, [1.28, 1.82, 0.17, 0.41, 0.3, 289]],
  ['john-legend-all-of-me', 'All of Me', 'John Legend', 'ballad', '450p7goxZqg', 34495645, 308, [1.34, 1.91, 0.2, 0.28, 2.1, 341]],
  ['lewis-capaldi-someone-you-loved', 'Someone You Loved', 'Lewis Capaldi', 'ballad', 'zABLecsR5UE', 35605868, 186, [2.04, 2.57, 0.11, 0.27, 2.2, 323]],
  ['beatles-let-it-be', 'Let It Be', 'The Beatles', 'ballad', 'CGj85pVzRJs', 37876761, 243, [1.54, 2.1, 0.1, 0.24, 0, 267]],
  ['john-lennon-imagine', 'Imagine', 'John Lennon', 'ballad', 'rAn-AWXtHv0', 28211123, 187, [0.95, 1.4, 0.15, 0.47, 0, 129], { clarity: 0 }],
  ['coldplay-fix-you', 'Fix You', 'Coldplay', 'ballad', 'k4V3Mo61fJM', 13635, 295, [1.06, 1.4, 0.21, 0.38, 0, 176], { clarity: 0.15 }],
  ['coldplay-yellow', 'Yellow', 'Coldplay', 'pop', 'yKNxeF4KMsY', 25411812, 272, [1.17, 1.63, 0.13, 0.27, 0.5, 204], { clarity: 0.15 }],
  ['bruno-mars-count-on-me', 'Count on Me', 'Bruno Mars', 'folk', '6k8cpUkKK4c', 7528291, 193, [1.63, 2.36, 0.11, 0.27, 2, 297], { clarity: 0 }],
  ['vance-joy-riptide', 'Riptide', 'Vance Joy', 'folk', 'TL_oroU9eN8', 12857570, 204, [2, 3.42, 0.24, 0.28, 6.3, 364], { clarity: 0.3 }],
  ['passenger-let-her-go', 'Let Her Go', 'Passenger', 'folk', 'RBumgq5yVrA', 952655, 253, [2.01, 2.92, 0.05, 0.18, 1, 406]],
  ['lumineers-ho-hey', 'Ho Hey', 'The Lumineers', 'folk', 'zvCBSSwgtg4', 1006781, 161, [1.59, 3.01, 0.09, 0.35, 4.2, 215]],
  ['ed-sheeran-shape-of-you', 'Shape of You', 'Ed Sheeran', 'pop', '_dK2tDK9grQ', 1250, 234, [3.19, 4.58, 0.18, 0.2, 0, 694], { note: 'Fast, almost rapped verses.' }],
  ['onerepublic-counting-stars', 'Counting Stars', 'OneRepublic', 'pop', 'hT_nvWreIhg', 19108690, 283, [2.37, 4.19, 0.14, 0.17, 1.6, 557]],
  ['coldplay-viva-la-vida', 'Viva La Vida', 'Coldplay', 'pop', 'dvgZkm1xWPE', 16164, 242, [1.84, 2.62, 0.34, 0.44, 0, 284], { note: 'Clear voice but literary vocabulary (kings, missionaries…).' }],
  ['katy-perry-firework', 'Firework', 'Katy Perry', 'pop', 'QGJuMBdaqIw', 34132432, 234, [1.69, 2.65, 0.23, 0.34, 5, 363]],
  ['pharrell-happy', 'Happy', 'Pharrell Williams', 'funk', 'ZbZSe6N_BXs', 6654511, 241, [2.21, 2.91, 0.15, 0.18, 1.4, 497], { clarity: 0.3 }],
  ['daft-punk-technologic', 'Technologic', 'Daft Punk', 'electronic', 'fnWypQz6X2U', 254191, 284, [3.54, 4.14, 0.57, 0.07, 0, 886], { tech: true, clarity: 0.85, note: 'A robot voice lists dozens of tech verbs: plug it, play it, zip it, unzip it…' }],
  ['daft-punk-harder-better', 'Harder, Better, Faster, Stronger', 'Daft Punk', 'electronic', 'yydNF8tuVmU', 245312, 225, [2.17, 3.33, 0, 0.06, 0, 321], { tech: true, clarity: 0.8, note: 'Easy words, but a vocoder robot voice.' }],
  ['daft-punk-get-lucky', 'Get Lucky', 'Daft Punk ft. Pharrell Williams', 'funk', '5NV6Rdv1a3I', 986804, 248, [2.23, 4.22, 0.21, 0.13, 0, 495], { clarity: 0.35 }],
  ['avicii-wake-me-up', 'Wake Me Up', 'Avicii', 'electronic', '5y_KJAg8bHI', 32847640, 252, [1.82, 2.13, 0.12, 0.34, 0, 252], { clarity: 0.2 }],
  ['buggles-video-killed', 'Video Killed the Radio Star', 'The Buggles', 'electronic', 'i4RfVRhhhNI', 8924135, 198, [1.67, 2.68, 0.26, 0.34, 0, 257], { tech: true, clarity: 0.35, note: 'A classic about new technology replacing the old.' }],
  ['styx-mr-roboto', 'Mr. Roboto', 'Styx', 'rock', 'uc6f_2nPSX8', 33211824, 335, [1.48, 2.3, 0.26, 0.36, 0, 311], { tech: true, clarity: 0.45, note: 'Robots, machines and secret identities.' }],
  ['imagine-dragons-believer', 'Believer', 'Imagine Dragons', 'rock', 'IhP3J0j9JmY', 379, 204, [2.16, 3.65, 0.21, 0.3, 1.2, 411]],
  ['imagine-dragons-radioactive', 'Radioactive', 'Imagine Dragons', 'rock', 'w3viBe2Q0P8', 585870, 187, [1.53, 2.41, 0.31, 0.27, 4.8, 227], { clarity: 0.45 }],
  ['killers-mr-brightside', 'Mr. Brightside', 'The Killers', 'rock', 'l7MaKmKJqoc', 19780, 222, [1.83, 3.23, 0.2, 0.31, 2.5, 285]],
  ['queen-bohemian-rhapsody', 'Bohemian Rhapsody', 'Queen', 'rock', 'fJ9rUzIMcZQ', 3991561, 360, [1.45, 3.4, 0.23, 0.41, 1.4, 366], { clarity: 0.45, note: 'Opera section with Italian words and many voices at once.' }],
  ['queen-dont-stop-me-now', "Don't Stop Me Now", 'Queen', 'rock', 'MHi9mKq0slA', 133241, 209, [2.12, 3.75, 0.29, 0.26, 6.6, 407], { clarity: 0.35 }],
  ['linkin-park-numb', 'Numb', 'Linkin Park', 'rock', 'kXYiU_JCYtU', 6927391, 186, [1.9, 2.6, 0.21, 0.27, 0.3, 292]],
  ['linkin-park-in-the-end', 'In the End', 'Linkin Park', 'hiphop', 'eVTXPUF4Oz4', 36334855, 218, [2.27, 3.74, 0.18, 0.31, 1.1, 380], { clarity: 0.55, note: 'Rap verses + a sung (shouted) chorus.' }],
  ['mark-ronson-uptown-funk', 'Uptown Funk', 'Mark Ronson ft. Bruno Mars', 'funk', '7Ya2U8XN_Zw', 3991207, 271, [2.55, 4.35, 0.29, 0.25, 2.6, 494]],
  ['macklemore-cant-hold-us', "Can't Hold Us", 'Macklemore & Ryan Lewis', 'hiphop', 'VG3JsmOmDqw', 959950, 258, [3.05, 4.93, 0.33, 0.32, 1.4, 710]],
  ['twenty-one-pilots-stressed-out', 'Stressed Out', 'Twenty One Pilots', 'hiphop', 'pXRviuL6vMY', 8798839, 225, [2.93, 4.88, 0.22, 0.25, 0.2, 526], { clarity: 0.55 }],
  ['black-eyed-peas-where-is-the-love', 'Where Is the Love?', 'The Black Eyed Peas', 'hiphop', 'WpYeekQkAdc', 7593437, 251, [2.91, 4, 0.33, 0.36, 6.3, 653]],
  ['coolio-gangstas-paradise', "Gangsta's Paradise", 'Coolio ft. L.V.', 'rap', '7DXlY8LhWnI', 36775986, 243, [2.44, 3.93, 0.23, 0.32, 10.2, 499], { clarity: 0.75 }],
  ['eminem-lose-yourself', 'Lose Yourself', 'Eminem', 'rap', 'xFYQQPAOz7Y', 18835951, 328, [3.23, 4.17, 0.4, 0.37, 1.5, 795], { explicit: true }],
  ['kendrick-lamar-humble', 'HUMBLE.', 'Kendrick Lamar', 'rap', 'ov4WobPqoSA', 571579, 177, [3.78, 6.67, 0.39, 0.31, 7.2, 600], { explicit: true }],
  ['eminem-rap-god', 'Rap God', 'Eminem', 'rap', 'S7cQ3b0iqLo', 29440, 364, [4.35, 6.32, 0.53, 0.37, 4.3, 1559], { explicit: true, note: 'One of the fastest rap verses ever recorded (~10 words per second at its peak).' }],
  ['radiohead-paranoid-android', 'Paranoid Android', 'Radiohead', 'rock', 'Lt8AfIeJOxw', 14438, 387, [1.36, 2.78, 0.23, 0.37, 0, 258], { tech: true, clarity: 0.7, note: 'Slow, but the voice is soft and blurry.' }],
];

export const SONGS: Song[] = ROWS.map(([id, title, artist, genre, youtubeId, lrclibId, duration, s, extra]) => ({
  id,
  title,
  artist,
  genre,
  youtubeId,
  lrclibId,
  duration,
  ...extra,
  stats: { wps: s[0], peakWps: s[1], rareShare: s[2], uniqueRatio: s[3], slangPer100: s[4], totalWords: s[5] },
}));

export const findSong = (id: string | undefined) => SONGS.find((s) => s.id === id);

const cache = new Map<string, Difficulty>();
export function songDifficulty(song: Song): Difficulty {
  let d = cache.get(song.id);
  if (!d) {
    d = scoreDifficulty(song.stats, song.genre, song.clarity);
    cache.set(song.id, d);
  }
  return d;
}

/** Songs that fit a learner level: from two levels below up to one level above. */
export function fitsLevel(song: Song, level: LevelId): boolean {
  const order: LevelId[] = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'];
  const diff = order.indexOf(songDifficulty(song).level) - order.indexOf(level);
  return diff <= 1 && diff >= -2;
}
