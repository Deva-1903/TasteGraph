import type { Category, Prisma, PrismaClient } from "@prisma/client";

import { CATEGORY_VALUES } from "@/lib/constants";
import { clamp01 } from "@/lib/utils";

type Vector = Record<string, number>;
type CategoryDist = Record<Category, number>;

export type FingerprintVector = {
  categoryWeights: CategoryDist;
  topTags: Array<{ tagId: string; tag: string; weight: number }>;
  signatureItems: Array<{
    itemId: string;
    title: string;
    category: Category;
    canonicalSlug: string;
    weight: number;
  }>;
};

type Profile = {
  userId: string;
  itemVector: Vector;
  tagVector: Vector;
  categoryDist: CategoryDist;
  fingerprint: FingerprintVector;
};

type ItemMeta = {
  id: string;
  title: string;
  category: Category;
  canonicalSlug: string;
};

type BuildProfilesResult = {
  profiles: Map<string, Profile>;
  itemIdf: Map<string, number>;
  tagIdf: Map<string, number>;
  itemMeta: Map<string, ItemMeta>;
  tagMeta: Map<string, string>;
};

function cosineSimilarity(a: Vector, b: Vector): number {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const key of keys) {
    const av = a[key] ?? 0;
    const bv = b[key] ?? 0;
    dot += av * bv;
    normA += av * av;
    normB += bv * bv;
  }

  if (normA === 0 || normB === 0) {
    return 0;
  }

  return clamp01(dot / (Math.sqrt(normA) * Math.sqrt(normB)));
}

function normalizeCategoryCounts(counts: CategoryDist): CategoryDist {
  const total = CATEGORY_VALUES.reduce((sum, category) => sum + (counts[category] ?? 0), 0);
  if (total <= 0) {
    const uniform = 1 / CATEGORY_VALUES.length;
    return CATEGORY_VALUES.reduce(
      (acc, category) => {
        acc[category] = uniform;
        return acc;
      },
      {} as CategoryDist
    );
  }

  return CATEGORY_VALUES.reduce(
    (acc, category) => {
      acc[category] = (counts[category] ?? 0) / total;
      return acc;
    },
    {} as CategoryDist
  );
}

function jensenShannonSimilarity(a: CategoryDist, b: CategoryDist): number {
  const m: CategoryDist = CATEGORY_VALUES.reduce(
    (acc, category) => {
      acc[category] = ((a[category] ?? 0) + (b[category] ?? 0)) / 2;
      return acc;
    },
    {} as CategoryDist
  );

  const kl = (p: CategoryDist, q: CategoryDist) =>
    CATEGORY_VALUES.reduce((sum, category) => {
      const pv = p[category] ?? 0;
      const qv = q[category] ?? 0;
      if (pv <= 0 || qv <= 0) return sum;
      return sum + pv * Math.log(pv / qv);
    }, 0);

  const js = (kl(a, m) + kl(b, m)) / 2;
  const sim = 1 - js / Math.log(2);
  return clamp01(sim);
}

function buildEmptyCategoryCounts(): CategoryDist {
  return CATEGORY_VALUES.reduce(
    (acc, category) => {
      acc[category] = 0;
      return acc;
    },
    {} as CategoryDist
  );
}

function sortAndTrim<T extends { weight: number }>(items: T[], limit: number): T[] {
  return items.sort((a, b) => b.weight - a.weight).slice(0, limit);
}

