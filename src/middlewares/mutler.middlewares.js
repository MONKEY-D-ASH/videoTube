import multer from "multer";

// this disk storage engine gives you full control on storing files on the disk and also the name under which they are stored
// cb stands for callback
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "./public/temp") // where do i want to store the file 
  },
  filename: function (req, file, cb) {
    cb(null, file.originalname) 
  }
}) 

export const upload = multer({
  storage
})
