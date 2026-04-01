# We Picture

A personal photo wall built with React, TypeScript, and Vite. The site renders a China map, groups cities by map position, and opens a gallery when a city is selected.

## Features

- Interactive China map with animated city nodes
- Grouped city labels for entries like `青岛` and `青岛 2`
- City gallery modal and full-screen image preview
- Local session upload for quick preview
- Static photo dataset loaded from `public/photos`

## Tech Stack

- React 19
- TypeScript
- Vite

## Local Development

Install dependencies:

```bash
npm install
```

Start the dev server:

```bash
npm run dev
```

Build for production:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

## Project Structure

```text
public/
  photos/                 Static photo folders used by the site
  china-provinces.svg     Base map
src/
  data/
    initialCities.ts      City and photo dataset
    provincePresets.ts    Province anchor positions on the map
  App.tsx                 Main interaction and gallery UI
  App.css                 Main styles
```

## Content Updates

To add persistent photos that everyone can see after deployment:

1. Add image files into `public/photos/<城市名>` or another folder you want to reference.
2. Update `src/data/initialCities.ts` to include the new city or photo entries.
3. Run `npm run build` to verify the site still builds.

Session uploads from the UI are preview-only and are not saved after refresh or deployment.

## Deploy

This project can be deployed as a static Vite site on Vercel.

- Build command: `npm run build`
- Output directory: `dist`

## GitHub Upload Checklist

- Keep `node_modules` and `dist` out of the repository
- Commit `public/`, `src/`, `package.json`, and `package-lock.json`
- Push the repository to GitHub
- Import the repository into Vercel for public hosting
