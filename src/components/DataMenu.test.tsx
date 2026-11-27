// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DataMenu } from "./DataMenu";
import { sampleResume } from "../model/sample";
import { encodeResume } from "../model/draft";

afterEach(cleanup);

function upload(container: HTMLElement, name: string, text: string) {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File([text], name, { type: "application/json" });
  fireEvent.change(input, { target: { files: [file] } });
}

describe("DataMenu", () => {
  it("asks before replacing the resume with a backup", async () => {
    const onReplace = vi.fn();
    const { container } = render(
      <DataMenu resume={sampleResume} onReplace={onReplace} onClear={vi.fn()} />,
    );

    upload(container, "backup.json", encodeResume(sampleResume));

    const confirm = await screen.findByRole("group", { name: "Confirm restore" });
    expect(confirm.textContent).toContain("backup.json");
    expect(onReplace).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("Replace resume"));
    expect(onReplace).toHaveBeenCalledTimes(1);
    expect(onReplace.mock.calls[0]?.[0]).toMatchObject({ basics: { name: "Alex Rivera" } });
  });

  it("rejects a file that is not a resume and keeps the current one", async () => {
    const onReplace = vi.fn();
    const { container } = render(
      <DataMenu resume={sampleResume} onReplace={onReplace} onClear={vi.fn()} />,
    );

    upload(container, "notes.json", '{"hello":"world"}');

    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/does not contain resume data/));
    expect(onReplace).not.toHaveBeenCalled();
    expect(screen.queryByRole("group", { name: "Confirm restore" })).toBeNull();
  });

  it("requires confirmation before clearing", () => {
    const onClear = vi.fn();
    render(<DataMenu resume={sampleResume} onReplace={vi.fn()} onClear={onClear} />);

    fireEvent.click(screen.getByText("Clear all data"));
    expect(onClear).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("Delete everything"));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
