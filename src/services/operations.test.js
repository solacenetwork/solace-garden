import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it } from 'vitest';
import { createOperationService } from './operations.js';

it('isolates concurrent owners and ignores stale updates after completion and removal', () => {
	const service = createOperationService();
	const first = service.start('import');
	const second = service.start('import', { cancellable: true });
	expect(first.id).not.toBe(second.id);
	expect(service.remove(first.id)).toBe(false);
	expect(service.requestCancellation(first.id)).toBe(false);
	expect(first.update({ id: second.id, status: 'failed', completed: 1, total: 2 })).toBe(true);
	expect(first.awaitReview()).toBe(true);
	expect(first.complete()).toBe(false);
	expect(first.update({ completed: 2 })).toBe(false);
	expect(service.state.value[0]).toMatchObject({ id: first.id, status: 'awaiting-review', completed: 1 });
	expect(first.resume()).toBe(true);
	expect(first.update({ completed: 2 })).toBe(true);
	expect(first.complete()).toBe(true);
	expect(first.fail()).toBe(false);
	expect(first.update({ phase: 'late' })).toBe(false);
	expect(service.state.value[0]).toMatchObject({ status: 'completed', completed: 2, total: 2 });
	expect(service.remove(first.id)).toBe(true);
	const third = service.start('import');
	expect(first.awaitReview()).toBe(false);
	expect(service.requestCancellation(first.id)).toBe(false);
	expect(service.state.value.map(item => [item.id, item.status])).toEqual([[second.id, 'running'], [third.id, 'running']]);
});

it.each(['running', 'awaiting-review'])('requires feature acknowledgement of cancellation from %s', status => {
	const service = createOperationService();
	const owner = service.start('review', { cancellable: true });
	expect(owner.cancelled()).toBe(false);
	if (status === 'awaiting-review') owner.awaitReview();
	expect(service.requestCancellation(owner.id)).toBe(true);
	expect(owner.cancellationRequested).toBe(true);
	expect(service.state.value[0]).toMatchObject({ status: 'cancelling', cancellable: false });
	expect(service.requestCancellation(owner.id)).toBe(false);
	expect(owner.resume()).toBe(false);
	expect(owner.complete()).toBe(false);
	expect(service.remove(owner.id)).toBe(false);
	expect(owner.cancelled()).toBe(true);
	expect(service.state.value[0].status).toBe('cancelled');
	expect(service.remove(owner.id)).toBe(true);
});

it('publishes immutable snapshots with bounded progress and safe failure information', () => {
	const service = createOperationService();
	const owner = service.start('scan');
	const initial = service.state.value;
	expect(initial[0]).toMatchObject({ total: null, completed: null, error: null });
	expect(new Date(initial[0].startedAt).toISOString()).toBe(initial[0].startedAt);
	expect(() => { service.state.value = []; }).toThrow();
	expect(() => initial.pop()).toThrow();
	expect(() => { initial[0].status = 'failed'; }).toThrow();
	expect(() => owner.update({ phase: new Blob() })).toThrow();
	expect(() => owner.update({ completed: 4, total: 3 })).toThrow();
	expect(() => owner.update({ total: -1 })).toThrow();
	owner.update({ completed: 2, total: 3, handle: {}, binary: new Blob(), callback() {} });
	expect(owner.update({ completed: 1 })).toBe(false);
	expect(initial[0].completed).toBeNull();
	owner.fail(new Error('private filename'));
	expect(service.state.value[0]).toEqual({ ...initial[0], completed: 2, total: 3, status: 'failed', error: 'operation-failed' });
	expect(service.remove(owner.id)).toBe(true);
});

it('keeps progress while a Preact observer unmounts and subscribes a new observer', async () => {
	const service = createOperationService();
	const root = { childNodes: [] };
	const seen = [];
	function Observer() {
		seen.push(service.state.value[0]?.phase);
		return null;
	}
	const owner = service.start('scan');
	render(h(Observer), root);
	await act(() => { owner.update({ phase: 'reading' }); });
	expect(seen.at(-1)).toBe('reading');
	render(null, root);
	await act(() => { owner.update({ phase: 'checking' }); });
	expect(seen.at(-1)).toBe('reading');
	render(h(Observer), root);
	expect(seen.at(-1)).toBe('checking');
	await act(() => { owner.update({ phase: 'finishing' }); });
	expect(seen.at(-1)).toBe('finishing');
	render(null, root);
});
