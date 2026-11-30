// Keep the running identity in the entry bundle before the About UI consumes it in 8G-B.
const runningBuildInfo = Object.freeze({ ...__SOLACE_BUILD_INFO__ });

export function getBuildInfo() {
	return runningBuildInfo;
}

export function isProductionBuild() {
	return runningBuildInfo.buildId !== 'development';
}
