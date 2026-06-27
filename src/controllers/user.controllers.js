import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/apiError.js"
import { User } from "../models/user.models.js";
import { uploadOnCloudinary, deleteFromCloudinary } from "../utils/cloudinary.js";
import { ApiResponse } from "../utils/apiResponse.js";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

// WORKING OF ACCESS AND REFRESH TOKENS:
// after generating the access and the refresh token, we store the refresh token in the user document in the database and then we send both the tokens to the user as a response, access token is a short lived token like 15 minutes and refresh token is a long lived token like 1 day
// the whole mechanism of the user talking to the server happens through the access token 
// whenever you make an http request the access token needs to go with the server and the server responds you back after validating it, but there will be a point in time when the access token will expire (time = 0) and when this expired token will be sent to the server, it will not allow it, So one thing you can do is to ask the user to login every time the access token gets expired but that would be very annoying.
// Instead what we do is as soon we recieve a special response (which we can customize of our own) the user makes an http request (including the refresh token it has) at a seperate route like /refresh and the server validates if the incoming request is valid by comparing the refresh token sent with the one already stored in the database and then it generates new refresh and access tokens of which the refresh token is again stored in the user database and then both are again sent to the user, and the process repeats
// So to log out the user we simply need to delete this refresh token from the user database document so the server could not match it and issue a new refresh and access token 
  
const generateAccessAnsRefreshToken = async (userId) => {
    try {
        const user = await User.findById(userId)
        if (!user) {
            throw new ApiError(404, "User not found")
        }
        
        const refreshToken = user.generateRefreshToken()
        const accessToken = user.generateAccessToken()        

        // now we are attaching the refresh token to the user itself as we have already defined a field for it in the userSchema
        user.refreshToken = refreshToken
        await user.save({validateBeforeSave: false}) // by default the mongoose run all the schema validation rules that we defined while creating the schema like "required" before saving the document, if the document fails to pass this save() then the user have to re-enter all the details again, so after assigning the refreshToken we are telling the mongoose to not run those validation. ( these validation does not include the user defined pre hooks, they will still run)
        return { accessToken, refreshToken }
    } catch (error) {
        console.log(error); 
        throw new ApiError(500, "Something went wrong while creating the access and refresh Tokens")
    }
}

const registerUser = asyncHandler( async (req , res) => {
    const {fullname, email, username, password} =  req.body

    // validatiion: this some will apply this condition on every field in the array and then if either one of them is returns true then it will throw an api error
    if (
        [fullname, email, username, password].some((field) => field?.trim() === "")
    ) {
        throw new ApiError(400, "all fields are required")
    }

    // checking if the user already exists in the database: here we will be able to use the features of the mongoDB becasue we exported the User model which is a class with built in methods to interact with the collection which is connected to the User model
    const existedUser = await User.findOne({
        $or: [{username}, {email}]
    })

    if (existedUser) {
        throw new ApiError(409, "User with email or username already exists")
    }

    // handling the files
    console.log(req.files); // so that i can see whether the entire object is coming or not, whether multer is working properly in sending the req.files or not
    // destructuring the req.files to extract the required details 
    const avatarLocalPath = req.files?.avatar?.[0]?.path // this statement says if the req.files object is there then inside if the avatar is there and then if the 0 index element is there then provide me its "path"
    const coverImageLocalPath = req.files?.coverImage?.[0]?.path

    if (!avatarLocalPath) {
        throw new ApiError(400, "Avatar file is missing")
    }   

    // // uploading the files on the cloudinary
    // const avatar = await uploadOnCloudinary(avatarLocalPath)
    // // method: 2 of uplaoding it on the cloudinary and capturing the response object 
    // let coverImage = ""
    // if (coverImageLocalPath) {
    //     coverImage = await uploadOnCloudinary(coverImageLocalPath)
    // }

    // BETTER WAY TO HANDLE THE UPLOADING OF THE FILES ON CLOUDINARY
    let avatar;
    try {
        avatar = await uploadOnCloudinary(avatarLocalPath)
        console.log("Uploaded avatar ", avatar);
    } catch (error) {
        console.log("Error in uploading the avatar ", error);
        throw new ApiError(500, "Failed to upload avatar")
    }

    let coverImage;
    try {
        coverImage = await uploadOnCloudinary(coverImageLocalPath)
        console.log("Uploaded cover Image ", coverImage);
    } catch (error) {
        console.log("Error in uploading the cover Image ", error);
        throw new ApiError(500, "Failed to upload cover Image")
    }

    // creating a user document using the information extracted from the http request and the .create() method initialize and also saves the data automatically after running the pre hooks in the mongoDB you defined specifically for this schema  
    try {
        const user = await User.create({
            fullname,
            avatar: avatar.url,
            coverImage: coverImage?.url || "", // if the cover image is missing then simple store empty string for it's url   
            email,
            password,
            username: username.toLowerCase()
        })
    
        // this is an extra query to check if the above user is created or not, if the above document is created then mongoDB would have assigned a unique _id to it and we are using that _id to find the created document in the database 
        // here we are specifying which document fields to remove in the return object
        const createdUser = await User.findById(user._id).select(
            "-password -refreshToken"
        )
        if (!createdUser) {
            throw new ApiError(500, "Something went wrong while registering the user")
        } 
    
        return res
            .status(201)
            .json( new ApiResponse(200, createdUser, "User registered successfully"))
    
    } catch (error) {
        console.log("User Creation Failed",error);
        // here if the user is not successfully created due to any reason they we would want to delete the files from the cloudinary using the public_id we got in the response object after uploading them on cloudinary
        if (avatar) {
            await deleteFromCloudinary(avatar.public_id)
        }
        if (coverImage) {
            await deleteFromCloudinary(coverImage.public_id)
        }
        throw new ApiError(500, "Something went wrong while registering the user and Images were deleted")
    }

})

