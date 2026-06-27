import mongoose, { Schema } from "mongoose";
import bcrypt from "bcrypt"
import jwt from "jsonwebtoken"

// a schema class instance can be used to intialize a schema object defining the structure for your data

// we are storing avatar as an immage and since it is an image we are storing the url of it, along with it we are storing the localpath (the place where we are keeping this file in the local storage)

// we are also keeping in mind for the default case when the data is not present or provided

// the required property is built in mongoose functionality that will not allow the user to save the the information to the database untill the provided field is given some data

// the "unique" property will check the entire database and look for the data provided if it matches any existing data so that the user will have to provide a unique data to this field. 

// the "lowercase" will save the provided data in the database in lowercases

// the "trim" will remove all the initial and after white spaces from the data

// the "index" will make the property as the starting point of the schema, you should not give indexes to everything

// we are making the user to complete the forgot password process within a finite amount of time so to keep that in track we are keeping a Date object in the "forgotPasswordExpiry"

// Mongoose schemas support a timestamps option. If you set timestamps: true, Mongoose will add two properties of type Date to your schema:
// createdAt: a date representing when this document was created
// updatedAt: a date representing when this document was last updated

const userSchema = new Schema(
    {
        username: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true, // remove all the extra space
            index: true // makes it easier and cheaper to find and do query for mongoDB
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        fullname: {
            type: String,
            required: true,
            trim: true,
            index: true
        },
        avatar: {
            type: String, // this most probably will a cloudinary URL 
            required: true,
        },
        coverImage: {
            type: String
        },
        // since we know that this field would be an array of _id of video documents so we are defining it as an array of objects
        watchHistory: [
            {
                type: Schema.Types.ObjectId,
                ref: "Video" // this is the name of the model generated using the videoSchema 
            }
        ],
        password: {
            type: String,
            required: [true, "password is required"] // we can even pass this message if this field is skipped by the user 
        },
        refreshToken: {
            type: String
        }
    },
    {
        timestamps:true // when you make this field true your document will automatically be assigned a createdAt and updatedAt field 
    }
)

// you can define your own methods that will be connected to the prototype of the schema and then you can access and use these methods just like you by "findById()" like methods on your schema 
// one such thing we would wanna do is encrypt the password before storing it in your database
// never use the arrow function while writing the prehook as you need context so using the traditional function we can now access the objects of the userScehma and perform operations on it and this function always takes a "next" parameter, because next is the way to pass on your request from one middleware to the next middleware or wherever it needs to go

userSchema.pre("save", async function (next) {
    if(!this.isModified("password")) {
        return
    } // we are exiting the function if the modified field is "NOT" the password field becasue if everytime we save something in the using the schema this encryption will happen everytime and we do not want that
    else {
        this.password = await bcrypt.hash(this.password, 10) // assigning the password field with the given password after encryption
    }
})

// what this method do is, it will take the user's given password and the existing password in the database and match it
userSchema.methods.isPasswordCorrect = async function(password){
    return await bcrypt.compare(password, this.password)
}

// NOTE: HOW TO JWT TOKEN WORKS 

// the jwt token comprises of three parts the header (containing the algorithm to be used and the type of the token which is the jwt) , the payload (it is a JSON object containing the actual core data referred to as claims (standard and custom claims)), the signature ( it is the thing that the server compares to check if the token is valid or not)

// WORKING -
// the header and the payload and encoded using the algorithm , To generate the final part of the JWT (the Signature), the server takes the encoded header, adds a dot, adds the encoded payload, and passes that entire combination along with your Secret Key through the hashing algorithm specified in the header.
// When everything is assembled, the resulting string looks like this: hhhhhh.pppppp.ssssss.

// HOW THE SERVER DECODES THE TOKEN -
// The Server Decodes: The server splits the incoming token by the dots. It reads the header and payload to see who the user is.The Server Re-Calculates: Using its private Secret Key, the server independently runs the exact same formula again: hashing the received header and payload together.
// The Server Compares: It compares its newly calculated signature against the signature string sent by the client.
// If they match: The server knows the token is authentic and unchanged.
// If they do not match: If a user changes their role from "user" to "admin" in the payload, the server's calculated signature will completely mismatch the token's signature. The server will immediately catch the tampering and throw a 403 Forbidden error

userSchema.methods.generateAccessToken = function (){
    // short lived access token
    // jwt.sign method generates and digitally signs a compact JSON web Token string, it takes the payload as a js object and the secret or private key and some options like : expiresIn, algorithm etc in the form of an object 
    return jwt.sign({
        _id: this._id,
        email: this.email,
        username: this.username,
        fullname: this.fullname
    },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: process.env.ACCESS_TOKEN_EXPIRY },
    )
}

userSchema.methods.generateRefreshToken = function (){
    // short lived access token
    // jwt.sign method generates and digitally signs a compact JSON web Token string, it takes the payload as a js object and the secret or private key and some options like : expiresIn, algorithm etc in the form of an object 
    return jwt.sign({
        _id: this._id
    },
    process.env.REFRESH_TOKEN_SECRET,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRY },
    )
}


export const User = mongoose.model("User", userSchema) // by exporting this model we are not only exporting the model but we will also be able to access the features of mongoDB

// NOTE: we DO NOT have to specify an "_id" or any other kind of specific primary key because whenever a document in generated the mongoDB automatically assigns a unique 12 byte BSON id under the key "_id" to each document 

// mongoose also act as a layer between mongoDB and you to validate the data as well

// it is convention to assign the name of the document as singular and with the first letter capital because in the mongoDB the collection of this document will be named as "users" (all in smallcaps and plural automatically) 

// we are assigning the name "User" to this database model and exporting it under the name "user"

// this mongoose.model creates a constructor named "User" using the Schema that we defined userSchema which contains special properties like the "type" and "required" along with it so when we make an instance using this constructor it has these built-in properties that it will check before assigning the value to it , this is the reason we create a userSchema instead of simply creating a constructor for this job as creating schema has other useful features like this. 

// we are making a database model that builds a "User" using the schema model userSchema like a constructor
// The mongoose.model() method compiles a Mongoose schema into an actionable Model, which acts as a constructor for documents and serves as the primary interface for interacting with a specific MongoDB collection

// NOTE :  we are defining all the methods in the prototype of the userSchema itself so as we export the userSchema the methods in its prototype are also accessible to us

