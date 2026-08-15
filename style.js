:root {
  color-scheme: light;
  --ink: #17211f;
  --muted: #60706b;
  --line: #dbe4df;
  --paper: #f7faf7;
  --panel: #ffffff;
  --panel-2: #eef6f1;
  --teal: #0f8b7c;
  --teal-dark: #08685f;
  --mint: #b8ead8;
  --coral: #e0654f;
  --gold: #c8952e;
  --violet: #6a5acd;
  --shadow: 0 20px 50px rgba(24, 39, 35, 0.12);
  --radius: 8px;
  --radius-lg: 18px;
  --page-layer-1: rgba(15, 139, 124, 0.12);
  --page-layer-2: rgba(224, 101, 79, 0.08);
  --page-layer-3: rgba(106, 90, 205, 0.06);
  --auth-bg: linear-gradient(160deg, #113b35, #0a221f 58%, #292016);
  --panel-glow: rgba(15, 139, 124, 0.12);
  --accent-strong: #0a6e63;
  --teal-ink: #0b6258;
}

body[data-theme="dark"] {
  --ink: #f5f7f2;
  --muted: #b6c1ba;
  --line: #31443e;
  --paper: #121817;
  --panel: #1b2421;
  --panel-2: #26342f;
  --teal: #54c6b7;
  --teal-dark: #2b9288;
  --mint: #92d9ca;
  --coral: #ff7a61;
  --gold: #e6b85d;
  --violet: #9e99ff;
  --shadow: 0 20px 50px rgba(0, 0, 0, 0.28);
  --page-layer-1: rgba(84, 198, 183, 0.16);
  --page-layer-2: rgba(255, 122, 97, 0.1);
  --page-layer-3: rgba(158, 153, 255, 0.08);
  --auth-bg: linear-gradient(160deg, #0e1715, #16231f 60%, #2b2420);
  --panel-glow: rgba(84, 198, 183, 0.16);
  --accent-strong: #7ce0d2;
  --teal-ink: #d5fff8;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-height: 100vh;
  background:
    radial-gradient(circle at top right, var(--page-layer-3), transparent 28%),
    linear-gradient(135deg, var(--page-layer-1), transparent 36%),
    linear-gradient(45deg, var(--page-layer-2), transparent 30%),
    var(--paper);
  color: var(--ink);
  font-family:
    Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  letter-spacing: 0;
}

button,
input,
select,
textarea {
  font: inherit;
}

button {
  border: 0;
  cursor: pointer;
}

.auth-page {
  display: grid;
  grid-template-columns: minmax(320px, 0.9fr) minmax(360px, 1.1fr);
  min-height: 100vh;
}

.auth-brand {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 48px;
  background:
    radial-gradient(circle at 20% 18%, rgba(184, 234, 216, 0.45), transparent 28%),
    linear-gradient(180deg, rgba(255, 255, 255, 0.04), transparent 34%),
    var(--auth-bg);
  color: #f8fff9;
}

.brand-mark {
  display: inline-grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: var(--radius);
  background: linear-gradient(135deg, var(--mint), #fff3ca);
  color: #0d443d;
  font-weight: 900;
  margin-right: 12px;
}

.brand-logo {
  width: 42px;
  height: 42px;
  object-fit: contain;
  margin-right: 12px;
  flex: 0 0 auto;
}

.brand-row,
.topbar-brand {
  display: flex;
  align-items: center;
  font-size: 1.1rem;
  font-weight: 800;
}

.hero-orbit {
  position: absolute;
  border-radius: 999px;
  background: radial-gradient(circle, rgba(25, 193, 178, 0.18), transparent 66%);
  pointer-events: none;
}

.orbit-one {
  width: 260px;
  height: 260px;
  top: -40px;
  right: -40px;
  animation: pulseOrbit 7s ease-in-out infinite;
}

.orbit-two {
  width: 220px;
  height: 220px;
  left: -60px;
  bottom: 30px;
  background: radial-gradient(circle, rgba(255, 243, 202, 0.16), transparent 70%);
  animation: pulseOrbit 8s ease-in-out infinite reverse;
}

.auth-brand h1 {
  max-width: 560px;
  margin: 84px 0 18px;
  font-size: clamp(2.4rem, 7vw, 5.8rem);
  line-height: 0.92;
  letter-spacing: 0;
}

.auth-brand p {
  max-width: 540px;
  color: rgba(248, 255, 249, 0.78);
  font-size: 1.05rem;
  line-height: 1.7;
}

.auth-panel {
  display: grid;
  align-items: center;
  padding: 42px;
}

.auth-card {
  width: min(100%, 480px);
  justify-self: center;
  padding: 30px;
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--panel) 94%, #ffffff 6%), color-mix(in srgb, var(--panel) 98%, transparent)),
    color-mix(in srgb, var(--panel) 90%, transparent);
  box-shadow:
    0 18px 44px rgba(24, 39, 35, 0.14),
    0 1px 0 rgba(255, 255, 255, 0.45) inset;
  backdrop-filter: blur(10px);
}

.segmented {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  padding: 5px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--panel-2);
}

.segmented button {
  padding: 12px 12px;
  border-radius: 10px;
  color: var(--muted);
  background: transparent;
  font-weight: 700;
}

.segmented button.active {
  color: var(--ink);
  background: var(--panel);
  box-shadow: 0 8px 22px rgba(25, 48, 43, 0.08);
}

.auth-card h2 {
  margin: 28px 0 8px;
  font-size: 1.65rem;
}

.auth-card p {
  margin: 0 0 20px;
  color: var(--muted);
}

.field {
  display: grid;
  gap: 7px;
  margin-bottom: 14px;
}

.field label {
  color: var(--ink);
  font-size: 0.83rem;
  font-weight: 800;
}

.field input,
.field select,
.field textarea {
  width: 100%;
  min-height: 46px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--panel);
  color: var(--ink);
  outline: none;
  padding: 12px 13px;
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease;
}

