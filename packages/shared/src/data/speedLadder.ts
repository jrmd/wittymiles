import type { SpeedComparisonMode, SpruceTone, UnitSystem } from "../types";

export interface SpeedTier {
  id: string;
  maxMph: number;
  maxKph: number;
  comparisons: Record<SpruceTone, string>;
}

export interface SpeedBenchmark {
  id: string;
  name: string;
  article: "a" | "an";
  topSpeedMph: number;
  category: "animal" | "produce" | "everyday";
  quip?: string;
}

export interface SpeedComparisonDetails {
  benchmark: SpeedBenchmark;
  riderSpeedMph: number;
  riderSpeedKph: number;
  formattedSpeed: string;
  multiplier: number;
  direction: "slower" | "faster" | "tied";
  comparisonPhrase: string;
}

const MPS_TO_MPH = 2.2369362920544;
const MPS_TO_KPH = 3.6;

/**
 * 85+ real animals, produce legends, and absurd everyday benchmarks spanning
 * from glacial starfish (0.006 mph) to diving peregrine falcons (240 mph).
 */
export const SPEED_BENCHMARKS: readonly SpeedBenchmark[] = [
  // Produce legends
  {
    id: "potato_rolling_downhill",
    name: "potato rolling downhill",
    article: "a",
    topSpeedMph: 9.0,
    category: "produce",
    quip: "Somewhere a Yukon Gold just filed a formal sprint protest.",
  },
  {
    id: "loose_pumpkin",
    name: "loose pumpkin on a driveway",
    article: "a",
    topSpeedMph: 11.5,
    category: "produce",
    quip: "October gravity remains undefeated.",
  },
  {
    id: "runaway_cabbage",
    name: "runaway cabbage",
    article: "a",
    topSpeedMph: 7.5,
    category: "produce",
    quip: "My cabbages were not even in danger.",
  },
  {
    id: "watermelon_on_ramp",
    name: "watermelon off a loading ramp",
    article: "a",
    topSpeedMph: 13.5,
    category: "produce",
    quip: "High momentum, questionable cornering.",
  },
  {
    id: "escaped_coconut",
    name: "escaped coconut",
    article: "an",
    topSpeedMph: 16.0,
    category: "produce",
    quip: "Tropical velocity achieved with zero hydration plan.",
  },
  {
    id: "rogue_turnip",
    name: "rogue turnip",
    article: "a",
    topSpeedMph: 6.2,
    category: "produce",
    quip: "Root-vegetable aerodynamics need work.",
  },
  {
    id: "bowling_avocado",
    name: "slightly bruised avocado",
    article: "a",
    topSpeedMph: 4.8,
    category: "produce",
    quip: "Ripe for improvement.",
  },

  // Ultra-slow & glacial animals
  {
    id: "starfish",
    name: "starfish",
    article: "a",
    topSpeedMph: 0.006,
    category: "animal",
    quip: "Patience is a virtue, and you definitely cleared this bar.",
  },
  {
    id: "banana_slug",
    name: "banana slug",
    article: "a",
    topSpeedMph: 0.007,
    category: "animal",
    quip: "No slime trail required, mostly.",
  },
  {
    id: "garden_snail",
    name: "garden snail",
    article: "a",
    topSpeedMph: 0.03,
    category: "animal",
    quip: "It is literally carrying its house and still vibing.",
  },
  {
    id: "seahorse",
    name: "seahorse",
    article: "a",
    topSpeedMph: 0.01,
    category: "animal",
    quip: "World's slowest ocean commuter officially defeated.",
  },
  {
    id: "three_toed_sloth",
    name: "three-toed sloth",
    article: "a",
    topSpeedMph: 0.15,
    category: "animal",
    quip: "Moss literally grows on its draft.",
  },
  {
    id: "giant_tortoise",
    name: "giant tortoise",
    article: "a",
    topSpeedMph: 0.2,
    category: "animal",
    quip: "Slow and steady, though you had somewhere to be.",
  },
  {
    id: "snapping_turtle",
    name: "snapping turtle",
    article: "a",
    topSpeedMph: 0.9,
    category: "animal",
    quip: "Grumpy, armored, and still less dramatic than your warm-up.",
  },
  {
    id: "koala",
    name: "koala",
    article: "a",
    topSpeedMph: 1.2,
    category: "animal",
    quip: "Between naps it can almost keep up with brunch plans.",
  },
  {
    id: "gila_monster",
    name: "gila monster",
    article: "a",
    topSpeedMph: 1.5,
    category: "animal",
    quip: "Venomous lounge lizard energy.",
  },
  {
    id: "penguin",
    name: "waddling penguin",
    article: "a",
    topSpeedMph: 1.5,
    category: "animal",
    quip: "Tuxedo aerodynamics are notoriously unforgiving.",
  },
  {
    id: "turtle",
    name: "box turtle",
    article: "a",
    topSpeedMph: 1.8,
    category: "animal",
    quip: "Respectable shell-to-watt ratio.",
  },
  {
    id: "porcupine",
    name: "porcupine",
    article: "a",
    topSpeedMph: 2.0,
    category: "animal",
    quip: "Nobody drafts behind a porcupine anyway.",
  },
  {
    id: "pangolin",
    name: "pangolin",
    article: "a",
    topSpeedMph: 3.1,
    category: "animal",
    quip: "Basically a walking pinecone on a mission.",
  },

  // Casual jog & commute animals
  {
    id: "hedgehog",
    name: "hedgehog",
    article: "a",
    topSpeedMph: 4.5,
    category: "animal",
    quip: "Despite rumors, not actually blue or supersonic.",
  },
  {
    id: "beaver",
    name: "beaver",
    article: "a",
    topSpeedMph: 5.0,
    category: "animal",
    quip: "Busy building dams while you chased segments.",
  },
  {
    id: "sea_otter",
    name: "sea otter",
    article: "a",
    topSpeedMph: 5.6,
    category: "animal",
    quip: "Holding hands and still pacing smarter.",
  },
  {
    id: "platypus",
    name: "platypus",
    article: "a",
    topSpeedMph: 6.0,
    category: "animal",
    quip: "Evolution's weirdest endurance athlete.",
  },
  {
    id: "opossum",
    name: "opossum",
    article: "an",
    topSpeedMph: 7.0,
    category: "animal",
    quip: "It prefers dramatic fainting over sprint finishes.",
  },
  {
    id: "house_mouse",
    name: "house mouse",
    article: "a",
    topSpeedMph: 8.0,
    category: "animal",
    quip: "Tiny legs, alarming kitchen sprint speed.",
  },
  {
    id: "duck",
    name: "duck",
    article: "a",
    topSpeedMph: 10.0,
    category: "animal",
    quip: "Unbothered. Moisturized. Quacking in its lane.",
  },
  {
    id: "crab",
    name: "sideways-running crab",
    article: "a",
    topSpeedMph: 10.0,
    category: "animal",
    quip: "Doing all that without even facing forward.",
  },
  {
    id: "skunk",
    name: "skunk",
    article: "a",
    topSpeedMph: 10.0,
    category: "animal",
    quip: "Gets a wide berth from every car on the road.",
  },
  {
    id: "peacock",
    name: "peacock",
    article: "a",
    topSpeedMph: 10.0,
    category: "animal",
    quip: "All aero-drag tail feathers, zero apology.",
  },
  {
    id: "squirrel",
    name: "startled squirrel",
    article: "a",
    topSpeedMph: 12.0,
    category: "animal",
    quip: "Pure twitchy espresso energy.",
  },
  {
    id: "komodo_dragon",
    name: "komodo dragon",
    article: "a",
    topSpeedMph: 12.0,
    category: "animal",
    quip: "Good news: you wouldn't lose a long sprint to one. Wait.",
  },
  {
    id: "raccoon",
    name: "raccoon with a bagel",
    article: "a",
    topSpeedMph: 15.0,
    category: "animal",
    quip: "Fueling strategy: stolen carb loading.",
  },
  {
    id: "bad_tempered_goose",
    name: "bad-tempered goose",
    article: "a",
    topSpeedMph: 15.0,
    category: "animal",
    quip: "The ultimate heart-rate zone stimulator.",
  },
  {
    id: "ferret",
    name: "ferret",
    article: "a",
    topSpeedMph: 15.0,
    category: "animal",
    quip: "Long noodle body, pure chaos cadence.",
  },
  {
    id: "manatee",
    name: "manatee",
    article: "a",
    topSpeedMph: 15.0,
    category: "animal",
    quip: "Floaty sea potato with surprising burst speed.",
  },
  {
    id: "chihuahua",
    name: "furious chihuahua",
    article: "a",
    topSpeedMph: 15.0,
    category: "animal",
    quip: "Running purely on audacity and vibration.",
  },
  {
    id: "dachshund",
    name: "dachshund",
    article: "a",
    topSpeedMph: 18.0,
    category: "animal",
    quip: "Low center of gravity makes for terrifying aero.",
  },

  // Mid-pack bruisers & sprinters
  {
    id: "aardvark",
    name: "aardvark",
    article: "an",
    topSpeedMph: 25.0,
    category: "animal",
    quip: "Built like a shovel and still outrunning your breakaway.",
  },
  {
    id: "hippopotamus",
    name: "hippopotamus",
    article: "a",
    topSpeedMph: 19.0,
    category: "animal",
    quip: "Two tons of pure 'move out of the bike lane' energy.",
  },
  {
    id: "badger",
    name: "badger",
    article: "a",
    topSpeedMph: 19.0,
    category: "animal",
    quip: "Angry cylinder with surprisingly brisk splits.",
  },
  {
    id: "honey_badger",
    name: "honey badger",
    article: "a",
    topSpeedMph: 19.0,
    category: "animal",
    quip: "It does not care about your FTP.",
  },
  {
    id: "beagle",
    name: "beagle on a scent",
    article: "a",
    topSpeedMph: 20.0,
    category: "animal",
    quip: "Nose down, tail high, GPS zigzagging everywhere.",
  },
  {
    id: "meerkat",
    name: "meerkat",
    article: "a",
    topSpeedMph: 20.0,
    category: "animal",
    quip: "Checking over its shoulder like a crit racer.",
  },
  {
    id: "iguana",
    name: "green iguana",
    article: "a",
    topSpeedMph: 21.0,
    category: "animal",
    quip: "Sun-powered sprint bursts only.",
  },
  {
    id: "capybara",
    name: "capybara",
    article: "a",
    topSpeedMph: 22.0,
    category: "animal",
    quip: "Chill vibes right up until someone cancels the hot tub.",
  },
  {
    id: "red_panda",
    name: "red panda",
    article: "a",
    topSpeedMph: 24.0,
    category: "animal",
    quip: "Too adorable to be this fast.",
  },
  {
    id: "wombat",
    name: "wombat",
    article: "a",
    topSpeedMph: 25.0,
    category: "animal",
    quip: "Compact cube of pure Australian horsepower.",
  },
  {
    id: "corgi",
    name: "corgi",
    article: "a",
    topSpeedMph: 25.0,
    category: "animal",
    quip: "Stubby legs turning over at 240 RPM.",
  },
  {
    id: "wild_turkey",
    name: "wild turkey",
    article: "a",
    topSpeedMph: 25.0,
    category: "animal",
    quip: "November survival mode unlocked.",
  },
  {
    id: "roadrunner",
    name: "roadrunner",
    article: "a",
    topSpeedMph: 26.0,
    category: "animal",
    quip: "Meep meep echoes painfully in the distance.",
  },
  {
    id: "golden_retriever",
    name: "golden retriever",
    article: "a",
    topSpeedMph: 28.0,
    category: "animal",
    quip: "Joyful, breathless, and ready to chase a tennis ball.",
  },
  {
    id: "armadillo",
    name: "armadillo",
    article: "an",
    topSpeedMph: 30.0,
    category: "animal",
    quip: "Armored bowling ball with surprising cruise speed.",
  },
  {
    id: "warthog",
    name: "warthog",
    article: "a",
    topSpeedMph: 30.0,
    category: "animal",
    quip: "Hakuna matata, maximum tempo.",
  },
  {
    id: "wild_boar",
    name: "wild boar",
    article: "a",
    topSpeedMph: 30.0,
    category: "animal",
    quip: "No drafting recommended.",
  },
  {
    id: "tapir",
    name: "tapir",
    article: "a",
    topSpeedMph: 30.0,
    category: "animal",
    quip: "Long-snouted stealth sprinter.",
  },
  {
    id: "emu",
    name: "emu",
    article: "an",
    topSpeedMph: 31.0,
    category: "animal",
    quip: "Technically undefeated in military conflicts.",
  },
  {
    id: "fox",
    name: "red fox",
    article: "a",
    topSpeedMph: 31.0,
    category: "animal",
    quip: "Fluffy tail deployed like a speed brake.",
  },

  // Serious highway wildlife
  {
    id: "grizzly_bear",
    name: "grizzly bear",
    article: "a",
    topSpeedMph: 35.0,
    category: "animal",
    quip: "Reminder: you only have to outrun your riding buddy.",
  },
  {
    id: "moose",
    name: "moose",
    article: "a",
    topSpeedMph: 35.0,
    category: "animal",
    quip: "Antlers add drag and intimidation.",
  },
  {
    id: "alpaca",
    name: "alpaca",
    article: "an",
    topSpeedMph: 35.0,
    category: "animal",
    quip: "Sweater-grade aero efficiency.",
  },
  {
    id: "llama",
    name: "llama",
    article: "a",
    topSpeedMph: 35.0,
    category: "animal",
    quip: "Judges your cadence silently from the meadow.",
  },
  {
    id: "bison",
    name: "bison",
    article: "a",
    topSpeedMph: 35.0,
    category: "animal",
    quip: "Basically a furry freight train.",
  },
  {
    id: "flamingo",
    name: "flamingo",
    article: "a",
    topSpeedMph: 35.0,
    category: "animal",
    quip: "Pink kit, absurd leg-to-torso ratio.",
  },
  {
    id: "jackrabbit",
    name: "jackrabbit",
    article: "a",
    topSpeedMph: 40.0,
    category: "animal",
    quip: "Built like twin carbon springs.",
  },
  {
    id: "pelican",
    name: "pelican",
    article: "a",
    topSpeedMph: 40.0,
    category: "animal",
    quip: "Carrying enough snacks in its beak for a century ride.",
  },
  {
    id: "ostrich",
    name: "ostrich",
    article: "an",
    topSpeedMph: 43.0,
    category: "animal",
    quip: "Zero upper-body workout, all legs.",
  },
  {
    id: "coyote",
    name: "coyote",
    article: "a",
    topSpeedMph: 43.0,
    category: "animal",
    quip: "Perpetually waiting on Acme rocket delivery.",
  },
  {
    id: "kangaroo",
    name: "kangaroo",
    article: "a",
    topSpeedMph: 44.0,
    category: "animal",
    quip: "Skipped arm day? Never skipped bounce day.",
  },
  {
    id: "greyhound",
    name: "greyhound",
    article: "a",
    topSpeedMph: 45.0,
    category: "animal",
    quip: "A noodle horse designed in a wind tunnel.",
  },
  {
    id: "reindeer",
    name: "reindeer",
    article: "a",
    topSpeedMph: 50.0,
    category: "animal",
    quip: "Peak winter base-miles training.",
  },
  {
    id: "pronghorn",
    name: "pronghorn",
    article: "a",
    topSpeedMph: 55.0,
    category: "animal",
    quip: "America's fastest mammal holds tempo forever.",
  },
  {
    id: "mallard_duck",
    name: "mallard duck in flight",
    article: "a",
    topSpeedMph: 55.0,
    category: "animal",
    quip: "Much faster once it stops judging your bread.",
  },
  {
    id: "swordfish",
    name: "swordfish",
    article: "a",
    topSpeedMph: 60.0,
    category: "animal",
    quip: "Built-in nose cone for slicing KOMs.",
  },
  {
    id: "sailfish",
    name: "sailfish",
    article: "a",
    topSpeedMph: 68.0,
    category: "animal",
    quip: "Ocean-grade tailwind specialist.",
  },
  {
    id: "cheetah",
    name: "cheetah",
    article: "a",
    topSpeedMph: 70.0,
    category: "animal",
    quip: "Needs a 20-minute nap afterward, just like you.",
  },
  {
    id: "peregrine_falcon",
    name: "diving peregrine falcon",
    article: "a",
    topSpeedMph: 240.0,
    category: "animal",
    quip: "The undisputed descending world champion.",
  },

  // Everyday absurd objects
  {
    id: "roomba",
    name: "determined Roomba",
    article: "a",
    topSpeedMph: 0.67,
    category: "everyday",
    quip: "Bounces off fewer curbs than a Sunday group ride.",
  },
  {
    id: "mall_escalator",
    name: "mall escalator",
    article: "a",
    topSpeedMph: 1.5,
    category: "everyday",
    quip: "Steady zone 1 effort straight to Auntie Anne's.",
  },
  {
    id: "office_chair",
    name: "hallway office chair",
    article: "an",
    topSpeedMph: 3.5,
    category: "everyday",
    quip: "Swivel-wheel handling requires nerves of steel.",
  },
  {
    id: "rolling_suitcase",
    name: "rolling suitcase at gate B12",
    article: "a",
    topSpeedMph: 4.2,
    category: "everyday",
    quip: "Late-for-boarding adrenaline adds 40 watts.",
  },
  {
    id: "lawn_mower",
    name: "push lawn mower",
    article: "a",
    topSpeedMph: 5.0,
    category: "everyday",
    quip: "High torque, aggressively suburban soundtrack.",
  },
  {
    id: "mildly_annoyed_toddler",
    name: "mildly annoyed toddler",
    article: "a",
    topSpeedMph: 6.0,
    category: "everyday",
    quip: "Runs indefinitely once holding something forbidden.",
  },
  {
    id: "mobility_scooter",
    name: "mobility scooter",
    article: "a",
    topSpeedMph: 8.0,
    category: "everyday",
    quip: "Smooth cruise control, undefeated grocery basket.",
  },
  {
    id: "wet_umbrella",
    name: "wet umbrella tumbling in a gust",
    article: "a",
    topSpeedMph: 11.0,
    category: "everyday",
    quip: "Pure tailwind chaos.",
  },
  {
    id: "shopping_cart_in_wind",
    name: "shopping cart in a windy parking lot",
    article: "a",
    topSpeedMph: 14.0,
    category: "everyday",
    quip: "Locked front wheel adds authentic gravel feel.",
  },
  {
    id: "golf_cart",
    name: "golf cart",
    article: "a",
    topSpeedMph: 19.0,
    category: "everyday",
    quip: "Cruising toward the turn dog with authority.",
  },
];

