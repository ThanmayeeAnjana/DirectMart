
const express = require('express');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { requireAuth, requireRole } = require('../middleware/auth');
const { isInsideServiceArea } = require('../utils/location');

const router = express.Router();

const STATUS_FLOW = ['placed', 'packed', 'shipped', 'delivered'];

// Reusable buyer location validation
function validateBuyerLocation(location) {
  if (
    !location ||
    !Array.isArray(location.coordinates) ||
    location.coordinates.length !== 2
  ) {
    return {
      valid: false,
      message: 'Please share your current location to continue.',
    };
  }

  // GeoJSON format: [longitude, latitude]
  const [longitude, latitude] = location.coordinates;

  if (
    typeof longitude !== 'number' ||
    typeof latitude !== 'number' ||
    !Number.isFinite(longitude) ||
    !Number.isFinite(latitude) ||
    longitude < -180 ||
    longitude > 180 ||
    latitude < -90 ||
    latitude > 90
  ) {
    return {
      valid: false,
      message: 'Invalid location coordinates.',
    };
  }

  const result = isInsideServiceArea(latitude, longitude);

  if (!result.allowed) {
    return {
      valid: false,
      message:
        'Sorry! DirectMart currently delivers only within 20 km of Bhimavaram.',
      distanceInMeters: result.distanceInMeters,
    };
  }

  return {
    valid: true,
    distanceInMeters: result.distanceInMeters,
  };
}

// POST /api/orders/validate-location
// Validate buyer location BEFORE Razorpay payment
router.post(
  '/validate-location',
  requireAuth,
  requireRole('buyer'),
  (req, res) => {
    try {
      const result = validateBuyerLocation(req.body.location);

      if (!result.valid) {
        return res.status(
          result.distanceInMeters !== undefined ? 403 : 400
        ).json({
          message: result.message,
          distanceInMeters: result.distanceInMeters,
        });
      }

      return res.json({
        allowed: true,
        message: 'Your location is within the DirectMart service area.',
        distanceInMeters: result.distanceInMeters,
      });
    } catch (err) {
      console.error('Location validation error:', err);

      return res.status(500).json({
        message: 'Unable to validate your location.',
      });
    }
  }
);

// POST /api/orders
// Create order after successful payment verification
router.post('/', requireAuth, requireRole('buyer'), async (req, res) => {
  const { items, totalAmount, paymentId, location } = req.body;

  // Validate location again on the backend
  const locationCheck = validateBuyerLocation(location);

  if (!locationCheck.valid) {
    return res.status(
      locationCheck.distanceInMeters !== undefined ? 403 : 400
    ).json({
      message: locationCheck.message,
      distanceInMeters: locationCheck.distanceInMeters,
    });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      message: 'Order must have at least one item',
    });
  }

  if (
    typeof totalAmount !== 'number' ||
    !Number.isFinite(totalAmount) ||
    totalAmount <= 0
  ) {
    return res.status(400).json({
      message: 'Invalid order amount',
    });
  }

  if (!paymentId || typeof paymentId !== 'string') {
    return res.status(400).json({
      message: 'Payment ID is required',
    });
  }

  const session = await mongoose.startSession();

  try {
    session.startTransaction();

    const enrichedItems = [];

    for (const item of items) {
      const quantity = Number(item.quantity);

      if (!Number.isInteger(quantity) || quantity <= 0) {
        await session.abortTransaction();

        return res.status(400).json({
          message: 'Product quantity must be a positive integer',
        });
      }

      if (!mongoose.Types.ObjectId.isValid(item.productId)) {
        await session.abortTransaction();

        return res.status(400).json({
          message: 'Invalid product ID',
        });
      }

      const product = await Product.findById(item.productId).session(session);

      if (!product) {
        await session.abortTransaction();

        return res.status(404).json({
          message: `Product ${item.productId} not found`,
        });
      }

      if (product.stock < quantity) {
        await session.abortTransaction();

        return res.status(400).json({
          message: `Insufficient stock for ${product.name}. Available stock: ${product.stock}`,
        });
      }

      // Atomically decrease stock
      const stockUpdate = await Product.updateOne(
        {
          _id: product._id,
          stock: { $gte: quantity },
        },
        {
          $inc: { stock: -quantity },
        },
        { session }
      );

      if (stockUpdate.modifiedCount !== 1) {
        await session.abortTransaction();

        return res.status(400).json({
          message: `Insufficient stock for ${product.name}`,
        });
      }

      // Save product details at purchase time
      enrichedItems.push({
        productId: product._id,
        sellerId: product.sellerId,
        name: product.name,
        price: product.price,
        quantity,
      });
    }

    // Create order
    const order = new Order({
      buyerId: req.user.id,
      items: enrichedItems,
      totalAmount,
      paymentId,
    });

    await order.save({ session });

    await session.commitTransaction();

    return res.status(201).json(order);
  } catch (err) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }

    console.error('Failed to place order:', err);

    return res.status(500).json({
      message: 'Failed to place order',
      error: err.message,
    });
  } finally {
    await session.endSession();
  }
});

// GET /api/orders/mine
router.get('/mine', requireAuth, requireRole('buyer'), async (req, res) => {
  try {
    const orders = await Order.find({
      buyerId: req.user.id,
    }).sort({ createdAt: -1 });

    res.json(orders);
  } catch (err) {
    res.status(500).json({
      message: 'Failed to fetch orders',
    });
  }
});

// GET /api/orders/seller
router.get('/seller', requireAuth, requireRole('seller'), async (req, res) => {
  try {
    const orders = await Order.find({
      'items.sellerId': req.user.id,
    }).sort({ createdAt: -1 });

    res.json(orders);
  } catch (err) {
    res.status(500).json({
      message: 'Failed to fetch seller orders',
    });
  }
});

// PUT /api/orders/:id/status
router.put(
  '/:id/status',
  requireAuth,
  requireRole('seller'),
  async (req, res) => {
    try {
      const { status } = req.body;

      if (!STATUS_FLOW.includes(status)) {
        return res.status(400).json({
          message: 'Invalid status value',
        });
      }

      const order = await Order.findById(req.params.id);

      if (!order) {
        return res.status(404).json({
          message: 'Order not found',
        });
      }

      const ownsAnItem = order.items.some(
        (item) => item.sellerId.toString() === req.user.id
      );

      if (!ownsAnItem) {
        return res.status(403).json({
          message: 'You do not have items in this order',
        });
      }

      order.status = status;

      await order.save();

      return res.json(order);
    } catch (err) {
      return res.status(500).json({
        message: 'Failed to update status',
        error: err.message,
      });
    }
  }
);

module.exports = router;
