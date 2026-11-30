/**
 * app.json plus the bits that must differ between a dev build and a release.
 *
 * Expo reads app.json first and passes it in as `config`, so everything
 * static stays there and this file only edits what it has to.
 *
 * NSAllowsLocalNetworking
 * -----------------------
 * It is here for scripts/dev-api-proxy.mjs. The backend's certificate cannot
 * be accepted by iOS, so development talks to a proxy on loopback over plain
 * HTTP, and ATS blocks cleartext unless this key allows it for local hosts.
 *
 * A release build talks to an https URL and needs none of that, and an ATS
 * exception that ships is an exception nobody will remember to remove. So it
 * is added for development only. Release builds get no NSAppTransportSecurity
 * dictionary at all, which is the platform default: TLS required everywhere.
 */
module.exports = ({ config }) => {
  // EAS sets EAS_BUILD_PROFILE on every build; `expo start` and a local
  // prebuild set neither, which is the development case. Treat an unknown
  // profile as a release rather than as development — getting this wrong in
  // the safe direction costs a developer one env var, getting it wrong the
  // other way ships the exception.
  const profile = process.env.EAS_BUILD_PROFILE;
  const isDevelopment =
    process.env.NODE_ENV !== 'production' &&
    (profile === undefined || profile === 'development');

  if (isDevelopment) return config;

  const { NSAppTransportSecurity: _dropped, ...infoPlist } =
    config.ios?.infoPlist ?? {};

  return {
    ...config,
    ios: { ...config.ios, infoPlist },
  };
};
