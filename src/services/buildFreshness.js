import { getBuildInfo, isProductionBuild } from '../buildInfo.js';
import { REQUIRED_PROPERTIES, BuildFreshnessError, validateProductionBuildInfo } from '../buildMetadataValidation.js';

export const BUILD_INFO_URL = '/build-info.json';
export const DEFAULT_BUILD_INFO_TIMEOUT_MS = 10000;

export const BUILD_FRESHNESS_STATUS = Object.freeze({
	UNKNOWN: 'unknown',
	DEVELOPMENT: 'development',
	CURRENT: 'current',
	OLDER_BUILD_RUNNING: 'older-build-running',
	NEWER_BUILD_RUNNING: 'newer-build-running',
	DIFFERENT_BUILD: 'different-build',
	OFFLINE: 'offline',
	UNABLE_TO_CHECK: 'unable-to-check',
});

export { BuildFreshnessError, validateProductionBuildInfo };

function metadataMatches(first, second) {
	return REQUIRED_PROPERTIES.every((property) => first[property] === second[property]);
}

function checkedAtValue(now) {
	const value = now();
	return (value instanceof Date ? value : new Date(value)).toISOString();
}

function result(runningBuildInfo, status, {
	deployedBuildInfo = null,
	checkedAt = null,
	failureCode = null,
} = {}) {
	return Object.freeze({
		runningBuildInfo,
		deployedBuildInfo,
		status,
		checkedAt,
		failureCode,
	});
}

export function createInitialBuildFreshness(runningBuildInfo = getBuildInfo()) {
	return result(
		runningBuildInfo,
		runningBuildInfo.buildId === 'development'
			? BUILD_FRESHNESS_STATUS.DEVELOPMENT
			: BUILD_FRESHNESS_STATUS.UNKNOWN,
	);
}

export function compareBuildFreshness(runningBuildInfo, deployedBuildInfo, {
	checkedAt = new Date().toISOString(),
} = {}) {
	if (runningBuildInfo?.buildId === 'development') {
		return result(runningBuildInfo, BUILD_FRESHNESS_STATUS.DEVELOPMENT);
	}

	let running;
	let deployed;
	try {
		running = validateProductionBuildInfo(runningBuildInfo);
		deployed = validateProductionBuildInfo(deployedBuildInfo);
	} catch (error) {
		return result(runningBuildInfo, BUILD_FRESHNESS_STATUS.UNABLE_TO_CHECK, {
			deployedBuildInfo: null,
			checkedAt,
			failureCode: error instanceof BuildFreshnessError ? error.code : 'invalid-metadata',
		});
	}

	if (running.buildId === deployed.buildId) {
		return result(running, metadataMatches(running, deployed)
			? BUILD_FRESHNESS_STATUS.CURRENT
			: BUILD_FRESHNESS_STATUS.UNABLE_TO_CHECK, {
			deployedBuildInfo: deployed,
			checkedAt,
			failureCode: metadataMatches(running, deployed) ? null : 'inconsistent-build-identity',
		});
	}

	const runningTime = Date.parse(running.builtAt);
	const deployedTime = Date.parse(deployed.builtAt);
	let status = BUILD_FRESHNESS_STATUS.DIFFERENT_BUILD;
	if (deployedTime > runningTime) status = BUILD_FRESHNESS_STATUS.OLDER_BUILD_RUNNING;
	if (deployedTime < runningTime) status = BUILD_FRESHNESS_STATUS.NEWER_BUILD_RUNNING;

	return result(running, status, { deployedBuildInfo: deployed, checkedAt });
}

function normalizeFetchError(error, timedOut, externallyAborted) {
	if (externallyAborted) return new BuildFreshnessError('canceled');
	if (error instanceof BuildFreshnessError) return error;
	if (timedOut) return new BuildFreshnessError('timeout');
	return new BuildFreshnessError('network-error');
}

export async function fetchDeployedBuildInfo({
	fetchFn = globalThis.fetch,
	signal,
	timeoutMs = DEFAULT_BUILD_INFO_TIMEOUT_MS,
} = {}) {
	if (typeof fetchFn !== 'function') throw new BuildFreshnessError('fetch-unavailable');
	if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
		throw new BuildFreshnessError('invalid-timeout');
	}

	const controller = new AbortController();
	let timedOut = false;
	let externallyAborted = Boolean(signal?.aborted);
	const abortFromConsumer = () => {
		externallyAborted = true;
		controller.abort();
	};
	if (signal?.aborted) controller.abort();
	else signal?.addEventListener('abort', abortFromConsumer, { once: true });
	const timeoutId = setTimeout(() => {
		timedOut = true;
		controller.abort();
	}, timeoutMs);

	try {
		const response = await fetchFn(BUILD_INFO_URL, {
			cache: 'no-store',
			credentials: 'same-origin',
			redirect: 'error',
			signal: controller.signal,
		});
		if (!response || typeof response.ok !== 'boolean') {
			throw new BuildFreshnessError('invalid-response');
		}
		if (response.redirected) throw new BuildFreshnessError('unexpected-redirect');
		if (!response.ok) {
			const code = response.status === 401 || response.status === 403
				? 'authentication-error' : 'http-error';
			throw new BuildFreshnessError(code);
		}

		const body = await response.text();
		const contentType = response.headers?.get?.('content-type') ?? '';
		if (contentType.toLowerCase().includes('text/html')
			|| /^\s*(?:<!doctype\s+html|<html)/i.test(body)) {
			throw new BuildFreshnessError('html-response');
		}
		let metadata;
		try {
			metadata = JSON.parse(body);
		} catch {
			throw new BuildFreshnessError('invalid-json');
		}
		if (externallyAborted) throw new BuildFreshnessError('canceled');
		if (timedOut) throw new BuildFreshnessError('timeout');
		return validateProductionBuildInfo(metadata);
	} catch (error) {
		throw normalizeFetchError(error, timedOut, externallyAborted);
	} finally {
		clearTimeout(timeoutId);
		signal?.removeEventListener('abort', abortFromConsumer);
	}
}

function browserReportsOffline(navigatorObject) {
	try {
		return navigatorObject?.onLine === false;
	} catch {
		return false;
	}
}

export async function checkBuildFreshness({
	runningBuildInfo = getBuildInfo(),
	production = isProductionBuild(),
	fetchFn = globalThis.fetch,
	navigatorObject = globalThis.navigator,
	signal,
	timeoutMs = DEFAULT_BUILD_INFO_TIMEOUT_MS,
	now = () => new Date(),
} = {}) {
	if (!production || runningBuildInfo.buildId === 'development') {
		return result(runningBuildInfo, BUILD_FRESHNESS_STATUS.DEVELOPMENT);
	}

	try {
		const deployedBuildInfo = await fetchDeployedBuildInfo({ fetchFn, signal, timeoutMs });
		return compareBuildFreshness(runningBuildInfo, deployedBuildInfo, { checkedAt: checkedAtValue(now) });
	} catch (error) {
		if (error instanceof BuildFreshnessError && error.code === 'canceled') throw error;
		return result(runningBuildInfo,
			browserReportsOffline(navigatorObject)
				? BUILD_FRESHNESS_STATUS.OFFLINE
				: BUILD_FRESHNESS_STATUS.UNABLE_TO_CHECK, {
				checkedAt: checkedAtValue(now),
				failureCode: error instanceof BuildFreshnessError ? error.code : 'network-error',
			});
	}
}
