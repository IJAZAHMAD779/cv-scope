/**
 * The landing page's product demo.
 *
 * Built with the Stageshow stage and script API (MIT, Benji Taylor): the
 * stage scales a fixed 760 × 470 design, runs the loop only while it is on
 * screen, and shows the poster frame instead when the visitor asked for
 * reduced motion.
 *
 * The interface inside the stage is CV Scope's own: no kit parts, no product
 * names or logos borrowed from anywhere. The loop is the product's real
 * story: type a name, choose a template, export a PDF.
 */
import { Stage } from "../stageshow/stage";
import type { Act } from "../stageshow/act";
import "./demo.css";

type Template = "faangpath" | "engineering" | "classic";

interface Scene {
  name: string;
  template: Template;
  focus: boolean;
  busy: boolean;
  pdf: boolean;
}

const INITIAL: Scene = {
  name: "",
  template: "faangpath",
  focus: false,
  busy: false,
  pdf: false,
};

/** The frame most people see: the typed name, Classic chosen, a PDF made. */
const POSTER: Scene = { ...INITIAL, name: "Amara Okafor", template: "classic", pdf: true };

/** Resting points per design: the wide frame rests the cursor by the button,
 *  the compact frame by the page, so neither parks it outside the frame. */
const REST = { wide: { x: 610, y: 404 }, compact: { x: 300, y: 376 } };

async function script(a: Act<Scene>): Promise<void> {
  await a.wait(500);

  await a.move("name");
  await a.click();
  await a.set({ focus: true });
  await a.type("name", "Amara Okafor", { interval: 55 });
  await a.wait(450);
  await a.set({ focus: false });

  await a.click("template-classic");
  await a.set({ template: "classic" });
  await a.wait(800);

  await a.click("download");
  await a.set({ busy: true });
  await a.wait(650);
  await a.set({ busy: false, pdf: true });
  await a.wait(2300);

  // Back to the start; the step cursor returns to its resting point on reset.
  await a.set({ ...INITIAL });
  await a.wait(320);
}

function Page({ scene }: { scene: Scene }) {
  return (
    <div className="demo-page" data-template={scene.template} data-cursor="default">
      <span className="demo-crop tl" aria-hidden="true" />
      <span className="demo-crop tr" aria-hidden="true" />
      <span className="demo-crop bl" aria-hidden="true" />
      <span className="demo-crop br" aria-hidden="true" />

      <p className="demo-page-name">{scene.name || "Your name"}</p>
      <p className="demo-page-role">Product designer · Lahore</p>

      <div className="demo-page-rule" />
      <p className="demo-page-heading">Experience</p>
      <div className="demo-page-lines">
        <span className="demo-page-line" />
        <span className="demo-page-line" />
        <span className="demo-page-line short" />
      </div>

      <p className="demo-page-heading">Skills</p>
      <div className="demo-page-lines">
        <span className="demo-page-line" />
        <span className="demo-page-line short" />
      </div>

      <p className="demo-page-foot">Page 1 of 1</p>
    </div>
  );
}

export function EditorDemo() {
  return (
    <Stage<Scene>
      width={760}
      height={470}
      compact={{ below: 520, width: 360, height: 430 }}
      initial={INITIAL}
      poster={POSTER}
      script={script}
      play="loop"
      cursor={{ at: REST, kind: "pointer", idle: false }}
      tokens={{ "--ss-accent": "#8a2f1c" }}
      className="demo-stage"
    >
      {(scene) => (
        <div className="demo-window" data-cursor="default">
          <div className="demo-bar">
            <div className="demo-dots" aria-hidden="true">
              <span className="demo-dot" />
              <span className="demo-dot" />
              <span className="demo-dot" />
            </div>
            <p className="demo-bar-label">CV Scope — draft</p>
            <div className="demo-bar-right">
              <span className="demo-pdf" data-show={scene.pdf}>
                resume.pdf
              </span>
            </div>
          </div>

          <div className="demo-body">
            <div className="demo-form">
              <div>
                <p className="demo-field-label">Full name</p>
                <div className="demo-input" data-target="name" data-active={scene.focus} data-cursor="ibeam">
                  {scene.name}
                </div>
              </div>

              <div className="demo-ghost-group" aria-hidden="true">
                <div>
                  <p className="demo-field-label">Headline</p>
                  <div className="demo-ghost" />
                </div>
                <div>
                  <p className="demo-field-label">Experience</p>
                  <div className="demo-ghost-row">
                    <span className="demo-ghost-line" style={{ width: 86 }} />
                    <span className="demo-ghost-line" style={{ width: 52 }} />
                  </div>
                </div>
              </div>

              <div>
                <p className="demo-section-label">PDF template</p>
                <div className="demo-templates">
                  {(
                    [
                      ["faangpath", "FAANGPath"],
                      ["engineering", "Engineering"],
                      ["classic", "Classic"],
                    ] as const
                  ).map(([id, label]) => (
                    <span
                      key={id}
                      className="demo-template"
                      data-on={scene.template === id}
                      data-target={`template-${id}`}
                      data-cursor="hand"
                    >
                      {label}
                    </span>
                  ))}
                </div>
              </div>

              <div className="demo-actions">
                <span className="demo-button" data-target="download" data-busy={scene.busy} data-cursor="hand">
                  {scene.busy ? "Preparing PDF…" : "Download PDF"}
                </span>
              </div>
            </div>

            <div className="demo-page-wrap">
              <Page scene={scene} />
            </div>
          </div>
        </div>
      )}
    </Stage>
  );
}
