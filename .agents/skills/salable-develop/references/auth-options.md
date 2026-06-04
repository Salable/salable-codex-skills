# Auth Recommendations

Use this when no real app authentication exists. Stop payment-taking Salable integration work until auth is in place, unless the current assignment explicitly includes adding auth.

## Exit Rule

If the app lacks real authentication, do not implement checkout, entitlement checks, subscription management, usage recording, or account routes on top of demo identity. Recommend auth first, or implement the app's auth layer first when that work is explicitly in scope.

The minimum auth outcome for Salable development is a backend session helper that can require sign-in and map the current session to stable app-owned `owner` and `granteeId` values. Pricing pages may remain public, but checkout, account, subscription, entitlement, usage, and payment return pages that reveal account state must be authenticated.

## Stack Recommendations

- Next.js: Auth.js first. Alternatives: Clerk, Supabase Auth, Firebase Authentication.
- React SPA with separate backend: Auth0 or Clerk first. Alternatives: Firebase Authentication, Supabase Auth.
- Node.js backend: Better Auth or Auth0 first. Alternatives: Passport.js, SuperTokens.
- Django: Django Allauth or Auth0.
- FastAPI or Flask: Authlib or SuperTokens.
- Ruby on Rails: Devise. Alternatives: Auth0, Clerk.
- Laravel/PHP: Laravel Breeze or Jetstream with Sanctum. Alternative: Auth0.
- Go: Ory Kratos or Auth0. Alternative: SuperTokens.

## Response Template

```text
Authentication is required before payment-taking Salable integration work. I am stopping here because no auth layer was found. For <stack>, use <primary>. Alternatives: <alternatives>. After auth is in place and the session can map to stable owner and grantee IDs selected by /salable-design, rerun /salable-develop.
```
