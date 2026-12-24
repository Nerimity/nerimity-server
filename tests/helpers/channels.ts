import { getJson, postJson, type ApiError } from './apiClient';

type CreateMessagePayload = {
  content: string
  test_enable_rate_limit?: boolean
  test_enable_rate_limit_restrict_ms?: number
};

type CreateMessageResponse = {
  id: string;
  content: string;
  quotedMessages: {
    id: string;
    content: string;
    channelId: string;
  }[];
};

export const createChannelMessage = (channelId: String, payload: CreateMessagePayload, token: string) =>
  postJson<CreateMessageResponse>(`/channels/${channelId}/messages`, {body: payload, token});

export const getChannelMessages = (channelId: string, token: string) =>
  getJson<CreateMessageResponse[]>(`/channels/${channelId}/messages`, { token });


