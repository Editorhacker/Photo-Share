import { oauth2Client, SCOPES } from "../config/drive.js";
import { db } from "../config/firebase.js";
import { google } from "googleapis";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/apiError.js";
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import sharp from 'sharp';
import stream from 'stream';


// connet to google drive

const connectDrive = asyncHandler(async (req, res) => {
    try {
        const url = oauth2Client.generateAuthUrl({
            access_type:"offline",
            prompt: "consent",
            scope: SCOPES,
            state: req.user.userId,
            redirect_uri: process.env.GOOGLE_REDIRECT_URI
        })

        res.json({url,
            message:"drive connected "
        })
    } catch (err) {
        res.status(500).json({error: err.message})
    }
})

const driveCallback = asyncHandler(async (req, res) => {
    const { code, state: userId } = req.query;

    if (!userId) {
        throw new ApiError(400, "Missing user id in callback state");
    }
    if (!code) {
        throw new ApiError(400, "Missing authorization code");
    }

    const { tokens } = await oauth2Client.getToken(code);

    if (!tokens.refresh_token) {
        console.warn(`No refresh_token returned for user ${userId}`);
    }

    oauth2Client.setCredentials(tokens);

    await db.collection('photographer').doc(userId).set(
        {
            googleDriveConnected: true,
            driveTokens: tokens,
            driveConnectedAt: new Date(),
        },
        { merge: true }
    );

    return res.redirect(`${process.env.ALLOWED_ORIGINS}/dashboard?drive=connected`);
});

const createFolder = asyncHandler(async (req, res) => {
    const userId = req.user.userId;
    const { folderName } = req.body;

    if (!folderName) {
        throw new ApiError(400, "Folder name is required");
    }

    const snap = await db.collection('photographer').doc(userId).get();

    if (!snap.exists) {
        throw new ApiError(404, "User profile not found.");
    }

    const data = snap.data();

    if (!data.googleDriveConnected || !data.driveTokens?.refresh_token) {
        throw new ApiError(400, "Please connect Google Drive first");
    }

    const oauth2 = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.GOOGLE_REDIRECT_URI
    );
    oauth2.setCredentials(data.driveTokens);

    // Persist auto-refreshed access tokens so we're not silently
    // relying on an expired one next time.
    oauth2.on('tokens', async (newTokens) => {
        if (newTokens.access_token) {
            await db.collection('photographer').doc(userId).update({
                'driveTokens.access_token': newTokens.access_token,
                'driveTokens.expiry_date': newTokens.expiry_date,
            });
        }
    });

    const drive = google.drive({ version: "v3", auth: oauth2 });

    const folder = await drive.files.create({
        requestBody: {
            name: folderName,
            mimeType: "application/vnd.google-apps.folder",
        },
        fields: "id, name",
    });

    return res.status(201).json({
        message: "Folder created successfully",
        folderId: folder.data.id,
    });
});

const listFolder = asyncHandler ( async (req, res ) => {
    const userId = req.user.userId
    const snap = await db.collection('photographer').doc(userId).get();

    if (!snap.exists) {
        throw new ApiError(404, "User profile not found.");
    }

    const data = snap.data();

    if (!data.googleDriveConnected || !data.driveTokens?.refresh_token) {
        throw new ApiError(400, "Please connect Google Drive first");
    }

    const oauth2 = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.GOOGLE_REDIRECT_URI
    );
    oauth2.setCredentials(data.driveTokens);

    // Persist auto-refreshed access tokens so we're not silently
    // relying on an expired one next time.
    oauth2.on('tokens', async (newTokens) => {
        if (newTokens.access_token) {
            await db.collection('photographer').doc(userId).update({
                'driveTokens.access_token': newTokens.access_token,
                'driveTokens.expiry_date': newTokens.expiry_date,
            });
        }
    });

    const drive = google.drive({version: "v3", auth: oauth2})

    const response = await drive.files.list({
        q: "mimeType='application/vnd.google-apps.folder'",
        fields: "files(id, name)"
    })

    res.json({ folders: response.data.files})




})

const deleteFolder = asyncHandler(async (req, res) => {
    const userId = req.user.userId;
    const { folderId } = req.body;

    if (!folderId) {
        throw new ApiError(400, "folderId is required");
    }

    const snap = await db.collection('photographer').doc(userId).get();
    if (!snap.exists) {
        throw new ApiError(404, "User profile not found.");
    }

    const data = snap.data();
    if (!data.googleDriveConnected || !data.driveTokens?.refresh_token) {
        throw new ApiError(400, "Please connect Google Drive first");
    }

    const oauth2 = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.GOOGLE_REDIRECT_URI
    );
    oauth2.setCredentials(data.driveTokens);

    oauth2.on('tokens', async (newTokens) => {
        if (newTokens.access_token) {
            await db.collection('photographer').doc(userId).update({
                'driveTokens.access_token': newTokens.access_token,
                'driveTokens.expiry_date': newTokens.expiry_date,
            });
        }
    });

    const drive = google.drive({ version: "v3", auth: oauth2 });

    await drive.files.delete({ fileId: folderId });

    // Clean up any share album linked to the deleted folder.
    const albums = await db.collection('albums')
        .where("driveFolderId", "==", folderId)
        .where("ownerId", "==", userId)
        .get();

    await Promise.all(albums.docs.map((doc) => db.collection('albums').doc(doc.id).delete()));

    return res.json({ message: "Folder deleted successfully" });
});

