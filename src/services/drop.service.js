import { prisma } from '../db/db.js';

/**
 * Create a new merch drop
 */
export const createDrop = async (data) => {
  const { name, description, price, totalStock, imageUrl, startsAt, endsAt } = data;

  const drop = await prisma.drop.create({
    data: {
      name,
      description,
      price,
      totalStock,
      availableStock: totalStock, // initialize available stock to total stock
      imageUrl,
      startsAt: new Date(startsAt),
      endsAt: endsAt ? new Date(endsAt) : null,
      status: 'ACTIVE',
    },
  });

  return drop;
};

/**
 * Get all active drops with top 3 recent purchasers per drop
 */
export const getActiveDrops = async () => {
  const drops = await prisma.drop.findMany({
    where: {
      status: 'ACTIVE',
    },
    orderBy: {
      startsAt: 'desc',
    },
    include: {
      purchases: {
        orderBy: {
          purchasedAt: 'desc',
        },
        take: 3,
        include: {
          user: {
            select: {
              username: true,
            },
          },
        },
      },
    },
  });

  // Shape the response — flatten top 3 purchasers into a clean array
  return drops.map((drop) => ({
    id: drop.id,
    name: drop.name,
    description: drop.description,
    price: drop.price,
    totalStock: drop.totalStock,
    availableStock: drop.availableStock,
    imageUrl: drop.imageUrl,
    startsAt: drop.startsAt,
    endsAt: drop.endsAt,
    status: drop.status,
    createdAt: drop.createdAt,
    recentPurchasers: drop.purchases.map((p) => p.user.username),
  }));
};