import type { TabAction } from "@/components/tab-action-shared";

// The app's places, defined once for the phone's native tab bar and the browser preview's bar.
export const tabList = [
  {
    name: "(ledger)",
    title: "Ledger",
    sf: { default: "book.closed", selected: "book.closed.fill" },
    md: "menu_book",
    web: "menu_book",
  },
  {
    name: "(history)",
    title: "History",
    sf: { default: "clock", selected: "clock.fill" },
    md: "history",
    web: "history",
  },
] as const;

export const tabAction: TabAction = { title: "New invoice", sf: "plus", md: "add", web: "add", href: "/capture" };