async function buildProfiles(prisma: PrismaClient): Promise<BuildProfilesResult> {
  const [users, userItems] = await Promise.all([
    prisma.user.findMany({
      select: { id: true }
    }),
    prisma.userItem.findMany({
      where: { intimacy: "PUBLIC" },
      include: {
        item: {
          select: {
            id: true,
            title: true,
            category: true,
            canonicalSlug: true,
            itemTags: {
              select: {
                tagId: true,
                tag: {
                  select: { name: true }
                }
              }
            }
          }
        },
        userItemTags: {
          select: {
            tagId: true,
            tag: {
              select: { name: true }
            }
          }
        }
      }
    })
  ]);

  const totalUsers = users.length;
  const itemUsers = new Map<string, Set<string>>();
  const tagUsers = new Map<string, Set<string>>();
  const itemMeta = new Map<string, ItemMeta>();
  const tagMeta = new Map<string, string>();

  for (const userItem of userItems) {
    if (!itemUsers.has(userItem.itemId)) {
      itemUsers.set(userItem.itemId, new Set());
    }
    itemUsers.get(userItem.itemId)!.add(userItem.userId);

    itemMeta.set(userItem.item.id, {
      id: userItem.item.id,
      title: userItem.item.title,
      category: userItem.item.category,
      canonicalSlug: userItem.item.canonicalSlug
    });

    const tags = [...userItem.item.itemTags, ...userItem.userItemTags];
    const seenTagIds = new Set<string>();
    for (const tagRef of tags) {
      if (seenTagIds.has(tagRef.tagId)) continue;
      seenTagIds.add(tagRef.tagId);
      tagMeta.set(tagRef.tagId, tagRef.tag.name);

      if (!tagUsers.has(tagRef.tagId)) {
        tagUsers.set(tagRef.tagId, new Set());
      }
      tagUsers.get(tagRef.tagId)!.add(userItem.userId);
    }
  }

  const itemIdf = new Map<string, number>();
  const tagIdf = new Map<string, number>();

  for (const [itemId, usersForItem] of itemUsers.entries()) {
    itemIdf.set(itemId, Math.log((totalUsers + 1) / (usersForItem.size + 1)));
  }

  for (const [tagId, usersForTag] of tagUsers.entries()) {
    tagIdf.set(tagId, Math.log((totalUsers + 1) / (usersForTag.size + 1)));
  }

  const profileDrafts = new Map<
    string,
    {
      itemVector: Vector;
      tagVector: Vector;
      categoryShaped: CategoryDist;
      categoryAll: CategoryDist;
    }
  >();

  for (const user of users) {
    profileDrafts.set(user.id, {
      itemVector: {},
      tagVector: {},
      categoryShaped: buildEmptyCategoryCounts(),
      categoryAll: buildEmptyCategoryCounts()
    });
  }

  for (const userItem of userItems) {
    const draft = profileDrafts.get(userItem.userId);
    if (!draft) continue;

    const shapedBoost = userItem.shapedMe ? 2 : 1;
    const itemWeight = (itemIdf.get(userItem.itemId) ?? 0) * shapedBoost;

    draft.itemVector[userItem.itemId] = (draft.itemVector[userItem.itemId] ?? 0) + itemWeight;

    draft.categoryAll[userItem.item.category] += 1;
    if (userItem.shapedMe) {
      draft.categoryShaped[userItem.item.category] += 1;
    }

    const tags = [...userItem.item.itemTags, ...userItem.userItemTags];
    const seenTagIds = new Set<string>();

    for (const tagRef of tags) {
      if (seenTagIds.has(tagRef.tagId)) continue;
      seenTagIds.add(tagRef.tagId);

      const tagWeight = (tagIdf.get(tagRef.tagId) ?? 0) * shapedBoost;
      draft.tagVector[tagRef.tagId] = (draft.tagVector[tagRef.tagId] ?? 0) + tagWeight;
    }
  }

  const profiles = new Map<string, Profile>();

  for (const user of users) {
    const draft = profileDrafts.get(user.id);
    if (!draft) continue;

    const shapedTotal = Object.values(draft.categoryShaped).reduce((sum, value) => sum + value, 0);
    const categoryDist = normalizeCategoryCounts(shapedTotal > 0 ? draft.categoryShaped : draft.categoryAll);

    const signatureItems = sortAndTrim(
      Object.entries(draft.itemVector).map(([itemId, weight]) => {
        const item = itemMeta.get(itemId);
        return {
          itemId,
          weight,
          title: item?.title ?? "Unknown",
          category: item?.category ?? "IDEA",
          canonicalSlug: item?.canonicalSlug ?? itemId
        };
      }),
      10
    );

    const topTags = sortAndTrim(
      Object.entries(draft.tagVector).map(([tagId, weight]) => ({
        tagId,
        tag: tagMeta.get(tagId) ?? "unknown",
        weight
      })),
      12
    );

    profiles.set(user.id, {
      userId: user.id,
      itemVector: draft.itemVector,
      tagVector: draft.tagVector,
      categoryDist,
      fingerprint: {
        categoryWeights: categoryDist,
        topTags,
        signatureItems
      }
    });
  }

  return {
    profiles,
    itemIdf,
    tagIdf,
    itemMeta,
    tagMeta
  };
}

function pairKey(userAId: string, userBId: string): [string, string] {
  return userAId < userBId ? [userAId, userBId] : [userBId, userAId];
}

