
const express = require('express');
const multer = require('multer');
const Product = require('../models/Product');
const User = require('../models/User');
const { requireAuth, requireRole } = require('../middleware/auth');
const { storage } = require('../utils/cloudinary');
const { isInsideServiceArea } = require('../utils/location');

const router = express.Router();
const upload = multer({ storage });

const PAGE_SIZE = 12;

// Middleware:
// Seller must be approved and inside the service area.
async function requireApprovedSeller(req, res, next) {
  try {
    const seller = await User.findOne({
      _id: req.user.id,
      role: 'seller',
    });

    if (!seller) {
      return res.status(404).json({
        message: 'Seller account not found',
      });
    }

    if (seller.approved !== true) {
      return res.status(403).json({
        message: 'Seller account is not approved by an admin',
      });
    }

    if (
      !seller.location ||
      !seller.location.coordinates ||
      seller.location.coordinates.length !== 2
    ) {
      return res.status(403).json({
        message: 'Seller location is not available.',
      });
    }

    const [longitude, latitude] = seller.location.coordinates;

    const result = isInsideServiceArea(latitude, longitude);

    if (!result.allowed) {
      return res.status(403).json({
        message: 'Your seller account is outside the 20 km Bhimavaram service area.',
      });
    }

    req.seller = seller;

    next();
  } catch (err) {
    return res.status(500).json({
      message: 'Failed to verify seller approval',
      error: err.message,
    });
  }
}

// GET /api/products?domain=farming&search=tomato&page=1
//
// Public route.
// Only products from approved sellers inside 20 km
// of Bhimavaram are visible.
router.get('/', async (req, res) => {
  try {
    const { domain, search, page = 1 } = req.query;

    const currentPage = Number(page);

    if (
      !Number.isInteger(currentPage) ||
      currentPage < 1
    ) {
      return res.status(400).json({
        message: 'Invalid page number',
      });
    }

    // Get approved sellers
    const approvedSellers = await User.find({
      role: 'seller',
      approved: true,
      'location.type': 'Point',
      'location.coordinates.0': { $type: 'number' },
      'location.coordinates.1': { $type: 'number' },
    }).select('_id location');

    // Keep only sellers within the service area
    const eligibleSellerIds = approvedSellers
      .filter((seller) => {
        const coordinates = seller.location.coordinates;

        const longitude = coordinates[0];
        const latitude = coordinates[1];

        return isInsideServiceArea(latitude, longitude).allowed;
      })
      .map((seller) => seller._id);

    const filter = {
      sellerId: { $in: eligibleSellerIds },
    };

    if (domain) {
      filter.domain = domain;
    }

    if (search) {
      filter.name = {
        $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        $options: 'i',
      };
    }

    const skip = (currentPage - 1) * PAGE_SIZE;

    const [products, count] = await Promise.all([
      Product.find(filter)
        .skip(skip)
        .limit(PAGE_SIZE)
        .sort({ createdAt: -1 }),

      Product.countDocuments(filter),
    ]);

    res.json({
      products,
      totalPages: Math.ceil(count / PAGE_SIZE) || 1,
    });

  } catch (err) {
    console.error('Fetch products error:', err);

    res.status(500).json({
      message: 'Failed to fetch products',
      error: err.message,
    });
  }
});

// Sellers can view their own products,
// even if their account is pending/unapproved.
router.get(
  '/seller/mine',
  requireAuth,
  requireRole('seller'),
  async (req, res) => {
    try {
      const products = await Product.find({
        sellerId: req.user.id,
      }).sort({ createdAt: -1 });

      res.json(products);

    } catch (err) {
      res.status(500).json({
        message: 'Failed to fetch seller products',
        error: err.message,
      });
    }
  }
);

