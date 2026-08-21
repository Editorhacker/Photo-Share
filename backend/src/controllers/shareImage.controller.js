import { db } from "../config/firebase.js";
import {getDriveClientWithTokens} from "../utils/driver.service.js"
import {asyncHandler} from "../utils/asyncHandler.js"
import { ApiError } from "../utils/apiError.js";
import { v4 as uuidv4 } from 'uuid';

const listPublicPhoto = asyncHandler(async (req, res) => {
    const { shareToken } = req.params;
    const { pageToken } = req.query;

    const snap = await db
        .collection('albums')
        .where('shareToken', '==', shareToken)
        .limit(1)
        .get();

    if (snap.empty) {
        throw new ApiError(404, "Invalid or expired link");
    }

    const albumDoc = snap.docs[0];
    const album = albumDoc.data();

    if (album.expiresAt) {
        const now = new Date();
        const expires = album.expiresAt.toDate ? album.expiresAt.toDate() : new Date(album.expiresAt);
        if (now > expires) {
            throw new ApiError(410, "This gallery link has expired.");
        }
    }

    const folderId = album.driveFolderId;
    const ownerId = album.ownerId;

    const userSnap = await db.collection('photographer').doc(ownerId).get();
    const userData = userSnap.data();

    if (!userData?.driveTokens) {
        throw new ApiError(403, "Drive not connected.");
    }

    const drive = await getDriveClientWithTokens(userData.driveTokens);

    const response = await drive.files.list({
        q: `'${folderId}' in parents and trashed = false`,
        fields: "nextPageToken, files(id, name, mimeType)",
        pageSize: 50,
        pageToken: pageToken || undefined,
    });

    const photos = response.data.files.map(f => ({
        fileId: f.id,
        name: f.name,
        mimeType: f.mimeType,
        viewUrl: `/api/v1/share/view/${f.id}?shareToken=${shareToken}`,
    }));

    const expiresAt = album.expiresAt
        ? (album.expiresAt.toDate ? album.expiresAt.toDate() : new Date(album.expiresAt)).toISOString()
        : null;

    return res.json({
        photos,
        nextPageToken: response.data.nextPageToken || null,
        customerName: album.customerName || null,
        expiresAt,
    });
});

async function getOrCreateSelectionFolder(drive, albumId, album) {
    const folderName = `selected-${album.customerName || 'gallery'}-${albumId.slice(0, 8)}`;
    
    const existing = await drive.files.list({
        q: `'${album.driveFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${folderName}' and trashed=false`,
        fields: "files(id, name)",
    });

    if (existing.data.files.length > 0) {
        return existing.data.files[0].id;
    }

    const folder = await drive.files.create({
        requestBody: {
            name: folderName,
            mimeType: "application/vnd.google-apps.folder",
            parents: [album.driveFolderId],
        },
        fields: "id, name",
    });

    return folder.data.id;
}

async function copyFileToSelectionFolder(drive, fileId, selectionFolderId) {
    // Check if file already exists in selection folder to prevent duplicates
    const existing = await drive.files.list({
        q: `'${selectionFolderId}' in parents and name='${fileId}' and trashed=false`,
        fields: "files(id, name)",
    });

    if (existing.data.files.length > 0) {
        return existing.data.files[0]; // Already exists, return existing
    }

    const copied = await drive.files.copy({
        fileId,
        requestBody: {
            parents: [selectionFolderId],
        },
        fields: "id, name",
    });
    return copied.data;
}

async function removeFileFromSelectionFolder(drive, fileId, selectionFolderId) {
    const files = await drive.files.list({
        q: `'${selectionFolderId}' in parents and name='${fileId}' and trashed=false`,
        fields: "files(id, name)",
    });

    for (const file of files.data.files) {
        await drive.files.delete({ fileId: file.id });
    }
}

const streamPublicPhoto = asyncHandler(async (req, res) => {
    const { fileId } = req.params;
    const { shareToken } = req.query;

    if (!shareToken) {
        throw new ApiError(400, "Missing shareToken");
    }

    const snap = await db
        .collection('albums')
        .where('shareToken', '==', shareToken)
        .limit(1)
        .get();

    if (snap.empty) {
        throw new ApiError(404, "Invalid gallery link.");
    }

    const album = snap.docs[0].data();

    // Re-check expiry here too — a stale link shouldn't be able to keep
    // streaming individual photos even if the client already loaded the list
    if (album.expiresAt) {
        const now = new Date();
        const expires = album.expiresAt.toDate ? album.expiresAt.toDate() : new Date(album.expiresAt);
        if (now > expires) {
            throw new ApiError(410, "This gallery link has expired.");
        }
    }

    const ownerId = album.ownerId;
    const userSnap = await db.collection('photographer').doc(ownerId).get();

    if (!userSnap.exists || !userSnap.data().driveTokens) {
        throw new ApiError(403, "Drive not connected.");
    }

    const drive = await getDriveClientWithTokens(userSnap.data().driveTokens);

    const driveRes = await drive.files.get(
        { fileId, alt: "media" },
        { responseType: "stream" }
    );

    res.setHeader("Content-Type", "image/jpeg");
    res.setHeader("Cache-Control", "public, max-age=3600");

    driveRes.data.pipe(res);
});

