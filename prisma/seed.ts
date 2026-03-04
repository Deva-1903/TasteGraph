import { Category, Intimacy, ItemSource, PrismaClient, WorldVisibility } from "@prisma/client";
import { hash } from "bcryptjs";

import { computeFingerprintsAndSimilarityForAll } from "../src/lib/services/matching";
import { slugify } from "../src/lib/utils";

const prisma = new PrismaClient();
const DEMO_PASSWORD = "tastegraph123";
const EXTRA_USER_COUNT = 96;
const ITEMS_PER_CATEGORY = 180;
const USER_ITEMS_TARGET = 48;

type SeedUser = {
  username: string;
  displayName: string;
  bio: string;
  featuredCategories: Category[];
  cluster: "arthouse" | "pop" | "philosophy" | "travelfood";
};

type SeedItemInput = {
  category: Category;
  title: string;
  creator: string;
  year: number;
};

const CATEGORY_CONFIG: Record<
  Category,
  {
    creators: string[];
    titlePartsA: string[];
    titlePartsB: string[];
    years: [number, number];
    tagPool: string[];
    specialTitles: string[];
  }
> = {
  FILM: {
    creators: [
      "Andrei Tarkovsky",
      "Agnès Varda",
      "Wong Kar-wai",
      "Claire Denis",
      "Park Chan-wook",
      "Céline Sciamma",
      "Satyajit Ray",
      "Kelly Reichardt",
      "Edward Yang",
      "Krzysztof Kieślowski"
    ],
    titlePartsA: [
      "Silent",
      "Late",
      "Hidden",
      "Velvet",
      "Winter",
      "Burning",
      "Paper",
      "Neon",
      "Glass",
      "Electric"
    ],
    titlePartsB: [
      "Stations",
      "Harbor",
      "Monsoon",
      "Letters",
      "Garden",
      "Crossing",
      "Cinema",
      "Interlude",
      "Subway",
      "Mirrors"
    ],
    years: [1963, 2022],
    tagPool: [
      "slow cinema",
      "arthouse",
      "existentialism",
      "coming of age",
      "surrealism",
      "urban alienation",
      "noir",
      "dream logic",
      "minimal dialogue"
    ],
    specialTitles: [
      "The Color of Quiet Stations",
      "Ashes of the Tramline",
      "Riverlight in August",
      "Dust of the Last Matinee"
    ]
  },
  BOOK: {
    creators: [
      "Ursula K. Le Guin",
      "Haruki Murakami",
      "Toni Morrison",
      "Elena Ferrante",
      "Kazuo Ishiguro",
      "Marilynne Robinson",
      "Clarice Lispector",
      "Jorge Luis Borges",
      "Octavia Butler",
      "Rachel Cusk"
    ],
    titlePartsA: [
      "Atlas",
      "Memory",
      "Shadow",
      "Garden",
      "Night",
      "Archive",
      "House",
      "Theory",
      "Map",
      "Chorus"
    ],
    titlePartsB: [
      "of Forgotten Winters",
      "of Borrowed Names",
      "for the Restless",
      "of Open Rooms",
      "against Certainty",
      "without End",
      "and Other Seasons",
      "for Quiet Revolutions",
      "of Small Exits",
      "in Exile"
    ],
    years: [1959, 2024],
    tagPool: [
      "magical realism",
      "existentialism",
      "diaspora",
      "feminist literature",
      "speculative fiction",
      "memory",
      "postcolonial",
      "lyrical prose",
      "epistolary"
    ],
    specialTitles: [
      "Atlas of Forgotten Winters",
      "Manual for Tender Catastrophes",
      "The City That Learns Your Name",
      "Field Notes on Soft Power"
    ]
  },
  MUSIC: {
    creators: [
      "Cocteau Twins",
      "Radiohead",
      "Björk",
      "FKA twigs",
      "Burial",
      "Nujabes",
      "Joanna Newsom",
      "The Cure",
      "Kendrick Lamar",
      "Mitski"
    ],
    titlePartsA: [
      "Neon",
      "Quiet",
      "Midnight",
      "Signal",
      "Velvet",
      "Amber",
      "Static",
      "Ocean",
      "Silver",
      "Hollow"
    ],
    titlePartsB: [
      "Monastery",
      "Loops",
      "Transit",
      "Choir",
      "Distortion",
      "Sketches",
      "Petals",
      "Radio",
      "Waves",
      "Blueprint"
    ],
    years: [1972, 2025],
    tagPool: [
      "shoegaze",
      "dream pop",
      "ambient",
      "trip hop",
      "post punk",
      "hyperpop",
      "lo-fi",
      "jazz fusion",
      "indie"
    ],
    specialTitles: [
      "Neon Monastery",
      "Sleepwalk Frequency",
      "Tidal Syntax",
      "Fracture Choir"
    ]
  },
  FOOD: {
    creators: [
      "Tokyo",
      "Lagos",
      "Addis Ababa",
      "Istanbul",
      "Seoul",
      "Naples",
      "Lima",
      "Mexico City",
      "Bangkok",
      "Beirut"
    ],
    titlePartsA: [
      "Midnight",
      "Fermented",
      "Smoky",
      "Golden",
      "Charred",
      "Silk",
      "Saffron",
      "Citrus",
      "Stone",
      "River"
    ],
    titlePartsB: [
      "Ramen",
      "Injera",
      "Dumplings",
      "Noodles",
      "Stew",
      "Broth",
      "Pickles",
      "Rice Bowl",
      "Tacos",
      "Curry"
    ],
    years: [1900, 2025],
    tagPool: [
      "ethiopian",
      "ramen",
      "street food",
      "fermentation",
      "comfort food",
      "spicy",
      "regional",
      "seasonal",
      "family recipe"
    ],
    specialTitles: [
      "Fermented Plum Noodles",
      "After Rain Injera",
      "Lime Ash Broth",
      "Night Market Udon"
    ]
  },
  PLACE: {
    creators: [
      "Iceland",
      "Kyoto",
      "Lisbon",
      "Oaxaca",
      "Cape Town",
      "Tbilisi",
      "Copenhagen",
      "Marseille",
      "Reykjavik",
      "Oslo"
    ],
    titlePartsA: [
      "Brutalist",
      "Hidden",
      "Wind",
      "Rain",
      "Quiet",
      "Golden",
      "Long",
      "Old",
      "Northern",
      "Luminous"
    ],
    titlePartsB: [
      "Library",
      "Museum",
      "Cliff Path",
      "Train Station",
      "Courtyard",
      "Harbor",
      "Observatory",
      "Forest Loop",
      "Market",
      "Bridge"
    ],
    years: [1800, 2025],
    tagPool: [
      "brutalism",
      "coastal",
      "museum",
      "hiking",
      "cafe culture",
      "architecture",
      "night walk",
      "history",
      "solitude"
    ],
    specialTitles: [
      "Svalbard Seed Vault Reading Room",
      "The Last Tram Viewpoint",
      "Fjordside Brutalist Chapel",
      "Museum of Tidal Clocks"
    ]
  },
  IDEA: {
    creators: [
      "Simone de Beauvoir",
      "James Baldwin",
      "bell hooks",
      "Byung-Chul Han",
      "Hannah Arendt",
      "Frantz Fanon",
      "Donna Haraway",
      "Sara Ahmed",
      "Martha Nussbaum",
      "Michel Foucault"
    ],
    titlePartsA: [
      "Tender",
      "Radical",
      "Public",
      "Slow",
      "Plural",
      "Quiet",
      "Critical",
      "Networked",
      "Liminal",
      "Embodied"
    ],
    titlePartsB: [
      "Nihilism",
      "Care",
      "Attention",
      "Memory",
      "Belonging",
      "Ritual",
      "Uncertainty",
      "Solidarity",
      "Repair",
      "Agency"
    ],
    years: [1901, 2025],
    tagPool: [
      "existentialism",
      "stoicism",
      "phenomenology",
      "post-structuralism",
      "systems thinking",
      "ethics",
      "political theory",
      "attention economy",
      "identity"
    ],
    specialTitles: [
      "Tender Nihilism",
      "Practices of Radical Care",
      "Civic Attention and Noise",
      "Plural Memory Theory"
    ]
  }
};

