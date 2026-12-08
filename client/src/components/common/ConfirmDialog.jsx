import { AlertTriangle } from 'lucide-react'
import Modal from './Modal.jsx'

export default function ConfirmDialog({ title, message, onCancel, onConfirm, busy = false }) {
  return (
    <Modal title={title} onClose={onCancel}>
      <div className="confirm-dialog">
        <div className="confirm-dialog-icon"><AlertTriangle size={21} /></div>
        <p>{message}</p>
        <div className="form-actions">
          <button type="button" className="quiet-button" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className="confirm-delete-button" onClick={onConfirm} disabled={busy}>
            {busy ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </Modal>
  )
}