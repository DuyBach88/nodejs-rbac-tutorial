// utils/otpUtils.js
import crypto from "crypto";

// Generate 6-digit OTP
export const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Generate secure 6-digit OTP using crypto
export const generateSecureOTP = () => {
  const buffer = crypto.randomBytes(3);
  const otp = parseInt(buffer.toString("hex"), 16) % 1000000;
  return otp.toString().padStart(6, "0");
};

// Verify OTP format
export const isValidOTPFormat = (otp) => {
  return /^\d{6}$/.test(otp);
};

// Hash OTP for storage
export const hashOTP = (otp) => {
  return crypto.createHash("sha256").update(otp).digest("hex");
};

// Compare OTP with hash
export const compareOTP = (otp, hashedOTP) => {
  const hashedInput = crypto.createHash("sha256").update(otp).digest("hex");
  return hashedInput === hashedOTP;
};
