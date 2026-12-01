import fs from 'fs';
import os from 'os';
import path from 'path';

/**
 * Settings remembered between runs, kept in the user's home folder so they apply however
 * Locale Drive is started (global install, npx, a clone...). Today it only holds the storage
 * folder chosen from the app.
 */
// LOCALE_DRIVE_CONFIG_DIR lets tests (or portable setups) keep the settings somewhere else.
const SETTINGS_DIR = process.env.LOCALE_DRIVE_CONFIG_DIR || path.join(os.homedir(), '.locale-drive');
const SETTINGS_FILE = path.join(SETTINGS_DIR, 'config.json');

export function loadSettings() {
    try {
        return JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
    } catch {
        return {};
    }
}

export function saveSettings(changes) {
    const settings = { ...loadSettings(), ...changes };

    fs.mkdirSync(SETTINGS_DIR, { recursive: true });
    fs.writeFileSync(SETTINGS_FILE, `${JSON.stringify(settings, null, 2)}\n`);

    return settings;
}

export const settingsFile = SETTINGS_FILE;