.password-field {
  position: relative;
}

.stack-form {
  display: grid;
  gap: 14px;
}

.password-field input {
  padding-right: 74px;
}

.password-toggle {
  position: absolute;
  top: 50%;
  right: 8px;
  transform: translateY(-50%);
  min-height: 32px;
  padding: 0 10px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--panel-2);
  color: var(--ink);
  font-size: 0.78rem;
  font-weight: 800;
}

.link-btn {
  align-self: flex-start;
  margin: 8px 0 18px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--accent-strong);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.link-btn:hover {
  text-decoration: underline;
}

.field textarea {
  resize: vertical;
  min-height: 86px;
}

.field input:focus,
.field select:focus,
.field textarea:focus {
  border-color: var(--teal);
  box-shadow: 0 0 0 4px rgba(15, 139, 124, 0.14);
}

.primary-btn,
.secondary-btn,
.ghost-btn,
.icon-btn,
.danger-btn {
  min-height: 42px;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-weight: 800;
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease,
    background 0.18s ease;
}

.primary-btn:disabled,
.secondary-btn:disabled,
.ghost-btn:disabled,
.icon-btn:disabled,
.danger-btn:disabled {
  cursor: not-allowed;
  opacity: 0.58;
  box-shadow: none;
  transform: none;
}

.primary-btn {
  padding: 0 18px;
  background: linear-gradient(135deg, var(--teal), var(--teal-dark));
  color: #fff;
  box-shadow: 0 14px 24px rgba(15, 139, 124, 0.22);
}

.primary-btn:hover,
.secondary-btn:hover,
.ghost-btn:hover,
.icon-btn:hover,
.danger-btn:hover {
  transform: translateY(-1px);
}

.auth-card .primary-btn,
.drawer .primary-btn,
.auth-google-btn {
  width: 100%;
}

.auth-google-btn {
  margin-top: 10px;
}

.public-links {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  justify-content: center;
  margin-top: 14px;
  font-size: 0.88rem;
  font-weight: 800;
}

.public-links a,
.bucket-row a {
  color: var(--accent-strong);
  text-decoration: none;
}

.public-links a:hover,
.bucket-row a:hover {
  text-decoration: underline;
}

.status-chip {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--paper);
  color: var(--ink);
  font-size: 0.78rem;
  font-weight: 800;
}

.status-chip.ok {
  border-color: rgba(15, 139, 124, 0.28);
  background: rgba(84, 198, 183, 0.14);
  color: var(--teal-ink);
}

.status-chip.idle {
  border-color: rgba(200, 149, 46, 0.18);
  background: rgba(200, 149, 46, 0.1);
}

