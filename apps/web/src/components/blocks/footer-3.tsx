"use client";

import { motion } from "motion/react";
import { ArrowRight } from "lucide-react";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950";

export default function Footer3() {
  const footerLinks = [
    {
      title: "Services & solutions",
      links: [
        { text: "Penetration testing", href: "#" },
        { text: "Security audits", href: "#" },
        { text: "Threat intelligence", href: "#" },
        { text: "Incident response", href: "#" },
        { text: "Compliance services", href: "#" },
      ],
    },
    {
      title: "Company",
      links: [
        { text: "About us", href: "#" },
        { text: "Careers", href: "#" },
        { text: "Contact", href: "#" },
        { text: "Book a meeting", href: "#" },
        { text: "FAQ", href: "#" },
      ],
    },
  ];

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.06 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 16 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.6,
        ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
      },
    },
  };

  return (
    <footer className="w-full bg-white dark:bg-neutral-950">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-80px" }}
      >
        <motion.button
          type="button"
          variants={itemVariants}
          className="group relative w-full cursor-pointer overflow-hidden border-y border-neutral-200 bg-white px-4 py-12 text-left transition-colors duration-300 hover:bg-neutral-950 focus-visible:bg-neutral-950 focus-visible:outline-none sm:px-6 lg:px-8 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:bg-white dark:focus-visible:bg-white"
        >
          <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-6">
            <h2 className="text-lg font-medium tracking-tight text-neutral-950 transition-colors duration-300 group-hover:text-white group-focus-visible:text-white sm:text-2xl dark:text-white dark:group-hover:text-neutral-950 dark:group-focus-visible:text-neutral-950">
              Schedule a security assessment for your business
            </h2>
            <ArrowRight
              className="h-7 w-7 shrink-0 text-neutral-950 transition-[color,transform] duration-300 group-hover:translate-x-1 group-hover:text-white group-focus-visible:text-white dark:text-white dark:group-hover:text-neutral-950 dark:group-focus-visible:text-neutral-950"
              strokeWidth={1.75}
            />
          </div>
        </motion.button>

        <div className="px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <motion.div
            variants={itemVariants}
            className="mx-auto grid w-full max-w-[1400px] grid-cols-1 gap-12 lg:grid-cols-[1fr_auto] lg:gap-16"
          >
            <div>
              <p className="max-w-md text-base leading-relaxed text-neutral-600 dark:text-neutral-400 sm:text-lg">
                CyberGuard provides enterprise-grade cybersecurity solutions
                that protect your infrastructure from emerging threats,
                reliably.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 sm:gap-12 lg:gap-16">
              {footerLinks.map((section) => (
                <div key={section.title}>
                  <h3 className="mb-4 text-sm font-medium text-neutral-950 dark:text-white sm:mb-6 sm:text-base">
                    {section.title}
                  </h3>
                  <ul className="space-y-3">
                    {section.links.map((link) => (
                      <li key={link.text}>
                        <a
                          href={link.href}
                          className={`rounded-sm text-sm text-neutral-600 transition-colors duration-200 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white sm:text-base ${focusRing}`}
                        >
                          {link.text}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </motion.div>
        </div>

        <div className="border-t border-neutral-200 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 dark:border-neutral-800">
          <motion.p
            variants={itemVariants}
            className="mx-auto w-full max-w-[1400px] text-right text-sm text-neutral-500 dark:text-neutral-400"
          >
            © 2026 CyberGuard Security. All rights reserved.
          </motion.p>
        </div>
      </motion.div>
    </footer>
  );
}
