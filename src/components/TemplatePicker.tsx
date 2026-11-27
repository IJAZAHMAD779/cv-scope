/**
 * The PDF template picker.
 *
 * Two radios in a fieldset, so it works with a keyboard and a screen reader as
 * a normal radio group. Choosing a template only changes how the resume is
 * printed: the content stays exactly as it is, and the DOCX download keeps its
 * own layout, which is why that is said out loud here.
 */
import { templates, type Template } from "../templates/registry";
import type { TemplateId } from "../model/resume";

interface Props {
  value: TemplateId;
  onChange: (id: TemplateId) => void;
}

export function TemplatePicker({ value, onChange }: Props) {
  const active = templates.find((template) => template.id === value) ?? templates[0];

  return (
    <section
      aria-labelledby="template-picker-heading"
      data-testid="template-picker"
      className="rounded-lg border border-slate-200 bg-white px-4 py-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="template-picker-heading" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          PDF template
        </h2>
        <span className="text-[0.7rem] text-slate-400">Your text stays the same</span>
      </div>

      <fieldset className="mt-2">
        <legend className="sr-only">PDF template</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {templates.map((template) => (
            <TemplateOption
              key={template.id}
              template={template}
              checked={template.id === value}
              onSelect={() => onChange(template.id)}
            />
          ))}
        </div>
      </fieldset>

      <p className="mt-2 text-[0.7rem] leading-relaxed text-slate-500">
        Changes only the PDF. The DOCX download keeps the same simple layout for both templates.
      </p>

      {active && (
        <p data-testid="template-credit" className="mt-1 text-[0.7rem] leading-relaxed text-slate-400">
          {active.credit.name} by {active.credit.author}, licensed {active.credit.license}.
        </p>
      )}
    </section>
  );
}

function TemplateOption({
  template,
  checked,
  onSelect,
}: {
  template: Template;
  checked: boolean;
  onSelect: () => void;
}) {
  return (
    <label
      className={`flex cursor-pointer gap-2 rounded-md border px-3 py-2 text-xs transition ${
        checked
          ? "border-slate-900 bg-slate-50 ring-1 ring-slate-900"
          : "border-slate-200 bg-white hover:border-slate-300"
      }`}
    >
      <input
        type="radio"
        name="pdf-template"
        value={template.id}
        checked={checked}
        onChange={onSelect}
        data-testid={`template-${template.id}`}
        className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-slate-900"
      />
      <span className="min-w-0">
        <span className="block font-medium text-slate-900">{template.label}</span>
        <span className="mt-0.5 block text-slate-500">{template.description}</span>
      </span>
    </label>
  );
}
