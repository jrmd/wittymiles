export interface BibleVerse {
  reference: string;
  text: string;
  translation: string;
  theme: "endurance" | "strength" | "joy" | "perseverance" | "courage" | "gratitude";
}

export type WisdomPackId = "stoic" | "dad_jokes" | "endurance_lore";

export interface WisdomEntry {
  pack: WisdomPackId;
  text: string;
  attribution?: string;
}

export const BIBLE_VERSES: readonly BibleVerse[] = [
  {
    reference: "Isaiah 40:31",
    text: "Those who hope in the Lord will renew their strength. They will soar on wings like eagles; they will run and not grow weary, they will walk and not be faint.",
    translation: "NIV",
    theme: "endurance",
  },
  {
    reference: "Hebrews 12:1",
    text: "Let us run with perseverance the race marked out for us.",
    translation: "NIV",
    theme: "perseverance",
  },
  {
    reference: "Philippians 4:13",
    text: "I can do all this through him who gives me strength.",
    translation: "NIV",
    theme: "strength",
  },
  {
    reference: "1 Corinthians 9:24",
    text: "Do you not know that in a race all the runners run, but only one gets the prize? Run in such a way as to get the prize.",
    translation: "NIV",
    theme: "endurance",
  },
  {
    reference: "2 Timothy 4:7",
    text: "I have fought the good fight, I have finished the race, I have kept the faith.",
    translation: "NIV",
    theme: "perseverance",
  },
  {
    reference: "Galatians 6:9",
    text: "Let us not become weary in doing good, for at the proper time we will reap a harvest if we do not give up.",
    translation: "NIV",
    theme: "perseverance",
  },
  {
    reference: "Psalm 18:32",
    text: "It is God who arms me with strength and keeps my way secure.",
    translation: "NIV",
    theme: "strength",
  },
  {
    reference: "Psalm 18:33",
    text: "He makes my feet like the feet of a deer; he causes me to stand on the heights.",
    translation: "NIV",
    theme: "endurance",
  },
  {
    reference: "Psalm 118:24",
    text: "This is the day the Lord has made; let us rejoice and be glad in it.",
    translation: "NIV",
    theme: "joy",
  },
  {
    reference: "Nehemiah 8:10",
    text: "Do not grieve, for the joy of the Lord is your strength.",
    translation: "NIV",
    theme: "joy",
  },
  {
    reference: "Joshua 1:9",
    text: "Be strong and courageous. Do not be afraid; do not be discouraged, for the Lord your God will be with you wherever you go.",
    translation: "NIV",
    theme: "courage",
  },
  {
    reference: "Proverbs 3:5-6",
    text: "Trust in the Lord with all your heart and lean not on your own understanding; in all your ways submit to him, and he will make your paths straight.",
    translation: "NIV",
    theme: "courage",
  },
  {
    reference: "Psalm 28:7",
    text: "The Lord is my strength and my shield; my heart trusts in him, and he helps me.",
    translation: "NIV",
    theme: "strength",
  },
  {
    reference: "Romans 5:3-4",
    text: "We also glory in our sufferings, because we know that suffering produces perseverance; perseverance, character; and character, hope.",
    translation: "NIV",
    theme: "perseverance",
  },
  {
    reference: "James 1:12",
    text: "Blessed is the one who perseveres under trial because, having stood the test, that person will receive the crown of life.",
    translation: "NIV",
    theme: "perseverance",
  },
  {
    reference: "Colossians 3:23",
    text: "Whatever you do, work at it with all your heart, as working for the Lord, not for human masters.",
    translation: "NIV",
    theme: "gratitude",
  },
  {
    reference: "Psalm 19:5",
    text: "Like a champion rejoicing to run his course.",
    translation: "NIV",
    theme: "joy",
  },
  {
    reference: "Psalm 121:1-2",
    text: "I lift up my eyes to the mountains. Where does my help come from? My help comes from the Lord, the Maker of heaven and earth.",
    translation: "NIV",
    theme: "strength",
  },
  {
    reference: "Psalm 16:11",
    text: "You make known to me the path of life; you will fill me with joy in your presence.",
    translation: "NIV",
    theme: "joy",
  },
  {
    reference: "Habakkuk 3:19",
    text: "The Sovereign Lord is my strength; he makes my feet like the feet of a deer, he enables me to tread on the heights.",
    translation: "NIV",
    theme: "endurance",
  },
  {
    reference: "1 Thessalonians 5:18",
    text: "Give thanks in all circumstances; for this is God's will for you in Christ Jesus.",
    translation: "NIV",
    theme: "gratitude",
  },
  {
    reference: "Psalm 23:2-3",
    text: "He makes me lie down in green pastures, he leads me beside quiet waters, he refreshes my soul.",
    translation: "NIV",
    theme: "gratitude",
  },
  {
    reference: "Philippians 3:14",
    text: "I press on toward the goal to win the prize for which God has called me heavenward in Christ Jesus.",
    translation: "NIV",
    theme: "endurance",
  },
  {
    reference: "2 Corinthians 12:9",
    text: "My grace is sufficient for you, for my power is made perfect in weakness.",
    translation: "NIV",
    theme: "strength",
  },
  {
    reference: "Psalm 46:1",
    text: "God is our refuge and strength, an ever-present help in trouble.",
    translation: "NIV",
    theme: "courage",
  },
  {
    reference: "Psalm 139:14",
    text: "I praise you because I am fearfully and wonderfully made; your works are wonderful.",
    translation: "NIV",
    theme: "gratitude",
  },
  {
    reference: "Psalm 27:1",
    text: "The Lord is my light and my salvation; whom shall I fear? The Lord is the stronghold of my life.",
    translation: "NIV",
    theme: "courage",
  },
  {
    reference: "Proverbs 24:16",
    text: "Though the righteous fall seven times, they rise again.",
    translation: "NIV",
    theme: "perseverance",
  },
  {
    reference: "Lamentations 3:22-23",
    text: "Because of the Lord's great love we are not consumed, for his compassions never fail. They are new every morning.",
    translation: "NIV",
    theme: "gratitude",
  },
  {
    reference: "Romans 8:28",
    text: "We know that in all things God works for the good of those who love him.",
    translation: "NIV",
    theme: "joy",
  },
  {
    reference: "Psalm 90:17",
    text: "May the favor of the Lord our God rest on us; establish the work of our hands for us.",
    translation: "NIV",
    theme: "gratitude",
  },
  {
    reference: "Ephesians 6:10",
    text: "Be strong in the Lord and in his mighty power.",
    translation: "NIV",
    theme: "strength",
  },
  {
    reference: "Romans 12:12",
    text: "Be joyful in hope, patient in affliction, faithful in prayer.",
    translation: "NIV",
    theme: "joy",
  },
  {
    reference: "Deuteronomy 31:6",
    text: "Be strong and courageous. Do not be afraid or terrified because of them, for the Lord your God goes with you.",
    translation: "NIV",
    theme: "courage",
  },
];

