import { getJson, postJson, type ApiError } from './apiClient';
import { genId } from './generateId';

type RegisterPayload = {
  email: string;
  username: string;
  password: string;
};

type RegisterResponse = {
  token: string;
}

export const registerUser = (payload: RegisterPayload) =>
  postJson<RegisterResponse>('/users/register', {body: payload});

export const sendEmailConfirmCode = (token: string) =>
  postJson<{message: string}>('/users/emails/verify/send-code', {token: token});

export const emailConfirmCode = (code: string, token: string) =>
  postJson<{status: boolean}>('/users/emails/verify', {token: token, query: {code}});

export const createConfirmedUser = async () => {
  const suffix = genId();
  const user = await registerUser({
    email: `test_${suffix}@example.com`,
    username: `testuser_${suffix}`,
    password: 'pass1234',
  });
  const confirm = await sendEmailConfirmCode(user.token);
  const code = confirm.message.split(': ')[2]!;
  await emailConfirmCode(code, user.token);
  return user;
};

export const getUserDetails = (token: string, userId?: string) =>
  getJson<{ user: { id: string; username: string } }>(userId ? `/users/${userId}` : '/users', { token });

export const openDMChannel = (userId: string, token: string) =>
  postJson<{ id: string; channelId: string }>(`/users/${userId}/open-channel`, { token });
