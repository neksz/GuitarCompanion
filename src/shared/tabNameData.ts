/**
 * What the name formatter knows about music. Names are matched without regard to case, spaces and
 * punctuation, and are shown exactly as written here.
 */

/** People who arrange songs. They are shown behind the title: "Numb (Fabio Lima)". */
export const ARRANGERS = [
  'Adam Rafferty',
  'Beyond the Guitar',
  'Daria Semikina',
  'David Sick',
  'Dax Andreas',
  'Drue James',
  'Eiro Nareth',
  'Fabio Lima',
  'Gabriella Quevedo',
  'Gareth Evans',
  'Hajun Lee',
  'Hebert',
  'Igor Presnyakov',
  'Iqbal',
  'Josephine Alexandra',
  'Kelly Valleau',
  'Marcin Patrzalek',
  'Michael Lucarelli',
  'Paolo Gans',
  'Peter Gergely',
  'Peter John',
  'Rafa Soto',
  'Rodrigo Yukio',
  'Soren Madsen',
  'Sungha Jung',
  'Tommaso Lotti',
  'Tommy Emmanuel',
  'Yoni Schlesinger'
]

/** More people who make tabs. Their names stand where others put the artist. */
export const TAB_MAKERS = [
  'Adrian Vida',
  'Eddie van der Meer',
  'GuitarPlayspb',
  'James Bartholomew',
  'Kaminari',
  'Martin Rauhofer',
  'Nirav Rao',
  'Raiko Baichev'
]

export const ARTISTS = [
  'ABBA',
  'AC/DC',
  'Adele',
  'Aerosmith',
  'Alan Walker',
  'Alice in Chains',
  'Arctic Monkeys',
  'Ariana Grande',
  'Avicii',
  'Band Aid',
  'Bastille',
  'Ben E King',
  'Billie Eilish',
  'Bob Dylan',
  'Bon Jovi',
  'Bruno Mars',
  'Calvin Harris',
  'Camila Cabello',
  'Carpenters',
  'Coldplay',
  'Daft Punk',
  'Dan Balan',
  'David Bowie',
  'Deep Purple',
  'Devin Dawson',
  'Dido',
  'Dire Straits',
  'Dua Lipa',
  'Eagles',
  'Ed Sheeran',
  'Eiffel 65',
  'Ellie Goulding',
  'Elton John',
  'Elvis Presley',
  'Eminem',
  'Eric Clapton',
  'FIFTY FIFTY',
  'Fleetwood Mac',
  'Foo Fighters',
  'Frank Sinatra',
  'Gary Jules',
  'GAYLE',
  'George Michael',
  'Gnarls Barkley',
  'Green Day',
  "Guns N' Roses",
  'Imagine Dragons',
  'Iron Maiden',
  'Jackie Chan',
  'Jeff Buckley',
  'John Lennon',
  'John Mayer',
  'Johnny Cash',
  'Kana-Boon',
  'KPop Demon Hunters',
  'Lady Gaga',
  'Laura Pausini',
  'Lauv',
  'Led Zeppelin',
  'Lil Peep',
  'Linkin Park',
  'Lost Frequencies',
  'Louis Armstrong',
  'Lynyrd Skynyrd',
  'Major Lazer',
  'Maroon 5',
  'Marshmello',
  'Metallica',
  'MGMT',
  'Michael Jackson',
  'Minecraft',
  'Nina Simone',
  'Nirvana',
  'Oasis',
  'OneRepublic',
  'Pharrell Williams',
  'Pink Floyd',
  'Pixies',
  'Polyphia',
  'Post Malone',
  'Queen',
  'Radiohead',
  "Rag'n'Bone Man",
  'Rammstein',
  'Red Hot Chili Peppers',
  'Rick Astley',
  'Robert Miles',
  'Roberta Flack',
  'Shawn Mendes',
  'Simon & Garfunkel',
  'Smash Mouth',
  'Survivor',
  'System of a Down',
  'Taylor Swift',
  'The Animals',
  'The Beatles',
  'The Chainsmokers',
  'The Cranberries',
  'The Goo Goo Dolls',
  'The Killers',
  'The Police',
  'The Rolling Stones',
  'The Weeknd',
  'The White Stripes',
  'The xx',
  'Tom Jobim',
  'Tones and I',
  'Train',
  'Twenty One Pilots',
  'Walk the Moon',
  'Wham!',
  'XXXTENTACION',
  'Zella Day'
]

