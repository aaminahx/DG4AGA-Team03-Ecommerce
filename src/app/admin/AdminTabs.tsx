
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const TABS = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/returns", label: "Returns" },
  { href: "/admin/enquiries", label: "Enquiries" },
];

export default function AdminTabs() {
  const pathname = usePathname();

  const [newEnquiries, setNewEnquiries] = useState(0);
  const [ordersToAction, setOrdersToAction] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const loadNotifications = async () => {
      try {
        const [enquiriesResponse, ordersResponse] =
          await Promise.all([
            fetch("/api/admin/enquiries", {
              cache: "no-store",
            }),
            fetch("/api/admin/orders/count", {
              cache: "no-store",
            }),
          ]);

        if (enquiriesResponse.ok) {
          const result = await enquiriesResponse.json();

          if (
            !cancelled &&
            Array.isArray(result.enquiries)
          ) {
            const count = result.enquiries.filter(
              (enquiry: { status?: string }) =>
                enquiry.status === "new"
            ).length;

            setNewEnquiries(count);
          }
        }

        if (ordersResponse.ok) {
          const result = await ordersResponse.json();

          if (
            !cancelled &&
            typeof result.count === "number"
          ) {
            setOrdersToAction(result.count);
          }
        }
      } catch (error) {
        console.error(
          "Could not load admin notifications:",
          error
        );
      }
    };

    loadNotifications();

    const interval = window.setInterval(
      loadNotifications,
      60000
    );

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [pathname]);

  return (
    <nav className="adm-tabs" aria-label="Admin">
      {TABS.map((tab) => {
        const active =
          tab.href === "/admin"
            ? pathname === "/admin"
            : pathname === tab.href ||
              pathname.startsWith(tab.href + "/");

        const badgeCount =
          tab.href === "/admin/orders"
            ? ordersToAction
            : tab.href === "/admin/enquiries"
              ? newEnquiries
              : 0;

        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={
              active ? "adm-tab adm-tab-on" : "adm-tab"
            }
            aria-current={active ? "page" : undefined}
          >
            {tab.label}

            {badgeCount > 0 && (
              <span
                className="adm-tab-badge"
                aria-label={`${badgeCount} ${
                  tab.href === "/admin/orders"
                    ? "orders awaiting action"
                    : "new enquiries"
                }`}
              >
                {badgeCount > 99 ? "99+" : badgeCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
