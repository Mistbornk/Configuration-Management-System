import { httpRequest } from '../../../lib/httpClient.js';

export function register(request) {
  return httpRequest('/api/auth/register', {
    method: 'POST',
    body: request,
  });
}

export function login(request) {
  return httpRequest('/api/auth/login', {
    method: 'POST',
    body: request,
  });
}

export function me(token) {
  return httpRequest('/api/auth/me', {
    method: 'GET',
    token,
  });
}

export function updateMyRoles(token, request) {
  return httpRequest('/api/auth/me/roles', {
    method: 'PUT',
    token,
    body: request,
  });
}

export function roleOptions(token) {
  return httpRequest('/api/auth/role-options', {
    method: 'GET',
    token,
  });
}

export function listAdminUsers(token) {
  return httpRequest('/api/auth/admin/users', {
    method: 'GET',
    token,
  });
}

export function updateAdminUserRoles(token, userId, request) {
  return httpRequest(`/api/auth/admin/users/${userId}/roles`, {
    method: 'PUT',
    token,
    body: request,
  });
}
