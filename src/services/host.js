import fs from 'fs';
import os from 'os';
import path from 'path';

import { HttpError } from '../utils/http-error.js';
import { storageRoot, setStorageRoot } from '../utils/storage.js';
import { broadcast, notifyChange, watchStorage } from './events.js';
import { saveSettings } from './settings.js';

// System folders nobody wants to share (and that usually can't be read anyway).
const HIDDEN_FOLDERS = /^(\$.*|System Volume Information|lost\+found)$/i;

/** Starting points for the folder browser: the home folder and every drive (or "/" outside Windows). */
function getRoots() {
    const roots = [{ name: os.userInfo().username || 'Home', path: os.homedir(), kind: 'home' }];

    if (process.platform === 'win32') {
        for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
            const drive = `${letter}:\\`;
            if (fs.existsSync(drive)) roots.push({ name: `${letter}:`, path: drive, kind: 'drive' });
        }
    } else {
        roots.push({ name: '/', path: '/', kind: 'drive' });
    }

    return roots;
}

/** Lists the sub-folders of any folder on this computer, to pick a new shared folder. */
export async function listFolders(folderPath) {
    const roots = getRoots();
    const target = folderPath ? path.resolve(folderPath) : storageRoot;

    if (folderPath && !path.isAbsolute(folderPath)) {
        throw new HttpError(400, 'The path must be absolute', 'PATH_NOT_ABSOLUTE');
    }

    let dirents;
    try {
        dirents = await fs.promises.readdir(target, { withFileTypes: true });
    } catch (error) {
        if (error.code === 'ENOENT') throw new HttpError(404, 'Folder not found', 'FOLDER_MISSING', { path: target });
        if (error.code === 'EACCES' || error.code === 'EPERM') {
            throw new HttpError(403, 'No permission to open this folder', 'FOLDER_FORBIDDEN', { path: target });
        }
        throw error;
    }

    const folders = dirents
        .filter(dirent => dirent.isDirectory() && !HIDDEN_FOLDERS.test(dirent.name))
        .map(dirent => ({ name: dirent.name, path: path.join(target, dirent.name) }))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));

    const parent = path.dirname(target);

    return {
        path: target,
        parent: parent === target ? null : parent,
        folders,
        roots,
        current: storageRoot,
    };
}

/**
 * Switches the shared folder while the server runs, remembers it for the next start and tells
 * every connected device (they go back to the root of the new folder).
 */
export async function changeStorage(folderPath, { create = false } = {}) {
    if (typeof folderPath !== 'string' || folderPath.trim() === '') {
        throw new HttpError(400, 'Choose a folder', 'PATH_NOT_ABSOLUTE');
    }
    if (!path.isAbsolute(folderPath.trim())) {
        throw new HttpError(400, 'The path must be absolute', 'PATH_NOT_ABSOLUTE');
    }

    const target = path.resolve(folderPath.trim());

    if (!fs.existsSync(target)) {
        if (!create) throw new HttpError(404, 'Folder not found', 'FOLDER_MISSING', { path: target });
        await fs.promises.mkdir(target, { recursive: true });
    }

    const stats = await fs.promises.stat(target);
    if (!stats.isDirectory()) throw new HttpError(400, 'That path is not a folder', 'NOT_A_FOLDER');

    try {
        await fs.promises.access(target, fs.constants.R_OK | fs.constants.W_OK);
        await fs.promises.readdir(target);
    } catch {
        throw new HttpError(403, 'No permission to use this folder', 'FOLDER_FORBIDDEN', { path: target });
    }

    setStorageRoot(target);
    saveSettings({ storagePath: target });
    watchStorage();

    console.log(`Storage path changed to: ${target}`);

    broadcast('storage', { path: target });
    notifyChange();

    return { path: target };
}
