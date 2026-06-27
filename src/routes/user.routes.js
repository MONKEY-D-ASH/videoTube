import { Router } from "express";
import { registerUser, loginUser, refreshAccessToken, logoutUser, changeCurrentPassword, getCurrentUser, updateAccountDetails, updateUserAvatar, updateUserCoverImage, getUserChannelProfile, getUserWatchHistory, } from "../controllers/user.controllers.js"
import { upload } from "../middlewares/mutler.middlewares.js"
import { verifyJWT } from "../middlewares/auth.middlewares.js";
import  verify  from "jsonwebtoken";
const router = Router()

// unsecured routes: this simply means that these routes can be easily accessed by anyone
// so what multer will do here is, it wil take this specified array of obejct description and then intercept the incoming http request stream and then extracts the data of the specified fields from the http request and after storing the media in the servers local disk storage and from there it generates the path and then take all the required information, it make a req.files object and then pass it to the next middleware or the api it was supposed to go to, multer also handles the text sent with the media files and creates a req.body object and populates it.  
router.route("/register").post(
    upload.fields([
        {
            name: "avatar",
            maxCount: 1
        }, 
        {
            name: "coverImage",
            maxCount: 1
        }
    ]),
    registerUser)

router.route("/login").post(loginUser)
router.route("/refresh-token").post(refreshAccessToken)

// secured routes : since these are secured routes we have to first run the middleware and then pass the control to the controller
router.route("/logout").post( verifyJWT, logoutUser )
router.route("/change-password").post( verifyJWT, changeCurrentPassword )
router.route("/current-user").get( verifyJWT, getCurrentUser )
router.route("/c/:username").get( verifyJWT, getUserChannelProfile )
router.route("/update-account").patch(verifyJWT, updateAccountDetails)

// use "patch" http request for updation
router.route("/update-avatar").patch(verifyJWT, upload.single("avatar"), updateUserAvatar )
router.route("/update-cover-image").patch(verifyJWT, upload.single("coverImage"), updateUserCoverImage )
router.route("/history").get(verifyJWT, getUserWatchHistory )
export default router