export const WISDOM_PACKS: Record<WisdomPackId, readonly WisdomEntry[]> = {
  stoic: [
    {
      pack: "stoic",
      text: "The impediment to action advances action. What stands in the way becomes the way.",
      attribution: "Marcus Aurelius",
    },
    {
      pack: "stoic",
      text: "How long are you going to wait before you demand the best for yourself?",
      attribution: "Epictetus",
    },
    {
      pack: "stoic",
      text: "We suffer more often in imagination than in reality.",
      attribution: "Seneca",
    },
    {
      pack: "stoic",
      text: "It is not because things are difficult that we do not dare; it is because we do not dare that they are difficult.",
      attribution: "Seneca",
    },
    {
      pack: "stoic",
      text: "You have power over your mind, not outside events. Realize this, and you will find strength.",
      attribution: "Marcus Aurelius",
    },
    {
      pack: "stoic",
      text: "First say to yourself what you would be; and then do what you have to do.",
      attribution: "Epictetus",
    },
    {
      pack: "stoic",
      text: "No great thing is created suddenly.",
      attribution: "Epictetus",
    },
    {
      pack: "stoic",
      text: "Difficulties strengthen the mind, as labor does the body.",
      attribution: "Seneca",
    },
  ],
  dad_jokes: [
    {
      pack: "dad_jokes",
      text: "Why couldn't the bicycle stand up by itself? It was two-tired.",
    },
    {
      pack: "dad_jokes",
      text: "I tried to sprint past a flock of sheep this morning. It was a baaaad decision.",
    },
    {
      pack: "dad_jokes",
      text: "My legs asked for a day off. I told them to stop dragging their feet.",
    },
    {
      pack: "dad_jokes",
      text: "Why did the runner bring a ladder to the hill sprint? To reach peak performance.",
    },
    {
      pack: "dad_jokes",
      text: "I used to hate running up hills, then I realized it was just an uphill battle.",
    },
    {
      pack: "dad_jokes",
      text: "What's a cyclist's favorite kind of rock? Gravel, obviously.",
    },
    {
      pack: "dad_jokes",
      text: "My GPS said 'recalculating' three times. I call that bonus miles.",
    },
    {
      pack: "dad_jokes",
      text: "I bought shoes from a drug dealer once. I don't know what he laced them with, but I tripped the whole run.",
    },
  ],
  endurance_lore: [
    {
      pack: "endurance_lore",
      text: "It never gets easier, you just go faster.",
      attribution: "Greg LeMond",
    },
    {
      pack: "endurance_lore",
      text: "Ride as much or as little, as long or as short as you feel. But ride.",
      attribution: "Eddy Merckx",
    },
    {
      pack: "endurance_lore",
      text: "Rule #5: Harden up. Rule #9: If you are out riding in bad weather, you are officially a legend.",
      attribution: "Velominati lore",
    },
    {
      pack: "endurance_lore",
      text: "The miracle isn't that I finished. The miracle is that I had the courage to start.",
      attribution: "John Bingham",
    },
    {
      pack: "endurance_lore",
      text: "Hills are speedwork in disguise. Mostly disguise.",
      attribution: "Frank Shorter (spirit)",
    },
    {
      pack: "endurance_lore",
      text: "Never trust a tailwind on the outbound leg. It is collecting interest.",
      attribution: "Old club proverb",
    },
    {
      pack: "endurance_lore",
      text: "Consistency beats heroics nine weeks out of ten.",
      attribution: "Coach's notebook",
    },
    {
      pack: "endurance_lore",
      text: "The coffee tastes better when you earned the hill before the espresso.",
      attribution: "Sunday morning doctrine",
    },
  ],
};