const TAGS = [
  { name: "slow cinema", categoryScope: Category.FILM },
  { name: "existentialism", categoryScope: Category.IDEA },
  { name: "magical realism", categoryScope: Category.BOOK },
  { name: "shoegaze", categoryScope: Category.MUSIC },
  { name: "ethiopian", categoryScope: Category.FOOD },
  { name: "ramen", categoryScope: Category.FOOD },
  { name: "brutalism", categoryScope: Category.PLACE },
  { name: "arthouse", categoryScope: Category.FILM },
  { name: "dream logic", categoryScope: Category.FILM },
  { name: "speculative fiction", categoryScope: Category.BOOK },
  { name: "lyrical prose", categoryScope: Category.BOOK },
  { name: "ambient", categoryScope: Category.MUSIC },
  { name: "trip hop", categoryScope: Category.MUSIC },
  { name: "street food", categoryScope: Category.FOOD },
  { name: "fermentation", categoryScope: Category.FOOD },
  { name: "coastal", categoryScope: Category.PLACE },
  { name: "museum", categoryScope: Category.PLACE },
  { name: "phenomenology", categoryScope: Category.IDEA },
  { name: "systems thinking", categoryScope: Category.IDEA },
  { name: "attention economy", categoryScope: Category.IDEA },
  { name: "diaspora", categoryScope: Category.BOOK },
  { name: "urban alienation", categoryScope: Category.FILM },
  { name: "post punk", categoryScope: Category.MUSIC },
  { name: "comfort food", categoryScope: Category.FOOD },
  { name: "architecture", categoryScope: Category.PLACE },
  { name: "political theory", categoryScope: Category.IDEA },
  { name: "memory", categoryScope: Category.BOOK },
  { name: "minimal dialogue", categoryScope: Category.FILM },
  { name: "indie", categoryScope: Category.MUSIC },
  { name: "seasonal", categoryScope: Category.FOOD },
  { name: "night walk", categoryScope: Category.PLACE },
  { name: "identity", categoryScope: Category.IDEA }
];

