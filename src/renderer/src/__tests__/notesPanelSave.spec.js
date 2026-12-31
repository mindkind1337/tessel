import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import NotesPanel from '../components/NotesPanel.vue'

let wrapper
afterEach(() => wrapper && wrapper.unmount())

describe('saving the project notes', () => {
  it('what is typed while it saves stays an unsaved edit', async () => {
    let answer
    const saveNotes = vi.fn(() => new Promise((r) => (answer = r)))
    window.shellApi = { loadNotes: async () => ({ ok: true, path: 'N.md', text: 'old', mtime: 1 }), saveNotes }
    wrapper = mount(NotesPanel, { props: { dir: 'C:\\p' }, global: { provide: { askConfirm: async () => false } } })
    await flushPromises()
    const vm = wrapper.vm.$.setupState
    vm.startEdit()
    vm.draft = 'first'
    const done = vm.save()
    vm.draft = 'first and more'
    vm.save() // a second one waits its turn
    expect(saveNotes).toHaveBeenCalledTimes(1)
    answer({ ok: true, mtime: 2 })
    await done
    expect(saveNotes.mock.calls[0][0].text).toBe('first')
    expect(vm.text).toBe('first')
    expect(vm.dirty).toBe(true)
  })
})
