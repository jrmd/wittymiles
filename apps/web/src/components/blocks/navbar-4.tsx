"use client";

import { useState } from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  BookOpen01Icon,
  BoxesIcon,
  Cancel01Icon,
  CustomerSupportIcon,
  Layers01Icon,
  Menu01Icon,
  News01Icon,
  SecurityCheckIcon,
  UsersIcon,
  WorkflowIcon,
} from "@hugeicons/core-free-icons";
import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@ui-sdk/react/accordion";
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogTrigger,
} from "@ui-sdk/react/dialog";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@ui-sdk/react/navigation-menu";

const cx = (...c: (string | false | null | undefined)[]) =>
  c.filter(Boolean).join(" ");

const canvas = "bg-white dark:bg-neutral-950";
const paper = "bg-white dark:bg-neutral-900";
const backdrop = "bg-neutral-900/25 dark:bg-neutral-950/60";
const text1 = "text-neutral-900 dark:text-neutral-100";
const text2 = "text-neutral-900/80 dark:text-neutral-100/80";
const text3 = "text-neutral-900/66 dark:text-neutral-100/66";
const typeHeadingLg = "text-[32px]/[36px] font-[450] tracking-[-0.015em]";
const typeHeadingXs = "text-[16px]/[20px] font-[450] tracking-[-0.015em]";
const typeBody = "text-[14px]/[20px] font-normal";
const typeCaption = "text-[12px]/[16px] font-normal tabular-nums";
const topBar =
  "border-b border-neutral-900/8 bg-white dark:border-neutral-100/8 dark:bg-neutral-900";
const ruleTop = "border-t border-neutral-900/8 dark:border-neutral-100/8";
const ruleEnd = "border-e border-neutral-900/8 dark:border-neutral-100/8";
const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rb-accent,oklch(20.5%_0_0))] dark:focus-visible:outline-[var(--rb-accent,oklch(100%_0_0))]";
const primaryButton =
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap select-none transition-[color,background-color,border-color,box-shadow,outline-color,scale,filter] duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] active:scale-[0.98] active:duration-[60ms] motion-reduce:active:scale-100 disabled:cursor-not-allowed aria-busy:cursor-progress focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rb-accent,oklch(20.5%_0_0))] dark:focus-visible:outline-[var(--rb-accent,oklch(100%_0_0))] bg-[linear-gradient(180deg,color-mix(in_oklab,var(--rb-accent,oklch(20.5%_0_0))_84%,white),color-mix(in_oklab,var(--rb-accent,oklch(20.5%_0_0))_94%,black))] text-[var(--rb-accent-fg,oklch(100%_0_0))] shadow-[inset_0_2px_0_-1px_rgb(255_255_255/0.2),inset_0_-2px_0_-1px_rgb(0_0_0/0.3),inset_0_0_0_1px_color-mix(in_oklab,var(--rb-accent,oklch(20.5%_0_0))_88%,black),0_1px_1px_rgb(0_0_0/0.22),0_2px_5px_-2px_rgb(0_0_0/0.3)] hover:not-disabled:brightness-110 active:shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--rb-accent,oklch(20.5%_0_0))_88%,black),inset_0_1px_2px_rgb(0_0_0/0.42)] disabled:opacity-40 disabled:shadow-none dark:bg-[linear-gradient(180deg,color-mix(in_oklab,var(--rb-accent,oklch(100%_0_0))_84%,white),color-mix(in_oklab,var(--rb-accent,oklch(100%_0_0))_94%,black))] dark:text-[var(--rb-accent-fg,oklch(20.5%_0_0))] dark:shadow-[inset_0_2px_0_-1px_rgb(255_255_255/0.2),inset_0_-2px_0_-1px_rgb(0_0_0/0.3),inset_0_0_0_1px_color-mix(in_oklab,var(--rb-accent,oklch(100%_0_0))_88%,black),0_1px_1px_rgb(0_0_0/0.66),0_2px_5px_-2px_rgb(0_0_0/0.9)] dark:active:shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--rb-accent,oklch(100%_0_0))_88%,black),inset_0_1px_2px_rgb(0_0_0/0.42)] dark:disabled:shadow-none";
const secondaryButton =
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap select-none transition-[color,background-color,border-color,box-shadow,outline-color,scale,filter] duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] active:scale-[0.98] active:duration-[60ms] motion-reduce:active:scale-100 disabled:cursor-not-allowed aria-busy:cursor-progress focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rb-accent,oklch(20.5%_0_0))] dark:focus-visible:outline-[var(--rb-accent,oklch(100%_0_0))] border border-neutral-900/12 bg-white text-neutral-900 shadow-[0_1px_2px_-1px_rgb(0_0_0/0.12)] hover:not-disabled:border-neutral-900/32 hover:not-disabled:bg-linear-to-b hover:not-disabled:from-neutral-900/3 hover:not-disabled:to-neutral-900/3 active:shadow-[inset_0_1px_2px_rgb(0_0_0/0.12)] disabled:border-neutral-900/8 disabled:text-neutral-900/40 disabled:shadow-none dark:border-neutral-100/14 dark:bg-neutral-900 dark:text-neutral-100 dark:shadow-[0_1px_2px_-1px_rgb(0_0_0/0.36)] dark:hover:not-disabled:border-neutral-100/32 dark:hover:not-disabled:from-neutral-100/3 dark:hover:not-disabled:to-neutral-100/3 dark:active:shadow-[inset_0_1px_2px_rgb(0_0_0/0.4)] dark:disabled:border-neutral-100/8 dark:disabled:text-neutral-100/40";
const ghostButton =
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap select-none transition-[color,background-color,border-color,box-shadow,outline-color,scale,filter] duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] active:scale-[0.98] active:duration-[60ms] motion-reduce:active:scale-100 disabled:cursor-not-allowed aria-busy:cursor-progress focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rb-accent,oklch(20.5%_0_0))] dark:focus-visible:outline-[var(--rb-accent,oklch(100%_0_0))] bg-transparent text-neutral-900 hover:not-disabled:bg-neutral-900/5 active:bg-neutral-900/8 aria-pressed:bg-neutral-900/9 disabled:text-neutral-900/40 dark:text-neutral-100 dark:hover:not-disabled:bg-neutral-100/5 dark:active:bg-neutral-100/8 dark:aria-pressed:bg-neutral-100/9 dark:disabled:text-neutral-100/40";
const ghostButtonMuted =
  "relative inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap select-none transition-[color,background-color,border-color,box-shadow,outline-color,scale,filter] duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] active:scale-[0.98] active:duration-[60ms] motion-reduce:active:scale-100 disabled:cursor-not-allowed aria-busy:cursor-progress focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rb-accent,oklch(20.5%_0_0))] dark:focus-visible:outline-[var(--rb-accent,oklch(100%_0_0))] bg-transparent text-neutral-900/80 hover:not-disabled:bg-neutral-900/5 hover:not-disabled:text-neutral-900 active:bg-neutral-900/8 aria-expanded:bg-neutral-900/5 aria-expanded:text-neutral-900 disabled:text-neutral-900/40 dark:text-neutral-100/80 dark:hover:not-disabled:bg-neutral-100/5 dark:hover:not-disabled:text-neutral-100 dark:active:bg-neutral-100/8 dark:aria-expanded:bg-neutral-100/5 dark:aria-expanded:text-neutral-100 dark:disabled:text-neutral-100/40";
