import { db } from "../config/firebase.js";
import { ApiError } from "../utils/apiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import bcrypt from 'bcrypt'
import {generateAccessToken, generateRefreshToken} from '../utils/auth.js'
// import { refreshToken } from "firebase-admin";


const registerUser = asyncHandler(async (req, res) => {
    try {
        
        const {fullName, email, password} = req.body

        if (!fullName || !email || !password) {
            throw new ApiError(400,"Name, Email and Password are required. ")
        }

        const exisingUser = await db
        .collection('photographer')
        .where('email', '==', email)
        .limit(1)
        .get();

        if (!exisingUser.empty) {
            throw new ApiError(409,"User with this email already exist.")
        }

        const hashPassword = await bcrypt.hash(password, 12)

        const userRef = db
        .collection('photographer')
        .doc();

        const userData={
            fullName,
            email,
            password:hashPassword,
            role: 'photographer',
            googleDriveConnected:false,
            createdAt: new Date()
        }

        await userRef.set(userData);

        const user = {
            id: userRef.id,
            email,
            role:'photographer'
        }

        const accessToken = generateAccessToken(user);
        const refreshToken = generateRefreshToken(user);

        await userRef.update({
            refreshToken
        })

        const createUser = {
            id: userRef.id,
            fullName,
            email,
            role: 'photographer',
            googleDriveConnected:false,
            createdAt: new Date()
        }

      
        return res
        .status(201)
        .json({
            message: "Account created.",
            user: createUser

        })

    } catch (error) {
        console.error(error);
        throw error
    }
})

const loginUser = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        throw new ApiError(400, "Email and password are required.");
    }

    const userCheck = await db
        .collection('photographer')
        .where('email', '==', email)
        .limit(1)
        .get();

    if (userCheck.empty) {
        throw new ApiError(404, "User not found.");
    }

    const userDoc = userCheck.docs[0];
    const userData = userDoc.data();

    const isPasswordValid = await bcrypt.compare(password, userData.password);

    if (!isPasswordValid) {
        throw new ApiError(401, "Email or password is incorrect.");
    }

    const user = {
        id: userDoc.id,
        email: userData.email,
        role: userData.role
    };

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    await userDoc.ref.update({ refreshToken });

    const isProduction = process.env.NODE_ENV === 'production';
    const options = {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? 'none' : 'lax',
    };

    
    return res
        .status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", refreshToken, options)
        .json({
            message: "User logged in successfully",
            user: {
                id: userDoc.id,
                fullName: userData.fullName,
                email: userData.email,
                role: userData.role,
                googleDriveConnected: userData.googleDriveConnected
            }
        });
});

const logoutUser = asyncHandler(async (req, res ) => {
    const userId = req.user.userId;

    await db
    .collection('photographer')
    .doc(userId)
    .update({
        refreshToken: null
    });

    const isProduction = process.env.NODE_ENV === 'production';
    const options = {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? 'none' : 'lax',
    };

    return res
    .status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json({
        message: "Logged Out successfully !!"
    })
})

export{registerUser,
    loginUser,
    logoutUser
}