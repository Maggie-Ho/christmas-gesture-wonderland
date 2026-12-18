import type { AmbienceMode } from './SoundEngine';

type Melody = readonly (number | readonly [pitch: number, beats: number])[];
type Chord = readonly [bass: number, third: number, fifth: number];
type Bar = readonly [harmony: Chord, melody: Melody];
type Pattern = readonly (readonly [beat: number, degree: 0 | 1 | 2, octave?: number])[];

const C = [48, 64, 67] as const;
const D = [50, 66, 69] as const;
const Dm = [50, 65, 69] as const;
const F = [41, 65, 69] as const;
const G = [43, 59, 62] as const;
const Am = [45, 60, 64] as const;
const B7 = [47, 63, 69] as const;
const Em = [40, 55, 59] as const;

const arpeggio: Pattern = [[0, 0], [.5, 2], [1, 1], [1.5, 2, 12], [2, 1], [2.5, 2]];
const waltz: Pattern = [[0, 0], [1, 1], [1, 2], [2, 1], [2, 2, 12]];
const pizzicato: Pattern = [[0, 0], [.75, 2], [1, 1], [1.5, 2]];
const carol: Pattern = [[0, 0], [.5, 2], [1, 1], [1.5, 2, 12], [2, 0, 12], [2.5, 2], [3, 1], [3.5, 2]];

const arrangements: Record<AmbienceMode, {
  bpm: number; meter: number; bars: readonly Bar[]; pattern: Pattern;
}> = {
  // Silent Night, Franz Xaver Gruber.
  hub: { bpm: 88, meter: 3, pattern: arpeggio, bars: [
    [C, [[67, 1.5], [69, .5], 67]], [C, [[64, 3]]],
    [C, [[67, 1.5], [69, .5], 67]], [C, [[64, 3]]],
    [G, [[74, 2], 74]], [G, [[71, 3]]],
    [C, [[72, 2], 72]], [C, [[67, 3]]],
    [F, [[69, 2], 69]], [F, [[72, 1.5], [71, .5], 69]],
    [C, [[67, 1.5], [69, .5], 67]], [C, [[64, 3]]],
    [F, [[69, 2], 69]], [F, [[72, 1.5], [71, .5], 69]],
    [C, [[67, 1.5], [69, .5], 67]], [C, [[64, 3]]],
    [G, [[74, 2], 74]], [G, [[77, 1.5], [74, .5], 71]],
    [C, [[72, 3]]], [C, [[76, 3]]],
    [C, [72, 67, 64]], [G, [[67, 1.5], [65, .5], 62]], [C, [[60, 3]]]
  ] },
  // Dance of the Sugar Plum Fairy, Pyotr Ilyich Tchaikovsky.
  tree: { bpm: 104, meter: 2, pattern: pizzicato, bars: [
    [Em, [[0, .5], [79, .5], [76, .5], [79, .5]]],
    [B7, [[78, .5], [75, .5], [76, .5], [74, .5]]],
    [Em, [[74, .25], [74, .25], [73, .5], [73, .25], [73, .25], [72, .5]]],
    [Am, [[72, .25], [72, .25], [71, .5], [76, .5], [72, .5]]],
    [B7, [[76, .5], [71, .75], [0, .75]]],
    [Em, [[0, .5], [79, .5], [76, .5], [79, .5]]],
    [B7, [[78, .5], [75, .5], [76, .5], [74, .5]]],
    [Em, [[74, .25], [74, .25], [73, .5], [73, .25], [73, .25], [72, .5]]],
    [Am, [[72, .25], [72, .25], [71, .5], [76, .5], [72, .5]]],
    [B7, [[76, .5], [71, .5], [78, .5], [75, .5]]],
    [Em, [[76, 1.25], [0, .75]]]
  ] },
  // We Wish You a Merry Christmas, traditional.
  village: { bpm: 126, meter: 3, pattern: waltz, bars: [
    [G, [[0, 2], 62]], [G, [67, [67, .5], [69, .5], [67, .5], [66, .5]]],
    [C, [[64, 2], 64]], [C, [69, [69, .5], [71, .5], [69, .5], [67, .5]]],
    [D, [[66, 2], 62]], [D, [71, [71, .5], [72, .5], [71, .5], [69, .5]]],
    [Em, [[67, 2], 64]], [Am, [62, 62, 64]], [D, [69, 66, [67, .65], [0, .35]]],
    [G, [62, 67, 67]], [D, [[67, 2], 66]], [G, [67, 66, 64]],
    [D, [[62, 2], 69]], [C, [71, 69, 67]], [Em, [74, 62, 62]],
    [Am, [62, 64, 69]], [D, [66, [67, 2]]]
  ] },
  // Deck the Halls, traditional Welsh melody.
  gift: { bpm: 108, meter: 4, pattern: carol, bars: [
    [C, [[79, 1.5], [77, .5], 76, 74]], [C, [72, 74, 76, 72]],
    [G, [[74, .5], [76, .5], [77, .5], [74, .5], 76, 74]], [C, [72, 71, [72, 2]]],
    [C, [[79, 1.5], [77, .5], 76, 74]], [C, [72, 74, 76, 72]],
    [G, [[74, .5], [76, .5], [77, .5], [74, .5], 76, 74]], [C, [72, 71, [72, 2]]],
    [G, [[74, 1.5], [76, .5], 77, 74]], [C, [[76, 1.5], [77, .5], 79, 74]],
    [Am, [[76, .5], [78, .5], 79, [81, .5], [83, .5], 84]], [G, [83, 81, [79, 2]]],
    [C, [[79, 1.5], [77, .5], 76, 74]], [C, [72, 74, 76, 72]],
    [G, [[81, .5], [81, .5], [81, .5], [81, .5], 79, 77]], [C, [76, 74, [72, 2]]]
  ] },
  // O Holy Night (Cantique de Noël), Adolphe Adam.
  aurora: { bpm: 72, meter: 4, pattern: carol, bars: [
    [C, [[0, 2], 64, 64]], [C, [[67, 2], 67, [67, .5], [69, .5]]],
    [F, [69, [65, .5], [69, .5], [72, 2]]], [C, [[72, 2], 67, 67]],
    [G, [64, 62, [60, 2]]], [C, [[60, 2], [64, .5], [65, .5], 67]],
    [G, [65, 62, [60, 2]]], [C, [[0, 2], 64, 64]],
    [C, [64, [67, 2], 67]], [F, [[69, .5], [69, .5], [65, .5], [69, .5], [72, 2]]],
    [Em, [67, [67, .5], [66, .5], 64, 71]], [B7, [67, 69, 71, 71]],
    [Em, [72, 74, [76, 2]]], [Am, [[79, 1.5], [79, .5], [81, 2]]],
    [G, [[74, 2], 79, 79]], [C, [81, 79, [72, 2]]], [F, [76, 81, 79, 77]],
    [G, [[79, 4]]], [C, [[72, 4]]]
  ] },
  // Jingle Bells, James Lord Pierpont.
  fireside: { bpm: 99, meter: 4, pattern: carol, bars: [
    [G, [71, 71, [71, 2]]], [G, [71, 71, [71, 2]]], [G, [71, 74, [67, 1.5], [69, .5]]],
    [G, [[71, 4]]], [C, [72, 72, [72, 1.5], [72, .5]]], [G, [72, 71, 71, [71, .5], [71, .5]]],
    [D, [71, 69, 69, 71]], [D, [[69, 2], [74, 2]]], [G, [71, 71, [71, 2]]],
    [G, [71, 71, [71, 2]]], [G, [71, 74, [67, 1.5], [69, .5]]], [G, [[71, 4]]],
    [C, [72, 72, [72, 1.5], [72, .5]]], [G, [72, 71, 71, [71, .5], [71, .5]]],
    [D, [74, 74, 72, 69]], [G, [[67, 4]]]
  ] },
  // Carousel Waltz, an original fairground theme.
  carousel: { bpm: 132, meter: 3, pattern: waltz, bars: [
    [C, [72, 76, 79]], [Am, [[81, 1.5], [79, .5], 76]], [F, [77, 81, 84]], [G, [[83, 2], 79]],
    [Em, [76, 79, 83]], [Am, [[84, 1.5], [83, .5], 81]], [Dm, [77, 76, 74]], [G, [[79, 2], 77]],
    [C, [76, 79, 84]], [Am, [[88, 2], 84]], [F, [81, 84, 89]], [Em, [[88, 1.5], [86, .5], 83]],
    [Dm, [81, 77, 74]], [G, [79, 74, 71]], [C, [[72, 2], 76]], [C, [[72, 3]]]
  ] }
};

