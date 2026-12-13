/**
 * Boots the real Electron shell with the real preload, presses Settings > Copy board as image,
 * then reads the OS clipboard back from the main process. Linux here, but the same code path
 * Windows runs: nativeImage + clipboard.writeImage.
 */
const { app, BrowserWindow, clipboard, nativeImage } = require('electron');
const path = require('node:path');

const result = { steps: [] };
app.disableHardwareAcceleration();
const log = (label, value) => console.log('STEP ' + label + ' ' + JSON.stringify(value));
setTimeout(() => { console.log('TIMEOUT ' + JSON.stringify(result)); app.exit(2); }, 25000);

app.whenReady().then(async () => {
    log('ready', process.versions.electron);
    const window = new BrowserWindow({
        width: 1280, height: 820, show: false,
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            preload: path.join(__dirname, '..', 'desktop', 'preload.js'),
        },
    });
    const errors = [];
    window.webContents.on('console-message', (_e, level, message) => { if (level >= 2) errors.push(message); });
    window.webContents.on('render-process-gone', (_e, details) => errors.push('gone: ' + details.reason));
    log('window', 'created');
    await window.loadFile(path.join(__dirname, '..', 'desktop', 'dist', 'index.html'), { query: { demo: '1' } });
    log('loaded', 'ok');
    await new Promise((r) => setTimeout(r, 2500));

    result.bridge = await window.webContents.executeJavaScript('typeof window.wbDesktop === "object" && typeof window.wbDesktop.copyImage === "function"');
    result.objects = await window.webContents.executeJavaScript('window.__wb ? window.__wb.doc.objects.length : -1');

    clipboard.clear();
    result.clipboardBefore = clipboard.readImage().isEmpty();

    const clicked = await window.webContents.executeJavaScript(`(() => {
        const settings = document.querySelector('[title="Settings"]');
        if (!settings) return 'no settings button';
        settings.click();
        const item = [...document.querySelectorAll('.wb-popover .wb-menu-item')].find((el) => el.textContent.trim() === 'Copy board as image');
        if (!item) return 'no menu item';
        item.click();
        return 'clicked';
    })()`);
    result.steps.push(clicked);
    await new Promise((r) => setTimeout(r, 2500));

    const image = clipboard.readImage();
    result.clipboardAfter = { empty: image.isEmpty(), size: image.getSize() };
    result.toast = await window.webContents.executeJavaScript('(document.querySelector(".wb-toast") || {}).textContent || ""');
    result.errors = errors;
    log('done', result);
    console.log(JSON.stringify(result));
    app.quit();
});
