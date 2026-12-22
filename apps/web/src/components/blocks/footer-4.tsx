"use client";

import { motion } from "motion/react";
import { ArrowRight } from "lucide-react";

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-white dark:focus-visible:ring-offset-neutral-950";

export default function Footer4() {
  const footerColumns = [
    {
      title: "Support",
      links: [
        { text: "Documentation", href: "#" },
        { text: "Developers", href: "#" },
      ],
    },
    {
      title: "Ecosystem",
      links: [
        { text: "Whitepaper", href: "#" },
        { text: "Roadmap", href: "#" },
        { text: "Tokenomics", href: "#" },
        { text: "Community", href: "#" },
      ],
    },
    {
      title: "Developers",
      links: [
        { text: "API access", href: "#" },
        { text: "SDK", href: "#" },
      ],
    },
    {
      title: "Resources",
      links: [
        { text: "Security audit", href: "#" },
        { text: "Terms of service", href: "#" },
        { text: "Bug bounty", href: "#" },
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
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1400px]">
            <motion.div variants={itemVariants} className="py-12">
              <h2 className="text-3xl font-medium leading-[1.08] tracking-tight text-neutral-950 dark:text-white sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl">
                Decentralized finance.
                <br />
                One block at a time.
              </h2>
            </motion.div>
          </div>
        </div>

        <div className="border-y border-neutral-200 px-4 sm:px-6 lg:px-8 dark:border-neutral-800">
          <div className="mx-auto w-full max-w-[1400px]">
            <motion.div
              variants={itemVariants}
              className="grid grid-cols-1 gap-0 lg:grid-cols-[1fr_1.5fr]"
            >
              <div className="-mx-4 border-b border-neutral-200 px-4 py-8 sm:-mx-6 sm:px-6 lg:mx-0 lg:border-b-0 lg:border-r lg:px-0 lg:pr-8 dark:border-neutral-800">
                <h3 className="mb-6 text-lg font-medium tracking-tight text-neutral-950 dark:text-white sm:text-xl">
                  Stay updated on protocol developments.
                </h3>

                <form
                  className="mb-4 flex h-12 items-center rounded-full border border-neutral-200 bg-white p-1 pl-5 transition-colors duration-200 focus-within:border-neutral-400 dark:border-neutral-800 dark:bg-neutral-950 dark:focus-within:border-neutral-600"
                  onSubmit={(event) => event.preventDefault()}
                >
                  <label htmlFor="footer-4-email" className="sr-only">
                    Email address
                  </label>
                  <input
                    id="footer-4-email"
                    type="email"
                    placeholder="Enter your email address"
                    className="min-w-0 flex-1 bg-transparent text-sm text-neutral-950 placeholder:text-neutral-500 focus:outline-none dark:text-white dark:placeholder:text-neutral-500"
                  />
                  <button
                    type="submit"
                    className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-neutral-950 text-white transition-colors duration-200 hover:bg-neutral-800 active:scale-[0.98] dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 ${focusRing}`}
                    aria-label="Subscribe"
                  >
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </form>

                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  By completing this form you are signing up to receive our
                  emails and can unsubscribe at any time.
                </p>
              </div>

              <div className="py-8 lg:pl-8">
                <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-6 lg:grid-cols-4">
                  {footerColumns.map((column) => (
                    <div key={column.title}>
                      <h4 className="mb-4 text-sm font-medium text-neutral-950 dark:text-white sm:mb-6 sm:text-base">
                        {column.title}
                      </h4>
                      <ul className="space-y-3">
                        {column.links.map((link) => (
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
              </div>
            </motion.div>
          </div>
        </div>

        <div className="px-4 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-[1400px]">
            <motion.div variants={itemVariants} className="py-8">
              <div className="mb-4">
                <h2 className="text-5xl font-semibold tracking-tight text-neutral-950 dark:text-white sm:text-6xl md:text-7xl lg:text-8xl">
                  Chainblk
                </h2>
              </div>

              <div className="flex flex-col gap-3 text-sm text-neutral-500 dark:text-neutral-400 sm:flex-row sm:items-center sm:gap-4">
                <p>© 2026 Chainblk Protocol</p>
                <span
                  aria-hidden="true"
                  className="hidden h-1 w-1 rounded-full bg-neutral-300 sm:inline-block dark:bg-neutral-700"
                />
                <a
                  href="#"
                  className={`w-fit rounded-sm transition-colors duration-200 hover:text-neutral-950 dark:hover:text-white ${focusRing}`}
                >
                  Privacy policy
                </a>
                <span
                  aria-hidden="true"
                  className="hidden h-1 w-1 rounded-full bg-neutral-300 sm:inline-block dark:bg-neutral-700"
                />
                <a
                  href="#"
                  className={`w-fit rounded-sm transition-colors duration-200 hover:text-neutral-950 dark:hover:text-white ${focusRing}`}
                >
                  Terms of service
                </a>
              </div>
            </motion.div>
          </div>
        </div>
      </motion.div>
    </footer>
  );
}
