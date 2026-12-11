import { useEffect } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ReportPdfViewer from "@/features/reports/components/report-pdf-viewer";

// The PDF engine needs a real browser: a stand-in that "loads" three pages.
vi.mock("react-pdf", () => ({
  pdfjs: { GlobalWorkerOptions: {} },
  Document: ({ children, onLoadSuccess, file }: { children: React.ReactNode; onLoadSuccess: (pdf: { numPages: number }) => void; file: string }) => {
    useEffect(() => onLoadSuccess({ numPages: 3 }), [onLoadSuccess]);
    return <div data-testid="document" data-file={file}>{children}</div>;
  },
  Page: ({ pageNumber, width, rotate }: { pageNumber: number; width: number; rotate: number }) => (
    <div data-testid={`page-${pageNumber}`} data-width={width} data-rotate={rotate} />
  ),
  Thumbnail: ({ pageNumber }: { pageNumber: number }) => <span>Thumbnail {pageNumber}</span>,
}));

const fetched = vi.fn();
const onChangeFilters = vi.fn();
const props = {
  title: "Performance Evaluation Summary",
  pdfHref: "/reports/evaluation-summary/pdf?from=2026-10-01",
  csvHref: "/reports/evaluation-summary/csv?from=2026-10-01",
  fileName: "PMS-evaluation-summary.pdf",
  onChangeFilters,
};

beforeEach(() => {
  fetched.mockReset().mockResolvedValue(new Response("%PDF-1.3", { status: 200, headers: { "Content-Type": "application/pdf" } }));
  onChangeFilters.mockClear();
  vi.stubGlobal("fetch", fetched);
  URL.createObjectURL = vi.fn(() => "blob:report");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

async function open() {
  const user = userEvent.setup();
  render(<ReportPdfViewer {...props} />);
  await screen.findByTestId("page-3");
  return user;
}

describe("ReportPdfViewer", () => {
  it("reads the PDF of the filters and shows its pages", async () => {
    await open();

    expect(fetched).toHaveBeenCalledWith(props.pdfHref, expect.anything());
    expect(screen.getByTestId("document")).toHaveAttribute("data-file", "blob:report");
    expect(screen.getByRole("spinbutton", { name: "Page number" })).toHaveValue(1);
    expect(screen.getByText("/ 3")).toBeTruthy();
  });

  it("zooms and rotates the pages", async () => {
    const user = await open();
    const width = () => Number(screen.getByTestId("page-1").getAttribute("data-width"));
    const before = width();

    await user.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(screen.getByText("110%")).toBeTruthy();
    expect(width()).toBeGreaterThan(before);

    await user.click(screen.getByRole("button", { name: "Rotate" }));
    expect(screen.getByTestId("page-1")).toHaveAttribute("data-rotate", "90");
  });

  it("downloads the same file, and offers the CSV and the filters under More", async () => {
    const user = await open();

    const download = screen.getByRole("link", { name: "Download PDF" });
    expect(download).toHaveAttribute("href", "blob:report");
    expect(download).toHaveAttribute("download", props.fileName);

    await user.click(screen.getByRole("button", { name: "More actions" }));
    expect(await screen.findByRole("menuitem", { name: "Download CSV" })).toHaveAttribute("href", props.csvHref);
    await user.click(screen.getByRole("menuitem", { name: "Change filters" }));
    expect(onChangeFilters).toHaveBeenCalled();
  });

  it("opens the list of pages from the menu button", async () => {
    const user = await open();
    expect(screen.queryByText("Thumbnail 2")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Pages" }));

    expect(screen.getByText("Thumbnail 2")).toBeTruthy();
  });

  it("says why when the file cannot be read", async () => {
    fetched.mockResolvedValue(new Response("Only HR and managers read reports.", { status: 403 }));
    render(<ReportPdfViewer {...props} />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Only HR and managers read reports.");
    expect(screen.queryByTestId("document")).toBeNull();
  });
});

describe("ReportPdfViewer while the file is on its way", () => {
  it("says that the report is being made instead of showing a blank box", () => {
    fetched.mockReturnValue(new Promise(() => undefined));
    render(<ReportPdfViewer {...props} />);

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Generating your report");
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByRole("toolbar")).toBeNull();
  });
});

describe("ReportPdfViewer when the answer is not the report", () => {
  const SESSION = "Your session ended. Log in again to see the report.";

  it("says the session ended when the guard sends the login page instead", async () => {
    const login = new Response("<html>Log in</html>", { status: 200, headers: { "Content-Type": "text/html" } });
    Object.defineProperty(login, "redirected", { value: true });
    fetched.mockResolvedValue(login);

    render(<ReportPdfViewer {...props} />);

    expect(await screen.findByRole("alert")).toHaveTextContent(SESSION);
    expect(screen.queryByTestId("document")).toBeNull();
  });
});

describe("ReportPdfViewer zoom on a small screen", () => {
  it("goes up to 300% and stops there", async () => {
    const user = await open();
    const zoomIn = screen.getByRole("button", { name: "Zoom in" });

    for (let click = 0; click < 10; click += 1) await user.click(zoomIn);

    expect(screen.getByText("300%")).toBeTruthy();
    expect(zoomIn).toBeDisabled();
  });
});
