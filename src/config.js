import yargs from "yargs";
import { hideBin } from "yargs/helpers";

import fs from "fs";

import { loadSettings } from "./services/settings.js";

export const DEFAULT_PORT = 24680;

const argv = yargs(hideBin(process.argv))
    .command('$0 [storage]', 'Server start', (yargs) => {
        yargs.positional('storage', {
            describe: 'Storage path. Without it, the folder last chosen in the app is used',
            type: 'string',
            defaultDescription: 'last folder chosen in the app, or --default-storage',
        })
    })
    .option('default-storage', {
        type: 'string',
        description: 'Folder shared when no path is given and none was chosen in the app (or it is gone)',
        defaultDescription: './storage',
    })
    .option('port', {
        alias: 'p',
        type: 'number',
        description: 'Server port (also read from the PORT environment variable). Without either, the next free port is used if the default one is taken',
        defaultDescription: String(DEFAULT_PORT),
    })
    .option('max-upload', {
        alias: 'm',
        type: 'number',
        description: 'Max size per uploaded file in MB (0 = unlimited)',
        default: 0,
    })
    .option('open', {
        type: 'boolean',
        description: 'Open the browser on start (use --no-open to disable)',
        default: true,
    })
    .help()
    .argv;

/** The PORT environment variable (set by .env in `npm run dev`, or by the shell). */
const envPort = process.env.PORT && Number.isInteger(Number(process.env.PORT)) ? Number(process.env.PORT) : undefined;

/** --port, then PORT, then the default. The default is uncommon on purpose (not 3000, 5173, 8080...). */
const port = argv.port ?? envPort ?? DEFAULT_PORT;

/**
 * A port given with --port or PORT is used as is: if it's taken the server stops instead of
 * picking another (the dev proxy, for one, expects that exact port).
 */
const portIsExplicit = argv.port !== undefined || envPort !== undefined;

/**
 * Which folder to share, in order: the one passed on the command line, the one last chosen
 * from the app (saved in ~/.locale-drive/config.json), or the default one: --default-storage
 * (the desktop app passes Documents\Locale Drive) or ./storage.
 */
const savedPath = loadSettings().storagePath;

// A saved folder that's gone (e.g. an unplugged USB drive) is not recreated: fall back to the default one.
const savedStoragePathMissing = argv.storage === undefined && Boolean(savedPath) && !fs.existsSync(savedPath);
const savedStoragePath = savedStoragePathMissing ? undefined : savedPath;

const storagePath = argv.storage ?? savedStoragePath ?? argv.defaultStorage ?? './storage';
const storageSource = argv.storage !== undefined ? 'command line' : savedStoragePath ? 'saved' : 'default';

const maxUploadBytes = argv.maxUpload > 0 ? Math.floor(argv.maxUpload * 1024 * 1024) : 0;

const openBrowser = argv.open;

/** Filled in once the server is listening: the port actually in use (it may differ from `port`). */
const runtime = { port };

export { port, portIsExplicit, runtime, storagePath, storageSource, savedPath, savedStoragePathMissing, maxUploadBytes, openBrowser };
