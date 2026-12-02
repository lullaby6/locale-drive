// Retakes the screenshots of the website from the real Locale Drive app.
//
//   npm run screenshots
//   npm run screenshots -- --server ../locale-drive   (a local checkout of locale-drive)
//
// 1. Creates a folder with sample files (generated here, nothing personal).
// 2. Starts a Locale Drive server sharing it: the local checkout if there is one next to this repo
//    (../locale-drive), otherwise the latest version from npm.
// 3. Opens the app in Edge or Chrome and saves every view, in English and Spanish, light and dark,
//    to src/assets/screenshots/<view>-<language>-<theme>.png.
//
// The real folder path, LAN address and disk folders never reach the images: the app gets a sample
// path ("C:\Users\you\Documents\Locale Drive"), address (192.168.1.20:24680) and folder list.

import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { chromium } from "playwright-core";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "src", "assets", "screenshots");

const args = process.argv.slice(2);
const option = name => {
	const index = args.indexOf(`--${name}`);
	return index >= 0 ? args[index + 1] : undefined;
};

const SAMPLE_PATH = "C:\\Users\\you\\Documents\\Locale Drive";
const SAMPLE_HOST = "192.168.1.20:24680";
const LANGUAGES = ["en", "es"];
const THEMES = ["light", "dark"];

// ---------------------------------------------------------------------------------------------
// Browser

async function launchBrowser() {
	for (const channel of ["msedge", "chrome", undefined]) {
		try {
			return await chromium.launch({ channel });
		} catch {
			// Try the next one.
		}
	}
	throw new Error("No browser found. Install Microsoft Edge or Google Chrome, or run: npx playwright install chromium");
}

// ---------------------------------------------------------------------------------------------
// Sample files

async function createSampleFolder(browser, folder) {
	fs.rmSync(folder, { recursive: true, force: true });
	const file = name => path.join(folder, name);
	for (const dir of ["Photos/Summer 2026", "Photos/Family", "Videos", "Music", "Documents/Invoices", "Projects/website", "Shared with phone"]) {
		fs.mkdirSync(file(dir), { recursive: true });
	}

	const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });

	// Simple generated "photos": layered SVG landscapes.
	const scenes = [
		["Photos/Mountain lake.jpg", "#7dd3fc", "#1e3a8a", "#0f766e", "#fef3c7"],
		["Photos/Sunset beach.jpg", "#fb923c", "#be185d", "#f59e0b", "#fde68a"],
		["Photos/Forest trail.jpg", "#a7f3d0", "#14532d", "#166534", "#ecfccb"],
		["Photos/Desert dunes.jpg", "#fde68a", "#c2410c", "#ea580c", "#fff7ed"],
		["Photos/Summer 2026/City at night.jpg", "#1e1b4b", "#312e81", "#0f172a", "#fde047"],
		["Photos/Summer 2026/Snowy peaks.jpg", "#e0f2fe", "#475569", "#94a3b8", "#ffffff"],
		["Wallpaper.jpg", "#fb923c", "#be185d", "#f59e0b", "#fde68a"],
	];
	for (const [name, sky, far, near, sun] of scenes) {
		await page.setContent(`<body style="margin:0"><svg width="1200" height="900" viewBox="0 0 1200 900" xmlns="http://www.w3.org/2000/svg">
			<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky}"/><stop offset="1" stop-color="${sun}"/></linearGradient></defs>
			<rect width="1200" height="900" fill="url(#s)"/>
			<circle cx="860" cy="300" r="110" fill="${sun}" opacity=".9"/>
			<path d="M0 620 L220 380 L400 560 L620 300 L860 600 L1040 420 L1200 560 L1200 900 L0 900Z" fill="${far}" opacity=".85"/>
			<path d="M0 760 Q300 620 600 740 T1200 700 L1200 900 L0 900Z" fill="${near}"/>
		</svg></body>`);
		await page.screenshot({ path: file(name), type: "jpeg", quality: 85 });
	}
	await page.setContent(`<body style="margin:0;display:grid;place-items:center;height:100vh;background:linear-gradient(135deg,#6366f1,#ec4899);font:bold 120px system-ui;color:white">Hello!</body>`);
	await page.screenshot({ path: file("Photos/Family/Birthday card.png") });

	await page.setContent(`<body style="font:16px system-ui;padding:48px;color:#222"><h1>Quarterly report</h1><p>Sales grew 18% compared to the previous quarter.</p>
		<table border=1 cellpadding=8 style="border-collapse:collapse"><tr><th>Month</th><th>Revenue</th></tr><tr><td>July</td><td>$12,400</td></tr><tr><td>August</td><td>$13,950</td></tr><tr><td>September</td><td>$15,100</td></tr></table></body>`);
	await page.pdf({ path: file("Documents/Quarterly report.pdf") });
	await page.pdf({ path: file("Documents/Invoices/Invoice 0042.pdf") });
	await page.close();

	fs.writeFileSync(file("Documents/Shopping list.txt"), "- Milk\n- Bread\n- Coffee\n- Apples\n");
	fs.writeFileSync(file("Documents/Trip notes.md"), "# Trip notes\n\n## Day 1\nArrive at the hotel and walk around the old town.\n");
	fs.writeFileSync(file("Projects/website/index.html"), "<!doctype html>\n<h1>Hello world</h1>\n");
	fs.writeFileSync(file("Projects/notes.json"), JSON.stringify({ name: "demo", tasks: ["design", "build", "ship"] }, null, 2));
	fs.writeFileSync(file("Music/playlist.m3u"), "#EXTM3U\n");
	fs.writeFileSync(file("Shared with phone/link.txt"), "https://github.com/lullaby6/locale-drive\n");
	fs.writeFileSync(file("Notes.txt"), "Meeting at 10:00\nBring the slides\n");
	fs.writeFileSync(file("budget.csv"), "Category,Amount\nRent,900\nFood,350\n");
	// Sparse placeholders, so the sizes look real without writing much to disk.
	for (const [name, size] of [["Videos/Holiday clip.mp4", 48], ["Backup 2026.zip", 120]]) {
		const handle = fs.openSync(file(name), "w");
		fs.ftruncateSync(handle, size * 1024 * 1024);
		fs.closeSync(handle);
	}
}