const loginUser = asyncHandler(async (req, res) => {
    // get data from the body
    const { username, email, password } = req.body

    // validation 
    if (
        [username, email, password].some((field) => field?.trim() === "")
    ){
        throw new ApiError(400, "All the fields are required")
    }
    // checking if the user already exists 
    const user = await User.findOne({
        $or: [{username}, {email}]
    })
    if (!user) {
        throw new ApiError(404, "User not found")
    }    
    
    // validate password
    const isPasswordValid = await user.isPasswordCorrect(password)    
    
    if (!isPasswordValid) {
        throw new ApiError(401, "Invalid Credentials")
    }
    // if everything is all good then only we would generate the access and refresh token using the _id of the user document
    const { accessToken, refreshToken } = await generateAccessAnsRefreshToken(user._id)    

    // since the above method already assigns the generated refreshToken in the user document, we are neglecting it here as we do not want to display the refresh token and password in the response 
    const loggedInUser = await User.findById(user._id)
    .select("-password -refreshToken")
    
    if (!loggedInUser) {
        throw new ApiError(400, "Logged in User not found")
    }

    // now we would want to send the details of the logged in user to the user, so we are writing options for it
    const options = {
        httpOnly: true, // this make the cookie non modifiable from the client side
        secure: process.env.NODE_ENV === "production", // we would only send the user details to user in the production mode 
    }

    // here we are sending the access token under .cookie() as a response to the browser which will be stored securely in the browser's cookie memory based on the options you provided with it and whenever the client makes an http request the browser automatically attaches this cookie to it which can be accessed using req.cookie in the server
    // the accessToken provided in the .cookie will be stored under the name "accessToken" provided as a string, same for refresh token
    return res
        .status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", refreshToken, options)
        .json( new ApiResponse(
            200, 
            { user: loggedInUser, accessToken, refreshToken },
            "User logged in successfully"    
        )) 

})