const listSelectionFolders = asyncHandler(async (req, res) => {
    const userId = req.user.userId;

    const snap = await db.collection('photographer').doc(userId).get();
    if (!snap.exists) {
        throw new ApiError(404, "User profile not found.");
    }

    const data = snap.data();
    if (!data.googleDriveConnected || !data.driveTokens?.refresh_token) {
        throw new ApiError(400, "Please connect Google Drive first");
    }

    // Get all albums owned by this user
    const albumsSnap = await db.collection('albums')
        .where("ownerId", "==", userId)
        .get();

    if (albumsSnap.empty) {
        return res.json({ selections: [] });
    }

    const oauth2 = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.GOOGLE_REDIRECT_URI
    );
    oauth2.setCredentials(data.driveTokens);

    oauth2.on('tokens', async (newTokens) => {
        if (newTokens.access_token) {
            await db.collection('photographer').doc(userId).update({
                'driveTokens.access_token': newTokens.access_token,
                'driveTokens.expiry_date': newTokens.expiry_date,
            });
        }
    });

    const drive = google.drive({ version: "v3", auth: oauth2 });

    const selections = [];

    for (const albumDoc of albumsSnap.docs) {
        const album = albumDoc.data();
        const albumId = albumDoc.id;

        // Find selection folder in this album's drive folder
        const folderName = `selected-${album.customerName || 'gallery'}-${albumId.slice(0, 8)}`;
        
        const existing = await drive.files.list({
            q: `'${album.driveFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${folderName}' and trashed=false`,
            fields: "files(id, name)",
        });

        if (existing.data.files.length > 0) {
            const selectionFolderId = existing.data.files[0].id;

            // Get images in the selection folder
            const imagesResponse = await drive.files.list({
                q: `'${selectionFolderId}' in parents and mimeType contains 'image/' and trashed = false`,
                fields: "files(id, name, thumbnailLink, webViewLink, size)",
            });

            selections.push({
                albumId,
                albumName: album.customerName || 'Gallery',
                selectionFolderId,
                selectionFolderName: folderName,
                shareToken: album.shareToken,
                expiresAt: album.expiresAt,
                selectedCount: imagesResponse.data.files.length,
                selectedImages: imagesResponse.data.files,
            });
        }
    }

    return res.json({ selections });
});

const listImages = asyncHandler(async (req, res) => {
     const userId = req.user.userId;
    const { folderId } = req.query;

    if (!folderId) {
        throw new ApiError(400, "folderId is required");
    }

    const snap = await db.collection('photographer').doc(userId).get();
    if (!snap.exists) {
        throw new ApiError(404, "User profile not found.");
    }

    const data = snap.data();
    if (!data.googleDriveConnected || !data.driveTokens?.refresh_token) {
        throw new ApiError(400, "Please connect Google Drive first");
    }

    const oauth2 = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.GOOGLE_REDIRECT_URI
    );
    oauth2.setCredentials(data.driveTokens);

    oauth2.on('tokens', async (newTokens) => {
        if (newTokens.access_token) {
            await db.collection('photographer').doc(userId).update({
                'driveTokens.access_token': newTokens.access_token,
                'driveTokens.expiry_date': newTokens.expiry_date,
            });
        }
    });

    const drive = google.drive({ version: "v3", auth: oauth2 });

    const response = await drive.files.list({
        q: `'${folderId}' in parents and mimeType contains 'image/' and trashed = false`,
        fields: "files(id, name, thumbnailLink, webViewLink)",
    });

    return res.json({ images: response.data.files });
});

