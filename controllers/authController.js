/*
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const register = async (req, res) => {
  const { name, email, password } = req.body;

  const userExists = await User.findOne({ email });
  if (userExists)
    return res.status(400).json({ message: "User already exists" });

  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email,
    password: hashedPassword,
  });

  res.status(201).json({
    success: true,
    message: `User registered successfully with username: ${user.name}`,
  });
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ success: false, message: "Email and password are required" });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "Email not found" });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res
        .status(401)
        .json({ success: false, message: "Password is incorrect" });
    }
    const token = jwt.sign(
      { _id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      token,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const verify = (req, res) => {
  return res.status(200).json({ success: true, user: req.user });
};

export { register, login, verify };
*/
import User from "../models/User.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import sendEmail from "../utils/sendEmail.js";
import {
  generateSecureOTP,
  hashOTP,
  compareOTP,
  isValidOTPFormat,
} from "../utils/otpUtils.js";

// Register with OTP verification
const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Validate input
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email, and password are required",
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ email }, { name }],
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message:
          existingUser.email === email
            ? "Email already exists"
            : "Username already exists",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Generate OTP
    const otp = generateSecureOTP();
    const hashedOTP = hashOTP(otp);

    // Create user
    const user = new User({
      name,
      email,
      password: hashedPassword,
      emailVerificationOTP: hashedOTP,
      emailVerificationExpires: Date.now() + 10 * 60 * 1000, // 10 minutes
      isEmailVerified: false,
      otpResendCount: 0,
    });

    await user.save();

    // Send OTP email
    const emailText = `
Hello ${name},

Your email verification code is: ${otp}

This code will expire in 10 minutes.

If you didn't request this code, please ignore this email.
    `;

    const emailHtml = `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
    <h1 style="margin: 0; font-size: 28px;">Email Verification</h1>
    <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Hello ${name}!</p>
  </div>
  
  <div style="background: white; padding: 40px; border-radius: 0 0 10px 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
    <p style="font-size: 16px; color: #333; margin-bottom: 30px;">
      Please use the following verification code to complete your registration:
    </p>
    
    <div style="text-align: center; margin: 40px 0;">
      <div style="display: inline-block; background: #f8f9fa; border: 2px dashed #dee2e6; border-radius: 8px; padding: 20px 30px;">
        <div style="font-size: 32px; font-weight: bold; color: #495057; letter-spacing: 8px; font-family: 'Courier New', monospace;">
          ${otp}
        </div>
      </div>
    </div>
    
    <div style="background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 6px; padding: 15px; margin: 30px 0;">
      <p style="margin: 0; color: #856404; font-size: 14px;">
        ⚠️ <strong>Important:</strong> This code will expire in <strong>10 minutes</strong>
      </p>
    </div>
    
    <p style="color: #6c757d; font-size: 14px; line-height: 1.5;">
      If you didn't create an account with us, please ignore this email.<br>
      For security reasons, never share this code with anyone.
    </p>
  </div>
  
  <div style="text-align: center; padding: 20px; color: #6c757d; font-size: 12px;">
    <p style="margin: 0;">This is an automated email, please do not reply.</p>
  </div>
</div>
    `;

    await sendEmail({
      to: email,
      subject: `Your verification code: ${otp}`,
      text: emailText,
      html: emailHtml,
    });

    res.status(201).json({
      success: true,
      message:
        "Registration successful! Please check your email for the 6-digit verification code.",
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        isEmailVerified: user.isEmailVerified,
      },
    });
  } catch (error) {
    console.error("Register error:", error);
    res.status(500).json({
      success: false,
      message: "Server error during registration",
    });
  }
};

// Verify OTP
const verifyOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;

    // Validate input
    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: "Email and OTP are required",
      });
    }

    // Validate OTP format
    if (!isValidOTPFormat(otp)) {
      return res.status(400).json({
        success: false,
        message: "OTP must be a 6-digit number",
      });
    }

    // Find user with valid OTP
    const user = await User.findOne({
      email,
      emailVerificationOTP: { $exists: true },
      emailVerificationExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired OTP",
      });
    }

    // Compare OTP
    const isOTPValid = compareOTP(otp, user.emailVerificationOTP);

    if (!isOTPValid) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP",
      });
    }

    // Update user - verify email
    user.isEmailVerified = true;
    user.emailVerificationOTP = undefined;
    user.emailVerificationExpires = undefined;
    user.otpResendCount = 0;
    user.otpResendResetTime = undefined;
    await user.save();

    res.status(200).json({
      success: true,
      message: "Email verified successfully! You can now login.",
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        isEmailVerified: true,
      },
    });
  } catch (error) {
    console.error("Verify OTP error:", error);
    res.status(500).json({
      success: false,
      message: "Server error during OTP verification",
    });
  }
};

