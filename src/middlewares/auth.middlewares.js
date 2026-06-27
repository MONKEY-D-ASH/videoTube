import jwt from "jsonwebtoken"
import { User } from "../models/user.models.js"
import { ApiError } from "../utils/apiError.js"
import { asyncHandler } from "../utils/asyncHandler.js"

// WORKING OF THIS MIDDLEWARE: we are gonna intercept the incoming http request and then verfiy the jwt and then take the _id from it and then inject it in the request object under the key req.id and pass the control to the controller ahead, so that we do not have to do the verification of the user in each controller
//  we are including the "next" in the argument because this middleware has to pass the control to the controllers, and since we do not need a response object we are leaving that argument as empty 
export const verifyJWT = asyncHandler( async (req, _, next) => {
    const token = req.cookies.accessToken || req.header("Authorization")?.replace("Bearer ","") // Sometimes the accessToken can come up in the header as well in the from of ("Bearer<white_space><token>"). So we are removing the unnecessary part of the header and only keeping the token here     
    if (!token) {
        throw new ApiError(401, "Unauthorized request")
    }
    try {
        // decoding the token -> finding the user document using the _id, and removing the unnecessary fields from it
        const decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET)
        const user = await User.findById(decodedToken?._id).select("-password -refreshToken")
        
        if (!user) {
            throw new ApiError(401, "User not found")
        }
        // we are including this user object with the request object so that it could be accessable just like the req.body and req.cookies because we are doing the verificaton here so we do not have to worry about these details in the controller
        req.user = user

        next()

    } catch (error) {
        throw new ApiError(401, error?.message || "Invalid access token")
    }

})
