// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { EditorDemo } from "../../src/site/EditorDemo";
import { installStageEnvironment } from "./stage-env";

/**
 * The landing demo, rendered with the OS "reduce motion" preference on.
 *
 * That is the frame every visitor with reduced motion sees, and the one that
 * has to tell the whole story without a single tween: a typed name, Classic
 * chosen, a PDF made. Rendering it here also proves the stage mounts inside
 * jsdom at all, which is the cheapest guard against a blank hero.
 */
let restore: () => void;

beforeEach(() => {
  restore = installStageEnvironment();
});

afterEach(() => {
  cleanup();
  restore();
});

describe("landing demo poster", () => {
  it("tells the story as a still: a name, Classic, a PDF", () => {
    const { container } = render(<EditorDemo />);

    // The name appears twice on purpose: once in the form, once on the proof.
    expect(screen.getAllByText("Amara Okafor")).toHaveLength(2);
    const page = container.querySelector('.demo-page[data-template="classic"]');
    expect(page?.querySelector(".demo-page-name")?.textContent).toBe("Amara Okafor");

    const chip = container.querySelector(".demo-pdf");
    expect(chip?.getAttribute("data-show")).toBe("true");
    expect(chip?.textContent).toBe("resume.pdf");
  });

  it("shows the template chosen, with the others still selectable in the mock", () => {
    const { container } = render(<EditorDemo />);

    const on = container.querySelectorAll('.demo-template[data-on="true"]');
    expect(on).toHaveLength(1);
    expect(on[0]?.textContent).toBe("Classic");
    expect(container.querySelectorAll(".demo-template")).toHaveLength(3);
  });

  it("names the controls the script drives, so the animated loop has targets", () => {
    const { container } = render(<EditorDemo />);

    for (const target of ["name", "template-faangpath", "template-engineering", "template-classic", "download"]) {
      expect(container.querySelector(`[data-target="${target}"]`), target).toBeTruthy();
    }
  });
});
