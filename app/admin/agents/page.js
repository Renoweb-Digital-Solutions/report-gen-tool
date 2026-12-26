/** Dedicated Paperclip route reuses the existing admin session gate and sidebar. */
import AdminWorkspace from "../AdminWorkspace";

/** Render the agent control room; server admin-cookie authorization protects its APIs. */
export default function Page() {
  return <AdminWorkspace initialSection="agents" />;
}
