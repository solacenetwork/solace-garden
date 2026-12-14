import { createStagingService } from '../services/backup/staging.js';
import { createStagingAdapter } from './dexie/backupStaging.js';

export function createBackupStaging({ dependencies, ...options } = {}) {
	return createStagingService(createStagingAdapter(dependencies), options);
}