const refreshAccessToken = asyncHandler( async (req, res) => {
    const incomingRefreshToken = req.cookies.refreshToken || req.body.refreshToken // because somethimes the refresh token comes form the body as well like in android development

    if (!incomingRefreshToken) {
        throw new ApiErrorError(401, "Refresh token is required");
    }

    // VERIFYING THE TOKEN AND EXTRACTING THE DETAILS FROM IT AND FINDING THE USER FROM THE DATABASE
    // it verifies the incoming jwt by taking the header and payload and then generate a signature using your provided secret key and if the signature matches the incoming signature in the jwt then this method decodes the payload into a usable JS object.
    try {
        const decodedToken = jwt.verify(
            incomingRefreshToken,
            process.env.REFRESH_TOKEN_SECRET
        )
        const user = await User.findById(decodedToken?._id) // this ? here checks if the decodedToken exists first or not and if it does then it simply returns the _id and if it does not exist then it simply returns undefined instead of crashing the whole app

        if (!user) {
            throw new ApiError(401, "Invalid refresh token")
        }
    
    // checking if the user is still logged in the app or not, if the user is not logged in then there would be no refresh token in the refresh token field of the user document for the server to compare the incoming refresh token with
    if (incomingRefreshToken !== user?.refreshToken) {
        throw new ApiError(401, "Invalid refresh token")
    }

    const options = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production", 
    }

    const { accessToken, refreshToken: newRefreshToken } = await generateAccessAnsRefreshToken(user._id) // renaming the refreshToken here as newRefreshToken for local scope to keep in mind that this is the new refresh token here 

    return res
        .status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", newRefreshToken, options)
        .json( 
            new ApiResponse(
                200,
                {accessToken, refreshToken: newRefreshToken},
                "Access token refreshed successfully"
            ));

    } catch (error) {
        throw new ApiError(500, "Something went wrong while refreshing access token")
    }
})

// the main action of logging out the user is to remove the refresh token form the user document
// we can do it via accessing the access token from the request cookie but there is a more efficient way to do so
const logoutUser = asyncHandler( async (req, res) => {
    await User.findByIdAndUpdate(
        // in the middleware we are also sending the unique _id of the user document in the req.user object
        req.user._id,
        {
            $set: {
                refreshToken: undefined
            }
        },
        {
            new: true // by setting this as true we are saying that we do want the new information after updating the document
        }
    )

    const options = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
    }

    return res
        .status(200)
        .clearCookie("accessToken", options)
        .clearCookie("refreshToken", options)
        .json( new ApiResponse(200, "User logged out successfully"))
})  

const changeCurrentPassword = asyncHandler( async (req, res) => {
    const { oldPassword, newPassword } = req.body

    const user = await User.findById(req.user?._id)
    if (!user) {
        throw new ApiError(404, "User not found")
    }

    const isPasswordValid = await user.isPasswordCorrect(oldPassword)
    if (!isPasswordValid) {
        console.log("Incorrect Old Password");
    }

    user.password = newPassword
    await user.save({validateBeforeSave: false} )

    return res
        .status(200)
        .json( new ApiResponse(200, {}, "Password changed Successfully"))

})

const getCurrentUser = asyncHandler( async (req, res) => {
    return res
        .status(200)
        .json( new ApiResponse(200, req.user), "current User details")
})  

const updateAccountDetails = asyncHandler( async (req, res) => {
    const { fullname, email } = req.body

    if (!fullname || !email) {
        throw new ApiError(400, "Fullname or email is required")
    }

    const user = await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set: {
                fullname,
                email: email
            }
        },
        {
            new: true // meaning i want the update document
        }
    ).select("-password -refreshToken")

    return res
        .status(200)
        .json( new ApiResponse(200, user, "Account Details updated Successfully"))
})

const updateUserAvatar = asyncHandler( async (req, res) => {
    const avatarLocalPath = req.file?.path

    if (!avatarLocalPath) {
        throw new ApiError(400, "File is required")
    }

    const avatar = await uploadOnCloudinary(avatarLocalPath)

    if (!avatar.url) {
        throw new ApiError(400, "Something went wrong while uploading avatar")
    }

    const user = await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set: {
                avatar: avatar.url
            }
        },
        {
            new: true
        }
    ).select("-password -refreshToken")

    return res
        .status(200)
        .json( new ApiResponse(200, user, "Avatar updated Successfully" ))

})

const updateUserCoverImage = asyncHandler( async (req, res) => {
    const coverImageLocalPath = req.file?.path

    if (!coverImageLocalPath) {
        throw new ApiError(400, "File is required")
    }

    const coverImage = await uploadOnCloudinary(coverImageLocalPath)

    if (!coverImage.url) {
        throw new ApiError(400, "Something went wrong while uploading cover image")
    }

    const user = await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set: {
                coverImage: coverImage.url
            }
        },
        {
            new: true
        }
    ).select("-password -refreshToken")

    return res
        .status(200)
        .json( new ApiResponse(200, user, "Cover Image updated Successfully" ))

})

