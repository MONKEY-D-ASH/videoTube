import dotenv from 'dotenv';
import { app } from './app.js';
import connectDB from './db/index.js';
import { log } from 'console';

// this is used to load the file contents of the .env file in this one
dotenv.config({
    path: "./.env"
})

const PORT = process.env.PORT || 7000;

// we would only want the server to listen at the port when the connection of the server with the database is successfully established
connectDB()
.then(() => {
    app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);    
})
})
.catch((err) => {
    console.log("MongoDB connection error", err);
    
})



