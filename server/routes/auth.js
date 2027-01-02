
const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');
const { sendOTP } = require('../config/email');

const router = express.Router();

function generateToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function generateOTP() {
  return crypto.randomInt(100000, 1000000).toString();
}

function hashOTP(otp) {
  return crypto.createHash('sha256').update(otp).digest('hex');
}

// SIGNUP - Create account and send OTP
router.post('/signup', async (req, res) => {
  try {
    const { name, email, password, role, phone } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({
        message: 'All fields are required',
      });
    }

    if (!['buyer', 'seller'].includes(role)) {
      return res.status(400).json({
        message: 'Role must be buyer or seller',
      });
    }

    // Validate seller phone number
    let sellerPhone = '';

    if (role === 'seller') {
      sellerPhone = String(phone || '').trim();

      const phoneRegex = /^\+?[0-9]{10,15}$/;

      if (!phoneRegex.test(sellerPhone)) {
        return res.status(400).json({
          message: 'Please enter a valid seller phone number',
        });
      }
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existing = await User.findOne({
      email: normalizedEmail,
    });

    if (existing) {
      return res.status(409).json({
        message: existing.emailVerified
          ? 'Email already registered'
          : 'Email already registered but not verified. Please request a new OTP.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const otp = generateOTP();

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role,
      phone: sellerPhone,
      emailVerified: false,
      emailVerificationToken: hashOTP(otp),
      emailVerificationExpires: new Date(
        Date.now() + 5 * 60 * 1000
      ),
    });

    try {
      await sendOTP(normalizedEmail, otp);
    } catch (emailError) {
      await User.deleteOne({ _id: user._id });

      console.error('OTP email error:', emailError);

      return res.status(500).json({
        message: 'Unable to send OTP email. Please check email configuration.',
      });
    }

    res.status(201).json({
      message: 'Registration successful. OTP sent to your email.',
      email: normalizedEmail,
    });

  } catch (err) {
    console.error('Signup error:', err);

    res.status(500).json({
      message: 'Signup failed',
    });
  }
});

// VERIFY OTP
router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        message: 'Email and OTP are required',
      });
    }

    if (!/^\d{6}$/.test(String(otp))) {
      return res.status(400).json({
        message: 'Please enter a valid 6-digit OTP',
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user) {
      return res.status(404).json({
        message: 'User not found. Please register again.',
      });
    }

    if (user.emailVerified) {
      return res.status(400).json({
        message: 'Email is already verified. Please login.',
      });
    }

    if (
      !user.emailVerificationToken ||
      !user.emailVerificationExpires ||
      user.emailVerificationExpires <= new Date()
    ) {
      return res.status(400).json({
        message: 'OTP expired. Please request a new OTP.',
      });
    }

    if (hashOTP(String(otp)) !== user.emailVerificationToken) {
      return res.status(400).json({
        message: 'Incorrect OTP. Please try again.',
      });
    }

    user.emailVerified = true;
    user.emailVerificationToken = null;
    user.emailVerificationExpires = null;

    await user.save();

    res.json({
      message: 'Email verified successfully! You can now login.',
    });

  } catch (err) {
    console.error('OTP verification error:', err);

    res.status(500).json({
      message: 'OTP verification failed',
    });
  }
});

// RESEND OTP
router.post('/resend-otp', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        message: 'Email is required',
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user) {
      return res.status(404).json({
        message: 'No account found with this email',
      });
    }

    if (user.emailVerified) {
      return res.status(400).json({
        message: 'Email is already verified. Please login.',
      });
    }

    const otp = generateOTP();

    user.emailVerificationToken = hashOTP(otp);
    user.emailVerificationExpires = new Date(
      Date.now() + 5 * 60 * 1000
    );

    await user.save();

    try {
      await sendOTP(user.email, otp);
    } catch (emailError) {
      console.error('Resend email error:', emailError);

      user.emailVerificationToken = null;
      user.emailVerificationExpires = null;
      await user.save();

      return res.status(500).json({
        message: 'Unable to resend OTP. Please try again.',
      });
    }

    res.json({
      message: 'A new OTP has been sent to your email.',
    });

  } catch (err) {
    console.error('Resend OTP error:', err);

    res.status(500).json({
      message: 'Failed to resend OTP',
    });
  }
});

