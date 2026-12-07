
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Sidebar() {
  const pathname = usePathname();

  const items = [
    { name: "Home", href: "/" },
    { name: "DriveSpace", href: "/storage" },
    { name: "Backup History", href: "/backup-history" },
  ];

  return (
    <div className="h-screen w-[250px] border-r border-[#ddd] p-4">
      <h6 className="mb-4 text-[1rem] font-medium leading-[1.6] tracking-[0.0075em] text-[rgba(0,0,0,0.87)]">
        SQL SERVER DASHBOARD
      </h6>

      <ul className="m-0 flex list-none flex-col p-0">
        {items.map((item) => {
          const isActive = pathname === item.href;

          return (
            <li key={item.href} className="m-0 p-0">
              <Link
                href={item.href}
                style={{ textDecoration: "none" }}
                className={`
                  relative flex min-h-12 w-full items-center
                  px-4 py-2
                  text-[0.875rem] font-normal
                  leading-[1.43] tracking-[0.01071em]
                  text-[rgba(0,0,0,0.95)]
                  no-underline
                  hover:no-underline
                  ${
                    isActive
                      ? "bg-[rgba(25,118,210,0.08)]"
                      : "hover:bg-[rgba(0,0,0,0.04)]"
                  }
                `}
              >
                {isActive && (
                  <span className="absolute bottom-0 left-0 top-0 w-[3px] bg-[#1976d2]" />
                )}

                {item.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