// Trim any accidental whitespace in IDs cleanly via normalized check
export const SPEED_BENCHMARK_COUNT = SPEED_BENCHMARKS.length;

/**
 * Classic speed ladder ordered from slowest to fastest.
 * Kept exported for backwards compatibility and default (unseeded) tone lines.
 */
export const SPEED_LADDER: readonly SpeedTier[] = [
  {
    id: "potato",
    maxMph: 11,
    maxKph: 17.7,
    comparisons: {
      roast:
        "you were literally slower than a potato rolling downhill. Somewhere a Yukon Gold just filed a formal sprint protest.",
      hype:
        "slower than a potato on paper, yet completely undefeated against the couch. Respect every single watt out there.",
      dry_wit:
        "telemetry confirms you peaked slower than a potato. Physics remained largely unbothered.",
      wholesome:
        "slower than a potato, and honestly that cozy pace sounds wonderful for the soul.",
      chaotic:
        "ALERT: slower than a potato detected. Root vegetables across the county just woke up smiling.",
    },
  },
  {
    id: "golden_retriever",
    maxMph: 16,
    maxKph: 25.7,
    comparisons: {
      roast:
        "peaked at brisk-golden-retriever-chasing-a-tennis-ball speed. At least the hair stayed tidy.",
      hype:
        "locked in at golden-retriever cruising speed. Smooth, joyful, and already ahead of yesterday.",
      dry_wit:
        "maximum velocity matched a mildly motivated scooter. Aero savings were negligible.",
      wholesome:
        "cruising right around happy-dog-on-a-walk speed. Every mile still counts the same.",
      chaotic:
        "officially outpaced a mall escalator. The sidewalk pigeons are whispering your name.",
    },
  },
  {
    id: "city_bus",
    maxMph: 22,
    maxKph: 35.4,
    comparisons: {
      roast:
        "briefly threatened a city bus between stoplights. The bus did not notice.",
      hype:
        "solid commuter-rocket energy out there. You had the green-light timing dialed in nicely.",
      dry_wit:
        "peak speed approached suburban neighborhood-watch concern levels.",
      wholesome:
        "swift, steady, and genuinely moving. You earned that post-session breeze.",
      chaotic:
        "entered squirrel-with-an-espresso territory. Brakes are merely a suggestion at this point.",
    },
  },
  {
    id: "peloton_wannabe",
    maxMph: 28,
    maxKph: 45.1,
    comparisons: {
      roast:
        "hit full Saturday-morning-breakaway speed. Your imaginary team car is proud.",
      hype:
        "serious velocity unlocked. That is legit peloton-pull speed right there.",
      dry_wit:
        "speed briefly qualified as suspiciously brisk for someone not being chased.",
      wholesome:
        "zooming with confidence and joy. Look at what strong legs and showing up can build.",
      chaotic:
        "warp factor beige achieved. Mailboxes blurred into abstract impressionist art.",
    },
  },
  {
    id: "speed_camera",
    maxMph: 35,
    maxKph: 56.3,
    comparisons: {
      roast:
        "flirted with a school-zone speed camera. Save some drama for the race, champ.",
      hype:
        "absolute missile mode. You turned gravity and grit into pure highlight-reel speed.",
      dry_wit:
        "velocity reached a point where insurance forms grow visibly nervous.",
      wholesome:
        "flying like the wind and loving every second. Keep those eyes up and smile wide.",
      chaotic:
        "radar guns are sweating. You nearly unlocked a side quest in a different zip code.",
    },
  },
  {
    id: "warp_speed",
    maxMph: Number.POSITIVE_INFINITY,
    maxKph: Number.POSITIVE_INFINITY,
    comparisons: {
      roast:
        "entered did-you-forget-to-turn-off-the-app-in-the-car velocity. Impressive either way.",
      hype:
        "straight-up pro-descent energy. Frame that speed graph and hang it in the Louvre.",
      dry_wit:
        "maximum speed exceeded casual conversation standards. Documentation recommended.",
      wholesome:
        "pure soaring momentum today. What an exhilarating stretch of open road.",
      chaotic:
        "congratulations, you broke the sound barrier of reasonable brunch plans.",
    },
  },
];

