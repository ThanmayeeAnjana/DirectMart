
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Send OTP to buyer or seller
async function sendOTP(email, otp) {
  await transporter.sendMail({
    from: `"DirectMart" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: 'DirectMart - Email Verification OTP',
    text: `Your DirectMart verification OTP is ${otp}. It is valid for 5 minutes. Do not share this OTP with anyone.`,
    html: `
      <div style="font-family: Arial; padding: 20px;">
        <h2>Welcome to DirectMart!</h2>
        <p>Thank you for registering.</p>
        <p>Your email verification OTP is:</p>
        <h1 style="color: #2563eb; letter-spacing: 5px;">
          ${otp}
        </h1>
        <p>This OTP expires in 5 minutes.</p>
        <p>Please do not share it with anyone.</p>
      </div>
    `,
  });
}

// Notify admin when a seller verifies their email
async function sendSellerApprovalNotification(seller) {
  const adminEmail = process.env.ADMIN_EMAIL;

  if (!adminEmail) {
    throw new Error('ADMIN_EMAIL is missing in server environment variables.');
  }

  await transporter.sendMail({
    from: `"DirectMart" <${process.env.EMAIL_USER}>`,
    to: adminEmail,
    subject: 'DirectMart - New Seller Awaiting Approval',
    text: `
A new seller has completed email verification and is waiting for approval.

Seller Name: ${seller.name}
Seller Email: ${seller.email}

Please log in to the DirectMart Admin Dashboard to review this seller.
    `,
    html: `
      <div style="font-family: Arial, sans-serif; padding: 20px; color: #333;">
        <h2 style="color: #2f8f46;">New Seller Registration</h2>
        <p>A new seller has completed email verification.</p>
        <div style="background: #f5f5f5; padding: 15px; border-radius: 8px;">
          <p><strong>Seller Name:</strong> ${seller.name}</p>
          <p><strong>Seller Email:</strong> ${seller.email}</p>
          <p><strong>Approval Status:</strong> Pending</p>
        </div>
        <p>Please log in to your DirectMart Admin Dashboard to review and approve this seller.</p>
      </div>
    `,
  });
}

module.exports = {
  sendOTP,
  sendSellerApprovalNotification,
};
