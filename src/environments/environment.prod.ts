export const environment = {
  production: true,
  // Deliberately empty: the API URL comes from assets/config.json, written by the Docker image from
  // API_URL (docker/40-runtime-config.sh). Without it main.ts stops with a message instead of sending
  // credentials to a guessed host.
  apiUrl: ''
};
