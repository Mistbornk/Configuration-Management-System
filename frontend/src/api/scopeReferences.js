import { httpRequest } from '../lib/httpClient.js';

export async function fetchSites(token) {
  const sites = await httpRequest('/api/sites', {
    method: 'GET',
    token,
    headers: {
      Accept: 'application/json',
    },
  });

  return sites ?? [];
}

export async function fetchEnvironments(token) {
  const environments = await httpRequest('/api/environments', {
    method: 'GET',
    token,
    headers: {
      Accept: 'application/json',
    },
  });

  return environments ?? [];
}
