// Windows' own programs by their full path. A bare name ("powershell.exe") is
// looked for in the folder the program starts in before Windows' own: started
// in a project's folder, a powershell.exe that project holds would run.
import { join } from 'path'

const systemRoot = () => process.env.SystemRoot || process.env.windir || 'C:\\Windows'

export const windowsPowerShell = () => join(systemRoot(), 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
