// @vitest-environment jsdom
// A PDF tab given another file, or closed: the document open is ended through
// pdf.js's loading task (a document has no destroy() in pdf.js 6: calling it
// threw, and the second PDF never loaded), and the new file loads.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'

const tasks = []
let hold = null
vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: vi.fn(({ data }) => {
    const task = { destroy: vi.fn(async () => {}), data }
    // As pdf.js 6: the document has loadingTask, and no destroy().
    const doc = { numPages: 2, loadingTask: task, getPage: async () => ({ getViewport: () => ({ width: 100, height: 200 }), render: () => ({ promise: Promise.resolve() }) }) }
    task.promise = hold ? hold.then(() => doc) : Promise.resolve(doc)
    tasks.push(task)
    return task
  })
}))
vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({ default: 'worker.js' }))
vi.mock('../office/bytes', () => ({ loadBytes: vi.fn(async (file) => ({ bytes: file })) }))

import PdfView from '../components/PdfView.vue'

class Obs {
  observe() {}
  disconnect() {}
}

describe('PdfView: another file, the tab closed', () => {
  beforeEach(() => {
    tasks.length = 0
    hold = null
    globalThis.IntersectionObserver = Obs
    globalThis.ResizeObserver = Obs
  })

  it('a second file ends the first document and loads', async () => {
    const w = mount(PdfView, { props: { file: 'a.pdf' } })
    await flushPromises()
    expect(w.findAll('canvas.pdf-page')).toHaveLength(2)
    await w.setProps({ file: 'b.pdf' })
    await flushPromises()
    expect(tasks).toHaveLength(2)
    expect(tasks[0].destroy).toHaveBeenCalledTimes(1)
    expect(tasks[1].data).toBe('b.pdf')
    expect(tasks[1].destroy).not.toHaveBeenCalled()
    expect(w.find('.fview-note.error').exists()).toBe(false)
    expect(w.findAll('canvas.pdf-page')).toHaveLength(2)
    w.unmount()
    expect(tasks[1].destroy).toHaveBeenCalledTimes(1)
  })

  it('a file changed while the first is still read: the first read is ended, only the second shows', async () => {
    let release
    hold = new Promise((r) => (release = r))
    const w = mount(PdfView, { props: { file: 'a.pdf' } })
    await flushPromises()
    expect(tasks).toHaveLength(1)
    hold = null
    await w.setProps({ file: 'b.pdf' })
    await flushPromises()
    expect(tasks[0].destroy).toHaveBeenCalled()
    release()
    await flushPromises()
    expect(tasks[1].destroy).not.toHaveBeenCalled()
    expect(w.find('.fview-note.error').exists()).toBe(false)
    expect(w.findAll('canvas.pdf-page')).toHaveLength(2)
    w.unmount()
  })

  it('closed while its file is still read: that read is ended, nothing thrown', async () => {
    hold = new Promise(() => {})
    const w = mount(PdfView, { props: { file: 'a.pdf' } })
    await flushPromises()
    expect(() => w.unmount()).not.toThrow()
    expect(tasks[0].destroy).toHaveBeenCalledTimes(1)
  })
})
