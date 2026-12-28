// Reading a file for Tessel's file viewer (src/shared/fileKinds.js), and
// PDFs in their own window (Chromium's PDF viewer). Read-only: nothing here
// writes or runs anything.
import fs from 'fs'
import { isAbsolute } from 'path'
import { pathToFileURL } from 'url'
import { fileKind, extOf, IMAGE_MIME, BINARY_MIME, BYTE_KINDS } from '../shared/fileKinds'
import { t } from './i18n'

export const MAX_TEXT_BYTES = 20 * 1024 * 1024
export const MAX_IMAGE_BYTES = 30 * 1024 * 1024

function statFile(file) {
  if (typeof file !== 'string' || !isAbsolute(file)) return { error: t('main.file.notFullPath', 'Not a full file path.') }
  try {
    const st = fs.statSync(file)
    if (!st.isFile()) return { error: t('main.file.notFile', 'This is not a file.') }
    return { st }
  } catch {
    return { error: t('main.file.notFound', 'The file was not found.') }
  }
}

// A NUL byte in the first 8 KB: binary (Orca's test, and git's).
function looksBinary(buf) {
  return buf.subarray(0, 8192).includes(0)
}

// -> { ok, kind, size, text } (text kinds) | { ok, kind: 'image', size, dataUrl }
//    | { ok, kind: 'pdf', size } | { ok: false, error, kind? }
export function readForView(file) {
  const { st, error } = statFile(file)
  if (error) return { ok: false, error }
  const kind = fileKind(file)
  if (kind === 'pdf') return { ok: true, kind, size: st.size }
  // An image, or a file the editor shows in a view of its own (a workbook,
  // a document, slides, audio, video): read whole.
  if (BYTE_KINDS.includes(kind)) {
    if (st.size > MAX_IMAGE_BYTES)
      return { ok: false, kind, error: kind === 'image' ? t('main.file.imageTooLarge', 'This image is too large to show here.') : t('main.file.viewTooLarge', 'This file is too large to show here (over 30 MB).') }
    const mime = IMAGE_MIME[extOf(file)] || BINARY_MIME[extOf(file)]
    const data = fs.readFileSync(file)
    return { ok: true, kind, size: st.size, dataUrl: `data:${mime};base64,${data.toString('base64')}` }
  }
  if (st.size > MAX_TEXT_BYTES) return { ok: false, kind, error: t('main.file.tooLarge', 'This file is too large to show here (over 20 MB).') }
  const buf = fs.readFileSync(file)
  if (looksBinary(buf)) return { ok: false, kind: 'binary', error: t('main.file.binary', 'This is a binary file: Tessel cannot show it.') }
  return { ok: true, kind, size: st.size, text: buf.toString('utf8') }
}

// An image a Markdown file points to (a relative path next to it), as a data
// URL the viewer can show under Tessel's CSP (img-src 'self' data:).
// maxBytes (optional, below MAX_IMAGE_BYTES): a smaller cap, checked before
// anything is read (an image shown inline in a chat).
export function readImageForView(file, { maxBytes } = {}) {
  const kind = fileKind(file)
  if (!BYTE_KINDS.includes(kind)) return { ok: false, error: t('main.file.notImage', 'Not an image.') }
  if (Number.isSafeInteger(maxBytes) && maxBytes > 0 && maxBytes < MAX_IMAGE_BYTES) {
    const { st, error } = statFile(file)
    if (error) return { ok: false, error }
    if (st.size > maxBytes) return { ok: false, kind: 'image', tooLarge: true, error: t('main.file.imageTooLarge', 'This image is too large to show here.') }
  }
  // A PDF for the editor's tab (pdf.js): its bytes, where the file viewer
  // only gets its size (readForView: Chromium's window reads the file itself).
  if (kind === 'pdf') {
    const { st, error } = statFile(file)
    if (error) return { ok: false, error }
    if (st.size > MAX_IMAGE_BYTES) return { ok: false, kind, error: t('main.file.viewTooLarge', 'This file is too large to show here (over 30 MB).') }
    return { ok: true, kind, size: st.size, dataUrl: `data:${BINARY_MIME.pdf};base64,${fs.readFileSync(file).toString('base64')}` }
  }
  return readForView(file)
}

// A PDF in its own window: Chromium's viewer (zoom, search, print). The page
// gets no preload and no Node; it can only show the file.
// opened(win): told of the window (above the others when Tessel is pinned).
export function openPdfWindow(BrowserWindow, file, { icon, opened } = {}) {
  const { error } = statFile(file)
  if (error) return { ok: false, error }
  if (fileKind(file) !== 'pdf') return { ok: false, error: t('main.file.notPdf', 'Not a PDF.') }
  const win = new BrowserWindow({
    width: 900,
    height: 1000,
    title: file.split(/[\\/]/).pop(),
    autoHideMenuBar: true,
    backgroundColor: '#1e1e1e',
    ...(icon ? { icon } : {}),
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, plugins: true }
  })
  const url = pathToFileURL(file).href
  // Only this file: links in the PDF open in the system browser.
  win.webContents.on('will-navigate', (e, to) => {
    if (to !== url) e.preventDefault()
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.loadURL(url)
  if (opened) opened(win)
  return { ok: true }
}
