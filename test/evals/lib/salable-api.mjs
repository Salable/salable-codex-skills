const DEFAULT_BASE_URL = "https://salable.app";

function normalizeList(body) {
  if (Array.isArray(body)) {
    return body;
  }
  if (Array.isArray(body?.data)) {
    return body.data;
  }
  if (Array.isArray(body?.items)) {
    return body.items;
  }
  if (Array.isArray(body?.data?.items)) {
    return body.data.items;
  }
  if (Array.isArray(body?.data?.data)) {
    return body.data.data;
  }
  return [];
}

async function salableFetch(path, { apiKey = process.env.SALABLE_API_KEY } = {}) {
  const baseUrl = process.env.SALABLE_API_BASE_URL ?? DEFAULT_BASE_URL;
  const response = await fetch(`${baseUrl}${path}`, {
    headers: {
      accept: "application/json",
      authorization: `Bearer ${apiKey}`,
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`Salable ${response.status} for ${path}: ${body.detail ?? body.title ?? JSON.stringify(body)}`);
  }
  return body;
}

export async function listProductsByName(name, options = {}) {
  const params = new URLSearchParams({ search: name, limit: "100", includeArchived: "true" });
  return normalizeList(await salableFetch(`/api/products?${params}`, options));
}

export async function listPlansByProduct(productId, options = {}) {
  const params = new URLSearchParams({
    productId,
    limit: "100",
    includeArchived: "true",
    expand: "entitlements,lineItems,product",
  });
  return normalizeList(await salableFetch(`/api/plans?${params}`, options));
}

export async function listEntitlementsByName(name, options = {}) {
  const params = new URLSearchParams({ search: name, limit: "100" });
  return normalizeList(await salableFetch(`/api/entitlements?${params}`, options));
}

