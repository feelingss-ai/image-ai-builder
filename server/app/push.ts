import type { ServerMessage } from '../../client/types.js'
import { sessions } from './session.js'

// Shared websocket push helpers. Extracted from app-project.tsx so the invite
// flow, the notice inbox and the project list all push the same way.

export function getSessionUserId(session: {
  ws: { request: { signedCookies: Record<string, string | undefined> } }
}): number {
  return +(session.ws.request.signedCookies.user_id || 0)
}

// send a message to every open page/socket of one user
export function sendToUser(user_id: number, message: ServerMessage) {
  sessions.forEach(session => {
    if (getSessionUserId(session) === user_id) {
      session.ws.send(message)
    }
  })
}

// send a message to every open socket of the given users (e.g. all project
// members when an invite is created, accepted or declined)
export function sendToUsers(user_ids: number[], message: ServerMessage) {
  let userIds = user_ids.filter(Boolean)
  if (userIds.length === 0) return
  sessions.forEach(session => {
    if (userIds.includes(getSessionUserId(session))) {
      session.ws.send(message)
    }
  })
}

// send a message to sessions currently on one of the given url prefixes
export function broadcastToUrls(urlPrefixes: string[], message: ServerMessage) {
  sessions.forEach(session => {
    let url = session.url
    if (!url) return
    if (urlPrefixes.some(prefix => url.startsWith(prefix))) {
      session.ws.send(message)
    }
  })
}