// LOGIN
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({
      email: (email || '').trim().toLowerCase(),
    });

    if (!user) {
      return res.status(401).json({
        message: 'Invalid credentials',
      });
    }

    const match = await bcrypt.compare(password, user.password);

    if (!match) {
      return res.status(401).json({
        message: 'Invalid credentials',
      });
    }

    if (!user.emailVerified && user.role !== 'admin') {
      return res.status(403).json({
        message: 'Please verify your email before logging in.',
      });
    }

    const token = generateToken(user);

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        role: user.role,
      },
    });

  } catch (err) {
    console.error('Login error:', err);

    res.status(500).json({
      message: 'Login failed',
    });
  }
});

// GET CURRENT USER
router.get('/me', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');

    if (!user) {
      return res.status(404).json({
        message: 'User not found',
      });
    }

    res.json(user);

  } catch (err) {
    res.status(500).json({
      message: 'Failed to fetch user',
    });
  }
});

// UPDATE PROFILE
router.put('/profile', requireAuth, async (req, res) => {
  try {
    const { name, address, phone } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        message: 'Name is required',
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: 'User not found',
      });
    }

    // Validate phone number when a seller updates it
    if (user.role === 'seller' && phone !== undefined) {
      const updatedPhone = String(phone).trim();
      const phoneRegex = /^\+?[0-9]{10,15}$/;

      if (!phoneRegex.test(updatedPhone)) {
        return res.status(400).json({
          message: 'Please enter a valid phone number',
        });
      }

      user.phone = updatedPhone;
    }

    user.name = name.trim();

    if (address !== undefined) {
      user.address = address.trim();
    }

    await user.save();

    res.json({
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        address: user.address,
        phone: user.phone,
        approved: user.approved,
      },
    });

  } catch (err) {
    res.status(500).json({
      message: 'Failed to update profile',
    });
  }
});

// CHANGE PASSWORD
router.put('/change-password', requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        message: 'Current password and new password are required',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        message: 'New password must be at least 6 characters long',
      });
    }

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: 'User not found',
      });
    }

    const passwordMatches = await bcrypt.compare(
      currentPassword,
      user.password
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: 'Current password is incorrect',
      });
    }

    user.password = await bcrypt.hash(newPassword, 10);

    await user.save();

    res.json({
      message: 'Password changed successfully',
    });

  } catch (err) {
    res.status(500).json({
      message: 'Failed to change password',
    });
  }
});

// FORGOT PASSWORD
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        message: 'Email is required',
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!user) {
      return res.json({
        message:
          'If an account exists with this email, a password reset link has been generated.',
      });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');

    const hashedToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');

    user.resetPasswordToken = hashedToken;

    user.resetPasswordExpires = new Date(
      Date.now() + 15 * 60 * 1000
    );

    await user.save();

    const resetLink = `http://localhost:3000/reset-password/${resetToken}`;

    console.log('Password reset link:', resetLink);

    res.json({
      message:
        'If an account exists with this email, a password reset link has been generated.',
      resetLink,
    });

  } catch (err) {
    res.status(500).json({
      message: 'Failed to process password reset request',
    });
  }
});

// RESET PASSWORD
router.post('/reset-password', async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({
        message: 'Token and new password are required',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        message: 'New password must be at least 6 characters long',
      });
    }

    const hashedToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({
        message: 'Invalid or expired password reset link',
      });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;

    await user.save();

    res.json({
      message: 'Password reset successfully',
    });

  } catch (err) {
    res.status(500).json({
      message: 'Failed to reset password',
    });
  }
});

module.exports = router;
