import { raw } from "hono/html";
import type { Child, FC } from "hono/jsx";
import { Icon } from "./icons";

export type LayoutProps = {
  title: string;
  description?: string;
  assetVersion: string;
  children: Child;
  bodyClass?: string;
};

export const Layout: FC<LayoutProps> = ({ title, description, assetVersion, children, bodyClass }) => (
  <>
    {raw("<!DOCTYPE html>")}
    <html lang="nb">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <title>{title}</title>
        {description ? <meta name="description" content={description} /> : null}
        <meta name="theme-color" content="#f4f7f4" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#101a16" media="(prefers-color-scheme: dark)" />
        <link rel="icon" href="/public/icon.svg" type="image/svg+xml" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link
          rel="preload"
          href="/public/fonts/schibsted-grotesk-latin-wght-normal.woff2"
          as="font"
          type="font/woff2"
          crossorigin=""
        />
        <link rel="stylesheet" href={`/public/style.css?v=${assetVersion}`} />
        <script src={`/public/build/app.js?v=${assetVersion}`} defer />
      </head>
      <body class={bodyClass}>{children}</body>
    </html>
  </>
);

export const Masthead: FC<{ back?: boolean; children?: Child }> = ({ back, children }) => (
  <header class="masthead">
    <a class="wordmark" href="/" aria-label={back ? "Mat, tilbake til oppskriftene" : "Mat, alle oppskrifter"}>
      {back ? <Icon name="back" /> : null}
      Mat
    </a>
    {children}
  </header>
);
