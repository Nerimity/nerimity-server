import { describe, expect, it } from 'vitest';
import { createConfirmedUser, getUserDetails, openDMChannel } from '../helpers/users';
import { createChannelMessage, getChannelMessages } from '../helpers/channels';
import { genId } from '../helpers/generateId';

describe('dmPermissions', () => {
  it('blocks users who are not part of a DM channel from reading or sending messages', async () => {
    const suffix = genId();

    const alice = await createConfirmedUser();
    const bob = await createConfirmedUser();
    const outsider = await createConfirmedUser();

    const bobDetails = await getUserDetails(bob.token);

    // Alice opens a DM channel with Bob and sends a message
    const dm = await openDMChannel(bobDetails.user.id, alice.token);
    const sent = await createChannelMessage(
      dm.channelId,
      { content: `secret_dm_${suffix}` },
      alice.token,
    );

    // Both Alice and Bob can read the DM messages
    const aliceMessages = await getChannelMessages(dm.channelId, alice.token);
    expect(aliceMessages.some((m) => m.id === sent.id)).toBe(true);

    const bobMessages = await getChannelMessages(dm.channelId, bob.token);
    expect(bobMessages.some((m) => m.id === sent.id)).toBe(true);

    // Outsider cannot read messages from Alice & Bob's DM channel
    await expect(getChannelMessages(dm.channelId, outsider.token)).rejects.toMatchObject({
      status: 403,
    });

    // Outsider cannot send messages to Alice & Bob's DM channel
    await expect(
      createChannelMessage(dm.channelId, { content: `intruder_${suffix}` }, outsider.token),
    ).rejects.toMatchObject({
      status: 403,
    });
  });
});
