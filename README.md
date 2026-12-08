# Carbon Footprint Tracker
This is the project.

## Configure Supabase

Create a `.env` file in the project root (the same directory as `package.json`)
from `.env.example`, then replace the placeholders with your Supabase project's
URL and anon/public key. These values belong in `.env` for local development
and in your hosting provider's environment settings for deployment; don't
hardcode them into source files.

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Find these values in your Supabase project's API settings. Use the anon/public
key, never a `service_role` or secret key in this frontend app. You can copy
`.env.example` as a starting point. Restart the Vite dev server after changing
`.env`; Vite only reads environment variables at startup.

The app also requires the Supabase database schema and policies in `supabase/`.
After linking the project with the Supabase CLI, run `supabase db push` to apply
the migrations. In the hosted Supabase project's **Authentication** settings,
enable anonymous sign-ins because the app uses anonymous authentication for
personal activity logs.

## Meal photo estimates

The Food option in **Log a daily habit** uses the Supabase Edge Function
`estimate-meal-carbon` and OpenAI's `gpt-4o-mini` vision model. The model
identifies visible ingredients, estimates portions, and returns an approximate
meal footprint. This is a prototype estimate, not a measured or independently
verified lifecycle assessment. Users review the result before saving it.

### Configure the OpenAI key securely

1. Create an OpenAI API key in your OpenAI account.
2. In your Supabase project dashboard, open **Edge Functions > Secrets** and
   add a secret named `OPENAI_API_KEY` with that key as its value.
3. Do not put this key in `.env`, `VITE_*` variables, frontend code, or a
   committed file. The function reads it server-side from `Deno.env`.
4. Link the Supabase CLI to your project if you have not already, then deploy:

   ```sh
   supabase link --project-ref <your-project-ref>
   supabase functions deploy estimate-meal-carbon
   ```

The function requires a valid Supabase user session (`verify_jwt = true` in
`supabase/config.toml`); the app's anonymous sign-in session is sufficient.
`SUPABASE_URL` and `SUPABASE_ANON_KEY` are provided to deployed Supabase
functions automatically. The `supabase/migrations/20261127190000_limit_meal_estimates.sql`
migration also adds a server-enforced limit of 10 analyses per account per day;
apply it with `supabase db push` before using the function.

### Photo privacy

- The user must accept a clear consent checkbox before the photo is sent.
- The browser resizes the photo to at most 1024 pixels, converts it to JPEG,
  and strips embedded metadata before sending it.
- The photo is sent through the authenticated Supabase function to OpenAI for
  that request. The app does not upload it to Supabase Storage or save it in
  the database. Only the ingredient summary and estimated total are saved if
  the user chooses to add the entry.
- OpenAI's API data-handling and retention terms apply to images sent for
  analysis. Review the current provider terms before enabling this feature for
  real users; do not describe the provider-side copy as zero-retention.
- The function does not log request bodies or return provider error bodies.

## Deploying to Vercel

The included `vercel.json` builds the Vite app into `dist` and sends app routes
back to the SPA entry point. The project requires Node.js 20.19 or newer, or
22.12 or newer.

Vercel does not read your local `.env` file. In your Vercel project, open
**Settings > Environment Variables** and add these variables with the values
from your local `.env` file:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Enable them for every environment where you deploy (Production, Preview, and/or
Development), then redeploy so Vite can include them in the build. Use the
Supabase anon/public key, never a service-role or secret key. Keep `.env`
local; do not commit it.

## Development

Install dependencies and start the development server:

```sh
npm install
npm run dev
```

Run `npm run build` to type-check and create a production build.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