export function formatSpeedValue(maxSpeedMps: number, unitSystem: UnitSystem): string {
  if (unitSystem === "metric") {
    return `${(maxSpeedMps * MPS_TO_KPH).toFixed(1)} kph`;
  }
  return `${(maxSpeedMps * MPS_TO_MPH).toFixed(1)} mph`;
}

function formatMultiplier(ratio: number): string {
  if (ratio >= 100) {
    return `${Math.round(ratio).toLocaleString("en-US")}x`;
  }
  return `${ratio.toFixed(1)}x`;
}

function findBenchmarkById(id: string): SpeedBenchmark | undefined {
  return SPEED_BENCHMARKS.find((entry) => entry.id === id);
}

function buildRotationPool(
  riderSpeedMph: number,
  mode: SpeedComparisonMode = "roast",
): SpeedBenchmark[] {
  const safeSpeed = Math.max(riderSpeedMph, 0.05);
  const catalog =
    mode === "animal"
      ? SPEED_BENCHMARKS.filter((entry) => entry.category === "animal")
      : SPEED_BENCHMARKS;

  // Pick a wide, hilarious band of benchmarks around the rider's speed.
  const inBand = catalog.filter((entry) => {
    const ratio =
      entry.topSpeedMph >= safeSpeed
        ? entry.topSpeedMph / safeSpeed
        : safeSpeed / entry.topSpeedMph;
    return ratio <= 12 || (entry.topSpeedMph < safeSpeed && ratio <= 60);
  });

  const basePool = inBand.length >= 12 ? inBand : [...catalog];

  // Prioritize signature comedy/animal picks at the front for casual speeds.
  const pinnedIds: string[] = [];
  if (mode === "roast" && riderSpeedMph <= 11) {
    pinnedIds.push("potato_rolling_downhill");
  }
  if (riderSpeedMph < 22 && riderSpeedMph >= 4) {
    pinnedIds.push("aardvark");
  }

  const pinned: SpeedBenchmark[] = [];
  const pinnedSet = new Set<string>();
  for (const id of pinnedIds) {
    const match = catalog.find((entry) => entry.id === id);
    if (match && !pinnedSet.has(match.id)) {
      pinned.push(match);
      pinnedSet.add(match.id);
    }
  }

  const remainder = basePool.filter((entry) => !pinnedSet.has(entry.id));
  return [...pinned, ...remainder];
}

