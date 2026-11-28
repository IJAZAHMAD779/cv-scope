import { useEffect, useRef, useState } from "react";
import { decodeResume, encodeResume } from "../model/draft";
import type { Resume } from "../model/resume";
import { Button, SectionCard } from "../editor/ui";
import { saveText, today } from "./download";
import { readFileAsText } from "./files";

interface Props {
  resume: Resume;
  /** Replaces the whole draft; the caller persists it. */
  onReplace: (resume: Resume) => void;
  /** Deletes the draft and starts over. */
  onClear: () => void;
}

/**
 * Backup, restore and clear.
 *
 * Restoring never touches the current resume until the file has been decoded
 * and the user confirms, so a wrong file cannot wipe a draft.
 *
 * The two confirmations are inline panels rather than modal dialogs, so keyboard
 * focus is moved onto their safe choice (Cancel) when they open, Escape closes
 * them, and focus returns to the button that opened them.
 */
export function DataMenu({ resume, onReplace, onClear }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ resume: Resume; fileName: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focusAfterClose, setFocusAfterClose] = useState<string | null>(null);

  // Cancel is focused first on purpose: Enter then never destroys the draft.
  useEffect(() => {
    if (pending) document.getElementById("cancel-restore")?.focus();
  }, [pending]);

  useEffect(() => {
    if (confirmClear) document.getElementById("cancel-clear")?.focus();
  }, [confirmClear]);

  useEffect(() => {
    if (!focusAfterClose) return;
    document.getElementById(focusAfterClose)?.focus();
    setFocusAfterClose(null);
  }, [focusAfterClose]);

  function closeRestore() {
    setPending(null);
    setFocusAfterClose("restore-trigger");
  }

  function closeClear() {
    setConfirmClear(false);
    setFocusAfterClose("clear-trigger");
  }

  function downloadBackup() {
    saveText(encodeResume(resume), `resume-backup-${today()}.json`, "application/json");
  }

  async function readFile(file: File) {
    setError(null);
    setPending(null);
    setConfirmClear(false);
    let text: string;
    try {
      text = await readFileAsText(file);
    } catch {
      setError("That file could not be read.");
      return;
    }
    const decoded = decodeResume(text);
    if (!decoded.ok) {
      setError(`“${file.name}” was not imported: ${decoded.message} Your current resume is unchanged.`);
      return;
    }
    setPending({ resume: decoded.resume, fileName: file.name });
  }

  return (
    <SectionCard title="Backup" description="Your resume is stored in this browser only.">
      <div className="flex flex-wrap gap-2">
        <Button onClick={downloadBackup}>Download JSON backup</Button>

        <Button id="restore-trigger" onClick={() => fileInput.current?.click()}>
          Restore from file…
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="Choose a resume backup file"
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Reset so choosing the same file twice still fires a change event.
            event.target.value = "";
            if (file) void readFile(file);
          }}
        />

        <Button
          id="clear-trigger"
          variant="danger"
          onClick={() => {
            setConfirmClear(true);
            setPending(null);
            setError(null);
          }}
        >
          Clear all data
        </Button>
      </div>

      {error && (
        <p
          role="alert"
          data-testid="import-error"
          className="rounded-[8px] border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger"
        >
          {error}
        </p>
      )}

      {pending && (
        <div
          role="group"
          aria-label="Confirm restore"
          className="rounded-[8px] border border-warn/40 bg-warn/10 p-3"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              closeRestore();
            }
          }}
        >
          <p className="text-xs text-warn">
            Replace the current resume with <strong>{pending.fileName}</strong>? This overwrites what is in the
            editor now.
          </p>
          <div className="mt-2 flex gap-2">
            <Button
              variant="primary"
              onClick={() => {
                onReplace(pending.resume);
                setPending(null);
                setFocusAfterClose("restore-trigger");
              }}
            >
              Replace resume
            </Button>
            <Button id="cancel-restore" onClick={closeRestore}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {confirmClear && (
        <div
          role="group"
          aria-label="Confirm clear"
          className="rounded-[8px] border border-danger/40 bg-danger/10 p-3"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              closeClear();
            }
          }}
        >
          <p className="text-xs text-danger">
            Delete the saved draft and start from a blank resume? This cannot be undone — download a backup
            first if you are unsure.
          </p>
          <div className="mt-2 flex gap-2">
            <Button
              variant="danger"
              onClick={() => {
                onClear();
                setConfirmClear(false);
                setFocusAfterClose("clear-trigger");
              }}
            >
              Delete everything
            </Button>
            <Button id="cancel-clear" onClick={closeClear}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </SectionCard>
  );
}
