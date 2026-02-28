import * as dropService from '../services/drop.service.js';

/**
 * POST /api/drops
 * Create a new merch drop
 */
export const handleCreateDrop = async (req, res) => {
  try {
    const { name, description, price, totalStock, imageUrl, startsAt, endsAt } = req.body;

    // --- Validation ---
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

    if (!startsAt) {
      errors.push('startsAt is required.');
    } else if (isNaN(Date.parse(startsAt))) {
      errors.push('startsAt must be a valid date.');
    } else if (new Date(startsAt) < new Date()) {
      errors.push('startsAt must be a future date.');
    }

    if (endsAt) {
      if (isNaN(Date.parse(endsAt))) {
        errors.push('endsAt must be a valid date.');
      } else if (new Date(endsAt) <= new Date(startsAt)) {
        errors.push('endsAt must be after startsAt.');
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({ success: false, errors });
    }
    // --- End Validation ---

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
        data: [] 
      });
    }
    
    return res.status(200).json({ success: true, data: drops });
  } catch (error) {
    console.error('[handleGetActiveDrops]', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
};