const buttonMd =
  "h-8 gap-2 rounded-[var(--rb-r-sm,6px)] px-4 text-[14px]/[16px] font-[450]";
const buttonLg =
  "h-11 gap-2 rounded-[var(--rb-r-sm,6px)] px-5 text-[16px]/[20px] font-[450] tracking-[-0.01em]";
const iconButtonMd = "size-8 rounded-[var(--rb-r-sm,6px)]";
const brandMark =
  "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[var(--rb-r-sm,6px)] bg-[var(--rb-accent,oklch(20.5%_0_0))] text-[var(--rb-accent-fg,oklch(100%_0_0))] select-none dark:bg-[var(--rb-accent,oklch(100%_0_0))] dark:text-[var(--rb-accent-fg,oklch(20.5%_0_0))]";
const menuPopup =
  "min-w-48 max-w-[min(480px,calc(100vw-2rem))] overflow-x-hidden overflow-y-auto overscroll-contain rounded-[var(--rb-r-lg,10px)] border border-neutral-900/10 dark:border-neutral-100/14 bg-white dark:bg-neutral-900 p-1 text-neutral-900 dark:text-neutral-100 outline-none shadow-[0_12px_24px_-12px_rgb(0_0_0/0.2)] dark:shadow-[0_12px_24px_-12px_rgb(0_0_0/0.6)]";
const menuItem =
  "relative flex min-h-8 w-full cursor-default items-center gap-2 rounded-[var(--rb-r-sm,6px)] px-2 py-1.5 text-start text-[14px]/[16px] font-[450] text-neutral-900 outline-none select-none [&_svg]:shrink-0 [&_svg]:text-neutral-900/80 hover:bg-neutral-900/5 focus-visible:bg-neutral-900/5 data-[highlighted]:bg-neutral-900/5 aria-selected:bg-neutral-900/9 aria-disabled:cursor-not-allowed aria-disabled:text-neutral-900/40 dark:text-neutral-100 dark:[&_svg]:text-neutral-100/80 dark:hover:bg-neutral-100/5 dark:focus-visible:bg-neutral-100/5 dark:data-[highlighted]:bg-neutral-100/5 dark:aria-selected:bg-neutral-100/9 dark:aria-disabled:text-neutral-100/40";