// ---------------------------------------------------------------------------------------------
// Server

function freePort() {
	return new Promise((resolve, reject) => {
		const server = net.createServer();
		server.listen(0, () => {
			const { port } = server.address();
			server.close(() => resolve(port));
		});
		server.on("error", reject);
	});
}

function findServer() {
	const local = path.resolve(root, option("server") ?? "../locale-drive");
	const entry = path.join(local, "src", "index.js");
	if (fs.existsSync(entry)) return { label: path.relative(root, local) || local, command: process.execPath, args: [entry] };
	return { label: "locale-drive@latest (npm)", command: "npx", args: ["-y", "locale-drive@latest"], shell: true };
}

async function startServer(folder) {
	const server = findServer();
	const port = await freePort();
	console.log(`Starting ${server.label} on port ${port}...`);

	const child = spawn(server.command, [...server.args, server.shell ? `"${folder}"` : folder, "--port", String(port), "--no-open"], {
		shell: server.shell,
		stdio: ["ignore", "pipe", "pipe"],
		env: { ...process.env, PORT: String(port) },
	});

	let output = "";
	await new Promise((resolve, reject) => {
		const timeout = setTimeout(() => reject(new Error(`The server didn't start:\n${output}`)), 120_000);
		const onData = data => {
			output += data;
			if (/Server listening on:/.test(output)) {
				clearTimeout(timeout);
				resolve();
			}
		};
		child.stdout.on("data", onData);
		child.stderr.on("data", onData);
		child.on("exit", code => reject(new Error(`The server stopped (exit code ${code}):\n${output}`)));
	});

	// Through npx the server is a child of a shell: on Windows, end the whole process tree.
	const stop = () =>
		new Promise(resolve => {
			child.once("exit", resolve);
			setTimeout(resolve, 5000);
			if (process.platform === "win32") spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { stdio: "ignore" });
			else child.kill();
		});

	return { url: `http://localhost:${port}`, host: `localhost:${port}`, stop };
}

// ---------------------------------------------------------------------------------------------
// Screenshots

function scrubber(folder, host) {
	const folders = [folder, folder.replaceAll("\\", "/")];
	const scrub = value => {
		if (typeof value === "string") {
			let text = value;
			for (const real of folders) text = text.split(real).join(SAMPLE_PATH);
			return text.split(host).join(SAMPLE_HOST).replace(/\b\d{1,3}(\.\d{1,3}){3}:\d+\b/g, SAMPLE_HOST);
		}
		if (Array.isArray(value)) return value.map(scrub);
		if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, scrub(item)]));
		return value;
	};
	return scrub;
}

