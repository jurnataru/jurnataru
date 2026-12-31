import Modal from "./Modal";
import { btn } from "./styles";

interface Props {
  message: string;
  detail?: string;
  confirmLabel?: string;
  // Red only for actions that destroy data
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmModal({
  message,
  detail,
  confirmLabel = "Confirm",
  danger = false,
  onConfirm,
  onCancel,
}: Props) {
  return (
    <Modal
      title={message}
      onClose={onCancel}
      width="max-w-sm"
      footer={
        <>
          <button onClick={onCancel} className={btn.secondary}>
            Cancel
          </button>
          <button
            onClick={onConfirm}
            autoFocus
            className={danger ? btn.danger : btn.dark}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      {detail && <p className="text-sm leading-6 text-muted">{detail}</p>}
    </Modal>
  );
}