const itemMedia =
  "flex size-8 shrink-0 items-center justify-center text-neutral-900/80 dark:text-neutral-100/80";
const itemDescription =
  "line-clamp-2 text-[13px]/[18px] text-neutral-900/80 dark:text-neutral-100/80";
const navItem =
  "flex h-8 w-full min-w-0 cursor-pointer items-center gap-2 rounded-[var(--rb-r-sm,6px)] px-2 text-start text-[14px]/[16px] font-[450] text-neutral-900/80 transition-[background-color,color] duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] [&_svg]:shrink-0 hover:bg-neutral-900/5 hover:text-neutral-900 aria-[current=page]:bg-neutral-900/9 aria-[current=page]:text-neutral-900 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--rb-accent,oklch(20.5%_0_0))] dark:focus-visible:outline-[var(--rb-accent,oklch(100%_0_0))] dark:text-neutral-100/80 dark:hover:bg-neutral-100/5 dark:hover:text-neutral-100 dark:aria-[current=page]:bg-neutral-100/9 dark:aria-[current=page]:text-neutral-100";
const skeleton =
  "rounded-[var(--rb-r-sm,6px)] bg-neutral-900/8 dark:bg-neutral-100/8";

const transition =
  "transition-[color,background-color,border-color,box-shadow,outline-color,opacity,scale] duration-[120ms] ease-[cubic-bezier(0.2,0,0,1)] active:duration-[60ms]";

const popupFade = cx(
  transition,
  "data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none",
);

type NavLink = { icon: IconSvgElement; label: string; hint: string };

const MENUS: Record<string, NavLink[]> = {
  Product: [
    {
      icon: Layers01Icon,
      label: "Platform",
      hint: "The workspace your team runs on",
    },
    {
      icon: WorkflowIcon,
      label: "Automations",
      hint: "Rules that move work forward",
    },
    {
      icon: BoxesIcon,
      label: "Integrations",
      hint: "Connect the tools you already use",
    },
    {
      icon: SecurityCheckIcon,
      label: "Security",
      hint: "Controls, audit logs and SSO",
    },
  ],
  Company: [
    {
      icon: UsersIcon,
      label: "About",
      hint: "Who we are and what we build",
    },
    {
      icon: News01Icon,
      label: "Blog",
      hint: "Product notes and engineering posts",
    },
    {
      icon: BookOpen01Icon,
      label: "Careers",
      hint: "Nine open roles across four teams",
    },
    {
      icon: CustomerSupportIcon,
      label: "Support",
      hint: "Reach a human within one hour",
    },
  ],
};

const FLAT = ["Pricing", "Changelog"];

