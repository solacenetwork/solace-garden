// Separate sandbox entry point for the backup page and development bench.
import { createSandboxSession } from '../services/backup/sandbox.js';
import { createEmptySandbox } from './dexie/backupSandbox.js';

export function createBackupSandboxSession() {
	return createSandboxSession(createEmptySandbox);
}

export { createEmptySandbox };
