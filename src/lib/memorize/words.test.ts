import { describe, expect, it } from 'vitest';
import {
  checkWritten, chooseBlanks, endsMidSentence, firstLetterHint, intoParts, isRightWord, normalize,
  seededRandom, splitWords, startsWrong, withoutVerseMarkers,
} from './words';

const PSALM = 'Thy word have I hid in mine heart, that I might not sin against thee.';
/** One verse per script and punctuation style the app's Bible versions use. */
const VERSES: Record<string, string> = {
  NASB1995: '“For God so loved the world, that He gave His only begotten Son, that whoever believes in Him shall not perish, but have eternal life.',
  KJV: PSALM,
  SCH51: 'Denn Gott hat die Welt so geliebt, daß er seinen eingeborenen Sohn gab',
  LSG: "Car Dieu a tant aimé le monde qu'il a donné son Fils unique, afin que quiconque croit en lui ne périsse point",
  TGLULB: 'Sapagkat minahal ng Diyos ang mundo, na ibinigay niya ang kaniyang bugtong na Anak',
  HCV: 'परमेश्वर ने संसार से अपने अपार प्रेम के कारण अपना एकलौता पुत्र बलिदान कर दिया।',
  BLIV: 'Porque Deus amou ao mundo de tal maneira, que deu o seu Filho unigênito',
  RIV: "Poiché Iddio ha tanto amato il mondo, che ha dato il suo unigenito Figliuolo",
  SYN: 'Ибо так возлюбил Бог мир, что отдал Сына Своего Единородного, дабы всякий верующий в Него, не погиб',
  RVR09: 'Porque de tal manera amó Dios al mundo, que ha dado á su Hijo unigénito',
  VDC: 'Fiindcă atât de mult a iubit Dumnezeu lumea, că a dat pe singurul Lui Fiu',
  UKRKL: "Так бо полюбив Бог сьвіт, що Сина свого єдинородного дав, щоб кожен, віруючий в Него, не погиб",
};
const joined = (text: string) =>
  splitWords(text).map(w => w.lead + w.text + w.tail + (w.space ? ' ' : '')).join('');

describe('splitting a verse', () => {
  for (const [version, verse] of Object.entries(VERSES)) {
    it(`${version}: loses nothing, and the verse passes its own check`, () => {
      expect(joined(verse)).toBe(verse);
      expect(checkWritten(verse, splitWords(verse)).right).toBe(true);
    });
  }

  it('keeps quotes, dashes and commas outside the words', () => {
    const verse = 'He said, “I am the way—and the truth,” to 1,000 well-beloved.';
    expect(joined(verse)).toBe(verse);
    expect(splitWords(verse).map(w => w.text)).toEqual(
      ['He', 'said', 'I', 'am', 'the', 'way', 'and', 'the', 'truth', 'to', '1,000', 'well', 'beloved'],
    );
  });

  it('keeps apostrophes inside words and a spaced dash with the word before', () => {
    expect(splitWords("God's love — l'amour").map(w => w.text)).toEqual(["God's", 'love', "l'amour"]);
    expect(joined("God's love — l'amour")).toBe("God's love — l'amour");
  });
});

describe('fair checking', () => {
  it('ignores capitals, punctuation and accents', () => {
    expect(isRightWord('word', 'Word,')).toBe(true);
    expect(isRightWord('unigenito', 'unigénito')).toBe(true);
    expect(isRightWord('gods', 'God’s')).toBe(true);
  });

  it('forgives one letter only in words of four or more', () => {
    expect(isRightWord('hert', 'heart')).toBe(true);
    expect(isRightWord('hearrt', 'heart')).toBe(true);
    expect(isRightWord('heort', 'heart')).toBe(true);
    expect(isRightWord('hat', 'heart')).toBe(false);
    expect(isRightWord('sun', 'sin')).toBe(false);
    expect(isRightWord('', 'sin')).toBe(false);
  });

  it('keeps Hindi vowel signs, which change the word', () => {
    expect(normalize('की')).not.toBe(normalize('का'));
    expect(isRightWord('की', 'का')).toBe(false);
  });

  it('spots a wrong first letter', () => {
    expect(startsWrong('n', 'a')).toBe(true);
    expect(startsWrong('H', 'hid')).toBe(false);
    expect(startsWrong('', 'hid')).toBe(false);
    expect(startsWrong('é', 'été')).toBe(false);
  });

  it('marks only the skipped word', () => {
    const words = splitWords(PSALM);
    const result = checkWritten('Thy word have I in mine heart that I might not sin against thee', words);
    expect(result).toEqual({ right: false, missed: [4], extra: [] });
  });

  it('reports a replaced word and an added one', () => {
    const words = splitWords('Jesus wept.');
    expect(checkWritten('jesus smiled', words)).toEqual({ right: false, missed: [1], extra: ['smiled'] });
    expect(checkWritten('and jesus wept', words)).toEqual({ right: false, missed: [], extra: ['and'] });
    expect(checkWritten('', words).missed).toEqual([0, 1]);
  });
});

describe('hiding words', () => {
  it('hides about a quarter, spread over the whole verse', () => {
    const words = splitWords(VERSES.NASB1995);
    for (let seed = 0; seed < 50; seed++) {
      const blanks = chooseBlanks(words, seededRandom(seed));
      expect(blanks).toHaveLength(Math.round(words.length / 4));
      expect(new Set(blanks).size).toBe(blanks.length);
      expect(blanks[0]).toBeLessThan(words.length / 4);
      expect(blanks[blanks.length - 1]).toBeGreaterThanOrEqual((words.length * 3) / 4);
    }
  });

  it('copes with a one-word verse', () => {
    expect(chooseBlanks(splitWords('Amen.'), seededRandom(1))).toEqual([0]);
  });

  it('never puts more than 20 words in a part', () => {
    const parts = intoParts(Array.from({ length: 45 }, (_, i) => i));
    expect(parts.map(p => p.length)).toEqual([15, 15, 15]);
    expect(parts.flat()).toHaveLength(45);
    expect(intoParts(Array.from({ length: 20 }, (_, i) => i))).toHaveLength(1);
  });

  it('shows the first letter and the length', () => {
    expect(firstLetterHint('heart')).toBe('h____');
    expect(firstLetterHint('I')).toBe('I');
    expect(firstLetterHint('की').startsWith('की')).toBe(true);
  });
});

it('drops the Hebrew verse numbers some texts carry', () => {
  expect(withoutVerseMarkers('(051-12) Schaffe mir, o Gott')).toBe('Schaffe mir, o Gott');
  expect(withoutVerseMarkers('Ein Psalm Davids. (03-2) Ach, HERR')).toBe('Ein Psalm Davids. Ach, HERR');
  expect(withoutVerseMarkers('(H9-5) Poiché un fanciullo')).toBe('Poiché un fanciullo');
  expect(withoutVerseMarkers('zählte 70000 Lastträger (und mehr)')).toBe('zählte 70000 Lastträger (und mehr)');
});

it('knows a verse that stops mid-sentence', () => {
  expect(endsMidSentence('as working for the Lord, not for human masters,')).toBe(true);
  expect(endsMidSentence('Jesus wept.')).toBe(false);
  expect(endsMidSentence('He said, “I am.”')).toBe(false);
  expect(endsMidSentence('बलिदान कर दिया।')).toBe(false);
});