export default function Navbar4() {
  const [menu, setMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [section, setSection] = useState<string | null>("Product");

  const closeMobile = () => {
    setMobileOpen(false);
  };

  return (
    <Dialog
      open={mobileOpen}
      onOpenChange={setMobileOpen}
      modal="trap-focus"
      closeOnOutsidePress
    >
      <div
        className={cx(
          canvas,
          text1,
          "relative flex h-full min-h-[560px] w-full flex-col overflow-hidden",
        )}
      >
        <header
          className={cx(
            topBar,
            "relative z-20 flex h-16 shrink-0 items-center gap-2 px-4 sm:px-6",
          )}
        >
          <a
            href="#"
            className={cx(focusRing, "inline-flex shrink-0 items-center gap-2")}
          >
            <span aria-hidden="true" className={cx(brandMark, "size-8")}>
              <HugeiconsIcon icon={Layers01Icon} size={16} strokeWidth={1.8} />
            </span>
            <span dir="auto" className={typeHeadingXs}>
              Halcyon
            </span>
          </a>

          <span
            aria-hidden="true"
            className={cx(ruleEnd, "mx-2 hidden h-5 w-px md:block")}
          />

          <NavigationMenu
            aria-label="Main"
            value={menu}
            onValueChange={setMenu}
            openOnHover={false}
            className="hidden md:block"
          >
            <NavigationMenuList className="flex items-center gap-0.5">
              {Object.keys(MENUS).map((key) => (
                <NavigationMenuItem key={key} value={key} className="relative">
                  <NavigationMenuTrigger
                    className={cx(ghostButtonMuted, buttonMd)}
                  >
                    {key}
                    <HugeiconsIcon
                      icon={ArrowDown01Icon}
                      size={14}
                      strokeWidth={1.8}
                      aria-hidden="true"
                      className={cx(menu === key && "rotate-180")}
                    />
                  </NavigationMenuTrigger>
                  <NavigationMenuContent
                    side="bottom"
                    align="start"
                    sideOffset={6}
                    className={cx(menuPopup, popupFade, "z-30 w-[320px]")}
                  >
                    {(MENUS[key] ?? []).map((l) => (
                      <NavigationMenuLink
                        key={l.label}
                        href="#"
                        className={menuItem}
                      >
                        <span className={itemMedia}>
                          <HugeiconsIcon
                            icon={l.icon}
                            size={16}
                            strokeWidth={1.8}
                            aria-hidden="true"
                          />
                        </span>
                        <span className="min-w-0">
                          <span dir="auto" className="block rtl:text-right">
                            {l.label}
                          </span>
                          <span
                            dir="auto"
                            className={cx(
                              itemDescription,
                              "mt-0.5 rtl:text-right",
                            )}
                          >
                            {l.hint}
                          </span>
                        </span>
                      </NavigationMenuLink>
                    ))}
                  </NavigationMenuContent>
                </NavigationMenuItem>
              ))}
              {FLAT.map((f) => (
                <NavigationMenuItem key={f}>
                  <NavigationMenuLink
                    href="#"
                    className={cx(ghostButtonMuted, buttonMd)}
                  >
                    {f}
                  </NavigationMenuLink>
                </NavigationMenuItem>
              ))}
            </NavigationMenuList>
          </NavigationMenu>

          <div className="ms-auto flex shrink-0 items-center gap-2">
            <a
              href="#"
              className={cx(secondaryButton, buttonMd, "max-sm:hidden")}
            >
              Sign in
            </a>
            <a href="#" className={cx(primaryButton, buttonMd)}>
              Get started
            </a>
            <DialogTrigger
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              className={cx(ghostButton, iconButtonMd, "md:hidden")}
            >
              <HugeiconsIcon
                icon={mobileOpen ? Cancel01Icon : Menu01Icon}
                size={18}
                strokeWidth={1.8}
                aria-hidden="true"
              />
            </DialogTrigger>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-8 sm:px-6">
          <div className="mx-auto max-w-[560px] text-center">
            <p dir="auto" className={cx(typeCaption, text3)}>
              Ship with confidence
            </p>
            <h1 dir="auto" className={cx(typeHeadingLg, "mt-2")}>
              One workspace for the whole release
            </h1>
            <p
              dir="auto"
              className={cx(typeBody, text2, "mx-auto mt-3 max-w-[420px]")}
            >
              Plan the work, run the automations and watch it land, without
              stitching six tools together.
            </p>
          </div>
          <div
            className={cx(skeleton, "mx-auto mt-8 h-[120px] max-w-[720px]")}
          />
        </div>

        <DialogBackdrop
          className={cx(backdrop, popupFade, "absolute inset-0 z-30 md:hidden")}
        />
        <DialogContent
          inline
          aria-label="Menu"
          className={cx(
            paper,
            ruleTop,
            popupFade,
            "absolute inset-x-0 top-16 bottom-0 z-40 overflow-y-auto p-3 md:hidden",
          )}
        >
          <nav aria-label="Mobile">
            <Accordion
              value={section ? [section] : []}
              onValueChange={(next) => setSection(next[0] ?? null)}
              collapsible
            >
              {Object.keys(MENUS).map((key) => (
                <AccordionItem key={key} value={key} className="mb-1">
                  <AccordionHeader>
                    <AccordionTrigger
                      className={cx(navItem, "justify-between")}
                    >
                      {key}
                      <HugeiconsIcon
                        icon={ArrowDown01Icon}
                        size={16}
                        strokeWidth={1.8}
                        aria-hidden="true"
                        className={cx(section === key && "rotate-180")}
                      />
                    </AccordionTrigger>
                  </AccordionHeader>
                  <AccordionPanel
                    render={<ul />}
                    className="ms-3 mt-0.5 space-y-0.5 overflow-hidden ps-3"
                  >
                    {(MENUS[key] ?? []).map((l) => (
                      <li key={l.label}>
                        <a href="#" onClick={closeMobile} className={navItem}>
                          <span dir="auto" className="min-w-0 truncate">
                            {l.label}
                          </span>
                        </a>
                      </li>
                    ))}
                  </AccordionPanel>
                </AccordionItem>
              ))}
            </Accordion>
            {FLAT.map((f) => (
              <a key={f} href="#" onClick={closeMobile} className={navItem}>
                {f}
              </a>
            ))}
            <div className={cx(ruleTop, "mt-3 pt-3")}>
              <a
                href="#"
                onClick={closeMobile}
                className={cx(secondaryButton, buttonLg, "w-full")}
              >
                Sign in
              </a>
            </div>
          </nav>
        </DialogContent>
      </div>
    </Dialog>
  );
}