const BASE_USERS: SeedUser[] = [
  {
    username: "devaanand",
    displayName: "Deva Anand",
    bio: "Builder, cinephile, and obsessive collector of cross-media rabbit holes.",
    featuredCategories: [Category.FILM, Category.MUSIC, Category.IDEA],
    cluster: "arthouse"
  },
  {
    username: "ada",
    displayName: "Ada Bloom",
    bio: "Arthouse film journals, rain-soaked walks, and books that feel like dreams.",
    featuredCategories: [Category.FILM, Category.BOOK, Category.IDEA],
    cluster: "arthouse"
  },
  {
    username: "milo",
    displayName: "Milo Reyes",
    bio: "Cinema + post-punk records + minimal food spots.",
    featuredCategories: [Category.FILM, Category.MUSIC, Category.FOOD],
    cluster: "arthouse"
  },
  {
    username: "soren",
    displayName: "Soren Hale",
    bio: "I keep lists of scenes, riffs, and ideas that changed my trajectory.",
    featuredCategories: [Category.FILM, Category.IDEA, Category.MUSIC],
    cluster: "arthouse"
  },
  {
    username: "lina",
    displayName: "Lina Park",
    bio: "I follow mood and texture across books, places, and old movies.",
    featuredCategories: [Category.BOOK, Category.FILM, Category.PLACE],
    cluster: "arthouse"
  },
  {
    username: "rhea",
    displayName: "Rhea Sol",
    bio: "Documentary obsession and handwritten reading logs.",
    featuredCategories: [Category.FILM, Category.BOOK, Category.IDEA],
    cluster: "arthouse"
  },
  {
    username: "jun",
    displayName: "Jun Okafor",
    bio: "Quiet records and books that hold philosophical pressure.",
    featuredCategories: [Category.MUSIC, Category.BOOK, Category.IDEA],
    cluster: "arthouse"
  },
  {
    username: "cass",
    displayName: "Cass Vega",
    bio: "Blockbusters, earworms, and food crawls with friends.",
    featuredCategories: [Category.FILM, Category.MUSIC, Category.FOOD],
    cluster: "pop"
  },
  {
    username: "dev",
    displayName: "Dev Kapoor",
    bio: "Pop timelines, game soundtracks, and late-night noodles.",
    featuredCategories: [Category.MUSIC, Category.FILM, Category.FOOD],
    cluster: "pop"
  },
  {
    username: "noa",
    displayName: "Noa Finch",
    bio: "Mainstream on the surface, deep cuts underneath.",
    featuredCategories: [Category.MUSIC, Category.BOOK, Category.FILM],
    cluster: "pop"
  },
  {
    username: "kiki",
    displayName: "Kiki Tran",
    bio: "K-pop choreography, anime scores, and comfort food maps.",
    featuredCategories: [Category.MUSIC, Category.FOOD, Category.PLACE],
    cluster: "pop"
  },
  {
    username: "otis",
    displayName: "Otis Gray",
    bio: "Pop culture archivist with a soft spot for weird essays.",
    featuredCategories: [Category.FILM, Category.BOOK, Category.MUSIC],
    cluster: "pop"
  },
  {
    username: "mira",
    displayName: "Mira Dutta",
    bio: "Philosophy first, then everything else.",
    featuredCategories: [Category.IDEA, Category.BOOK, Category.FILM],
    cluster: "philosophy"
  },
  {
    username: "yuna",
    displayName: "Yuna Hart",
    bio: "Political theory, museums, and novels full of arguments.",
    featuredCategories: [Category.IDEA, Category.BOOK, Category.PLACE],
    cluster: "philosophy"
  },
  {
    username: "ellis",
    displayName: "Ellis Cho",
    bio: "Academic rabbit holes and reflective cinema.",
    featuredCategories: [Category.IDEA, Category.FILM, Category.BOOK],
    cluster: "philosophy"
  },
  {
    username: "pavel",
    displayName: "Pavel Quinn",
    bio: "I map concepts the way others map cities.",
    featuredCategories: [Category.IDEA, Category.PLACE, Category.BOOK],
    cluster: "philosophy"
  },
  {
    username: "zara",
    displayName: "Zara Noon",
    bio: "Travel diaries, regional cuisine, and station architecture.",
    featuredCategories: [Category.PLACE, Category.FOOD, Category.BOOK],
    cluster: "travelfood"
  },
  {
    username: "ivo",
    displayName: "Ivo Lane",
    bio: "I chase cities by their markets and museums.",
    featuredCategories: [Category.PLACE, Category.FOOD, Category.FILM],
    cluster: "travelfood"
  },
  {
    username: "hana",
    displayName: "Hana Idris",
    bio: "Food routes + documentary films + architecture notes.",
    featuredCategories: [Category.FOOD, Category.PLACE, Category.FILM],
    cluster: "travelfood"
  },
  {
    username: "quinn",
    displayName: "Quinn Vale",
    bio: "Maps, meals, and melancholic playlists.",
    featuredCategories: [Category.PLACE, Category.MUSIC, Category.FOOD],
    cluster: "travelfood"
  },
  {
    username: "teo",
    displayName: "Teo Marin",
    bio: "Ramen pilgrimages and long reads on train rides.",
    featuredCategories: [Category.FOOD, Category.BOOK, Category.PLACE],
    cluster: "travelfood"
  }
];