const getSelectionFolder = asyncHandler(async (req, res) => {
    const { shareToken } = req.params;

    const snap = await db
        .collection('albums')
        .where('shareToken', '==', shareToken)
        .limit(1)
        .get();

    if (snap.empty) {
        throw new ApiError(404, "Invalid or expired link");
    }

    const albumDoc = snap.docs[0];
    const album = albumDoc.data();

    if (album.expiresAt) {
        const now = new Date();
        const expires = album.expiresAt.toDate ? album.expiresAt.toDate() : new Date(album.expiresAt);
        if (now > expires) {
            throw new ApiError(410, "This gallery link has expired.");
        }
    }

    const folderId = album.driveFolderId;
    const ownerId = album.ownerId;

    const userSnap = await db.collection('photographer').doc(ownerId).get();
    const userData = userSnap.data();

    if (!userData?.driveTokens) {
        throw new ApiError(403, "Drive not connected.");
    }

    const drive = await getDriveClientWithTokens(userData.driveTokens);
    const selectionFolderId = await getOrCreateSelectionFolder(drive, albumDoc.id, album);

    return res.json({ selectionFolderId });
});

const selectImage = asyncHandler(async (req, res) => {
    const { shareToken } = req.params;
    const { fileId } = req.body;

    if (!fileId) {
        throw new ApiError(400, "fileId is required");
    }

    const snap = await db
        .collection('albums')
        .where('shareToken', '==', shareToken)
        .limit(1)
        .get();

    if (snap.empty) {
        throw new ApiError(404, "Invalid or expired link");
    }

    const albumDoc = snap.docs[0];
    const album = albumDoc.data();

    if (album.expiresAt) {
        const now = new Date();
        const expires = album.expiresAt.toDate ? album.expiresAt.toDate() : new Date(album.expiresAt);
        if (now > expires) {
            throw new ApiError(410, "This gallery link has expired.");
        }
    }

    const folderId = album.driveFolderId;
    const ownerId = album.ownerId;

    const userSnap = await db.collection('photographer').doc(ownerId).get();
    const userData = userSnap.data();

    if (!userData?.driveTokens) {
        throw new ApiError(403, "Drive not connected.");
    }

    const drive = await getDriveClientWithTokens(userData.driveTokens);
    const selectionFolderId = await getOrCreateSelectionFolder(drive, albumDoc.id, album);

    await copyFileToSelectionFolder(drive, fileId, selectionFolderId);

    return res.json({ success: true, message: "Image added to selection" });
});

const deselectImage = asyncHandler(async (req, res) => {
    const { shareToken } = req.params;
    const { fileId } = req.body;

    if (!fileId) {
        throw new ApiError(400, "fileId is required");
    }

    const snap = await db
        .collection('albums')
        .where('shareToken', '==', shareToken)
        .limit(1)
        .get();

    if (snap.empty) {
        throw new ApiError(404, "Invalid or expired link");
    }

    const albumDoc = snap.docs[0];
    const album = albumDoc.data();

    if (album.expiresAt) {
        const now = new Date();
        const expires = album.expiresAt.toDate ? album.expiresAt.toDate() : new Date(album.expiresAt);
        if (now > expires) {
            throw new ApiError(410, "This gallery link has expired.");
        }
    }

    const ownerId = album.ownerId;

    const userSnap = await db.collection('photographer').doc(ownerId).get();
    const userData = userSnap.data();

    if (!userData?.driveTokens) {
        throw new ApiError(403, "Drive not connected.");
    }

    const drive = await getDriveClientWithTokens(userData.driveTokens);
    const selectionFolderId = await getOrCreateSelectionFolder(drive, albumDoc.id, album);

    await removeFileFromSelectionFolder(drive, fileId, selectionFolderId);

    return res.json({ success: true, message: "Image removed from selection" });
});

export{
    listPublicPhoto,
    streamPublicPhoto,
    getSelectionFolder,
    selectImage,
    deselectImage
}