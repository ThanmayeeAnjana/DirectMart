
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },

    password: {
      type: String,
      required: true,
    },

    role: {
      type: String,
      enum: ['buyer', 'seller', 'admin'],
      required: true,
    },

    address: {
      type: String,
      default: '',
    },

    // Seller contact number
    phone: {
      type: String,
      default: '',
      trim: true,
    },

    // User location for nearby seller searches
    location: {
      type: new mongoose.Schema(
        {
          type: {
            type: String,
            enum: ['Point'],
            default: 'Point',
          },
          coordinates: {
            type: [Number],
            required: true,
          },
        },
        { _id: false }
      ),
      default: undefined,
    },

    approved: {
      type: Boolean,
      default: false,
    },

    // Email OTP verification
    emailVerified: {
      type: Boolean,
      default: false,
    },

    emailVerificationToken: {
      type: String,
      default: null,
    },

    emailVerificationExpires: {
      type: Date,
      default: null,
    },

    // Password reset
    resetPasswordToken: {
      type: String,
      default: null,
    },

    resetPasswordExpires: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Geographical index for nearby seller searches
userSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('User', userSchema);
