import { Router } from "express";
import { verifyJWT } from "../middleware/auth.middleware.js";
import { connectDrive, createFolder, deleteFolder, driveCallback, listFolder, listImages, shareFolder, streamImage, uploadImage, listSelectionFolders } from "../controllers/drive.controller.js";
import { upload } from "../middleware/multer.middleware.js";

const router = Router()

router.route("/connect").get(verifyJWT, connectDrive)
router.route("/callback").get(driveCallback)

router.route("/createfolder").post(verifyJWT, createFolder)
router.route("/shareFolder").post(verifyJWT, shareFolder)
router.route("/deleteFolder").delete(verifyJWT, deleteFolder)

router.route("/listFoler").get(verifyJWT, listFolder)
router.route("/listImage").get(verifyJWT,listImages)
router.route("/listSelections").get(verifyJWT, listSelectionFolders)

router.route("/uploadImage").post(verifyJWT, upload.single("image"),uploadImage)

router.route("/image/:fileId").get(verifyJWT, streamImage)
export default router