export function getSpeedComparisonDetails(
  maxSpeedMps: number,
  unitSystem: UnitSystem,
  seed?: number,
  mode: SpeedComparisonMode = "roast",
): SpeedComparisonDetails {
  const riderSpeedMph = Math.max(0, maxSpeedMps * MPS_TO_MPH);
  const riderSpeedKph = Math.max(0, maxSpeedMps * MPS_TO_KPH);
  const formattedSpeed = formatSpeedValue(Math.max(0, maxSpeedMps), unitSystem);

  const pool = buildRotationPool(riderSpeedMph, mode);
  const selectedIndex =
    typeof seed === "number" && Number.isFinite(seed)
      ? Math.abs(Math.floor(seed)) % pool.length
      : 0;
  const fallback =
    pool[0] ??
    findBenchmarkById("aardvark") ??
    (SPEED_BENCHMARKS[0] as SpeedBenchmark);
  const benchmark = pool[selectedIndex] ?? fallback;

  if (riderSpeedMph <= 0.001) {
    return {
      benchmark,
      riderSpeedMph,
      riderSpeedKph,
      formattedSpeed,
      multiplier: Number.POSITIVE_INFINITY,
      direction: "slower",
      comparisonPhrase: `standing still next to ${benchmark.article} ${benchmark.name}`,
    };
  }

  const ratio =
    benchmark.topSpeedMph >= riderSpeedMph
      ? benchmark.topSpeedMph / riderSpeedMph
      : riderSpeedMph / benchmark.topSpeedMph;

  if (ratio < 1.05) {
    return {
      benchmark,
      riderSpeedMph,
      riderSpeedKph,
      formattedSpeed,
      multiplier: 1,
      direction: "tied",
      comparisonPhrase: `roughly tied with ${benchmark.article} ${benchmark.name}`,
    };
  }

  const direction = riderSpeedMph < benchmark.topSpeedMph ? "slower" : "faster";
  const comparisonPhrase = `${formatMultiplier(ratio)} ${direction} than ${benchmark.article} ${benchmark.name}`;

  return {
    benchmark,
    riderSpeedMph,
    riderSpeedKph,
    formattedSpeed,
    multiplier: Number(ratio.toFixed(1)),
    direction,
    comparisonPhrase,
  };
}

