import { apiGet, apiPost } from '../../lib/api/requests'
import type { components } from '../../lib/api/schema'

type Schemas = components['schemas']

// Conversations (bfb-api docs/MESSAGING.md): one per accepted match, between its two businesses.

export type Conversation = Schemas['ConversationResponse']
export type Message = Schemas['MessageResponse']
export type SystemMessageType = Schemas['SystemMessageType']
export type MessageAttachment = Schemas['MessageAttachmentResponse']
export type ClosedReason = Schemas['ClosedReason']
export type ContextKind = Schemas['ContextKind']

export const MESSAGE_LIMITS = { bodyMax: 5000, files: 5 }

/** Most recent first. `search` is part of the other business's name. */
export function listConversations(businessId: string, { search, matchId, cursor }: { search?: string; matchId?: string; cursor?: string | null } = {}) {
  return apiGet('/businesses/{business_id}/conversations', {
    path: { business_id: businessId },
    query: { ...(search ? { search } : {}), ...(matchId ? { match_id: matchId } : {}), ...(cursor ? { cursor } : {}) },
  })
}

export function getConversation(businessId: string, conversationId: string) {
  return apiGet('/businesses/{business_id}/conversations/{conversation_id}', { path: { business_id: businessId, conversation_id: conversationId } })
}

/** Newest first; the cursor leads to earlier messages. */
export function listMessages(businessId: string, conversationId: string, cursor?: string | null) {
  return apiGet('/businesses/{business_id}/conversations/{conversation_id}/messages', {
    path: { business_id: businessId, conversation_id: conversationId },
    query: cursor ? { cursor } : {},
  })
}

export function sendMessage(businessId: string, conversationId: string, body: Schemas['NewMessageBody']) {
  return apiPost('/businesses/{business_id}/conversations/{conversation_id}/messages', body, { path: { business_id: businessId, conversation_id: conversationId } })
}

/** The user has read up to `messageId`. Also marks their notifications for those messages read. */
export function markConversationRead(businessId: string, conversationId: string, messageId: string) {
  return apiPost('/businesses/{business_id}/conversations/{conversation_id}/read', { message_id: messageId }, { path: { business_id: businessId, conversation_id: conversationId } })
}

export function getUnreadMessages(businessId: string) {
  return apiGet('/businesses/{business_id}/conversations/unread-count', { path: { business_id: businessId } })
}

/** A file's short-lived link. Never store it. */
export function getMessageAttachment(businessId: string, conversationId: string, messageId: string, uploadId: string) {
  return apiGet('/businesses/{business_id}/conversations/{conversation_id}/messages/{message_id}/attachments/{upload_id}', {
    path: { business_id: businessId, conversation_id: conversationId, message_id: messageId, upload_id: uploadId },
  })
}