type Part = 'melody' | 'harp' | 'pad' | 'bass' | 'jingle' | 'crackle';

interface ScoreEvent {
  offset: number;
  length: number;
  pitch: number;
  part: Part;
}

export function makeScore(mode: AmbienceMode) {
  const { bpm, meter, bars, pattern } = arrangements[mode];
  const beat = 60 / bpm;
  const events: ScoreEvent[] = [];
  for (const [index, [chord, melody]] of bars.entries()) {
    const onset = index * meter;
    const add = (part: Part, offset: number, length: number, pitch = 0) =>
      events.push({ part, offset: (onset + offset) * beat, length: length * beat, pitch });
    let position = 0;
    for (const note of melody) {
      const [pitch, length] = typeof note === 'number' ? [note, 1] : note;
      if (pitch) add('melody', position, length, pitch);
      position += length;
    }
    for (const [at, degree, octave = 0] of pattern) {
      add(degree === 0 ? 'bass' : 'harp', at, degree === 0 ? .96 : .71, chord[degree] + octave);
    }
    if (mode === 'aurora' || mode === 'hub') {
      add('pad', 0, meter + .4, chord[0] + 12);
      add('pad', 0, meter + .4, chord[1]);
    }
    if (mode === 'village') {
      add('jingle', .47, .34, 93);
      add('jingle', 1.97, .41, 88);
    }
    if (mode === 'fireside') {
      add('crackle', .46 + (index % 4) * .21, .14);
      add('crackle', 2.21 + (index % 3) * .37, .21);
    }
  }
  events.sort((a, b) => a.offset - b.offset);
  return { events, duration: bars.length * meter * beat };
}
