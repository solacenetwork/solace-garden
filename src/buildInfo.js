const runningBuildInfo = Object.freeze({ ...__SOLACE_BUILD_INFO__ });

export function getBuildInfo() {
	return runningBuildInfo;
}

export function isProductionBuild() {
	return runningBuildInfo.buildId !== 'development';
}
