import mongoose from "mongoose";

import { ApiError } from "../utils/apiError.js";

// here we are taking errors which we did not initiated and checking if they are an instance of our own created ApiError class, if it is not then we extracting the required data like statusCode and error message from this error and then we are creating an instance of our own ApiError using this information
 const errorHandler = (err, req, res, next) => {
    let error = err
    if (!(error instanceof ApiError)) {
        const statusCode = error.statusCode || error instanceof mongoose.Error ? 400 : 500
        const message = error.message || "Something went wrong"
        error = new ApiError(statusCode, message, error?.errors || [], err.stack)
    }

    const response = {
        ...error,
        message: error.message,
        ...(process.env.NODE_ENV === "development" ? {stack: error.stack} : {}) // here we are saying if the NODE_ENV variable is set to "development" then only we want to throw this error otherwise keep this as an empty object as we do not want to throw these errors in the production 
    }

    return res
        .status(error.statusCode)
        .json(response)
 }


export {errorHandler}