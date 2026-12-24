import { postJson, type ApiError } from './apiClient';

type CreateServerPayload = {
  name: string;
};

type CreateServerResponse = {
  id: string;
  name: string;
  defaultChannelId: string;
  defaultRoleId: string;
};

type CreateServerChannelResponse = {
  id: string;
  name: string;
};

export const createServer = (payload: CreateServerPayload, token: string) =>
  postJson<CreateServerResponse>('/servers', { body: payload, token });

export const createServerInvite = (serverId: string, token: string) =>
  postJson<{ code: string }>(`/servers/${serverId}/invites`, { token });

export const joinServerInvite = (code: string, token: string) =>
  postJson<{ id: string; name: string }>(`/servers/invites/${code}`, { token });

export const createServerChannel = (serverId: string, payload: { name: string }, token: string) =>
  postJson<CreateServerChannelResponse>(`/servers/${serverId}/channels`, { body: payload, token });

export const updateServerChannelPermissions = (serverId: string, channelId: string, roleId: string, permissions: number, token: string) =>
  postJson(`/servers/${serverId}/channels/${channelId}/permissions/${roleId}`, { body: { permissions }, token });