export function getSpeedRoastLine(
  maxSpeedMps: number,
  tone: SpruceTone,
  unitSystem: UnitSystem,
  seed?: number,
  mode: SpeedComparisonMode = "roast",
): string {
  if (mode === "animal") {
    const details = getSpeedComparisonDetails(maxSpeedMps, unitSystem, seed, "animal");
    const quipSuffix = details.benchmark.quip ? ` ${details.benchmark.quip}` : "";
    const byTone: Record<SpruceTone, string> = {
      roast: `${details.formattedSpeed} max: ${details.comparisonPhrase}.${quipSuffix}`,
      hype: `${details.formattedSpeed} max: ${details.comparisonPhrase}! Respect the effort.${quipSuffix}`,
      dry_wit: `${details.formattedSpeed} max: telemetry confirms ${details.comparisonPhrase}.${quipSuffix}`,
      wholesome: `${details.formattedSpeed} max: ${details.comparisonPhrase}. Every mile out there counts.${quipSuffix}`,
      chaotic: `${details.formattedSpeed} max: ${details.comparisonPhrase}! Wildlife officials are taking notes.${quipSuffix}`,
    };
    return byTone[tone];
  }

  // Unseeded roast mode uses rich, witty SPEED_LADDER lines.
  if (seed === undefined) {
    const mph = maxSpeedMps * MPS_TO_MPH;
    const kph = maxSpeedMps * MPS_TO_KPH;
    const tier =
      SPEED_LADDER.find((entry) =>
        unitSystem === "metric" ? kph <= entry.maxKph : mph <= entry.maxMph,
      ) ?? (SPEED_LADDER[SPEED_LADDER.length - 1] as SpeedTier);

    const formattedSpeed = formatSpeedValue(maxSpeedMps, unitSystem);
    return `${formattedSpeed} max: ${tier.comparisons[tone]}`;
  }

  const details = getSpeedComparisonDetails(maxSpeedMps, unitSystem, seed, "roast");
  const quipSuffix = details.benchmark.quip ? ` ${details.benchmark.quip}` : "";
  const byTone: Record<SpruceTone, string> = {
    roast: `${details.formattedSpeed} max: ${details.comparisonPhrase}.${quipSuffix}`,
    hype: `${details.formattedSpeed} max: ${details.comparisonPhrase}! Big energy out there.${quipSuffix}`,
    dry_wit: `${details.formattedSpeed} max: telemetry confirms ${details.comparisonPhrase}.${quipSuffix}`,
    wholesome: `${details.formattedSpeed} max: ${details.comparisonPhrase}. Great day to keep moving.${quipSuffix}`,
    chaotic: `${details.formattedSpeed} max: ${details.comparisonPhrase}! Unhinged pace report.${quipSuffix}`,
  };
  return byTone[tone];
}
