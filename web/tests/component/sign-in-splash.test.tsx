import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SignInSplash } from "@/features/auth/components/sign-in-splash";
import { WorkspaceLayout } from "@/layouts/workspace-layout";
import { useSignInSplash } from "@/stores/sign-in-splash";

vi.mock("next/image", () => ({
  default: ({ alt, ...props }: { alt: string; "data-brand-logo"?: boolean }) => (
    <span data-alt={alt} data-brand-logo={props["data-brand-logo"]} />
  ),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({ replace: vi.fn() }) }));

const splash = () => screen.queryByTestId("sign-in-splash");
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const open = () => act(() => useSignInSplash.getState().open());
const ready = () => act(() => useSignInSplash.getState().workspaceReady());

beforeEach(() => {
  vi.useFakeTimers();
  useSignInSplash.setState({ isOpen: false, isWorkspaceReady: false });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the sign in splash", () => {
  it("is not there until a login opens it", () => {
    render(<SignInSplash />);

    expect(splash()).not.toBeInTheDocument();
  });

  it("builds the whole logo from its shapes, hidden from screen readers, and says what happens", async () => {
    render(<SignInSplash />);
    open();

    // A live region that appears with its text is often not read: the text arrives after the region.
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await wait(100);
    expect(screen.getByRole("status")).toHaveTextContent("Signing you in");
    const logo = splash()!.querySelector("svg")!;
    expect(logo).toHaveAttribute("aria-hidden", "true");
    // The picture of the sidebar, so the two line up when the logo flies there.
    expect(logo).toHaveAttribute("viewBox", "0 0 1651 453");
    expect(logo.querySelectorAll(".logo-weave path")).toHaveLength(1);
    expect(logo.querySelectorAll("mask circle.logo-sweep")).toHaveLength(1);
    expect(logo.querySelectorAll("path.logo-ring")).toHaveLength(5);
    expect(logo.querySelectorAll("path.logo-letter")).toHaveLength(8);
    expect(logo.querySelectorAll("path.logo-rule")).toHaveLength(1);
    expect(logo.querySelectorAll("path.logo-tagline")).toHaveLength(11);
    // The icon turns as one: the weave and the five rings.
    expect(logo.querySelectorAll("g.logo-spin path")).toHaveLength(6);
    expect(logo.querySelector("g.logo-spin .logo-letter")).toBeNull();
    const order = [...logo.querySelectorAll<SVGPathElement>("path.logo-ring")].map((ring) =>
      ring.style.getPropertyValue("--pms-logo-index"),
    );
    expect(order).toEqual(["0", "1", "2", "3", "4"]);
  });

  it("stays for the whole build-up even when the workspace is ready at once", async () => {
    render(<SignInSplash />);
    open();
    ready();

    await wait(2100);
    expect(splash()).toHaveAttribute("data-leaving", "false");
    await wait(100);
    expect(splash()).toHaveAttribute("data-leaving", "true");
    await wait(240);
    expect(splash()).not.toBeInTheDocument();
  });

  /** A logo in the page, as the sidebar shows it, at the given place. */
  function sidebarLogo(width: number) {
    const target = document.body.appendChild(document.createElement("img"));
    target.setAttribute("data-brand-logo", "");
    target.getBoundingClientRect = () => ({ left: 16, top: 20, width }) as DOMRect;
    return target;
  }

  const flying = () => splash()!.querySelector<HTMLElement>("[data-part='logo']")!;
  const backdrop = () => splash()!.querySelector<HTMLElement>("[data-part='backdrop']")!;
  /** The transition of each part takes as long as the splash waits before it goes: nothing is cut off. */
  const expectExit = (token: "--pms-motion-handoff" | "--pms-motion-disclosure") => {
    expect(backdrop().style.opacity).toBe("0");
    for (const part of [backdrop(), flying()]) expect(part.style.transitionDuration).toBe(`var(${token})`);
  };

  async function finishTheStory() {
    render(<SignInSplash />);
    open();
    flying().getBoundingClientRect = () => ({ left: 400, top: 300, width: 640 }) as DOMRect;
    ready();
    await wait(2200);
  }

  it("flies its logo onto the one of the sidebar, then leaves it there", async () => {
    const target = sidebarLogo(256);

    await finishTheStory();

    expect(flying().style.transform).toBe("translate(-384px, -280px) scale(0.4)");
    expectExit("--pms-motion-handoff");
    expect(flying().style.opacity).toBe("");
    // One logo at a time: the real one comes back when the flying one lands.
    expect(target.style.visibility).toBe("hidden");
    await wait(840);
    expect(splash()).toBeInTheDocument();
    await wait(60);
    expect(splash()).not.toBeInTheDocument();
    expect(target.style.visibility).toBe("");
    target.remove();
  });

  it("gives the flight its duration before anything makes the browser work out the styles", async () => {
    const target = sidebarLogo(256);
    render(<SignInSplash />);
    open();
    flying().getBoundingClientRect = () => ({ left: 400, top: 300, width: 640 }) as DOMRect;
    // Reading a box makes the browser apply the styles as they are then. A move made before the
    // duration was set runs at the short default of the transition class instead.
    const reads: string[] = [];
    splash()!.querySelector<SVGGElement>("g.logo-spin")!.getBoundingClientRect = () => {
      reads.push(`${flying().style.transform ? "moved" : "still"} ${flying().style.transitionDuration}`);
      return {} as DOMRect;
    };
    ready();

    await wait(2200);

    expect(reads.length).toBeGreaterThan(0);
    for (const read of reads) expect(read).toContain("var(--pms-motion-handoff)");
    await wait(900);
    target.remove();
  });

  it("finishes the flight when a click or a key comes during it", async () => {
    const target = sidebarLogo(256);
    await finishTheStory();

    fireEvent.click(splash()!);
    fireEvent.keyDown(window, { key: "Escape" });
    await wait(240);

    // Still in the air: one logo on screen, not two, and the flight is not cut off.
    expect(splash()).toBeInTheDocument();
    expect(target.style.visibility).toBe("hidden");
    expect(flying().style.opacity).toBe("");
    expectExit("--pms-motion-handoff");
    await wait(660);
    expect(splash()).not.toBeInTheDocument();
    expect(target.style.visibility).toBe("");
    target.remove();
  });

  it("stops the turning icon at the next fifth, where it looks as the sidebar shows it", async () => {
    const target = sidebarLogo(256);
    render(<SignInSplash />);
    open();
    flying().getBoundingClientRect = () => ({ left: 400, top: 300, width: 640 }) as DOMRect;
    const icon = splash()!.querySelector<SVGGElement>("g.logo-spin")!;
    // Turned 100 degrees at the moment the splash leaves.
    icon.style.transform = "matrix(-0.17365, 0.98481, -0.98481, -0.17365, 0, 0)";
    ready();

    await wait(2200);

    expect(icon.style.animation).toBe("none");
    expect(icon.style.transform).toBe("rotate(144deg)");
    expect(icon.style.transition).toBe("transform var(--pms-motion-handoff) var(--ease-pms-glide)");
    await wait(900);
    target.remove();
  });

  it("does not start another fifth when it has only just come to rest upright", async () => {
    const target = sidebarLogo(256);
    render(<SignInSplash />);
    open();
    flying().getBoundingClientRect = () => ({ left: 400, top: 300, width: 640 }) as DOMRect;
    const icon = splash()!.querySelector<SVGGElement>("g.logo-spin")!;
    // Half a degree into the next turn: the timer fired a frame after the turn ended.
    icon.style.transform = "matrix(0.999962, 0.008727, -0.008727, 0.999962, 0, 0)";
    ready();

    await wait(2200);

    expect(icon.style.transform).toBe("rotate(0deg)");
    await wait(900);
    target.remove();
  });

  it("only fades when the sidebar logo is not on screen", async () => {
    const hidden = sidebarLogo(0);

    await finishTheStory();

    expect(flying().style.transform).toBe("");
    expectExit("--pms-motion-disclosure");
    expect(flying().style.opacity).toBe("0");
    await wait(240);
    expect(splash()).not.toBeInTheDocument();
    hidden.remove();
  });

  it("only fades when the user skips it", async () => {
    const target = sidebarLogo(256);
    render(<SignInSplash />);
    open();
    ready();

    fireEvent.click(splash()!);

    expect(flying().style.transform).toBe("");
    expect(target.style.visibility).toBe("");
    expectExit("--pms-motion-disclosure");
    await wait(240);
    expect(splash()).not.toBeInTheDocument();
    target.remove();
  });

  it("holds the finished logo until the workspace is ready", async () => {
    render(<SignInSplash />);
    open();
    await wait(3500);
    expect(splash()).toHaveAttribute("data-leaving", "false");

    ready();
    await wait(240);

    expect(splash()).not.toBeInTheDocument();
  });

  it("never stays longer than five seconds", async () => {
    render(<SignInSplash />);
    open();

    await wait(4700);
    expect(splash()).toHaveAttribute("data-leaving", "false");
    // The fade starts 240 ms before the five seconds are up.
    await wait(60);
    await wait(240);

    expect(splash()).not.toBeInTheDocument();
  });

  it.each(["Tab", "Enter", " "])("closes on the %j key, which does not reach the page behind", async (key) => {
    render(<SignInSplash />);
    open();

    const notPrevented = fireEvent.keyDown(window, { key });
    await wait(240);

    expect(notPrevented).toBe(false);
    expect(splash()).not.toBeInTheDocument();
  });

  it("closes on a click, before the workspace is ready too", async () => {
    render(<SignInSplash />);
    open();

    fireEvent.click(splash()!);
    await wait(240);

    expect(splash()).not.toBeInTheDocument();
  });

  it("leaves the keys of the browser alone, and listens no longer once closed", async () => {
    render(<SignInSplash />);
    open();
    expect(fireEvent.keyDown(window, { key: "F5" })).toBe(true);
    await wait(240);
    expect(splash()).toBeInTheDocument();

    fireEvent.click(splash()!);
    await wait(240);

    expect(fireEvent.keyDown(window, { key: "Tab" })).toBe(true);
  });

  it("makes nobody wait when the system asks for less motion", async () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query) => ({ matches: query.includes("reduce"), media: query }) as MediaQueryList,
    );
    render(<SignInSplash />);
    open();
    ready();

    await wait(1);
    await wait(240);

    expect(splash()).not.toBeInTheDocument();
  });

  it("starts the story again at the next login", async () => {
    render(<SignInSplash />);
    open();
    fireEvent.click(splash()!);
    await wait(240);

    open();

    expect(splash()).toHaveAttribute("data-leaving", "false");
  });
});

describe("the workspace", () => {
  it("marks its sidebar logo, where the splash logo lands", () => {
    render(
      <WorkspaceLayout role="employee" accountName="Jane Doe" firstName="Jane">
        <main>Workspace</main>
      </WorkspaceLayout>,
    );

    expect(document.querySelector("[data-brand-logo]")).toHaveAttribute("aria-label", "HRDotNet Performance");
  });

  it("says that it is ready when it comes on screen", () => {
    open();

    render(
      <WorkspaceLayout role="employee" accountName="Jane Doe" firstName="Jane">
        <main>Workspace</main>
      </WorkspaceLayout>,
    );

    expect(useSignInSplash.getState().isWorkspaceReady).toBe(true);
  });
});
