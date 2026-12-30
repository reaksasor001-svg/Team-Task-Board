
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const User = require("./models/User");

async function resetPassword() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const email = "soyan.test@example.com";
    const newPassword = "Soyan@12345";

    const user = await User.findOne({ email });

    if (!user) {
      console.log("USER NOT FOUND!");
      return;
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    const check = await bcrypt.compare(newPassword, user.password);

    console.log("Password reset successfully!");
    console.log("Password matches:", check);
  } catch (error) {
    console.log(error.message);
  } finally {
    await mongoose.disconnect();
  }
}

resetPassword();
