// Each native build can supply its own Firebase configuration and EAS project.
module.exports = ({ config }) => {
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON;
  return {
    ...config,
    ...(projectId && { extra: { ...config.extra, eas: { ...config.extra?.eas, projectId } } }),
    ...(googleServicesFile && { android: { ...config.android, googleServicesFile } }),
  };
};