// we are gonna be using the aggregation pipeline feature of the mongoDB so we can customize the fields that we want and do not want in our document
// PROCESS: 
// the user will provided a username in the http request in the params and based on that username we will run an aggregation pipeline on the users collection and we are looking up for the "channel" field from the "subscriptions" collection which is connected to the users collection, by grabbing the "channel" field we will get all the user's subscribers because we are collecting all the documents from the "subscriptions" collection which have this user's unique _id to it that means every document that we grab from the subscriptions collection is connected to you means they are your subscribers 
const getUserChannelProfile = asyncHandler( async (req, res) => {
    const { username } = req.params

    if (!username?.trim()) {
        throw new ApiError(400, "username is required")
    }

    const channel = await User.aggregate(
        [
            {
                $match: {
                    username: username?.toLowerCase()
                }
            },
            {
                $lookup: {
                    from: "subscriptions",
                    localField: "_id",
                    foreignField: "channel",
                    as: "subscribers"
                }
            },
            {
                $lookup: {
                    from: "subscriptions",
                    localField: "_id",
                    foreignField: "subscriber",
                    as: "subscribedTo"
                }
            },
            {
                $addFields: {
                    subscribersCount: {
                        $size: "$subscribers" // the $ sign is required when you have exclusively named something in the aggregation pipeline and it is not orginally named in the collection document model
                    },
                    channelsSubscribedToCount: {
                        $size: "$subscribedTo"
                    },
                    // we are adding another field which will represent whether the user is subscribed or not and we can do that by checking if the user is logged in or not, so if the user is logged in then the user._id will be there 
                    // this piece of code is potentially commented because it was causing an error and i do not know why
                    // isSubscribed: {
                    //     $cond: {
                    //         if: {
                    //             $in: [req.user?._id, "$subscribers.subscriber"],
                    //             then: true,
                    //             else: false
                    //         }
                    //     }
                    // }
                }
            },
            {
                // project only the necessary data
                $project: {
                    fullname: 1,
                    username: 1,
                    avatar: 1,
                    subscribersCount: 1,
                    channelsSubscribedToCount: 1,
                    // isSubscribed: 1, // was causing an error and do not actually know why 
                    coverImage: 1,
                    email: 1
                }
            }
        ]
    )

    if (!channel?.length) {
        throw new ApiError(404, "Channel not found")
    }

    return res
        .status(200)
        .json( new ApiResponse(
            200,
            channel[0], 
            "Channel profile fetched successfully"
        ))
})

const getUserWatchHistory = asyncHandler( async (req, res) => {
    const user = await User.aggregate(
        [
            {
                $match: {
                    _id: new mongoose.Types.ObjectId(req.user?._id)
                }
            },
            // grabbing the array of video documents id's stored in the watchHistory field of the user document in the form of an array and then we are performing a pipeline on each of those video documents by looking up the owner of each form the user document connected to each video and then we are projecting the required data from this whole pile of data and forwarding it  
            {
                $lookup: {
                    from: "videos",
                    localField: "watchHistory",
                    foreignField: "_id",
                    as: "watchHistory",
                    pipeline: [
                        {
                            $lookup: {
                                from: "users",
                                localField: "owner",
                                foreignField: "_id",
                                as: "owner",
                                pipeline: [
                                    {
                                        $project: {
                                            fullname: 1,
                                            username: 1,
                                            avatar: 1
                                        }
                                    }
                                ]
                            }
                        },
                        {
                            $addFields: {
                                owner: {
                                    $first: "$owner"
                                }
                            }
                        }
                    ]
                }
            }
        ]
    )

    if (!user?.length) {
        throw new ApiError(400, "Watch History not found")
    }
    // since the return object of the aggregate pipeline is an array that contains only element and form that we only want the watchHistory that is why user[0]
    return res
        .status(200)
        .json( new ApiResponse(200, user[0]?.watchHistory, "User Watch history fetched successfully"))

})

export {
    registerUser,
    loginUser,
    refreshAccessToken,
    logoutUser,
    changeCurrentPassword,
    getCurrentUser,
    updateAccountDetails,
    updateUserAvatar,
    updateUserCoverImage,
    getUserChannelProfile,
    getUserWatchHistory
}

// all routes and controllers are working optimally