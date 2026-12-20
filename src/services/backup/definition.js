import { validateMediaRecord, validateGardenMediaRecord, validateTagRecord } from '../../storage/mediaValidation.js';
import { validateCollectionRecord } from '../../storage/collection.js';
import { validateDraftRecord } from '../../storage/draftValidation.js';
import { validateGardenRecord } from '../../storage/gardenValidation.js';
import { validateGardenTypeRecord } from '../../storage/gardenTypeValidation.js';
import { validateListItemRecord } from '../../storage/listItemValidation.js';
import { validateLocationRecord } from '../../storage/locationValidation.js';
import { validateTemplateRecord } from '../../storage/templateValidation.js';
import { validateNoteRecord } from '../../storage/validation.js';
import { validatePortableConfiguration } from './configuration.js';

function dataset(store, validateRecord) {
	return Object.freeze({ store, path: `data/${store}.json`, kind: 'records', validateRecord });
}

export const BACKUP_DEFINITION = Object.freeze({
	application: 'solace-garden',
	formatVersion: 1,
	manifestPath: 'manifest.json',
	manifestRecord: Object.freeze({ store: 'collection', path: 'manifest.json', validateRecord: validateCollectionRecord }),
	payloads: Object.freeze([
		Object.freeze({
			path: 'solace.config.json',
			kind: 'configuration',
			validate: validatePortableConfiguration,
		}),
		dataset('gardens', validateGardenRecord),
		dataset('gardenTemplates', validateTemplateRecord),
		dataset('locations', validateLocationRecord),
		dataset('gardenTypes', validateGardenTypeRecord),
		dataset('notes', validateNoteRecord),
		dataset('listItems', validateListItemRecord),
		dataset('drafts', validateDraftRecord),
		dataset('media', validateMediaRecord),
		dataset('gardenMedia', validateGardenMediaRecord),
		dataset('tags', validateTagRecord),
	]),
});

export const recordDefinitions = Object.freeze([
	...BACKUP_DEFINITION.payloads.filter(({ kind }) => kind === 'records'),
	BACKUP_DEFINITION.manifestRecord,
]);
