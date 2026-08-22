import { db } from "../config/firebase.js";
import { getDriveClientWithTokens } from "../utils/driver.service.js"
import { asyncHandler } from "../utils/asyncHandler.js"
import { ApiError } from "../utils/apiError.js";

const SELECTION_TXT_NAME = "selected-images.txt";

function parseExpiry(album) {
    return album.expiresAt
        ? (album.expiresAt.toDate ? album.expiresAt.toDate() : new Date(album.expiresAt))
        : null;
}

async function getAlbumByToken(shareToken) {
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

    const expires = parseExpiry(album);
    if (expires && new Date() > expires) {
        throw new ApiError(410, "This gallery link has expired.");
    }

    return { albumDoc, album };
}

async function getDriveForAlbum(album) {
    const userSnap = await db.collection('photographer').doc(album.ownerId).get();
    const userData = userSnap.data();

    if (!userData?.driveTokens) {
        throw new ApiError(403, "Drive not connected.");
    }

    return getDriveClientWithTokens(userData.driveTokens);
}

const listPublicPhoto = asyncHandler(async (req, res) => {
    const { shareToken } = req.params;
    const { pageToken } = req.query;

    const { album } = await getAlbumByToken(shareToken);
    const drive = await getDriveForAlbum(album);

    const response = await drive.files.list({
        q: `'${album.driveFolderId}' in parents and trashed = false`,
        fields: "nextPageToken, files(id, name, mimeType)",
        pageSize: 50,
        pageToken: pageToken || undefined,
    });

    const photos = response.data.files
        .filter(f => f.mimeType && f.mimeType.startsWith('image/'))
        .map(f => ({
            fileId: f.id,
            name: f.name,
            mimeType: f.mimeType,
            viewUrl: `/api/v1/share/view/${f.id}?shareToken=${shareToken}`,
        }));

    const expires = parseExpiry(album);

    return res.json({
        photos,
        nextPageToken: response.data.nextPageToken || null,
        customerName: album.customerName || null,
        expiresAt: expires ? expires.toISOString() : null,
    });
});

// Creates exactly ONE folder per album for the lifetime of the album.
// It lives in the photographer's Drive ROOT — never inside the shared
// album folder — so the client can never see or inherit access to it.
async function getOrCreateSelectionFolder(drive, albumDoc, album) {
    // 1) Fast path: cached in Firestore and still exists in Drive
    if (album.selectionFolderId) {
        try {
            await drive.files.get({ fileId: album.selectionFolderId, fields: "id" });
            return album.selectionFolderId;
        } catch {
            // Folder was deleted manually; fall through and recreate.
        }
    }

    // 2) Safety lookup by name at Drive root (in case Firestore was reset)
    const folderName = `selected-${album.customerName || 'gallery'}-${albumDoc.id.slice(0, 8)}`;
    const existing = await drive.files.list({
        q: `'root' in parents and mimeType='application/vnd.google-apps.folder' and name='${folderName}' and trashed=false`,
        fields: "files(id, name)",
        pageSize: 1,
    });

    let folderId;

    if (existing.data.files.length > 0) {
        folderId = existing.data.files[0].id;
    } else {
        // parent omitted => created at Drive root (photographer-only visibility)
        const folder = await drive.files.create({
            requestBody: {
                name: folderName,
                mimeType: "application/vnd.google-apps.folder",
            },
            fields: "id, name",
        });
        folderId = folder.data.id;
    }

    // 3) Persist so we never create another one again
    await db.collection('albums').doc(albumDoc.id).update({
        selectionFolderId: folderId,
    });

    return folderId;
}

async function findSelectionTxtFileId(drive, selectionFolderId) {
    const res = await drive.files.list({
        q: `'${selectionFolderId}' in parents and name='${SELECTION_TXT_NAME}' and trashed=false`,
        fields: "files(id, name)",
        pageSize: 1,
    });
    return res.data.files[0]?.id || null;
}

async function readSelectedNames(drive, selectionFolderId) {
    const fileId = await findSelectionTxtFileId(drive, selectionFolderId);
    if (!fileId) return [];

    try {
        const res = await drive.files.get(
            { fileId, alt: "media" },
            { responseType: "text" }
        );
        const content = typeof res.data === 'string' ? res.data : String(res.data || '');
        return content.split('\n').map(line => line.trim()).filter(Boolean);
    } catch {
        return [];
    }
}

async function writeSelectedNames(drive, selectionFolderId, existingTxtId, names) {
    const content = names.join("\n");

    if (existingTxtId) {
        if (names.length === 0) {
            // Nothing left selected -> remove the txt entirely
            await drive.files.delete({ fileId: existingTxtId });
            return null;
        }
        await drive.files.update({
            fileId: existingTxtId,
            media: { mimeType: "text/plain", body: content },
        });
        return existingTxtId;
    }

    const created = await drive.files.create({
        requestBody: {
            name: SELECTION_TXT_NAME,
            parents: [selectionFolderId],
            mimeType: "text/plain",
        },
        media: { mimeType: "text/plain", body: content },
        fields: "id",
    });
    return created.data.id;
}

const streamPublicPhoto = asyncHandler(async (req, res) => {
    const { fileId } = req.params;
    const { shareToken } = req.query;

    if (!shareToken) {
        throw new ApiError(400, "Missing shareToken");
    }

    const { album } = await getAlbumByToken(shareToken);
    const drive = await getDriveForAlbum(album);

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

    const { albumDoc, album } = await getAlbumByToken(shareToken);
    const drive = await getDriveForAlbum(album);

    const selectionFolderId = await getOrCreateSelectionFolder(drive, albumDoc, album);
    const selectedImages = await readSelectedNames(drive, selectionFolderId);

    return res.json({ selectionFolderId, selectedImages });
});

const selectImage = asyncHandler(async (req, res) => {
    const { shareToken } = req.params;
    const { fileId, fileName } = req.body;

    if (!fileId) {
        throw new ApiError(400, "fileId is required");
    }

    const { albumDoc, album } = await getAlbumByToken(shareToken);
    const drive = await getDriveForAlbum(album);

    const selectionFolderId = await getOrCreateSelectionFolder(drive, albumDoc, album);
    const txtFileId = await findSelectionTxtFileId(drive, selectionFolderId);
    const names = await readSelectedNames(drive, selectionFolderId);

    if (!names.includes(fileName)) {
        names.push(fileName);
        await writeSelectedNames(drive, selectionFolderId, txtFileId, names);
    }

    return res.json({
        success: true,
        message: "Image added to selection",
        selectedImages: names,
    });
});

const deselectImage = asyncHandler(async (req, res) => {
    const { shareToken } = req.params;
    const { fileName } = req.body;

    if (!fileName) {
        throw new ApiError(400, "fileName is required");
    }

    const { albumDoc, album } = await getAlbumByToken(shareToken);
    const drive = await getDriveForAlbum(album);

    const selectionFolderId = await getOrCreateSelectionFolder(drive, albumDoc, album);
    const txtFileId = await findSelectionTxtFileId(drive, selectionFolderId);
    const names = (await readSelectedNames(drive, selectionFolderId))
        .filter(name => name !== fileName);

    await writeSelectedNames(drive, selectionFolderId, txtFileId, names);

    return res.json({
        success: true,
        message: "Image removed from selection",
        selectedImages: names,
    });
});

export {
    listPublicPhoto,
    streamPublicPhoto,
    getSelectionFolder,
    selectImage,
    deselectImage
}
