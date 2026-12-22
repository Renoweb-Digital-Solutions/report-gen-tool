import ContactPage from "../components/resources/ContactPage";
import { resourceMetadata } from "../data/resources";

export const metadata = resourceMetadata({
  title: "Contact Flawdits: Sales, Support & Agency Enquiries",
  description:
    "Reach the Flawdits team for product support, white-label agency plans, partnerships or press enquiries.",
  path: "/contact",
});

export default function ContactRoute() {
  return <ContactPage />;
}
