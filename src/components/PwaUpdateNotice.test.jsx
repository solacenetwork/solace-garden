import { beforeEach, expect, it, vi } from 'vitest';
import { createOperationGuard } from '../services/operationGuard.js';
import { PwaUpdateNotice } from './PwaUpdateNotice.jsx';

const hooks = vi.hoisted(() => ({}));
vi.mock('../services/operationGuard.js', async importOriginal => ({
	...await importOriginal(),
	get operationGuard() { return hooks.guard; },
}));
vi.mock('virtual:pwa-register', () => ({
	registerSW({ onNeedRefresh }) {
		hooks.detect = onNeedRefresh;
		return hooks.activate;
	},
}));
vi.mock('preact/hooks', () => ({
	useRef: () => hooks.ref,
	useState(initial) {
		const index = hooks.index++;
		hooks.state[index] ??= initial;
		return [hooks.state[index], next => {
			hooks.state[index] = typeof next === 'function' ? next(hooks.state[index]) : next;
		}];
	},
	useEffect(effect, deps) {
		if (deps.length || !hooks.detect) effect();
	},
}));

function render() {
	hooks.index = 0;
	return PwaUpdateNotice();
}

function actions() {
	const [later, update] = render().props.children[1].props.children;
	return { later: later.props, update: update.props };
}

beforeEach(() => {
	hooks.guard = createOperationGuard();
	hooks.activate = vi.fn();
	hooks.state = [];
	hooks.ref = {};
	hooks.detect = null;
	expect(render()).toBeNull();
});

it('defers detection until backup finishes and still requires consent', () => {
	const finish = hooks.guard.beginBackup();
	hooks.detect();
	expect(render()).toBeNull();
	finish();
	render();
	expect(actions().update.disabled).toBe(false);
	expect(hooks.activate).not.toHaveBeenCalled();
});

it('keeps Later available and rejects a stale Update now handler during backup', async () => {
	hooks.detect();
	const stale = actions().update;
	const finish = hooks.guard.beginBackup();
	hooks.detect();
	expect(actions().update.disabled).toBe(true);
	expect(actions().later.disabled).toBe(false);
	expect(JSON.stringify(render().props.children)).toContain('finish before updating');
	await stale.onClick();
	expect(hooks.activate).not.toHaveBeenCalled();
	actions().later.onClick();
	finish();
	expect(render()).toBeNull();
});

it('blocks backup immediately, releases on failure and holds through pending reload', async () => {
	const error = vi.spyOn(console, 'error').mockImplementation(() => {});
	try {
		hooks.detect();
		hooks.activate.mockRejectedValueOnce(new Error('failed'));
		const attempt = actions().update.onClick();
		expect(hooks.guard.beginBackup()).toBeNull();
		await attempt;
		expect(actions().update.disabled).toBe(false);
		const retry = actions().update.onClick;
		await retry();
		await retry();
		expect(hooks.activate).toHaveBeenCalledTimes(2);
		expect(hooks.activate).toHaveBeenLastCalledWith(true);
		expect(hooks.guard.beginBackup()).toBeNull();
		expect(actions().later.disabled).toBe(true);
	} finally {
		error.mockRestore();
	}
});