/** The "Shared folder" dialog lists disk folders: show sample ones instead of the real disk. */
const SAMPLE_FOLDERS = {
	path: "C:\\Users\\you\\Documents",
	parent: "C:\\Users\\you",
	current: SAMPLE_PATH,
	roots: [
		{ kind: "home", name: "you", path: "C:\\Users\\you" },
		{ kind: "drive", name: "C:", path: "C:\\" },
		{ kind: "drive", name: "D:", path: "D:\\" },
	],
	folders: ["Invoices", "Locale Drive", "Music", "Photos 2026", "Projects", "Scans", "Work"].map(name => ({
		name,
		path: `C:\\Users\\you\\Documents\\${name}`,
	})),
};

async function openApp(browser, server, scrub, { theme, language, width, height, phone = false }) {
	const context = await browser.newContext({
		viewport: { width, height },
		deviceScaleFactor: 2,
		isMobile: phone,
		hasTouch: phone,
		locale: language === "es" ? "es-AR" : "en-US",
		colorScheme: theme,
	});
	await context.addInitScript(
		([theme, language]) => {
			localStorage.setItem("theme", theme);
			localStorage.setItem("language", language);
		},
		[theme, language],
	);
	await context.route(/\/api\/host\/folders/, route => route.fulfill({ json: SAMPLE_FOLDERS }));
	await context.route(/\/api\/(info|stats|entries|clipboard)/, async route => {
		const response = await route.fetch();
		await route.fulfill({ response, json: scrub(await response.json()) });
	});

	const page = await context.newPage();
	await page.goto(server.url + "/");
	await page.waitForSelector("[data-entry-path]");
	await page.waitForTimeout(1200);
	return { page, context };
}

const pause = (page, ms = 800) => page.waitForTimeout(ms);

/** Moves the mouse away so no tooltip or hover state ends up in the picture. */
const rest = async page => {
	await page.mouse.move(2, (page.viewportSize()?.height ?? 900) - 2);
	await pause(page, 500);
};

async function setLayout(page, layout, language) {
	const name = layout === "grid" ? (language === "es" ? /cuadr/i : /grid/i) : language === "es" ? /filas|lista/i : /list/i;
	const button = page.getByRole("button", { name }).first();
	if (await button.isVisible().catch(() => false)) await button.click();
	await rest(page);
}

async function takeScreenshots(browser, server, scrub) {
	fs.mkdirSync(outDir, { recursive: true });
	const save = (page, view, language, theme) => page.screenshot({ path: path.join(outDir, `${view}-${language}-${theme}.png`) });

	for (const language of LANGUAGES) {
		for (const theme of THEMES) {
			console.log(`  ${language} · ${theme}`);

			let { page, context } = await openApp(browser, server, scrub, { theme, language, width: 1440, height: 900 });

			// List layout in the shared folder.
			await setLayout(page, "list", language);
			await save(page, "list", language, theme);

			// Change the shared folder (host only).
			await page.getByRole("button", { name: language === "es" ? /carpeta compartida/i : /shared folder/i }).first().click();
			await page.getByText("Photos 2026").waitFor();
			await rest(page);
			await save(page, "storage", language, theme);
			await page.keyboard.press("Escape");
			await pause(page, 400);

			// Grid layout in Photos.
			await setLayout(page, "grid", language);
			await page.locator('[data-entry-path="Photos"]').first().click();
			await pause(page, 1500);
			await rest(page);
			await save(page, "grid", language, theme);

			// Image preview.
			await page.locator('[data-entry-path="Photos/Mountain lake.jpg"]').first().click();
			await pause(page, 1200);
			await save(page, "preview", language, theme);
			await page.keyboard.press("Escape");
			await pause(page, 400);

			// Connect another device (QR code).
			await page.getByRole("button", { name: language === "es" ? /conectar otro/i : /connect another/i }).first().click();
			await pause(page);
			await rest(page);
			await save(page, "qr", language, theme);
			await context.close();

			// Phone.
			({ page, context } = await openApp(browser, server, scrub, { theme, language, width: 390, height: 844, phone: true }));
			await save(page, "mobile", language, theme);
			await context.close();
		}
	}
}

// ---------------------------------------------------------------------------------------------

const folder = path.join(os.tmpdir(), "locale-drive-screenshots", "Locale Drive");
const browser = await launchBrowser();
let server;

try {
	console.log("Creating sample files...");
	await createSampleFolder(browser, folder);

	server = await startServer(folder);

	console.log("Taking screenshots:");
	await takeScreenshots(browser, server, scrubber(folder, server.host));

	console.log(`Done: ${path.relative(root, outDir)}`);
} finally {
	await server?.stop();
	await browser.close();
	fs.rmSync(path.dirname(folder), { recursive: true, force: true });
}
