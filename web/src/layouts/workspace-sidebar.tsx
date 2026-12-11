"use client";

import { Accordion as AccordionPrimitive } from "@base-ui/react/accordion";
import { PanelLeft } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps, ReactNode } from "react";
import { useState } from "react";

import { BrandLogo } from "@/components/atoms/brand-logo";
import { MaskIcon } from "@/components/atoms/mask-icon";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInput,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import type { WorkspaceNavigationItem } from "@/constants/workspace-navigation";
import { WORKSPACE_NAVIGATION } from "@/constants/workspace-navigation";
import { useSignInSplash } from "@/stores/sign-in-splash";
import type { WorkspaceRole } from "@/types/role";

// The label stays in the layout in both states and the button clips it, as in the shadcn
// sidebar. The row takes its final size at once: the sidebar container animates the width.
const LABEL_CLASS =
  "min-w-0 origin-left flex-1 whitespace-normal wrap-break-word transition-[opacity,scale] delay-75 duration-(--pms-motion-disclosure) ease-pms-enter motion-reduce:transition-none group-data-[collapsible=icon]:scale-95 group-data-[collapsible=icon]:opacity-0 group-data-[collapsible=icon]:-ms-3 group-data-[collapsible=icon]:w-0 group-data-[collapsible=icon]:flex-none group-data-[collapsible=icon]:delay-0 group-data-[collapsible=icon]:whitespace-nowrap";

// The size sits on the label: on the button, the class merger would read it as a text color.
const NESTED_LABEL_CLASS = "text-pms-label [font-weight:inherit]";

const ROW_CLASS =
  "h-auto min-h-12 gap-3 rounded-pms-control p-3 font-medium text-(color:--pms-nav-text) transition-none [&>span:last-child]:text-clip group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-12! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-3! hover:not-data-active:bg-(--pms-nav-item-hover) hover:not-data-active:text-(color:--pms-nav-text) active:not-data-active:bg-(--pms-nav-item-pressed) active:not-data-active:text-(color:--pms-nav-text)";

/** A top-level item that holds the current page: the brand gradient with white text on it. */
const TOP_ROW_CLASS =
  " data-active:bg-transparent data-active:bg-(image:--pms-nav-active-gradient) data-active:font-medium data-active:text-(color:--pms-nav-active-text) data-active:hover:bg-transparent data-active:active:bg-transparent data-active:active:brightness-95";

/** A nested item that holds the current page. The focus ring sits inside: the panel clips. */
const NESTED_ROW_CLASS =
  " focus-visible:-outline-offset-3 data-active:bg-(--pms-nav-current) data-active:font-semibold data-active:text-(color:--pms-nav-current-text) data-active:hover:bg-(--pms-nav-current) data-active:active:bg-(--pms-nav-current) data-active:active:brightness-95";

interface NavigationEntryProps {
  item: WorkspaceNavigationItem;
  pathname: string;
  isSearching: boolean;
  onNavigate: () => void;
  nested?: boolean;
}

function NavigationEntry({ item, pathname, isSearching, onNavigate, nested = false }: NavigationEntryProps) {
  const { isMobile, state, setOpen } = useSidebar();
  const [expanded, setExpanded] = useState<boolean>();
  const isActive = matchesNavigationItem(item, pathname);
  const rowClass = ROW_CLASS + (nested ? NESTED_ROW_CLASS : TOP_ROW_CLASS);
  const content = (
    <>
      {item.icon && <MaskIcon file={`navigation/${item.icon}`} />}
      <span className={nested ? `${LABEL_CLASS} ${NESTED_LABEL_CLASS}` : LABEL_CLASS}>{item.label}</span>
    </>
  );

  if (!item.children) {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          isActive={isActive}
          tooltip={item.label}
          aria-label={item.label}
          className={rowClass}
          render={
            <Link href={item.href ?? "/"} aria-current={pathname === item.href ? "page" : undefined} onNavigate={onNavigate} />
          }
        >
          {content}
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  }

  const isRail = !isMobile && state === "collapsed";
  const isExpanded = !isRail && (isSearching || (expanded ?? isActive));

  return (
    <SidebarMenuItem>
      <AccordionPrimitive.Root
        value={isExpanded ? [item.label] : []}
        onValueChange={(value) => {
          if (isRail) setOpen(true);
          setExpanded(value.includes(item.label));
        }}
      >
        <AccordionPrimitive.Item value={item.label}>
          <AccordionPrimitive.Header className="flex">
            <SidebarMenuButton
              isActive={isActive}
              tooltip={item.label}
              aria-label={item.label}
              className={rowClass}
              render={<AccordionPrimitive.Trigger />}
            >
              {content}
              <MaskIcon
                file={`navigation/${isExpanded ? "chevron-down" : "chevron-right"}`}
                className={`group-data-[collapsible=icon]:hidden ${nested ? "size-5" : "size-6"}`}
              />
            </SidebarMenuButton>
          </AccordionPrimitive.Header>
          {/* The rail shows icons only: unmount the children there instead of
              waiting for the close animation, which would leave them over the rail. */}
          {!isRail && (
            <AccordionPrimitive.Panel className="overflow-hidden data-open:animate-[accordion-down_var(--pms-motion-disclosure)_var(--ease-pms-enter)] data-closed:animate-[accordion-up_var(--pms-motion-disclosure)_var(--ease-pms-enter)]">
              <SidebarMenu className="ms-6 mt-1 w-auto gap-2 border-s border-sidebar-border ps-3 lg:gap-1">
                {item.children.map((child) => (
                  <NavigationEntry
                    key={child.label}
                    item={child}
                    pathname={pathname}
                    isSearching={isSearching}
                    onNavigate={onNavigate}
                    nested
                  />
                ))}
              </SidebarMenu>
            </AccordionPrimitive.Panel>
          )}
        </AccordionPrimitive.Item>
      </AccordionPrimitive.Root>
    </SidebarMenuItem>
  );
}

