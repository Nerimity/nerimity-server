import { getChannelForUserCache } from '../../cache/ChannelCache';
import { getServerMemberCache } from '../../cache/ServerMemberCache';
import { CHANNEL_PERMISSIONS, hasBit, isUserAdmin, ROLE_PERMISSIONS } from '../../common/Bitwise';
import { prisma } from '../../common/database';
import { generateId } from '../../common/flakeId';
import { removeDuplicates } from '../../common/utils';
import { ChannelType } from '../../types/Channel';
import { MessageType } from '../../types/Message';

interface PrepareMessageForDatabaseOpts {
  content?: string;
  canMentionRoles?: boolean;
  serverId?: string;
  channelId: string;
  creatorId?: string;
  replyToMessageIds?: string[];
}

const userMentionRegex = /\[@:([\d]+)]/g;
const roleMentionRegex = /\[r:([\d]+)]/g;
const quoteMessageRegex = /\[q:([\d]+)]/g;

const processUserMentions = async (opts: PrepareMessageForDatabaseOpts) => {
  if (!opts.content?.trim()) return [];

  const mentionUserIds: string[] = removeDuplicates([...opts.content.matchAll(userMentionRegex)].map((m) => m[1]!));
  if (!mentionUserIds.length) return [];

  const mentions = await prisma.user.findMany({
    where: { id: { in: mentionUserIds } },
    select: { id: true },
  });
  return mentions;
};
const processRoleMentions = async (opts: PrepareMessageForDatabaseOpts) => {
  if (!opts.content?.trim()) return [];

  if (!opts.serverId) return [];
  if (!opts?.canMentionRoles) return [];

  const mentionRoleIds = removeDuplicates([...opts.content.matchAll(roleMentionRegex)].map((m) => m[1]!));

  if (!mentionRoleIds.length) return [];

  const mentions = await prisma.serverRole.findMany({
    where: {
      id: { in: mentionRoleIds },
    },
    select: { id: true },
  });
  return mentions;
};

const canUserAccessChannel = async (channelId: string, userId: string) => {
  const [channel, channelError] = await getChannelForUserCache(channelId, userId);
  if (channelError || !channel) return false;

  if (channel.type === ChannelType.SERVER_TEXT || channel.type === ChannelType.CATEGORY) {
    if (channel.server.createdById === userId) return true;

    const [member, memberError] = await getServerMemberCache(channel.server.id, userId);
    if (memberError || !member) return false;

    if (hasBit(member.permissions, ROLE_PERMISSIONS.ADMIN.bit)) return true;
    return hasBit(channel.permissions, CHANNEL_PERMISSIONS.PUBLIC_CHANNEL.bit);
  }

  if (channel.type === ChannelType.DM_TEXT) {
    if (!channel.inbox?.recipientId) return false;
    return channel.inbox.recipientId === userId || channel.inbox.createdById === userId;
  }

  if (channel.type === ChannelType.TICKET) {
    if (channel.createdById === userId) return true;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { badges: true },
    });
    return !!user && isUserAdmin(user.badges);
  }

  return false;
};

const processQuotes = async (opts: PrepareMessageForDatabaseOpts) => {
  if (!opts.content?.trim()) return [];
  const quotedMessageIds = removeDuplicates([...opts.content.matchAll(quoteMessageRegex)].map((m) => m[1]!));
  if (!quotedMessageIds.length) return [];

  const messages = await prisma.message.findMany({
    where: {
      id: { in: quotedMessageIds },
      type: MessageType.CONTENT,
    },
    select: {
      id: true,
      channelId: true,
    },
  });

  if (!messages.length) return [];

  if (!opts.creatorId) {
    return messages.filter((m) => m.channelId === opts.channelId).map((m) => ({ id: m.id }));
  }

  const otherChannelIds = removeDuplicates(messages.map((m) => m.channelId).filter((id) => id !== opts.channelId));
  const accessibleChannelIds = new Set<string>([opts.channelId]);

  await Promise.all(
    otherChannelIds.map(async (channelId) => {
      if (await canUserAccessChannel(channelId, opts.creatorId!)) {
        accessibleChannelIds.add(channelId);
      }
    }),
  );

  return messages.filter((m) => accessibleChannelIds.has(m.channelId)).map((m) => ({ id: m.id }));
};

const handleReplies = async (opts: PrepareMessageForDatabaseOpts) => {
  if (!opts.replyToMessageIds?.length) return [];
  const replyToMessageIds = removeDuplicates(opts.replyToMessageIds);

  if (!replyToMessageIds.length) return [];

  const validReplyToMessages = await prisma.message.findMany({
    where: { id: { in: replyToMessageIds }, channelId: opts?.channelId },
    select: { id: true },
  });

  const validReplyToMessageIds = validReplyToMessages.map((m) => m.id);

  // return (
  //   validReplyToMessageIds
  //     .map((id) => ({ replyToMessageId: id, id: generateId(), order: replyToMessageIds.indexOf(id) }))
  //     // Sort based on the position of the ID in the input array
  //     .sort((a, b) => {
  //       return replyToMessageIds.indexOf(a.replyToMessageId) - replyToMessageIds.indexOf(b.replyToMessageId);
  //     })
  // );

  return replyToMessageIds
    .filter((id) => validReplyToMessageIds.includes(id))
    .map((id, index) => ({
      replyToMessageId: id,
      id: generateId(),
      order: index,
    }));
};

export const prepareMessageForDatabase = async (opts: PrepareMessageForDatabaseOpts) => {
  const userMentions = await processUserMentions(opts);
  const roleMentions = await processRoleMentions(opts);
  const replies = await handleReplies(opts);
  const quotes = await processQuotes(opts);

  return {
    userMentions,
    roleMentions,
    replies,
    quotes,
  };
};
