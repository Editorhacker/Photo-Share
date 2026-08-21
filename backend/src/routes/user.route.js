import {Router} from 'express'
import {verifyJWT} from '../middleware/auth.middleware.js'

const router = Router()

import { loginUser, logoutUser, registerUser } from '../controllers/user.controller.js'

router.route("/register").post(registerUser)

router.route("/login").post(loginUser)

router.route("/logout").post(verifyJWT, logoutUser)
export default router;
