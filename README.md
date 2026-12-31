# Komari Dash

[简体中文](README_zh-CN.md)

A modern server monitoring dashboard theme for [Komari](https://github.com/komari-monitor/komari), ported from [NezhaDash](https://github.com/hamster1963/nezha-dash).

![Preview](preview.png)

## Features

- Real-time server monitoring with Komari RPC2
- Interactive world map with server locations
- Detailed server pages with CPU, Memory, Disk, Network, Connection, and Process charts
- Adaptive upload/download rates (B/s, KB/s, MB/s, GB/s) and a time-scaled chart with pointer and touch inspection
- Network latency monitoring with ping charts and Peak Cut (EWMA smoothing)
- Dark / Light theme switching
- Multi-language support (English, Bahasa Indonesia, 简体中文, 繁體中文, 日本語)
- Search command palette
- Responsive design for mobile and desktop
- OS logo icons (font-logos)
- Animated circular progress bars
- Inline and card view modes

## Compatibility

Starting with [Komari 1.7.0](https://github.com/komari-monitor/komari/releases/tag/1.7.0), each theme release uses the version number of the Komari server it targets. This build targets and was tested with the official [Komari 1.7.1](https://github.com/komari-monitor/komari/releases/tag/1.7.1) server.

Moving from a 3.x theme? The lower version number is intentional. Upload the new `KomariDash.zip` manually if the theme manager does not offer the update.

Data is read through `/api/rpc2`; the theme does not use legacy `/api/recent/*` or `/api/records/*` routes. The built-in admin and terminal interfaces remain owned by Komari.

The overview sums online nodes only. Per-node totals include server-side cycle resets and calibration. Details show the configured cycle and quota when applicable. Ping charts distinguish missing latency (`--`) from a measured zero, preserve loss gaps during peak cut and mark approximate loss with `≈`.

## Installation

1. Open Theme Management in your Komari admin panel
2. Upload the `KomariDash.zip` file from the [Releases](../../releases) page
3. Done

## Local Development

```bash
npm ci
npm run dev
```

## Production Build

```bash
npm ci
npm run zip
```

This generates `KomariDash.zip` ready for upload.

Run `npm test` for pre-release validation. This does not change the production build mode.

### Subpath deployment

The default ZIP targets `/`. To serve the theme at `/monitor/`, set `VITE_BASE_URL=/monitor/` in `.env.production.local` before running `npm run zip`. The same prefix is used for assets, client routes, the favicon, RPC and the admin link. Configure your proxy to forward that prefix to Komari, including API requests, deep links and redirects. The theme cannot change the built-in admin or terminal application's base path.

## Configuration

Theme settings can be configured in the Komari dashboard:

| Option | Description | Default |
|--------|-------------|---------|
| Show Flag | Display country flags on server cards | `true` |
| Show Tag | Show server group tag filters | `true` |
| Show Net Transfer | Show total upload/download traffic | `false` |
| Disable Cartoon | Hide cartoon icon on network card | `false` |
| Fixed Top Server Name | Pin server name to top of card | `false` |
| Show Tag Count | Show server count next to group tags | `false` |

Network rates and traffic totals use 1024-based units. The network chart keeps the original bytes per second, includes peaks from both directions over the last 15 minutes and reserves 12% above the peak. Hover or drag across the plot to see a sample's time and rates. Missing readings are shown as `--`, not measured zeroes.

## Credits

- Original design and code by [hamster1963/nezha-dash](https://github.com/hamster1963/nezha-dash)
- Adaptive network units and chart scaling inspired by [qwer-xyz/komari-theme-zen](https://github.com/qwer-xyz/komari-theme-zen)
- Built with React, Vite, TailwindCSS, Recharts, d3-geo

## License

MIT
