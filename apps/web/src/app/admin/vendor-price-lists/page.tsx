"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  filterVendorPriceLists,
  type VendorPriceList,
} from "@blossompot/shared";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/admin-utils";

type PriceListResponse = {
  fetchedAt: string;
  vendors: VendorPriceList[];
};

const REFRESH_MS = 15_000;
const PAGE_SIZE = 25;

export default function AdminVendorPriceListsPage() {
  const { token } = useAuth();
  const [vendors, setVendors] = useState<VendorPriceList[]>([]);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [vendorName, setVendorName] = useState("");
  const [productName, setProductName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pages, setPages] = useState<Record<string, number>>({});

  const load = useCallback(async () => {
    if (!token) return;
    const data = await api<PriceListResponse>("/admin/vendor-price-lists", { token });
    setVendors(data.vendors);
    setFetchedAt(data.fetchedAt);
    setError(null);
  }, [token]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    load()
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load vendor price lists");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [load]);

  useEffect(() => {
    if (!token) return;
    const refresh = () => {
      load().catch((err) => setError(err instanceof Error ? err.message : "Failed to refresh vendor price lists"));
    };
    const timer = window.setInterval(refresh, REFRESH_MS);
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [load, token]);

  const visible = useMemo(
    () => filterVendorPriceLists(vendors, { vendorName, productName }),
    [vendors, vendorName, productName]
  );

  useEffect(() => {
    setPages({});
  }, [vendorName, productName]);

  return (
    <div className="space-y-6 px-4 py-4 sm:px-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Vendor price lists</h1>
        <p className="mt-1 text-sm text-slate-600">
          Each vendor has a separate product price list. A price belongs only to the vendor that sells that product.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Prices are read from the catalog and refresh automatically.
          {fetchedAt ? ` Last updated ${new Date(fetchedAt).toLocaleString()}.` : ""}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Vendor name</span>
          <input
            value={vendorName}
            onChange={(event) => setVendorName(event.target.value)}
            placeholder="Search vendor name"
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium text-slate-700">Product name</span>
          <input
            value={productName}
            onChange={(event) => setProductName(event.target.value)}
            placeholder="Search product name"
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
      </div>

      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {loading ? <p className="text-sm text-slate-500">Loading vendor price lists…</p> : null}

      {!loading && visible.length === 0 ? (
        <p className="text-sm text-slate-500">No vendors or products match these filters.</p>
      ) : null}

      {visible.map((vendor) => {
        const totalPages = Math.max(1, Math.ceil(vendor.products.length / PAGE_SIZE));
        const page = Math.min(pages[vendor.vendorSlug] ?? 1, totalPages);
        const start = (page - 1) * PAGE_SIZE;
        const rows = vendor.products.slice(start, start + PAGE_SIZE);
        return (
        <section key={vendor.vendorSlug} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
            <h2 className="text-lg font-semibold text-slate-900">{vendor.vendorName}</h2>
            <p className="text-xs text-slate-500">
              {vendor.products.length} {vendor.products.length === 1 ? "product" : "products"}
            </p>
          </div>
          {vendor.products.length === 0 ? (
            <p className="px-4 py-4 text-sm text-slate-500">No products for this vendor.</p>
          ) : (
            <>
            <div className="divide-y divide-slate-100 md:hidden">
              {rows.map((product) => (
                <article key={`${vendor.vendorSlug}-${product.slug}`} className="space-y-1 px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium text-slate-900">{product.productName}</p>
                    <p className="shrink-0 font-medium">
                      {product.price == null ? "—" : formatMoney(product.price, product.currency)}
                    </p>
                  </div>
                  <p className="text-xs text-slate-500">{product.vendorName}</p>
                  <p className="text-sm text-slate-600">{product.productDetails}</p>
                </article>
              ))}
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-white text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-2 font-medium">Vendor Name</th>
                    <th className="px-4 py-2 font-medium">Product Name</th>
                    <th className="px-4 py-2 font-medium">Product Details</th>
                    <th className="px-4 py-2 font-medium">Price</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((product) => (
                    <tr key={`${vendor.vendorSlug}-${product.slug}`} className="border-t border-slate-100 align-top">
                      <td className="px-4 py-3 whitespace-nowrap">{product.vendorName}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{product.productName}</td>
                      <td className="px-4 py-3 text-slate-600">{product.productDetails}</td>
                      <td className="px-4 py-3 whitespace-nowrap font-medium">
                        {product.price == null ? "—" : formatMoney(product.price, product.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {totalPages > 1 ? (
              <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm">
                <button
                  type="button"
                  className="rounded-lg border px-3 py-1 disabled:opacity-50"
                  disabled={page <= 1}
                  onClick={() => setPages((current) => ({ ...current, [vendor.vendorSlug]: page - 1 }))}
                >
                  Previous
                </button>
                <span>
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  className="rounded-lg border px-3 py-1 disabled:opacity-50"
                  disabled={page >= totalPages}
                  onClick={() => setPages((current) => ({ ...current, [vendor.vendorSlug]: page + 1 }))}
                >
                  Next
                </button>
              </div>
            ) : null}
            </>
          )}
        </section>
        );
      })}
    </div>
  );
}