/** Other ways these names are written in file names. */
export const ALIASES: Record<string, string> = {
  billie: 'Billie Eilish',
  'eric clapiton': 'Eric Clapton',
  gareth: 'Gareth Evans',
  'jung sungha': 'Sungha Jung',
  kpophunters: 'KPop Demon Hunters',
  'mars bruno': 'Bruno Mars',
  'presley elvis': 'Elvis Presley',
  'rag n bone man': "Rag'n'Bone Man",
  rhcp: 'Red Hot Chili Peppers',
  'shawn mendez': 'Shawn Mendes'
}

/** Names that are also ordinary words. They only count where the file name sets them apart. */
export const ORDINARY_WORDS = [
  'billie',
  'eagles',
  'gareth',
  'minecraft',
  'queen',
  'survivor',
  'the animals',
  'the police',
  'train'
]

/** Words written without their apostrophe. */
export const CONTRACTIONS: Record<string, string> = {
  aint: "ain't",
  cant: "can't",
  couldnt: "couldn't",
  didnt: "didn't",
  doesnt: "doesn't",
  dont: "don't",
  hes: "he's",
  im: "I'm",
  isnt: "isn't",
  its: "it's",
  ive: "I've",
  shouldnt: "shouldn't",
  thats: "that's",
  theres: "there's",
  theyre: "they're",
  wasnt: "wasn't",
  whats: "what's",
  wouldnt: "wouldn't",
  youll: "you'll",
  youre: "you're",
  youve: "you've"
}

/**
 * Words that names written as one are taken apart into: "jarofhearts". A name is only split when
 * it consists of these words entirely. Longer words that start with a shorter one, like "another",
 * are listed so that they stay whole.
 */
export const WORDS = new Set(
  `a about above acoustic after again ain't all alone always am an and angel angels another any
  anymore anyone anything anyway are around as at away baby back bad be beautiful because become
  been before believe believer believers below best better between beyond big bird birds birthday
  black blackbird blue body bond bone born both boy boys break bring broken brother brothers burn but by
  call can can't candle canon careless castle change changes chance child children christmas circle
  circles city close closer cold come coming could count counting country cover crazy cry dance
  dancing dark darkness daughter day days dead dear death deep devil did die do does dog don't door
  down dream dreams drive driver driver's drivers every everybody everyone everything eye eyes face
  fade fall falling falls far fast father fear feather feel feeling feelings fight final find
  fingerstyle fire first flower flowers fly for forever forget forgotten forgive free friend friends
  from future game get getting ghost girl girls give glass go god godfather going gold golden gone
  gonna good goodbye got grow growing guitar had hand hands happier happy hard has hate have he he's
  heart hearts heat heaven hell hello help her here hero heroes hey high him his hold holy home hope
  hotel hour house how human hundred hurricane hurt i i'll i'm if imagine in inside into intro is
  island it it's jar james just keep kids kill killing king kiss know lady last learn leave let letter license
  life light lights like little live lonely long look lose lost love lovely lover lovers loves low
  lullaby mad make man married me medley meme meet melody memories memory midnight mind mine minute miss
  moment money monkey moon more morning mother move much music my myself need never new night nights
  no nobody not nothing now ocean of off oh old on once one only open or other our out outside over
  own paradise part people perfect photograph piano pirate place play playing please pretty promise
  queen rain rainbow raise reason red remember ride right rise river road rock rockstar rolling rose
  roses run running sad sadness said save say says sea season secret see seven shake shape she she's
  shine ship sing sister sky skyfall sleep slow smile snow snowman so somebody someday someone
  something sometimes somewhere song songs soon sorrow soul sound star stars starlight start stay
  still stone stop storm story stranger street strong such summer summertime sun sunflower sunset
  sunshine sweet take talk talking tears tell test than thank that that's the theme them then there
  these they thing things think thinking this thousand through thunder time times to today together
  tomorrow tonight too top touch town true trust try turn two under until up us used version very
  waiting wake walk wall wanna want war warrior warriors was water wave waves way we we'll well were
  what when where while whisper white who why wild will wind winter wish with within without woman
  won't wonder wonderful wonderwall word words world worst would wrong year years yellow yes
  yesterday you you'll you're you've young your yourself
  daylight downtown firework countdown discover recover undercover heartbeat heartbreak heartless moonlight nevermind nightmare
  waterfall wildflower wonderland
  dari di lebih sesuatu rythym rhythm`.split(/\s+/)
)
