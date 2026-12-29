const { withAppBuildGradle } = require("expo/config-plugins");

/**
 * Ensures Windows CMake/Ninja builds never exceed the 260-character MAX_PATH limit
 * even after `expo prebuild` regenerates `android/app/build.gradle`.
 */
module.exports = function withAndroidCxxShortPaths(config) {
  return withAppBuildGradle(config, (modConfig) => {
    let contents = modConfig.modResults.contents;

    if (!contents.includes("CMAKE_OBJECT_PATH_MAX")) {
      contents = contents.replace(
        /versionName\s+"[^"]+"/,
        (match) =>
          `${match}\n\n        externalNativeBuild {\n            cmake {\n                // Keep C++ object paths under Windows 260-char MAX_PATH limit\n                arguments "-DCMAKE_OBJECT_PATH_MAX=220"\n            }\n        }`
      );
    }

    if (!contents.includes("buildStagingDirectory")) {
      contents = contents.replace(
        /(androidResources\s*\{[\s\S]*?\}\s*\n\})/,
        `androidResources {\n        ignoreAssetsPattern '!.svn:!.git:!.ds_store:!*.scc:!CVS:!thumbs.db:!picasa.ini:!*~'\n    }\n    externalNativeBuild {\n        cmake {\n            buildStagingDirectory file("D:/mcxx")\n        }\n    }\n}`
      );
    }

    modConfig.modResults.contents = contents;
    return modConfig;
  });
};
