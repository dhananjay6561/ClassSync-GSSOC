const User = require("../models/User");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.GOOGLE_MAILID,
        pass: process.env.GOOGLE_APP_PASSWORD,
      },
});

// Register new user
exports.register = async (req, res) => {
  try {
    const { name, email, password, role, schoolId } = req.body;

    if (!schoolId) {
      return res.status(400).json({ message: "schoolId is required" });
    }

    // Check if user exists
    let user = await User.findOne({ email });
    if (user) return res.status(400).json({ message: "User already exists" });

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user
    user = new User({
      name,
      email,
      password: hashedPassword,
      role,
      schoolId,
    });
    await user.save();

    // Create JWT token
    const payload = {
      userId: user._id,
      role: user.role,
      email: user.email,
      name: user.name,
    };
    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: "1d",
    });

    res.status(201).json({ token });
  } catch (err) {
    console.error(err.message);
    res.status(500).send("Server error");
  }
};

// Login existing user
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: "Invalid credentials" });

    // Check password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch)
      return res.status(400).json({ message: "Invalid credentials" });

    // Create JWT token
    const payload = {
      userId: user._id,
      role: user.role,
      email: user.email,
      name: user.name,
    };
    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: "1d",
    });

    res.json({ token });
  } catch (err) {
    console.error(err.message);
    res.status(500).send("Server error");
  }
};

exports.sendotp = async (req, res) => {
  try {
    console.log("triggered");
    const { email } = req.body;
    const user = await User.findOne({ email });

    if (!user) return res.status(400).json({ message: "No such user found." });

    const otp = Math.floor(100000 + Math.random() * 900000);

    const mailOptions = {
      from: process.env.GOOGLE_MAILID,
      to: email,
      subject: "OTP for password change request",
      html: `<p>Dear User,</p>
      <p>Your OTP for the password change request is <strong style="color:#4f46e5;">${otp}</strong>.</p>
      <p>Please do not share this OTP with anyone to keep your account secure.</p>
      <p>Thank you,<br />The Support Team,ClassSync</p>`,
    };

    const otpToken = jwt.sign({ otp, email }, process.env.JWT_SECRET, {
      expiresIn: "5m",
    });

    res.cookie('otpToken',otpToken,{
      httpOnly: true,
      maxAge: 5 * 60 * 1000
    });

    await transporter.sendMail(mailOptions);
    console.log("sent");
    return res.status(200).json({message:'Otp sent'});
  } catch (err) {
    console.error(err.message);
    res.status(500).send("Server error");
  }
};

exports.verifyotp = async (req, res) => {
  try {
    const { otp } = req.body;
    const otpToken = req.cookies.otpToken;
    console.log("otpToken:", otpToken);
    console.log("here");
    const decoded = jwt.verify(otpToken, process.env.JWT_SECRET);
    console.log("after");
    if (otp == decoded.otp) {
      return res.status(200).json({ message: "OTP verified successfully" });
    } else {
      return res.status(400).json({ message: "Wrong Otp" });
    }
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res
        .status(400)
        .json({ message: "OTP expired. Please request a new one." });
    }
    console.error("yahai pe");
    res.status(500).send("Server error");
  }
};

exports.updatepassword = async (req,res) => {
  try {
    const {email, password, confirmPassword} = req.body;

    let user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: "User does not exists" });

    if(password!=confirmPassword)
      return res.status(400).json({message:'Passwords do not match.'});

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    user.password=hashedPassword;
    await user.save();

    const mailOptions = {
      from: process.env.GOOGLE_MAILID,
      to: email,
      subject: "OTP for password change request",
      html: `<p>Dear User,</p>
      <p>Your password has been <strong>successfully updated.</strong>.</p>
      <p>Please contact if you face any login issues.</p>
      <p>Thank you,<br />The Support Team,ClassSync</p>`,
    };

    await transporter.sendMail(mailOptions);
    res.clearCookie('otptoken');

    return res.status(200).json({message:'Password updated successfully.'});
    } catch (error) {
    console.error(error.message);
    res.status(500).send("Server Error");
  }
}

//This code defines the authentication controller for user registration and login in an Express application.
// It includes functions to register a new user and log in an existing user, handling password hashing and JWT token generation.
// The `register` function checks if a user already exists, hashes the password, creates a new user, and returns a JWT token.
// The `login` function verifies the user's credentials, checks the password, and returns a JWT token if successful.
// The controller uses Mongoose for database operations, bcrypt for password hashing, and jsonwebtoken for token generation.
// The `register` function handles user registration, including password hashing and JWT token creation.
// The `login` function handles user login, verifying credentials and generating a JWT token.
// The controller responds with appropriate status codes and messages for success and error cases.
