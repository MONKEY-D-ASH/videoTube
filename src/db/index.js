// there are two ground rules with working with a database 
// RULE-1: always expect errors from a database query so make sure to use try-catch with every database call
// RULE-2: the database is always in another continent so it is wise to use an await function to make the database query asynchronous 

import mongoose from "mongoose";
import { DB_NAME } from "../constants.js";

const connectDB = async () => {
    try {
        const connectionInstance = await mongoose.connect(`${process.env.MONGODB_URI}/${DB_NAME}`)
        console.log(`\n MongoDB connected ! DB host: ${connectionInstance.connection.host}`);
        
    } catch (error) {
        console.log("MongoDB Connection error", error);
        process.exit(1)
    }
}

export default connectDB