import { useRef, useState } from "react";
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
 */
export function DataMenu({ resume, onReplace, onClear }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ resume: Resume; fileName: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

        <Button onClick={() => fileInput.current?.click()}>Restore from file…</Button>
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

        <Button variant="danger" onClick={() => { setConfirmClear(true); setPending(null); setError(null); }}>
          Clear all data
        </Button>
      </div>

      {error && (
        <p
          role="alert"
          data-testid="import-error"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
        >
          {error}
        </p>
      )}

      {pending && (
        <div role="group" aria-label="Confirm restore" className="rounded-md border border-amber-300 bg-amber-50 p-3">
          <p className="text-xs text-amber-900">
            Replace the current resume with <strong>{pending.fileName}</strong>? This overwrites what is in the
            editor now.
          </p>
          <div className="mt-2 flex gap-2">
            <Button
              variant="primary"
              onClick={() => {
                onReplace(pending.resume);
                setPending(null);
              }}
            >
              Replace resume
            </Button>
            <Button onClick={() => setPending(null)}>Cancel</Button>
          </div>
        </div>
      )}

      {confirmClear && (
        <div role="group" aria-label="Confirm clear" className="rounded-md border border-red-300 bg-red-50 p-3">
          <p className="text-xs text-red-900">
            Delete the saved draft and start from a blank resume? This cannot be undone — download a backup
            first if you are unsure.
          </p>
          <div className="mt-2 flex gap-2">
            <Button
              variant="danger"
              onClick={() => {
                onClear();
                setConfirmClear(false);
              }}
            >
              Delete everything
            </Button>
            <Button onClick={() => setConfirmClear(false)}>Cancel</Button>
          </div>
        </div>
      )}
    </SectionCard>
  );
}
