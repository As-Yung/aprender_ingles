/**
 * ~900 very common English words (function words + everyday vocabulary, A1–A2).
 * Used to measure how "rare" a song's vocabulary is and to pick easy gap words for beginners.
 * Inflections (-s, -ed, -ing, -er, -est, -ly) are reduced by `baseForm` before the lookup.
 */
const LIST = `
a about above across act actually add afraid after again against age ago agree air all almost alone along already also always am
amazing an and angry animal another answer any anybody anymore anyone anything anyway anywhere apart arm around arrive as ask asleep at
away baby back bad bag ball band bank bar bath be beach beat beautiful because become bed been before begin behind believe below
best better between big bird birthday bit black blood blue boat body book born both bottle box boy brain bread break breath bright
bring broken brother brown build burn bus busy but buy by bye call came can car card care carry case cat catch cause change
cheap check child children choose city class clean clear climb clock close clothes cloud coffee cold color come cool cost could
count country couple course crazy cry cup cut dad dance dark daughter day dead dear death decide deep did die different difficult
dinner do doctor does dog done door down dream dress drink drive drop dry during each ear early earth easy eat else empty end
enough even evening ever every everybody everyone everything everywhere exactly eye face fall family far fast father feel feeling
few fight fill find fine finger finish fire first fish fit five fly follow food foot for forever forget forgive four free friend
from front full fun funny future game garden gave get girl give glad glass go god gold gone good got great green ground grow
guess guy hair half hand happen happy hard has hat hate have he head hear heard heart heaven heavy hello help her here hey hi
hide high hill him his hit hold hole home hope horse hot hour house how hug hundred hungry hurt husband i ice idea if
important in inside instead into is it its job join joke just keep key kid kill kind king kiss kitchen knee knew know lady land
language large last late laugh lay lead learn least leave left leg less let letter lie life light like line lip listen little live
lonely long look lose lost lot loud love low lucky lunch mad made make man many map mark marry matter may maybe me mean meet
memory middle might mind mine minute miss mistake mom moment money month moon more morning most mother mountain mouth move movie
much music must my myself name near need never new news next nice night nine no nobody noise none nor not nothing now number
ocean of off often oh ok okay old on once one only open or other our out outside over own page pain paint paper parent park
part party pass past pay people perfect person phone pick picture piece place plan play please pocket point poor power pray pretty
problem promise pull push put question quick quiet radio rain raise ran read ready real really reason red remember rest rich ride
right ring rise river road rock room round run sad safe said same save saw say school sea second see seem sell send sense seven
shadow shake shall she shine ship shirt shoe shop short should shout show shut sick side sign silence simple since sing sister sit
six size sky sleep slow small smile snow so some somebody someday somehow someone something sometimes somewhere son song soon sorry
soul sound space speak special spend stand star start state stay step still stop story straight strange street strong stupid such
summer sun sure surprise sweet swim table take talk tall taste teach tear tell ten than thank that the their them then there these
they thing think third this those though thought three through throw time tired to today together told tomorrow tonight too took top
touch town train tree trip trouble true trust truth try turn twenty two under understand until up us use very voice wait wake walk
wall want war warm was wash watch water way we wear weather week weekend well went were what whatever when where whether which while
white who whole why wide wife wild will win wind window winter wish with without woman wonder word work world worry worse worst
would write wrong yeah year yellow yes yesterday yet you young your yourself
ain alright anymore baby bye cause em gonna gotta ha la lot na oh ooh uh whoa woah wanna yeah yo
`;

export const BASIC_WORDS: ReadonlySet<string> = new Set(LIST.split(/\s+/).filter(Boolean));

/** Very rough lemmatizer: enough to match "dreams", "dreamed", "dreaming" with "dream". */
export function baseForm(word: string): string {
  const w = word.toLowerCase().replace(/'s$|s'$/, '');
  if (BASIC_WORDS.has(w)) return w;
  const tries: string[] = [];
  if (w.endsWith('ies')) tries.push(w.slice(0, -3) + 'y');
  if (w.endsWith('ied')) tries.push(w.slice(0, -3) + 'y');
  if (w.endsWith('es')) tries.push(w.slice(0, -2));
  if (w.endsWith('s')) tries.push(w.slice(0, -1));
  if (w.endsWith('ed')) tries.push(w.slice(0, -2), w.slice(0, -1), w.slice(0, -3));
  if (w.endsWith('ing')) tries.push(w.slice(0, -3), w.slice(0, -3) + 'e', w.slice(0, -4));
  if (w.endsWith("in'")) tries.push(w.slice(0, -3), w.slice(0, -3) + 'e', w.slice(0, -4));
  if (w.endsWith('ly')) tries.push(w.slice(0, -2));
  if (w.endsWith('er')) tries.push(w.slice(0, -2), w.slice(0, -1));
  if (w.endsWith('est')) tries.push(w.slice(0, -3), w.slice(0, -2));
  if (w.endsWith("n't")) tries.push(w.slice(0, -3));
  if (w.endsWith("'ll") || w.endsWith("'re") || w.endsWith("'ve")) tries.push(w.slice(0, -3));
  if (w.endsWith("'m") || w.endsWith("'d")) tries.push(w.slice(0, -2));
  return tries.find((t) => BASIC_WORDS.has(t)) ?? w;
}

export const isBasic = (word: string): boolean => BASIC_WORDS.has(baseForm(word));
