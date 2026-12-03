import "./style.css";
import "./product.css";
import "./workspace.css";
export const metadata = {
  title: "Fieldwork Supply — Outdoor gear",
  description: "Explore gear for the trail with your local shopping assistant.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