function buildPairSimilarity(
  a: Profile,
  b: Profile,
  itemIdf: Map<string, number>,
  tagIdf: Map<string, number>,
  itemMeta: Map<string, ItemMeta>,
  tagMeta: Map<string, string>
) {
  const itemSim = cosineSimilarity(a.itemVector, b.itemVector);
  const tagSim = cosineSimilarity(a.tagVector, b.tagVector);
  const categorySim = jensenShannonSimilarity(a.categoryDist, b.categoryDist);

  const scoreOverall = clamp01(0.45 * tagSim + 0.45 * itemSim + 0.1 * categorySim);

  const scoreByCategory = CATEGORY_VALUES.reduce(
    (acc, category) => {
      acc[category] = clamp01(1 - Math.abs((a.categoryDist[category] ?? 0) - (b.categoryDist[category] ?? 0)));
      return acc;
    },
    {} as Record<Category, number>
  );

  const sharedItemsTop = sortAndTrim(
    Object.keys(a.itemVector)
      .filter((itemId) => b.itemVector[itemId] !== undefined)
      .map((itemId) => {
        const meta = itemMeta.get(itemId);
        return {
          itemId,
          title: meta?.title ?? "Unknown",
          category: meta?.category ?? "IDEA",
          canonicalSlug: meta?.canonicalSlug ?? itemId,
          weight: itemIdf.get(itemId) ?? 0
        };
      }),
    20
  );

  const sharedTagsTop = sortAndTrim(
    Object.keys(a.tagVector)
      .filter((tagId) => b.tagVector[tagId] !== undefined)
      .map((tagId) => ({
        tagId,
        tag: tagMeta.get(tagId) ?? "unknown",
        weight: tagIdf.get(tagId) ?? 0
      })),
    20
  );

  return {
    scoreOverall,
    scoreByCategory,
    overlapsTop: {
      sharedItemsTop,
      sharedTagsTop
    }
  };
}

export async function computeFingerprintsAndSimilarityForAll(prisma: PrismaClient) {
  const { profiles, itemIdf, tagIdf, itemMeta, tagMeta } = await buildProfiles(prisma);
  const profileList = [...profiles.values()];

  await prisma.$transaction(
    profileList.map((profile) =>
      prisma.tasteFingerprint.upsert({
        where: { userId: profile.userId },
        update: {
          vector: profile.fingerprint,
          updatedAt: new Date()
        },
        create: {
          userId: profile.userId,
          vector: profile.fingerprint
        }
      })
    )
  );

  const pairRows = [] as Array<{
    userAId: string;
    userBId: string;
    scoreOverall: number;
    scoreByCategory: Prisma.InputJsonValue;
    overlapsTop: Prisma.InputJsonValue;
  }>;

  for (let i = 0; i < profileList.length; i += 1) {
    for (let j = i + 1; j < profileList.length; j += 1) {
      const profileA = profileList[i];
      const profileB = profileList[j];
      const [userAId, userBId] = pairKey(profileA.userId, profileB.userId);

      const similarity = buildPairSimilarity(profileA, profileB, itemIdf, tagIdf, itemMeta, tagMeta);

      pairRows.push({
        userAId,
        userBId,
        scoreOverall: similarity.scoreOverall,
        scoreByCategory: similarity.scoreByCategory as unknown as Prisma.InputJsonValue,
        overlapsTop: similarity.overlapsTop as unknown as Prisma.InputJsonValue
      });
    }
  }

  await prisma.$transaction([
    prisma.similarityCache.deleteMany({}),
    ...(pairRows.length
      ? [
          prisma.similarityCache.createMany({
            data: pairRows
          })
        ]
      : [])
  ]);

  return {
    fingerprints: profileList.length,
    similarities: pairRows.length
  };
}

export async function computeFingerprintAndSimilarityForUser(prisma: PrismaClient, userId: string) {
  const { profiles, itemIdf, tagIdf, itemMeta, tagMeta } = await buildProfiles(prisma);
  const profile = profiles.get(userId);

  if (!profile) {
    await prisma.tasteFingerprint.deleteMany({ where: { userId } });
    await prisma.similarityCache.deleteMany({
      where: {
        OR: [{ userAId: userId }, { userBId: userId }]
      }
    });

    return { fingerprints: 0, similarities: 0 };
  }

  await prisma.tasteFingerprint.upsert({
    where: { userId },
    update: {
      vector: profile.fingerprint,
      updatedAt: new Date()
    },
    create: {
      userId,
      vector: profile.fingerprint
    }
  });

  const similarityOps = [];

  for (const other of profiles.values()) {
    if (other.userId === userId) continue;

    const [userAId, userBId] = pairKey(userId, other.userId);
    const profileA = profiles.get(userAId);
    const profileB = profiles.get(userBId);
    if (!profileA || !profileB) continue;

    const similarity = buildPairSimilarity(profileA, profileB, itemIdf, tagIdf, itemMeta, tagMeta);

    similarityOps.push(
      prisma.similarityCache.upsert({
        where: {
          userAId_userBId: {
            userAId,
            userBId
          }
        },
        update: {
          scoreOverall: similarity.scoreOverall,
          scoreByCategory: similarity.scoreByCategory as unknown as Prisma.InputJsonValue,
          overlapsTop: similarity.overlapsTop as unknown as Prisma.InputJsonValue,
          computedAt: new Date()
        },
        create: {
          userAId,
          userBId,
          scoreOverall: similarity.scoreOverall,
          scoreByCategory: similarity.scoreByCategory as unknown as Prisma.InputJsonValue,
          overlapsTop: similarity.overlapsTop as unknown as Prisma.InputJsonValue
        }
      })
    );
  }

  await prisma.$transaction(similarityOps);

  return {
    fingerprints: 1,
    similarities: similarityOps.length
  };
}