// GET /api/products/:id
//
// Public access only to products from approved
// sellers inside the service area.
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate(
      'sellerId',
      'name approved role location'
    );

    if (!product || !product.sellerId) {
      return res.status(404).json({
        message: 'Product not found',
      });
    }

    const seller = product.sellerId;

    if (
      seller.role !== 'seller' ||
      seller.approved !== true ||
      !seller.location ||
      !seller.location.coordinates ||
      seller.location.coordinates.length !== 2
    ) {
      return res.status(404).json({
        message: 'Product not found',
      });
    }

    const [longitude, latitude] = seller.location.coordinates;

    if (!isInsideServiceArea(latitude, longitude).allowed) {
      return res.status(404).json({
        message: 'Product not found',
      });
    }

    res.json(product);

  } catch (err) {
    res.status(500).json({
      message: 'Failed to fetch product',
      error: err.message,
    });
  }
});

// POST /api/products
//
// Only an approved seller inside the service area
// can create a product.
router.post(
  '/',
  requireAuth,
  requireRole('seller'),
  requireApprovedSeller,
  upload.single('image'),
  async (req, res) => {
    try {
      const {
        name,
        price,
        stock,
        description,
        domain,
        category,
      } = req.body;

      if (!name || !price || !domain) {
        return res.status(400).json({
          message: 'name, price and domain are required',
        });
      }

      const numericPrice = Number(price);

      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        return res.status(400).json({
          message: 'Please provide a valid product price',
        });
      }

      const numericStock =
        stock === undefined || stock === ''
          ? 0
          : Number(stock);

      if (
        !Number.isInteger(numericStock) ||
        numericStock < 0
      ) {
        return res.status(400).json({
          message: 'Please provide a valid stock quantity',
        });
      }

      const product = await Product.create({
        sellerId: req.user.id,
        name: name.trim(),
        price: numericPrice,
        stock: numericStock,
        description,
        domain,
        category,
        imageUrl: req.file ? req.file.path : '',
      });

      res.status(201).json(product);

    } catch (err) {
      res.status(500).json({
        message: 'Failed to create product',
        error: err.message,
      });
    }
  }
);

// PUT /api/products/:id
//
// Only an approved seller who owns the product
// and is inside the service area can edit it.
router.put(
  '/:id',
  requireAuth,
  requireRole('seller'),
  requireApprovedSeller,
  upload.single('image'),
  async (req, res) => {
    try {
      const product = await Product.findById(req.params.id);

      if (!product) {
        return res.status(404).json({
          message: 'Product not found',
        });
      }

      if (product.sellerId.toString() !== req.user.id) {
        return res.status(403).json({
          message: 'You do not own this product',
        });
      }

      const fields = [
        'name',
        'price',
        'stock',
        'description',
        'domain',
        'category',
      ];

      fields.forEach((field) => {
        if (req.body[field] !== undefined) {
          product[field] = req.body[field];
        }
      });

      if (req.body.price !== undefined) {
        const numericPrice = Number(req.body.price);

        if (!Number.isFinite(numericPrice) || numericPrice < 0) {
          return res.status(400).json({
            message: 'Please provide a valid product price',
          });
        }

        product.price = numericPrice;
      }

      if (req.body.stock !== undefined) {
        const numericStock = Number(req.body.stock);

        if (
          !Number.isInteger(numericStock) ||
          numericStock < 0
        ) {
          return res.status(400).json({
            message: 'Please provide a valid stock quantity',
          });
        }

        product.stock = numericStock;
      }

      if (req.file) {
        product.imageUrl = req.file.path;
      }

      await product.save();

      res.json(product);

    } catch (err) {
      res.status(500).json({
        message: 'Failed to update product',
        error: err.message,
      });
    }
  }
);

// DELETE /api/products/:id
//
// Only an approved seller who owns the product
// and is inside the service area can delete it.
router.delete(
  '/:id',
  requireAuth,
  requireRole('seller'),
  requireApprovedSeller,
  async (req, res) => {
    try {
      const product = await Product.findById(req.params.id);

      if (!product) {
        return res.status(404).json({
          message: 'Product not found',
        });
      }

      if (product.sellerId.toString() !== req.user.id) {
        return res.status(403).json({
          message: 'You do not own this product',
        });
      }

      await product.deleteOne();

      res.json({
        message: 'Product deleted',
      });

    } catch (err) {
      res.status(500).json({
        message: 'Failed to delete product',
        error: err.message,
      });
    }
  }
);

module.exports = router;
