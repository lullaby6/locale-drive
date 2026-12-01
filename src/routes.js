import express from 'express';

import { upload } from './middlewares/upload.js';

import {
    hostOnly,
    getHostFolders,
    changeStorage,
    getInfo,
    getStats,
    events,
    openStoragePath,
    getEntries,
    createFolder,
    moveEntries,
    duplicateEntry,
    deleteEntries,
    renameEntry,
    downloadFile,
    downloadZip,
    uploadFiles,
    getClipboard,
    setClipboard,
} from './controllers.js';

export default function routes(app) {
    const api = express.Router();

    api.get('/info', getInfo);
    api.get('/stats', getStats);
    api.get('/events', events);

    // Opens a file explorer window on the server computer: pointless (and intrusive) from a phone.
    api.get('/open', hostOnly, openStoragePath);

    api.get('/entries', getEntries);
    api.post('/folder', createFolder);
    api.post('/move', moveEntries);
    api.post('/duplicate', duplicateEntry);
    api.post('/delete', deleteEntries);
    api.put('/rename', renameEntry);

    api.get('/download', downloadFile);
    api.get('/zip', downloadZip);
    // Submitted as a native form so the browser handles the download (and big selections fit).
    api.post('/zip', express.urlencoded({ extended: true, limit: '2mb' }), downloadZip);
    api.post('/upload', upload.array('file'), uploadFiles);

    // Only from the computer running the server: they reach outside the shared folder.
    api.get('/host/folders', hostOnly, getHostFolders);
    api.put('/host/storage', hostOnly, changeStorage);

    api.get('/clipboard', getClipboard);
    api.put('/clipboard', setClipboard);

    api.use((req, res) => {
        res.status(404).json({ message: 'Not found', code: 'NOT_FOUND' });
    });

    app.use('/api', api);

    return app;
}
