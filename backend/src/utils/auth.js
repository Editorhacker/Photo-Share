import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

// const hashPassword = async (password) =>{
//     return await bcrypt.hash(password, 12)
// }

// const comparePassword = async(password, hashPassword) => {
//     return await bcrypt.compare(password, hashPassword)
// }

const generateAccessToken = (user) => {
  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
    },
    process.env.JWT_ACCESS_TOKEN,
    {
      expiresIn: process.env.JWT_ACCESS_TOKEN_EXPIRES || "15m",
    },
  );
};

const generateRefreshToken = (user) => {
  return jwt.sign(
    {
      userId: user.id,
    },
    process.env.JWT_REFRESH_SECRET,
    {
      expiresIn: process.env.JWT_REFRESH_EXPIRES || '7d',
    },
  );
};

export {
  // hashPassword,
  // comparePassword,
  generateAccessToken,
  generateRefreshToken,
};
