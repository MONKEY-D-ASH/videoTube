// this is a higher order function which takes one or more than one function as an argument and then returns a function
// the whole job of this async handler is to wrap the function handling http request and response inside an async function as there is a chance that the response or request might fail so to handle that case we could use try catch in each of the function but we would have to include this try catch functionality in each of the controllers which is not a good practice, so this asyncHandler takes that function and wraps it into a async function which returns a promise which either gets resolved or throws an error which this asyncHandler catches

// what it does is , first the asyncHandler is run by the program and then it takes the requestHandler which is an async function (that waits for the promise to either get resolved or reject via the await keyword but the outer program still executes) and promises to run it with the same (req, res, next) objects if the promise resolves without an error then it stops right there but if throws an error then the asyncHandler catches the error via .catch and runs the next(err) which sends the error to the express's error middleware

// so basically it takes the function and then returns a function with the same arguments inside which there is a promise which trys to run the original function with the given arguments and also attaches a .catch function (which executes when the promise gets rejected) takes the error and passes it on to a middleware 

const asyncHandler = (requestHandler) => {
    return (req, res, next) => {
        Promise
        .resolve(requestHandler(req, res, next))
        .catch((err) => next(err))
    }
}

export { asyncHandler }