// Resend OTP with rate limiting
const resendOTP = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({
        success: false,
        message: "Email is already verified",
      });
    }

    // Rate limiting - max 5 attempts per hour
    const now = Date.now();
    const oneHour = 60 * 60 * 1000;

    // Reset count if more than 1 hour passed
    if (user.otpResendResetTime && now - user.otpResendResetTime > oneHour) {
      user.otpResendCount = 0;
      user.otpResendResetTime = now;
    } else if (!user.otpResendResetTime) {
      user.otpResendResetTime = now;
    }

    // Check rate limit
    if (user.otpResendCount >= 5) {
      const timeLeft = Math.ceil(
        (oneHour - (now - user.otpResendResetTime)) / 1000 / 60
      );
      return res.status(429).json({
        success: false,
        message: `Too many OTP requests. Please wait ${timeLeft} minutes before requesting again.`,
      });
    }

    // Generate new OTP
    const otp = generateSecureOTP();
    const hashedOTP = hashOTP(otp);

    // Update user
    user.emailVerificationOTP = hashedOTP;
    user.emailVerificationExpires = Date.now() + 10 * 60 * 1000; // 10 minutes
    user.otpResendCount += 1;
    await user.save();

    // Send OTP email
    const emailText = `
Hello ${user.name},

Your email verification code is: ${otp}

This code will expire in 10 minutes.

If you didn't request this code, please ignore this email.
    `;

    const emailHtml = `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
    <h1 style="margin: 0; font-size: 28px;">Email Verification</h1>
    <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Hello ${user.name}!</p>
  </div>
  
  <div style="background: white; padding: 40px; border-radius: 0 0 10px 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
    <p style="font-size: 16px; color: #333; margin-bottom: 30px;">
      Please use the following verification code to complete your registration:
    </p>
    
    <div style="text-align: center; margin: 40px 0;">
      <div style="display: inline-block; background: #f8f9fa; border: 2px dashed #dee2e6; border-radius: 8px; padding: 20px 30px;">
        <div style="font-size: 32px; font-weight: bold; color: #495057; letter-spacing: 8px; font-family: 'Courier New', monospace;">
          ${otp}
        </div>
      </div>
    </div>
    
    <div style="background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 6px; padding: 15px; margin: 30px 0;">
      <p style="margin: 0; color: #856404; font-size: 14px;">
        ⚠️ <strong>Important:</strong> This code will expire in <strong>10 minutes</strong>
      </p>
    </div>
    
    <p style="color: #6c757d; font-size: 14px; line-height: 1.5;">
      If you didn't create an account with us, please ignore this email.<br>
      For security reasons, never share this code with anyone.
    </p>
  </div>
  
  <div style="text-align: center; padding: 20px; color: #6c757d; font-size: 12px;">
    <p style="margin: 0;">This is an automated email, please do not reply.</p>
  </div>
</div>
    `;

    await sendEmail({
      to: email,
      subject: `Your verification code: ${otp}`,
      text: emailText,
      html: emailHtml,
    });

    const remainingAttempts = 5 - user.otpResendCount;

    res.status(200).json({
      success: true,
      message: "New OTP sent to your email. Please check your inbox.",
      data: {
        remainingAttempts,
      },
    });
  } catch (error) {
    console.error("Resend OTP error:", error);
    res.status(500).json({
      success: false,
      message: "Server error while sending OTP",
    });
  }
};

// Login with email verification check
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    // Find user
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Check password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Check if email is verified
    if (!user.isEmailVerified) {
      return res.status(401).json({
        success: false,
        message: "Please verify your email with the OTP code before logging in",
        needsEmailVerification: true,
        email: user.email,
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      { _id: user._id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        profileImage: user.profileImage,
        isEmailVerified: user.isEmailVerified,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      success: false,
      message: "Server error during login",
    });
  }
};
const verify = (req, res) => {
  return res.status(200).json({ success: true, user: req.user });
};
export default {
  register,
  login,
  verify,
  verifyOTP,
  resendOTP,
};