function matchesNavigationItem(item: WorkspaceNavigationItem, pathname: string): boolean {
  if (item.children) {
    return item.children.some((child) => matchesNavigationItem(child, pathname));
  }

  // The templates sit under /reviews in the address, and have their own items in the menu.
  const isElsewhere = item.href === "/reviews" && pathname.startsWith("/reviews/templates/");

  return Boolean(
    item.href &&
    (pathname === item.href || (item.href !== "/" && !isElsewhere && pathname.startsWith(item.href + "/"))),
  );
}

/** A match keeps its whole branch. A parent without a match keeps the children that match. */
function filterNavigation(items: readonly WorkspaceNavigationItem[], query: string): readonly WorkspaceNavigationItem[] {
  return items.flatMap((item) => {
    if (item.label.toLowerCase().includes(query)) return [item];
    const children = item.children ? filterNavigation(item.children, query) : [];
    return children.length > 0 ? [{ ...item, children }] : [];
  });
}

function CompanyBlock({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();

  return (
    <div data-slot="workspace-company" className="flex min-w-0 items-center gap-2.5">
      <span
        aria-hidden="true"
        className="flex size-12 shrink-0 items-center justify-center rounded-pms-control bg-primary text-pms-section-title text-primary-foreground"
      >
        {initials}
      </span>
      <span className="grid min-w-0 wrap-break-word text-(color:--pms-nav-text-muted)">
        <span className="text-pms-table font-semibold">{name}</span>
        <span className="text-pms-label">Main Company</span>
      </span>
    </div>
  );
}

interface WorkspaceSidebarProps {
  role: WorkspaceRole;
  /** From the employee record of the user. Without one, no company shows. */
  companyName?: string | null;
  mobileAccountMenu: ReactNode;
}

/**
 * The logo of the sidebar. Its icon turns each time it appears: once on a refresh, and in step
 * with the sidebar as it closes or opens. Not after a login, where the splash lands its own logo
 * on it upright.
 */
function SidebarBrand({ turn, ...props }: Omit<ComponentProps<typeof BrandLogo>, "motion"> & { turn: "turn" | "open" | "close" }) {
  // Chosen as the logo appears: a change later would start the animation again.
  const [motion] = useState(() => (useSignInSplash.getState().isOpen ? undefined : turn));
  return <BrandLogo motion={motion} role="img" {...props} />;
}

export function WorkspaceSidebar({ role, companyName, mobileAccountMenu }: WorkspaceSidebarProps) {
  const pathname = usePathname();
  const { isMobile, state, setOpenMobile } = useSidebar();
  const [query, setQuery] = useState("");
  const isRail = !isMobile && state === "collapsed";
  // Until the sidebar is first closed or opened, a logo that appears is that of a page loading.
  const [firstState] = useState(state);
  const [hasToggled, setHasToggled] = useState(false);
  if (!hasToggled && state !== firstState) setHasToggled(true);
  // The rail has no search box, so it never hides an item.
  const search = isRail ? "" : query.trim().toLowerCase();
  const items = search ? filterNavigation(WORKSPACE_NAVIGATION[role], search) : WORKSPACE_NAVIGATION[role];

  function closeMobileSidebar() {
    setOpenMobile(false);
  }

  return (
    <Sidebar collapsible="icon" className="font-sans">
      <SidebarHeader className="gap-4 p-4 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:px-0">
        {isRail ? (
          <SidebarBrand key="rail" turn="close" isIconOnly aria-label="HRDotNet" className="size-10" />
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              {/* The sign in splash flies its logo onto this one. */}
              <SidebarBrand
                key="full"
                turn={hasToggled ? "open" : "turn"}
                aria-label="HRDotNet Performance"
                data-brand-logo
                className="w-full max-w-69.5 min-w-0"
              />
              {isMobile && (
                <Button
                  type="button"
                  variant="plain"
                  size="icon"
                  aria-label="Collapse navigation"
                  className="min-h-pms-touch min-w-pms-touch shrink-0"
                  onClick={closeMobileSidebar}
                >
                  <PanelLeft aria-hidden="true" />
                </Button>
              )}
            </div>
            {companyName && <CompanyBlock name={companyName} />}
            <div className="relative text-(color:--pms-nav-text)">
              <MaskIcon file="navigation/search" className="pointer-events-none absolute start-3 top-3 size-6" />
              <SidebarInput
                type="search"
                aria-label="Search menu"
                placeholder="Search"
                className="h-12 rounded-pms-control ps-11 text-pms-table placeholder:text-(color:--pms-nav-text)"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          </>
        )}
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Workspace navigation" className="pb-4">
          <SidebarGroup className="px-4 py-0 group-data-[collapsible=icon]:px-1.5">
            <SidebarGroupContent>
              <SidebarMenu className="gap-2 lg:gap-1">
                {items.map((item) => (
                  <NavigationEntry
                    key={item.label}
                    item={item}
                    pathname={pathname}
                    isSearching={Boolean(search)}
                    onNavigate={closeMobileSidebar}
                  />
                ))}
              </SidebarMenu>
              <p role="status" className="px-3 text-pms-label text-(color:--pms-nav-text-muted)">
                {items.length === 0 ? "No matches" : ""}
              </p>
            </SidebarGroupContent>
          </SidebarGroup>
        </nav>
      </SidebarContent>
      {isMobile && <SidebarFooter className="border-t border-sidebar-border">{mobileAccountMenu}</SidebarFooter>}
    </Sidebar>
  );
}