.ops-list {
  display: grid;
  gap: 10px;
}

.ops-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  min-height: 46px;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--paper);
  color: var(--ink);
  font-weight: 800;
}

.ops-row span {
  color: var(--muted);
}

.ops-row code {
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 0.82rem;
  color: var(--ink);
  word-break: break-all;
}

.auth-backdrop {
  justify-content: center;
  align-items: center;
}

.auth-chooser {
  width: min(100vw, 460px);
  height: auto;
  max-height: 90vh;
  border-radius: var(--radius);
}

.google-list {
  display: grid;
  gap: 10px;
  margin-bottom: 16px;
}

.google-account {
  width: 100%;
  min-height: 64px;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--paper);
  color: var(--ink);
  display: grid;
  grid-template-columns: 42px 1fr;
  gap: 12px;
  align-items: center;
  text-align: left;
}

.google-account strong,
.google-account small {
  display: block;
}

.google-account small {
  color: var(--muted);
  margin-top: 3px;
}

.google-avatar {
  width: 42px;
  height: 42px;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--mint), #fff3ca);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #0d443d;
  font-weight: 900;
}

.primary-btn:hover,
.secondary-btn:hover,
.icon-btn:hover {
  transform: translateY(-1px);
}

.secondary-btn {
  padding: 0 14px;
  border: 1px solid var(--line);
  background: var(--panel);
  color: var(--ink);
}

.ghost-btn {
  padding: 0 12px;
  background: transparent;
  color: var(--muted);
}

.danger-btn {
  padding: 0 12px;
  background: #fff1ee;
  color: #a43523;
}

.icon-btn {
  width: 42px;
  background: var(--panel);
  border: 1px solid var(--line);
  color: var(--ink);
}

.icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 22px;
  width: 18px;
  height: 18px;
  font-weight: 900;
  line-height: 1;
  text-align: center;
}

.icon svg {
  display: block;
  width: 19px;
  height: 19px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.message {
  min-height: 24px;
  margin-top: 12px;
  color: #a43523;
  font-size: 0.9rem;
  font-weight: 700;
}

.message.success {
  color: #1d7f5f;
}

.inline-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.setup-note {
  display: grid;
  gap: 6px;
  margin-top: 14px;
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--panel);
}

.setup-note strong {
  color: var(--ink);
  font-size: 0.94rem;
}

.setup-note span {
  color: var(--muted);
  font-size: 0.9rem;
  line-height: 1.5;
}

.header-upload-preview {
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--panel);
}

.header-upload-preview img {
  display: block;
  width: 100%;
  max-height: 220px;
  object-fit: contain;
}

.app-shell {
  min-height: 100vh;
  display: grid;
  grid-template-columns: 250px minmax(0, 1fr);
}

.app-shell.sidebar-collapsed {
  grid-template-columns: 84px minmax(0, 1fr);
}

.sidebar {
  position: sticky;
  top: 0;
  height: 100vh;
  padding: 24px 18px;
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--panel) 96%, #ffffff 4%), color-mix(in srgb, var(--panel) 100%, transparent)),
    var(--panel);
  border-right: 1px solid var(--line);
  box-shadow: 12px 0 34px rgba(12, 25, 22, 0.04);
}

.sidebar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.sidebar-toggle {
  flex: 0 0 auto;
}

.nav {
  display: grid;
  gap: 7px;
  margin-top: 34px;
}

.nav button {
  display: flex;
  align-items: center;
  gap: 10px;
  justify-content: flex-start;
  width: 100%;
  padding: 12px;
  border-radius: 14px;
  background: transparent;
  color: var(--muted);
  text-align: left;
  font-weight: 800;
  transition:
    background 0.18s ease,
    color 0.18s ease,
    transform 0.18s ease;
}

.nav button.active {
  color: var(--teal-ink);
  background: linear-gradient(135deg, rgba(84, 198, 183, 0.22), rgba(184, 234, 216, 0.12));
  box-shadow: inset 0 0 0 1px rgba(84, 198, 183, 0.18);
}

.nav button:hover {
  color: var(--ink);
  background: color-mix(in srgb, var(--panel-2) 86%, transparent);
}

.nav-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sidebar-collapsed .topbar-brand span,
.sidebar-collapsed .nav-label,
.sidebar-collapsed .user-pill span,
.sidebar-collapsed .user-pill strong {
  display: none;
}

