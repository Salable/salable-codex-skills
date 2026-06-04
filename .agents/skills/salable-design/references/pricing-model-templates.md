# Pricing Model Templates

Adapt these templates to the current OpenAPI/MCP schema. Confirm exact fields before writing.

## Flat Rate

Use when every subscriber pays one fixed recurring amount.

```json
{
  "name": "Starter",
  "productId": "prod_...",
  "isActive": true,
  "trialPeriodDays": 14,
  "entitlements": ["ent_basic_projects", "ent_export_png"],
  "lineItems": [
    {
      "name": "starter_base",
      "slug": "starter_base",
      "priceType": "flat_rate",
      "intervalType": "recurring",
      "billingScheme": "flat_rate",
      "minQuantity": 1,
      "maxQuantity": 1,
      "tiersMode": null,
      "prices": [
        {
          "defaultCurrency": "USD",
          "interval": "month",
          "intervalCount": 1,
          "currencyOptions": [{ "currency": "USD", "unitAmount": 29.0 }]
        }
      ]
    }
  ]
}
```

## Per Seat

Use when price scales with users or members.

```json
{
  "name": "Team",
  "productId": "prod_...",
  "isActive": true,
  "entitlements": ["ent_team_collab", "ent_admin_controls"],
  "lineItems": [
    {
      "name": "team_seat",
      "slug": "team_seat",
      "priceType": "per_seat",
      "intervalType": "recurring",
      "billingScheme": "per_unit",
      "minQuantity": 3,
      "maxQuantity": 500,
      "allowChangingQuantity": true,
      "tiersMode": null,
      "prices": [
        {
          "defaultCurrency": "USD",
          "interval": "month",
          "intervalCount": 1,
          "currencyOptions": [{ "currency": "USD", "unitAmount": 12.0 }]
        }
      ]
    }
  ]
}
```

## Metered Usage

Use when customers pay for consumed events, credits, API calls, documents, seats over baseline, or similar usage.

```json
{
  "name": "Usage Pro",
  "productId": "prod_...",
  "isActive": true,
  "entitlements": ["ent_api_access", "ent_usage_dashboard"],
  "lineItems": [
    {
      "name": "api_calls",
      "slug": "api_calls",
      "priceType": "metered",
      "intervalType": "recurring",
      "billingScheme": "tiered",
      "tiersMode": "graduated",
      "meterSlug": "api_calls",
      "minQuantity": 1,
      "maxQuantity": 1,
      "prices": [
        {
          "defaultCurrency": "USD",
          "interval": "month",
          "intervalCount": 1,
          "currencyOptions": [
            {
              "currency": "USD",
              "unitAmount": null,
              "tiers": [
                { "upTo": "10000", "flatAmount": null, "unitAmount": 0.30 },
                { "upTo": "50000", "flatAmount": null, "unitAmount": 0.20 },
                { "upTo": "inf", "flatAmount": null, "unitAmount": 0.10 }
              ]
            }
          ]
        }
      ]
    }
  ]
}
```

## Hybrid

Use when a plan has a platform fee, seats, and usage.

```json
{
  "name": "Business",
  "productId": "prod_...",
  "isActive": true,
  "entitlements": ["ent_team_collab", "ent_advanced_reports", "ent_api_access"],
  "lineItems": [
    {
      "name": "business_base",
      "slug": "business_base",
      "priceType": "flat_rate",
      "intervalType": "recurring",
      "billingScheme": "flat_rate",
      "minQuantity": 1,
      "maxQuantity": 1,
      "tiersMode": null,
      "prices": [
        {
          "defaultCurrency": "USD",
          "interval": "month",
          "intervalCount": 1,
          "currencyOptions": [{ "currency": "USD", "unitAmount": 99.0 }]
        }
      ]
    },
    {
      "name": "business_seat",
      "slug": "business_seat",
      "priceType": "per_seat",
      "intervalType": "recurring",
      "billingScheme": "per_unit",
      "minQuantity": 5,
      "maxQuantity": 1000,
      "allowChangingQuantity": true,
      "tiersMode": null,
      "prices": [
        {
          "defaultCurrency": "USD",
          "interval": "month",
          "intervalCount": 1,
          "currencyOptions": [{ "currency": "USD", "unitAmount": 15.0 }]
        }
      ]
    },
    {
      "name": "api_calls",
      "slug": "api_calls",
      "priceType": "metered",
      "intervalType": "recurring",
      "billingScheme": "tiered",
      "tiersMode": "graduated",
      "meterSlug": "api_calls",
      "minQuantity": 1,
      "maxQuantity": 1,
      "prices": [
        {
          "defaultCurrency": "USD",
          "interval": "month",
          "intervalCount": 1,
          "currencyOptions": [
            {
              "currency": "USD",
              "unitAmount": null,
              "tiers": [
                { "upTo": "100000", "flatAmount": null, "unitAmount": 0.05 },
                { "upTo": "inf", "flatAmount": null, "unitAmount": 0.03 }
              ]
            }
          ]
        }
      ]
    }
  ]
}
```

## Common Design Checks

- Keep entitlement names stable and feature-based.
- Keep line item slugs lowercase with underscores.
- Define all prices needed for checkout cadence selection.
- Use explicit currency when plans have different default currencies.
- Do not put metered line items in checkout quantity metadata.
- Re-read saved resources before returning IDs.