const uploadImage = asyncHandler(async (req, res) => {
    const userId = req.user.userId;
    const { folderId } = req.body;
    const quality = parseInt(process.env.IMAGE_COMPRESSION_QUALITY) || 75;

    if (!req.file) {
        throw new ApiError(400, "No image file provided");
    }

    try {
        const snap = await db.collection('photographer').doc(userId).get();
        if (!snap.exists) {
            throw new ApiError(404, "User profile not found.");
        }

        const data = snap.data();
        if (!data.googleDriveConnected || !data.driveTokens) {
            throw new ApiError(400, "Please connect Google Drive first");
        }

        const oauth2 = new google.auth.OAuth2(
            process.env.GOOGLE_CLIENT_ID,
            process.env.GOOGLE_CLIENT_SECRET,
            process.env.GOOGLE_REDIRECT_URI
        );
        oauth2.setCredentials(data.driveTokens);

        const drive = google.drive({ version: "v3", auth: oauth2 });

        let uploadBuffer;
        let mimeType;
        let fileName;

        try {
            // toBuffer() is Promise-based — a decode failure becomes a
            // normal rejection your try/catch actually catches, instead
            // of an unhandled stream 'error' event that crashes the process.
            uploadBuffer = await sharp(req.file.path, { failOn: 'none' })
                .rotate()
                .jpeg({ quality, mozjpeg: true })
                .toBuffer();

            mimeType = 'image/jpeg';
            fileName = req.file.originalname.replace(/\.[^/.]+$/, '') + '.jpg';
        } catch (compressionErr) {
            // Compression failed — don't fail the whole upload.
            // Fall back to uploading the original file untouched.
            console.error(
                `Compression failed for ${req.file.originalname}, uploading original:`,
                compressionErr.message
            );
            uploadBuffer = fs.readFileSync(req.file.path);
            mimeType = req.file.mimetype;
            fileName = req.file.originalname;
        }

        const bufferStream = new stream.PassThrough();
        bufferStream.end(uploadBuffer);

        const uploadedFile = await drive.files.create({
            requestBody: {
                name: fileName,
                ...(folderId && { parents: [folderId] }),
            },
            media: {
                mimeType,
                body: bufferStream,
            },
            fields: "id, name, webViewLink, size",
        });

        return res.status(201).json({
            message: "Image uploaded successfully",
            file: {
                id: uploadedFile.data.id,
                name: uploadedFile.data.name,
                webViewLink: uploadedFile.data.webViewLink,
                sizeBytes: uploadedFile.data.size,
            },
        });
    } finally {
        if (req.file?.path) {
            fs.unlink(req.file.path, (err) => {
                if (err) console.error("Failed to delete temp file:", req.file.path, err);
            });
        }
    }
});
const streamImage = asyncHandler(async (req, res) => {
    const userId = req.user.userId;
    const { fileId } = req.params; // route: GET /stream/:fileId

    if (!fileId) {
        throw new ApiError(400, "fileId is required");
    }

    const snap = await db.collection('photographer').doc(userId).get();
    if (!snap.exists) {
        throw new ApiError(404, "User profile not found.");
    }

    const data = snap.data();
    if (!data.googleDriveConnected || !data.driveTokens?.refresh_token) {
        throw new ApiError(400, "Please connect Google Drive first");
    }

    const oauth2 = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        process.env.GOOGLE_REDIRECT_URI
    );
    oauth2.setCredentials(data.driveTokens);

    const drive = google.drive({ version: "v3", auth: oauth2 });

    const driveRes = await drive.files.get(
        { fileId, alt: "media" },
        { responseType: "stream" }
    );

    res.setHeader("Content-Type", "image/jpeg");
    driveRes.data.pipe(res);
});

const shareFolder = asyncHandler (async (req, res) => {
    try {
        const userId = req.user.userId
        const {folderId, days, customerName} = req.body
    
        if (!folderId) {
            throw new ApiError(400,"Folder Id not found ")
        }
    
        let expiresAt = null;
        if (days && parseInt(days) > 0 ) {
            const date = new Date();
             date. setDate(date.getDate() + parseInt(days));
             expiresAt= date;
        }
    
        const snapshot = await db.collection('albums')
        .where("driveFolderId", "==", folderId)
        .where("ownerId", "==", userId)
        .limit(1)
        .get();
    
    
        if (!snapshot.empty) {
            const doc = snapshot.docs[0];
            const data = doc.data();
    
            if (expiresAt) {
                await db.collection("albums").doc(doc.id).update({expiresAt})
            }
            if (customerName) {
                await db.collection("albums").doc(doc.id).update({customerName})
            }
            return res.json({shareToken: data.shareToken})
        }
    
        const shareToken = uuidv4();
        await db.collection('albums').add({
            driveFolderId: folderId,
            ownerId: userId,
            shareToken: shareToken,
            customerName: customerName || null,
            expiresAt: expiresAt,
            createdAt: new Date()
        })
        res.json({ shareToken})
    } catch (err) {
        console.error("share folder error: ", err);
        // throw new ApiError(500, "Failed to share folder. ")
        res.status(500).json({ error: "Failed to share folder" });
    }

})

export
{
    connectDrive,
    driveCallback,
    createFolder,
    listFolder,
    listImages,
    deleteFolder,
    uploadImage,
    streamImage,
    shareFolder,
    listSelectionFolders
}