import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
const app = express()


app.use(cors({
    origin: process.env.ALLOWED_ORIGINS,
    credentials:true
}))

app.use(express.json({limit:"20kb"}))
app.use(express.urlencoded({extended:true, limit:'20kb'}))
app.use(express.static('public'))
app.use(cookieParser())


import userRouter from './routes/user.route.js'
import driveRouter from './routes/drive.route.js'
import shareImageRouter from './routes/share.route.js'
import healthRouter from './routes/health.route.js'

app.use("/api/v1/users", userRouter)
app.use("/api/v1/drive", driveRouter)
app.use("/api/v1/share", shareImageRouter)
app.use("/api/v1/health", healthRouter)
app.get("/health", healthRouter)

app.use((err, req,res, next) => {
    res.status(err.statusCode || 500)
    .json({
        success: false,
        message: err.message,
        error : err.error || [],
    });
})
export {app}