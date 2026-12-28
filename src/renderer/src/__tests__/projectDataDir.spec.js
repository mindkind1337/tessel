import { describe, expect, it } from 'vitest'
import { localDataDir } from '../projectDataDir'

const agent = (more = {}) => ({ kind: 'agent', startDir: 'C:\\Users\\me', ...more })

describe('localDataDir', () => {
  it('is the project folder when there is one', () => {
    expect(localDataDir({ cwd: 'D:\\game' }, [agent()])).toBe('D:\\game')
  })
  it('is where the agents started in a project without a folder, so its team has a place', () => {
    expect(localDataDir({ cwd: null }, [{ kind: 'shell', startDir: 'D:\\shell' }, agent(), agent({ startDir: 'D:\\other' })])).toBe('C:\\Users\\me')
    expect(localDataDir({ cwd: null }, [agent({ kind: 'chat' })])).toBe('C:\\Users\\me')
  })
  it('is nothing without an agent, or when none has started yet', () => {
    expect(localDataDir({ cwd: null }, [])).toBe(null)
    expect(localDataDir({ cwd: null }, [{ kind: 'shell', startDir: 'C:\\Users\\me' }, agent({ startDir: null })])).toBe(null)
    expect(localDataDir(null)).toBe(null)
  })
  it('never takes a folder of another computer', () => {
    expect(localDataDir({ cwd: null, liveShare: { role: 'guest' } }, [agent()])).toBe(null)
    expect(localDataDir({ cwd: null }, [agent({ remoteHostId: 'h1' })])).toBe(null)
  })
})