/**
 * Extracts a canonical YYYY-MM-DD key from an ISO date string.
 * Falls back to UTC today only if the input cannot be parsed at all.
 */
export function extractDateKey(dateIso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateIso.trim());
  if (match && match[1] && match[2] && match[3]) {
    return `${match[1]}-${match[2]}-${match[3]}`;
  }
  const parsed = new Date(dateIso);
  if (!Number.isNaN(parsed.getTime())) {
    const year = String(parsed.getUTCFullYear()).padStart(4, "0");
    const month = String(parsed.getUTCMonth() + 1).padStart(2, "0");
    const day = String(parsed.getUTCDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  return "2026-01-01";
}

/**
 * Computes a deterministic integer index from a YYYY-MM-DD date string
 * (days since Unix epoch in UTC) so selections never drift with timezones.
 */
export function dateKeyToDayIndex(dateKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match || !match[1] || !match[2] || !match[3]) {
    return 0;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcMs = Date.UTC(year, month - 1, day);
  return Math.floor(utcMs / 86_400_000);
}

function positiveModulo(value: number, mod: number): number {
  return ((value % mod) + mod) % mod;
}

export function getDailyBibleVerse(dateIso: string): BibleVerse {
  const dateKey = extractDateKey(dateIso);
  const index = positiveModulo(dateKeyToDayIndex(dateKey), BIBLE_VERSES.length);
  const verse = BIBLE_VERSES[index];
  if (verse) {
    return verse;
  }
  return BIBLE_VERSES[0] as BibleVerse;
}

export function getDailyWisdom(dateIso: string, pack?: WisdomPackId): WisdomEntry {
  const dateKey = extractDateKey(dateIso);
  const dayIndex = dateKeyToDayIndex(dateKey);
  const packs: readonly WisdomPackId[] = ["stoic", "dad_jokes", "endurance_lore"];
  const selectedPack =
    pack ?? packs[positiveModulo(dayIndex, packs.length)] ?? "stoic";
  const entries = WISDOM_PACKS[selectedPack];
  const entryIndex = positiveModulo(dayIndex * 7 + 3, entries.length);
  const entry = entries[entryIndex];
  if (entry) {
    return entry;
  }
  return entries[0] as WisdomEntry;
}