const CLUSTER_CATEGORY_PRIORITY: Record<SeedUser["cluster"], Category[]> = {
  arthouse: [Category.FILM, Category.BOOK, Category.IDEA, Category.MUSIC, Category.PLACE, Category.FOOD],
  pop: [Category.MUSIC, Category.FILM, Category.FOOD, Category.BOOK, Category.PLACE, Category.IDEA],
  philosophy: [Category.IDEA, Category.BOOK, Category.FILM, Category.PLACE, Category.MUSIC, Category.FOOD],
  travelfood: [Category.FOOD, Category.PLACE, Category.BOOK, Category.MUSIC, Category.FILM, Category.IDEA]
};

const CLUSTER_TAGS: Record<SeedUser["cluster"], string[]> = {
  arthouse: ["slow cinema", "arthouse", "dream logic", "minimal dialogue", "memory"],
  pop: ["indie", "post punk", "comfort food", "street food", "trip hop"],
  philosophy: ["existentialism", "phenomenology", "systems thinking", "political theory", "identity"],
  travelfood: ["ramen", "ethiopian", "coastal", "museum", "architecture", "night walk"]
};

const EXTRA_FIRST_NAMES = [
  "Aria",
  "Ben",
  "Cleo",
  "Dion",
  "Elio",
  "Faye",
  "Gio",
  "Hiro",
  "Iris",
  "Jules",
  "Kai",
  "Lark",
  "Mina",
  "Niko",
  "Orla",
  "Pia",
  "Rene",
  "Sage",
  "Tara",
  "Uma",
  "Vera",
  "Wren",
  "Xena",
  "Yuri",
  "Zane"
];

