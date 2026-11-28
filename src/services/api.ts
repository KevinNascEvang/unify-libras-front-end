const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';
const AUTHORIZATION_KEY = 'api_authorization';

export type ApiUser = {
  username: string;
  email: string;
};

export type AudioUploadResponse = {
  audioId: number;
  transcriptionId: number;
  message: string;
  transcriptionText: string;
};

export type LibrasVideoJob = {
  videoId: string;
  status: string;
};

export type LibrasVideoStatus = {
  status: string;
};

export type LibrasVideoRecord = {
  videoId: string;
  status: string;
  sourceFileName: string;
  transcriptionText: string;
  createdAt: string;
};

function basicAuthorization(username: string, password: string) {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return `Basic ${btoa(binary)}`;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');

  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as {
      message?: string;
      detail?: string;
      errors?: { field?: string; message?: string }[];
    } | null;
    const validationErrors = body?.errors
      ?.map((error) => error.message && `${error.field ? `${error.field}: ` : ''}${error.message}`)
      .filter((message): message is string => Boolean(message));
    throw new Error(
      validationErrors?.join(' ') || body?.message || body?.detail || `Erro na API (${response.status}).`,
    );
  }

  if (response.status === 201 || response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function registerUser(username: string, email: string, password: string) {
  await request<void>('/api/v1/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, email, password }),
  });
}

export async function loginUser(username: string, password: string) {
  const authorization = basicAuthorization(username, password);
  const user = await request<ApiUser>('/api/v1/users/me', {
    headers: { Authorization: authorization },
  });

  sessionStorage.setItem(AUTHORIZATION_KEY, authorization);
  return user;
}

export function getCurrentUser() {
  const authorization = sessionStorage.getItem(AUTHORIZATION_KEY);
  if (!authorization) throw new Error('Sua sessão expirou. Entre novamente.');

  return request<ApiUser>('/api/v1/users/me', {
    headers: { Authorization: authorization },
  });
}

export async function updateCurrentUser(email?: string, newPassword?: string) {
  const authorization = sessionStorage.getItem(AUTHORIZATION_KEY);
  if (!authorization) throw new Error('Sua sessão expirou. Entre novamente.');

  const user = await request<ApiUser>('/api/v1/users/me', {
    method: 'PATCH',
    headers: {
      Authorization: authorization,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, newPassword }),
  });

  if (newPassword) {
    sessionStorage.setItem(AUTHORIZATION_KEY, basicAuthorization(user.username, newPassword));
  }
  return user;
}

export function logoutUser() {
  sessionStorage.removeItem(AUTHORIZATION_KEY);
}

export function uploadVideo(file: File) {
  const authorization = sessionStorage.getItem(AUTHORIZATION_KEY);
  if (!authorization) {
    throw new Error('Sua sessão expirou. Entre novamente para enviar um vídeo.');
  }

  const formData = new FormData();
  formData.append('audio', file);

  return request<AudioUploadResponse>('/audios/upload', {
    method: 'POST',
    headers: { Authorization: authorization },
    body: formData,
  });
}

export function generateLibrasVideo(transcriptionId: number) {
  const authorization = sessionStorage.getItem(AUTHORIZATION_KEY);
  if (!authorization) throw new Error('Sua sessão expirou. Entre novamente.');

  return request<LibrasVideoJob>(`/api/v1/libras-videos?transcriptionId=${transcriptionId}`, {
    method: 'POST',
    headers: { Authorization: authorization },
  });
}

export function listLibrasVideos() {
  const authorization = sessionStorage.getItem(AUTHORIZATION_KEY);
  if (!authorization) throw new Error('Sua sessão expirou. Entre novamente.');

  return request<LibrasVideoRecord[]>('/api/v1/libras-videos', {
    headers: { Authorization: authorization },
  });
}

export function getLibrasVideoStatus(videoId: string) {
  const authorization = sessionStorage.getItem(AUTHORIZATION_KEY);
  if (!authorization) throw new Error('Sua sessão expirou. Entre novamente.');

  return request<LibrasVideoStatus>(`/api/v1/libras-videos/${encodeURIComponent(videoId)}/status`, {
    headers: { Authorization: authorization },
  });
}

export async function downloadLibrasVideo(videoId: string) {
  const authorization = sessionStorage.getItem(AUTHORIZATION_KEY);
  if (!authorization) throw new Error('Sua sessão expirou. Entre novamente.');

  const response = await fetch(
    `${API_BASE_URL}/api/v1/libras-videos/${encodeURIComponent(videoId)}/download`,
    { headers: { Authorization: authorization } },
  );
  if (!response.ok) throw new Error(`Não foi possível baixar o vídeo (${response.status}).`);
  return response.blob();
}