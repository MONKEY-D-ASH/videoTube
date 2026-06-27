// nodejs already has an error class so here we are extending the functionality of that class and not rewriting the entire error response ourselves

class ApiError extends Error {
    constructor(
        statusCode,
        message = "Something went wrong",
        errors = [],
        stack = "" // This property is a string describing the point in the code at which the Error was instantiated
    ){
        super(message)
        this.statucCode = statusCode
        this.data = null
        this.message = message
        this.success = false 
        this.errors = errors
        
        if (stack) {
            this.stack = stack
        }else {
            Error.captureStackTrace(this, this.constructor) // Creates a .stack property on targetObject, which when accessed returns a string representing the location in the code at which Error.captureStackTrace() was called.
        }
        
    }
}

export { ApiError }