.sidebar-collapsed .topbar-brand {
  justify-content: center;
}

.sidebar-collapsed .nav button {
  justify-content: center;
  padding-inline: 10px;
}

.sidebar-collapsed .sidebar-footer {
  left: 12px;
  right: 12px;
}

.sidebar-collapsed .user-pill {
  padding: 10px;
  min-height: 48px;
}

.sidebar-footer {
  position: absolute;
  left: 18px;
  right: 18px;
  bottom: 20px;
}

.user-pill {
  padding: 13px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--paper) 88%, #ffffff 12%), color-mix(in srgb, var(--paper) 96%, transparent)),
    var(--paper);
}

.user-pill strong,
.user-pill span {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-pill span {
  color: var(--muted);
  font-size: 0.82rem;
}

.credit-note {
  color: var(--teal);
  font-weight: 800;
}

.main {
  min-width: 0;
  padding: 28px;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
  padding: 6px 2px 10px;
}

.topbar h1 {
  margin: 0;
  font-size: clamp(1.7rem, 3vw, 2.45rem);
  line-height: 1.05;
}

.topbar p {
  margin: 6px 0 0;
  color: var(--muted);
}

.actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 16px;
}

.metric-card,
.panel,
.table-panel {
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--panel) 94%, #ffffff 6%), color-mix(in srgb, var(--panel) 100%, transparent)),
    color-mix(in srgb, var(--panel) 94%, transparent);
  box-shadow:
    0 16px 38px rgba(24, 39, 35, 0.08),
    0 1px 0 rgba(255, 255, 255, 0.34) inset;
}

.metric-card {
  min-height: 132px;
  position: relative;
  padding: 20px;
  overflow: hidden;
  animation: fadeUp 0.55s ease both;
}

.metric-card::after {
  content: "";
  position: absolute;
  inset: auto -18px -38px auto;
  width: 116px;
  height: 116px;
  border-radius: 999px;
  background: radial-gradient(circle, var(--panel-glow), transparent 68%);
  pointer-events: none;
}

.metric-card span {
  display: block;
  color: var(--muted);
  font-size: 0.81rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.metric-card strong {
  display: block;
  margin-top: 12px;
  font-size: clamp(1.45rem, 2.2vw, 2rem);
  line-height: 1.02;
}

.metric-card small {
  display: block;
  margin-top: 12px;
  color: var(--muted);
}

.metric-card.accent {
  background: linear-gradient(145deg, #14a08e, #0b5d54 62%, #083f39);
  color: #fff;
}

.metric-card.accent span,
.metric-card.accent small {
  color: rgba(255, 255, 255, 0.74);
}

.content-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(320px, 0.8fr);
  gap: 16px;
  margin-bottom: 16px;
}

.panel {
  padding: 20px;
  min-width: 0;
}

.panel-head {
  display: flex;
  justify-content: space-between;
  align-items: start;
  gap: 14px;
  margin-bottom: 18px;
}

.panel-head h2 {
  margin: 0;
  font-size: 1.02rem;
}

.panel-head p {
  margin: 5px 0 0;
  color: var(--muted);
  font-size: 0.88rem;
}

.cashflow {
  height: 260px;
  display: flex;
  align-items: end;
  gap: 14px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
}

.bar-group {
  flex: 1;
  min-width: 34px;
  display: grid;
  grid-template-rows: 1fr auto;
  gap: 9px;
  height: 100%;
}

.bars {
  display: flex;
  align-items: end;
  gap: 5px;
  height: 100%;
}

.bar {
  width: 50%;
  min-height: 6px;
  border-radius: 6px 6px 0 0;
}

.bar.billed {
  background: rgba(200, 149, 46, 0.38);
}

.bar.collected {
  background: var(--teal);
}

.bar-label {
  text-align: center;
  color: var(--muted);
  font-size: 0.76rem;
  font-weight: 800;
}

.legend {
  display: flex;
  gap: 12px;
  color: var(--muted);
  font-size: 0.82rem;
}

.legend i {
  display: inline-block;
  width: 10px;
  height: 10px;
  margin-right: 5px;
  border-radius: 2px;
}

.bucket-list {
  display: grid;
  gap: 13px;
}

.theme-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.theme-option {
  min-height: 98px;
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--panel) 94%, #ffffff 6%), color-mix(in srgb, var(--panel) 100%, transparent)),
    var(--panel);
  color: var(--ink);
  display: grid;
  grid-template-columns: 52px 1fr;
  align-items: center;
  gap: 12px;
  text-align: left;
  transition:
    transform 0.18s ease,
    border-color 0.18s ease,
    box-shadow 0.18s ease;
}

