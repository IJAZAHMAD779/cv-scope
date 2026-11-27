import { createId, type Resume } from "../model/resume";
import { firstIssue, type Issue } from "../model/validate";
import { Button, IconButton, SectionCard, TextField, TwoColumns, useFocusRequest } from "./ui";

interface Props {
  resume: Resume;
  issues: Issue[];
  onChange: (next: Resume) => void;
}

/** Name, contact details and the links shown under the name. */
export function BasicsEditor({ resume, issues, onChange }: Props) {
  const basics = resume.basics;
  const setBasics = (patch: Partial<typeof basics>) => onChange({ ...resume, basics: { ...basics, ...patch } });
  const requestFocus = useFocusRequest();

  /** Adds a link and puts the cursor in its first field. */
  const addLink = () => {
    setBasics({ links: [...basics.links, { id: createId("link"), label: "", url: "" }] });
    requestFocus(`link-${basics.links.length}-label`);
  };

  /** Removes a link and keeps focus in the list (or on the add button). */
  const removeLink = (index: number) => {
    setBasics({ links: basics.links.filter((_, position) => position !== index) });
    const next = Math.min(index, basics.links.length - 2);
    requestFocus(next >= 0 ? `link-${next}-remove` : "link-add");
  };

  return (
    <SectionCard title="Basics" description="How employers reach you. Keep this short.">
      <TwoColumns>
        <TextField
          id="basics-name"
          label="Full name"
          value={basics.name}
          onChange={(name) => setBasics({ name })}
          error={firstIssue(issues, "basics.name")}
          placeholder="Alex Rivera"
          autoComplete="name"
        />
        <TextField
          id="basics-headline"
          label="Headline (optional)"
          value={basics.headline}
          onChange={(headline) => setBasics({ headline })}
          error={firstIssue(issues, "basics.headline")}
          placeholder="Software Engineer"
        />
        <TextField
          id="basics-email"
          label="Email"
          type="email"
          value={basics.email}
          onChange={(email) => setBasics({ email })}
          error={firstIssue(issues, "basics.email")}
          placeholder="alex@example.com"
          autoComplete="email"
        />
        <TextField
          id="basics-phone"
          label="Phone"
          type="tel"
          value={basics.phone}
          onChange={(phone) => setBasics({ phone })}
          error={firstIssue(issues, "basics.phone")}
          placeholder="(555) 123-4567"
          autoComplete="tel"
        />
        <TextField
          id="basics-location"
          label="Location"
          value={basics.location}
          onChange={(location) => setBasics({ location })}
          error={firstIssue(issues, "basics.location")}
          placeholder="Austin, TX"
          autoComplete="address-level2"
        />
      </TwoColumns>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">Links</h3>
          <Button id="link-add" onClick={addLink}>
            + Add link
          </Button>
        </div>

        {basics.links.length === 0 && (
          <p className="text-xs text-slate-600">Add LinkedIn, GitHub or a portfolio. Links stay clickable in the PDF.</p>
        )}

        {basics.links.map((link, index) => (
          <div key={link.id} className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <TextField
              id={`link-${index}-label`}
              label="Text"
              value={link.label}
              onChange={(label) =>
                setBasics({
                  links: basics.links.map((item) => (item.id === link.id ? { ...item, label } : item)),
                })
              }
              error={firstIssue(issues, `basics.links.${index}.label`)}
              placeholder="linkedin.com/in/alex"
            />
            <TextField
              id={`link-${index}-url`}
              label="URL"
              type="url"
              value={link.url}
              onChange={(url) =>
                setBasics({
                  links: basics.links.map((item) => (item.id === link.id ? { ...item, url } : item)),
                })
              }
              error={firstIssue(issues, `basics.links.${index}.url`)}
              placeholder="https://linkedin.com/in/alex"
              hint="http, https or mailto only."
            />
            <div className="pb-1">
              <IconButton
                id={`link-${index}-remove`}
                label={`Remove link ${index + 1}`}
                onClick={() => removeLink(index)}
              >
                ✕
              </IconButton>
            </div>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}
