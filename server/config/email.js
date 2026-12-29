
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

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

module.exports = { sendOTP };
