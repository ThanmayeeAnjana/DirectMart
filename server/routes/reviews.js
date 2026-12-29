const express = require('express');
const Review = require('../models/Review');
const Product = require('../models/Product');
const Order = require('../models/Order');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Get all reviews for a product
router.get('/product/:productId', async (req, res) => {
  try {
    const reviews = await Review.find({
      product: req.params.productId,
    })
      .populate('buyer', 'name')
      .sort({ createdAt: -1 });

    res.json(reviews);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: 'Failed to fetch reviews',
    });
  }
});

// Add a review
router.post('/product/:productId', requireAuth, async (req, res) => {
  try {
    const { rating, comment } = req.body;

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({
        message: 'Rating must be between 1 and 5',
      });
    }

    if (!comment || !comment.trim()) {
      return res.status(400).json({
        message: 'Review comment is required',
      });
    }

    const product = await Product.findById(req.params.productId);

    if (!product) {
      return res.status(404).json({
        message: 'Product not found',
      });
    }

    // Check whether this buyer has already reviewed this product
    const existingReview = await Review.findOne({
      product: req.params.productId,
      buyer: req.user.id,
    });

    if (existingReview) {
      return res.status(400).json({
        message: 'You have already reviewed this product',
      });
    }

    // Check whether this buyer purchased this product
    const purchasedProduct = await Order.findOne({
      buyerId: req.user.id,
      'items.productId': req.params.productId,
    });

    if (!purchasedProduct) {
      return res.status(403).json({
        message: 'You can review only products you have purchased',
      });
    }

    const review = await Review.create({
      product: req.params.productId,
      buyer: req.user.id,
      rating,
      comment: comment.trim(),
    });

    const populatedReview = await review.populate('buyer', 'name');

    res.status(201).json(populatedReview);
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: 'Failed to create review',
    });
  }
});

module.exports = router;