.theme-option.active {
  border-color: var(--teal);
  box-shadow: 0 0 0 4px rgba(15, 139, 124, 0.14);
}

.theme-option:hover {
  transform: translateY(-1px);
}

.theme-icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 16px;
  border: 1px solid var(--line);
  font-size: 1.45rem;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.4);
}

.theme-icon.light {
  background: linear-gradient(135deg, #fff4c2, #ffd87f);
  color: #8a5600;
}

.theme-icon.dark {
  background: linear-gradient(135deg, #23332f, #0f1715);
  color: #dff8f1;
}

.theme-copy {
  display: grid;
  gap: 4px;
}

.theme-copy strong {
  font-size: 0.98rem;
}

.theme-copy small {
  color: var(--muted);
  font-size: 0.82rem;
}

.check-list {
  display: grid;
  gap: 10px;
  margin-bottom: 18px;
}

.client-group-cell {
  display: grid;
  gap: 8px;
  min-width: 180px;
}

.client-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.client-overdue-note {
  color: var(--muted);
  font-weight: 800;
}

.client-balance-note {
  color: var(--ink);
  font-weight: 800;
}

.client-balance-note strong {
  display: block;
  margin-top: 4px;
  font-size: 1.2rem;
}

.client-print-btn {
  min-height: 34px;
  padding: 0 12px;
  white-space: nowrap;
}

.selection-actions {
  display: flex;
  gap: 10px;
  margin-bottom: 14px;
}

.check-row {
  display: grid;
  grid-template-columns: 18px 1fr;
  align-items: center;
  gap: 10px;
  min-height: 46px;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--paper);
  color: var(--ink);
  font-weight: 800;
}

.check-row input {
  width: 16px;
  height: 16px;
  accent-color: var(--teal);
}

.bucket {
  display: grid;
  gap: 7px;
}

.bucket-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  color: var(--muted);
  font-size: 0.88rem;
  font-weight: 800;
}

.legal-shell {
  min-height: 100vh;
  padding: 32px 20px 56px;
  background:
    radial-gradient(circle at top, rgba(84, 198, 183, 0.14), transparent 34%),
    var(--bg);
  color: var(--ink);
}

.legal-wrap {
  width: min(1040px, 100%);
  margin: 0 auto;
  display: grid;
  gap: 20px;
}

.legal-hero,
.legal-card {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 8px;
  box-shadow: var(--shadow);
}

.legal-hero {
  padding: 28px;
}

.legal-brand {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  font-weight: 900;
  margin-bottom: 18px;
}

.legal-brand img {
  width: 44px;
  height: 44px;
}

.legal-hero h1 {
  margin: 0 0 12px;
  font-size: clamp(2rem, 5vw, 3.25rem);
}

.legal-hero p {
  max-width: 760px;
  color: var(--muted);
}

.legal-links {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 18px;
}

.legal-card {
  padding: 24px 28px;
}

.legal-card h2 {
  margin: 0 0 12px;
  font-size: 1.05rem;
}

.legal-card p,
.legal-card li {
  color: var(--muted);
  line-height: 1.7;
}

.legal-card ul,
.legal-card ol {
  margin: 10px 0 0 20px;
  padding: 0;
}

.legal-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

.legal-badge-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 18px;
}

.legal-badge {
  padding: 10px 14px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--paper);
  color: var(--ink);
  font-weight: 800;
}

.legal-note {
  margin-top: 14px;
  padding: 14px 16px;
  border-radius: var(--radius);
  border: 1px solid rgba(15, 139, 124, 0.18);
  background: color-mix(in srgb, var(--paper) 86%, rgba(84, 198, 183, 0.16));
}

.track {
  height: 10px;
  border-radius: 999px;
  background: #e7eee9;
  overflow: hidden;
}

.fill {
  height: 100%;
  border-radius: inherit;
}

.fill.overdue {
  background: var(--coral);
}

.fill.due-soon {
  background: var(--gold);
}

