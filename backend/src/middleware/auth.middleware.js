import { ApiError } from "../utils/apiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import jwt from 'jsonwebtoken'

const verifyJWT  = asyncHandler(async (req, res, nex) => {
    const token = req.cookies?.accessToken;

    if (!token) {
        throw new ApiError(401,"Unauthorized request");
    }

    const decoded = jwt.verify(token, process.env.JWT_ACCESS_TOKEN);
    req.user = decoded;
    nex();
})

export {verifyJWT}