const EXTRA_LAST_NAMES = [
  "Aster",
  "Basu",
  "Chung",
  "Diaz",
  "Elliot",
  "Frost",
  "Ghosh",
  "Hale",
  "Ito",
  "Jain",
  "Khan",
  "Liu",
  "Mori",
  "Navarro",
  "Owens",
  "Patel",
  "Quill",
  "Rao",
  "Singh",
  "Tan",
  "Ueda",
  "Vale",
  "Wong",
  "Xu",
  "Young"
];

function pickCluster(index: number): SeedUser["cluster"] {
  const clusters: SeedUser["cluster"][] = ["arthouse", "pop", "philosophy", "travelfood"];
  return clusters[index % clusters.length];
}

function clusterBio(cluster: SeedUser["cluster"], displayName: string): string {
  if (cluster === "arthouse") {
    return `${displayName} collects moody cinema, vinyl deep cuts, and strange essays.`;
  }
  if (cluster === "pop") {
    return `${displayName} tracks pop waves, comfort rewatches, and social playlists.`;
  }
  if (cluster === "philosophy") {
    return `${displayName} maps ideas across books, films, and conversations.`;
  }
  return `${displayName} documents cities through food routes, museums, and train notes.`;
}

function generateExtraUsers(count: number): SeedUser[] {
  const generated: SeedUser[] = [];
  const taken = new Set(BASE_USERS.map((user) => user.username));

  for (let index = 0; index < count; index += 1) {
    const first = EXTRA_FIRST_NAMES[index % EXTRA_FIRST_NAMES.length];
    const last = EXTRA_LAST_NAMES[Math.floor(index / EXTRA_FIRST_NAMES.length) % EXTRA_LAST_NAMES.length];
    const displayName = `${first} ${last}`;
    const cluster = pickCluster(index);
    const featuredCategories = CLUSTER_CATEGORY_PRIORITY[cluster].slice(0, 3);

    const baseUsername = `${first}${last}${index + 1}`.toLowerCase().replace(/[^a-z0-9]/g, "");
    let username = baseUsername;
    let suffix = 2;
    while (taken.has(username)) {
      username = `${baseUsername}${suffix}`;
      suffix += 1;
    }
    taken.add(username);

    generated.push({
      username,
      displayName,
      bio: clusterBio(cluster, displayName),
      featuredCategories,
      cluster
    });
  }

  return generated;
}

const USERS: SeedUser[] = [...BASE_USERS, ...generateExtraUsers(EXTRA_USER_COUNT)];

const WEIRD_OVERLAPS: Array<{ itemTitle: string; usernames: [string, string] }> = [
  { itemTitle: "Ashes of the Tramline", usernames: ["ada", "zara"] },
  { itemTitle: "Ashes of the Tramline", usernames: ["devaanand", "mira"] },
  { itemTitle: "Atlas of Forgotten Winters", usernames: ["dev", "mira"] },
  { itemTitle: "Atlas of Forgotten Winters", usernames: ["devaanand", "hana"] },
  { itemTitle: "Neon Monastery", usernames: ["yuna", "kiki"] },
  { itemTitle: "Neon Monastery", usernames: ["devaanand", "ada"] },
  { itemTitle: "Fermented Plum Noodles", usernames: ["soren", "teo"] },
  { itemTitle: "Svalbard Seed Vault Reading Room", usernames: ["cass", "ellis"] },
  { itemTitle: "Tender Nihilism", usernames: ["hana", "jun"] }
];

