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
 * The same ids, genres and durations are in supabase/migrations/2026121*_song_*.sql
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
  /** "Any song" only: length of the pasted YouTube video, to warn about intros/outros. */
  videoDuration?: number;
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
  // Batch 2 (2026-12-14): found with scripts/find-songs.mjs (official upload + same-length synced lyrics).
  ['sam-smith-stay-with-me', 'Stay With Me', 'Sam Smith', 'ballad', 'pB-5XG-DbAA', 4490819, 209, [1.27, 2.06, 0.1, 0.38, 5.5, 165]],
  ['ed-sheeran-thinking-out-loud', 'Thinking Out Loud', 'Ed Sheeran', 'ballad', 'Q5z6RHIpi2Y', 30437004, 282, [1.34, 1.8, 0.15, 0.35, 1.2, 327]],
  ['james-arthur-say-you-wont-let-go', "Say You Won't Let Go", 'James Arthur', 'ballad', '0yW7w8F2TVA', 8089292, 211, [1.88, 2.76, 0.15, 0.41, 2.5, 357]],
  ['christina-perri-a-thousand-years', 'A Thousand Years', 'Christina Perri', 'ballad', 'Bxdx9Exb3xk', 8314045, 285, [1.21, 1.69, 0.1, 0.31, 0, 220]],
  ['elton-john-your-song', 'Your Song', 'Elton John', 'ballad', 'FT3D1Cu6g10', 15681380, 242, [1.38, 2.65, 0.16, 0.42, 0, 273]],
  ['lady-gaga-shallow', 'Shallow', 'Lady Gaga & Bradley Cooper', 'ballad', 'bo_efYhYU2A', 7877790, 216, [1.32, 1.91, 0.19, 0.34, 1.4, 221], { clarity: 0.2 }],
  ['celine-dion-my-heart-will-go-on', 'My Heart Will Go On', 'Celine Dion', 'ballad', '9bFHsd3o1w0', 4829175, 281, [1.02, 1.38, 0.09, 0.39, 0, 190], { clarity: 0.15 }],
  ['tom-odell-another-love', 'Another Love', 'Tom Odell', 'ballad', 'MwpMEbgC7DA', 5146280, 248, [1.61, 2.19, 0.12, 0.28, 4, 297]],
  ['jason-mraz-im-yours', "I'm Yours", 'Jason Mraz', 'folk', 'dNOz_LUH770', 7232691, 243, [1.97, 3.55, 0.21, 0.39, 1.1, 358]],
  ['ed-sheeran-photograph', 'Photograph', 'Ed Sheeran', 'folk', 'KKQl-pIRQMY', 7333774, 259, [1.44, 1.82, 0.19, 0.34, 0.9, 323]],
  ['mumford-sons-i-will-wait', 'I Will Wait', 'Mumford & Sons', 'folk', 'DWD7CNFlsOc', 38530470, 277, [1.07, 1.5, 0.24, 0.37, 0.9, 218], { clarity: 0.3 }],
  ['of-monsters-and-men-little-talks', 'Little Talks', 'Of Monsters and Men', 'folk', '_adqP8Ks4iU', 7359295, 254, [1.67, 3.36, 0.11, 0.37, 0.6, 329], { clarity: 0.25 }],
  ['simon-garfunkel-the-sound-of-silence', 'The Sound of Silence', 'Simon & Garfunkel', 'folk', '4fWyzwo1xg0', 5647369, 188, [1.3, 2.09, 0.32, 0.55, 0, 216]],
  ['jack-johnson-banana-pancakes', 'Banana Pancakes', 'Jack Johnson', 'folk', 'm-v-LGOfaKo', 16671721, 192, [1.81, 2.84, 0.19, 0.32, 4.1, 316]],
  ['george-ezra-budapest', 'Budapest', 'George Ezra', 'folk', 'XyGSQjyaoDA', 7517102, 201, [1.71, 3.73, 0.18, 0.25, 0, 294]],
  ['tracy-chapman-fast-car', 'Fast Car', 'Tracy Chapman', 'folk', 'JpscHOoGIqQ', 7199799, 297, [2.78, 4.31, 0.18, 0.34, 0.8, 515], { clarity: 0.1, note: 'Long story with lots of words, but sung slowly and clearly.' }],
  ['dua-lipa-levitating', 'Levitating', 'Dua Lipa', 'pop', 'WHuBW3qKm9g', 7800994, 221, [2.87, 4.9, 0.24, 0.2, 1.5, 539]],
  ['taylor-swift-shake-it-off', 'Shake It Off', 'Taylor Swift', 'pop', 'k4iLtp2y1ts', 7243574, 242, [2.84, 3.95, 0.18, 0.18, 6.5, 584]],
  ['weeknd-blinding-lights', 'Blinding Lights', 'The Weeknd', 'pop', 'fHI8X4OXluQ', 7183276, 204, [1.85, 3.64, 0.08, 0.33, 0.8, 259]],
  ['harry-styles-as-it-was', 'As It Was', 'Harry Styles', 'pop', 'V1Z586zoeeE', 7802387, 167, [1.69, 3.23, 0.17, 0.36, 1.2, 242]],
  ['michael-jackson-billie-jean', 'Billie Jean', 'Michael Jackson', 'pop', 'Zi_XLOBDo_Y', 7249449, 296, [2.19, 4.03, 0.17, 0.23, 0.7, 538], { clarity: 0.4 }],
  ['sia-chandelier', 'Chandelier', 'Sia', 'pop', '8DS-h67qEiY', 38409281, 216, [1.86, 2.88, 0.11, 0.23, 5.6, 377], { clarity: 0.45 }],
  ['lady-gaga-bad-romance', 'Bad Romance', 'Lady Gaga', 'pop', 'qrO4YZeyl0I', 7385499, 308, [2.37, 3.61, 0.42, 0.12, 0.9, 664], { clarity: 0.4 }],
  ['olivia-rodrigo-drivers-license', 'Drivers License', 'Olivia Rodrigo', 'pop', 'ZmDBbnmKpqQ', 3774091, 247, [1.66, 2.26, 0.15, 0.33, 2.4, 368]],
  ['daft-punk-one-more-time', 'One More Time', 'Daft Punk', 'electronic', 'A2VpR8HahKc', 7737332, 320, [1.7, 2.87, 0.1, 0.1, 5.7, 384], { clarity: 0.7 }],
  ['calvin-harris-summer', 'Summer', 'Calvin Harris', 'electronic', 'McEoTIqoRKk', 7517495, 223, [1.34, 1.79, 0.14, 0.29, 0, 121]],
  ['chainsmokers-closer', 'Closer', 'The Chainsmokers ft. Halsey', 'electronic', '0zGcUoRlhmw', 8983712, 246, [1.95, 3.28, 0.2, 0.25, 9.7, 371]],
  ['kraftwerk-the-robots', 'The Robots', 'Kraftwerk', 'electronic', 'uDLeRVvDRzI', 7830940, 465, [1.13, 1.69, 0.46, 0.2, 0, 143], { tech: true, clarity: 0.7, note: 'Slow robot voice: "We are the robots". Few words, many tech words.' }],
  ['zedd-clarity', 'Clarity', 'Zedd ft. Foxes', 'electronic', 'IxxstCcJlsc', 32995254, 275, [1.44, 2.14, 0.22, 0.39, 1.7, 242]],
  ['marshmello-happier', 'Happier', 'Marshmello ft. Bastille', 'electronic', 'RE87rQkXdNw', 7800750, 217, [2, 3.52, 0.1, 0.27, 2.1, 388]],
  ['owl-city-fireflies', 'Fireflies', 'Owl City', 'electronic', 'psuRGfAaju4', 5071295, 234, [1.76, 2.49, 0.26, 0.36, 2.9, 339]],
  ['david-guetta-titanium', 'Titanium', 'David Guetta ft. Sia', 'electronic', 'JRfuAukYTKg', 4727540, 246, [1.23, 1.97, 0.28, 0.3, 3.3, 211]],
  ['bon-jovi-livin-on-a-prayer', "Livin' On A Prayer", 'Bon Jovi', 'rock', 'lDK9QqIzhwk', 7293885, 249, [1.7, 2.76, 0.19, 0.3, 4.3, 305]],
  ['guns-n-roses-sweet-child-o-mine', "Sweet Child O' Mine", "Guns N' Roses", 'rock', '1w7OgIMMRc4', 7179055, 303, [1.48, 2.45, 0.11, 0.29, 0, 258]],
  ['oasis-wonderwall', 'Wonderwall', 'Oasis', 'rock', 'bx1Bh8ZvH84', 4803125, 277, [1.76, 2.83, 0.09, 0.27, 3.6, 281]],
  ['arctic-monkeys-do-i-wanna-know', 'Do I Wanna Know?', 'Arctic Monkeys', 'rock', 'bpOSxM0rNPM', 7211400, 266, [1.79, 2.37, 0.23, 0.34, 3.3, 392], { clarity: 0.4 }],
  ['green-day-boulevard-of-broken-dreams', 'Boulevard of Broken Dreams', 'Green Day', 'rock', 'hBvJyi3fbtA', 7601496, 261, [1.53, 2.02, 0.17, 0.26, 0, 270]],
  ['white-stripes-seven-nation-army', 'Seven Nation Army', 'The White Stripes', 'rock', '0J2QdDbelmY', 5609293, 239, [1.7, 2.74, 0.26, 0.55, 4.4, 183], { clarity: 0.5 }],
  ['ac-dc-highway-to-hell', 'Highway to Hell', 'AC/DC', 'rock', 'l482T0yNkeo', 37508312, 208, [1.25, 1.76, 0.27, 0.37, 7.2, 195], { clarity: 0.6 }],
  ['foo-fighters-everlong', 'Everlong', 'Foo Fighters', 'rock', 'hq0rZ3IiyWw', 7076727, 251, [1.39, 2.49, 0.06, 0.33, 1.5, 205], { clarity: 0.55 }],
  ['muse-uprising', 'Uprising', 'Muse', 'rock', 'w8KQmps-Sog', 8167111, 252, [1.47, 2.81, 0.34, 0.45, 0, 204], { clarity: 0.5 }],
  ['red-hot-chili-peppers-cant-stop', "Can't Stop", 'Red Hot Chili Peppers', 'rock', '8DyziWtkfBw', 8211309, 278, [2.32, 3.39, 0.34, 0.39, 1.7, 522], { clarity: 0.7 }],
  ['radiohead-karma-police', 'Karma Police', 'Radiohead', 'rock', '1uYWYWPc9HU', 7183999, 264, [0.99, 1.74, 0.28, 0.38, 0, 141], { clarity: 0.5 }],
  ['queen-another-one-bites-the-dust', 'Another One Bites the Dust', 'Queen', 'rock', 'rY0WxgSXdEE', 7260642, 218, [2.44, 4.22, 0.27, 0.29, 1.2, 333]],
  ['survivor-eye-of-the-tiger', 'Eye of the Tiger', 'Survivor', 'rock', 'btPJPFnesV4', 7226413, 245, [1.74, 3.45, 0.3, 0.33, 0.4, 263]],
  ['journey-dont-stop-believin', "Don't Stop Believin'", 'Journey', 'rock', '1k8craCGpgs', 7980735, 251, [1.2, 2, 0.19, 0.46, 8.6, 187]],
  ['bruno-mars-24k-magic', '24K Magic', 'Bruno Mars', 'funk', 'UqyT8IEBkvY', 7083673, 226, [2.21, 4.74, 0.27, 0.32, 3.6, 473]],
  ['stevie-wonder-superstition', 'Superstition', 'Stevie Wonder', 'funk', 'ftdZ363R9kQ', 7300407, 266, [1.1, 1.89, 0.14, 0.44, 2.7, 149], { clarity: 0.4 }],
  ['earth-wind-fire-september', 'September', 'Earth, Wind & Fire', 'funk', 'AWXub7E5moM', 12674007, 216, [1.61, 3.05, 0.24, 0.24, 11.5, 313]],
  ['amy-winehouse-rehab', 'Rehab', 'Amy Winehouse', 'funk', 'KUmZp8pR1uc', 5473835, 214, [1.55, 2.92, 0.14, 0.31, 2.5, 315], { clarity: 0.35 }],
  ['justin-timberlake-cant-stop-the-feeling', "Can't Stop the Feeling!", 'Justin Timberlake', 'funk', 'ru0K8uYEZWw', 7476394, 286, [2.44, 4.46, 0.16, 0.19, 1, 522]],
  ['bill-withers-aint-no-sunshine', "Ain't No Sunshine", 'Bill Withers', 'funk', '5PeyzXvvdmw', 7191815, 124, [1.61, 4.57, 0.1, 0.24, 4.8, 166], { note: 'Short song, famous for repeating "I know" 26 times.' }],
  ['black-eyed-peas-i-gotta-feeling', 'I Gotta Feeling', 'The Black Eyed Peas', 'hiphop', 'hs_yk24ghzA', 7239579, 289, [2.35, 3.61, 0.22, 0.17, 4.5, 603]],
  ['post-malone-sunflower', 'Sunflower', 'Post Malone & Swae Lee', 'hiphop', 'ApXoWvfEYVU', 18389616, 161, [2.17, 3.48, 0.21, 0.4, 7, 301], { clarity: 0.6 }],
  ['gorillaz-feel-good-inc', 'Feel Good Inc.', 'Gorillaz', 'hiphop', 'HyHNuVaZJ-k', 8348382, 253, [2.73, 5.08, 0.3, 0.27, 10.4, 501], { clarity: 0.75 }],
  ['kanye-west-stronger', 'Stronger', 'Kanye West', 'hiphop', 'PsO6ZnUZI0g', 6188840, 266, [3.26, 5.79, 0.3, 0.18, 4.7, 907], { explicit: true }],
  ['fugees-killing-me-softly-with-his-song', 'Killing Me Softly', 'Fugees', 'hiphop', 'IXl0nMLIUsU', 3002200, 299, [1.77, 4.55, 0.29, 0.31, 1.4, 428], { clarity: 0.5 }],
  ['lil-nas-x-old-town-road', 'Old Town Road', 'Lil Nas X ft. Billy Ray Cyrus', 'hiphop', 'r7qovpFAGrQ', 7807954, 157, [2.45, 3.47, 0.39, 0.32, 7.5, 307], { clarity: 0.5 }],
  ['will-smith-men-in-black', 'Men In Black', 'Will Smith', 'hiphop', 'fiBLgEx6svA', 7498932, 232, [2.78, 5.56, 0.33, 0.35, 3.5, 542]],
  ['eminem-without-me', 'Without Me', 'Eminem', 'rap', 'YVkUvmDQ3HY', 30637371, 298, [3.22, 4.59, 0.39, 0.38, 3.7, 739], { explicit: true }],
  ['will-smith-gettin-jiggy-wit-it', "Gettin' Jiggy Wit It", 'Will Smith', 'rap', '3JcmQONgXJM', 6546065, 231, [3.34, 5.52, 0.39, 0.33, 5.3, 662]],
  ['vanilla-ice-ice-ice-baby', 'Ice Ice Baby', 'Vanilla Ice', 'rap', 'rog8ou-ZepE', 7178941, 236, [2.88, 4.69, 0.44, 0.43, 2.3, 615]],
  ['run-dmc-its-tricky', "It's Tricky", 'Run-DMC', 'rap', 'f3KnUxhCo3s', 7136875, 183, [3.02, 4.06, 0.23, 0.34, 4.6, 438]],
  ['nf-let-you-down', 'Let You Down', 'NF', 'rap', '0501BTnbrxg', 3792089, 212, [3.05, 6, 0.2, 0.29, 2.3, 597]],
  ['eminem-the-real-slim-shady', 'The Real Slim Shady', 'Eminem', 'rap', 'eJO5HU_7_1w', 29801185, 268, [3.99, 5.12, 0.37, 0.32, 3.6, 1014], { explicit: true }],
  ['eminem-godzilla', 'Godzilla', 'Eminem ft. Juice WRLD', 'rap', '9XvXF1LrWgA', 8298468, 211, [4.61, 7.45, 0.5, 0.42, 5, 963], { explicit: true, clarity: 0.95, note: 'Contains one of the fastest recorded rap verses (over 10 words per second).' }],
  ['weird-al-yankovic-white-nerdy', 'White & Nerdy', 'Weird Al Yankovic', 'rap', 'N9qYF9DZPdw', 29705300, 173, [3.87, 5.68, 0.48, 0.39, 2.7, 624], { tech: true, note: 'A fast comedy rap about computers, coding and geek culture.' }],
  ['kendrick-lamar-alright', 'Alright', 'Kendrick Lamar', 'rap', 'JocAXINz-YE', 8280778, 195, [3.35, 5.41, 0.34, 0.35, 3.2, 688], { explicit: true }],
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
