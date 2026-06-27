import express from "express"
// Cross-Origin Resource Sharing (CORS) is a browser security mechanism that uses HTTP headers to grant a web application running at one origin permission to access resources from a server at a different origin.It acts as a middleware
import cors from "cors"
import logger from "./logger.js"
import morgan from "morgan";
import cookieParser from "cookie-parser";

const app = express()

// this here defines the morgan log format like which details from the http request and response i want to include in the log
const morganFormat = ":method :url :status :response-time ms";

app.use(
    // in this cors you can specify an object of options like what you want to allow or what you do not 
    cors({
      origin: process.env.CORS_ORIGIN, // the specific source form where the web request originates that i want to allow 
      credentials: true // credentials refer to user-specific data used for authentication. This includes cookies, HTTP authentication headers (such as username and password), and TLS client certificates.
    })
  )
  
  // these are the commonly used middlewares in an express app
  app.use(express.json({ limit: "16kb"})) // It targets the incoming HTTP requests with JSON payloads. It targets requests with a Content-Type: application/json header, extracts the raw stream, converts it into a native JavaScript object, and attaches it directly to the req.body property.
  
  app.use(express.urlencoded({ extended: true, limit: "16kb" })) // It is a built-in middleware function in Express.js used to parse incoming HTTP requests with URL-encoded payloads. It extracts data submitted via HTML forms (application/x-www-form-urlencoded) and converts it into a structured JavaScript object accessible via req.body
  
  app.use(express.static("public")) // With express.static, you just point Express to a folder on your computer and say: "If anyone asks for a file, check this folder first. If the file is there, just give it to them automatically." the requests can directly check the file format and grab it form the specified "public" folder 
  
  // to access the cookies which are actually inside the header of an http request the cookie parser takes that cookie and attaches it to req.cookie which can be access by the expressjs, make sure this is after the creation of the app 
  app.use(cookieParser())

// this is a middleware that is applied the incoming http request and response object, it extracts all the information from the reqused and response object and then create a single string text line  
// the morgan passes this string in the "stream" method which acts as a pipe to move the text to its final destination (by default the stream has built in method "process.stdout" through which the pipe is connected to your terminal window to display the collected information there)
// here we are customizing the stream by providing our own custom write method which is a callback function that takes the string text and extracts the required information from it to make a single logObject and then we are converting the logObject into a JSON object and then putting it on the screen with an "info" severity level
// logger.info() is a part of a system that categorizes logs by importance unlike console.log() which treats all the text as same

app.use(
  morgan(morganFormat, {
    stream: {
      write: (message) => {
        const logObject = {
          method: message.split(" ")[0],
          url: message.split(" ")[1],
          status: message.split(" ")[2],
          responseTime: message.split(" ")[3],
        };
        logger.info(JSON.stringify(logObject)); 
      },
    },
  })
);

// import routes
import healthcheckRouter from "./routes/healthcheck.routes.js"
import userRouter from "./routes/user.routes.js"
import { errorHandler } from "./middlewares/error.middlewares.js";

// routes
app.use("/api/v1/healthcheck", healthcheckRouter) // the thing that is happening here is we are using a the healthcheckRouter as a middleware function on the http route "/api/v1/healthcheck" so anyone who will send a http request at this url endpoint will be directed to the healthcheckRouter 
app.use("/api/v1/users", userRouter)

// app.use(errorHandler)

export { app }