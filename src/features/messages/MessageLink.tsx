import { MessageCircle } from 'lucide-react'
import { Link } from 'react-router-dom'

import { paths } from '../../app/router/paths'
import './MessagesPage.css'

/** "Message <business>": opens the conversation of a match both businesses accepted. */
export function MessageLink({ matchId, name }: { matchId: string; name: string }) {
  return (
    <Link className="button button-secondary button-small message-link" to={paths.messagesForMatch(matchId)}>
      <MessageCircle size={15} aria-hidden="true" /> Message {name}
    </Link>
  )
}