.fill.later {
  background: var(--teal);
}

.fill.paid {
  background: var(--violet);
}

.table-panel {
  overflow: hidden;
}

.table-toolbar {
  display: grid;
  grid-template-columns: minmax(220px, 1fr) 190px;
  gap: 10px;
  padding: 14px;
  border-bottom: 1px solid var(--line);
}

.table-toolbar-wide {
  grid-template-columns: minmax(220px, 1fr) 190px 190px;
}

.table-toolbar-dates {
  grid-template-columns: minmax(220px, 1fr) 190px 190px 170px 170px;
}

.search {
  position: relative;
}

.search input,
.table-toolbar input[type="date"] {
  width: 100%;
  min-height: 42px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--panel);
  color: var(--ink);
  padding: 0 13px 0 38px;
  outline: none;
}

.search .icon {
  position: absolute;
  left: 12px;
  top: 12px;
  color: var(--muted);
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  padding: 14px;
  border-bottom: 1px solid #edf2ee;
  text-align: left;
  vertical-align: middle;
}

th {
  color: var(--muted);
  font-size: 0.74rem;
  text-transform: uppercase;
  letter-spacing: 0;
}

td strong {
  display: block;
}

td small {
  display: block;
  color: var(--muted);
  margin-top: 3px;
}

.status {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 900;
  text-transform: capitalize;
}

.status.paid {
  background: #e9edff;
  color: #403ca0;
}

.status.partial {
  background: #fff3d7;
  color: #8b5f00;
}

.status.pending {
  background: #e8f7ef;
  color: #08705f;
}

.status.overdue {
  background: #ffebe6;
  color: #a43523;
}

.row-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}

.empty {
  padding: 36px 18px;
  text-align: center;
  color: var(--muted);
}

.drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 30;
  display: grid;
  justify-content: end;
  background: rgba(12, 25, 22, 0.34);
}

.drawer {
  width: min(100vw, 440px);
  height: 100vh;
  overflow-y: auto;
  padding: 24px;
  background: var(--panel);
  box-shadow: -20px 0 60px rgba(15, 28, 25, 0.22);
}

.drawer-head {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 24px;
}

.drawer-head h2 {
  margin: 0;
  font-size: 1.3rem;
}

.drawer-head p {
  margin: 6px 0 0;
  color: var(--muted);
}

.drawer-head.compact {
  margin-top: 12px;
  margin-bottom: 16px;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 12px;
}

.form-grid .wide {
  grid-column: 1 / -1;
}

.toast {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 40;
  max-width: min(420px, calc(100vw - 40px));
  padding: 13px 15px;
  border-radius: var(--radius);
  background: #16211e;
  color: #fff;
  box-shadow: var(--shadow);
  font-weight: 800;
}

.print-report {
  display: none;
}

.preview-backdrop {
  position: fixed;
  inset: 0;
  z-index: 45;
  padding: 24px;
  background: rgba(7, 15, 13, 0.68);
  overflow: auto;
}

.preview-shell {
  width: min(1100px, 100%);
  margin: 0 auto;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--panel);
  box-shadow: var(--shadow);
}

.preview-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 18px 20px;
  border-bottom: 1px solid var(--line);
}

.preview-toolbar h2 {
  margin: 0;
  font-size: 1.15rem;
}

.preview-toolbar p {
  margin: 6px 0 0;
  color: var(--muted);
}

.preview-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  align-items: center;
  margin: 0 auto 16px;
  width: min(920px, 100%);
}

.email-hint {
  color: var(--muted);
  font-size: 13px;
  line-height: 1.5;
}

.preview-canvas {
  padding: 24px;
  background: color-mix(in srgb, var(--paper) 92%, #fff);
}

.preview-report {
  display: block;
  width: min(920px, 100%);
  margin: 0 auto;
  padding: 24px;
  color: #111;
  background: #fff;
  box-shadow: 0 12px 30px rgba(15, 22, 20, 0.12);
}

.payment-letter-balance {
  margin-top: 28px;
  font-size: 14px;
  font-weight: 800;
  color: #111;
}

.payment-letter-balance strong {
  margin-left: 8px;
  font-size: 20px;
}

.payment-letter-note {
  margin-top: 18px;
  border: 1px solid #999;
  padding: 12px;
  color: #111;
}

.payment-letter-note span,
.payment-letter-note strong {
  display: block;
}

.payment-letter-note span {
  color: #555;
  font-size: 11px;
  text-transform: uppercase;
}

.payment-letter-note strong {
  margin-top: 6px;
  font-size: 14px;
}

.hidden {
  display: none !important;
}

@keyframes floatLogo {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-8px);
  }
}

