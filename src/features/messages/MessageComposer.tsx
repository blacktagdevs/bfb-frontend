import { useEffect, useRef, useState } from 'react'
import { FileText, Paperclip, Send, X } from 'lucide-react'

import { toApiError } from '../../lib/api/errors'
import { checkDeliveryFile, DELIVERY_UPLOAD_LIMITS, uploadFile } from '../businesses/uploadsApi'
import { MESSAGE_LIMITS } from './messagesApi'

export interface DraftFile {
  uploadId: string
  name: string
}

type FileRow =
  | { key: number; name: string; state: 'uploading'; percent: number }
  | { key: number; name: string; state: 'ready'; uploadId: string }
  | { key: number; name: string; state: 'failed'; message: string }

/** Text (Enter sends, Shift+Enter starts a line) and up to 5 files, uploaded as they are chosen. */
export function MessageComposer({ businessId, name, onSend }: { businessId: string; name: string; onSend: (body: string, files: DraftFile[]) => void }) {
  const [text, setText] = useState('')
  const [files, setFiles] = useState<FileRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const nextKey = useRef(0)
  const fileInput = useRef<HTMLInputElement>(null)
  const live = useRef(true)

  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
    }
  }, [])

  const update = (key: number, row: FileRow) => {
    if (live.current) setFiles((current) => current.map((item) => (item.key === key ? row : item)))
  }

  const addFiles = (chosen: File[]) => {
    const room = MESSAGE_LIMITS.files - files.length
    setError(chosen.length > room ? `You can attach up to ${MESSAGE_LIMITS.files} files to a message.` : null)
    for (const file of chosen.slice(0, Math.max(room, 0))) {
      const key = nextKey.current++
      const problem = checkDeliveryFile(file)
      if (problem) {
        setFiles((current) => [...current, { key, name: file.name, state: 'failed', message: problem }])
        continue
      }
      setFiles((current) => [...current, { key, name: file.name, state: 'uploading', percent: 0 }])
      uploadFile(businessId, 'message_attachment', file, (fraction) => update(key, { key, name: file.name, state: 'uploading', percent: Math.round(fraction * 100) }))
        .then((upload) => update(key, { key, name: file.name, state: 'ready', uploadId: upload.id }))
        .catch((caught: unknown) => update(key, { key, name: file.name, state: 'failed', message: `${file.name} didn’t upload. ${toApiError(caught).userMessage}` }))
    }
  }

  const send = () => {
    const body = text.trim()
    if (!body && files.length === 0) return
    if (files.some((file) => file.state === 'uploading')) return setError('Wait for the files to finish uploading.')
    if (files.some((file) => file.state === 'failed')) return setError('Remove the files that couldn’t be attached, or add them again.')
    onSend(body, files.flatMap((file) => (file.state === 'ready' ? [{ uploadId: file.uploadId, name: file.name }] : [])))
    setText('')
    setFiles([])
    setError(null)
  }

  return (
    <form className="message-composer" aria-label={`Message ${name}`} onSubmit={(event) => { event.preventDefault(); send() }}>
      {files.length > 0 && (
        <ul className="composer-files" aria-label="Files to send">
          {files.map((file) => (
            <li key={file.key} className={file.state === 'failed' ? 'composer-file-failed' : undefined}>
              <FileText size={14} aria-hidden="true" />
              <span>{file.state === 'failed' ? file.message : file.state === 'uploading' ? `${file.name} · ${file.percent}%` : file.name}</span>
              <button type="button" aria-label={`Remove ${file.name}`} onClick={() => { setFiles((current) => current.filter((item) => item.key !== file.key)); setError(null) }}><X size={13} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="composer-error" role="alert">{error}</p>}
      <div className="composer-row">
        <button type="button" className="icon-button" aria-label="Attach files" title="JPEG, PNG, WebP or PDF, up to 15 MB each" disabled={files.length >= MESSAGE_LIMITS.files} onClick={() => fileInput.current?.click()}><Paperclip size={18} aria-hidden="true" /></button>
        <input
          ref={fileInput}
          type="file"
          multiple
          hidden
          accept={DELIVERY_UPLOAD_LIMITS.types.join(',')}
          aria-label="Choose files to send"
          onChange={(event) => {
            const chosen = Array.from(event.target.files ?? [])
            event.target.value = ''
            if (chosen.length > 0) addFiles(chosen)
          }}
        />
        <textarea
          value={text}
          maxLength={MESSAGE_LIMITS.bodyMax}
          rows={1}
          placeholder="Write a message..."
          aria-label="Write a message"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            // Enter also confirms a word in some input methods: that must not send.
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
            event.preventDefault()
            send()
          }}
        />
        <button type="submit" className="button button-primary"><Send size={16} aria-hidden="true" /> Send</button>
      </div>
    </form>
  )
}