function mulberry32(seed: number) {
  let t = seed;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const random = mulberry32(42);

function randomInt(min: number, max: number): number {
  return Math.floor(random() * (max - min + 1)) + min;
}

function sampleUnique<T>(values: T[], count: number): T[] {
  const copy = [...values];
  const out: T[] = [];
  for (let i = 0; i < count && copy.length; i += 1) {
    const index = randomInt(0, copy.length - 1);
    out.push(copy.splice(index, 1)[0]);
  }
  return out;
}

function buildCategoryItems(category: Category, count: number): SeedItemInput[] {
  const config = CATEGORY_CONFIG[category];
  const items: SeedItemInput[] = [];

  for (let i = 0; i < count; i += 1) {
    const creator = config.creators[i % config.creators.length];
    const year = randomInt(config.years[0], config.years[1]);

    let title: string;
    if (i < config.specialTitles.length) {
      title = config.specialTitles[i];
    } else {
      const left = config.titlePartsA[i % config.titlePartsA.length];
      const right = config.titlePartsB[Math.floor(i / config.titlePartsA.length) % config.titlePartsB.length];
      title = `${left} ${right}`;
    }

    items.push({
      category,
      title,
      creator,
      year
    });
  }

  return items;
}

async function resetDatabase() {
  await prisma.worldEntry.deleteMany();
  await prisma.world.deleteMany();
  await prisma.userItemTag.deleteMany();
  await prisma.userItem.deleteMany();
  await prisma.itemTag.deleteMany();
  await prisma.similarityCache.deleteMany();
  await prisma.tasteFingerprint.deleteMany();
  await prisma.item.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.account.deleteMany();
  await prisma.session.deleteMany();
  await prisma.verificationToken.deleteMany();
  await prisma.user.deleteMany();
}

async function main() {
  console.log("Seeding Taste Graph...");
  await resetDatabase();

  const passwordHash = await hash(DEMO_PASSWORD, 10);

  const createdUsers = new Map<string, Awaited<ReturnType<typeof prisma.user.create>>>();
  for (const user of USERS) {
    const created = await prisma.user.create({
      data: {
        username: user.username,
        displayName: user.displayName,
        bio: user.bio,
        featuredCategories: user.featuredCategories,
        email: `${user.username}@tastegraph.local`,
        passwordHash
      }
    });

    createdUsers.set(user.username, created);
  }

  const tagMap = new Map<string, Awaited<ReturnType<typeof prisma.tag.create>>>();
  for (const tag of TAGS) {
    const createdTag = await prisma.tag.create({
      data: {
        name: tag.name,
        categoryScope: tag.categoryScope
      }
    });
    tagMap.set(createdTag.name, createdTag);
  }

  const allSeedItems = CATEGORY_VALUES.flatMap((category) => buildCategoryItems(category, ITEMS_PER_CATEGORY));
  const expectedItemCount = CATEGORY_VALUES.length * ITEMS_PER_CATEGORY;
  if (allSeedItems.length !== expectedItemCount) {
    throw new Error(`Expected ${expectedItemCount} items, received ${allSeedItems.length}`);
  }

  const itemsByCategory = new Map<Category, Awaited<ReturnType<typeof prisma.item.create>>[]>();
  const itemsByTitle = new Map<string, Awaited<ReturnType<typeof prisma.item.create>>>();
  const itemCategoryById = new Map<string, Category>();

  for (let i = 0; i < allSeedItems.length; i += 1) {
    const item = allSeedItems[i];
    const createdItem = await prisma.item.create({
      data: {
        category: item.category,
        title: item.title,
        creator: item.creator,
        year: item.year,
        source: ItemSource.MANUAL,
        canonicalSlug: slugify(`${item.category.toLowerCase()}-${item.title}-${i + 1}`)
      }
    });

    itemsByTitle.set(item.title, createdItem);
    itemCategoryById.set(createdItem.id, item.category);

    const existing = itemsByCategory.get(item.category) ?? [];
    existing.push(createdItem);
    itemsByCategory.set(item.category, existing);

    const pool = CATEGORY_CONFIG[item.category].tagPool;
    const selected = sampleUnique(pool, randomInt(1, 3));
    await prisma.itemTag.createMany({
      data: selected
        .map((name) => tagMap.get(name))
        .filter((tag): tag is NonNullable<typeof tag> => Boolean(tag))
        .map((tag) => ({
          itemId: createdItem.id,
          tagId: tag.id
        }))
    });
  }

  const userItemsByUser = new Map<string, string[]>();

  for (const user of USERS) {
    const dbUser = createdUsers.get(user.username);
    if (!dbUser) continue;

    const priority = CLUSTER_CATEGORY_PRIORITY[user.cluster];
    const selectedItems = new Set<string>();

    for (let index = 0; index < priority.length; index += 1) {
      const category = priority[index];
      const pool = itemsByCategory.get(category) ?? [];
      const targetCount = index < 2 ? 12 : index < 4 ? 8 : 4;

      const sharedWindowStart = (USERS.findIndex((u) => u.username === user.username) % 12) * 5;
      const sharedSlice = pool.slice(sharedWindowStart, sharedWindowStart + targetCount);
      for (const item of sharedSlice) {
        selectedItems.add(item.id);
      }

      const randomPick = sampleUnique(pool, targetCount);
      for (const item of randomPick) {
        selectedItems.add(item.id);
      }
    }

    const itemIds = [...selectedItems].slice(0, USER_ITEMS_TARGET);
    const createdUserItemIds: string[] = [];

    for (const itemId of itemIds) {
      const category = itemCategoryById.get(itemId);

      const isPrimaryDemoUser = user.username === "devaanand";
      const shapedMe = isPrimaryDemoUser ? random() > 0.35 : random() > 0.55;
      const intimacy = isPrimaryDemoUser ? Intimacy.PUBLIC : random() > 0.15 ? Intimacy.PUBLIC : Intimacy.PRIVATE;
      const rating = isPrimaryDemoUser ? randomInt(4, 5) : randomInt(3, 5);

      const userItem = await prisma.userItem.upsert({
        where: {
          userId_itemId: {
            userId: dbUser.id,
            itemId
          }
        },
        update: {
          shapedMe,
          intimacy,
          rating,
          context: `This ${category?.toLowerCase() ?? "item"} changed how I think about ${user.cluster}.`,
          note: "Seeded taste memory"
        },
        create: {
          userId: dbUser.id,
          itemId,
          shapedMe,
          intimacy,
          rating,
          context: `This ${category?.toLowerCase() ?? "item"} changed how I think about ${user.cluster}.`,
          note: "Seeded taste memory"
        }
      });

      createdUserItemIds.push(userItem.id);

      const personalTags = sampleUnique(CLUSTER_TAGS[user.cluster], randomInt(1, 2));
      const tagIds = personalTags.map((name) => tagMap.get(name)?.id).filter((id): id is string => Boolean(id));

      if (tagIds.length) {
        await prisma.userItemTag.createMany({
          data: tagIds.map((tagId) => ({ userItemId: userItem.id, tagId })),
          skipDuplicates: true
        });
      }
    }

    userItemsByUser.set(user.username, createdUserItemIds);
  }

  for (const overlap of WEIRD_OVERLAPS) {
    const item = itemsByTitle.get(overlap.itemTitle);
    if (!item) continue;

    for (const username of overlap.usernames) {
      const dbUser = createdUsers.get(username);
      if (!dbUser) continue;

      const userItem = await prisma.userItem.upsert({
        where: {
          userId_itemId: {
            userId: dbUser.id,
            itemId: item.id
          }
        },
        update: {
          shapedMe: true,
          intimacy: Intimacy.PUBLIC,
          rating: 5,
          context: "Rare overlap anchor"
        },
        create: {
          userId: dbUser.id,
          itemId: item.id,
          shapedMe: true,
          intimacy: Intimacy.PUBLIC,
          rating: 5,
          context: "Rare overlap anchor"
        }
      });

      const list = userItemsByUser.get(username) ?? [];
      if (!list.includes(userItem.id)) list.push(userItem.id);
      userItemsByUser.set(username, list);
    }
  }

  const overlapCandidateTitles = [...itemsByTitle.keys()].filter(
    (title) => !WEIRD_OVERLAPS.some((overlap) => overlap.itemTitle === title)
  );
  const extraOverlapCount = 140;

  for (let i = 0; i < extraOverlapCount; i += 1) {
    const itemTitle = overlapCandidateTitles[i % overlapCandidateTitles.length];
    const item = itemsByTitle.get(itemTitle);
    if (!item) continue;

    const usernames = sampleUnique(
      USERS.map((user) => user.username),
      2
    );

    for (const username of usernames) {
      const dbUser = createdUsers.get(username);
      if (!dbUser) continue;

      const userItem = await prisma.userItem.upsert({
        where: {
          userId_itemId: {
            userId: dbUser.id,
            itemId: item.id
          }
        },
        update: {
          shapedMe: true,
          intimacy: Intimacy.PUBLIC,
          rating: randomInt(4, 5),
          context: `Unexpected overlap thread ${i + 1}`
        },
        create: {
          userId: dbUser.id,
          itemId: item.id,
          shapedMe: true,
          intimacy: Intimacy.PUBLIC,
          rating: randomInt(4, 5),
          context: `Unexpected overlap thread ${i + 1}`
        }
      });

      const list = userItemsByUser.get(username) ?? [];
      if (!list.includes(userItem.id)) list.push(userItem.id);
      userItemsByUser.set(username, list);
    }
  }

  for (const user of USERS) {
    const dbUser = createdUsers.get(user.username);
    if (!dbUser) continue;

    const worlds = [
      {
        name: "Movies that changed my brain",
        description: "A working set of titles that rewired my taste.",
        slug: "movies-that-changed-my-brain"
      },
      {
        name: "Lonely winter media",
        description: "Things I return to in cold months.",
        slug: "lonely-winter-media"
      },
      {
        name: "Unexpected comfort worlds",
        description: "Cross-category picks that make no sense but always land.",
        slug: "unexpected-comfort-worlds"
      }
    ];

    for (let i = 0; i < worlds.length; i += 1) {
      const worldData = worlds[i];
      const world = await prisma.world.create({
        data: {
          userId: dbUser.id,
          name: worldData.name,
          description: worldData.description,
          slug: worldData.slug,
          visibility: i === 0 ? WorldVisibility.PUBLIC : random() > 0.5 ? WorldVisibility.PUBLIC : WorldVisibility.PRIVATE
        }
      });

      const userItems = userItemsByUser.get(user.username) ?? [];
      const selected = sampleUnique(userItems, 12);

      if (selected.length) {
        await prisma.worldEntry.createMany({
          data: selected.map((userItemId, index) => ({
            worldId: world.id,
            userItemId,
            sortOrder: index
          })),
          skipDuplicates: true
        });
      }
    }
  }

  const cacheResult = await computeFingerprintsAndSimilarityForAll(prisma);
  const totalUserItems = await prisma.userItem.count();
  const totalWorlds = await prisma.world.count();

  console.log(`Seed complete.`);
  console.log(`Users: ${USERS.length}`);
  console.log(`Items: ${allSeedItems.length}`);
  console.log(`User items: ${totalUserItems}`);
  console.log(`Worlds: ${totalWorlds}`);
  console.log(`Fingerprints: ${cacheResult.fingerprints}`);
  console.log(`Similarity pairs: ${cacheResult.similarities}`);
  console.log(`Seed login password for all users: ${DEMO_PASSWORD}`);
}

const CATEGORY_VALUES: Category[] = [
  Category.FILM,
  Category.BOOK,
  Category.MUSIC,
  Category.FOOD,
  Category.PLACE,
  Category.IDEA
];

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