@keyframes pulseOrbit {
  0%,
  100% {
    transform: scale(1);
    opacity: 0.7;
  }
  50% {
    transform: scale(1.08);
    opacity: 1;
  }
}

@keyframes revealLogo {
  from {
    opacity: 0;
    transform: translateY(20px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes fadeUp {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes driftIn {
  from {
    opacity: 0;
    transform: translateX(-18px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@media print {
  body {
    background: #fff !important;
    color: #111 !important;
  }

  .app-shell,
  .drawer-backdrop,
  .preview-toolbar,
  .toast,
  .no-print {
    display: none !important;
  }

  .preview-backdrop,
  .preview-shell,
  .preview-canvas {
    display: block !important;
    position: static !important;
    inset: auto !important;
    margin: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    background: transparent !important;
    box-shadow: none !important;
    overflow: visible !important;
  }

  .print-report {
    display: block;
    padding: 24px;
    color: #111;
    background: #fff;
    font-family: Arial, sans-serif;
  }

  .preview-report {
    width: 100% !important;
    margin: 0 !important;
    padding: 24px !important;
    box-shadow: none !important;
  }

  .print-report header {
    display: flex;
    justify-content: space-between;
    align-items: end;
    gap: 24px;
    margin-bottom: 18px;
    border-bottom: 2px solid #111;
    padding-bottom: 12px;
  }

  .print-report h1 {
    margin: 0;
    font-size: 24px;
  }

  .print-report p {
    margin: 0;
    color: #333;
  }

.print-summary {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    margin-bottom: 18px;
  }

.print-summary div {
    border: 1px solid #999;
    padding: 10px;
  }

  .print-summary span,
  .print-summary strong {
    display: block;
  }

  .print-summary span {
    color: #555;
    font-size: 11px;
    text-transform: uppercase;
  }

  .print-report table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
  }

  .print-report th,
  .print-report td {
    border: 1px solid #999;
    padding: 8px;
    color: #111;
  }

  .print-report th {
    background: #f1f1f1;
  }

  .print-note {
    margin-top: 14px;
    color: #333;
    font-size: 12px;
  }
}

.payment-letter-header-image {
  margin-bottom: 24px;
}

.payment-letter-header-image img {
  display: block;
  width: 100%;
  max-height: 180px;
  object-fit: contain;
}

.payment-letter-title {
  margin-bottom: 14px;
}

@media (max-width: 1080px) {
  .app-shell {
    grid-template-columns: 1fr;
  }

  .sidebar {
    position: static;
    height: auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    padding: 14px;
  }

  .nav {
    display: flex;
    margin: 0;
    overflow-x: auto;
  }

  .nav button {
    width: auto;
    white-space: nowrap;
  }

  .sidebar-footer {
    position: static;
  }

  .user-pill {
    display: none;
  }

  .metric-grid,
  .content-grid {
    grid-template-columns: 1fr 1fr;
  }
}

@media (max-width: 760px) {
  .auth-page {
    grid-template-columns: 1fr;
  }

  .legal-grid {
    grid-template-columns: 1fr;
  }

  .auth-brand {
    min-height: auto;
    padding: 28px;
  }

  .auth-brand h1 {
    margin-top: 44px;
  }

  .metric-grid,
  .content-grid,
  .table-toolbar,
  .form-grid {
    grid-template-columns: 1fr;
  }

  .auth-panel,
  .main {
    padding: 18px;
  }

  .topbar {
    align-items: flex-start;
    flex-direction: column;
  }

  .actions {
    justify-content: flex-start;
    width: 100%;
  }

  .actions .secondary-btn,
  .actions .primary-btn {
    flex: 1 1 170px;
  }

  .cashflow {
    gap: 8px;
  }

  .table-scroll {
    overflow-x: auto;
  }

  table {
    min-width: 760px;
  }

  .preview-backdrop {
    padding: 12px;
  }

  .preview-toolbar {
    flex-direction: column;
    align-items: flex-start;
  }
}
