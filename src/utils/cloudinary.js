import { v2 as cloudinary } from 'cloudinary';
import fs from "fs" // this is a file storage library provided by the node
import dotenv from "dotenv"
import { log } from 'console';

dotenv.config()

// NOTE: first the files gets stored on the server disk Storage via mutler and then they are send to the cloudinary and then deleted from the server storage

// Cloudinary Configuration
    cloudinary.config({ 
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME, 
        api_key: process.env.CLOUDINARY_API_KEY, 
        api_secret: process.env.CLOUDINARY_API_SECRET 
    });

// anyone calling this function will have to provide the local file path of the file stored inside the server storage 
const uploadOnCloudinary = async (localFilePath) => {
    try {
        if (!localFilePath) {
            return null
        }else {
            // this cloudinary method returns a JSON object containing useful information about the uploaded file on cloudinary
            const response = await cloudinary.uploader.upload(
                localFilePath, {
                    resource_type: "auto" // cloudinary automatically detects what kind of file is coming in 
                }
            )
            console.log("File uploaded on cloudinary. File src: " + response.url);
            // once the file is uplaoded , we would like to delete it form our server storage 
            fs.unlinkSync(localFilePath)
            // returning the response to further use it 
            return response
        }
    } catch (error) {
        // if there is a issue in uploading the file on the cloudinary then we would want to remove this file from the server storage as well, becasue if we do not do this then this file will forever remain in your server storage and will eventually fill up you storage leading to an application crash.
        console.log("Error on Cloudinary ", error)
        fs.unlinkSync(localFilePath)
        return null
    }
}

const deleteFromCloudinary = async (publicId) => {
    try {
        const result = await cloudinary.uploader.destroy(publicId)
        console.log("Deleted from Cloudinary. Public id ", publicId);
        
    } catch (error) {
        console.log("Error in deleting from Cloudinary ", error);
        return null
    }
}

export { uploadOnCloudinary, deleteFromCloudinary }