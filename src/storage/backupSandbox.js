// Separate development entry point. Production storage startup does not
// import the sandbox adapter or restore service.
import { createSandboxSession } from '../services/backup/sandbox.js';
import { createEmptySandbox } from './dexie/backupSandbox.js';

export function createBackupSandboxSession() {
	return createSandboxSession(createEmptySandbox);
}

export { createEmptySandbox };
