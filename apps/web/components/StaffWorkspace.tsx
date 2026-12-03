import {
  Activity,
  ArrowUpRight,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  MessageSquare,
  MountainSnow,
  PackageCheck,
  Tag,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import type { Member } from "./StaffOperations";

const areas = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "orders", label: "Orders", icon: PackageCheck, access: "fulfillment" },
  {
    id: "queue",
    label: "Work queue",
    icon: ClipboardList,
    access: "fulfillment",
  },
  {
    id: "support",
    label: "Customer requests",
    icon: MessageSquare,
    access: "fulfillment",
  },
  { id: "catalog", label: "Catalog", icon: Boxes, access: "catalog" },
  { id: "promotions", label: "Promotions", icon: Tag, access: "catalog" },
  { id: "team", label: "Team & audit", icon: UsersRound, access: "manager" },
  { id: "activity", label: "Shop activity", icon: Activity, access: "manager" },
] as const;
export type StaffArea = (typeof areas)[number]["id"];
export function StaffWorkspace({
  member,
  area,
  select,
  signOut,
  counts,
  children,
}: {
  member: Member;
  area: StaffArea;
  select: (area: StaffArea) => void;
  signOut: ReactNode;
  counts: Partial<Record<StaffArea, number>>;
  children: ReactNode;
}) {
  const visible = areas.filter(
    (a) =>
      !("access" in a) || member.role === "manager" || a.access === member.role,
  );
  const current = visible.find((a) => a.id === area) ?? visible[0];
  const Icon: LucideIcon = current.icon;
  return (
    <div className="workspace">
      <aside className="staff-sidebar">
        <a className="staff-brand" href="/">
          <MountainSnow size={26} /> Fieldwork
        </a>
        <nav aria-label="Staff navigation">
          {visible.map(({ id, label, icon: Glyph }) => (
            <button
              key={id}
              aria-current={area === id ? "page" : undefined}
              onClick={() => select(id)}
            >
              <Glyph size={18} />
              {label}
            </button>
          ))}
        </nav>
        <div className="staff-identity">
          <strong>{member.login}</strong>
          <small>{member.role}</small>
          {signOut}
        </div>
      </aside>
      <section className="staff-content">
        <div className="staff-title">
          <Icon size={28} />
          <h1>{current.label}</h1>
        </div>
        {area === "overview" && (
          <div className="staff-tiles">
            {visible
              .filter((a) => counts[a.id] != null)
              .map(({ id, label, icon: Glyph }) => (
                <button key={id} onClick={() => select(id)}>
                  <Glyph size={22} />
                  <span>
                    {id === "orders"
                      ? "Recent orders"
                      : id === "catalog"
                        ? "Catalog variants"
                        : id === "promotions"
                          ? "Active codes"
                          : label}
                  </span>
                  {counts[id] != null && <strong>{counts[id]}</strong>}
                  <ArrowUpRight size={16} />
                </button>
              ))}
          </div>
        )}
        {children}
      </section>
    </div>
  );
}
