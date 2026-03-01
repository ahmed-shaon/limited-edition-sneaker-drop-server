import * as dropService from '../services/drop.service.js';

// import {
//   createDrop,
//   getActiveDrops,
//   activateDropNow,
//   endDropNow,
//   updateDropStock,
// } from '../services/drop.service.js';
import { getIO } from '../socket.js';

/**
 * POST /api/drops
 * Create a new merch drop
 */
export const handleCreateDrop = async (req, res) => {
  try {
    const { name, description, price, totalStock, imageUrl, startsAt, endsAt } = req.body;

    const errors = [];

    if (!name || typeof name !== 'string' || name.trim() === '') {
      errors.push('name is required.');
    }
    if (price === undefined || price === null) {
      errors.push('price is required.');
    } else if (isNaN(price) || Number(price) <= 0) {
      errors.push('price must be a positive number.');
    }
    if (totalStock === undefined || totalStock === null) {
      errors.push('totalStock is required.');
    } else if (!Number.isInteger(Number(totalStock)) || Number(totalStock) <= 0) {
      errors.push('totalStock must be a positive integer.');
    }
    const MAX_DAYS = 24;
    const MAX_MS = MAX_DAYS * 24 * 60 * 60 * 1000;
    const now = new Date();

    if (!startsAt) {
      errors.push('startsAt is required.');
    } else if (isNaN(Date.parse(startsAt))) {
      errors.push('startsAt must be a valid date.');
    } else if (new Date(startsAt) - now > MAX_MS) {
      errors.push(`startsAt cannot be more than ${MAX_DAYS} days from now.`);
    }
    if (endsAt) {
      if (isNaN(Date.parse(endsAt))) {
        errors.push('endsAt must be a valid date.');
      } else if (startsAt && new Date(endsAt) <= new Date(startsAt)) {
        errors.push('endsAt must be after startsAt.');
      } else if (new Date(endsAt) - now > MAX_MS) {
        errors.push(`endsAt cannot be more than ${MAX_DAYS} days from now.`);
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({ success: false, errors });
    }

    const drop = await dropService.createDrop({
      name: name.trim(),
      description: description?.trim() || null,
      price: Number(price),
      totalStock: Number(totalStock),
      imageUrl: imageUrl || null,
      startsAt,
      endsAt: endsAt || null,
    });
    
    return res.status(201).json({ success: true, data: drop });
  } catch (error) {
    console.error('[handleCreateDrop]', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

/**
 * GET /api/drops
 * Get all active drops with top 3 recent purchasers
 */
export const handleGetActiveDrops = async (req, res) => {
  try {
    const drops = await dropService.getActiveDrops();

    if (drops.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No active drops at the moment.',
        data: [],
      });
    }

    return res.status(200).json({ success: true, data: drops });
  } catch (error) {
    console.error('[handleGetActiveDrops]', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

/**
 * PATCH /api/drops/:id/activate
 * Manually activate a drop before its startsAt
 */
export const handleActivateDrop = async (req, res) => {
  try {
    const { id } = req.params;
    const drop = await dropService.activateDropNow(id);
    return res.status(200).json({ success: true, message: 'Drop activated successfully.', data: drop });
  } catch (error) {
    if (error.message === 'DROP_NOT_FOUND') {
      return res.status(404).json({ success: false, message: 'Drop not found.' });
    }
    if (error.message === 'DROP_ALREADY_ACTIVE') {
      return res.status(400).json({ success: false, message: 'Drop is already active.' });
    }
    if (error.message === 'DROP_ALREADY_ENDED') {
      return res.status(400).json({ success: false, message: 'Drop has already ended.' });
    }
    console.error('[handleActivateDrop]', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

/**
 * PATCH /api/drops/:id/end
 * Manually end a drop at any time
 */
export const handleEndDrop = async (req, res) => {
  try {
    const { id } = req.params;
    await dropService.endDropNow(id);
    return res.status(200).json({ success: true, message: 'Drop ended successfully.' });
  } catch (error) {
    if (error.message === 'DROP_NOT_FOUND') {
      return res.status(404).json({ success: false, message: 'Drop not found.' });
    }
    if (error.message === 'DROP_ALREADY_ENDED') {
      return res.status(400).json({ success: false, message: 'Drop has already ended.' });
    }
    if (error.message === 'DROP_HAS_ACTIVE_RESERVATIONS') {
      return res.status(409).json({
        success: false,
        message: 'Cannot end drop while there are active reservations. Wait for them to expire or complete.',
      });
    }
    console.error('[handleEndDrop]', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};

/**
 * PATCH /api/drops/:id/stock
 * Update totalStock and recalculate availableStock
 */
export const handleUpdateStock = async (req, res) => {
  try {
    const { id } = req.params;
    const { totalStock } = req.body;

    if (totalStock === undefined || totalStock === null) {
      return res.status(400).json({ success: false, message: 'totalStock is required.' });
    }
    if (!Number.isInteger(Number(totalStock)) || Number(totalStock) <= 0) {
      return res.status(400).json({ success: false, message: 'totalStock must be a positive integer.' });
    }

    const drop = await dropService.updateDropStock(id, Number(totalStock));

    // Broadcast updated stock to all clients
    getIO().emit('stock:updated', {
      dropId: id,
      availableStock: drop.availableStock,
    });

    return res.status(200).json({ success: true, message: 'Stock updated successfully.', data: drop });
  } catch (error) {
    if (error.message === 'DROP_NOT_FOUND') {
      return res.status(404).json({ success: false, message: 'Drop not found.' });
    }
    if (error.message === 'DROP_ALREADY_ENDED') {
      return res.status(400).json({ success: false, message: 'Cannot update stock for an ended drop.' });
    }
    console.error('[handleUpdateStock]', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};