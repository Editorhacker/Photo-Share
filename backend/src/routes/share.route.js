import { Router } from "express";
import {listPublicPhoto, streamPublicPhoto, getSelectionFolder, selectImage, deselectImage} from '../controllers/shareImage.controller.js'

const router = Router();

router.route('/:shareToken/photos').get(listPublicPhoto)
router.route('/:shareToken/selection-folder').get(getSelectionFolder)
router.route('/:shareToken/select').post(selectImage)
router.route('/:shareToken/deselect').post(deselectImage)

router.route('/view/:fileId').get(streamPublicPhoto)

export default router