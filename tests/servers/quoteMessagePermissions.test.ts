import { describe, expect, it } from 'vitest';
import { createConfirmedUser } from '../helpers/users';
import {
  createServer,
  createServerChannel,
  createServerInvite,
  joinServerInvite,
  updateServerChannelPermissions,
} from '../helpers/servers';
import { createChannelMessage } from '../helpers/channels';
import { genId } from '../helpers/generateId';

describe('quoteMessagePermissions', () => {
  it('only quotes messages from channels the sender can access', async () => {
    const suffix = genId();

    const owner = await createConfirmedUser();
    const member = await createConfirmedUser();
    const outsider = await createConfirmedUser();

    // Owner creates a server with a public default channel and a private channel
    const server = await createServer({ name: `quoteserver_${suffix}` }, owner.token);
    const privateChannel = await createServerChannel(server.id, { name: `private_${suffix}` }, owner.token);
    await updateServerChannelPermissions(server.id, privateChannel.id, server.defaultRoleId, 0, owner.token);

    // Public and private messages in owner's server
    const publicMessage = await createChannelMessage(
      server.defaultChannelId,
      { content: `public_${suffix}` },
      owner.token,
    );
    const privateMessage = await createChannelMessage(
      privateChannel.id,
      { content: `secret_${suffix}` },
      owner.token,
    );

    // Member joins owner's server
    const invite = await createServerInvite(server.id, owner.token);
    await joinServerInvite(invite.code, member.token);

    // Member can quote the public channel message
    const memberPublicQuote = await createChannelMessage(
      server.defaultChannelId,
      { content: `[q:${publicMessage.id}]` },
      member.token,
    );
    expect(memberPublicQuote.quotedMessages.map((m) => m.id)).toEqual([publicMessage.id]);

    // Member CANNOT quote the private channel message from the same server
    const memberPrivateQuote = await createChannelMessage(
      server.defaultChannelId,
      { content: `[q:${privateMessage.id}]` },
      member.token,
    );
    expect(memberPrivateQuote.quotedMessages).toEqual([]);

    // Owner CAN quote their own private channel message in the public channel
    const ownerPrivateQuote = await createChannelMessage(
      server.defaultChannelId,
      { content: `[q:${privateMessage.id}]` },
      owner.token,
    );
    expect(ownerPrivateQuote.quotedMessages.map((m) => m.id)).toEqual([privateMessage.id]);

    // Outsider in a separate server CANNOT quote either message
    const outsiderServer = await createServer({ name: `outsiderserver_${suffix}` }, outsider.token);
    const outsiderQuote = await createChannelMessage(
      outsiderServer.defaultChannelId,
      { content: `[q:${publicMessage.id}] [q:${privateMessage.id}]` },
      outsider.token,
    );
    expect(outsiderQuote.quotedMessages).toEqual([]);
  });
});
