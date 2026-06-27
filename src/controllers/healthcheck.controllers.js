// what we are doing here is defining a url endpoint specifically to check the functionality of the server, we can add some functions inside this healthcheck inside a try catch to check if the server is functioning properly or not like add a database call and if the call is successful then we will send this response and if it is not then we will handle the error in the .catch part. 
import { ApiResponse } from "../utils/apiResponse.js"
import { asyncHandler } from "../utils/asyncHandler.js"

const healthcheck = asyncHandler( async (req, res) => {
    return res
        .status(200)
        .json(
            new ApiResponse(200, "OK", "Health check Passed")
        )
})

export { healthcheck }