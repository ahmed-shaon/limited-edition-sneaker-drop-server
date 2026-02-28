import * as purchaseService from '../services/purchase.service.js';
import { getIO } from '../socket.js';
import { prisma } from '../db/db.js';

/**
 * POST /api/purchases
 * Complete a purchase (protected)
 */
export const handleCompletePurchase = async (req, res) => {
  try {
    const { dropId } = req.body;
    const userId = req.userId; // set by authenticate middleware

    // --- Validation ---
    if (!dropId || typeof dropId !== 'string' || dropId.trim() === '') {
      return res.status(400).json({ success: false, message: 'dropId is required.' });
    }
    // --- End Validation ---

    const purchase = await purchaseService.completePurchase({ userId, dropId });

    const io = getIO();

    // 1. Fetch updated availableStock and broadcast stock update
    const drop = await prisma.drop.findUnique({
      where: { id: dropId },
      select: { availableStock: true },
    });

    io.emit('stock:updated', {
      dropId,
      availableStock: drop.availableStock,
    });

    // 2. Fetch updated top 3 purchasers and broadcast feed update
    const recentPurchasers = await purchaseService.getTopPurchasers({ dropId });

    io.emit('feed:updated', {
      dropId,
      recentPurchasers,
    });

    return res.status(201).json({
      success: true,
      message: 'Purchase completed successfully.',
      data: {
        purchaseId: purchase.id,
        dropId: purchase.dropId,
        pricePaid: purchase.pricePaid,
        purchasedAt: purchase.purchasedAt,
        drop: purchase.drop,
        purchasedBy: purchase.user.username,
      },
    });
  } catch (error) {
    if (error.message === 'RESERVATION_NOT_FOUND') {
      return res.status(404).json({
        success: false,
        message: 'No active reservation found for this drop. Please reserve the item first.',
      });
    }
    if (error.message === 'RESERVATION_EXPIRED') {
      return res.status(400).json({
        success: false,
        message: 'Your reservation has expired. Please reserve the item again.',
      });
    }
    console.error('[handleCompletePurchase]', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};