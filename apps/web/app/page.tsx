import { redirect } from "next/navigation";
import Store from "../components/Storefront";
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ product?: string; variant?: string }>;
}) {
  const { product, variant } = await searchParams;
  if (typeof product === "string" && product)
    redirect(
      "/products/" +
        encodeURIComponent(product) +
        (typeof variant === "string"
          ? "?" + new URLSearchParams({ variant })
          : ""),
    );
  return <Store />;
}
